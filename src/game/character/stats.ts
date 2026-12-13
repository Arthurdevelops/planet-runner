import { GAME_CONFIG } from "@/config/game.config";
import type { WeaponId } from "../items/catalog";

/** The four characteristics the player spends their points in: each one powers its own weapons. */
export const STAT_IDS = ["earth", "agility", "luck", "intelligence"] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Stats = Readonly<Record<StatId, number>>;

/** Characteristic that powers each weapon (`GAME_CONFIG.progression.weaponStats`). */
export const WEAPON_STATS: Readonly<Record<WeaponId, StatId>> = GAME_CONFIG.progression.weaponStats;
/** Characteristic that powers the spells (fireball damage, healing). */
export const SPELL_STAT: StatId = GAME_CONFIG.progression.spellStat;

/** How hard the character hits, from their characteristics (CharacterState). */
export interface CombatPower {
  /** Damage multiplier of `weapon` (1: no bonus). */
  weapon(weapon: WeaponId): number;
  /** Multiplier of the spells' effect: fireball damage, healing. */
  spells(): number;
}

/** How lucky the character is when an enemy drops its resources (CharacterState). */
export interface Fortune {
  /** The chance of a resource drop, `chance` without luck, raised by the luck points (at most 1). */
  dropChance(chance: number): number;
}

export function zeroStats(): Record<StatId, number> {
  return { earth: 0, agility: 0, luck: 0, intelligence: 0 };
}

export function isStatId(value: unknown): value is StatId {
  return typeof value === "string" && (STAT_IDS as readonly string[]).includes(value);
}

/** Damage multiplier given by `points` in a characteristic. */
export function statMultiplier(points: number, perPoint = GAME_CONFIG.progression.damagePerPoint): number {
  return 1 + points * perPoint;
}

/** Experience needed to go from `level` to the next one (0 at the maximum level). */
export function xpToNext(level: number, config = GAME_CONFIG.progression): number {
  if (level >= config.maxLevel) return 0;
  return Math.round(config.xpBase * Math.pow(level, config.xpGrowth));
}

/** Points earned by the levels reached up to `level` (none at level 1). */
export function pointsAtLevel(level: number, config = GAME_CONFIG.progression): number {
  return (level - 1) * config.pointsPerLevel;
}
