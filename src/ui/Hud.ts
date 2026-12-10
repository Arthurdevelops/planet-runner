import type { Disposable } from "@/core/types";
import type { Currency, GameEventBus } from "@/game/events/GameEvents";
import { el, icon } from "./dom";
import { GEM_ICON, ORB_ICON, PELT_ICON } from "./icons";

const COUNTERS: Record<Currency, { icon: string; label: string }> = {
  gems: { icon: GEM_ICON, label: "gemmes" },
  pelts: { icon: PELT_ICON, label: "peaux" },
  orbs: { icon: ORB_ICON, label: "orbes" },
};

/** Wallet counters (gems, pelts, monster orbs). Reads game state only through events, never by reaching into entities. */
export class Hud implements Disposable {
  private readonly root = el("div", "hud");
  private readonly counters = new Map<Currency, { root: HTMLElement; value: HTMLElement; amount: number }>();
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus) {
    for (const [currency, { icon: svg, label }] of Object.entries(COUNTERS) as [Currency, (typeof COUNTERS)[Currency]][]) {
      const root = el("div", `counter counter--${currency}`);
      const value = el("span", "counter__value", "0");
      root.append(icon(svg, "counter__icon"), value, el("span", "counter__label", label));
      this.root.append(root);
      this.counters.set(currency, { root, value, amount: 0 });
    }
    container.appendChild(this.root);
    this.unsubscribe = events.on("wallet:changed", (balances) => {
      for (const currency of this.counters.keys()) this.setAmount(currency, balances[currency]);
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  private setAmount(currency: Currency, amount: number): void {
    const counter = this.counters.get(currency)!;
    if (amount === counter.amount) return;
    const gained = amount > counter.amount;
    counter.amount = amount;
    counter.value.textContent = String(amount);
    counter.root.classList.remove("counter--gain", "counter--spend");
    void counter.root.offsetWidth; // restart the CSS animation
    counter.root.classList.add(gained ? "counter--gain" : "counter--spend");
  }
}
