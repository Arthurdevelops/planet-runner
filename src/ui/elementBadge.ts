import type { ItemId } from "@/game/items/catalog";
import { el } from "./dom";
import { STAT_ACCENTS, STAT_ICONS } from "./icons";
import { elementHint, weaponElement } from "./statTexts";

/**
 * Marks a weapon's icon with its element (the characteristic that powers it): a small round badge, in the
 * element's color and with its symbol, in the bottom-right corner of `box`. Replaces the badge already there;
 * an item that is not a weapon (or none) gets no badge.
 */
export function markElement(box: HTMLElement, id: ItemId | null): void {
  box.querySelector(":scope > .element-badge")?.remove();
  const stat = id ? weaponElement(id) : null;
  if (!id || !stat) return;
  const badge = el("span", "element-badge");
  badge.innerHTML = STAT_ICONS[stat];
  badge.style.setProperty("--element", STAT_ACCENTS[stat]);
  badge.title = elementHint(id);
  box.append(badge);
}
