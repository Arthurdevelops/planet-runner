import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import { nextSpell, SPELL_IDS, type SpellId } from "../magic/spells";
import type { MagicSave } from "../save/SaveData";

/**
 * Mana and the spell slot. The pool refills over time (`regenerate`, driven by the scene's Spellcasting system)
 * and with every enemy slain (`enemy:hit` with `killed`, `enemies.*.mana`) or hit by an intelligence weapon
 * (`enemy:hit` `mana`); casting spends it (`trySpend`).
 * The spell slot holds one spell at a time (`equip`, `cycle`, or `spell:equip-requested` from the UI).
 * Publishes `mana:changed` (when the whole part of the pool changes, so not every frame) and `spell:changed`.
 */
export class MagicState implements Disposable {
  private mana: number;
  private spell: SpellId = SPELL_IDS[0];
  /** Whole part of the pool last published. */
  private published = -1;
  /** Reused payload: regeneration publishes several times a second. */
  private readonly manaEvent = { mana: 0, max: 0 };
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.mana,
    enemies = GAME_CONFIG.enemies,
  ) {
    this.mana = config.max;
    this.unsubscribers = [
      events.on("enemy:hit", ({ kind, killed, mana }) => {
        const gained = mana + (killed ? enemies[kind].mana : 0);
        if (gained > 0) this.gain(gained);
      }),
      events.on("spell:equip-requested", ({ spell }) => this.equip(spell)),
    ];
  }

  get current(): number {
    return this.mana;
  }

  get max(): number {
    return this.config.max;
  }

  /** The spell in the spell slot. */
  get equipped(): SpellId {
    return this.spell;
  }

  /** Refills the pool by `dt` seconds' worth of regeneration. */
  regenerate(dt: number): void {
    if (this.mana >= this.config.max) return;
    this.mana = Math.min(this.config.max, this.mana + this.config.regen * dt);
    if (Math.floor(this.mana) !== this.published) this.publish();
  }

  gain(amount: number): void {
    const mana = Math.min(this.config.max, this.mana + amount);
    if (mana === this.mana) return;
    this.mana = mana;
    this.publish();
  }

  /** Spends `amount` of mana if the pool allows it. */
  trySpend(amount: number): boolean {
    if (amount > this.mana) return false;
    this.mana -= amount;
    this.publish();
    return true;
  }

  equip(spell: SpellId): void {
    if (spell === this.spell) return;
    this.spell = spell;
    this.events.emit("spell:changed", { spell });
  }

  /** Puts the next spell in the slot. */
  cycle(): void {
    this.equip(nextSpell(this.spell));
  }

  snapshot(): MagicSave {
    return { mana: this.mana, spell: this.spell };
  }

  /** Puts back the mana and the spell slot of a saved game. */
  restore({ mana, spell }: MagicSave): void {
    this.mana = Math.min(mana, this.config.max);
    this.spell = spell;
    this.publish();
    this.events.emit("spell:changed", { spell });
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private publish(): void {
    this.published = Math.floor(this.mana);
    this.manaEvent.mana = this.mana;
    this.manaEvent.max = this.config.max;
    this.events.emit("mana:changed", this.manaEvent);
  }
}
