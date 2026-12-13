import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import type { CombatPower } from "@/game/character/stats";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, typeWithAttack, type ItemId, type WeaponId } from "@/game/items/catalog";
import { createItemModel, type ItemModel } from "@/game/items/models";
import { MELEE, type MeleeProfile } from "./melee";
import { comboMove, SWING_PHASES, type Blast, type HitEffects, type Strike, type SwingMove } from "./moves";

/** Character able to wield a sword. */
export interface Swordsman {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly asleep: boolean;
  /** Puts `object` in the right hand, and `offhand` (a second blade) in the left one. */
  wield(object: THREE.Object3D, offhand?: THREE.Object3D): void;
  /** Empties the hand only if it still holds `object` (another weapon may have replaced it). */
  unwield(object: THREE.Object3D): void;
  swing(move: SwingMove, duration: number, lunge: number): void;
}

/** What a melee weapon can hit (the horde); returns how many targets were struck. */
export interface StrikeTarget {
  strike(strike: Strike): number;
  /** The rune hammer's shockwave. */
  blast(blast: Blast): number;
}

/** Visual feedback of the swings (CombatEffects). */
export interface SwingFeedback {
  swing(move: SwingMove, duration: number, color: number): void;
  /** A ground slam at `position`; a shockwave `radius` wide tinted `color` (the rune hammer's) when given. */
  slam(position: THREE.Vector3, radius?: number, color?: number): void;
}

/** Screen shake (FollowCamera). */
export interface Shaker {
  addTrauma(amount: number): void;
}

/** Source of truth of the item in hand (the inventory). */
export interface HeldItemSource {
  readonly held: ItemId | null;
}

const NO_EFFECTS: HitEffects = {};

/**
 * Melee fighting: shows the held melee weapon in the character's hand (and its twin in the left hand) and, on
 * attack input (key or left click), chains the moves of the weapon's combo (`GAME_CONFIG.melee`), at its speed,
 * damage and reach. Each move strikes once, at the middle of its sweep; a chilling weapon slows the enemies hit,
 * and the rune hammer's overhead blow sends a stunning shockwave. A press during a swing is buffered, so mashing
 * chains the whole combo. Thrown and ranged weapons belong to the other systems.
 */
export class SwordCombat implements Updatable, Disposable {
  private weaponId: WeaponId | null = null;
  private weapon: ItemModel | null = null;
  private profile: MeleeProfile | null = null;
  /** Effects of every hit of the weapon in hand, and of its shockwave. */
  private effects: HitEffects = NO_EFFECTS;
  private slamEffects: HitEffects = NO_EFFECTS;
  private move: SwingMove | null = null;
  /** Duration of the current move, at the weapon's speed. */
  private duration = 0;
  private time = 0;
  private struck = false;
  private queued = false;
  /** Index of the next move in the combo. */
  private step = 0;
  /** Seconds left to chain the next move before the combo resets. */
  private comboTimer = 0;
  private readonly strike = {
    origin: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    reach: 0,
    arc: 0,
    damage: 0,
    effects: NO_EFFECTS,
  };
  private readonly burst = { position: new THREE.Vector3(), radius: 0, damage: 0, effects: NO_EFFECTS as HitEffects };
  /** Reused payload: its position is the slam point; `runic` for the rune hammer's shockwave. */
  private readonly slamEvent = { position: new THREE.Vector3(), runic: false };
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly fighter: Swordsman,
    private readonly targets: StrikeTarget,
    private readonly feedback: SwingFeedback,
    private readonly shaker: Shaker,
    store: HeldItemSource,
    private readonly power: CombatPower,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.sword,
    controls = GAME_CONFIG.controls,
  ) {
    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.equip(held)),
      keyboard.onPress(controls.attack, () => this.attack()),
      pointer.onPress(() => this.attack()),
    ];
    this.equip(store.held);
  }

  update({ dt }: FrameContext): void {
    if (!this.move) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.step = 0;
      return;
    }

    const { duration } = this;
    this.time += dt;
    if (!this.struck && this.time >= duration * SWING_PHASES.hit) {
      this.struck = true;
      this.hit(this.move);
    }
    if (this.time < duration) return;

    this.move = null;
    this.comboTimer = this.config.comboWindow;
    if (this.queued) this.attack();
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** Syncs the weapon in the fighter's hand with the inventory's held item. */
  private equip(held: ItemId | null): void {
    const id = held && hasAttack(held, "swing") ? held : null;
    if (id === this.weaponId) return;
    if (this.weapon) {
      this.fighter.unwield(this.weapon.object);
      disposeObject3D(this.weapon.object);
      if (this.weapon.offhand) disposeObject3D(this.weapon.offhand);
      this.weapon = null;
    }
    this.weaponId = id;
    this.profile = null;
    this.move = null;
    this.queued = false;
    this.step = 0;
    if (!id) return;
    const profile = (this.profile = MELEE[typeWithAttack(id, "swing")!]);
    this.effects = profile.chill ? { chill: profile.chill } : NO_EFFECTS;
    this.slamEffects = profile.slam ? { stun: profile.slam.stun } : NO_EFFECTS;
    this.weapon = createItemModel(id);
    this.fighter.wield(this.weapon.object, this.weapon.offhand);
  }

  private attack(): void {
    const { profile } = this;
    if (!this.weapon || !profile || this.fighter.asleep) return;
    if (this.move) {
      this.queued = true;
      return;
    }
    this.queued = false;
    let move = comboMove(profile.combo, this.step);
    if (!move) {
      this.step = 0;
      move = comboMove(profile.combo, 0)!;
    }
    this.step++;
    this.move = move;
    this.time = 0;
    this.struck = false;

    const { duration, lunge, color } = this.config.moves[move];
    this.duration = duration / (profile.speed * this.power.attackSpeed());
    this.fighter.swing(move, this.duration, lunge);
    this.feedback.swing(move, this.duration, profile.trail ?? color);
    this.events.emit("sword:swung", { move });
  }

  private hit(move: SwingMove): void {
    const { profile, weaponId } = this;
    if (this.fighter.asleep || !profile || !weaponId) return;
    const { reach, arc, damage } = this.config.moves[move];
    // The weapon's characteristic makes every blow, and its shockwave, hit harder.
    const power = this.power.weapon(weaponId);
    const { strike } = this;
    strike.origin.copy(this.fighter.position);
    strike.forward.copy(this.fighter.forward);
    strike.reach = reach + profile.reach;
    strike.arc = arc;
    strike.damage = damage * profile.damage * power;
    strike.effects = this.effects;
    const hits = this.targets.strike(strike);
    if (hits > 0) this.shaker.addTrauma(this.config.shakePerHit * Math.min(strike.damage, 3) * Math.min(hits, 2));

    if (move === "overhead") {
      const slamPoint = this.slamEvent.position
        .copy(this.fighter.position)
        .addScaledVector(this.fighter.forward, strike.reach * 0.6)
        .setLength(this.fighter.position.length());
      const { slam } = profile;
      this.feedback.slam(slamPoint, slam?.radius, slam?.color);
      this.shaker.addTrauma(slam ? 0.6 : 0.3);
      this.slamEvent.runic = slam !== undefined;
      this.events.emit("sword:slammed", this.slamEvent);
      if (slam) {
        const { burst } = this;
        burst.position.copy(slamPoint);
        burst.radius = slam.radius;
        burst.damage = slam.damage * power;
        burst.effects = this.slamEffects;
        this.targets.blast(burst);
      }
    }
  }
}
