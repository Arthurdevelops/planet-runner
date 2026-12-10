import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, type ItemId, type WeaponId } from "@/game/items/catalog";
import { createItemModel, type ItemModel } from "@/game/items/models";
import { comboMove, SWING_PHASES, type Strike, type SwingMove } from "./moves";

/** Character able to wield a sword. */
export interface Swordsman {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly asleep: boolean;
  wield(object: THREE.Object3D): void;
  /** Empties the hand only if it still holds `object` (another weapon may have replaced it). */
  unwield(object: THREE.Object3D): void;
  swing(move: SwingMove, duration: number, lunge: number): void;
}

/** What the sword can hit (the wolf pack); returns how many targets were struck. */
export interface StrikeTarget {
  strike(strike: Strike): number;
}

/** Visual feedback of the swings (CombatEffects). */
export interface SwingFeedback {
  swing(move: SwingMove, duration: number, color: number): void;
  slam(position: THREE.Vector3): void;
}

/** Screen shake (FollowCamera). */
export interface Shaker {
  addTrauma(amount: number): void;
}

/** Source of truth of the item in hand (the inventory). */
export interface HeldItemSource {
  readonly held: ItemId | null;
}

/**
 * Sword fighting: shows the held melee weapon in the character's hand and, on attack input
 * (key or left click), chains the combo moves. Each move strikes once, at the middle of its sweep.
 * A press during a swing is buffered, so mashing chains the whole combo. Thrown weapons are SpearThrow's.
 */
export class SwordCombat implements Updatable, Disposable {
  private weaponId: WeaponId | null = null;
  private weapon: ItemModel | null = null;
  private move: SwingMove | null = null;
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
  };
  /** Reused payload: its position is the slam point. */
  private readonly slamEvent = { position: new THREE.Vector3() };
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly fighter: Swordsman,
    private readonly targets: StrikeTarget,
    private readonly feedback: SwingFeedback,
    private readonly shaker: Shaker,
    store: HeldItemSource,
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

    const { duration } = this.config.moves[this.move];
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
      this.weapon = null;
    }
    this.weaponId = id;
    this.move = null;
    this.queued = false;
    this.step = 0;
    if (!id) return;
    this.weapon = createItemModel(id);
    this.fighter.wield(this.weapon.object);
  }

  private attack(): void {
    if (!this.weapon || this.fighter.asleep) return;
    if (this.move) {
      this.queued = true;
      return;
    }
    this.queued = false;
    let move = comboMove(this.step);
    if (!move) {
      this.step = 0;
      move = comboMove(0)!;
    }
    this.step++;
    this.move = move;
    this.time = 0;
    this.struck = false;

    const { duration, lunge, color } = this.config.moves[move];
    this.fighter.swing(move, duration, lunge);
    this.feedback.swing(move, duration, color);
    this.events.emit("sword:swung", { move });
  }

  private hit(move: SwingMove): void {
    if (this.fighter.asleep) return;
    const { reach, arc, damage } = this.config.moves[move];
    const { strike } = this;
    strike.origin.copy(this.fighter.position);
    strike.forward.copy(this.fighter.forward);
    strike.reach = reach;
    strike.arc = arc;
    strike.damage = damage;
    const hits = this.targets.strike(strike);
    if (hits > 0) this.shaker.addTrauma(this.config.shakePerHit * damage * Math.min(hits, 2));

    if (move === "overhead") {
      const slamPoint = this.slamEvent.position
        .copy(this.fighter.position)
        .addScaledVector(this.fighter.forward, reach * 0.6)
        .setLength(this.fighter.position.length());
      this.feedback.slam(slamPoint);
      this.shaker.addTrauma(0.3);
      this.events.emit("sword:slammed", this.slamEvent);
    }
  }
}
