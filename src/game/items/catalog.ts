import { GAME_CONFIG } from "@/config/game.config";

type ItemConfigs = typeof GAME_CONFIG.items;
export type ItemId = keyof ItemConfigs;
/** Items set down on the planet (campfire, tent...). */
export type PlaceableId = { [K in ItemId]: ItemConfigs[K]["kind"] extends "placeable" ? K : never }[ItemId];
/** Items wielded in the hand (sword, spear...). */
export type WeaponId = Exclude<ItemId, PlaceableId>;
/** How a weapon is used: swung in melee (SwordCombat) or thrown (SpearThrow). */
export type WeaponAttack = ItemConfigs[WeaponId]["attack"];
/** Who sells an item: the shop (basic necessities) or the wandering weapon merchant (every weapon). */
export type Vendor = "shop" | "merchant";

interface BaseItem {
  readonly label: string;
  readonly description: string;
  /** Cost in gems. */
  readonly price: number;
}

export interface PlaceableItem extends BaseItem {
  readonly id: PlaceableId;
  readonly kind: "placeable";
  /** Collision radius once placed on the planet. */
  readonly footprint: number;
  /** Uniform scale of the model while the player carries it. */
  readonly carryScale: number;
}

/** Wielded in the right hand; owned at most once. */
export interface WeaponItem extends BaseItem {
  readonly id: WeaponId;
  readonly kind: "weapon";
  readonly attack: WeaponAttack;
}

export type ItemDefinition = PlaceableItem | WeaponItem;

const TEXTS: Record<ItemId, Pick<ItemDefinition, "label" | "description">> = {
  campfire: { label: "Feu de camp", description: "De quoi se réchauffer à la tombée de la nuit." },
  tent: { label: "Tente", description: "Un abri douillet pour dormir sous les étoiles." },
  chair: { label: "Chaise de camping", description: "Idéale pour contempler l'horizon." },
  sword: { label: "Épée", description: "Pour tenir tête aux loups… et récolter leur peau." },
  spear: { label: "Lance", description: "Se lance et transperce tous les loups sur son passage. Va la ramasser ensuite !" },
};

/** Item ids in display order. */
export const ITEM_IDS = Object.keys(GAME_CONFIG.items) as ItemId[];

/** Static item catalog: texts plus the tunables from `GAME_CONFIG.items`. */
export const ITEMS = Object.fromEntries(
  ITEM_IDS.map((id) => [id, { id, ...TEXTS[id], ...GAME_CONFIG.items[id] }]),
) as { [K in PlaceableId]: PlaceableItem } & { [K in WeaponId]: WeaponItem };

export function isPlaceable(id: ItemId): id is PlaceableId {
  return ITEMS[id].kind === "placeable";
}

export function isWeapon(id: ItemId): id is WeaponId {
  return ITEMS[id].kind === "weapon";
}

/** Whether `id` is a weapon used with `attack`. */
export function hasAttack(id: ItemId, attack: WeaponAttack): id is WeaponId {
  const item = ITEMS[id];
  return item.kind === "weapon" && item.attack === attack;
}

/** Every weapon is sold by the merchant; the shop keeps the basic necessities. */
export function vendorOf(id: ItemId): Vendor {
  return isWeapon(id) ? "merchant" : "shop";
}

/** Item ids sold by each vendor, in display order. */
export const VENDOR_ITEMS: Readonly<Record<Vendor, readonly ItemId[]>> = {
  shop: ITEM_IDS.filter((id) => vendorOf(id) === "shop"),
  merchant: ITEM_IDS.filter((id) => vendorOf(id) === "merchant"),
};
