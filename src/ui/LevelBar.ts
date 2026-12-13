import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, keycap } from "./dom";

/**
 * Level and experience, under the mana bar. While characteristic points wait to be spent, a badge says how many
 * and which key opens the character sheet; reaching a level makes the bar flash.
 */
export class LevelBar implements Disposable {
  private readonly root = el("div", "level");
  private readonly label = el("span", "level__label");
  private readonly fill = el("div", "level__fill");
  private readonly points = el("span", "level__points");
  private readonly pointsCount = el("span");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    const track = el("div", "level__track");
    track.append(this.fill);
    this.points.append(this.pointsCount, keycap(controls.character));
    this.points.hidden = true;
    this.root.append(this.label, track, this.points);
    this.root.setAttribute("role", "meter");
    this.root.setAttribute("aria-label", "Expérience");
    this.root.setAttribute("aria-valuemin", "0");
    this.label.textContent = "Niv. 1";
    container.appendChild(this.root);

    this.unsubscribers = [
      events.on("character:changed", ({ level, xp, xpToNext, unspent }) => {
        this.label.textContent = `Niv. ${level}`;
        this.fill.style.width = `${xpToNext > 0 ? (xp / xpToNext) * 100 : 100}%`;
        this.root.setAttribute("aria-valuemax", String(xpToNext));
        this.root.setAttribute("aria-valuenow", String(Math.floor(xp)));
        this.points.hidden = unspent === 0;
        this.pointsCount.textContent = `+${unspent}`;
        this.points.title = `${unspent} point${unspent > 1 ? "s" : ""} de caractéristique à répartir`;
      }),
      events.on("character:leveled-up", () => {
        this.root.classList.remove("level--up");
        void this.root.offsetWidth; // restart the CSS animation
        this.root.classList.add("level--up");
      }),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
