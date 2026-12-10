import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, keycap } from "./dom";

/** Full-screen pause card over the frozen frame. Its backdrop also swallows clicks meant for the canvas. */
export class PauseMenu implements Disposable {
  private readonly root = el("div", "pause");
  private readonly musicLabel = el("span", undefined, "Musique : activée");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    const resume = el("button", "pause__resume", "Reprendre");
    resume.type = "button";
    resume.append(keycap(controls.close));
    resume.addEventListener("click", () => events.emit("pause:requested", { paused: false }));

    const music = el("button", "pause__option");
    music.type = "button";
    music.append(this.musicLabel, keycap(controls.music));
    music.addEventListener("click", () => events.emit("music:toggle-requested", {}));

    const card = el("div", "pause__card");
    card.append(el("h2", "pause__title", "Pause"), resume, music);
    this.root.append(card);
    this.root.inert = true;
    container.appendChild(this.root);

    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => {
        this.root.classList.toggle("pause--open", paused);
        this.root.inert = !paused;
      }),
      events.on("music:changed", ({ muted }) => {
        this.musicLabel.textContent = muted ? "Musique : coupée" : "Musique : activée";
      }),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
