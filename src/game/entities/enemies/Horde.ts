import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { projectOnTangent, randomDirectionAwayFrom } from "@/math/sphere";
import type { Blast, HitEffects, Pierce, Strike } from "@/game/combat/moves";
import type { Fortune } from "@/game/character/stats";
import type { EnemyHitCause, EnemyKind, EnemyStatus, GameEventBus } from "@/game/events/GameEvents";
import type { Cost, WalletEntry } from "@/game/items/resources";
import { Enemy, type BossTraits, type EnemyTerrain, type Prey } from "./Enemy";
import { createSpecies, type Species } from "./species";
import { createStatusMarkerFactory } from "./statusMarkers";

type BossConfig = typeof GAME_CONFIG.boss;

/** Where the boss's arena stands: the boss spawns at its center (a unit direction) and keeps to it. */
export interface BossArena {
  readonly center: THREE.Vector3;
}

/** The boss fighting on this planet, and what it did so far. */
interface BossFight {
  readonly enemy: Enemy;
  /** How many of `summons.at` were passed already. */
  summoned: number;
  /** Last `boss:changed` sent, to send only changes. */
  health: number;
  engaged: boolean;
  enraged: boolean;
}

const NO_EFFECTS: HitEffects = {};

/** A slain enemy waiting to be replaced. */
interface Respawn {
  readonly species: Species;
  time: number;
}

/**
 * Every enemy of a planet, whatever its kind (wolves, orcs, goblins, golems...): spawns them away from the prey,
 * keeps them from overlapping, emits `player:hit` when an attack lands and `enemy:acted` when an enemy
 * spots the prey, winds up, attacks or calls out (heard by the SoundDirector).
 * Takes sword strikes, spear and arrow passes and fireball blasts (`enemy:hit`), removes slain enemies once their death animation ends
 * (`enemy:killed`, with the loot they drop: their sure loot, plus the resources the player's luck earns) and
 * replaces them after their kind's `respawnDelay`.
 * The final boss (`GAME_CONFIG.boss.kind`), on a planet with an arena, spawns in the arena and keeps to it: the
 * Horde lands its slams on the player (`boss:telegraphed`, then `boss:slammed`), calls its reinforcements when
 * its health drops (`boss:summoned`; they do not come back once slain) and reports its state (`boss:changed`).
 */
export class Horde implements Updatable, Disposable {
  readonly group = new THREE.Group();
  private readonly enemies: Enemy[] = [];
  private readonly species: Species[] = [];
  private readonly respawns: Respawn[] = [];
  private readonly markers = createStatusMarkerFactory();
  private nextId = 0;
  private readonly offset = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly avoid = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  /** Reinforcements called by the boss: not replaced once slain. */
  private readonly summoned = new Set<Enemy>();
  /** Reused: the effects of the hit being landed, once rolled. */
  private readonly resolved: { stun: number; chill: HitEffects["chill"] } = { stun: 0, chill: undefined };
  private boss: BossFight | null = null;

  /**
   * @param roster how many enemies of each kind roam the planet
   * @param arena where the boss waits, on the planet that has one (otherwise no boss spawns)
   */
  constructor(
    private readonly terrain: EnemyTerrain,
    private readonly prey: Prey,
    private readonly events: GameEventBus,
    roster: Readonly<Partial<Record<EnemyKind, number>>>,
    private readonly fortune: Fortune,
    private readonly arena: BossArena | null = null,
    private readonly bossConfig: BossConfig = GAME_CONFIG.boss,
  ) {
    for (const [kind, count] of Object.entries(roster) as [EnemyKind, number][]) {
      if (kind === bossConfig.kind && !arena) continue;
      const species = this.speciesOf(kind);
      for (let i = 0; i < count; i++) this.spawn(species);
    }
  }

