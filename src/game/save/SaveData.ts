import type { QuaternionTuple, Vector3Tuple } from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { parseProfile, type Profile } from "../character/appearance";
import { isStatId, zeroStats, type Stats } from "../character/stats";
import type { Balances, WorldId } from "../events/GameEvents";
import { isSpellId, SPELL_IDS, type SpellId } from "../magic/spells";
import { WALLET_ENTRIES, zeroBalances } from "../items/resources";
import {
  COSMETIC_SLOTS,
  isCosmetic,
  isPlaceable,
  isUnique,
  isWeapon,
  ITEM_IDS,
  ITEMS,
  type CosmeticId,
  type CosmeticSlot,
  type ItemId,
  type PlaceableId,
  type WeaponId,
  type WeaponSlot,
} from "../items/catalog";

/**
 * Bumped whenever the format changes: a save of an unknown version is ignored and a new game starts.
 * Version 1 (a single planet) is still read: it becomes a game on the home planet. Versions 1 and 2
 * (a single item in hand, weapons in the bag) are still read: their weapons fill the loadout. Versions before 4
 * (a single, unnamed character) get the default name and looks.
 */
export const SAVE_VERSION = 4;

const WORLD_IDS = Object.keys(GAME_CONFIG.worlds) as WorldId[];

/**
 * Items owned: placeables in the bag, 1 for each weapon or outfit owned (thrown items lying in the world
 * count as owned). The carried placeable, the primary and secondary weapons, which one is active and drawn,
 * and the outfit worn.
 */
export interface InventorySave {
  counts: Record<ItemId, number>;
  carried: PlaceableId | null;
  weapons: [WeaponId | null, WeaponId | null];
  active: WeaponSlot;
  drawn: boolean;
  outfit: Record<CosmeticSlot, CosmeticId | null>;
}

/** An item set down on the planet (world space). */
export interface PlacedItemSave {
  itemId: PlaceableId;
  position: Vector3Tuple;
  quaternion: QuaternionTuple;
}

/** A planet: its seed (trees and rocks), where the player stands and what they set down. */
export interface WorldSave {
  seed: number;
  player: { position: Vector3Tuple; forward: Vector3Tuple };
  placed: PlacedItemSave[];
}

/** Mana left and the spell in the spell slot. */
export interface MagicSave {
  mana: number;
  spell: SpellId;
}

/** Level, experience toward the next one, and the points spent in each characteristic. */
export interface CharacterSave {
  level: number;
  xp: number;
  stats: Stats;
}

/**
 * A saved game, stored as JSON: the planet the player is on (`world`) and every planet visited so far
 * (`worlds`). Enemies, gems, dropped loot and the merchant are not saved: they respawn.
 */
export interface SaveData {
  version: typeof SAVE_VERSION;
  /** The character's name and looks. */
  profile: Profile;
  /** When it was saved (ms since the epoch), or 0 if unknown. */
  savedAt: number;
  wallet: Balances;
  inventory: InventorySave;
  health: number;
  magic: MagicSave;
  character: CharacterSave;
  world: WorldId;
  worlds: Partial<Record<WorldId, WorldSave>>;
}

/**
 * Checks parsed JSON against the save format; returns null when it is malformed or from an unknown version.
 * Item ids no longer in the catalog are dropped, so a save survives catalog changes; so are planets that
 * no longer exist (a save on one of them resumes on the home planet). Saves from before the monster orbs
 * and the magic start with no orbs, a full mana pool and the first spell; saves from before the levels start
 * at level 1; saves from before the resources start with none, but keep their wolf pelts.
 */
export function parseSave(value: unknown): SaveData | null {
  if (!isRecord(value)) return null;
  const { version, wallet, health } = value;
  if (!isRecord(wallet) || !isCount(wallet.gems)) return null;
  const inventory = parseInventory(value.inventory);
  if (!inventory) return null;
  if (!isFiniteNumber(health)) return null;

  let world: WorldId = WORLD_IDS[0];
  const worlds: Partial<Record<WorldId, WorldSave>> = {};
  if (version === 1) {
    const home = parseWorld(value.world);
    if (!home) return null;
    worlds[world] = home;
  } else if (version === 2 || version === 3 || version === SAVE_VERSION) {
    if (!isRecord(value.worlds)) return null;
    for (const id of WORLD_IDS) {
      const saved = parseWorld(value.worlds[id]);
      if (saved) worlds[id] = saved;
    }
    if (isWorldId(value.world) && worlds[value.world]) world = value.world;
    if (!worlds[world]) return null;
  } else return null;

  return {
    version: SAVE_VERSION,
    profile: parseProfile(value.profile),
    savedAt: isFiniteNumber(value.savedAt) ? value.savedAt : 0,
    wallet: parseWallet(wallet),
    inventory,
    health,
    magic: parseMagic(value.magic),
    character: parseCharacter(value.character),
    world,
    worlds,
  };
}

