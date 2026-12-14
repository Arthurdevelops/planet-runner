import { GAME_CONFIG } from "@/config/game.config";
import type { PerkId, StatId } from "../character/stats";
import type { MeleeProfile } from "../combat/melee";
import type { Cost, Rarity } from "./resources";

type ItemConfigs = typeof GAME_CONFIG.items;
export type ItemId = keyof ItemConfigs;
type IdsOfKind<Kind> = { [K in ItemId]: ItemConfigs[K]["kind"] extends Kind ? K : never }[ItemId];
/** Items set down on the planet (campfire, tent...). */
export type PlaceableId = IdsOfKind<"placeable">;
/** Items wielded in the hand (sword, spear, bow...), each of a `WeaponType`. */
export type WeaponId = IdsOfKind<"weapon">;
/** What a weapon is (sword, bow, chakram...): its model, its moves and its way of fighting (`GAME_CONFIG.weaponTypes`). */
export type WeaponType = keyof typeof GAME_CONFIG.weaponTypes;
/** Items worn by the character (hats, armors, capes): they add health and characteristic points. */
export type CosmeticId = IdsOfKind<"cosmetic">;
/** Items used up from the inventory (potions). */
export type ConsumableId = IdsOfKind<"consumable">;
/** What a consumable does: heals, restores mana, gives back the characteristic points spent, or changes the looks. */
export type ConsumableEffect = ItemConfigs[ConsumableId]["effect"];
type WeaponTypes = typeof GAME_CONFIG.weaponTypes;
/** How a weapon is used: swung in melee (SwordCombat), thrown (SpearThrow), shot (BowShot) or flung and caught back (ChakramThrow). */
export type WeaponAttack = WeaponTypes[WeaponType]["attack"];
/** The weapon types used with `attack`. */
export type TypeOfAttack<A extends WeaponAttack> = { [K in WeaponType]: WeaponTypes[K]["attack"] extends A ? K : never }[WeaponType];
/** Where a cosmetic item is worn. */
export type CosmeticSlot = ItemConfigs[CosmeticId]["slot"];
/**
 * Who sells an item: one of the wandering merchants (`GAME_CONFIG.merchants`): the weapon merchant (weapons and
 * outfits) or the provisions merchant (objects to set down and consumables).
 */
export type Vendor = keyof typeof GAME_CONFIG.merchants;
/** How items are grouped in the panels: placeables, consumables, weapons, then one group per cosmetic slot. */
export type ItemCategory = "placeable" | "consumable" | "weapon" | CosmeticSlot;

/** The two weapons at hand: primary (0) and secondary (1); the one not in hand is slung across the back. */
export type WeaponSlot = 0 | 1;
export type Loadout = readonly [WeaponId | null, WeaponId | null];
/** The cosmetic item worn in each slot. */
export type Outfit = Readonly<Record<CosmeticSlot, CosmeticId | null>>;

export const WEAPON_SLOTS: readonly WeaponSlot[] = [0, 1];
export const COSMETIC_SLOTS: readonly CosmeticSlot[] = ["head", "torso", "back", "feet"];
export const WEAPON_TYPES = Object.keys(GAME_CONFIG.weaponTypes) as WeaponType[];

interface BaseItem {
  readonly label: string;
  readonly description: string;
  /** What it takes to get it: a price in a currency, or the resources of an outfit item's recipe. */
  readonly cost: Cost;
  /** How valuable it is: sorts and filters the panels (an outfit item's also sets its recipe). */
  readonly rarity: Rarity;
}

export interface PlaceableItem extends BaseItem {
  readonly id: PlaceableId;
  readonly kind: "placeable";
  /** Collision radius once placed on the planet. */
  readonly footprint: number;
  /** Uniform scale of the model while the player carries it. */
  readonly carryScale: number;
}

