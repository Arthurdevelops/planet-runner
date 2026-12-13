import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { createControlsHelp } from "./controlsHelp";
import { el, keycap } from "./dom";
import { canGoFullscreen, isFullscreen, onFullscreenChange, toggleFullscreen } from "./fullscreen";

/**
 * Full-screen pause card over the frozen frame. Its backdrop also swallows clicks meant for the canvas.
 * Its options save the game, mute the sound, switch to full screen, show the recap of every control
 * (a second view of the card, with a way back), and go back to the start screen (the game saved first).
 */
export class PauseMenu implements Disposable {
  private readonly root = el("div", "pause");
  private readonly menu = el("div", "pause__view");
  private readonly help = el("div", "pause__view pause__view--help");
  private readonly soundLabel = el("span", undefined, "Son : activé");
  private readonly fullscreenLabel = el("span");
  /** Outcome of the last save, cleared each time the menu opens. */
  private readonly saveStatus = el("p", "pause__status");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    const resume = el("button", "pause__resume", "Reprendre");
    resume.type = "button";
    resume.append(keycap(controls.close));
    resume.addEventListener("click", () => events.emit("pause:requested", { paused: false }));

    const save = option("Sauvegarder la partie", () => events.emit("save:requested", {}));
    this.saveStatus.role = "status";
    const sound = option(this.soundLabel, () => events.emit("sound:toggle-requested", {}));
    sound.append(keycap(controls.sound));
    const fullscreen = option(this.fullscreenLabel, toggleFullscreen);
    fullscreen.hidden = !canGoFullscreen();
    const showHelp = option("Commandes du jeu", () => this.showHelp(true));
    // Saves, then goes back to the start screen to pick another character (or create one).
    const quit = option("Changer de personnage", () => events.emit("quit:requested", {}));
    this.menu.append(el("h2", "pause__title", "Pause"), resume, save, sound, fullscreen, showHelp, quit, this.saveStatus);

    const back = option("← Retour", () => this.showHelp(false));
    back.classList.add("pause__back");
    this.help.append(el("h2", "pause__title", "Commandes"), createControlsHelp(controls), back);
    this.help.hidden = true;

    const card = el("div", "pause__card");
    card.append(this.menu, this.help);
    this.root.append(card);
    this.root.inert = true;
    container.appendChild(this.root);

    this.setFullscreen(isFullscreen());
    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => {
        this.root.classList.toggle("pause--open", paused);
        this.root.inert = !paused;
        if (paused) {
          this.showSaveStatus("");
          this.showHelp(false);
        }
      }),
      events.on("save:finished", ({ saved }) => {
        const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
        this.showSaveStatus(saved ? `Partie sauvegardée à ${time}` : "Impossible de sauvegarder la partie", !saved);
      }),
      events.on("sound:changed", ({ muted }) => {
        this.soundLabel.textContent = muted ? "Son : coupé" : "Son : activé";
      }),
      onFullscreenChange((fullscreen) => this.setFullscreen(fullscreen)),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }

  private showHelp(visible: boolean): void {
    this.menu.hidden = visible;
    this.help.hidden = !visible;
  }

  private setFullscreen(fullscreen: boolean): void {
    this.fullscreenLabel.textContent = fullscreen ? "Quitter le plein écran" : "Plein écran";
  }

  private showSaveStatus(message: string, failed = false): void {
    this.saveStatus.textContent = message;
    this.saveStatus.classList.toggle("pause__status--error", failed);
  }
}

function option(label: string | HTMLElement, onClick: () => void): HTMLButtonElement {
  const button = el("button", "pause__option");
  button.type = "button";
  button.append(label);
  button.addEventListener("click", onClick);
  return button;
}
