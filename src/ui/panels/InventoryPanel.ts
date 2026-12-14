import { GAME_CONFIG } from "@/config/game.config";
import { PERK_IDS, SPELL_STAT, STAT_IDS } from "@/game/character/stats";
import type { GameEvents, GameEventBus } from "@/game/events/GameEvents";
import {
  CATEGORY_LABELS,
  COSMETIC_SLOTS,
  isConsumable,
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
  type WeaponSlot,
} from "@/game/items/catalog";
import { RARITY_COLORS, RARITY_LABELS, RESOURCE_IDS, RESOURCES, type ResourceId } from "@/game/items/resources";
import { SPELL_IDS, SPELLS, nextSpell, type SpellId } from "@/game/magic/spells";
import { el, icon, keycap } from "../dom";
import { markElement } from "../elementBadge";
import {
  HEART_ICON,
  ITEM_ACCENTS,
  ITEM_ICONS,
  PERK_ACCENTS,
  PERK_ICONS,
  SPELL_ACCENTS,
  SPELL_ICONS,
  STAT_ACCENTS,
  STAT_ICONS,
  WALLET_ICONS,
} from "../icons";
import { itemTip, note, resourceTip, spellTip, totalStats, zeroStats, type CharacterStats } from "../itemDetails";
import { PERK_LABELS, STAT_LABELS } from "../statTexts";
import { filterableItem, ItemFilter, type Filterable, type FilterType } from "./ItemFilter";
import { DIGIT_KEYS, Panel } from "./Panel";

/** The places of the paper doll: the four outfit slots, the two weapons and the spell. */
type DollSlot = CosmeticSlot | "primary" | "secondary" | "spell";

const DOLL_SLOTS: readonly DollSlot[] = ["head", "back", "torso", "primary", "secondary", "feet", "spell"];
const WEAPON_DOLL_SLOTS: Readonly<Record<WeaponSlot, DollSlot>> = { 0: "primary", 1: "secondary" };

const DOLL_LABELS: Readonly<Record<DollSlot, string>> = {
  head: "Coiffe",
  torso: "Armure",
  back: "Cape",
  feet: "Bottes",
  primary: "Arme principale",
  secondary: "Arme secondaire",
  spell: "Sort",
};

/** Faint icon of an empty place: what goes there. */
const PLACEHOLDERS: Readonly<Record<DollSlot, string>> = {
  head: ITEM_ICONS.wizardHat,
  torso: ITEM_ICONS.warriorArmor,
  back: ITEM_ICONS.heroCape,
  feet: ITEM_ICONS.rangerBoots,
  primary: ITEM_ICONS.sword,
  secondary: ITEM_ICONS.bow,
  spell: SPELL_ICONS.fireball,
};

type Section = "weapons" | "outfit" | "consumables" | "spells" | "bag" | "resources";

const SECTION_TITLES: Readonly<Record<Section, string>> = {
  weapons: "Armes",
  outfit: "Tenues",
  consumables: "Consommables",
  spells: "Sorts",
  bag: "Objets",
  resources: "Ressources",
};

/** The types the filter offers: the item categories, then the spells and the resources. */
const FILTER_TYPES: readonly FilterType[] = [
  { value: "weapon", label: CATEGORY_LABELS.weapon },
  { value: "head", label: CATEGORY_LABELS.head },
  { value: "torso", label: CATEGORY_LABELS.torso },
  { value: "back", label: CATEGORY_LABELS.back },
  { value: "feet", label: CATEGORY_LABELS.feet },
  { value: "consumable", label: CATEGORY_LABELS.consumable },
  { value: "spell", label: "Sorts" },
  { value: "placeable", label: CATEGORY_LABELS.placeable },
  { value: "resource", label: "Ressources" },
];

/** A chibi figurine, the character's silhouette: big head, round body, arms and legs (viewBox 120 × 200). */
const SILHOUETTE = `<svg viewBox="0 0 120 200" aria-hidden="true">
  <g class="doll__limbs" fill="none" stroke-linecap="round">
    <path d="M41 92 Q28 104 25 130" stroke-width="13"/><path d="M79 92 Q92 104 95 130" stroke-width="13"/>
    <path d="M49 146 L47 186" stroke-width="15"/><path d="M71 146 L73 186" stroke-width="15"/>
  </g>
  <path class="doll__body" d="M40 86 Q60 78 80 86 Q88 112 85 142 Q60 152 35 142 Q32 112 40 86z"/>
  <circle class="doll__body" cx="60" cy="46" r="32"/>
</svg>`;