/**
 * Wielded in the right hand; owned at most once. Fights like every weapon of its `type`; its element (`stat`)
 * makes it hit harder and gives its hits an effect, as strong as its rarity. `tint` recolors the type's model;
 * `power` multiplies its damage (its rarity's `weaponPower`). The legendary effects: `melee` overrides parts of the type's
 * melee profile, `volley` fans out several arrows, `recall` brings a thrown weapon back, `bounces` sends a chakram
 * from enemy to enemy.
 */
export interface WeaponItem extends BaseItem {
  readonly id: WeaponId;
  readonly kind: "weapon";
  readonly type: WeaponType;
  readonly attack: WeaponAttack;
  readonly stat: StatId;
  readonly tint?: number;
  readonly power: number;
  readonly melee?: Partial<MeleeProfile>;
  readonly volley?: { readonly arrows: number; readonly spread: number };
  readonly recall?: number;
  readonly bounces?: number;
  readonly bounceRange?: number;
}

/**
 * Worn in its slot; owned at most once. While worn, adds `health` to the maximum health, its `stats` and its
 * `perks` (the boots' indirect bonuses). Crafted from resources (its `cost` is its recipe), at least one of its
 * own `rarity`.
 */
export interface CosmeticItem extends BaseItem {
  readonly id: CosmeticId;
  readonly kind: "cosmetic";
  readonly slot: CosmeticSlot;
  readonly health: number;
  readonly stats: Readonly<Partial<Record<StatId, number>>>;
  readonly perks: Readonly<Partial<Record<PerkId, number>>>;
}

/** Piled up in the bag and used up from the inventory: its `effect`, of `amount` (health or mana) if it has one. */
export interface ConsumableItem extends BaseItem {
  readonly id: ConsumableId;
  readonly kind: "consumable";
  readonly effect: ConsumableEffect;
  readonly amount?: number;
  /** Color of the liquid in the bottle. */
  readonly color: number;
}

export type ItemDefinition = PlaceableItem | WeaponItem | CosmeticItem | ConsumableItem;

