import { GAME_CONFIG } from "@/config/game.config";
import type { GameEventBus } from "@/game/events/GameEvents";
import {
  COSMETIC_SLOTS,
  isCosmetic,
  isPlaceable,
  isWeapon,
  ITEM_IDS,
  ITEMS,
  WEAPON_SLOTS,
  type CosmeticSlot,
  type ItemId,
  type Loadout,
  type Outfit,
  type WeaponId,
  type WeaponSlot,
} from "@/game/items/catalog";
import { RARITY_COLORS, RARITY_LABELS, RESOURCE_IDS, RESOURCES, type ResourceId } from "@/game/items/resources";
import { el, icon, keycap } from "../dom";
import { ITEM_ACCENTS, ITEM_ICONS, WALLET_ICONS } from "../icons";
import { itemBonus } from "../statTexts";
import { DIGIT_KEYS, Panel } from "./Panel";

interface InventorySlot {
  readonly root: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly detail: HTMLElement;
  readonly action: HTMLElement;
  readonly key: HTMLElement;
  /** Weapons only: buttons that make it the primary or the secondary weapon. */
  readonly roles: readonly HTMLButtonElement[];
}

type Section = "weapons" | "outfit" | "bag";

const SECTION_TITLES: Readonly<Record<Section, string>> = { weapons: "Armes", outfit: "Tenue", bag: "Sac" };
const ROLE_LABELS: Readonly<Record<WeaponSlot, string>> = { 0: "Principale", 1: "Secondaire" };
const SLOT_LABELS: Readonly<Record<CosmeticSlot, string>> = { head: "Coiffe", torso: "Armure", back: "Cape" };

function sectionOf(id: ItemId): Section {
  if (isWeapon(id)) return "weapons";
  return isCosmetic(id) ? "outfit" : "bag";
}

/**
 * Owned items, in three sections:
 * - weapons: picking one draws it (`inventory:take-requested`); its two buttons make it the primary or the
 *   secondary weapon (`loadout:assign-requested`). A weapon lying in the world is listed, greyed out;
 * - outfit: picking an item puts it on, or takes it off (`outfit:wear-requested`); the panel stays open;
 * - bag: picking a placeable takes it in hand (`inventory:take-requested`).
 * Taking something in hand closes the panel. Below, the resources dropped by enemies, in their rarity's color.
 */
