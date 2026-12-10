import { GAME_CONFIG } from "@/config/game.config";
import type { GameEventBus } from "@/game/events/GameEvents";
import { ITEM_IDS, ITEMS, type ItemId } from "@/game/items/catalog";
import { el, icon, keycap } from "../dom";
import { ITEM_ACCENTS, ITEM_ICONS } from "../icons";
import { Panel } from "./Panel";

interface InventorySlot {
  readonly button: HTMLButtonElement;
  readonly detail: HTMLElement;
  readonly key: HTMLElement;
}

/** Owned items; picking one sends `inventory:take-requested` and closes the panel. Items lying in the world are listed, greyed out. */
export class InventoryPanel extends Panel {
  private readonly slots = new Map<ItemId, InventorySlot>();
  private readonly empty: HTMLElement;
  private counts = zeroCounts();
  private away = zeroCounts();
  private held: ItemId | null = null;
  /** Ids of the listed slots, in number-key order. */
  private shown: ItemId[] = [];
  private readonly unsubscribe: () => void;

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    private readonly onClose: () => void,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title: "Inventaire", shortcut: controls.inventory, onClose });
    this.footer.append("Prends un objet en main puis pose-le avec", keycap(controls.place));

    this.empty = el("p", "panel__empty");
    this.empty.append("Ton sac est vide. Achète des objets dans la boutique", keycap(controls.shop));
    this.list.append(this.empty);

    for (const id of ITEM_IDS) {
      const button = el("button", "slot");
      button.type = "button";
      button.style.setProperty("--accent", ITEM_ACCENTS[id]);
      const detail = el("span", "slot__desc");
      const body = el("span", "slot__body");
      body.append(el("span", "slot__name", ITEMS[id].label), detail);
      const key = el("kbd", "key");
      const side = el("span", "slot__side");
      side.append(el("span", "slot__action", "Prendre"), key);

      button.append(icon(ITEM_ICONS[id], "slot__icon"), body, side);
      button.addEventListener("click", () => this.take(id));
      this.list.append(button);
      this.slots.set(id, { button, detail, key });
    }

    this.refresh();
    this.unsubscribe = events.on("inventory:changed", ({ counts, held, away }) => {
      this.counts = counts;
      this.held = held;
      this.away = away;
      this.refresh();
    });
  }

  activate(index: number): void {
    const id = this.shown[index];
    if (id) this.take(id);
  }

  override dispose(): void {
    this.unsubscribe();
    super.dispose();
  }

  private take(id: ItemId): void {
    if (id === this.held || this.counts[id] === 0) return;
    this.events.emit("inventory:take-requested", { itemId: id });
    this.onClose();
  }

  private refresh(): void {
    this.shown = ITEM_IDS.filter((id) => this.counts[id] > 0 || this.held === id || this.away[id] > 0);
    this.empty.hidden = this.shown.length > 0;
    for (const [id, { button, detail, key }] of this.slots) {
      const index = this.shown.indexOf(id);
      const isHeld = this.held === id;
      const count = this.counts[id];
      button.hidden = index < 0;
      // Lying in the world only: listed but dimmed, until it is picked back up.
      button.disabled = isHeld || count === 0;
      button.classList.toggle("slot--held", isHeld);
      key.textContent = String(index + 1);
      detail.textContent = [
        isHeld ? "En main" : "",
        count > 0 ? `×${count} dans le sac` : "",
        this.away[id] > 0 ? "Au sol : va la ramasser" : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }
  }
}

function zeroCounts(): Readonly<Record<ItemId, number>> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}
