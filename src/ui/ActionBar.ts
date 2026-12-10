import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { isPlaceable, ITEMS, type ItemId } from "@/game/items/catalog";
import { el, icon, keycap } from "./dom";
import { ITEM_ACCENTS, ITEM_ICONS, MOUSE_ICON } from "./icons";

/** Discreet bottom bar listing the actions available right now (contextual key hints). */
export class ActionBar implements Disposable {
  private readonly root = el("div", "action-bar");
  private readonly held = el("span", "action-bar__held");
  private readonly carryGroup = el("span", "action-bar__group");
  private readonly place: HTMLElement;
  private readonly placeLabel = el("span", undefined, "Poser");
  private readonly attack: HTMLElement;
  private readonly sleep: HTMLElement;
  private readonly closeLabel = el("span");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    this.place = action(controls.place, this.placeLabel);
    this.attack = action(controls.attack, "Frapper");
    this.attack.prepend(icon(MOUSE_ICON, "action__icon"), "/");
    this.attack.classList.add("action--highlight");
    this.carryGroup.append(
      this.held,
      this.place,
      this.attack,
      action(controls.stow, "Ranger"),
      el("span", "action-bar__sep"),
    );

    this.sleep = action(controls.sleep, "Dormir");
    this.sleep.classList.add("action--highlight");
    this.sleep.hidden = true;

    const move = el("span", "action");
    move.append(icon(MOUSE_ICON, "action__icon"), "Se déplacer");
    this.root.append(
      this.carryGroup,
      this.sleep,
      move,
      action(controls.shop, "Boutique"),
      action(controls.inventory, "Inventaire"),
      action(controls.view, "Vue"),
      action(controls.close, this.closeLabel),
    );
    container.appendChild(this.root);

    this.setHeld(null);
    this.setPanelOpen(false);
    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.setHeld(held)),
      events.on("placement:changed", ({ canPlace }) => {
        this.place.classList.toggle("action--disabled", !canPlace);
        this.placeLabel.textContent = canPlace ? "Poser" : "Pas de place ici";
      }),
      events.on("sleep:changed", ({ canSleep }) => (this.sleep.hidden = !canSleep)),
    ];
  }

  setPanelOpen(open: boolean): void {
    this.closeLabel.textContent = open ? "Fermer" : "Pause";
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }

  private setHeld(id: ItemId | null): void {
    this.carryGroup.hidden = id === null;
    this.root.classList.toggle("action-bar--carrying", id !== null);
    if (!id) return;
    this.place.hidden = !isPlaceable(id);
    this.attack.hidden = isPlaceable(id);
    this.held.style.setProperty("--accent", ITEM_ACCENTS[id]);
    this.held.replaceChildren(icon(ITEM_ICONS[id], "action__icon"), ITEMS[id].label);
  }
}

function action(key: string, label: string | HTMLElement): HTMLElement {
  const item = el("span", "action");
  item.append(keycap(key), label);
  return item;
}
