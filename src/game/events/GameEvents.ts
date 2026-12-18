import type * as THREE from "three";
import type { GAME_CONFIG } from "@/config/game.config";
import type { EventBus } from "@/core/EventBus";
import type { PerkId, StatId, Stats } from "../character/stats";
import type { SwingMove } from "../combat/moves";
import type { Appearance } from "../character/appearance";
import type { ConsumableId, CosmeticId, ItemId, Loadout, Outfit, Vendor, WeaponId, WeaponSlot } from "../items/catalog";
import type { Cost, ResourceId, WalletEntry } from "../items/resources";
import type { SpellId } from "../magic/spells";

/** Why the player sleeps: by choice in a tent, or knocked out at 0 health. */
export type SleepReason = "tent" | "faint";

/**
 * Side panels of the UI, one open at a time: a merchant's stall, the inventory, the character, the new looks, what
 * the Stele of the Ancients says.
 */
export type PanelId = Vendor | "inventory" | "character" | "appearance" | "lore";

/** The planets of the universe, linked by gateways. */
export type WorldId = keyof typeof GAME_CONFIG.worlds;

/** Every kind of enemy: wolves on the home planet; orcs, goblins, wargs, warlords, trolls and golems on Morgrath. */
export type EnemyKind = keyof typeof GAME_CONFIG.enemies;

/**
 * What an enemy just did that can be heard: spotted the player (`alert`), got ready to attack (`windup`:
 * a wolf crouches, an orc raises its club), attacked (`attack`: leap, swing, stab), or called out
 * while roaming (`call`: a wolf howls, an orc chants, a goblin giggles).
 */
export type EnemyAction = "alert" | "windup" | "attack" | "call";

/** What hurt an enemy: a sword sweep, a thrown weapon or an arrow passing through, or a fireball's burst. */
export type EnemyHitCause = "strike" | "pierce" | "blast" | "bleed";

/** What a weapon left on a surviving enemy: stunned (rune hammer, earth), chilled (frost blade) or bleeding (agility). */
export type EnemyStatus = "stunned" | "chilled" | "bleeding";

/** The currencies of the wallet: gems (spent at the merchants) and the monster orbs every slain enemy drops. Resources are counted too. */
export type Currency = "gems" | "orbs";

/** Why a spell could not be cast: not enough mana, or nothing to heal. */
export type SpellFailure = "mana" | "full-health";
/** Why a consumable was not used: nothing to heal, a full mana pool, no characteristic point spent. */
export type ConsumableFailure = "full-health" | "full-mana" | "nothing-spent";
/** Balance of every currency and resource. */
export type Balances = Readonly<Record<WalletEntry, number>>;

/**
 * Catalog of every gameplay event: name → payload. Add new events here.
 * `*-requested` events are intentions (usually sent by the UI); the game validates them
 * and answers with state events.
 */
