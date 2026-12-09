import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";

/** DOM overlay. Reads game state only through events, never by reaching into entities. */
export class Hud implements Disposable {
  private readonly root = document.createElement("div");
  private readonly score = document.createElement("div");
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus) {
    this.root.className = "hud";
    this.score.className = "hud__score";
    const hint = document.createElement("div");
    hint.className = "hud__hint";
    hint.textContent = "Déplace la souris sur la planète : le personnage court vers le curseur";
    this.root.append(this.score, hint);
    container.appendChild(this.root);

    this.setScore(0);
    this.unsubscribe = events.on("score:changed", ({ score }) => this.setScore(score));
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  private setScore(score: number): void {
    this.score.textContent = `Gemmes : ${score}`;
  }
}
