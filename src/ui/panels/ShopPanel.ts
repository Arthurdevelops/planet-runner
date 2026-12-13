import { GAME_CONFIG } from "@/config/game.config";
import type { Balances, Currency, GameEventBus } from "@/game/events/GameEvents";
import {
  amountLabel,
  costEntries,
  CURRENCIES,
  isCurrency,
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
import { ITEM_ACCENTS, ITEM_ICONS, STAT_ACCENTS, WALLET_COLORS, WALLET_ICONS } from "../icons";
import { itemBonus, STAT_LABELS, weaponElement } from "../statTexts";
import { DIGIT_KEYS, Panel } from "./Panel";

export interface ShopPanelOptions {
  /** Whose items are listed: the shop's basic necessities or the merchant's weapons and outfits. */
  vendor: Vendor;
  title: string;
  /** Key that toggles the panel, shown next to the title. */
  shortcut: string;
}

/** One entry of an item's cost: a price, or a resource of a recipe shown as "owned/needed". */
interface CostChip {
  readonly entry: WalletEntry;
  readonly amount: number;
  readonly root: HTMLElement;
  readonly value: HTMLElement;
}

/**
 * Lists a vendor's items, grouped by category when there are several (weapons, hats, armors, capes);
 * a click (or its number key, for the first nine) sends `shop:purchase-requested`. Each price is shown in its
 * currency, and the header shows the balance of every currency the vendor takes. Outfit items wear their rarity's
 * color and list the resources of their recipe, each as "owned/needed".
 * Owned weapons and outfits, even lying in the world, are sold out.
 */
export class ShopPanel extends Panel {
  private readonly items: readonly ItemId[];
  private readonly currencies: readonly Currency[];
  private readonly slots = new Map<ItemId, HTMLButtonElement>();
  private readonly chips = new Map<ItemId, CostChip[]>();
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
    super(container, { title, shortcut, onClose });
    this.items = VENDOR_ITEMS[vendor];
    this.currencies = CURRENCIES.filter((currency) => this.items.some((id) => (ITEMS[id].cost[currency] ?? 0) > 0));
    this.footer.append("Les achats rejoignent l'inventaire", keycap(controls.inventory));

    const grouped = new Set(this.items.map(categoryOf)).size > 1;
    let category: ItemCategory | null = null;
    this.items.forEach((id, index) => {
      const { label, description, cost } = ITEMS[id];
      if (grouped && categoryOf(id) !== category) {
        category = categoryOf(id);
        this.list.append(el("h3", "panel__section", CATEGORY_LABELS[category]));
      }
      const slot = el("button", "slot");
      slot.type = "button";
      slot.style.setProperty("--accent", ITEM_ACCENTS[id]);

      const body = el("span", "slot__body");
      body.append(el("span", "slot__name", label), el("span", "slot__desc", description));
      const item = ITEMS[id];
      if (item.kind === "cosmetic") {
        slot.classList.add("slot--rarity");
        body.prepend(el("span", "slot__rarity", RARITY_LABELS[item.rarity]));
        body.append(el("span", "slot__desc slot__bonus", itemBonus(item)));
      }
      const chips = costEntries(cost).map(([entry, amount]) => createChip(entry, amount));
      this.chips.set(id, chips);
      const costs = el("span", "slot__cost");
      costs.append(...chips.map((chip) => chip.root));
      const side = el("span", "slot__side");
      side.append(costs, el("span", "slot__owned", "Possédé"));
      if (index < DIGIT_KEYS) side.append(keycap(`Digit${index + 1}`));

      const iconBox = icon(ITEM_ICONS[id], "slot__icon");
      markElement(iconBox, id);
      const element = weaponElement(id);
      if (element) {
        // The element named under the description too, in its color.
        const tag = el("span", "slot__desc slot__element", `Élément : ${STAT_LABELS[element]}`);
        tag.style.setProperty("--element", STAT_ACCENTS[element]);
        body.append(tag);
      }
      slot.append(iconBox, body, side);
      slot.addEventListener("click", () => this.buy(id));
      this.list.append(slot);
      this.slots.set(id, slot);
    });

    this.refresh();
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
    const id = this.items[index];
    if (id) this.buy(id);
  }

  override dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    super.dispose();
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

  private refresh(): void {
    this.headerExtra.replaceChildren(
      ...this.currencies.map((currency: Currency) => {
        const balance = el("span", "price");
        balance.style.setProperty("--price", WALLET_COLORS[currency]);
        balance.append(icon(WALLET_ICONS[currency]), String(this.balances[currency]));
        return balance;
      }),
    );
    for (const [id, slot] of this.slots) {
      const missing = this.missing(id);
      const soldOut = this.isSoldOut(id);
      slot.disabled = soldOut || missing.length > 0;
      slot.classList.toggle("slot--owned", soldOut);
      if (soldOut) slot.title = "Déjà à toi";
      else if (missing.length > 0) slot.title = `Il manque : ${missing.map(([entry, lacking]) => amountLabel(entry, lacking)).join(", ")}`;
      else slot.title = ITEMS[id].kind === "cosmetic" ? "Fabriquer" : "Acheter";
      for (const { entry, amount, root, value } of this.chips.get(id)!) {
        root.classList.toggle("price--missing", this.balances[entry] < amount);
        // A recipe shows how many of each resource are owned; a price is a plain amount.
        if (!isCurrency(entry)) value.textContent = `${Math.min(this.balances[entry], amount)}/${amount}`;
      }
    }
  }

  private flash(id: ItemId): void {
    const slot = this.slots.get(id);
    if (!slot) return;
    slot.classList.remove("slot--flash");
    void slot.offsetWidth; // restart the CSS animation
    slot.classList.add("slot--flash");
  }
}

/** A cost entry: its icon, in its color, and its amount. */
function createChip(entry: WalletEntry, amount: number): CostChip {
  const root = el("span", "price");
  root.style.setProperty("--price", WALLET_COLORS[entry]);
  root.title = isCurrency(entry) ? amountLabel(entry, amount) : RESOURCES[entry].label;
  const value = el("span", undefined, String(amount));
  root.append(icon(WALLET_ICONS[entry]), value);
  return { entry, amount, root, value };
}

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
