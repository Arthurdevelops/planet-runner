import type { QuaternionTuple, Vector3Tuple } from "three";
import type { Balances } from "../events/GameEvents";
import { isPlaceable, ITEM_IDS, type ItemId, type PlaceableId } from "../items/catalog";

/** Bumped whenever the format changes: a save of another version is ignored and a new game starts. */
export const SAVE_VERSION = 1;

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

/** The planet level: its seed (trees and rocks), where the player stands and what they set down. */
export interface WorldSave {
  seed: number;
  player: { position: Vector3Tuple; forward: Vector3Tuple };
  placed: PlacedItemSave[];
}

/** A saved game, stored as JSON. Wolves, gems, dropped pelts and the merchant are not saved: they respawn. */
export interface SaveData {
  version: typeof SAVE_VERSION;
  wallet: Balances;
  inventory: InventorySave;
  health: number;
  world: WorldSave;
}

/**
 * Checks parsed JSON against the save format; returns null when it is malformed or from another version.
 * Item ids no longer in the catalog are dropped, so a save survives catalog changes.
 */
export function parseSave(value: unknown): SaveData | null {
  if (!isRecord(value) || value.version !== SAVE_VERSION) return null;
  const { wallet, inventory, health, world } = value;
  if (!isRecord(wallet) || !isCount(wallet.gems) || !isCount(wallet.pelts)) return null;
  if (!isRecord(inventory) || !isRecord(inventory.counts)) return null;
  if (!isFiniteNumber(health)) return null;
  if (!isRecord(world) || !isCount(world.seed) || !isRecord(world.player) || !Array.isArray(world.placed)) return null;
  const { position, forward } = world.player;
  if (!isTuple(position, 3) || !isTuple(forward, 3)) return null;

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
    world: {
      seed: world.seed,
      player: { position, forward },
      placed: world.placed.filter(isPlacedItem),
    },
  };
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
