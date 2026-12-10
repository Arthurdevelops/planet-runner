import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { ITEMS } from "@/game/items/catalog";
import { el } from "./dom";

const VISIBLE_MS = 1800;

/** Short feedback message above the action bar. */
export class Toast implements Disposable {
  private readonly root = el("div", "toast");
  private hideTimer = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    container.appendChild(this.root);
    this.unsubscribers = [
      events.on("item:purchased", ({ itemId }) => this.show(`Ajouté à l'inventaire : ${ITEMS[itemId].label}`)),
      events.on("placement:blocked", () => this.show("Pas assez de place ici", true)),
      events.on("wolf:hit", ({ killed }) => {
        if (killed) this.show("Loup vaincu ! Ramasse sa peau");
      }),
      events.on("sleep:finished", ({ reason }) =>
        this.show(reason === "tent" ? "Nuit réparatrice : santé au maximum" : "Vous reprenez vos esprits…"),
      ),
    ];
  }

  show(message: string, warning = false): void {
    this.root.textContent = message;
    this.root.classList.toggle("toast--warning", warning);
    this.root.classList.add("toast--visible");
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.root.classList.remove("toast--visible"), VISIBLE_MS);
  }

  dispose(): void {
    window.clearTimeout(this.hideTimer);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
