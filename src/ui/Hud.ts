import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, icon } from "./dom";
import { GEM_ICON } from "./icons";

/** Gem balance counter. Reads game state only through events, never by reaching into entities. */
export class Hud implements Disposable {
  private readonly root = el("div", "hud");
  private readonly value = el("span", "hud__value", "0");
  private gems = 0;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus) {
    this.root.append(icon(GEM_ICON, "hud__gem"), this.value, el("span", "hud__label", "gemmes"));
    container.appendChild(this.root);
    this.unsubscribe = events.on("wallet:changed", ({ gems }) => this.setGems(gems));
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  private setGems(gems: number): void {
    const gained = gems > this.gems;
    this.gems = gems;
    this.value.textContent = String(gems);
    this.root.classList.remove("hud--gain", "hud--spend");
    void this.root.offsetWidth; // restart the CSS animation
    this.root.classList.add(gained ? "hud--gain" : "hud--spend");
  }
}
