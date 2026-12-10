import type * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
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
  launch(origin: THREE.Vector3, forward: THREE.Vector3, ahead: number): void;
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
 * Knocked out during the gesture, the spell is lost.
 */
export class Spellcasting implements Updatable, Disposable {
  /** Seconds before the next cast is possible. */
  private cooldown = 0;
  /** Spell being cast and seconds into its gesture, until it goes off. */
  private casting: SpellId | null = null;
  private castTime = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly caster: Caster,
    private readonly store: SpellStore,
    private readonly vitals: Vitals,
    private readonly fireballs: FireballLauncher,
    private readonly feedback: HealFeedback,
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
    ];
  }

  update({ dt }: FrameContext): void {
    this.store.regenerate(dt);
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

  private cast(): void {
    if (this.casting || this.cooldown > 0 || this.caster.asleep) return;
    const spell = this.store.equipped;
    const { cost, cooldown, castDuration } = this.config[spell];
    if (spell === "heal" && this.vitals.current >= this.vitals.max) {
      this.events.emit("spell:failed", { spell, reason: "full-health" });
      return;
    }
    if (!this.store.trySpend(cost)) {
      this.events.emit("spell:failed", { spell, reason: "mana" });
      return;
    }
    this.cooldown = cooldown;
    this.casting = spell;
    this.castTime = 0;
    const [gesture, color] = GESTURES[spell];
    this.caster.cast(gesture, castDuration, color);
    this.events.emit("spell:cast", { spell, cooldown });
  }

  private release(spell: SpellId): void {
    const { position, forward } = this.caster;
    if (spell === "fireball") this.fireballs.launch(position, forward, FIREBALL_AHEAD);
    else {
      this.events.emit("player:healed", { amount: this.config.heal.amount });
      this.feedback.heal(position);
    }
  }
}