const TEXTS: Record<ItemId, Pick<ItemDefinition, "label" | "description">> = {
  campfire: { label: "Feu de camp", description: "De quoi se réchauffer à la tombée de la nuit." },
  tent: { label: "Tente", description: "Un abri douillet pour dormir sous les étoiles." },
  chair: { label: "Chaise de camping", description: "Idéale pour contempler l'horizon." },
  healthPotion: { label: "Potion de soin", description: "Une gorgée rouge et sucrée qui referme les plaies." },
  manaPotion: { label: "Potion de magie", description: "Un éclat bleu qui remplit ta réserve de magie." },
  reshapePotion: {
    label: "Potion de métamorphose",
    description: "Change ton apparence : silhouette, coiffure, couleurs, habits de base.",
  },
  respecPotion: {
    label: "Potion d'oubli",
    description: "Te rend tous tes points de caractéristique, à répartir de nouveau.",
  },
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
  galeSword: { label: "Épée des vents", description: "Légère comme une bourrasque : c'est l'agilité qui guide sa lame." },
  quakeSpear: { label: "Lance sismique", description: "Une lance de pierre brute, qui puise sa force dans la Terre." },
  stoneChakram: { label: "Chakram de pierre", description: "Un anneau de roche taillée : lourd à l'aller, terrible au retour." },
  arcaneBow: { label: "Arc arcanique", description: "Ses flèches suivent la pensée de l'archer : l'intelligence les guide." },
  tricksterDaggers: { label: "Dagues du filou", description: "Deux lames bleutées qui frappent là où la chance les mène." },
  stormAxe: { label: "Hache tempête", description: "Une hache vive comme l'orage, taillée pour les guerriers agiles." },
  runeCrossbow: { label: "Arbalète runique", description: "Des runes de visée gravées sur l'arbrier : l'intelligence ne rate jamais." },
  titanSword: {
    label: "Épée du Titan",
    description: "Forgée dans le cœur d'une montagne : le dernier coup de chaque combo libère une onde de choc qui étourdit.",
  },
  dawnBow: { label: "Arc de l'Aube", description: "Tendu d'un rayon de soleil, il décoche trois flèches en éventail." },
  fortuneSpear: { label: "Lance de la Fortune", description: "La chance incarnée : une fois plantée, elle revient seule dans ta main." },
  astralChakram: {
    label: "Chakram astral",
    description: "Un anneau d'étoiles qui rebondit d'ennemi en ennemi, jusqu'à trois fois, avant de revenir.",
  },
  archmageStaff: {
    label: "Bâton de l'Archimage",
    description: "Le bâton des maîtres : sorts encore moins chers et plus forts, et un sort sur trois sans temps de recharge.",
  },
  wizardHat: { label: "Chapeau de sorcier", description: "Pointu, étoilé, un brin de travers." },
  wolfHood: { label: "Capuche de loup", description: "La tête du loup en guise de capuche, crocs compris." },
  goblinHornHelm: { label: "Casque à cornes de gobelin", description: "Cuir bouilli, cornes biscornues et deux oreilles pendantes." },
  tuskHelm: { label: "Heaume à défenses d'orc", description: "Un heaume de fer hérissé de défenses, avec sa crête de poils." },
  runeCrown: { label: "Couronne runique", description: "Taillée dans la pierre d'un golem, ses runes brillent dans le noir." },
  furVest: { label: "Gilet de fourrure", description: "Peaux de loup cousues main, col bien chaud." },
  orcBrigandine: { label: "Brigandine en poil d'orc", description: "Rembourrée de poils d'orc, cloutée et ornée d'un collier de crocs." },
  mossCuirass: { label: "Cuirasse moussue de troll", description: "Des plaques de cuir de troll où la mousse continue de pousser." },
  warlordArmor: { label: "Armure du seigneur de guerre", description: "Plates noires, défenses aux épaules et l'insigne du seigneur sur le cœur." },
  wargCape: { label: "Cape de warg", description: "Une crinière sombre et épaisse, fermée par deux agrafes de fer." },
  warBanner: { label: "Étendard de guerre", description: "La bannière du seigneur de guerre, plantée dans ton dos." },
  wargEyeCape: { label: "Cape à l'œil de warg", description: "Un œil de warg brodé d'or qui veille sur tes arrières." },
  runeWings: { label: "Ailes de pierre runique", description: "Deux ailes de pierre portées par un cœur qui bat encore." },
  warriorHelmet: { label: "Casque de guerrier", description: "Du métal, un nasal et deux belles cornes." },
  beanie: { label: "Bonnet à pompon", description: "Tout doux, pour les nuits fraîches." },
  crown: { label: "Couronne dorée", description: "Sertie de gemmes roses. Rien que ça." },
  warriorArmor: { label: "Armure de guerrier", description: "Plastron, épaulières et ceinturon de cuir." },
  mageRobe: { label: "Robe de mage", description: "Longue robe violette au col doré. Va avec le chapeau !" },
  rangerTunic: { label: "Tunique de rôdeur", description: "Cuir souple, capuche et baudrier." },
  heroCape: { label: "Cape de héros", description: "Rouge vif, elle flotte quand tu cours." },
  wolfCape: { label: "Cape en peau de loup", description: "Taillée dans les peaux des loups vaincus." },
  leatherSandals: { label: "Sandales de cuir", description: "Légères et souples : on court un peu plus vite." },
  rangerBoots: { label: "Bottes de rôdeur", description: "Semelles silencieuses et revers en croc de loup, pour filer à travers bois." },
  goblinSlippers: { label: "Babouches de gobelin", description: "Bouts recourbés et grelots : le butin vient tout seul à toi." },
  wargBoots: { label: "Bottes de warg", description: "Fourrure sombre et œil ambré : tes attaques s'enchaînent plus vite." },
  mossBoots: { label: "Bottes moussues de troll", description: "La mousse y pousse encore et nourrit ta réserve de magie." },
  warlordGreaves: { label: "Grèves du seigneur de guerre", description: "Plates noires et insigne doré : frappe vite, avance sans faiblir." },
  runeBoots: { label: "Bottes runiques", description: "Des runes qui brillent à chaque pas : vitesse et magie." },
};

