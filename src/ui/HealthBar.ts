import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, icon } from "./dom";
import { HEART_ICON } from "./icons";

/** Below this ratio the bar turns amber, then red under half of it. */
const LOW_RATIO = 0.5;

/** Player health bar. A pale "chip" trails behind the fill so each loss stays readable. */
export class HealthBar implements Disposable {
  private readonly root = el("div", "health");
  private readonly fill = el("div", "health__fill");
  private readonly chip = el("div", "health__chip");
  private readonly value = el("span", "health__value");
  private health: number;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus, config = GAME_CONFIG.health) {
    const track = el("div", "health__track");
    track.append(this.chip, this.fill);
    this.root.append(icon(HEART_ICON, "health__heart"), track, this.value);
    this.root.setAttribute("role", "meter");
    this.root.setAttribute("aria-label", "Points de vie");
    this.root.setAttribute("aria-valuemin", "0");
    container.appendChild(this.root);

    this.health = config.max;
    this.render(config.max, config.max);
    this.unsubscribe = events.on("health:changed", ({ health, max }) => this.setHealth(health, max));
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  private setHealth(health: number, max: number): void {
    const lost = health < this.health;
    this.health = health;
    this.render(health, max);
    this.root.classList.remove("health--hit", "health--heal");
    void this.root.offsetWidth; // restart the CSS animation
    this.root.classList.add(lost ? "health--hit" : "health--heal");
  }

  private render(health: number, max: number): void {
    const ratio = max > 0 ? health / max : 0;
    const percent = `${ratio * 100}%`;
    this.fill.style.width = percent;
    this.chip.style.width = percent;
    this.value.textContent = String(Math.ceil(health));
    this.root.classList.toggle("health--low", ratio <= LOW_RATIO);
    this.root.classList.toggle("health--critical", ratio <= LOW_RATIO / 2);
    this.root.setAttribute("aria-valuemax", String(max));
    this.root.setAttribute("aria-valuenow", String(health));
  }
}
