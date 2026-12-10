import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import type { Blast } from "@/game/combat/moves";
import type { Shaker } from "@/game/combat/SwordCombat";
import type { GameEventBus } from "@/game/events/GameEvents";
import { projectOnTangent, walkOnSphere, type Circle } from "@/math/sphere";

/** What a fireball bursts on and burns (the horde). */
export interface BlastTarget {
  /** Whether a target stands within `radius` of `position` (on the surface). */
  touches(position: THREE.Vector3, radius: number): boolean;
  /** Returns how many targets the burst reached. */
  blast(blast: Blast): number;
}

/** Ground the fireballs fly over: obstacles (trees, placed items) make them burst. */
export interface FireballTerrain {
  readonly radius: number;
  readonly obstacles: readonly Circle[];
}

/** Visual feedback of the fireballs (MagicEffects). */
export interface FireballFeedback {
  trail(position: THREE.Vector3): void;
  burst(position: THREE.Vector3, ground: THREE.Vector3, radius: number): void;
}

interface Fireball {
  readonly object: THREE.Group;
  readonly flame: THREE.Mesh;
  /** Point of the surface under the fireball, and its tangent heading. */
  readonly ground: THREE.Vector3;
  readonly heading: THREE.Vector3;
  /** Distance flown so far. */
  travelled: number;
  /** Damage multiplier, set at launch. */
  power: number;
  flying: boolean;
  /** Order of launch, to reuse the oldest fireball when all of them are out. */
  launch: number;
}

/** Radius of a fireball against obstacles. */
const BALL_RADIUS = 0.2;

/**
 * Fireballs: a pool of `maxFireballs` glowing balls, created once. A fireball flies straight ahead along the
 * surface, at a constant height, shedding embers. It bursts on the first enemy it touches, on an obstacle, or at
 * the end of its range: every enemy caught in the burst is burnt (`BlastTarget.blast`), the camera shakes and
 * `fireball:exploded` is emitted (sound).
 */
export class Fireballs implements Updatable {
  readonly group = new THREE.Group();
  private readonly fireballs: Fireball[] = [];
  private launches = 0;
  private readonly blastPass = { position: new THREE.Vector3(), radius: 0, damage: 0 };
  /** Reused payload: its position is the burst point. */
  private readonly explodedEvent = { position: new THREE.Vector3() };
  private readonly step = new THREE.Quaternion();
  private readonly up = new THREE.Vector3();

  constructor(
    private readonly targets: BlastTarget,
    private readonly terrain: FireballTerrain,
    private readonly feedback: FireballFeedback,
    private readonly shaker: Shaker,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.spells.fireball,
  ) {
    const coreGeometry = new THREE.SphereGeometry(0.16, 16, 12);
    const flameGeometry = new THREE.SphereGeometry(0.3, 16, 12);
    const coreMaterial = new THREE.MeshBasicMaterial({ color: config.coreColor });
    const flameMaterial = new THREE.MeshBasicMaterial({
      color: config.flameColor,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < config.maxFireballs; i++) {
      const flame = new THREE.Mesh(flameGeometry, flameMaterial);
      const object = new THREE.Group().add(new THREE.Mesh(coreGeometry, coreMaterial), flame);
      object.visible = false;
      this.group.add(object);
      this.fireballs.push({
        object,
        flame,
        ground: new THREE.Vector3(),
        heading: new THREE.Vector3(),
        travelled: 0,
        power: 1,
        flying: false,
        launch: 0,
      });
    }
  }

  /**
   * Launches a fireball from `origin` (on the surface), `ahead` units along the tangent heading `forward`;
   * `power` multiplies its damage.
   */
  launch(origin: THREE.Vector3, forward: THREE.Vector3, ahead: number, power: number): void {
    const fireball =
      this.fireballs.find((candidate) => !candidate.flying) ??
      this.fireballs.reduce((oldest, candidate) => (candidate.launch < oldest.launch ? candidate : oldest));
    const up = this.up.copy(origin).normalize();
    fireball.ground.copy(origin);
    projectOnTangent(fireball.heading.copy(forward), up).normalize();
    walkOnSphere(fireball.ground, fireball.heading, ahead, this.terrain.radius, this.step);
    fireball.travelled = 0;
    fireball.power = power;
    fireball.flying = true;
    fireball.launch = ++this.launches;
    fireball.object.visible = true;
    this.place(fireball, 0);
  }

  update({ dt, elapsed }: FrameContext): void {
    const { config } = this;
    for (const fireball of this.fireballs) {
      if (!fireball.flying) continue;
      const distance = config.speed * dt;
      walkOnSphere(fireball.ground, fireball.heading, distance, this.terrain.radius, this.step);
      fireball.travelled += distance;
      this.place(fireball, elapsed);
      if (
        fireball.travelled >= config.range ||
        this.hitsObstacle(fireball.ground) ||
        this.targets.touches(fireball.ground, config.hitRadius)
      ) {
        this.explode(fireball);
        continue;
      }
      this.feedback.trail(fireball.object.position);
    }
  }

  private hitsObstacle(ground: THREE.Vector3): boolean {
    for (const obstacle of this.terrain.obstacles) {
      if (ground.distanceTo(obstacle.position) < obstacle.radius + BALL_RADIUS) return true;
    }
    return false;
  }

  private explode(fireball: Fireball): void {
    const { config } = this;
    fireball.flying = false;
    fireball.object.visible = false;
    const { blastPass } = this;
    blastPass.position.copy(fireball.ground);
    blastPass.radius = config.blastRadius;
    blastPass.damage = config.damage * fireball.power;
    this.targets.blast(blastPass);
    this.feedback.burst(fireball.object.position, fireball.ground, config.blastRadius);
    this.shaker.addTrauma(config.shake);
    this.explodedEvent.position.copy(fireball.ground);
    this.events.emit("fireball:exploded", this.explodedEvent);
  }

  /** Lifts the fireball `height` above its ground point; the flame flickers. */
  private place(fireball: Fireball, elapsed: number): void {
    const up = this.up.copy(fireball.ground).normalize();
    fireball.object.position.copy(fireball.ground).addScaledVector(up, this.config.height);
    fireball.flame.scale.setScalar(1 + Math.sin(elapsed * 30 + fireball.launch) * 0.12);
  }
}
