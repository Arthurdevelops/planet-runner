import type { Disposable } from "@/core/types";
import type { Appearance } from "../character/appearance";
import type { ConsumableFailure, GameEventBus } from "../events/GameEvents";
import { ITEMS, type ConsumableId } from "../items/catalog";

/** The bag, seen from the consumables in it. */
export interface ConsumableStore {
  count(id: ConsumableId): number;
  /** Uses up one `id`; false when there is none. */
  consume(id: ConsumableId): boolean;
}

/** Health or mana: how much there is, out of how much. */
export interface Gauge {
  readonly current: number;
  readonly max: number;
}

export interface ManaPool extends Gauge {
  gain(amount: number): void;
}

/** The characteristic points spent, which a potion of oblivion gives back. */
export interface Respec {
  readonly spent: number;
  resetStats(): void;
}

/** Who changes how the character looks (the application, which owns the profile). */
export interface Looks {
  reshape(appearance: Appearance): void;
}

/**
 * Uses up the consumables of the inventory (`item:use-requested`), each by its `effect`:
 * - `heal`: restores its `amount` of health (`player:healed`);
 * - `mana`: restores its `amount` of mana;
 * - `respec`: gives back every characteristic point spent;
 * - `reshape`: nothing at first: the UI shows the looks to choose (`appearance:edit-started`); the potion is only
 *   used up once new looks are confirmed (`appearance:change-requested`), so closing the panel keeps it.
 * A consumable that would do nothing (full health or mana, no point spent) is kept (`item:use-failed`).
 * Publishes `item:used`.
 */
export class Consumables implements Disposable {
  /** The metamorphosis potion uncorked, waiting for new looks. */
  private reshaping: ConsumableId | null = null;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly store: ConsumableStore,
    private readonly health: Gauge,
    private readonly mana: ManaPool,
    private readonly character: Respec,
    private readonly looks: Looks,
  ) {
    this.unsubscribers = [
      events.on("item:use-requested", ({ itemId }) => this.use(itemId)),
      events.on("appearance:change-requested", ({ appearance }) => this.reshape(appearance)),
    ];
  }

  use(id: ConsumableId): void {
    if (this.store.count(id) === 0) return;
    const { effect, amount = 0 } = ITEMS[id];
    switch (effect) {
      case "heal":
        if (this.health.current >= this.health.max) return this.fail(id, "full-health");
        this.store.consume(id);
        this.events.emit("player:healed", { amount });
        break;
      case "mana":
        if (this.mana.current >= this.mana.max) return this.fail(id, "full-mana");
        this.store.consume(id);
        this.mana.gain(amount);
        break;
      case "respec":
        if (this.character.spent === 0) return this.fail(id, "nothing-spent");
        this.store.consume(id);
        this.character.resetStats();
        break;
      case "reshape":
        this.reshaping = id;
        this.events.emit("appearance:edit-started", {});
        return;
    }
    this.events.emit("item:used", { itemId: id });
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private reshape(appearance: Appearance): void {
    const id = this.reshaping;
    this.reshaping = null;
    if (!id || !this.store.consume(id)) return;
    this.looks.reshape(appearance);
    this.events.emit("item:used", { itemId: id });
  }

  private fail(itemId: ConsumableId, reason: ConsumableFailure): void {
    this.events.emit("item:use-failed", { itemId, reason });
  }
}
