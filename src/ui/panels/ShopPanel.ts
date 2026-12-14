import { GAME_CONFIG } from "@/config/game.config";
import { PERK_IDS, STAT_IDS } from "@/game/character/stats";
import type { Balances, Currency, GameEventBus } from "@/game/events/GameEvents";
import {
  amountLabel,
  costEntries,
  CURRENCIES,
  isCurrency,
  RARITY_COLORS,
  RARITY_LABELS,
  RESOURCES,
  zeroBalances,
  type WalletEntry,
} from "@/game/items/resources";
import {
  CATEGORY_LABELS,
  categoryOf,
  isUnique,
  ITEM_IDS,
  ITEMS,
  VENDOR_ITEMS,
  type ItemCategory,
  type ItemId,
  type Vendor,
} from "@/game/items/catalog";
import { el, icon, keycap } from "../dom";
import { markElement } from "../elementBadge";
import {
  HEART_ICON,
  ITEM_ACCENTS,
  ITEM_ICONS,
  PERK_ACCENTS,
  PERK_ICONS,
  STAT_ACCENTS,
  STAT_ICONS,
  WALLET_COLORS,
  WALLET_ICONS,
} from "../icons";
import { PERK_LABELS, STAT_LABELS, weaponEffect } from "../statTexts";
import { filterableItem, ItemFilter, type FilterType } from "./ItemFilter";
import { DIGIT_KEYS, Panel } from "./Panel";

export interface ShopPanelOptions {
  /** Whose items are listed: the provisions merchant's or the weapon merchant's. */
  vendor: Vendor;
  title: string;
  /** Key that toggles the panel, shown next to the title. */
  shortcut: string;
}

/** What an item is, in the singular, under its name in the detail card. */
const CATEGORY_NAMES: Readonly<Record<ItemCategory, string>> = {
  placeable: "Objet",
  consumable: "Consommable",
  weapon: "Arme",
  head: "Coiffe",
  torso: "Armure",
  back: "Cape",
  feet: "Bottes",
};

interface Tile {
  readonly root: HTMLButtonElement;
  /** The number key that buys it, while it is among the first nine listed. */
  readonly key: HTMLElement;
  /** Under the name: the price, or how far along the recipe is. */
  readonly cost: HTMLElement;
}

/**
 * A vendor's stall, a large window like the inventory's:
 * - on the left, everything the vendor offers as tiles, under a filter bar (rarity, type, element) that also groups
 *   them; each tile shows its rarity, its price (in red while it cannot be paid) or, for an outfit item, how much of
 *   its recipe is gathered, and a check once owned;
 * - on the right, the card of the selected item: large icon, rarity, what it is, its description, what it gives
 *   (element, power and effect of a weapon; health, characteristics and perks of an outfit item), then its cost line
 *   by line, each with what is owned, where to find a missing resource, and the button that buys or crafts it.
 * A click on a tile selects it, a double click (or its number key, for the first nine listed) buys it right away:
 * `shop:purchase-requested`. The header shows the balance of every currency the vendor takes.
 * Owned weapons and outfits, even lying in the world, are sold out.
 */