export type GameEvents = {
  "gem:collected": { position: THREE.Vector3 };
  /** A resource dropped by an enemy was picked up. */
  "resource:collected": { resource: ResourceId; position: THREE.Vector3 };
  "orb:collected": { position: THREE.Vector3 };
  "wallet:changed": Balances;
  "shop:purchase-requested": { itemId: ItemId };
  "item:purchased": { itemId: ItemId };
  "inventory:take-requested": { itemId: ItemId };
  /**
   * `counts`: placeables in the bag, and 1 for each weapon or outfit owned. `held`: the item in hand (a carried
   * placeable, or the weapon drawn from the loadout). `weapons`: primary and secondary weapons, `active` the one
   * drawn (or to draw). `away`: owned items lying in the world (a thrown spear), back in the inventory once picked up.
   */
  "inventory:changed": {
    counts: Readonly<Record<ItemId, number>>;
    held: ItemId | null;
    away: Readonly<Record<ItemId, number>>;
    weapons: Loadout;
    active: WeaponSlot;
  };
  /** The UI asks to make `itemId` the primary (0) or secondary (1) weapon; the one already there takes its place. */
  "loadout:assign-requested": { itemId: WeaponId; slot: WeaponSlot };
  /** A weapon came to hand from the back (switch, or the hands freed): the arm reaches over the shoulder. */
  "weapon:drawn": { weapon: WeaponId };
  /** The UI asks to put on a cosmetic item, or to take it off when it is already worn. */
  "outfit:wear-requested": { itemId: CosmeticId };
  "outfit:changed": { outfit: Outfit };
  /** Whether the player stands close enough to the merchant `vendor` to trade; emitted only when it changes. */
  "merchant:changed": { vendor: Vendor; canTrade: boolean };
  /** Whether the player stands close enough to the Stele of the Ancients to read it; emitted only when it changes. */
  "lore:changed": { canRead: boolean };
  /** The UI asks to use up a consumable of the inventory. */
  "item:use-requested": { itemId: ConsumableId };
  /** A consumable was used up (its effect applied). */
  "item:used": { itemId: ConsumableId };
  /** A consumable was not used: it would do nothing. */
  "item:use-failed": { itemId: ConsumableId; reason: ConsumableFailure };
  /** A metamorphosis potion was uncorked: the UI shows the looks to choose; the potion is used up on confirmation. */
  "appearance:edit-started": Record<string, never>;
  /** The UI asks for new looks (a metamorphosis potion is used up). */
  "appearance:change-requested": { appearance: Appearance };
  /** The character now looks like `appearance`. */
  "appearance:changed": { appearance: Appearance };
  /** Whether the carried item fits at its preview spot; emitted only when it changes. */
  "placement:changed": { canPlace: boolean };
  "placement:blocked": { itemId: ItemId };
  "item:placed": { itemId: ItemId; position: THREE.Vector3 };
  /** An enemy's attack landed; `from` is the attacker's position, `by` its kind. */
  "player:hit": { damage: number; from: THREE.Vector3; by: EnemyKind };
  /**
   * The final boss's state, whenever it changes: `engaged` while it fights the player (its health bar shows),
   * `health` 0 to 1, `enraged` below its rage threshold. `engaged` false once it is slain or lets the player go.
   */
  "boss:changed": { name: string; health: number; engaged: boolean; enraged: boolean };
  /** The boss winds up a slam: it falls on everyone within `radius` of `position` in `duration` seconds. */
  "boss:telegraphed": { position: THREE.Vector3; radius: number; duration: number };
  /** The boss's slam fell. */
  "boss:slammed": { position: THREE.Vector3; radius: number };
  /** The boss called reinforcements. */
  "boss:summoned": { position: THREE.Vector3 };
  "health:changed": { health: number; max: number };
  /** Health restored by a spell (HealthState applies it, up to the maximum). */
  "player:healed": { amount: number };
  /** Mana pool; emitted when its whole part changes (regeneration), on every gain and every spend. */
  "mana:changed": { mana: number; max: number };
  /** The spell now in the spell slot. */
  "spell:changed": { spell: SpellId };
  /** The UI asks to put `spell` in the spell slot. */
  "spell:equip-requested": { spell: SpellId };
  /** A spell was cast (its mana spent): the next one is possible in `cooldown` seconds. */
  "spell:cast": { spell: SpellId; cooldown: number };
  /**
   * The magic focus of the weapon in hand changed (the mage staff): spells cost `cost` of their mana and hit
   * `power` times harder (1 and 1 without focus).
   */
  "spell:focus-changed": { cost: number; power: number };
  /** The cast was refused: nothing was spent. */
  "spell:failed": { spell: SpellId; reason: SpellFailure };
  /** A fireball burst at `position` (on an enemy, an obstacle, or at the end of its range). */
  "fireball:exploded": { position: THREE.Vector3 };
  /** Health reached 0. */
  "player:fainted": Record<string, never>;
  /** Whether the player stands close enough to a tent to sleep; emitted only when it changes. */
  "sleep:changed": { canSleep: boolean };
  "sleep:started": { reason: SleepReason; duration: number };
  "sleep:finished": { reason: SleepReason };
  /** A weapon or a spell struck an enemy (sword swing, spear or arrow pass, fireball); `killed` when it was the final blow. */
  "enemy:hit": {
    kind: EnemyKind;
    position: THREE.Vector3;
    killed: boolean;
    cause: EnemyHitCause;
    status: EnemyStatus | null;
    /** A critical hit (a luck weapon's). */
    critical: boolean;
    /** Mana the hit gives back (an intelligence weapon's). */
    mana: number;
  };
  /**
   * The character's progression: `level`, experience `xp` earned toward the next level (which takes `xpToNext`;
   * 0 at the maximum level), characteristic points left to spend (`unspent`), points spent in each characteristic
   * (`base`) and added by the outfit worn (`bonus`), and the maximum health with the outfit's bonus.
   */
  "character:changed": {
    level: number;
    xp: number;
    xpToNext: number;
    unspent: number;
    base: Stats;
    bonus: Stats;
    maxHealth: number;
    /** The perks of the outfit worn: the fraction each one adds (0.12: +12 %). */
    perks: Readonly<Record<PerkId, number>>;
  };
  /** The character reached `level`, earning `points` characteristic points. */
  "character:leveled-up": { level: number; points: number };
  /** The UI asks to spend `points` characteristic points in `stat` (fewer if fewer are left). */
  "stats:spend-requested": { stat: StatId; points: number };
  /** A slain enemy vanished: it drops `loot` (currencies and resources) at `position`. */
  "enemy:killed": { kind: EnemyKind; position: THREE.Vector3; loot: Cost };
  /** An enemy did something audible; `id` tells the enemies apart (each one has its own voice). */
  "enemy:acted": { kind: EnemyKind; id: number; action: EnemyAction; position: THREE.Vector3 };
  /** A melee move started; `sword:slammed` reports the ground impact of the overhead move. */
  "sword:swung": { move: SwingMove };
  /** `runic`: the rune hammer's stunning shockwave. */
  "sword:slammed": { position: THREE.Vector3; runic: boolean };
  /**
   * Power of the throw (spear) or shot (bow) being charged, 0 to 1, emitted as it grows; null once released or
   * cancelled.
   */
  "weapon:charge-changed": { weapon: WeaponId; charge: number | null };
  /** The spear left the hand with `power` (0 to 1). */
  "spear:thrown": { power: number };
  /** The spear stuck into the ground; `blocked` when an obstacle stopped it first. */
  "spear:landed": { position: THREE.Vector3; blocked: boolean };
  /** The planted spear was picked back up. */
  "spear:retrieved": { position: THREE.Vector3 };
  /** The chakram left the hand. */
  "chakram:thrown": Record<string, never>;
  /** The chakram came back to the hand (or to the back) at `position`. */
  "chakram:caught": { position: THREE.Vector3 };
  /** An arrow left the bow with `power` (0 to 1). */
  "bow:shot": { power: number };
  /** An arrow stuck into the ground, or into an obstacle (`blocked`). Arrows that hit an enemy report `enemy:hit`. */
  "arrow:landed": { position: THREE.Vector3; blocked: boolean };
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
  /** The UI asks to mute or unmute the whole sound of the game (music and sound effects). */
  "sound:toggle-requested": Record<string, never>;
  /** Every sound of the game (music and sound effects) is muted or plays again. */
  "sound:changed": { muted: boolean };
  /** The player was drawn into a gateway: in `duration` seconds they leave for `destination`. */
  "travel:started": { destination: WorldId; duration: number };
  /** The player stepped into a sealed gateway: it opens at character level `minLevel`. */
  "gateway:locked": { destination: WorldId; minLevel: number };
  /** Back to the start screen (from the pause menu): the game is saved, then closed. */
  "quit:requested": Record<string, never>;
  /** The player went all the way through a gateway: the game loads `destination`. */
  "travel:requested": { destination: WorldId };
  /** The planet `world` is now loaded; `arrived` when the player just came through a gateway (not a game start). */
  "world:changed": { world: WorldId; arrived: boolean };
  /** The UI asks to save the game (a single slot, overwritten). */
  "save:requested": Record<string, never>;
  /** `saved` is false when the browser refused to store it (storage full or disabled). */
  "save:finished": { saved: boolean };
};

export type GameEventBus = EventBus<GameEvents>;
