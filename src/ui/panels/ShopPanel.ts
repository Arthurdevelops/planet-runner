import { GAME_CONFIG } from "@/config/game.config";
import type { Balances, Currency, GameEventBus } from "@/game/events/GameEvents";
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
import { CURRENCY_ICONS, ITEM_ACCENTS, ITEM_ICONS } from "../icons";
import { itemBonus } from "../statTexts";
import { DIGIT_KEYS, Panel } from "./Panel";

export interface ShopPanelOptions {
  /** Whose items are listed: the shop's basic necessities or the merchant's weapons and outfits. */
  vendor: Vendor;
  title: string;
  /** Key that toggles the panel, shown next to the title. */
  shortcut: string;
}

const CURRENCY_NAMES: Readonly<Record<Currency, readonly [string, string]>> = {
  gems: ["gemme", "gemmes"],
  pelts: ["peau", "peaux"],
  orbs: ["orbe", "orbes"],
};

/**
 * Lists a vendor's items, grouped by category when there are several (weapons, hats, armors, capes);
 * a click (or its number key, for the first nine) sends `shop:purchase-requested`. Each price is shown in its
 * currency, and the header shows the balance of every currency the vendor takes.
 * Owned weapons and outfits, even lying in the world, are sold out.
 */
export class ShopPanel extends Panel {
  private readonly items: readonly ItemId[];
  private readonly currencies: readonly Currency[];
  private readonly slots = new Map<ItemId, HTMLButtonElement>();
  private balances: Balances = { gems: 0, pelts: 0, orbs: 0 };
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
    this.currencies = (Object.keys(CURRENCY_NAMES) as Currency[]).filter((currency) =>
      this.items.some((id) => ITEMS[id].currency === currency),
    );
    this.footer.append("Les achats rejoignent l'inventaire", keycap(controls.inventory));

    const grouped = new Set(this.items.map(categoryOf)).size > 1;
    let category: ItemCategory | null = null;
    this.items.forEach((id, index) => {
      const { label, description, price, currency } = ITEMS[id];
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
      if (item.kind === "cosmetic") body.append(el("span", "slot__desc slot__bonus", itemBonus(item)));
      const cost = el("span", "price");
      cost.append(icon(CURRENCY_ICONS[currency]), String(price));
      const side = el("span", "slot__side");
      side.append(cost, el("span", "slot__owned", "Possédé"));
      if (index < DIGIT_KEYS) side.append(keycap(`Digit${index + 1}`));

      slot.append(icon(ITEM_ICONS[id], "slot__icon"), body, side);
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
    if (this.missing(id) <= 0 && !this.isSoldOut(id)) this.events.emit("shop:purchase-requested", { itemId: id });
  }

  /** How much of its currency is still missing to buy `id` (0 or less: affordable). */
  private missing(id: ItemId): number {
    const { price, currency } = ITEMS[id];
    return price - this.balances[currency];
  }

  /** Weapons and outfits are owned at most once. */
  private isSoldOut(id: ItemId): boolean {
    return isUnique(id) && (this.counts[id] > 0 || this.held === id || this.away[id] > 0);
  }

  private refresh(): void {
    this.headerExtra.replaceChildren(
      ...this.currencies.map((currency) => {
        const balance = el("span", "price");
        balance.append(icon(CURRENCY_ICONS[currency]), String(this.balances[currency]));
        return balance;
      }),
    );
    for (const [id, slot] of this.slots) {
      const missing = this.missing(id);
      const soldOut = this.isSoldOut(id);
      slot.disabled = soldOut || missing > 0;
      slot.classList.toggle("slot--owned", soldOut);
      if (soldOut) slot.title = "Déjà à toi";
      else if (missing > 0) {
        const [singular, plural] = CURRENCY_NAMES[ITEMS[id].currency];
        slot.title = `Encore ${missing} ${missing > 1 ? plural : singular}`;
      } else slot.title = "Acheter";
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

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
