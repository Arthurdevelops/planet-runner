import { GAME_CONFIG } from "@/config/game.config";
import type { Currency } from "../events/GameEvents";

/** How hard a resource is to get, and so how valuable the outfit items crafted from it are. */
export type Rarity = keyof typeof GAME_CONFIG.rarities;
/** Every resource dropped by slain enemies. */
export type ResourceId = keyof typeof GAME_CONFIG.resources;
/** The model and icon of a resource. */
export type ResourceShape = (typeof GAME_CONFIG.resources)[ResourceId]["shape"];
/** Everything the wallet counts: the currencies and the resources. */
export type WalletEntry = Currency | ResourceId;
/** An amount of some wallet entries: an item's price or recipe, or the loot of a slain enemy. */
export type Cost = Readonly<Partial<Record<WalletEntry, number>>>;

/** From the most common to the rarest. */
export const RARITIES = Object.keys(GAME_CONFIG.rarities) as Rarity[];
export const CURRENCIES: readonly Currency[] = ["gems", "orbs"];
/** Resource ids, from the most common to the rarest. */
export const RESOURCE_IDS = (Object.keys(GAME_CONFIG.resources) as ResourceId[]).sort(
  (a, b) => RARITIES.indexOf(GAME_CONFIG.resources[a].rarity) - RARITIES.indexOf(GAME_CONFIG.resources[b].rarity),
);
export const WALLET_ENTRIES: readonly WalletEntry[] = [...CURRENCIES, ...RESOURCE_IDS];

export const RARITY_LABELS: Readonly<Record<Rarity, string>> = {
  common: "Commun",
  uncommon: "Peu commun",
  rare: "Rare",
  epic: "Épique",
  legendary: "Légendaire",
};

/** CSS color of each rarity. */
export const RARITY_COLORS = Object.fromEntries(
  RARITIES.map((rarity) => [rarity, `#${GAME_CONFIG.rarities[rarity].color.toString(16).padStart(6, "0")}`]),
) as Readonly<Record<Rarity, string>>;

export interface ResourceDefinition {
  readonly id: ResourceId;
  /** Singular and plural names. */
  readonly label: string;
  readonly plural: string;
  /** Who drops it. */
  readonly source: string;
  readonly rarity: Rarity;
  readonly shape: ResourceShape;
  readonly color: number;
}

const TEXTS: Record<ResourceId, Pick<ResourceDefinition, "label" | "plural" | "source">> = {
  wolfPelt: { label: "Peau de loup", plural: "Peaux de loup", source: "Loups" },
  goblinEar: { label: "Oreille de gobelin", plural: "Oreilles de gobelin", source: "Gobelins" },
  wolfFang: { label: "Croc de loup", plural: "Crocs de loup", source: "Loups" },
  goblinHorn: { label: "Corne de gobelin", plural: "Cornes de gobelin", source: "Gobelins" },
  orcHair: { label: "Poil d'orc", plural: "Poils d'orc", source: "Orcs" },
  wargMane: { label: "Crinière de warg", plural: "Crinières de warg", source: "Wargs" },
  orcTusk: { label: "Défense d'orc", plural: "Défenses d'orc", source: "Orcs" },
  wargEye: { label: "Œil de warg", plural: "Yeux de warg", source: "Wargs" },
  tornBanner: { label: "Bannière déchirée", plural: "Bannières déchirées", source: "Seigneurs de guerre" },
  trollMoss: { label: "Mousse de troll", plural: "Mousses de troll", source: "Trolls" },
  runeShard: { label: "Éclat de rune", plural: "Éclats de rune", source: "Golems" },
  warlordSigil: { label: "Insigne du seigneur", plural: "Insignes du seigneur", source: "Seigneurs de guerre" },
  trollHeart: { label: "Cœur de troll", plural: "Cœurs de troll", source: "Trolls" },
  golemHeart: { label: "Cœur de golem", plural: "Cœurs de golem", source: "Golems" },
};

export const RESOURCES = Object.fromEntries(
  RESOURCE_IDS.map((id) => [id, { id, ...TEXTS[id], ...GAME_CONFIG.resources[id] }]),
) as Readonly<Record<ResourceId, ResourceDefinition>>;

export function isResourceId(value: unknown): value is ResourceId {
  return typeof value === "string" && value in GAME_CONFIG.resources;
}

export function isCurrency(entry: WalletEntry): entry is Currency {
  return (CURRENCIES as readonly string[]).includes(entry);
}

export function zeroBalances(): Record<WalletEntry, number> {
  return Object.fromEntries(WALLET_ENTRIES.map((entry) => [entry, 0])) as Record<WalletEntry, number>;
}

/** The entries of a cost, in wallet order (currencies, then resources from the most common). */
export function costEntries(cost: Cost): [WalletEntry, number][] {
  return WALLET_ENTRIES.filter((entry) => (cost[entry] ?? 0) > 0).map((entry) => [entry, cost[entry]!]);
}

/** "3 Cornes de gobelin", "1 gemme". */
export function amountLabel(entry: WalletEntry, amount: number): string {
  if (isCurrency(entry)) return `${amount} ${CURRENCY_NAMES[entry][amount > 1 ? 1 : 0]}`;
  const { label, plural } = RESOURCES[entry];
  return `${amount} ${amount > 1 ? plural : label}`;
}

const CURRENCY_NAMES: Readonly<Record<Currency, readonly [string, string]>> = {
  gems: ["gemme", "gemmes"],
  orbs: ["orbe", "orbes"],
};
