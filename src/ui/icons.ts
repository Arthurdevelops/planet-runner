import type { StatId } from "@/game/character/stats";
import type { Currency } from "@/game/events/GameEvents";
import type { ItemId } from "@/game/items/catalog";
import type { SpellId } from "@/game/magic/spells";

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

/** A pearl wrapped in a swirl, with its bright speck. */
export const ORB_ICON = svg(
  `<circle cx="12" cy="12" r="6" fill="currentColor" fill-opacity=".35"/><path d="M3.5 13.5c1.5 3 13.5 1.5 17-3.5M20.5 10.5c-1.5-3-13.5-1.5-17 3.5"/><circle cx="13.5" cy="10.5" r="1.3" fill="currentColor"/>`,
);

export const CURRENCY_ICONS: Readonly<Record<Currency, string>> = { gems: GEM_ICON, pelts: PELT_ICON, orbs: ORB_ICON };

export const MOUSE_ICON = svg(`<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 7v3"/>`);

/** The mouse with its right button lit: right click. */
export const MOUSE_RIGHT_ICON = svg(
  `<path d="M12 3h0a5 5 0 0 1 5 5v2h-5z" fill="currentColor"/><rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v7M7 10h10"/>`,
);

/** A four-pointed star: the mana. */
export const MANA_ICON = svg(`<path d="M12 2.5c.9 4.6 2.9 6.6 7.5 7.5-4.6.9-6.6 2.9-7.5 7.5-.9-4.6-2.9-6.6-7.5-7.5 4.6-.9 6.6-2.9 7.5-7.5zM18.5 16.5l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6z"/>`, "currentColor");

export const SPELL_ICONS: Readonly<Record<SpellId, string>> = {
  fireball: svg(
    `<path d="M14.5 4c-.3 2.6 1.7 3.6 3.2 5.8a7 7 0 1 1-12.5 3.5c.6 1.3 1.6 2 2.8 2.3-.9-3.7.7-7.5 6.5-11.6z" fill="currentColor" fill-opacity=".3"/><path d="M12.2 20a3 3 0 0 1-2.5-4.5c.4-.8 1.4-1.6 1.6-2.9 1.3 1 3.7 2.6 3.7 4.4a3 3 0 0 1-2.8 3z"/>`,
  ),
  heal: svg(
    `<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor" fill-opacity=".3"/><path d="M12 10.5v6M9 13.5h6M4 4.5l1 1M20 4.5l-1 1M12 2.5v1.5"/>`,
  ),
};

