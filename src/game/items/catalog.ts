import { GAME_CONFIG } from "@/config/game.config";
import type { StatId } from "../character/stats";
import type { Currency } from "../events/GameEvents";

type ItemConfigs = typeof GAME_CONFIG.items;
export type ItemId = keyof ItemConfigs;
type IdsOfKind<Kind> = { [K in ItemId]: ItemConfigs[K]["kind"] extends Kind ? K : never }[ItemId];
/** Items set down on the planet (campfire, tent...). */
export type PlaceableId = IdsOfKind<"placeable">;
/** Items wielded in the hand (sword, spear, bow). */
export type WeaponId = IdsOfKind<"weapon">;
/** Items worn by the character (hats, armors, capes): they add health and characteristic points. */
export type CosmeticId = IdsOfKind<"cosmetic">;
/** How a weapon is used: swung in melee (SwordCombat), thrown (SpearThrow), shot (BowShot) or flung and caught back (ChakramThrow). */
export type WeaponAttack = ItemConfigs[WeaponId]["attack"];
/** The weapons used with `attack`. */
export type WeaponOfAttack<A extends WeaponAttack> = { [K in WeaponId]: ItemConfigs[K]["attack"] extends A ? K : never }[WeaponId];
/** Where a cosmetic item is worn. */
export type CosmeticSlot = ItemConfigs[CosmeticId]["slot"];
/** Who sells an item: the shop (basic necessities) or the wandering weapon merchant (weapons and outfits). */
export type Vendor = "shop" | "merchant";
/** How items are grouped in the panels: placeables, weapons, then one group per cosmetic slot. */
export type ItemCategory = "placeable" | "weapon" | CosmeticSlot;

/** The two weapons at hand: primary (0) and secondary (1); the one not in hand is slung across the back. */
export type WeaponSlot = 0 | 1;
export type Loadout = readonly [WeaponId | null, WeaponId | null];
/** The cosmetic item worn in each slot. */
export type Outfit = Readonly<Record<CosmeticSlot, CosmeticId | null>>;

export const WEAPON_SLOTS: readonly WeaponSlot[] = [0, 1];
export const COSMETIC_SLOTS: readonly CosmeticSlot[] = ["head", "torso", "back"];