export class ShopPanel extends Panel {
  private readonly items: readonly ItemId[];
  private readonly currencies: readonly Currency[];
  private readonly types: readonly FilterType[];
  private readonly filter: ItemFilter;
  private readonly catalog = el("div", "bag shop__catalog");
  private readonly detail = el("div", "shop__detail");
  private readonly empty = el("p", "panel__empty", "Aucun objet ne correspond à ces filtres.");
  /** The items listed, in order: the number keys buy the first nine. */
  private shown: ItemId[] = [];
  private selected: ItemId | null = null;
  private readonly tiles = new Map<ItemId, Tile>();
  private balances: Balances = zeroBalances();
  private counts = zeroCounts();
  private away = zeroCounts();
  private held: ItemId | null = null;
  private readonly unsubscribers: (() => void)[];

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    onClose: () => void,
    { vendor, title, shortcut }: ShopPanelOptions,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title, shortcut, onClose, wide: true });
    this.items = VENDOR_ITEMS[vendor];
    this.currencies = CURRENCIES.filter((currency) => this.items.some((id) => (ITEMS[id].cost[currency] ?? 0) > 0));
    this.list.classList.add("shop");
    this.footer.append(
      "Clique pour voir le détail · double-clic ou chiffre pour acheter · les achats rejoignent l'inventaire",
      keycap(controls.inventory),
    );
    const categories = [...new Set(this.items.map(categoryOf))];
    this.types = categories.map((category) => ({ value: category, label: CATEGORY_LABELS[category] }));
    this.filter = new ItemFilter(this.types, () => this.render());

    for (const id of this.items) this.tiles.set(id, this.createTile(id));

    const side = el("div", "inventory__side");
    side.append(this.filter.root, this.catalog);
    this.list.append(side, this.detail);
    this.render();
    this.unsubscribers = [
      events.on("wallet:changed", (balances) => {
        this.balances = balances;
        this.refresh();
      }),
      events.on("item:purchased", ({ itemId }) => this.flash(itemId)),
      events.on("inventory:changed", ({ counts, held, away }) => {
        this.counts = counts;
        this.held = held;
        this.away = away;
        this.refresh();
      }),
    ];
  }

  activate(index: number): void {
    const id = this.shown[index];
    if (!id) return;
    this.select(id);
    this.buy(id);
  }

  override dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    super.dispose();
  }

  private createTile(id: ItemId): Tile {
    const item = ITEMS[id];
    const root = el("button", "tile tile--rarity shop-tile");
    root.type = "button";
    root.style.setProperty("--accent", ITEM_ACCENTS[id]);
    root.style.setProperty("--rarity", RARITY_COLORS[item.rarity]);
    const iconBox = icon(ITEM_ICONS[id], "tile__icon");
    markElement(iconBox, id);
    const key = el("kbd", "key tile__key");
    const cost = el("span", "shop-tile__cost");
    root.append(
      iconBox,
      el("span", "tile__name", item.label),
      el("span", "shop-tile__rarity", RARITY_LABELS[item.rarity]),
      cost,
      key,
      el("span", "tile__check", "✓"),
    );
    root.addEventListener("click", () => this.select(id));
    root.addEventListener("dblclick", () => this.buy(id));
    return { root, key, cost };
  }

  private select(id: ItemId): void {
    if (this.selected === id) return;
    this.selected = id;
    this.refresh();
  }

  private buy(id: ItemId): void {
    if (this.missing(id).length === 0 && !this.isSoldOut(id)) this.events.emit("shop:purchase-requested", { itemId: id });
  }

  /** What is still missing to get `id`: each entry of its cost not covered, with the amount lacking. */
  private missing(id: ItemId): [WalletEntry, number][] {
    return costEntries(ITEMS[id].cost)
      .map(([entry, amount]): [WalletEntry, number] => [entry, amount - this.balances[entry]])
      .filter(([, lacking]) => lacking > 0);
  }

  /** Weapons and outfits are owned at most once. */
  private isSoldOut(id: ItemId): boolean {
    return isUnique(id) && (this.counts[id] > 0 || this.held === id || this.away[id] > 0);
  }

  /** Lists the items that pass the filters, in the chosen order, under a heading per group when there are several. */
  private render(): void {
    this.shown = this.filter.sort(
      this.items.filter((id) => this.filter.matches(filterableItem(id))),
      filterableItem,
    );
    const children: HTMLElement[] = [];
    let heading: string | null = null;
    let grid: HTMLElement | null = null;
    const groups = new Set(this.shown.map((id) => this.filter.groupOf(filterableItem(id))));
    this.shown.forEach((id, index) => {
      const group = this.filter.groupOf(filterableItem(id));
      if (!grid || group !== heading) {
        heading = group;
        if (groups.size > 1) children.push(el("h3", "panel__section", group));
        grid = el("div", "bag__grid");
        children.push(grid);
      }
      const { root, key } = this.tiles.get(id)!;
      key.hidden = index >= DIGIT_KEYS;
      key.textContent = String(index + 1);
      grid.append(root);
    });
    this.catalog.replaceChildren(...(children.length ? children : [this.empty]));
    if (!this.selected || !this.shown.includes(this.selected)) this.selected = this.shown[0] ?? null;
    this.refresh();
  }

  private refresh(): void {
    this.headerExtra.replaceChildren(...this.currencies.map((currency) => balanceChip(currency, this.balances[currency])));
    for (const [id, tile] of this.tiles) this.refreshTile(id, tile);
    this.showDetail();
  }

  private refreshTile(id: ItemId, { root, cost }: Tile): void {
    const soldOut = this.isSoldOut(id);
    const affordable = this.missing(id).length === 0;
    root.classList.toggle("tile--equipped", soldOut);
    root.classList.toggle("shop-tile--selected", id === this.selected);
    root.classList.toggle("shop-tile--locked", !soldOut && !affordable);
    if (soldOut) {
      cost.replaceChildren(el("span", "shop-tile__owned", "Possédé"));
      root.title = `${ITEMS[id].label} · déjà à toi`;
      return;
    }
    const entries = costEntries(ITEMS[id].cost);
    if (entries.every(([entry]) => isCurrency(entry))) {
      cost.replaceChildren(...entries.map(([entry, amount]) => priceChip(entry, amount, this.balances[entry] >= amount)));
    } else {
      // A recipe: how much of it is gathered, as a bar.
      const needed = entries.reduce((sum, [, amount]) => sum + amount, 0);
      const owned = entries.reduce((sum, [entry, amount]) => sum + Math.min(this.balances[entry], amount), 0);
      cost.replaceChildren(progressBar(owned / needed, affordable ? "Prêt à fabriquer" : `${owned}/${needed}`));
    }
    root.title = `${ITEMS[id].label} · ${affordable ? (isRecipe(id) ? "double-clic pour fabriquer" : "double-clic pour acheter") : "ressources ou fonds insuffisants"}`;
  }

  /** The card of the selected item. */
  private showDetail(): void {
    const id = this.selected;
    if (!id) {
      this.detail.replaceChildren(el("p", "panel__empty", "Choisis un objet pour voir ses détails."));
      return;
    }
    const item = ITEMS[id];
    const card: HTMLElement[] = [];
    this.detail.style.setProperty("--accent", ITEM_ACCENTS[id]);
    this.detail.style.setProperty("--rarity", RARITY_COLORS[item.rarity]);

    const head = el("div", "shop__head");
    const big = icon(ITEM_ICONS[id], "shop__icon");
    markElement(big, id);
    const titles = el("div", "shop__titles");
    titles.append(
      el("span", "shop__rarity", RARITY_LABELS[item.rarity]),
      el("h3", "shop__name", item.label),
      el("span", "shop__kind", CATEGORY_NAMES[categoryOf(id)]),
    );
    head.append(big, titles);
    card.push(head, el("p", "shop__desc", item.description));

    const stats = this.statLines(id);
    if (stats.length) card.push(section(item.kind === "cosmetic" ? "Bonus une fois portée" : "Caractéristiques", stats));

    const entries = costEntries(item.cost);
    const recipe = isRecipe(id);
    card.push(section(recipe ? "Recette" : "Prix", entries.map(([entry, amount]) => this.costLine(entry, amount))));

    if (item.kind === "consumable" || item.kind === "placeable") {
      card.push(el("p", "shop__owned-count", this.counts[id] > 0 ? `Dans ton sac : ×${this.counts[id]}` : "Tu n'en as pas encore."));
    }
    card.push(this.action(id));
    this.detail.replaceChildren(...card);
  }

  /** What the item gives: a weapon's element, power and effect; an outfit item's health, characteristics and perks. */
  private statLines(id: ItemId): HTMLElement[] {
    const item = ITEMS[id];
    if (item.kind === "weapon") {
      const lines = [
        statLine(STAT_ICONS[item.stat], STAT_ACCENTS[item.stat], "Élément", STAT_LABELS[item.stat]),
        statLine(ITEM_ICONS[id], RARITY_COLORS[item.rarity], "Puissance", `×${item.power.toLocaleString("fr-FR")}`),
      ];
      const effect = weaponEffect(id);
      if (effect) lines.push(el("p", "shop__note", effect));
      lines.push(el("p", "shop__note shop__note--muted", `Chaque point de ${STAT_LABELS[item.stat]} augmente ses dégâts.`));
      return lines;
    }
    if (item.kind !== "cosmetic") return [];
    const lines: HTMLElement[] = [];
    if (item.health > 0) lines.push(statLine(HEART_ICON, "var(--health)", "Points de vie", `+${item.health}`));
    for (const stat of STAT_IDS) {
      const points = item.stats[stat];
      if (points) lines.push(statLine(STAT_ICONS[stat], STAT_ACCENTS[stat], STAT_LABELS[stat], `+${points}`));
    }
    for (const perk of PERK_IDS) {
      const bonus = item.perks[perk];
      if (bonus) lines.push(statLine(PERK_ICONS[perk], PERK_ACCENTS[perk], PERK_LABELS[perk], `+${Math.round(bonus * 100)} %`));
    }
    return lines;
  }

  /** One entry of the cost: what it is (and who drops it), owned against needed, and a bar. */
  private costLine(entry: WalletEntry, amount: number): HTMLElement {
    const owned = this.balances[entry];
    const enough = owned >= amount;
    const line = el("div", `shop-cost${enough ? " shop-cost--met" : ""}`);
    line.style.setProperty("--price", WALLET_COLORS[entry]);
    const text = el("span", "shop-cost__text");
    text.append(el("span", "shop-cost__name", isCurrency(entry) ? amountLabel(entry, amount) : RESOURCES[entry].label));
    if (!isCurrency(entry)) text.append(el("span", "shop-cost__source", `Sur : ${RESOURCES[entry].source}`));
    const count = el("span", "shop-cost__count", isCurrency(entry) ? `${owned} en poche` : `${Math.min(owned, amount)}/${amount}`);
    line.append(icon(WALLET_ICONS[entry], "shop-cost__icon"), text, count, progressBar(Math.min(owned / amount, 1)));
    return line;
  }

  /** The buy (or craft) button, or why it cannot be pressed. */
  private action(id: ItemId): HTMLElement {
    const box = el("div", "shop__action");
    const recipe = isRecipe(id);
    const button = el("button", "shop__buy", recipe ? "Fabriquer" : "Acheter");
    button.type = "button";
    button.addEventListener("click", () => this.buy(id));
    const missing = this.missing(id);
    if (this.isSoldOut(id)) {
      button.disabled = true;
      button.textContent = "Déjà possédé";
      box.append(button, el("p", "shop__hint", "Tu l'as déjà : retrouve-le dans ton inventaire."));
    } else if (missing.length > 0) {
      button.disabled = true;
      box.append(button, el("p", "shop__hint shop__hint--missing", `Il manque : ${missing.map(([entry, lacking]) => amountLabel(entry, lacking)).join(", ")}`));
    } else {
      box.append(button);
    }
    return box;
  }

  private flash(id: ItemId): void {
    for (const target of [this.tiles.get(id)?.root, this.selected === id ? this.detail : null]) {
      if (!target) continue;
      target.classList.remove("shop--flash");
      void target.offsetWidth; // restart the CSS animation
      target.classList.add("shop--flash");
    }
  }
}

