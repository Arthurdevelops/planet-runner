import type { Disposable } from "@/core/types";
import { el, keycap } from "../dom";
import { ItemTooltip } from "../ItemTooltip";

/** Number keys bound to the slots of the open panel (1 to 9); slots beyond are click-only. */
export const DIGIT_KEYS = 9;

export interface PanelOptions {
  title: string;
  /** Key that toggles the panel, shown next to the title (none for a panel opened otherwise). */
  shortcut?: string;
  /** Asks the owner (Overlay) to close the panel. */
  onClose: () => void;
  /** A large window in the middle of the screen, instead of a side sheet. */
  wide?: boolean;
}

/**
 * Side sheet (or, `wide`, a large centered window) with a header, a list of slots and a footer hint.
 * The Overlay opens one at a time.
 */
export abstract class Panel implements Disposable {
  protected readonly root = el("section", "panel");
  protected readonly headerExtra = el("div", "panel__extra");
  protected readonly list = el("div", "panel__list");
  protected readonly footer = el("footer", "panel__footer");
  /** The card describing the element under the pointer. */
  protected readonly tooltip: ItemTooltip;

  constructor(container: HTMLElement, { title, shortcut, onClose, wide = false }: PanelOptions) {
    this.root.classList.toggle("panel--wide", wide);
    const heading = el("h2", "panel__title", title);
    if (shortcut) heading.append(keycap(shortcut));
    const close = el("button", "panel__close", "×");
    close.type = "button";
    close.title = "Fermer";
    close.addEventListener("click", onClose);

    const header = el("header", "panel__header");
    header.append(heading, this.headerExtra, close);
    this.root.append(header, this.list, this.footer);
    this.root.inert = true;
    this.tooltip = new ItemTooltip(this.root);
    container.appendChild(this.root);
  }

  setOpen(open: boolean): void {
    this.root.classList.toggle("panel--open", open);
    this.root.inert = !open;
    if (!open) this.tooltip.hide();
  }

  /** Triggers the slot at `index` (number-key shortcut). */
  abstract activate(index: number): void;

  dispose(): void {
    this.root.remove();
  }
}
