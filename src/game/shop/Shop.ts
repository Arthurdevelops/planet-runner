import type { Disposable } from "@/core/types";
import type { Currency, GameEventBus } from "../events/GameEvents";
import { ITEMS, type ItemId } from "../items/catalog";

export interface Wallet {
  trySpend(currency: Currency, amount: number): boolean;
}

export interface ItemReceiver {
  add(id: ItemId): void;
  /** Whether at least one `id` is in the bag or in hand. */
  owns(id: ItemId): boolean;
}

/** Handles `shop:purchase-requested`: pays with the wallet, delivers to the inventory. Weapons sell once. */
export class Shop implements Disposable {
  private readonly unsubscribe: () => void;

  constructor(
    private readonly events: GameEventBus,
    private readonly wallet: Wallet,
    private readonly inventory: ItemReceiver,
  ) {
    this.unsubscribe = events.on("shop:purchase-requested", ({ itemId }) => this.buy(itemId));
  }

  buy(id: ItemId): boolean {
    const item = ITEMS[id];
    if (item.kind === "weapon" && this.inventory.owns(id)) return false;
    if (!this.wallet.trySpend("gems", item.price)) return false;
    this.inventory.add(id);
    this.events.emit("item:purchased", { itemId: id });
    return true;
  }

  dispose(): void {
    this.unsubscribe();
  }
}