/** Outfit items are crafted from resources rather than bought. */
function isRecipe(id: ItemId): boolean {
  return ITEMS[id].kind === "cosmetic";
}

function balanceChip(currency: Currency, amount: number): HTMLElement {
  const balance = el("span", "price shop__balance");
  balance.style.setProperty("--price", WALLET_COLORS[currency]);
  balance.title = amountLabel(currency, amount);
  balance.append(icon(WALLET_ICONS[currency]), String(amount));
  return balance;
}

function priceChip(entry: WalletEntry, amount: number, enough: boolean): HTMLElement {
  const chip = el("span", `price${enough ? "" : " price--missing"}`);
  chip.style.setProperty("--price", WALLET_COLORS[entry]);
  chip.append(icon(WALLET_ICONS[entry]), String(amount));
  return chip;
}

/** A thin bar filled to `share` (0 to 1), with an optional label over it. */
function progressBar(share: number, label?: string): HTMLElement {
  const bar = el("span", `shop-bar${share >= 1 ? " shop-bar--full" : ""}`);
  const fill = el("span", "shop-bar__fill");
  fill.style.width = `${Math.round(Math.min(share, 1) * 100)}%`;
  bar.append(fill);
  if (label) bar.append(el("span", "shop-bar__label", label));
  return bar;
}

function statLine(svg: string, color: string, label: string, value: string): HTMLElement {
  const line = el("div", "shop-stat");
  line.style.setProperty("--stat", color);
  line.append(icon(svg, "shop-stat__icon"), el("span", "shop-stat__label", label), el("span", "shop-stat__value", value));
  return line;
}

function section(title: string, lines: readonly HTMLElement[]): HTMLElement {
  const box = el("div", "shop__section");
  box.append(el("h4", "panel__section", title), ...lines);
  return box;
}

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
