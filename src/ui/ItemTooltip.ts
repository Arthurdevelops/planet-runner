import { el } from "./dom";

/** Margin between the tooltip and what it describes, and from the edges of the screen. */
const GAP = 10;

/**
 * A card floating above an element of a panel while the pointer is over it (or while it has the keyboard focus),
 * describing it: what it does, what it gives, how hard it hits. Its content is built each time it shows, so it is
 * always current. It sits above the element, or under it when there is no room above, and stays on screen.
 */
export class ItemTooltip {
  private readonly root = el("div", "item-tip");
  private target: HTMLElement | null = null;
  private build: (() => HTMLElement[] | null) | null = null;

  /** `host` must be positioned: the tooltip is placed inside it. */
  constructor(private readonly host: HTMLElement) {
    this.root.setAttribute("role", "tooltip");
    this.root.hidden = true;
    host.append(this.root);
    // A list scrolling moves the element away from its card.
    host.addEventListener("scroll", () => this.hide(), true);
  }

  /** Shows what `build` returns over `target` while it is hovered or focused (nothing if it returns null). */
  bind(target: HTMLElement, build: () => HTMLElement[] | null): void {
    const show = () => this.show(target, build);
    target.addEventListener("pointerenter", show);
    target.addEventListener("focus", show);
    // A click may change what the element is (equipped, bought): the card follows.
    target.addEventListener("click", () => {
      if (this.target === target) requestAnimationFrame(show);
    });
    target.addEventListener("pointerleave", () => this.hideFrom(target));
    target.addEventListener("blur", () => this.hideFrom(target));
  }

  hide(): void {
    this.target = null;
    this.build = null;
    this.root.hidden = true;
  }

  /** Rebuilds the card shown, if any (what it describes changed). */
  update(): void {
    if (this.target && this.build) this.show(this.target, this.build);
  }

  private hideFrom(target: HTMLElement): void {
    if (this.target === target) this.hide();
  }

  private show(target: HTMLElement, build: () => HTMLElement[] | null): void {
    const content = target.isConnected && !target.hidden ? build() : null;
    if (!content) {
      this.hide();
      return;
    }
    this.target = target;
    this.build = build;
    this.root.replaceChildren(...content);
    this.root.hidden = false;
    this.place(target);
  }

  /** Above the target, centered on it; under it when it does not fit above; kept within the screen. */
  private place(target: HTMLElement): void {
    const box = target.getBoundingClientRect();
    const host = this.host.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.root;
    const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, GAP), window.innerWidth - width - GAP);
    const below = box.top - height - GAP < GAP;
    const top = below ? box.bottom + GAP : box.top - height - GAP;
    this.root.classList.toggle("item-tip--below", below);
    this.root.style.left = `${left - host.left}px`;
    this.root.style.top = `${top - host.top}px`;
  }
}
