import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import { ITEM_IDS, type ItemId } from "../items/catalog";

/**
 * Owned items: a bag of counts plus the single item held in the player's hand.
 * Taking an item moves one unit from the bag to the hand. Publishes `inventory:changed`.
 */
export class InventoryState implements Disposable {
  private readonly counts = Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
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
    return this.counts[id] > 0 || this.heldItem === id;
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

  dispose(): void {
    this.unsubscribe();
  }

  private publish(): void {
    this.events.emit("inventory:changed", { counts: { ...this.counts }, held: this.heldItem });
  }
}
