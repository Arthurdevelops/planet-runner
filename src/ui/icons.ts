import type { ItemId } from "@/game/items/catalog";

/** Inline SVG icons (24×24, stroke = currentColor) so the UI needs no asset loading. */
const svg = (body: string, fill = "none") =>
  `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const GEM_ICON = svg(
  `<path d="M12 2.5 19 10l-7 11.5L5 10z" fill="currentColor" fill-opacity=".35"/><path d="M5 10h14M12 2.5 9.5 10l2.5 11.5L14.5 10z"/>`,
);

/** A stretched hide: body, four paws and a tail. */
export const PELT_ICON = svg(
  `<path d="M8.5 5.5c1-1.2 6-1.2 7 0l2.3-1.3-.6 3.1c.7 1.5.8 3.3.6 4.9l2.2 1.6-2.6.9c-.4 1.9-1.4 3.6-2.6 4.6l.4 2.6-2-1.4h-3.4l-2 1.4.4-2.6c-1.2-1-2.2-2.7-2.6-4.6l-2.6-.9 2.2-1.6c-.2-1.6-.1-3.4.6-4.9l-.6-3.1z" fill="currentColor" fill-opacity=".35"/><path d="M12 7.5v9"/>`,
);

export const MOUSE_ICON = svg(`<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/>`);

export const ITEM_ICONS: Record<ItemId, string> = {
  campfire: svg(
    `<path d="M12 3c2 2.8 4.5 4.6 4.5 8a4.5 4.5 0 0 1-9 0c0-1.6.7-2.8 1.7-3.8.2 1.4.9 2.3 1.8 2.8C11 7.6 11.2 5.2 12 3z" fill="currentColor" fill-opacity=".25"/><path d="M4.5 21 19.5 17M19.5 21 4.5 17"/>`,
  ),
  tent: svg(`<path d="M2.5 20h19L12 4.5z" fill="currentColor" fill-opacity=".25"/><path d="M9 20l3-6 3 6M12 4.5 10.5 2M12 4.5 13.5 2"/>`),
  chair: svg(
    `<path d="M7.5 3.5h9l-.8 8.5H8.3z" fill="currentColor" fill-opacity=".25"/><path d="M5.5 12h13M7 12l10 8.5M17 12 7 20.5M5.5 12V9.5M18.5 12V9.5"/>`,
  ),
  sword: svg(
    `<path d="M19.5 3.5 20 4l-.5 3.5L10 17l-3-3 9.5-9.5z" fill="currentColor" fill-opacity=".25"/><path d="M5 12l7 7M8.5 15.5 4 20M3.5 19l1.5 1.5"/>`,
  ),
  spear: svg(
    `<path d="M20.5 3.5c-.6 2.6-1.8 4.3-3.6 5.1l-1.5-1.5c.8-1.8 2.5-3 5.1-3.6z" fill="currentColor" fill-opacity=".35"/><path d="M16.1 7.9 3.5 20.5M14.5 8.1l1.4 1.4"/>`,
  ),
};

/** Accent color of each item's tile. */
export const ITEM_ACCENTS: Record<ItemId, string> = {
  campfire: "#ffb347",
  tent: "#f4845f",
  chair: "#2ec4b6",
  sword: "#bfe9ff",
  spear: "#ffe08a",
};

export const HEART_ICON = svg(
  `<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>`,
  "currentColor",
);