export class InventoryPanel extends Panel {
  private readonly slots = new Map<ItemId, InventorySlot>();
  private readonly sections: Readonly<Record<Section, HTMLElement>>;
  private readonly empty: HTMLElement;
  private readonly resourcesTitle = el("h3", "panel__section", "Ressources");
  private readonly resourceGrid = el("div", "resources");
  private readonly resourceTiles = new Map<ResourceId, { root: HTMLElement; count: HTMLElement }>();
  private counts = zeroCounts();
  private away = zeroCounts();
  private held: ItemId | null = null;
  private weapons: Loadout = [null, null];
  private outfit: Outfit = { head: null, torso: null, back: null };
  /** Ids of the listed slots, in number-key order. */
  private shown: ItemId[] = [];
  private readonly unsubscribers: (() => void)[];

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    private readonly onClose: () => void,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title: "Inventaire", shortcut: controls.inventory, onClose });
    this.footer.append("Change d'arme avec", keycap(controls.switchWeapon), "\u00a0ou la molette");

    this.empty = el("p", "panel__empty");
    this.empty.append("Ton sac est vide. Achète des objets dans la boutique", keycap(controls.shop));
    this.list.append(this.empty);
    this.sections = {
      weapons: el("h3", "panel__section", SECTION_TITLES.weapons),
      outfit: el("h3", "panel__section", SECTION_TITLES.outfit),
      bag: el("h3", "panel__section", SECTION_TITLES.bag),
    };

    let section: Section | null = null;
    for (const id of [...ITEM_IDS].sort((a, b) => sectionRank(a) - sectionRank(b))) {
      if (sectionOf(id) !== section) {
        section = sectionOf(id);
        this.list.append(this.sections[section]);
      }
      const slot = this.createSlot(id);
      this.list.append(slot.root);
      this.slots.set(id, slot);
    }

    this.list.append(this.resourcesTitle, this.resourceGrid);
    for (const id of RESOURCE_IDS) {
      const { label, rarity, source } = RESOURCES[id];
      const root = el("div", "resource");
      root.style.setProperty("--accent", RARITY_COLORS[rarity]);
      root.title = `${label} · ${RARITY_LABELS[rarity]} · ${source}`;
      const count = el("span", "resource__count", "0");
      root.append(icon(WALLET_ICONS[id], "resource__icon"), count, el("span", "resource__name", label));
      this.resourceGrid.append(root);
      this.resourceTiles.set(id, { root, count });
    }
    this.showResources(Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Record<ResourceId, number>);

    this.refresh();
    this.unsubscribers = [
      events.on("wallet:changed", (balances) => this.showResources(balances)),
      events.on("inventory:changed", ({ counts, held, away, weapons }) => {
        this.counts = counts;
        this.held = held;
        this.away = away;
        this.weapons = weapons;
        this.refresh();
      }),
      events.on("outfit:changed", ({ outfit }) => {
        this.outfit = outfit;
        this.refresh();
      }),
    ];
  }

  activate(index: number): void {
    const id = this.shown[index];
    if (id) this.pick(id);
  }

  override dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    super.dispose();
  }

  private createSlot(id: ItemId): InventorySlot {
    const button = el("button", "slot");
    button.type = "button";
    button.style.setProperty("--accent", ITEM_ACCENTS[id]);
    const detail = el("span", "slot__desc");
    if (isCosmetic(id)) button.classList.add("slot--rarity");
    const body = el("span", "slot__body");
    body.append(el("span", "slot__name", ITEMS[id].label), detail);
    const action = el("span", "slot__action");
    const key = el("kbd", "key");
    const side = el("span", "slot__side");
    side.append(action, key);
    button.append(icon(ITEM_ICONS[id], "slot__icon"), body, side);
    button.addEventListener("click", () => this.pick(id));

    const item = ITEMS[id];
    if (item.kind !== "weapon") return { root: button, button, detail, action, key, roles: [] };
    // A weapon gets its role buttons under it.
    const root = el("div", "slot-group");
    root.style.setProperty("--accent", ITEM_ACCENTS[id]);
    const chips = el("div", "slot-group__roles");
    const roles = WEAPON_SLOTS.map((slot) => {
      const chip = el("button", "chip", ROLE_LABELS[slot]);
      chip.type = "button";
      chip.addEventListener("click", () => this.events.emit("loadout:assign-requested", { itemId: item.id, slot }));
      chips.append(chip);
      return chip;
    });
    root.append(button, chips);
    return { root, button, detail, action, key, roles };
  }

  /** The resources owned, from the most common; the section is hidden while there are none. */
  private showResources(balances: Readonly<Record<ResourceId, number>>): void {
    let any = false;
    for (const [id, { root, count }] of this.resourceTiles) {
      const amount = balances[id];
      root.hidden = amount === 0;
      count.textContent = String(amount);
      any ||= amount > 0;
    }
    this.resourcesTitle.hidden = !any;
    this.resourceGrid.hidden = !any;
  }

  /** Main action of a slot: draws a weapon, takes a placeable in hand (both close the panel), puts on an outfit. */
  private pick(id: ItemId): void {
    if (isCosmetic(id)) {
      if (this.counts[id] > 0) this.events.emit("outfit:wear-requested", { itemId: id });
      return;
    }
    if (id === this.held || this.counts[id] === 0 || this.away[id] > 0) return;
    this.events.emit("inventory:take-requested", { itemId: id });
    this.onClose();
  }

  private refresh(): void {
    this.shown = [...this.slots.keys()].filter((id) => this.counts[id] > 0 || this.held === id);
    this.empty.hidden = this.shown.length > 0;
    for (const section of Object.keys(this.sections) as Section[]) {
      this.sections[section].hidden = !this.shown.some((id) => sectionOf(id) === section);
    }
    for (const [id, slot] of this.slots) {
      const index = this.shown.indexOf(id);
      slot.root.hidden = index < 0;
      slot.key.hidden = index < 0 || index >= DIGIT_KEYS;
      slot.key.textContent = String(index + 1);
      if (isWeapon(id)) this.refreshWeapon(id, slot);
      else if (isCosmetic(id)) this.refreshOutfit(id, slot);
      else this.refreshPlaceable(id, slot);
    }
  }

  private refreshWeapon(id: WeaponId, { button, detail, action, roles }: InventorySlot): void {
    const isHeld = this.held === id;
    const isAway = this.away[id] > 0;
    const role = this.weapons.indexOf(id);
    button.disabled = isHeld || isAway;
    button.classList.toggle("slot--held", isHeld);
    action.textContent = "Prendre";
    detail.textContent = [
      role >= 0 ? ROLE_LABELS[role as WeaponSlot] : "Dans le sac",
      isHeld ? "en main" : isAway ? "au sol : va la ramasser" : role >= 0 ? "dans le dos" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    WEAPON_SLOTS.forEach((slot) => {
      const chip = roles[slot];
      const active = role === slot;
      chip.disabled = active;
      chip.setAttribute("aria-pressed", String(active));
      chip.title = active ? `Déjà en arme ${ROLE_LABELS[slot].toLowerCase()}` : `En faire l'arme ${ROLE_LABELS[slot].toLowerCase()}`;
    });
  }

  private refreshOutfit(id: ItemId, { button, detail, action }: InventorySlot): void {
    const item = ITEMS[id];
    if (item.kind !== "cosmetic") return;
    const worn = this.outfit[item.slot] === id;
    button.classList.toggle("slot--worn", worn);
    action.textContent = worn ? "Retirer" : "Porter";
    detail.textContent = [RARITY_LABELS[item.rarity], SLOT_LABELS[item.slot], worn ? "portée" : "", itemBonus(item)]
      .filter(Boolean)
      .join(" · ");
  }

  private refreshPlaceable(id: ItemId, { button, detail, action }: InventorySlot): void {
    const isHeld = this.held === id;
    const count = this.counts[id];
    button.disabled = isHeld || count === 0;
    button.classList.toggle("slot--held", isHeld);
    action.textContent = "Prendre";
    detail.textContent = [isHeld ? "En main" : "", count > 0 ? `×${count} dans le sac` : ""].filter(Boolean).join(" · ");
  }
}

/** Display order of the sections: weapons, then outfit (by slot), then the bag. */
function sectionRank(id: ItemId): number {
  if (isWeapon(id)) return 0;
  const item = ITEMS[id];
  if (item.kind === "cosmetic") return 1 + COSMETIC_SLOTS.indexOf(item.slot) / COSMETIC_SLOTS.length;
  return isPlaceable(id) ? 2 : 3;
}

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