/** Accent color of each spell. */
export const SPELL_ACCENTS: Readonly<Record<SpellId, string>> = { fireball: "#ff8a3d", heal: "#7ee081" };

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
  bow: svg(`<path d="M6 3c7 2 11 7.5 13 15" fill="none"/><path d="M6 3l13 15M4 20l13-13M17 7l.5-3M17 7l3-.5"/>`),
  battleAxe: svg(
    `<path d="M14 4.5c3.5.5 5.5 2.5 5.5 5.5-2.5-1-4-.5-5.5 1zM10 8.5c-1-2-3-3.5-5.5-3.5 0 2.5 1.5 4.5 3.5 5.5z" fill="currentColor" fill-opacity=".3"/><path d="M15 6 4 20.5M14 4.5c3.5.5 5.5 2.5 5.5 5.5-2.5-1-4-.5-5.5 1M10 8.5c-1-2-3-3.5-5.5-3.5 0 2.5 1.5 4.5 3.5 5.5"/>`,
  ),
  runeHammer: svg(
    `<path d="M8.5 3.5 14 9l-3 3-5.5-5.5z" fill="currentColor" fill-opacity=".3"/><path d="M8.5 3.5 14 9l-3 3-5.5-5.5zM12.5 10.5l8 8M8.5 6.5l1.5 1.5M9.5 9.5l.5-2"/>`,
  ),
  frostBlade: svg(
    `<path d="M19.5 3.5 20 4l-.5 3.5L10 17l-3-3 9.5-9.5z" fill="currentColor" fill-opacity=".3"/><path d="M5 12l7 7M8.5 15.5 4 20M15 9l2-2M17 4.5v2M19.5 7h-2"/>`,
  ),
  twinDaggers: svg(
    `<path d="M15.5 3.5l1 1-5 7-2-2zM8.5 3.5l-1 1 5 7 2-2z" fill="currentColor" fill-opacity=".3"/><path d="M9.5 9.5 6 15M14.5 9.5 18 15M5 14l3 3M19 14l-3 3M7 17l-2 3M17 17l2 3"/>`,
  ),
  mageStaff: svg(
    `<circle cx="16.5" cy="6.5" r="2.5" fill="currentColor" fill-opacity=".35"/><path d="M14.5 8.5 4 20.5M13 6c.5-1.8 1.7-2.8 3.5-3M18.5 10c-1.8 0-3-1-3.5-2.5"/>`,
  ),
  crossbow: svg(
    `<path d="M3.5 10c4-4 13-4 17 0" fill="none"/><path d="M3.5 10c4-4 13-4 17 0M3.5 10 12 13l8.5-3M12 4v17M10 19h4"/>`,
  ),
  chakram: svg(
    `<circle cx="12" cy="12" r="6" fill="currentColor" fill-opacity=".2"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M21.5 12h-3M12 21.5v-3M2.5 12h3M18.7 5.3l-2.1 2.1M18.7 18.7l-2.1-2.1M5.3 18.7l2.1-2.1"/>`,
  ),
  wizardHat: svg(
    `<path d="M12 2.5c2.5 3 3.2 8 3.8 13.5H8.2C9 11 10 6.5 12 2.5z" fill="currentColor" fill-opacity=".3"/><path d="M3 18.5c3-2 15-2 18 0-3 1.6-15 1.6-18 0zM11 9.5l.6 1.2 1.3.2-1 .9.3 1.3-1.2-.7"/>`,
  ),
  warriorHelmet: svg(
    `<path d="M5.5 15a6.5 6.5 0 0 1 13 0z" fill="currentColor" fill-opacity=".3"/><path d="M5.5 15h13M12 15v4M5.8 11.5C3.5 11 2.5 8.5 3 6c1 2 2.5 2.8 4 3M18.2 11.5c2.3-.5 3.3-3 2.8-5.5-1 2-2.5 2.8-4 3"/>`,
  ),
  beanie: svg(
    `<path d="M5 16a7 7 0 0 1 14 0z" fill="currentColor" fill-opacity=".3"/><rect x="4" y="16" width="16" height="3.5" rx="1.7"/><circle cx="12" cy="5.5" r="2"/>`,
  ),
  crown: svg(
    `<path d="M4 18 3 7.5l5 4 4-6.5 4 6.5 5-4L20 18z" fill="currentColor" fill-opacity=".3"/><path d="M4 18h16M4 21h16"/>`,
  ),
  warriorArmor: svg(
    `<path d="M8 4h8l1 4v11.5H7V8z" fill="currentColor" fill-opacity=".3"/><path d="M8 4c-2 0-4 1.2-4.5 3.5L7 8M16 4c2 0 4 1.2 4.5 3.5L17 8M7 14h10M12 9v2.5"/>`,
  ),
  mageRobe: svg(
    `<path d="M9 3.5h6l1.5 5L20 20.5H4L7.5 8.5z" fill="currentColor" fill-opacity=".3"/><path d="M9 3.5c.8 1.4 5.2 1.4 6 0M7 12h10M12 15.5l.5 1 1 .2-.8.7.2 1-.9-.5-.9.5.2-1-.8-.7 1-.2z"/>`,
  ),
  rangerTunic: svg(
    `<path d="M8 4h8l2 4-1.5 1v11H7.5V9L6 8z" fill="currentColor" fill-opacity=".3"/><path d="M8 4c.8 2 7.2 2 8 0M8.5 6.5l8 8.5M7.5 14.5h9"/>`,
  ),
  heroCape: svg(
    `<path d="M8.5 4h7l4 16.5c-2.5 1-12.5 1-15 0z" fill="currentColor" fill-opacity=".3"/><path d="M8.5 4c1 1.5 6 1.5 7 0"/><circle cx="8.5" cy="5" r="1.2"/><circle cx="15.5" cy="5" r="1.2"/>`,
  ),
  wolfCape: svg(
    `<path d="M8.5 5.5h7l4 15c-2.5 1-12.5 1-15 0z" fill="currentColor" fill-opacity=".3"/><path d="M7 7c2 1.5 8 1.5 10 0M9 5.5 8 2.5l2.5 2M15 5.5l1-3-2.5 2M9 13l1.5 2M14 11.5l1.5 2M10 18l1.5 1.5"/>`,
  ),
};

