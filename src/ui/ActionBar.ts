import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { isPlaceable, isWeapon, ITEMS, type ItemId, type Vendor, type WeaponAttack } from "@/game/items/catalog";
import { el, icon, keycap } from "./dom";
import { ITEM_ACCENTS, ITEM_ICONS, MOUSE_ICON } from "./icons";

/**
 * Discreet bottom bar listing the actions available right now (contextual key hints: attack, throw or shoot,
 * switch weapons, sleep, trade, read the stele). The anchor hint is also a button: holding it down does the same as holding its key.
 */
export class ActionBar implements Disposable {
  private readonly root = el("div", "action-bar");
  private readonly held = el("span", "action-bar__held");
  private readonly carryGroup = el("span", "action-bar__group");
  private readonly place: HTMLElement;
  private readonly placeLabel = el("span", undefined, "Poser");
  private readonly attack: HTMLElement;
  private readonly attackLabel = el("span", undefined, "Frapper");
  private readonly switchWeapon: HTMLElement;
  private readonly sleep: HTMLElement;
  private readonly trade: HTMLElement;
  private readonly tradeLabel = el("span");
  /** The merchants the player stands at, the last one met last (the trade key opens its stall). */
  private trading: Vendor[] = [];
  /** At the foot of the Stele of the Ancients: the trade key reads it (when no merchant is at hand). */
  private reading = false;
  private readonly moveLabel = el("span", undefined, "Se déplacer");
  private readonly anchor = el("button", "action action--button");
  private readonly anchorLabel = el("span");
  private anchorHeld = false;
  private readonly closeLabel = el("span");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls) {
    this.place = action(controls.place, this.placeLabel);
    this.attack = action(controls.attack, this.attackLabel);
    this.attack.prepend(icon(MOUSE_ICON, "action__icon"), "/");
    this.attack.classList.add("action--highlight");
    this.carryGroup.append(
      this.held,
      this.place,
      this.attack,
      action(controls.stow, "Ranger"),
      el("span", "action-bar__sep"),
    );

    // The wheel switches weapons too.
    this.switchWeapon = action(controls.switchWeapon, "Changer d'arme");
    this.switchWeapon.prepend(icon(MOUSE_ICON, "action__icon"), "/");
    this.switchWeapon.hidden = true;

    this.sleep = action(controls.sleep, "Dormir");
    this.sleep.classList.add("action--highlight");
    this.sleep.hidden = true;
    this.trade = action(controls.trade, this.tradeLabel);
    this.trade.classList.add("action--highlight");
    this.trade.hidden = true;

    const move = el("span", "action");
    move.append(icon(MOUSE_ICON, "action__icon"), this.moveLabel);
    this.anchor.type = "button";
    // Never focused: Space (attack) would otherwise click it again.
    this.anchor.tabIndex = -1;
    this.anchor.append(keycap(controls.anchor), this.anchorLabel);
    // Held down like its key: captured, so the release is heard wherever the pointer goes.
    this.anchor.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      this.anchor.setPointerCapture(event.pointerId);
      this.anchorHeld = true;
      events.emit("anchor:requested", { anchored: true });
    });
    const release = () => {
      if (!this.anchorHeld) return;
      this.anchorHeld = false;
      events.emit("anchor:requested", { anchored: false });
    };
    this.anchor.addEventListener("pointerup", release);
    this.anchor.addEventListener("pointercancel", release);
    this.anchor.addEventListener("lostpointercapture", release);
    this.root.append(
      this.carryGroup,
      this.switchWeapon,
      this.sleep,
      this.trade,
      move,
      this.anchor,
      action(controls.inventory, "Inventaire"),
      action(controls.character, "Personnage"),
      action(controls.view, "Vue"),
      action(controls.close, this.closeLabel),
    );
    container.appendChild(this.root);

    this.setHeld(null);
    this.setPanelOpen(false);
    this.setAnchored(false);
    this.unsubscribers = [
      events.on("inventory:changed", ({ held, weapons }) => {
        this.setHeld(held);
        this.switchWeapon.hidden = !weapons[0] || !weapons[1];
      }),
      events.on("placement:changed", ({ canPlace }) => {
        this.place.classList.toggle("action--disabled", !canPlace);
        this.placeLabel.textContent = canPlace ? "Poser" : "Pas de place ici";
      }),
      events.on("sleep:changed", ({ canSleep }) => (this.sleep.hidden = !canSleep)),
      events.on("merchant:changed", ({ vendor, canTrade }) => {
        this.trading = this.trading.filter((other) => other !== vendor);
        if (canTrade) this.trading.push(vendor);
        this.updateTrade();
      }),
      events.on("lore:changed", ({ canRead }) => {
        this.reading = canRead;
        this.updateTrade();
      }),
      events.on("anchor:changed", ({ anchored }) => this.setAnchored(anchored)),
    ];
  }

  /** The trade key opens the stall of the last merchant met, or else reads the stele. */
  private updateTrade(): void {
    const last = this.trading.at(-1);
    this.trade.hidden = !last && !this.reading;
    this.tradeLabel.textContent = last ? GAME_CONFIG.merchants[last].label : "Lire la stèle";
  }

  setPanelOpen(open: boolean): void {
    this.closeLabel.textContent = open ? "Fermer" : "Pause";
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }

  /** Anchored, the mouse only turns the character: the hints say so until the anchor is released. */
  private setAnchored(anchored: boolean): void {
    this.anchor.classList.toggle("action--highlight", anchored);
    this.anchor.setAttribute("aria-pressed", String(anchored));
    this.anchorLabel.textContent = anchored ? "Sur place" : "Maintenir pour rester sur place";
    this.moveLabel.textContent = anchored ? "Viser" : "Se déplacer";
  }

  private setHeld(id: ItemId | null): void {
    this.carryGroup.hidden = id === null;
    this.root.classList.toggle("action-bar--carrying", id !== null);
    if (!id) return;
    this.place.hidden = !isPlaceable(id);
    this.attack.hidden = isPlaceable(id);
    this.attackLabel.textContent = ATTACK_LABELS[isWeapon(id) ? ITEMS[id].attack : "swing"];
    this.held.style.setProperty("--accent", ITEM_ACCENTS[id]);
    this.held.replaceChildren(icon(ITEM_ICONS[id], "action__icon"), ITEMS[id].label);
  }
}

const ATTACK_LABELS: Readonly<Record<WeaponAttack, string>> = {
  swing: "Frapper",
  throw: "Maintenir pour lancer",
  shoot: "Maintenir pour tirer",
  return: "Lancer",
};

function action(key: string, label: string | HTMLElement): HTMLElement {
  const item = el("span", "action");
  item.append(keycap(key), label);
  return item;
}