/** Every balance of the wallet; the wolf pelts were a currency of their own (`pelts`) before the resources. */
function parseWallet(wallet: Record<string, unknown>): Balances {
  const balances = zeroBalances();
  for (const entry of WALLET_ENTRIES) {
    const saved = wallet[entry];
    if (isCount(saved)) balances[entry] = saved;
  }
  if (isCount(wallet.pelts)) balances.wolfPelt += wallet.pelts;
  return balances;
}

/**
 * The inventory, in the current format or in the old one (`held`: a single item in hand; weapons in the bag,
 * except the one held). Unknown or inconsistent entries are dropped rather than rejecting the save.
 */
function parseInventory(value: unknown): InventorySave | null {
  if (!isRecord(value) || !isRecord(value.counts)) return null;
  const { counts: savedCounts } = value;
  const counts = Object.fromEntries(
    ITEM_IDS.map((id) => {
      const count = isCount(savedCounts[id]) ? savedCounts[id] : 0;
      return [id, isUnique(id) ? Math.min(count, 1) : count];
    }),
  ) as Record<ItemId, number>;

  if (!("weapons" in value)) {
    // Old format: the held item was not counted in the bag.
    const held = isItemId(value.held) ? value.held : null;
    if (held && !isPlaceable(held)) counts[held] = 1;
    const owned = ITEM_IDS.filter((id): id is WeaponId => isWeapon(id) && counts[id] > 0);
    const weapons = [owned[0] ?? null, owned[1] ?? null] as [WeaponId | null, WeaponId | null];
    const active = held && isWeapon(held) && weapons[1] === held ? 1 : 0;
    return {
      counts,
      carried: held && isPlaceable(held) ? held : null,
      weapons,
      active,
      drawn: true,
      outfit: Object.fromEntries(COSMETIC_SLOTS.map((slot) => [slot, null])) as InventorySave["outfit"],
    };
  }

  const owned = (id: unknown): id is ItemId => isItemId(id) && counts[id] > 0;
  const savedWeapons = Array.isArray(value.weapons) ? value.weapons : [];
  const weapons = [0, 1].map((slot) => {
    const id: unknown = savedWeapons[slot];
    return owned(id) && isWeapon(id) ? id : null;
  }) as [WeaponId | null, WeaponId | null];
  if (weapons[0] && weapons[0] === weapons[1]) weapons[1] = null;
  const savedOutfit = isRecord(value.outfit) ? value.outfit : {};
  const outfit = Object.fromEntries(
    COSMETIC_SLOTS.map((slot) => {
      const id = savedOutfit[slot];
      return [slot, owned(id) && isCosmetic(id) && ITEMS[id].slot === slot ? id : null];
    }),
  ) as InventorySave["outfit"];
  return {
    counts,
    carried: isItemId(value.carried) && isPlaceable(value.carried) ? value.carried : null,
    weapons,
    active: value.active === 1 ? 1 : 0,
    drawn: value.drawn !== false,
    outfit,
  };
}

function parseMagic(value: unknown): MagicSave {
  const magic = isRecord(value) ? value : {};
  return {
    mana: isFiniteNumber(magic.mana) && magic.mana >= 0 ? magic.mana : GAME_CONFIG.mana.max,
    spell: isSpellId(magic.spell) ? magic.spell : SPELL_IDS[0],
  };
}

function parseCharacter(value: unknown): CharacterSave {
  const character = isRecord(value) ? value : {};
  const saved = isRecord(character.stats) ? character.stats : {};
  const stats = zeroStats();
  for (const [stat, points] of Object.entries(saved)) {
    if (isStatId(stat) && isCount(points)) stats[stat] = points;
  }
  return {
    level: isCount(character.level) && character.level >= 1 ? character.level : 1,
    xp: isFiniteNumber(character.xp) && character.xp >= 0 ? character.xp : 0,
    stats,
  };
}

function parseWorld(value: unknown): WorldSave | null {
  if (!isRecord(value) || !isCount(value.seed) || !isRecord(value.player) || !Array.isArray(value.placed)) return null;
  const { position, forward } = value.player;
  if (!isTuple(position, 3) || !isTuple(forward, 3)) return null;
  return { seed: value.seed, player: { position, forward }, placed: value.placed.filter(isPlacedItem) };
}

function isWorldId(value: unknown): value is WorldId {
  return typeof value === "string" && (WORLD_IDS as readonly string[]).includes(value);
}

function isPlacedItem(value: unknown): value is PlacedItemSave {
  return (
    isRecord(value) &&
    isItemId(value.itemId) &&
    isPlaceable(value.itemId) &&
    isTuple(value.position, 3) &&
    isTuple(value.quaternion, 4)
  );
}

function isItemId(value: unknown): value is ItemId {
  return typeof value === "string" && (ITEM_IDS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function isTuple<N extends 3 | 4>(value: unknown, length: N): value is N extends 3 ? Vector3Tuple : QuaternionTuple {
  return Array.isArray(value) && value.length === length && value.every(isFiniteNumber);
}
