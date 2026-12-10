import { GAME_CONFIG } from "@/config/game.config";
import type { GameEventBus } from "@/game/events/GameEvents";
import { ITEM_IDS, ITEMS, VENDOR_ITEMS, type ItemId, type Vendor } from "@/game/items/catalog";
import { el, icon, keycap } from "../dom";
import { GEM_ICON, ITEM_ACCENTS, ITEM_ICONS } from "../icons";
import { Panel } from "./Panel";

export interface ShopPanelOptions {
  /** Whose items are listed: the shop's basic necessities or the merchant's weapons. */
  vendor: Vendor;
  title: string;
  /** Key that toggles the panel, shown next to the title. */
  shortcut: string;
}

/**
 * Lists a vendor's items; a click (or its number key) sends `shop:purchase-requested`.
 * Owned weapons, even lying in the world, are sold out.
 */
export class ShopPanel extends Panel {
  private readonly items: readonly ItemId[];
  private readonly slots = new Map<ItemId, HTMLButtonElement>();
  private readonly balance = el("span", "price");
  private gems = 0;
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
    this.headerExtra.append(this.balance);
    this.footer.append("Les achats rejoignent l'inventaire", keycap(controls.inventory));

    this.items.forEach((id, index) => {
      const { label, description, price } = ITEMS[id];
      const slot = el("button", "slot");
      slot.type = "button";
      slot.style.setProperty("--accent", ITEM_ACCENTS[id]);

      const body = el("span", "slot__body");
      body.append(el("span", "slot__name", label), el("span", "slot__desc", description));
      const cost = el("span", "price");
      cost.append(icon(GEM_ICON), String(price));
      const side = el("span", "slot__side");
      side.append(cost, el("span", "slot__owned", "Possédée"), keycap(`Digit${index + 1}`));

      slot.append(icon(ITEM_ICONS[id], "slot__icon"), body, side);
      slot.addEventListener("click", () => this.buy(id));
      this.list.append(slot);
      this.slots.set(id, slot);
    });

    this.refresh();
    this.unsubscribers = [
      events.on("wallet:changed", ({ gems }) => {
        this.gems = gems;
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
    if (ITEMS[id].price <= this.gems && !this.isSoldOut(id)) this.events.emit("shop:purchase-requested", { itemId: id });
  }

  /** Weapons are owned at most once. */
  private isSoldOut(id: ItemId): boolean {
    return ITEMS[id].kind === "weapon" && (this.counts[id] > 0 || this.held === id || this.away[id] > 0);
  }

  private refresh(): void {
    this.balance.replaceChildren(icon(GEM_ICON), String(this.gems));
    for (const [id, slot] of this.slots) {
      const missing = ITEMS[id].price - this.gems;
      const soldOut = this.isSoldOut(id);
      slot.disabled = soldOut || missing > 0;
      slot.classList.toggle("slot--owned", soldOut);
      if (soldOut) slot.title = "Déjà à toi";
      else slot.title = missing > 0 ? `Encore ${missing} gemme${missing > 1 ? "s" : ""}` : "Acheter";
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
