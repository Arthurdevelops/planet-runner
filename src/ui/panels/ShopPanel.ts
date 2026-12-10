import { GAME_CONFIG } from "@/config/game.config";
import type { GameEventBus } from "@/game/events/GameEvents";
import { ITEM_IDS, ITEMS, type ItemId } from "@/game/items/catalog";
import { el, icon, keycap } from "../dom";
import { GEM_ICON, ITEM_ACCENTS, ITEM_ICONS } from "../icons";
import { Panel } from "./Panel";

/** Lists the catalog; a click (or its number key) sends `shop:purchase-requested`. Owned weapons are sold out. */
export class ShopPanel extends Panel {
  private readonly slots = new Map<ItemId, HTMLButtonElement>();
  private readonly balance = el("span", "price");
  private gems = 0;
  private counts = Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Readonly<Record<ItemId, number>>;
  private held: ItemId | null = null;
  private readonly unsubscribers: (() => void)[];

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    onClose: () => void,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title: "Boutique", shortcut: controls.shop, onClose });
    this.headerExtra.append(this.balance);
    this.footer.append("Les achats rejoignent l'inventaire", keycap(controls.inventory));

    ITEM_IDS.forEach((id, index) => {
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
      events.on("inventory:changed", ({ counts, held }) => {
        this.counts = counts;
        this.held = held;
        this.refresh();
      }),
    ];
  }

  activate(index: number): void {
    const id = ITEM_IDS[index];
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
    return ITEMS[id].kind === "weapon" && (this.counts[id] > 0 || this.held === id);
  }

  private refresh(): void {
    this.balance.replaceChildren(icon(GEM_ICON), String(this.gems));
    for (const [id, slot] of this.slots) {
      const missing = ITEMS[id].price - this.gems;
      const soldOut = this.isSoldOut(id);
      slot.disabled = soldOut || missing > 0;
      slot.classList.toggle("slot--owned", soldOut);
      if (soldOut) slot.title = "Déjà dans ton inventaire";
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
