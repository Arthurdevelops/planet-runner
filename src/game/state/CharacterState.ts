import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import {
  PERK_IDS,
  pointsAtLevel,
  SPELL_STAT,
  STAT_IDS,
  statMultiplier,
  xpToNext,
  zeroPerks,
  zeroStats,
  type CombatPower,
  type Fortune,
  type PerkId,
  type Perks,
  type StatId,
} from "../character/stats";
import type { GameEventBus } from "../events/GameEvents";
import type { Progress } from "../world/gateway/Gateway";
import { COSMETIC_SLOTS, ITEMS, type Outfit, type WeaponId } from "../items/catalog";
import type { CharacterSave } from "../save/SaveData";

/**
 * The character's progression: level, experience and characteristics. Every enemy slain (`enemy:hit` with
 * `killed`) earns its `xp`; each level reached grants `pointsPerLevel` points (`character:leveled-up`), which the
 * UI spends in a characteristic (`stats:spend-requested`). The outfit worn (`outfit:changed`) adds its items'
 * points, health and perks (`Perks`: running speed, attack speed, mana regeneration, loot magnet). Publishes
 * `character:changed`, and tells the combat systems how hard each weapon hits (`CombatPower`): its element's points,
 * spent and worn, multiply its damage, and so does its own `power`. Luck makes the enemies' resource drops likelier
 * (`Fortune`).
 */
export class CharacterState implements CombatPower, Fortune, Perks, Progress, Disposable {
  private currentLevel = 1;
  private xp = 0;
  /** Points spent in each characteristic, and added by the outfit worn. */
  private readonly base = zeroStats();
  private readonly bonus = zeroStats();
  private bonusHealth = 0;
  /** Sum of the perks worn, each capped (`GAME_CONFIG.perks.max`). */
  private readonly perks = zeroPerks();
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.progression,
    enemies = GAME_CONFIG.enemies,
    private readonly health = GAME_CONFIG.health,
    private readonly perkCaps = GAME_CONFIG.perks.max,
  ) {
    this.unsubscribers = [
      events.on("enemy:hit", ({ kind, killed }) => {
        if (killed) this.gainXp(enemies[kind].xp);
      }),
      events.on("outfit:changed", ({ outfit }) => this.wear(outfit)),
      events.on("stats:spend-requested", ({ stat, points }) => this.spend(stat, points)),
    ];
  }

  /** The character's level (gateways open at a level). */
  get level(): number {
    return this.currentLevel;
  }

  /** Maximum health, with the outfit's bonus. */
  get maxHealth(): number {
    return this.health.max + this.bonusHealth;
  }

  /** Points spent in the characteristics. */
  get spent(): number {
    let spent = 0;
    for (const stat of STAT_IDS) spent += this.base[stat];
    return spent;
  }

  /** Points not spent yet. */
  get unspent(): number {
    return pointsAtLevel(this.currentLevel, this.config) - this.spent;
  }

  /** Points in `stat`, spent and worn. */
  total(stat: StatId): number {
    return this.base[stat] + this.bonus[stat];
  }

  weapon(weapon: WeaponId): number {
    const { stat, power } = ITEMS[weapon];
    return statMultiplier(this.total(stat), this.config.damagePerPoint) * power;
  }

  attackSpeed(): number {
    return this.perk("attackSpeed");
  }

  perk(perk: PerkId): number {
    return 1 + this.perks[perk];
  }

  spells(): number {
    return statMultiplier(this.total(SPELL_STAT), this.config.damagePerPoint);
  }

  dropChance(chance: number): number {
    return Math.min(1, chance * (1 + this.total("luck") * this.config.dropChancePerLuck));
  }

  gainXp(amount: number): void {
    if (amount <= 0 || this.currentLevel >= this.config.maxLevel) return;
    this.xp += amount;
    let needed = xpToNext(this.currentLevel, this.config);
    while (needed > 0 && this.xp >= needed) {
      this.xp -= needed;
      this.currentLevel++;
      this.events.emit("character:leveled-up", { level: this.currentLevel, points: this.config.pointsPerLevel });
      needed = xpToNext(this.currentLevel, this.config);
    }
    // Nothing left to earn at the maximum level.
    if (needed === 0) this.xp = 0;
    this.publish();
  }

  /** Spends up to `points` of the points left in `stat`. */
  spend(stat: StatId, points: number): void {
    const spent = Math.min(Math.floor(points), this.unspent);
    if (spent <= 0) return;
    this.base[stat] += spent;
    this.publish();
  }

  /** Gives back every point spent, to spend again (a potion of oblivion). */
  resetStats(): void {
    if (this.spent === 0) return;
    for (const stat of STAT_IDS) this.base[stat] = 0;
    this.publish();
  }

  snapshot(): CharacterSave {
    return { level: this.currentLevel, xp: this.xp, stats: { ...this.base } };
  }

  /** Puts back a saved character; points spent beyond what the level grants are all given back to spend. */
  restore({ level, xp, stats }: CharacterSave): void {
    this.currentLevel = Math.min(Math.max(1, Math.floor(level)), this.config.maxLevel);
    this.xp = Math.min(Math.max(0, xp), Math.max(0, xpToNext(this.currentLevel, this.config) - 1));
    for (const stat of STAT_IDS) this.base[stat] = stats[stat];
    if (this.unspent < 0) for (const stat of STAT_IDS) this.base[stat] = 0;
    this.publish();
  }

  publish(): void {
    this.events.emit("character:changed", {
      level: this.currentLevel,
      xp: this.xp,
      xpToNext: xpToNext(this.currentLevel, this.config),
      unspent: this.unspent,
      base: { ...this.base },
      bonus: { ...this.bonus },
      maxHealth: this.maxHealth,
      perks: { ...this.perks },
    });
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** Sums the health, points and perks of the outfit items worn. */
  private wear(outfit: Outfit): void {
    const bonus = zeroStats();
    const perks = zeroPerks();
    let health = 0;
    for (const slot of COSMETIC_SLOTS) {
      const id = outfit[slot];
      if (!id) continue;
      const item = ITEMS[id];
      health += item.health;
      for (const stat of STAT_IDS) bonus[stat] += item.stats[stat] ?? 0;
      for (const perk of PERK_IDS) perks[perk] += item.perks[perk] ?? 0;
    }
    for (const perk of PERK_IDS) perks[perk] = Math.min(perks[perk], this.perkCaps[perk]);
    const unchanged =
      health === this.bonusHealth &&
      STAT_IDS.every((stat) => bonus[stat] === this.bonus[stat]) &&
      PERK_IDS.every((perk) => perks[perk] === this.perks[perk]);
    if (unchanged) return;
    Object.assign(this.perks, perks);
    Object.assign(this.bonus, bonus);
    this.bonusHealth = health;
    this.publish();
  }
}
