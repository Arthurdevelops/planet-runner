import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, keycap } from "./dom";

/** Full-screen pause card over the frozen frame. Its backdrop also swallows clicks meant for the canvas. */
export class PauseMenu implements Disposable {
  private readonly root = el("div", "pause");
  private readonly musicLabel = el("span", undefined, "Musique : activée");
  /** Outcome of the last save, cleared each time the menu opens. */
  private readonly saveStatus = el("p", "pause__status");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    const resume = el("button", "pause__resume", "Reprendre");
    resume.type = "button";
    resume.append(keycap(controls.close));
    resume.addEventListener("click", () => events.emit("pause:requested", { paused: false }));

    const save = el("button", "pause__option", "Sauvegarder la partie");
    save.type = "button";
    save.addEventListener("click", () => events.emit("save:requested", {}));
    this.saveStatus.role = "status";

    const music = el("button", "pause__option");
    music.type = "button";
    music.append(this.musicLabel, keycap(controls.music));
    music.addEventListener("click", () => events.emit("music:toggle-requested", {}));

    const card = el("div", "pause__card");
    card.append(el("h2", "pause__title", "Pause"), resume, save, music, this.saveStatus);
    this.root.append(card);
    this.root.inert = true;
    container.appendChild(this.root);

    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => {
        this.root.classList.toggle("pause--open", paused);
        this.root.inert = !paused;
        if (paused) this.showSaveStatus("");
      }),
      events.on("save:finished", ({ saved }) => {
        const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
        this.showSaveStatus(saved ? `Partie sauvegardée à ${time}` : "Impossible de sauvegarder la partie", !saved);
      }),
      events.on("music:changed", ({ muted }) => {
        this.musicLabel.textContent = muted ? "Musique : coupée" : "Musique : activée";
      }),
    ];
  }

  private showSaveStatus(message: string, failed = false): void {
    this.saveStatus.textContent = message;
    this.saveStatus.classList.toggle("pause__status--error", failed);
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