/** Item ids in display order. */
export const ITEM_IDS = Object.keys(GAME_CONFIG.items) as ItemId[];

/** What it takes to get an item: its recipe, or its price in its currency (gems by default). */
function costOf(config: ItemConfigs[ItemId]): Cost {
  if ("recipe" in config) return config.recipe;
  return { ["currency" in config ? config.currency : "gems"]: config.price };
}

/** What the config leaves out: a weapon's attack (from its type) and power (from its rarity), an outfit item's perks. */
function defaultsOf(config: ItemConfigs[ItemId]): object {
  if (config.kind === "weapon") {
    return { power: GAME_CONFIG.rarities[config.rarity].weaponPower, attack: GAME_CONFIG.weaponTypes[config.type].attack };
  }
  if (config.kind === "cosmetic") return { perks: {} };
  return {};
}

/** Static item catalog: texts plus the tunables from `GAME_CONFIG.items`. */
export const ITEMS = Object.fromEntries(
  ITEM_IDS.map((id) => {
    const config = GAME_CONFIG.items[id];
    return [id, { id, ...TEXTS[id], ...defaultsOf(config), ...config, cost: costOf(config) }];
  }),
) as unknown as { [K in PlaceableId]: PlaceableItem } & { [K in WeaponId]: WeaponItem } & { [K in CosmeticId]: CosmeticItem } & {
  [K in ConsumableId]: ConsumableItem;
};

export function isPlaceable(id: ItemId): id is PlaceableId {
  return ITEMS[id].kind === "placeable";
}

export function isWeapon(id: ItemId): id is WeaponId {
  return ITEMS[id].kind === "weapon";
}

export function isCosmetic(id: ItemId): id is CosmeticId {
  return ITEMS[id].kind === "cosmetic";
}

export function isConsumable(id: ItemId): id is ConsumableId {
  return ITEMS[id].kind === "consumable";
}

/** Whether `id` is a weapon used with `attack`. */
export function hasAttack(id: ItemId, attack: WeaponAttack): id is WeaponId {
  const item = ITEMS[id];
  return item.kind === "weapon" && item.attack === attack;
}

/** The type of `id` if it is a weapon used with `attack`, else null. */
export function typeWithAttack<A extends WeaponAttack>(id: ItemId | null, attack: A): TypeOfAttack<A> | null {
  return id && hasAttack(id, attack) ? (ITEMS[id].type as TypeOfAttack<A>) : null;
}

/** Weapons and outfits are owned at most once; placeables and consumables pile up in the bag. */
export function isUnique(id: ItemId): boolean {
  const { kind } = ITEMS[id];
  return kind === "weapon" || kind === "cosmetic";
}

export function categoryOf(id: ItemId): ItemCategory {
  const item = ITEMS[id];
  return item.kind === "cosmetic" ? item.slot : item.kind;
}

export const CATEGORY_LABELS: Readonly<Record<ItemCategory, string>> = {
  placeable: "Objets",
  consumable: "Consommables",
  weapon: "Armes",
  head: "Coiffes",
  torso: "Armures",
  back: "Capes",
  feet: "Bottes",
};

/** The provisions merchant sells the basic necessities and the consumables; the weapon merchant, weapons and outfits. */
export function vendorOf(id: ItemId): Vendor {
  return isUnique(id) ? "weapons" : "provisions";
}

export const VENDORS = Object.keys(GAME_CONFIG.merchants) as Vendor[];

/** Item ids sold by each vendor, in display order. */
export const VENDOR_ITEMS = Object.fromEntries(
  VENDORS.map((vendor) => [vendor, ITEM_IDS.filter((id) => vendorOf(id) === vendor)]),
) as unknown as Readonly<Record<Vendor, readonly ItemId[]>>;
