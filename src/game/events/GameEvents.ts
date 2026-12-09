import type * as THREE from "three";
import type { EventBus } from "@/core/EventBus";
import type { ItemId } from "../items/catalog";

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
};

export type GameEventBus = EventBus<GameEvents>;
