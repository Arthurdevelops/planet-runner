import type * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { spellFocus } from "@/game/combat/melee";
import type { HeldItemSource } from "@/game/combat/SwordCombat";
import type { CombatPower, Perks } from "@/game/character/stats";
import type { GameEventBus } from "@/game/events/GameEvents";
import type { ItemId } from "@/game/items/catalog";
import type { CastGesture, SpellId } from "./spells";

/** Character able to cast with its free hand. */
export interface Caster {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly asleep: boolean;
  /** Plays `gesture` over `duration` seconds, the hand glowing `color`. */
  cast(gesture: CastGesture, duration: number, color: number): void;
}

/** The mana pool and the spell slot (MagicState). */
export interface SpellStore {
  readonly equipped: SpellId;
  regenerate(dt: number): void;
  trySpend(amount: number): boolean;
  /** Puts the next spell in the slot. */
  cycle(): void;
}

/** Current health, to tell whether healing is of any use (HealthState). */
export interface Vitals {
  readonly current: number;
  readonly max: number;
}

/** What launches the fireballs (Fireballs). */
export interface FireballLauncher {
  /** `power`: damage multiplier (a magic focus in hand). */
  launch(origin: THREE.Vector3, forward: THREE.Vector3, ahead: number, power: number): void;
}

/** Visual feedback of the healing spell (MagicEffects). */
export interface HealFeedback {
  heal(position: THREE.Vector3): void;
}

/** How the character casts each spell, and the glow of its hand. */
const GESTURES: Readonly<Record<SpellId, readonly [CastGesture, number]>> = {
  fireball: ["thrust", GAME_CONFIG.spells.fireball.flameColor],
  heal: ["raise", GAME_CONFIG.spells.heal.glowColors[0]],
};

/** The fireball appears this far ahead of the character, in front of its hand. */
const FIREBALL_AHEAD = 0.7;

/**
 * Magic: refills the mana pool every frame, and casts the spell of the spell slot on a right click or
 * `controls.cast`; `controls.switchSpell` puts the next spell in the slot. A cast spends the spell's mana at once
 * (`spell:cast`), plays the casting gesture, and the spell goes off at `release` of it: a fireball leaves the hand,
 * or the healing restores health (`player:healed`). A cast is refused (`spell:failed`) without enough mana, or
 * when healing at full health; it is ignored while the previous spell cools down or the character is out of action.
 * Knocked out during the gesture, the spell is lost. A magic focus in hand (the mage staff) makes every spell cheaper
 * and stronger (`spell:focus-changed`), and so does the spell characteristic (`CombatPower.spells`). With an echoing
 * focus (the archmage's staff), every `echo`th spell cast leaves no cooldown.
 */
export class Spellcasting implements Updatable, Disposable {
  /** Seconds before the next cast is possible. */
  private cooldown = 0;
  /** Spell being cast and seconds into its gesture, until it goes off. */
  private casting: SpellId | null = null;
  private castTime = 0;
  /** Share of the mana a spell costs, and multiplier of its effect, with the weapon in hand. */
  private costRatio = 1;
  private power = 1;
  /** Every `echo`th spell leaves no cooldown (0: never); spells cast with the current focus. */
  private echo = 0;
  private casts = 0;
  private focusPublished = false;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly caster: Caster,
    private readonly store: SpellStore,
    private readonly vitals: Vitals,
    private readonly fireballs: FireballLauncher,
    private readonly feedback: HealFeedback,
    held: HeldItemSource,
    private readonly combatPower: CombatPower,
    /** The boots' perks: mana regeneration. */
    private readonly perks: Perks,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.spells,
    controls = GAME_CONFIG.controls,
  ) {
    this.unsubscribers = [
      keyboard.onPress(controls.cast, () => this.cast()),
      pointer.onSecondaryPress(() => this.cast()),
      keyboard.onPress(controls.switchSpell, () => store.cycle()),
      events.on("inventory:changed", ({ held }) => this.focus(held)),
    ];
    this.focus(held.held);
  }

  update({ dt }: FrameContext): void {
    this.store.regenerate(dt * this.perks.perk("manaRegen"));
    this.cooldown = Math.max(0, this.cooldown - dt);
    const spell = this.casting;
    if (!spell) return;
    if (this.caster.asleep) {
      this.casting = null;
      return;
    }
    const { castDuration, release } = this.config[spell];
    this.castTime += dt;
    if (this.castTime < castDuration * release) return;
    this.casting = null;
    this.release(spell);
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** Takes the magic focus of the item now in hand; always published at start, so the UI shows the real costs. */
  private focus(held: ItemId | null): void {
    const focus = spellFocus(held);
    const cost = focus?.cost ?? 1;
    const power = focus?.power ?? 1;
    const echo = focus?.echo ?? 0;
    if (echo !== this.echo) {
      this.echo = echo;
      this.casts = 0;
    }
    if (this.focusPublished && cost === this.costRatio && power === this.power) return;
    this.focusPublished = true;
    this.costRatio = cost;
    this.power = power;
    this.events.emit("spell:focus-changed", { cost, power });
  }

  private cast(): void {
    if (this.casting || this.cooldown > 0 || this.caster.asleep) return;
    const spell = this.store.equipped;
    const { cooldown, castDuration } = this.config[spell];
    const cost = Math.round(this.config[spell].cost * this.costRatio);
    if (spell === "heal" && this.vitals.current >= this.vitals.max) {
      this.events.emit("spell:failed", { spell, reason: "full-health" });
      return;
    }
    if (!this.store.trySpend(cost)) {
      this.events.emit("spell:failed", { spell, reason: "mana" });
      return;
    }
    const echoed = this.echo > 0 && ++this.casts % this.echo === 0;
    this.cooldown = echoed ? 0 : cooldown;
    this.casting = spell;
    this.castTime = 0;
    const [gesture, color] = GESTURES[spell];
    this.caster.cast(gesture, castDuration, color);
    this.events.emit("spell:cast", { spell, cooldown: this.cooldown });
  }

  private release(spell: SpellId): void {
    const { position, forward } = this.caster;
    // The magic focus in hand and the spell characteristic (intelligence) both strengthen the spell.
    const power = this.power * this.combatPower.spells();
    if (spell === "fireball") this.fireballs.launch(position, forward, FIREBALL_AHEAD, power);
    else {
      this.events.emit("player:healed", { amount: Math.round(this.config.heal.amount * power) });
      this.feedback.heal(position);
    }
  }
}
