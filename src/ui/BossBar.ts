import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el } from "./dom";

/**
 * The final boss's health bar, wide at the top of the screen with its name: shown while it fights the player
 * (`boss:changed` with `engaged`), red and pulsing once it rages. Hidden on every new planet.
 */
export class BossBar implements Disposable {
  private readonly root = el("div", "boss-bar");
  private readonly name = el("p", "boss-bar__name");
  private readonly fill = el("div", "boss-bar__fill");
  private readonly chip = el("div", "boss-bar__chip");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    const track = el("div", "boss-bar__track");
    track.append(this.chip, this.fill);
    this.root.append(this.name, track);
    this.root.setAttribute("role", "meter");
    this.root.setAttribute("aria-valuemin", "0");
    this.root.setAttribute("aria-valuemax", "100");
    container.appendChild(this.root);
    this.unsubscribers = [
      events.on("boss:changed", ({ name, health, engaged, enraged }) => {
        const percent = `${health * 100}%`;
        this.name.textContent = enraged ? `${name} — enragé !` : name;
        this.root.setAttribute("aria-label", `Vie de ${name}`);
        this.root.setAttribute("aria-valuenow", String(Math.round(health * 100)));
        this.fill.style.width = this.chip.style.width = percent;
        this.root.classList.toggle("boss-bar--visible", engaged);
        this.root.classList.toggle("boss-bar--enraged", enraged);
      }),
      events.on("world:changed", () => this.root.classList.remove("boss-bar--visible")),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
