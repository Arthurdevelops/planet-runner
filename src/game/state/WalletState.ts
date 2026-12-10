import type { Disposable } from "@/core/types";
import type { Balances, Currency, GameEventBus } from "../events/GameEvents";

/**
 * Balance of every currency: gems are collected on the planets (and dropped by the greenskins, wargs and golems)
 * and spent in the shop, pelts are dropped by slain wolves, monster orbs by every slain enemy.
 * Publishes `wallet:changed`.
 */
export class WalletState implements Disposable {
  private readonly balances: Record<Currency, number> = { gems: 0, pelts: 0, orbs: 0 };
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly events: GameEventBus) {
    this.unsubscribers = [
      events.on("gem:collected", () => this.earn("gems", 1)),
      events.on("pelt:collected", () => this.earn("pelts", 1)),
      events.on("orb:collected", () => this.earn("orbs", 1)),
    ];
  }

  balance(currency: Currency): number {
    return this.balances[currency];
  }

  earn(currency: Currency, amount: number): void {
    this.balances[currency] += amount;
    this.publish();
  }

  /** Spends `amount` of `currency` if the balance allows it. */
  trySpend(currency: Currency, amount: number): boolean {
    if (amount > this.balances[currency]) return false;
    this.balances[currency] -= amount;
    this.publish();
    return true;
  }

  snapshot(): Balances {
    return { ...this.balances };
  }

  /** Puts back the balances of a saved game. */
  restore(balances: Balances): void {
    Object.assign(this.balances, balances);
    this.publish();
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private publish(): void {
    this.events.emit("wallet:changed", { ...this.balances });
  }
}
