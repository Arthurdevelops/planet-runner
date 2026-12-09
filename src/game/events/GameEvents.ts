import type * as THREE from "three";
import type { EventBus } from "@/core/EventBus";
import type { ItemId } from "../items/catalog";

/** Why the player sleeps: by choice in a tent, or knocked out at 0 health. */
export type SleepReason = "tent" | "faint";

/**
 * Catalog of every gameplay event: name → payload. Add new events here.
 * `*-requested` events are intentions (usually sent by the UI); the game validates them
 * and answers with state events.
 */
export type GameEvents = {
  "gem:collected": { position: THREE.Vector3 };
  "wallet:changed": { gems: number };
  "shop:purchase-requested": { itemId: ItemId };
  "item:purchased": { itemId: ItemId };
  "inventory:take-requested": { itemId: ItemId };
  "inventory:changed": { counts: Readonly<Record<ItemId, number>>; held: ItemId | null };
  /** Whether the carried item fits at its preview spot; emitted only when it changes. */
  "placement:changed": { canPlace: boolean };
  "placement:blocked": { itemId: ItemId };
  "item:placed": { itemId: ItemId; position: THREE.Vector3 };
  /** A wolf's bite landed; `from` is the attacker's position. */
  "player:hit": { damage: number; from: THREE.Vector3 };
  "health:changed": { health: number; max: number };
  /** Health reached 0. */
  "player:fainted": Record<string, never>;
  /** Whether the player stands close enough to a tent to sleep; emitted only when it changes. */
  "sleep:changed": { canSleep: boolean };
  "sleep:started": { reason: SleepReason; duration: number };
  "sleep:finished": { reason: SleepReason };
};

export type GameEventBus = EventBus<GameEvents>;
