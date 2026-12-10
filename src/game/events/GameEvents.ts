import type * as THREE from "three";
import type { EventBus } from "@/core/EventBus";
import type { SwingMove } from "../combat/moves";
import type { ItemId } from "../items/catalog";

/** Why the player sleeps: by choice in a tent, or knocked out at 0 health. */
export type SleepReason = "tent" | "faint";

/** Side panels of the UI, one open at a time. */
export type PanelId = "shop" | "merchant" | "inventory";

/**
 * What a wolf just did that can be heard: spotted the player (`alert`), crouched before leaping (`crouch`),
 * leapt (`lunge`), or howled while roaming (`howl`).
 */
export type WolfAction = "alert" | "crouch" | "lunge" | "howl";

/** What hurt a wolf: a sword sweep or a thrown weapon passing through. */
export type WolfHitCause = "strike" | "pierce";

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
  "wolf:hit": { position: THREE.Vector3; killed: boolean; cause: WolfHitCause };
  /** A slain wolf vanished: it drops `pelts` pelts at `position`. */
  "wolf:killed": { position: THREE.Vector3; pelts: number };
  /** A wolf did something audible; `id` tells the wolves apart (each one has its own voice). */
  "wolf:acted": { id: number; action: WolfAction; position: THREE.Vector3 };
  /** A sword move started; `slammed` reports the ground impact of the overhead finisher. */
  "sword:swung": { move: SwingMove };
  "sword:slammed": { position: THREE.Vector3 };
  /** Power of the spear throw being charged, 0 to 1, emitted as it grows; null once thrown or cancelled. */
  "spear:charge-changed": { charge: number | null };
  /** The spear left the hand with `power` (0 to 1). */
  "spear:thrown": { power: number };
  /** The spear stuck into the ground; `blocked` when an obstacle stopped it first. */
  "spear:landed": { position: THREE.Vector3; blocked: boolean };
  /** The planted spear was picked back up. */
  "spear:retrieved": { position: THREE.Vector3 };
  /** The UI asks the character to stay where it stands (key held down) or to walk again (released). */
  "anchor:requested": { anchored: boolean };
  /** Anchored, the character only turns toward the cursor (to aim) instead of running to it. */
  "anchor:changed": { anchored: boolean };
  /** The open side panel changed (null: none): the character holds still while one is open. */
  "panel:changed": { panel: PanelId | null };
  /** The UI asks to pause or resume the game. */
  "pause:requested": { paused: boolean };
  /** The game loop stopped or resumed. */
  "pause:changed": { paused: boolean };
  /** The UI asks to mute or unmute the music. */
  "music:toggle-requested": Record<string, never>;
  "music:changed": { muted: boolean };
  /** The UI asks to save the game (a single slot, overwritten). */
  "save:requested": Record<string, never>;
  /** `saved` is false when the browser refused to store it (storage full or disabled). */
  "save:finished": { saved: boolean };
};

export type GameEventBus = EventBus<GameEvents>;
