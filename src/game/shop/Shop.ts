import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import { ITEMS, type ItemId } from "../items/catalog";

export interface Wallet {
  trySpend(amount: number): boolean;
}

export interface ItemReceiver {
  add(id: ItemId): void;
}

/** Handles `shop:purchase-requested`: pays with the wallet, delivers to the inventory. */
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
    if (!this.wallet.trySpend(ITEMS[id].price)) return false;
    this.inventory.add(id);
    this.events.emit("item:purchased", { itemId: id });
    return true;
  }

  dispose(): void {
    this.unsubscribe();
  }
}