  update({ dt }: FrameContext): void {
    this.separate();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.bleedOut(dt)) {
        this.events.emit("enemy:hit", {
          kind: enemy.kind,
          position: enemy.position.clone(),
          killed: true,
          cause: "bleed",
          status: null,
          critical: false,
          mana: 0,
        });
      }
      const cue = enemy.update(dt, this.prey);
      if (cue === "strike") {
        this.events.emit("player:hit", { damage: enemy.config.damage, from: enemy.position.clone(), by: enemy.kind });
      } else if (cue === "slam") {
        this.slam(enemy);
      } else if (cue) {
        this.events.emit("enemy:acted", { kind: enemy.kind, id: enemy.id, action: cue, position: enemy.position.clone() });
        if (cue === "windup" && enemy.isSlamming) this.telegraph(enemy);
      }
      if (enemy.vanished) this.remove(i);
    }
    this.updateBoss();
    for (let i = this.respawns.length - 1; i >= 0; i--) {
      const respawn = this.respawns[i];
      respawn.time -= dt;
      if (respawn.time > 0) continue;
      this.respawns.splice(i, 1);
      this.spawn(respawn.species);
    }
  }

  /** Releases the shared parts of every kind. */
  dispose(): void {
    for (const species of this.species) species.dispose();
    this.markers.dispose();
  }

  /** Applies a sword strike to every living enemy it reaches; returns how many were hit. */
  strike({ origin, forward, reach, arc, damage, effects }: Strike): number {
    const up = this.up.copy(origin).normalize();
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const { colliderRadius } = enemy.config;
      projectOnTangent(this.offset.copy(enemy.position).sub(origin), up);
      const distance = this.offset.length();
      if (distance > reach + colliderRadius) continue;
      // The enemy's body widens the sweep: an enemy at the edge of the arc is still grazed.
      if (distance > 1e-6 && this.offset.angleTo(forward) > arc + Math.atan2(colliderRadius, distance)) continue;
      this.hit(enemy, damage, origin, effects, "strike");
      hits++;
    }
    return hits;
  }

  /** Applies a thrown weapon's pass to every living enemy it reaches for the first time; returns how many were hit. */
  pierce({ position, from, radius, damage, struck, effects }: Pierce): number {
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive || struck.has(enemy)) continue;
      if (enemy.position.distanceTo(position) > radius + enemy.config.colliderRadius) continue;
      struck.add(enemy);
      this.hit(enemy, damage, from, effects, "pierce");
      hits++;
    }
    return hits;
  }

  /**
   * Copies into `out` the position of the living enemy nearest to `position`, within `range` and not in `exclude`;
   * false when there is none (a bouncing chakram's next target).
   */
  nearest(position: THREE.Vector3, range: number, exclude: ReadonlySet<unknown>, out: THREE.Vector3): boolean {
    let best = range;
    let found = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive || exclude.has(enemy)) continue;
      const distance = enemy.position.distanceTo(position);
      if (distance >= best) continue;
      best = distance;
      out.copy(enemy.position);
      found = true;
    }
    return found;
  }

  /** Whether a living enemy stands within `radius` of `position` (a fireball touching one bursts). */
  touches(position: THREE.Vector3, radius: number): boolean {
    for (const enemy of this.enemies) {
      if (enemy.alive && enemy.position.distanceTo(position) <= radius + enemy.config.colliderRadius) return true;
    }
    return false;
  }

  /** Applies a burst to every living enemy it reaches; returns how many were hit. */
  blast({ position, radius, damage, effects }: Blast): number {
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (enemy.position.distanceTo(position) > radius + enemy.config.colliderRadius) continue;
      this.hit(enemy, damage, position, effects, "blast");
      hits++;
    }
    return hits;
  }

  /**
   * Lands a hit on `enemy` from `from` and reports it (`enemy:hit`): rolls the weapon's element effects (a critical
   * hit, a daze), opens a bleeding wound, and counts the mana it gives back.
   */
  private hit(enemy: Enemy, damage: number, from: THREE.Vector3, effects: HitEffects = NO_EFFECTS, cause: EnemyHitCause): void {
    const critical = !!effects.crit && Math.random() < effects.crit.chance;
    const dealt = critical ? damage * effects.crit!.multiplier : damage;
    const dazed = !!effects.daze && Math.random() < effects.daze.chance;
    const resolved = this.resolved;
    resolved.chill = effects.chill;
    resolved.stun = Math.max(effects.stun ?? 0, dazed ? effects.daze!.duration : 0);
    const killed = enemy.strike(dealt, from, resolved);
    const bleeding = !killed && !!effects.bleed;
    if (bleeding) enemy.bleed(dealt * effects.bleed!.share, effects.bleed!.duration);
    this.events.emit("enemy:hit", {
      kind: enemy.kind,
      position: enemy.position.clone(),
      killed,
      cause,
      status: statusOf(resolved, killed, bleeding),
      critical,
      mana: effects.mana ?? 0,
    });
  }

  /** The species of a kind, created on first use (a boss's reinforcements may be of a kind not on the roster). */
  private speciesOf(kind: EnemyKind): Species {
    let species = this.species.find((candidate) => candidate.kind === kind);
    if (!species) {
      species = createSpecies(kind);
      this.species.push(species);
    }
    return species;
  }

  /**
   * Adds an enemy of `species`: the boss at its arena's center, an enemy at `at` (a unit direction) if given,
   * otherwise anywhere away from the prey.
   */
  private spawn(species: Species, at?: THREE.Vector3): Enemy {
    const isBoss = species.kind === this.bossConfig.kind && !!this.arena;
    let direction: THREE.Vector3;
    if (isBoss) direction = this.direction.copy(this.arena!.center);
    else if (at) direction = this.direction.copy(at);
    else {
      const avoid = this.avoid.copy(this.prey.position).normalize();
      direction = randomDirectionAwayFrom(avoid, species.config.spawnClearance, this.direction);
    }
    const enemy = new Enemy(
      species.kind,
      this.nextId++,
      direction,
      species.createRig(),
      this.terrain,
      species.config,
      this.markers.create(),
      isBoss ? this.bossTraits() : null,
    );
    this.enemies.push(enemy);
    this.group.add(enemy.object);
    if (isBoss) this.boss = { enemy, summoned: 0, health: 1, engaged: false, enraged: false };
    return enemy;
  }

  private bossTraits(): BossTraits {
    const { leash, regen, stunFactor, slam, enrage } = this.bossConfig;
    return { center: this.arena!.center.clone().normalize(), leash, regen, stunFactor, slam, enrage };
  }

  /** Removes a vanished enemy (its geometries and materials are shared, nothing to dispose). */
  private remove(index: number): void {
    const [enemy] = this.enemies.splice(index, 1);
    this.group.remove(enemy.object);
    const species = this.speciesOf(enemy.kind);
    this.events.emit("enemy:killed", { kind: enemy.kind, position: enemy.position.clone(), loot: rollLoot(species, this.fortune) });
    // Reinforcements are not replaced: the boss calls new ones in its next fight.
    if (this.summoned.delete(enemy)) return;
    this.respawns.push({ species, time: enemy.config.respawnDelay });
  }

  /** The boss raises its weapon for a slam: shows where it will fall. */
  private telegraph(enemy: Enemy): void {
    const { slam, enrage } = this.bossConfig;
    const duration = slam.windup * (enemy.enraged ? enrage.windup : 1);
    this.events.emit("boss:telegraphed", { position: enemy.position.clone(), radius: slam.radius, duration });
  }

  /** The slam falls: it hits the prey if it stands within its radius, whichever way the boss faces. */
  private slam(enemy: Enemy): void {
    const { slam } = this.bossConfig;
    const position = enemy.position.clone();
    this.events.emit("boss:slammed", { position, radius: slam.radius });
    const { prey } = this;
    if (prey.asleep || prey.position.distanceTo(position) > slam.radius + prey.colliderRadius) return;
    prey.takeHit(position);
    this.events.emit("player:hit", { damage: slam.damage, from: position, by: enemy.kind });
  }

  /** Calls reinforcements as the boss's health drops, and reports its state when it changes. */
  private updateBoss(): void {
    const { boss } = this;
    if (!boss) return;
    const { enemy } = boss;
    const health = enemy.healthRatio;
    const { summons, name } = this.bossConfig;
    if (enemy.alive && boss.summoned < summons.at.length && health < summons.at[boss.summoned]) {
      boss.summoned++;
      this.summon(enemy);
    }
    const engaged = enemy.engaged;
    const enraged = enemy.enraged;
    if (Math.abs(health - boss.health) > 0.002 || engaged !== boss.engaged || enraged !== boss.enraged) {
      boss.health = health;
      boss.engaged = engaged;
      boss.enraged = enraged;
      this.events.emit("boss:changed", { name, health, engaged, enraged });
    }
    if (!this.enemies.includes(enemy)) this.boss = null; // slain and gone: the next one comes with the respawn
  }

  /** Reinforcements come out of the ground around the boss. */
  private summon(boss: Enemy): void {
    const up = this.up.copy(boss.position).normalize();
    const side = this.offset.set(1, 0, 0);
    if (Math.abs(up.x) > 0.9) side.set(0, 0, 1);
    side.cross(up).normalize();
    const around = (3.5 / this.terrain.radius);
    let index = 0;
    const kinds = Object.entries(this.bossConfig.summons.kinds) as [EnemyKind, number][];
    const total = kinds.reduce((sum, [, count]) => sum + count, 0);
    for (const [kind, count] of kinds) {
      const species = this.speciesOf(kind);
      for (let i = 0; i < count; i++, index++) {
        const at = side.clone().applyAxisAngle(up, (index / total) * Math.PI * 2);
        const direction = up.clone().multiplyScalar(Math.cos(around)).addScaledVector(at, Math.sin(around)).normalize();
        this.summoned.add(this.spawn(species, direction));
      }
    }
    this.events.emit("boss:summoned", { position: boss.position.clone() });
  }

  /** Pushes overlapping enemies apart; each enemy snaps back onto the surface in its own update. */
  private separate(): void {
    const { enemies } = this;
    for (let i = 0; i < enemies.length; i++) {
      if (!enemies[i].alive) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        if (!enemies[j].alive) continue;
        const minDistance = enemies[i].config.colliderRadius + enemies[j].config.colliderRadius;
        const a = enemies[i].position;
        const b = enemies[j].position;
        const distance = this.offset.copy(a).sub(b).length();
        if (distance >= minDistance || distance < 1e-6) continue;
        this.offset.multiplyScalar((minDistance - distance) / (2 * distance));
        a.add(this.offset);
        b.sub(this.offset);
      }
    }
  }
}

/** What a hit left on a surviving enemy. */
function statusOf(effects: HitEffects, killed: boolean, bleeding: boolean): EnemyStatus | null {
  if (killed) return null;
  if (effects.stun) return "stunned";
  if (effects.chill) return "chilled";
  return bleeding ? "bleeding" : null;
}

/** The sure loot of a slain enemy, plus each resource whose drop roll succeeds. */
function rollLoot({ loot, drops }: Species, fortune: Fortune): Cost {
  const rolled: Partial<Record<WalletEntry, number>> = {};
  for (const [entry, [min, max]] of Object.entries(loot) as [WalletEntry, readonly [number, number]][]) {
    const amount = THREE.MathUtils.randInt(min, max);
    if (amount > 0) rolled[entry] = amount;
  }
  for (const [resource, chance] of Object.entries(drops) as [WalletEntry, number][]) {
    if (Math.random() < fortune.dropChance(chance)) rolled[resource] = (rolled[resource] ?? 0) + 1;
  }
  return rolled;
}