interface BaseItem {
  readonly label: string;
  readonly description: string;
  readonly price: number;
  readonly currency: Currency;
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

/** Worn in its slot; owned at most once. While worn, adds `health` to the maximum health and its `stats`. */
export interface CosmeticItem extends BaseItem {
  readonly id: CosmeticId;
  readonly kind: "cosmetic";
  readonly slot: CosmeticSlot;
  readonly health: number;
  readonly stats: Readonly<Partial<Record<StatId, number>>>;
}

export type ItemDefinition = PlaceableItem | WeaponItem | CosmeticItem;

const TEXTS: Record<ItemId, Pick<ItemDefinition, "label" | "description">> = {
  campfire: { label: "Feu de camp", description: "De quoi se réchauffer à la tombée de la nuit." },
  tent: { label: "Tente", description: "Un abri douillet pour dormir sous les étoiles." },
  chair: { label: "Chaise de camping", description: "Idéale pour contempler l'horizon." },
  sword: { label: "Épée", description: "Pour tenir tête aux loups… et récolter leur peau." },
  spear: { label: "Lance", description: "Se lance et transperce tous les loups sur son passage. Va la ramasser ensuite !" },
  bow: { label: "Arc", description: "Tire des flèches à l'infini. Maintiens pour bander l'arc plus fort." },
  battleAxe: { label: "Hache de guerre", description: "Lente et lourde, chaque coup balaie tout autour de toi." },
  runeHammer: {
    label: "Marteau runique",
    description: "Son coup vertical libère une onde de choc qui assomme les ennemis autour.",
  },
  frostBlade: { label: "Lame de givre", description: "Une épée de glace : chaque coup ralentit l'ennemi touché." },
  twinDaggers: { label: "Dagues jumelles", description: "Une dans chaque main, pour un combo éclair de petits coups." },
  mageStaff: {
    label: "Bâton de mage",
    description: "Faible au corps à corps, mais en main tes sorts coûtent moins et frappent plus fort.",
  },
  crossbow: { label: "Arbalète", description: "Ses carreaux traversent jusqu'à trois ennemis à la suite." },
  chakram: { label: "Chakram", description: "Lancé d'un geste, il tranche à l'aller comme au retour et revient dans ta main." },
  wizardHat: { label: "Chapeau de sorcier", description: "Pointu, étoilé, un brin de travers." },
  warriorHelmet: { label: "Casque de guerrier", description: "Du métal, un nasal et deux belles cornes." },
  beanie: { label: "Bonnet à pompon", description: "Tout doux, pour les nuits fraîches." },
  crown: { label: "Couronne dorée", description: "Sertie de gemmes roses. Rien que ça." },
  warriorArmor: { label: "Armure de guerrier", description: "Plastron, épaulières et ceinturon de cuir." },
  mageRobe: { label: "Robe de mage", description: "Longue robe violette au col doré. Va avec le chapeau !" },
  rangerTunic: { label: "Tunique de rôdeur", description: "Cuir souple, capuche et baudrier." },
  heroCape: { label: "Cape de héros", description: "Rouge vif, elle flotte quand tu cours." },
  wolfCape: { label: "Cape en peau de loup", description: "Taillée dans les peaux des loups vaincus." },
};

/** Item ids in display order. */
export const ITEM_IDS = Object.keys(GAME_CONFIG.items) as ItemId[];

/** Static item catalog: texts plus the tunables from `GAME_CONFIG.items` (prices in gems by default). */
export const ITEMS = Object.fromEntries(
  ITEM_IDS.map((id) => [id, { id, currency: "gems", ...TEXTS[id], ...GAME_CONFIG.items[id] }]),
) as { [K in PlaceableId]: PlaceableItem } & { [K in WeaponId]: WeaponItem } & { [K in CosmeticId]: CosmeticItem };

export function isPlaceable(id: ItemId): id is PlaceableId {
  return ITEMS[id].kind === "placeable";
}

export function isWeapon(id: ItemId): id is WeaponId {
  return ITEMS[id].kind === "weapon";
}

export function isCosmetic(id: ItemId): id is CosmeticId {
  return ITEMS[id].kind === "cosmetic";
}

/** Whether `id` is a weapon used with `attack`. */
export function hasAttack<A extends WeaponAttack>(id: ItemId, attack: A): id is WeaponOfAttack<A> {
  const item = ITEMS[id];
  return item.kind === "weapon" && item.attack === attack;
}

/** Weapons and outfits are owned at most once; placeables pile up in the bag. */
export function isUnique(id: ItemId): boolean {
  return !isPlaceable(id);
}

export function categoryOf(id: ItemId): ItemCategory {
  const item = ITEMS[id];
  return item.kind === "cosmetic" ? item.slot : item.kind;
}

export const CATEGORY_LABELS: Readonly<Record<ItemCategory, string>> = {
  placeable: "Objets",
  weapon: "Armes",
  head: "Coiffes",
  torso: "Armures",
  back: "Capes",
};

/** The shop keeps the basic necessities; the merchant sells everything else (weapons and outfits). */
export function vendorOf(id: ItemId): Vendor {
  return isPlaceable(id) ? "shop" : "merchant";
}

/** Item ids sold by each vendor, in display order. */
export const VENDOR_ITEMS: Readonly<Record<Vendor, readonly ItemId[]>> = {
  shop: ITEM_IDS.filter((id) => vendorOf(id) === "shop"),
  merchant: ITEM_IDS.filter((id) => vendorOf(id) === "merchant"),
};
