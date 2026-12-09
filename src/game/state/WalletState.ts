import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";

/** Gem balance: earned by collecting gems, spent in the shop. Publishes `wallet:changed`. */
export class WalletState implements Disposable {
  private gems = 0;
  private readonly unsubscribe: () => void;

  constructor(private readonly events: GameEventBus) {
    this.unsubscribe = events.on("gem:collected", () => this.earn(1));
  }

  get balance(): number {
    return this.gems;
  }

  earn(amount: number): void {
    this.gems += amount;
    this.publish();
  }

  /** Spends `amount` gems if the balance allows it. */
  trySpend(amount: number): boolean {
    if (amount > this.gems) return false;
    this.gems -= amount;
    this.publish();
    return true;
  }

  dispose(): void {
    this.unsubscribe();
  }

  private publish(): void {
    this.events.emit("wallet:changed", { gems: this.gems });
  }
}
