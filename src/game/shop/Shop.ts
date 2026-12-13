import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import { isUnique, ITEMS, vendorOf, type ItemId, type Vendor } from "../items/catalog";
import type { Cost } from "../items/resources";

export interface Wallet {
  /** Spends the whole `cost`, or nothing. */
  trySpend(cost: Cost): boolean;
}

export interface ItemReceiver {
  add(id: ItemId): void;
  /** Whether at least one `id` is in the bag, in hand, worn or lying in the world. */
  owns(id: ItemId): boolean;
}

/**
 * Handles `shop:purchase-requested`: pays the item's cost with the wallet (a price in a currency, or the resources
 * of an outfit item's recipe), delivers to the inventory.
 * Weapons and outfits sell once. Every item is sold by a wandering merchant: only while the player stands at that
 * merchant (`merchant:changed`).
 */
export class Shop implements Disposable {
  /** The merchants the player stands at. */
  private readonly trading = new Set<Vendor>();
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly wallet: Wallet,
    private readonly inventory: ItemReceiver,
  ) {
    this.unsubscribers = [
      events.on("shop:purchase-requested", ({ itemId }) => this.buy(itemId)),
      events.on("merchant:changed", ({ vendor, canTrade }) => {
        if (canTrade) this.trading.add(vendor);
        else this.trading.delete(vendor);
      }),
    ];
  }

  buy(id: ItemId): boolean {
    const item = ITEMS[id];
    if (!this.trading.has(vendorOf(id))) return false;
    if (isUnique(id) && this.inventory.owns(id)) return false;
    if (!this.wallet.trySpend(item.cost)) return false;
    this.inventory.add(id);
    this.events.emit("item:purchased", { itemId: id });
    return true;
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }
}
