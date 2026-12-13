import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { RARITY_COLORS, RARITY_LABELS, RESOURCES, type ResourceId } from "@/game/items/resources";
import { el, icon } from "./dom";
import { WALLET_ICONS } from "./icons";

/** How long a line stays once its last pickup is counted, in milliseconds. */
const VISIBLE_MS = 2600;
/** Lines shown at once; the oldest leaves first. */
const MAX_LINES = 5;

interface FeedLine {
  readonly root: HTMLElement;
  readonly text: HTMLElement;
  count: number;
  timer: number;
}

/**
 * Feed of the resources picked up (`resource:collected`), one line per resource in its rarity's color:
 * "+2 Corne de gobelin". Picking up another one of a resource still listed adds to its line.
 */
export class LootFeed implements Disposable {
  private readonly root = el("div", "loot-feed");
  private readonly lines = new Map<ResourceId, FeedLine>();
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus) {
    container.appendChild(this.root);
    this.unsubscribe = events.on("resource:collected", ({ resource }) => this.add(resource));
  }

  dispose(): void {
    this.unsubscribe();
    for (const line of this.lines.values()) window.clearTimeout(line.timer);
    this.root.remove();
  }

  private add(id: ResourceId): void {
    const { label, plural, rarity } = RESOURCES[id];
    let line = this.lines.get(id);
    if (line) {
      window.clearTimeout(line.timer);
      line.count++;
      line.root.classList.remove("loot-feed__line--bump");
      void line.root.offsetWidth; // restart the CSS animation
      line.root.classList.add("loot-feed__line--bump");
    } else {
      const root = el("div", `loot-feed__line loot-feed__line--${rarity}`);
      root.style.setProperty("--accent", RARITY_COLORS[rarity]);
      const text = el("span", "loot-feed__text");
      root.append(icon(WALLET_ICONS[id], "loot-feed__icon"), text, el("span", "loot-feed__rarity", RARITY_LABELS[rarity]));
      this.root.append(root);
      line = { root, text, count: 1, timer: 0 };
      this.lines.set(id, line);
      if (this.lines.size > MAX_LINES) this.remove(this.lines.keys().next().value!);
    }
    line.text.textContent = `+${line.count} ${line.count > 1 ? plural : label}`;
    line.timer = window.setTimeout(() => this.remove(id), VISIBLE_MS);
  }

  private remove(id: ResourceId): void {
    const line = this.lines.get(id);
    if (!line) return;
    window.clearTimeout(line.timer);
    this.lines.delete(id);
    line.root.classList.add("loot-feed__line--out");
    line.root.addEventListener("animationend", () => line.root.remove(), { once: true });
  }
}