/** Accent color of each item's tile. */
export const ITEM_ACCENTS: Record<ItemId, string> = {
  campfire: "#ffb347",
  tent: "#f4845f",
  chair: "#2ec4b6",
  sword: "#bfe9ff",
  spear: "#ffe08a",
  bow: "#e0b483",
  battleAxe: "#ff8a5c",
  runeHammer: "#6ff3ff",
  frostBlade: "#9fe8ff",
  twinDaggers: "#c7a6ff",
  mageStaff: "#b48cff",
  crossbow: "#c8d2df",
  chakram: "#dfe7f2",
  wizardHat: "#b48cff",
  warriorHelmet: "#c8d2df",
  beanie: "#ff8a8a",
  crown: "#ffc145",
  warriorArmor: "#c8d2df",
  mageRobe: "#b48cff",
  rangerTunic: "#9bc46a",
  heroCape: "#ff6b6b",
  wolfCape: "#c9c6d6",
};

export const HEART_ICON = svg(
  `<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>`,
  "currentColor",
);

/** The four characteristics: a mountain (earth), gusts of wind (agility), a clover (luck), a flame (intelligence). */
export const STAT_ICONS: Readonly<Record<StatId, string>> = {
  earth: svg(`<path d="M2.5 19.5 9 8.5l3.6 5.6 2.4-3.4 6.5 8.8z" fill="currentColor" fill-opacity=".35"/><path d="m7.3 11.4 1.7 1.3 1.6-1.4"/>`),
  agility: svg(`<path d="M3 8.5h10.5a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h6"/>`),
  luck: svg(
    `<g fill="currentColor" fill-opacity=".35"><circle cx="9" cy="8.5" r="3.2"/><circle cx="15" cy="8.5" r="3.2"/><circle cx="9" cy="14.5" r="3.2"/><circle cx="15" cy="14.5" r="3.2"/></g><path d="M12 11.5c1.5 4 3.5 7 7 9.5"/>`,
  ),
  intelligence: svg(
    `<path d="M12 21.5c-3.9 0-6.5-2.7-6.5-6.2 0-3.7 3-5.6 3.6-9.8 2.3 1.5 3.3 3.6 3.3 5.5 1-.8 1.6-2 1.7-3.3 2.5 1.9 4.4 4.6 4.4 7.6 0 3.5-2.6 6.2-6.5 6.2z" fill="currentColor" fill-opacity=".35"/><path d="M12 21.5c-1.7 0-2.8-1.2-2.8-2.7 0-1.6 1.3-2.5 2.8-4.3 1.5 1.8 2.8 2.7 2.8 4.3 0 1.5-1.1 2.7-2.8 2.7z"/>`,
  ),
};

export const STAT_ACCENTS: Readonly<Record<StatId, string>> = {
  earth: "#e0a45c",
  agility: "#7ee0b5",
  luck: "#6fb8ff",
  intelligence: "#ff8a5c",
};

/** A speaker sending out sound waves, and crossed out when muted. */
export const SOUND_ON_ICON = svg(
  `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fill-opacity=".35"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>`,
);
export const SOUND_OFF_ICON = svg(
  `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fill-opacity=".35"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/>`,
);

/** Four corners pointing out (enter full screen), or in (leave it). */
export const FULLSCREEN_ICON = svg(`<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>`);
export const EXIT_FULLSCREEN_ICON = svg(`<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>`);
