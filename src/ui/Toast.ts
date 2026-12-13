import type { Disposable } from "@/core/types";
import { GAME_CONFIG } from "@/config/game.config";
import type { ConsumableFailure, EnemyKind, GameEventBus, SpellFailure, WorldId } from "@/game/events/GameEvents";
import { ITEMS, type ConsumableEffect, type ItemDefinition } from "@/game/items/catalog";
import { el, keyLabel } from "./dom";

const VISIBLE_MS = 1800;
/** A level reached stays longer, and the victory message of the same blow does not cover it. */
const LEVEL_UP_MS = 3200;
/** Arrivals stay on screen a little longer: the veil is lifting. */
const ARRIVAL_MS = 3200;

const VICTORIES: Record<EnemyKind, string> = {
  wolf: "Loup vaincu ! Ramasse son butin",
  warg: "Warg abattu ! Ramasse son butin",
  orc: "Orc terrassé ! Ramasse son butin",
  goblin: "Gobelin vaincu ! Ramasse son butin",
  warlord: "Seigneur de guerre terrassé ! Un beau butin t'attend",
  troll: "Troll des cavernes abattu ! Un beau butin t'attend",
  golem: "Golem de pierre brisé ! Son butin est à toi",
  warchief: "Gorrak le Titan est tombé ! Tu es le héros de Valdrak",
};

const SPELL_FAILURES: Record<SpellFailure, string> = {
  mana: "Pas assez de magie",
  "full-health": "Santé déjà au maximum",
};

const CONSUMABLE_FAILURES: Record<ConsumableFailure, string> = {
  "full-health": "Santé déjà au maximum",
  "full-mana": "Magie déjà au maximum",
  "nothing-spent": "Aucun point de caractéristique à oublier",
};

/** What each consumable did. */
const USES: Record<ConsumableEffect, string> = {
  heal: "Glou glou… tes blessures se referment",
  mana: "Glou glou… ta magie revient",
  respec: `Tout est oublié : tes points sont à répartir de nouveau (${keyLabel(GAME_CONFIG.controls.character)})`,
  reshape: "Métamorphose réussie !",
};

/** Purchase message of each kind of item: weapons take a loadout slot, outfits are put on if the slot is free. */
const PURCHASES: Record<ItemDefinition["kind"], (label: string) => string> = {
  placeable: (label) => `Ajouté à l'inventaire : ${label}`,
  consumable: (label) => `Ajouté à l'inventaire : ${label}`,
  weapon: (label) => `Nouvelle arme : ${label}`,
  cosmetic: (label) => `Tenue fabriquée : ${label}`,
};

const ARRIVALS: Record<WorldId, (label: string) => string> = {
  home: (label) => `De retour sur ${label}`,
  gloom: (label) => `Bienvenue sur ${label}… Une faille temporelle vous ramènera chez vous`,
  giant: (label) => `Bienvenue sur ${label}… Suivez la colonne de lumière jusqu'à l'arène`,
};

/** Short feedback message above the action bar. */
export class Toast implements Disposable {
  private readonly root = el("div", "toast");
  private hideTimer = 0;
  /** Until then, the message on screen (a level reached) is not replaced. */
  private keepUntil = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    container.appendChild(this.root);
    this.unsubscribers = [
      events.on("item:purchased", ({ itemId }) => {
        const { kind, label } = ITEMS[itemId];
        this.show(PURCHASES[kind](label));
      }),
      events.on("placement:blocked", () => this.show("Pas assez de place ici", true)),
      events.on("gateway:locked", ({ destination, minLevel }) =>
        this.show(`Le portail vers ${GAME_CONFIG.worlds[destination].label} s'ouvre au niveau ${minLevel}`, true, ARRIVAL_MS),
      ),
      events.on("boss:summoned", () => this.show(`${GAME_CONFIG.boss.name} appelle des renforts !`, true)),
      events.on("spell:failed", ({ reason }) => this.show(SPELL_FAILURES[reason], true)),
      events.on("item:used", ({ itemId }) => this.show(USES[ITEMS[itemId].effect], false, LEVEL_UP_MS)),
      events.on("item:use-failed", ({ reason }) => this.show(CONSUMABLE_FAILURES[reason], true)),
      events.on("enemy:hit", ({ kind, killed }) => {
        if (killed) this.show(VICTORIES[kind]);
      }),
      events.on("world:changed", ({ world, arrived }) => {
        if (arrived) this.show(ARRIVALS[world](GAME_CONFIG.worlds[world].label), false, ARRIVAL_MS);
      }),
      events.on("character:leveled-up", ({ level, points }) =>
        this.show(
          `Niveau ${level} ! +${points} points de caractéristique à répartir (${keyLabel(GAME_CONFIG.controls.character)})`,
          false,
          LEVEL_UP_MS,
          true,
        ),
      ),
      events.on("sleep:finished", ({ reason }) =>
        this.show(reason === "tent" ? "Nuit réparatrice : santé au maximum" : "Vous reprenez vos esprits…"),
      ),
    ];
  }

  /** `keep`: no other message replaces this one while it shows. */
  show(message: string, warning = false, duration = VISIBLE_MS, keep = false): void {
    const now = performance.now();
    if (now < this.keepUntil && !keep) return;
    if (keep) this.keepUntil = now + duration;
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
