import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import { ITEM_IDS, type ItemId } from "../items/catalog";
import type { InventorySave } from "../save/SaveData";

/**
 * Owned items: a bag of counts plus the single item held in the player's hand.
 * Taking an item moves one unit from the bag to the hand. Items thrown out of the hand
 * (the spear) stay owned while they lie in the world ("away") until retrieved.
 * Publishes `inventory:changed`.
 */
export class InventoryState implements Disposable {
  private readonly counts = zeroCounts();
  private readonly away = zeroCounts();
  private heldItem: ItemId | null = null;
  private readonly unsubscribe: () => void;

  constructor(private readonly events: GameEventBus) {
    this.unsubscribe = events.on("inventory:take-requested", ({ itemId }) => this.take(itemId));
  }

  get held(): ItemId | null {
    return this.heldItem;
  }

  count(id: ItemId): number {
    return this.counts[id];
  }

  owns(id: ItemId): boolean {
    return this.counts[id] > 0 || this.heldItem === id || this.away[id] > 0;
  }

  add(id: ItemId): void {
    this.counts[id]++;
    this.publish();
  }

  /** Puts one `id` in the hand; whatever was held goes back to the bag. */
  take(id: ItemId): boolean {
    if (this.heldItem === id) return true;
    if (this.counts[id] === 0) return false;
    if (this.heldItem) this.counts[this.heldItem]++;
    this.counts[id]--;
    this.heldItem = id;
    this.publish();
    return true;
  }

  /** Puts the held item back in the bag. */
  stow(): void {
    if (!this.heldItem) return;
    this.counts[this.heldItem]++;
    this.heldItem = null;
    this.publish();
  }

  /** Removes the held item for good: it now lives in the world. */
  consumeHeld(): void {
    if (!this.heldItem) return;
    this.heldItem = null;
    this.publish();
  }

  /** The held item left the hand (thrown) but stays owned until `retrieve`. */
  releaseHeld(): void {
    if (!this.heldItem) return;
    this.away[this.heldItem]++;
    this.heldItem = null;
    this.publish();
  }

  /** Picks an item back up from the world: into the hand if it is empty, otherwise into the bag. */
  retrieve(id: ItemId): void {
    if (this.away[id] === 0) return;
    this.away[id]--;
    if (this.heldItem) this.counts[id]++;
    else this.heldItem = id;
    this.publish();
  }

  /** Items lying in the world (a thrown spear) are saved in the bag: the world they lie in is not saved. */
  snapshot(): InventorySave {
    const counts = Object.fromEntries(ITEM_IDS.map((id) => [id, this.counts[id] + this.away[id]]));
    return { counts: counts as Record<ItemId, number>, held: this.heldItem };
  }

  /** Puts back the items of a saved game. */
  restore({ counts, held }: InventorySave): void {
    Object.assign(this.counts, counts);
    Object.assign(this.away, zeroCounts());
    this.heldItem = held;
    this.publish();
  }

  dispose(): void {
    this.unsubscribe();
  }

  private publish(): void {
    this.events.emit("inventory:changed", { counts: { ...this.counts }, held: this.heldItem, away: { ...this.away } });
  }
}

function zeroCounts(): Record<ItemId, number> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
