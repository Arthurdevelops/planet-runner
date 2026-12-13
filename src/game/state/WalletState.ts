import type { Disposable } from "@/core/types";
import type { Balances, GameEventBus } from "../events/GameEvents";
import { costEntries, WALLET_ENTRIES, zeroBalances, type Cost, type WalletEntry } from "../items/resources";

/**
 * Balance of every currency and resource: gems are collected on the planets (and dropped by the greenskins, wargs
 * and golems) and spent at the merchants, monster orbs are dropped by every slain enemy, and resources (wolf pelts,
 * goblin horns...) by some of them, more or less rarely. Publishes `wallet:changed`.
 */
export class WalletState implements Disposable {
  private readonly balances = zeroBalances();
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly events: GameEventBus) {
    this.unsubscribers = [
      events.on("gem:collected", () => this.earn("gems", 1)),
      events.on("orb:collected", () => this.earn("orbs", 1)),
      events.on("resource:collected", ({ resource }) => this.earn(resource, 1)),
    ];
  }

  balance(entry: WalletEntry): number {
    return this.balances[entry];
  }

  earn(entry: WalletEntry, amount: number): void {
    this.balances[entry] += amount;
    this.publish();
  }

  /** Whether every entry of `cost` is covered. */
  canAfford(cost: Cost): boolean {
    return costEntries(cost).every(([entry, amount]) => amount <= this.balances[entry]);
  }

  /** Spends the whole `cost` if the balances allow it, nothing otherwise. */
  trySpend(cost: Cost): boolean {
    if (!this.canAfford(cost)) return false;
    for (const [entry, amount] of costEntries(cost)) this.balances[entry] -= amount;
    this.publish();
    return true;
  }

  snapshot(): Balances {
    return { ...this.balances };
  }

  /** Puts back the balances of a saved game. */
  restore(balances: Balances): void {
    for (const entry of WALLET_ENTRIES) this.balances[entry] = balances[entry];
    this.publish();
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private publish(): void {
    this.events.emit("wallet:changed", { ...this.balances });
  }
}
