import * as THREE from "three";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { projectOnTangent, randomDirectionAwayFrom } from "@/math/sphere";
import type { Blast, HitEffects, Pierce, Strike } from "@/game/combat/moves";
import type { Fortune } from "@/game/character/stats";
import type { EnemyKind, EnemyStatus, GameEventBus } from "@/game/events/GameEvents";
import type { Cost, WalletEntry } from "@/game/items/resources";
import { Enemy, type EnemyTerrain, type Prey } from "./Enemy";
import { createSpecies, type Species } from "./species";
import { createStatusMarkerFactory } from "./statusMarkers";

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

  /** @param roster how many enemies of each kind roam the planet */
  constructor(
    private readonly terrain: EnemyTerrain,
    private readonly prey: Prey,
    private readonly events: GameEventBus,
    roster: Readonly<Partial<Record<EnemyKind, number>>>,
    private readonly fortune: Fortune,
  ) {
    for (const [kind, count] of Object.entries(roster) as [EnemyKind, number][]) {
      const species = createSpecies(kind);
      this.species.push(species);
      for (let i = 0; i < count; i++) this.spawn(species);
    }
  }

  update({ dt }: FrameContext): void {
    this.separate();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const cue = enemy.update(dt, this.prey);
      if (cue === "strike") {
        this.events.emit("player:hit", { damage: enemy.config.damage, from: enemy.position.clone(), by: enemy.kind });
      } else if (cue) {
        this.events.emit("enemy:acted", { kind: enemy.kind, id: enemy.id, action: cue, position: enemy.position.clone() });
      }
      if (enemy.vanished) this.remove(i);
    }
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
      const killed = enemy.strike(damage, origin, effects);
      this.events.emit("enemy:hit", {
        kind: enemy.kind,
        position: enemy.position.clone(),
        killed,
        cause: "strike",
        status: statusOf(effects, killed),
      });
      hits++;
    }
    return hits;
  }

  /** Applies a thrown weapon's pass to every living enemy it reaches for the first time; returns how many were hit. */
  pierce({ position, from, radius, damage, struck }: Pierce): number {
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive || struck.has(enemy)) continue;
      if (enemy.position.distanceTo(position) > radius + enemy.config.colliderRadius) continue;
      struck.add(enemy);
      const killed = enemy.strike(damage, from);
      this.events.emit("enemy:hit", { kind: enemy.kind, position: enemy.position.clone(), killed, cause: "pierce", status: null });
      hits++;
    }
    return hits;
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
      const killed = enemy.strike(damage, position, effects);
      this.events.emit("enemy:hit", {
        kind: enemy.kind,
        position: enemy.position.clone(),
        killed,
        cause: "blast",
        status: statusOf(effects, killed),
      });
      hits++;
    }
    return hits;
  }

  private spawn(species: Species): void {
    const avoid = this.avoid.copy(this.prey.position).normalize();
    const direction = randomDirectionAwayFrom(avoid, species.config.spawnClearance, this.direction);
    const enemy = new Enemy(
      species.kind,
      this.nextId++,
      direction,
      species.createRig(),
      this.terrain,
      species.config,
      this.markers.create(),
    );
    this.enemies.push(enemy);
    this.group.add(enemy.object);
  }

  /** Removes a vanished enemy (its geometries and materials are shared, nothing to dispose). */
  private remove(index: number): void {
    const [enemy] = this.enemies.splice(index, 1);
    this.group.remove(enemy.object);
    const species = this.species.find((candidate) => candidate.kind === enemy.kind)!;
    this.events.emit("enemy:killed", { kind: enemy.kind, position: enemy.position.clone(), loot: rollLoot(species, this.fortune) });
    this.respawns.push({ species, time: enemy.config.respawnDelay });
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
function statusOf(effects: HitEffects | undefined, killed: boolean): EnemyStatus | null {
  if (killed || !effects) return null;
  if (effects.stun) return "stunned";
  return effects.chill ? "chilled" : null;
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
