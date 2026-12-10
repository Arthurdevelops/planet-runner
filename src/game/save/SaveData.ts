import type { QuaternionTuple, Vector3Tuple } from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Balances, WorldId } from "../events/GameEvents";
import { isPlaceable, ITEM_IDS, type ItemId, type PlaceableId } from "../items/catalog";

/**
 * Bumped whenever the format changes: a save of an unknown version is ignored and a new game starts.
 * Version 1 (a single planet) is still read: it becomes a game on the home planet.
 */
export const SAVE_VERSION = 2;

const WORLD_IDS = Object.keys(GAME_CONFIG.worlds) as WorldId[];

/** Items owned: thrown items lying in the world are saved back in the bag. */
export interface InventorySave {
  counts: Record<ItemId, number>;
  held: ItemId | null;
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

/**
 * A saved game, stored as JSON: the planet the player is on (`world`) and every planet visited so far
 * (`worlds`). Enemies, gems, dropped loot and the merchant are not saved: they respawn.
 */
export interface SaveData {
  version: typeof SAVE_VERSION;
  wallet: Balances;
  inventory: InventorySave;
  health: number;
  world: WorldId;
  worlds: Partial<Record<WorldId, WorldSave>>;
}

/**
 * Checks parsed JSON against the save format; returns null when it is malformed or from an unknown version.
 * Item ids no longer in the catalog are dropped, so a save survives catalog changes; so are planets that
 * no longer exist (a save on one of them resumes on the home planet).
 */
export function parseSave(value: unknown): SaveData | null {
  if (!isRecord(value)) return null;
  const { version, wallet, inventory, health } = value;
  if (!isRecord(wallet) || !isCount(wallet.gems) || !isCount(wallet.pelts)) return null;
  if (!isRecord(inventory) || !isRecord(inventory.counts)) return null;
  if (!isFiniteNumber(health)) return null;

  let world: WorldId = WORLD_IDS[0];
  const worlds: Partial<Record<WorldId, WorldSave>> = {};
  if (version === 1) {
    const home = parseWorld(value.world);
    if (!home) return null;
    worlds[world] = home;
  } else if (version === SAVE_VERSION) {
    if (!isRecord(value.worlds)) return null;
    for (const id of WORLD_IDS) {
      const saved = parseWorld(value.worlds[id]);
      if (saved) worlds[id] = saved;
    }
    if (isWorldId(value.world) && worlds[value.world]) world = value.world;
    if (!worlds[world]) return null;
  } else return null;

  const { counts } = inventory;
  return {
    version: SAVE_VERSION,
    wallet: { gems: wallet.gems, pelts: wallet.pelts },
    inventory: {
      counts: Object.fromEntries(ITEM_IDS.map((id) => [id, isCount(counts[id]) ? counts[id] : 0])) as Record<
        ItemId,
        number
      >,
      held: isItemId(inventory.held) ? inventory.held : null,
    },
    health,
    world,
    worlds,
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
