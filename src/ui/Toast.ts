import type { Disposable } from "@/core/types";
import { GAME_CONFIG } from "@/config/game.config";
import type { EnemyKind, GameEventBus, SpellFailure, WorldId } from "@/game/events/GameEvents";
import { ITEMS, type ItemDefinition } from "@/game/items/catalog";
import { el } from "./dom";

const VISIBLE_MS = 1800;
/** Arrivals stay on screen a little longer: the veil is lifting. */
const ARRIVAL_MS = 3200;

const VICTORIES: Record<EnemyKind, string> = {
  wolf: "Loup vaincu ! Ramasse sa peau et son orbe",
  warg: "Warg abattu ! Ramasse ses gemmes et ses orbes",
  orc: "Orc terrassé ! Ramasse ses gemmes et ses orbes",
  goblin: "Gobelin vaincu ! Ramasse ses gemmes et son orbe",
  warlord: "Seigneur de guerre terrassé ! Un beau butin t'attend",
  troll: "Troll des cavernes abattu ! Un beau butin t'attend",
  golem: "Golem de pierre brisé ! Ses orbes sont à toi",
};

const SPELL_FAILURES: Record<SpellFailure, string> = {
  mana: "Pas assez de magie",
  "full-health": "Santé déjà au maximum",
};

/** Purchase message of each kind of item: weapons take a loadout slot, outfits are put on if the slot is free. */
const PURCHASES: Record<ItemDefinition["kind"], (label: string) => string> = {
  placeable: (label) => `Ajouté à l'inventaire : ${label}`,
  weapon: (label) => `Nouvelle arme : ${label}`,
  cosmetic: (label) => `Nouvelle tenue : ${label}`,
};

const ARRIVALS: Record<WorldId, (label: string) => string> = {
  home: (label) => `De retour sur ${label}`,
  gloom: (label) => `Bienvenue sur ${label}… Une faille temporelle vous ramènera chez vous`,
};

/** Short feedback message above the action bar. */
export class Toast implements Disposable {
  private readonly root = el("div", "toast");
  private hideTimer = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    container.appendChild(this.root);
    this.unsubscribers = [
      events.on("item:purchased", ({ itemId }) => {
        const { kind, label } = ITEMS[itemId];
        this.show(PURCHASES[kind](label));
      }),
      events.on("placement:blocked", () => this.show("Pas assez de place ici", true)),
      events.on("spell:failed", ({ reason }) => this.show(SPELL_FAILURES[reason], true)),
      events.on("enemy:hit", ({ kind, killed }) => {
        if (killed) this.show(VICTORIES[kind]);
      }),
      events.on("world:changed", ({ world, arrived }) => {
        if (arrived) this.show(ARRIVALS[world](GAME_CONFIG.worlds[world].label), false, ARRIVAL_MS);
      }),
      events.on("sleep:finished", ({ reason }) =>
        this.show(reason === "tent" ? "Nuit réparatrice : santé au maximum" : "Vous reprenez vos esprits…"),
      ),
    ];
  }

  show(message: string, warning = false, duration = VISIBLE_MS): void {
    this.root.textContent = message;
    this.root.classList.toggle("toast--warning", warning);
    this.root.classList.add("toast--visible");
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.root.classList.remove("toast--visible"), duration);
  }

  dispose(): void {
    window.clearTimeout(this.hideTimer);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }
}
