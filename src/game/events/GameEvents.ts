import type * as THREE from "three";
import type { EventBus } from "@/core/EventBus";
import type { ItemId } from "../items/catalog";

/** Why the player sleeps: by choice in a tent, or knocked out at 0 health. */
export type SleepReason = "tent" | "faint";

/** Every currency of the wallet: gems (shop) and wolf pelts. */
export type Currency = "gems" | "pelts";
export type Balances = Readonly<Record<Currency, number>>;

/**
 * Catalog of every gameplay event: name → payload. Add new events here.
 * `*-requested` events are intentions (usually sent by the UI); the game validates them
 * and answers with state events.
 */
export type GameEvents = {
  "gem:collected": { position: THREE.Vector3 };
  "pelt:collected": { position: THREE.Vector3 };
  "wallet:changed": Balances;
  "shop:purchase-requested": { itemId: ItemId };
  "item:purchased": { itemId: ItemId };
  "inventory:take-requested": { itemId: ItemId };
  /** `away`: owned items lying in the world (a thrown spear), back in the inventory once picked up. */
  "inventory:changed": {
    counts: Readonly<Record<ItemId, number>>;
    held: ItemId | null;
    away: Readonly<Record<ItemId, number>>;
  };
  /** Whether the player stands close enough to the weapon merchant to trade; emitted only when it changes. */
  "merchant:changed": { canTrade: boolean };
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
  /** A weapon struck a wolf (sword swing or spear pass); `killed` when it was the final blow. */
  "wolf:hit": { position: THREE.Vector3; killed: boolean };
  /** A slain wolf vanished: it drops `pelts` pelts at `position`. */
  "wolf:killed": { position: THREE.Vector3; pelts: number };
  /** Power of the spear throw being charged, 0 to 1, emitted as it grows; null once thrown or cancelled. */
  "spear:charge-changed": { charge: number | null };
  /** The UI asks the character to stay where it stands, or to walk again. */
  "anchor:toggle-requested": Record<string, never>;
  /** Anchored, the character only turns toward the cursor (to aim) instead of running to it. */
  "anchor:changed": { anchored: boolean };
  /** A side panel (shop, inventory, merchant's stall) opened or the last one closed: the character holds still meanwhile. */
  "panel:changed": { open: boolean };
  /** The UI asks to pause or resume the game. */
  "pause:requested": { paused: boolean };
  /** The game loop stopped or resumed. */
  "pause:changed": { paused: boolean };
  /** The UI asks to mute or unmute the music. */
  "music:toggle-requested": Record<string, never>;
  "music:changed": { muted: boolean };
};

export type GameEventBus = EventBus<GameEvents>;