interface DollPlace {
  readonly button: HTMLButtonElement;
  readonly icon: HTMLElement;
  readonly name: HTMLElement;
  readonly state: HTMLElement;
  /** The item drawn on the silhouette itself (outfit pieces and weapons). */
  readonly worn: HTMLElement | null;
}

interface Tile {
  readonly root: HTMLButtonElement;
  readonly detail: HTMLElement;
  readonly key: HTMLElement;
}

/**
 * The inventory, a large window in two halves:
 * - on the left, the character's silhouette wearing its outfit, with a place around it for each outfit slot,
 *   each weapon and the spell. Clicking a place takes the outfit piece off (`outfit:wear-requested`), draws the
 *   weapon (`inventory:take-requested`) or changes the spell (`spell:equip-requested`). Under it, the outfit's bonus;
 * - on the right, everything owned as tiles, by section: weapons, outfit pieces, consumables, spells, objects and
 *   resources, under a filter bar (rarity, type, element) that also orders the tiles of each section.
 *   Clicking a tile equips it (a weapon in hand, an outfit piece on, the spell in the slot), uses a consumable up
 *   (`item:use-requested`) or, for an object, takes it in hand (which closes the panel). A weapon or an outfit
 *   piece can also be dragged onto its place: a weapon dropped on the primary or secondary place becomes that
 *   weapon (`loadout:assign-requested`).
 * The first nine tiles listed answer the number keys.
 */
