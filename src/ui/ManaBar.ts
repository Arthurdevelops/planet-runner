import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, icon } from "./dom";
import { MANA_ICON } from "./icons";

/** Player mana bar, under the health bar; it glows when the pool fills up again after a slain enemy. */
export class ManaBar implements Disposable {
  private readonly root = el("div", "mana");
  private readonly fill = el("div", "mana__fill");
  private readonly value = el("span", "mana__value");
  private mana: number;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus, config = GAME_CONFIG.mana) {
    const track = el("div", "mana__track");
    track.append(this.fill);
    this.root.append(icon(MANA_ICON, "mana__star"), track, this.value);
    this.root.setAttribute("role", "meter");
    this.root.setAttribute("aria-label", "Magie");
    this.root.setAttribute("aria-valuemin", "0");
    container.appendChild(this.root);

    this.mana = config.max;
    this.render(config.max, config.max);
    this.unsubscribe = events.on("mana:changed", ({ mana, max }) => this.setMana(mana, max));
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  private setMana(mana: number, max: number): void {
    // Regeneration is a trickle: only a real gain (a slain enemy) or a spend is underlined.
    const change = mana - this.mana;
    this.mana = mana;
    this.render(mana, max);
    if (Math.abs(change) < 2) return;
    this.root.classList.remove("mana--gain", "mana--spend");
    void this.root.offsetWidth; // restart the CSS animation
    this.root.classList.add(change > 0 ? "mana--gain" : "mana--spend");
  }

  private render(mana: number, max: number): void {
    const ratio = max > 0 ? mana / max : 0;
    this.fill.style.width = `${ratio * 100}%`;
    this.value.textContent = String(Math.floor(mana));
    this.root.setAttribute("aria-valuemax", String(max));
    this.root.setAttribute("aria-valuenow", String(Math.floor(mana)));
  }
}
