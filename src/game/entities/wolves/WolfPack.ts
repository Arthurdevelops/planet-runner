import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { projectOnTangent, randomDirectionAwayFrom } from "@/math/sphere";
import type { Pierce, Strike } from "@/game/combat/moves";
import type { GameEventBus } from "@/game/events/GameEvents";
import { Wolf, type Prey, type WolfTerrain } from "./Wolf";
import { createWolfParts, type WolfParts } from "./WolfRig";

/**
 * Spawns the wolves away from the prey, keeps them from overlapping and emits `player:hit` on bites
 * and `wolf:acted` when a wolf spots the prey, crouches, leaps or howls (heard by the SoundDirector).
 * Takes sword strikes and spear passes (`wolf:hit`), removes slain wolves once their death animation ends
 * (`wolf:killed`, with the pelts they drop) and replaces them after `respawnDelay`.
 */
export class WolfPack implements Updatable, Disposable {
  readonly group = new THREE.Group();
  private readonly wolves: Wolf[] = [];
  private readonly parts: WolfParts;
  /** Countdowns of the wolves waiting to respawn. */
  private readonly respawns: number[] = [];
  private nextId = 0;
  private readonly offset = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly avoid = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();

  constructor(
    private readonly terrain: WolfTerrain,
    private readonly prey: Prey,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.wolves,
  ) {
    this.parts = createWolfParts(config);
    for (let i = 0; i < config.count; i++) this.spawn();
  }

  update({ dt }: FrameContext): void {
    this.separate();
    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const wolf = this.wolves[i];
      const cue = wolf.update(dt, this.prey);
      if (cue === "bite") {
        this.events.emit("player:hit", { damage: this.config.damage, from: wolf.position.clone() });
      } else if (cue) {
        this.events.emit("wolf:acted", { id: wolf.id, action: cue, position: wolf.position.clone() });
      }
      if (wolf.vanished) this.remove(i);
    }
    for (let i = this.respawns.length - 1; i >= 0; i--) {
      this.respawns[i] -= dt;
      if (this.respawns[i] > 0) continue;
      this.respawns.splice(i, 1);
      this.spawn();
    }
  }

  /** Releases the shared parts: they may be out of the graph if every wolf is waiting to respawn. */
  dispose(): void {
    for (const resource of Object.values(this.parts)) resource.dispose();
  }

  /** Applies a sword strike to every living wolf it reaches; returns how many were hit. */
  strike({ origin, forward, reach, arc, damage }: Strike): number {
    const { colliderRadius } = this.config;
    const up = this.up.copy(origin).normalize();
    let hits = 0;
    for (const wolf of this.wolves) {
      if (!wolf.alive) continue;
      projectOnTangent(this.offset.copy(wolf.position).sub(origin), up);
      const distance = this.offset.length();
      if (distance > reach + colliderRadius) continue;
      // The wolf's body widens the sweep: a wolf at the edge of the arc is still grazed.
      if (distance > 1e-6 && this.offset.angleTo(forward) > arc + Math.atan2(colliderRadius, distance)) continue;
      const killed = wolf.strike(damage, origin);
      this.events.emit("wolf:hit", { position: wolf.position.clone(), killed, cause: "strike" });
      hits++;
    }
    return hits;
  }

  /** Applies a thrown weapon's pass to every living wolf it reaches for the first time; returns how many were hit. */
  pierce({ position, from, radius, damage, struck }: Pierce): number {
    const reach = radius + this.config.colliderRadius;
    let hits = 0;
    for (const wolf of this.wolves) {
      if (!wolf.alive || struck.has(wolf) || wolf.position.distanceTo(position) > reach) continue;
      struck.add(wolf);
      const killed = wolf.strike(damage, from);
      this.events.emit("wolf:hit", { position: wolf.position.clone(), killed, cause: "pierce" });
      hits++;
    }
    return hits;
  }

  private spawn(): void {
    const avoid = this.avoid.copy(this.prey.position).normalize();
    const direction = randomDirectionAwayFrom(avoid, this.config.spawnClearance, this.direction);
    const wolf = new Wolf(this.nextId++, direction, this.parts, this.terrain, this.config);
    this.wolves.push(wolf);
    this.group.add(wolf.object);
  }

  /** Removes a vanished wolf (its geometries and materials are shared, nothing to dispose). */
  private remove(index: number): void {
    const [wolf] = this.wolves.splice(index, 1);
    this.group.remove(wolf.object);
    const [min, max] = this.config.peltDrop;
    this.events.emit("wolf:killed", { position: wolf.position.clone(), pelts: THREE.MathUtils.randInt(min, max) });
    this.respawns.push(this.config.respawnDelay);
  }

  /** Pushes overlapping wolves apart; each wolf snaps back onto the surface in its own update. */
  private separate(): void {
    const minDistance = this.config.colliderRadius * 2;
    for (let i = 0; i < this.wolves.length; i++) {
      if (!this.wolves[i].alive) continue;
      for (let j = i + 1; j < this.wolves.length; j++) {
        if (!this.wolves[j].alive) continue;
        const a = this.wolves[i].position;
        const b = this.wolves[j].position;
        const distance = this.offset.copy(a).sub(b).length();
        if (distance >= minDistance || distance < 1e-6) continue;
        this.offset.multiplyScalar((minDistance - distance) / (2 * distance));
        a.add(this.offset);
        b.sub(this.offset);
      }
    }
  }
}