export class InventoryPanel extends Panel {
  private readonly places = new Map<DollSlot, DollPlace>();
  private readonly tiles = new Map<ItemId | SpellId, Tile>();
  private readonly sections = new Map<Section, { title: HTMLElement; grid: HTMLElement }>();
  private readonly resourceTiles = new Map<ResourceId, { root: HTMLElement; count: HTMLElement }>();
  private readonly bonus = el("div", "doll__bonus");
  private readonly empty: HTMLElement;
  private readonly noMatch = el("p", "panel__empty", "Rien ne correspond à ces filtres.");
  private readonly filter = new ItemFilter(FILTER_TYPES, () => this.refresh());
  private balances: Readonly<Record<ResourceId, number>> = Object.fromEntries(RESOURCE_IDS.map((id) => [id, 0])) as Record<ResourceId, number>;
  private counts = zeroCounts();
  private away = zeroCounts();
  private held: ItemId | null = null;
  private weapons: Loadout = [null, null];
  private outfit: Outfit = { head: null, torso: null, back: null, feet: null };
  private spell: SpellId = SPELL_IDS[0];
  private stats: CharacterStats = zeroStats();
  /** What a click on each place of the doll does, shown at the bottom of its card. */
  private readonly hints = new Map<DollSlot, string>();
  /** What is being dragged from the grid or the doll. */
  private dragging: ItemId | null = null;
  /** Ids of the listed tiles that answer the number keys, in order. */
  private shown: (ItemId | SpellId)[] = [];
  private readonly unsubscribers: (() => void)[];

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    private readonly onClose: () => void,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title: "Inventaire", shortcut: controls.inventory, onClose, wide: true });
    this.list.classList.add("inventory");
    this.footer.append(
      "Clique pour équiper ou retirer · glisse une arme sur l'emplacement voulu · change d'arme avec",
      keycap(controls.switchWeapon),
      " ou la molette",
    );

    const doll = el("div", "doll");
    const figure = el("div", "doll__figure");
    figure.innerHTML = SILHOUETTE;
    for (const slot of DOLL_SLOTS) {
      const place = this.createPlace(slot, figure);
      doll.append(place.button);
      this.places.set(slot, place);
    }
    doll.append(figure, this.bonus);

    const bag = el("div", "bag");
    this.empty = el("p", "panel__empty");
    this.empty.append("Pas encore d'objet. Achète-en aux marchands ambulants, à côté d'eux", keycap(controls.trade));
    bag.append(this.empty, this.noMatch);
    for (const section of Object.keys(SECTION_TITLES) as Section[]) {
      const title = el("h3", "panel__section", SECTION_TITLES[section]);
      const grid = el("div", "bag__grid");
      bag.append(title, grid);
      this.sections.set(section, { title, grid });
    }
    for (const id of ITEM_IDS) this.sections.get(sectionOf(id))!.grid.append(this.createItemTile(id));
    for (const id of SPELL_IDS) this.sections.get("spells")!.grid.append(this.createSpellTile(id));
    for (const id of RESOURCE_IDS) this.sections.get("resources")!.grid.append(this.createResourceTile(id));

    const side = el("div", "inventory__side");
    side.append(this.filter.root, bag);
    this.list.append(doll, side);
    this.refresh();
    this.unsubscribers = [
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
      events.on("spell:changed", ({ spell }) => {
        this.spell = spell;
        this.refresh();
      }),
      events.on("wallet:changed", (balances) => {
        this.balances = balances;
        this.showResources(balances);
      }),
      events.on("character:changed", (character) => {
        this.stats = totalStats(character.base, character.bonus);
        this.showBonus(character);
        this.tooltip.update();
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

  /** A place of the doll: a slot around the silhouette, and what it shows on the silhouette itself. */
  private createPlace(slot: DollSlot, figure: HTMLElement): DollPlace {
    const button = el("button", `doll-slot doll-slot--${slot}`);
    button.type = "button";
    const iconBox = el("span", "doll-slot__icon");
    const name = el("span", "doll-slot__name");
    const state = el("span", "doll-slot__state");
    const text = el("span", "doll-slot__text");
    text.append(el("span", "doll-slot__label", DOLL_LABELS[slot]), name, state);
    button.append(iconBox, text);
    button.addEventListener("click", () => this.pickPlace(slot));
    this.tooltip.bind(button, () => {
      const id = slot === "spell" ? null : slot === "primary" || slot === "secondary" ? this.weapons[slot === "primary" ? 0 : 1] : this.outfit[slot];
      const tip = slot === "spell" ? spellTip(this.spell, this.stats) : id ? itemTip(id, this.stats) : null;
      const hint = this.hints.get(slot);
      return tip && hint ? [...tip, note(hint, true)] : tip;
    });

    // Dragging an item over its place.
    button.addEventListener("dragover", (event) => {
      if (!this.accepts(slot, this.dragging)) return;
      event.preventDefault();
      button.classList.add("doll-slot--target");
    });
    button.addEventListener("dragleave", () => button.classList.remove("doll-slot--target"));
    button.addEventListener("drop", (event) => {
      event.preventDefault();
      button.classList.remove("doll-slot--target");
      if (this.dragging && this.accepts(slot, this.dragging)) this.place(slot, this.dragging);
    });
    // A weapon can be dragged from one hand to the other: the two swap.
    if (slot === "primary" || slot === "secondary") {
      button.draggable = true;
      button.addEventListener("dragstart", (event) => this.startDrag(event, this.weapons[slot === "primary" ? 0 : 1]));
      button.addEventListener("dragend", () => this.endDrag());
    }

    let worn: HTMLElement | null = null;
    if (slot !== "spell") {
      worn = el("span", `doll__worn doll__worn--${slot}`);
      figure.append(worn);
    }
    return { button, icon: iconBox, name, state, worn };
  }

  private createItemTile(id: ItemId): HTMLButtonElement {
    const item = ITEMS[id];
    const root = el("button", "tile");
    root.type = "button";
    root.style.setProperty("--accent", ITEM_ACCENTS[id]);
    const detail = el("span", "tile__detail");
    const key = el("kbd", "key tile__key");
    const iconBox = icon(ITEM_ICONS[id], "tile__icon");
    markElement(iconBox, id);
    root.append(iconBox, el("span", "tile__name", item.label), detail, key, el("span", "tile__check", "✓"));
    if (item.kind === "cosmetic") root.classList.add("tile--rarity");
    this.tooltip.bind(root, () => itemTip(id, this.stats));
    root.addEventListener("click", () => this.pick(id));
    if (isWeapon(id) || isCosmetic(id)) {
      root.draggable = true;
      root.addEventListener("dragstart", (event) => this.startDrag(event, id));
      root.addEventListener("dragend", () => this.endDrag());
    }
    this.tiles.set(id, { root, detail, key });
    return root;
  }

  private createSpellTile(id: SpellId): HTMLButtonElement {
    const { label, cost } = SPELLS[id];
    const root = el("button", "tile");
    root.type = "button";
    root.style.setProperty("--accent", SPELL_ACCENTS[id]);
    this.tooltip.bind(root, () => spellTip(id, this.stats));
    const detail = el("span", "tile__detail", `${cost} magie`);
    const key = el("kbd", "key tile__key");
    root.append(icon(SPELL_ICONS[id], "tile__icon"), el("span", "tile__name", label), detail, key, el("span", "tile__check", "✓"));
    root.addEventListener("click", () => this.pick(id));
    this.tiles.set(id, { root, detail, key });
    return root;
  }

  private createResourceTile(id: ResourceId): HTMLElement {
    const { label, rarity } = RESOURCES[id];
    const root = el("div", "tile tile--resource tile--rarity");
    root.style.setProperty("--accent", RARITY_COLORS[rarity]);
    this.tooltip.bind(root, () => resourceTip(id));
    const count = el("span", "tile__count", "0");
    root.append(icon(WALLET_ICONS[id], "tile__icon"), el("span", "tile__name", label), count);
    this.resourceTiles.set(id, { root, count });
    return root;
  }

  /** Whether `id` may be dropped on the place `slot`. */
  private accepts(slot: DollSlot, id: ItemId | null): boolean {
    if (!id) return false;
    const item = ITEMS[id];
    if (item.kind === "cosmetic") return item.slot === slot;
    return item.kind === "weapon" && (slot === "primary" || slot === "secondary");
  }

  /** Puts `id` in the place `slot` (dropped there). */
  private place(slot: DollSlot, id: ItemId): void {
    const item = ITEMS[id];
    if (item.kind === "cosmetic") {
      if (this.outfit[item.slot] !== id) this.events.emit("outfit:wear-requested", { itemId: item.id });
    } else if (item.kind === "weapon") {
      this.events.emit("loadout:assign-requested", { itemId: item.id, slot: slot === "primary" ? 0 : 1 });
    }
  }

  private startDrag(event: DragEvent, id: ItemId | null): void {
    if (!id || this.counts[id] === 0) {
      event.preventDefault();
      return;
    }
    this.dragging = id;
    event.dataTransfer?.setData("text/plain", id);
    this.list.classList.add("inventory--dragging");
    for (const slot of DOLL_SLOTS) this.places.get(slot)!.button.classList.toggle("doll-slot--accepts", this.accepts(slot, id));
  }

  private endDrag(): void {
    this.dragging = null;
    this.list.classList.remove("inventory--dragging");
    for (const { button } of this.places.values()) button.classList.remove("doll-slot--accepts", "doll-slot--target");
  }

  /** A click on a place of the doll: takes the outfit piece off, draws the weapon, or changes the spell. */
  private pickPlace(slot: DollSlot): void {
    if (slot === "spell") {
      this.events.emit("spell:equip-requested", { spell: nextSpell(this.spell) });
    } else if (slot === "primary" || slot === "secondary") {
      const weapon = this.weapons[slot === "primary" ? 0 : 1];
      if (weapon && weapon !== this.held && this.away[weapon] === 0) this.events.emit("inventory:take-requested", { itemId: weapon });
    } else {
      const worn = this.outfit[slot];
      if (worn) this.events.emit("outfit:wear-requested", { itemId: worn });
    }
  }

  /** A click on a tile: equips a weapon (in hand), an outfit piece (or takes it off) or a spell; takes an object in hand. */
  private pick(id: ItemId | SpellId): void {
    if (isSpell(id)) {
      if (id !== this.spell) this.events.emit("spell:equip-requested", { spell: id });
      return;
    }
    if (isCosmetic(id)) {
      if (this.counts[id] > 0) this.events.emit("outfit:wear-requested", { itemId: id });
      return;
    }
    if (isConsumable(id)) {
      if (this.counts[id] > 0) this.events.emit("item:use-requested", { itemId: id });
      return;
    }
    if (id === this.held || this.counts[id] === 0 || this.away[id] > 0) return;
    this.events.emit("inventory:take-requested", { itemId: id });
    // An object is carried in both arms to be set down: the panel makes way.
    if (isPlaceable(id)) this.onClose();
  }

  private refresh(): void {
    this.refreshDoll();
    const owned = ITEM_IDS.filter((id) => this.counts[id] > 0 || this.held === id);
    const listed = [...owned, ...SPELL_IDS].filter((id) => this.filter.matches(entryOf(id)));
    // In the order of the sections, each one in the order of the filter.
    this.shown = SECTION_ORDER.flatMap((section) =>
      this.filter.sort(
        listed.filter((id) => sectionOfTile(id) === section),
        entryOf,
      ),
    );
    this.empty.hidden = owned.length > 0;
    for (const section of ["weapons", "outfit", "consumables", "spells", "bag"] as const) {
      const { title, grid } = this.sections.get(section)!;
      const ids = this.shown.filter((id) => sectionOfTile(id) === section);
      title.hidden = ids.length === 0;
      grid.hidden = ids.length === 0;
      grid.append(...ids.map((id) => this.tiles.get(id)!.root));
    }
    for (const [id, tile] of this.tiles) {
      const index = this.shown.indexOf(id);
      tile.root.hidden = index < 0;
      tile.key.hidden = index < 0 || index >= DIGIT_KEYS;
      tile.key.textContent = String(index + 1);
      this.refreshTile(id, tile);
    }
    this.showResources(this.balances);
  }

  private refreshTile(id: ItemId | SpellId, { root, detail }: Tile): void {
    if (isSpell(id)) {
      root.classList.toggle("tile--equipped", id === this.spell);
      return;
    }
    const item = ITEMS[id];
    if (item.kind === "cosmetic") {
      const worn = this.outfit[item.slot] === id;
      root.classList.toggle("tile--equipped", worn);
      detail.textContent = worn ? "Portée" : RARITY_LABELS[item.rarity];
    } else if (item.kind === "weapon") {
      const role = this.weapons.indexOf(item.id);
      const isAway = this.away[id] > 0;
      root.classList.toggle("tile--equipped", role >= 0);
      root.disabled = isAway;
      detail.textContent = isAway ? "Au sol" : id === this.held ? "En main" : role >= 0 ? DOLL_LABELS[WEAPON_DOLL_SLOTS[role as WeaponSlot]] : "Dans le sac";
    } else if (item.kind === "consumable") {
      detail.textContent = `×${this.counts[id]} · Cliquer pour boire`;
    } else {
      const isHeld = this.held === id;
      root.classList.toggle("tile--equipped", isHeld);
      detail.textContent = isHeld ? "En main" : `×${this.counts[id]}`;
    }
  }

  private refreshDoll(): void {
    for (const slot of COSMETIC_SLOTS) {
      const id = this.outfit[slot];
      const item = id ? ITEMS[id] : null;
      this.showPlace(slot, id, item ? "Cliquer pour retirer" : "Vide", item?.kind === "cosmetic" ? RARITY_LABELS[item.rarity] : "");
    }
    for (const index of WEAPON_SLOTS) {
      const id = this.weapons[index];
      const state = !id ? "" : this.away[id] > 0 ? "Au sol" : id === this.held ? "En main" : "Dans le dos";
      this.showPlace(WEAPON_DOLL_SLOTS[index], id, id ? (id === this.held ? "" : "Cliquer pour dégainer") : "Vide", state);
      this.places.get(WEAPON_DOLL_SLOTS[index])!.button.classList.toggle("doll-slot--active", !!id && id === this.held);
    }
    const spell = this.places.get("spell")!;
    const { label } = SPELLS[this.spell];
    spell.button.style.setProperty("--accent", SPELL_ACCENTS[this.spell]);
    spell.button.classList.add("doll-slot--filled");
    spell.icon.innerHTML = SPELL_ICONS[this.spell];
    spell.name.textContent = label;
    spell.state.textContent = "Cliquer pour changer";
    this.hints.set("spell", "Cliquer pour changer de sort");
  }

  /** Shows `id` in its place of the doll (and on the silhouette), or the place empty. */
  private showPlace(slot: DollSlot, id: ItemId | null, hint: string, state: string): void {
    const place = this.places.get(slot)!;
    const filled = id !== null;
    place.button.classList.toggle("doll-slot--filled", filled);
    place.button.style.setProperty("--accent", id ? ITEM_ACCENTS[id] : "rgba(238, 242, 255, 0.5)");
    place.icon.innerHTML = id ? ITEM_ICONS[id] : PLACEHOLDERS[slot];
    markElement(place.icon, id);
    place.name.textContent = id ? ITEMS[id].label : "Vide";
    place.state.textContent = state;
    this.hints.set(slot, id ? hint : "");
    if (place.worn) {
      place.worn.hidden = !filled;
      place.worn.innerHTML = id ? ITEM_ICONS[id] : "";
      if (id) place.worn.style.setProperty("--accent", ITEM_ACCENTS[id]);
    }
  }

  /**
   * The resources owned that pass the filters, from the most common (or in the order of the filter); the section is
   * hidden while there are none. Tells when nothing at all passes the filters.
   */
  private showResources(balances: Readonly<Record<ResourceId, number>>): void {
    const { title, grid } = this.sections.get("resources")!;
    const listed = this.filter.sort(
      RESOURCE_IDS.filter((id) => balances[id] > 0 && this.filter.matches(resourceEntry(id))),
      resourceEntry,
    );
    for (const [id, { root, count }] of this.resourceTiles) {
      root.hidden = !listed.includes(id);
      count.textContent = `×${balances[id]}`;
    }
    grid.append(...listed.map((id) => this.resourceTiles.get(id)!.root));
    title.hidden = listed.length === 0;
    grid.hidden = listed.length === 0;
    const owned = ITEM_IDS.some((id) => this.counts[id] > 0 || this.held === id);
    this.noMatch.hidden = !owned || this.shown.length > 0 || listed.length > 0;
  }

  /** What the outfit worn adds: health, characteristic points and the boots' perks. */
  private showBonus({ bonus, maxHealth, perks }: GameEvents["character:changed"]): void {
    const health = maxHealth - GAME_CONFIG.health.max;
    const parts: HTMLElement[] = [];
    if (health > 0) parts.push(bonusChip(HEART_ICON, "var(--health)", `+${health}`, "PV"));
    for (const stat of STAT_IDS) {
      if (bonus[stat] > 0) parts.push(bonusChip(STAT_ICONS[stat], STAT_ACCENTS[stat], `+${bonus[stat]}`, STAT_LABELS[stat]));
    }
    for (const perk of PERK_IDS) {
      if (perks[perk] > 0) parts.push(bonusChip(PERK_ICONS[perk], PERK_ACCENTS[perk], `+${Math.round(perks[perk] * 100)} %`, PERK_LABELS[perk]));
    }
    this.bonus.replaceChildren(el("span", "doll__bonus-title", parts.length ? "Bonus de la tenue" : "Aucun bonus de tenue"), ...parts);
  }
}

const SECTION_ORDER: readonly Section[] = ["weapons", "outfit", "consumables", "spells", "bag", "resources"];

function sectionOf(id: ItemId): Section {
  if (isWeapon(id)) return "weapons";
  if (isConsumable(id)) return "consumables";
  return isCosmetic(id) ? "outfit" : "bag";
}

/** A tile as the filters see it: spells have no rarity, and are tied to the characteristic that powers them. */
function entryOf(id: ItemId | SpellId): Filterable {
  return isSpell(id) ? { rarity: null, type: "spell", elements: [SPELL_STAT] } : filterableItem(id);
}

function resourceEntry(id: ResourceId): Filterable {
  return { rarity: RESOURCES[id].rarity, type: "resource", elements: [] };
}

function sectionOfTile(id: ItemId | SpellId): Section {
  return isSpell(id) ? "spells" : sectionOf(id);
}

function isSpell(id: ItemId | SpellId): id is SpellId {
  return (SPELL_IDS as readonly string[]).includes(id);
}

function bonusChip(svg: string, color: string, amount: string, label: string): HTMLElement {
  const chip = el("span", "doll__bonus-chip");
  chip.style.setProperty("--accent", color);
  chip.title = `${amount} ${label}`;
  chip.append(icon(svg), amount, el("span", "doll__bonus-label", label));
  return chip;
}

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
