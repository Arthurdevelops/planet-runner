import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { WolfAction } from "@/game/events/GameEvents";
import { projectOnTangent, pushOutOfCircle, pushOutOfCircles, turnTowards, walkOnSphere, type Circle } from "@/math/sphere";
import { WolfRig, type WolfParts } from "./WolfRig";

/** What a wolf hunts. */
export interface Prey {
  readonly position: THREE.Vector3;
  readonly colliderRadius: number;
  /** Sleeping prey is left alone. */
  readonly asleep: boolean;
  /** Bite reaction (knock-back, flinch). Damage itself goes through events. */
  takeHit(from: THREE.Vector3): void;
}

/** Ground the wolves roam on. */
export interface WolfTerrain {
  readonly radius: number;
  readonly obstacles: readonly Circle[];
}

/**
 * wander → (prey close) → chase → (in range) → windup → lunge → recover → chase or wander.
 * The windup is the player's cue: running away before the leap dodges the bite.
 * A sword hit interrupts any state: hurt (stagger) → chase, or dying at 0 health.
 */
type WolfState = "wander" | "chase" | "windup" | "lunge" | "recover" | "hurt" | "dying";

/** What happened during an update: an audible action, or a bite that landed. */
export type WolfCue = WolfAction | "bite";

/** A wolf roaming the planet; hunts the prey when it comes too close. */
export class Wolf {
  readonly object = new THREE.Group();
  /** Position on the sphere surface (world space). */
  readonly position = new THREE.Vector3();
  /** Unit heading, always tangent to the sphere. */
  readonly forward = new THREE.Vector3();

  private state: WolfState = "wander";
  /** Time left in the current state (or wander leg). */
  private timer = 0;
  private speed = 0;
  /** Wander leg: constant turn rate, or a pause to sniff around. */
  private turnRate = 0;
  private pausing = false;
  /** Seconds left before the wolf may hunt again (after the prey slept). */
  private calm = 0;
  private hasBitten = false;
  private health: number;
  /** Tangent push received when struck, fading over time. */
  private readonly impulse = new THREE.Vector3();
  private readonly rig: WolfRig;
  private readonly preyCircle = { position: new THREE.Vector3(), radius: 0 };

  private readonly up = new THREE.Vector3();
  private readonly toPrey = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();

  constructor(
    /** Tells the wolves apart (each one has its own voice). */
    readonly id: number,
    direction: THREE.Vector3,
    parts: WolfParts,
    private readonly terrain: WolfTerrain,
    private readonly config = GAME_CONFIG.wolves,
  ) {
    this.health = config.health;
    this.rig = new WolfRig(parts);
    this.object.add(this.rig.root);
    this.position.copy(direction).setLength(terrain.radius);
    this.up.copy(this.position).normalize();
    projectOnTangent(this.forward.randomDirection(), this.up).normalize();
    this.sync();
  }

  /** False once the killing blow landed (the death animation may still be playing). */
  get alive(): boolean {
    return this.state !== "dying";
  }

  /** The death animation is over: the wolf can be removed. */
  get vanished(): boolean {
    return this.state === "dying" && this.timer <= 0;
  }

  /** Weapon hit from `from`: knock-back, flash, stagger. Returns true on the killing blow. */
  strike(damage: number, from: THREE.Vector3): boolean {
    if (!this.alive) return false;
    const { config } = this;
    this.health -= damage;
    const up = this.up.copy(this.position).normalize();
    projectOnTangent(this.impulse.copy(this.position).sub(from), up);
    if (this.impulse.lengthSq() < 1e-8) this.impulse.copy(this.forward).negate();
    this.impulse.setLength(config.knockbackSpeed);
    this.speed = 0;
    this.rig.hurt(config.flashDuration);
    const killed = this.health <= 0;
    this.enter(killed ? "dying" : "hurt", killed ? config.dyingDuration : config.hurtDuration);
    return killed;
  }

  /** Advances the AI, movement and animation. Returns what the wolf did this frame, if anything. */
  update(dt: number, prey: Prey): WolfCue | null {
    const { config } = this;
    if (this.state === "dying") return this.updateDying(dt);
    const up = this.up.copy(this.position).normalize();
    const distance = this.position.distanceTo(prey.position);
    this.calm = prey.asleep ? config.calmDuration : Math.max(0, this.calm - dt);
    const hunting = this.calm === 0;
    this.timer -= dt;

    let desiredSpeed = 0;
    let cue: WolfCue | null = null;
    switch (this.state) {
      case "wander":
        if (hunting && distance < config.aggroRadius) {
          this.enter("chase");
          cue = "alert";
          break;
        }
        if (this.timer <= 0 && this.pickWanderLeg()) cue = "howl";
        this.forward.applyAxisAngle(up, this.turnRate * dt);
        desiredSpeed = this.pausing ? 0 : config.wanderSpeed;
        break;
      case "chase":
        if (!hunting || distance > config.loseRadius) {
          this.enter("wander");
          break;
        }
        this.face(prey.position, up, dt);
        if (distance < config.attackRange) {
          this.enter("windup", config.windupDuration);
          cue = "crouch";
        } else desiredSpeed = config.chaseSpeed;
        break;
      case "windup":
        this.face(prey.position, up, dt);
        if (!hunting) this.enter("wander");
        else if (this.timer <= 0) {
          this.enter("lunge", config.lungeDuration);
          this.hasBitten = false;
          cue = "lunge";
        }
        break;
      case "lunge":
        // Heading is locked at take-off: a sidestep dodges it.
        if (!this.hasBitten && hunting && distance < config.hitRange) {
          this.hasBitten = true;
          cue = "bite";
          prey.takeHit(this.position);
        }
        if (this.timer <= 0) this.enter("recover", config.attackCooldown);
        break;
      case "recover":
        this.face(prey.position, up, dt);
        if (this.timer <= 0) this.enter(hunting && distance < config.loseRadius ? "chase" : "wander");
        break;
      case "hurt":
        // Struck: it now hunts its attacker, whatever its range.
        if (this.timer <= 0) this.enter(hunting ? "chase" : "wander");
        break;
    }

    this.speed =
      this.state === "lunge" ? config.lungeSpeed : THREE.MathUtils.damp(this.speed, desiredSpeed, config.acceleration, dt);
    walkOnSphere(this.position, this.forward, this.speed * dt, this.terrain.radius, this.step);
    this.applyImpulse(dt);

    const blocked = pushOutOfCircles(this.position, config.colliderRadius, this.terrain.obstacles);
    if (blocked && this.state === "wander") this.timer = 0; // bumped into something: pick a new direction
    if (!prey.asleep) {
      this.preyCircle.position.copy(prey.position);
      this.preyCircle.radius = prey.colliderRadius;
      pushOutOfCircle(this.position, config.colliderRadius, this.preyCircle);
    }

    this.snapToSurface();

    const state = this.state;
    const alert = state !== "wander";
    this.rig.animate(dt, Math.min(1, this.speed / config.chaseSpeed), this.speed, state === "windup", state === "lunge", alert);
    this.sync();
    return cue;
  }

  /** Slides with the knock-back, toppled over, while the death animation plays. */
  private updateDying(dt: number): null {
    this.timer -= dt;
    this.applyImpulse(dt);
    this.snapToSurface();
    this.rig.animate(dt, 0, 0, false, false, true);
    this.rig.setDeath(1 - Math.max(0, this.timer) / this.config.dyingDuration);
    this.sync();
    return null;
  }

  private applyImpulse(dt: number): void {
    if (this.impulse.lengthSq() < 1e-4) return;
    this.position.addScaledVector(this.impulse, dt);
    this.impulse.multiplyScalar(Math.exp(-this.config.knockbackDamping * dt));
  }

  private snapToSurface(): void {
    this.position.setLength(this.terrain.radius);
    const up = this.up.copy(this.position).normalize();
    projectOnTangent(this.forward, up).normalize();
    projectOnTangent(this.impulse, up);
  }

  private enter(state: WolfState, duration = 0): void {
    this.state = state;
    this.timer = duration;
  }

  /** Returns true when the wolf stops to howl. */
  private pickWanderLeg(): boolean {
    const { randFloat, randFloatSpread } = THREE.MathUtils;
    this.pausing = Math.random() < 0.3;
    this.turnRate = this.pausing ? 0 : randFloatSpread(2 * this.config.wanderTurnRate);
    this.timer = this.pausing ? randFloat(1, 2.5) : randFloat(1.5, 4);
    return this.pausing && Math.random() < this.config.howlChance;
  }

  private face(target: THREE.Vector3, up: THREE.Vector3, dt: number): void {
    projectOnTangent(this.toPrey.copy(target).sub(this.position), up);
    if (this.toPrey.lengthSq() < 1e-8) return;
    turnTowards(this.forward, this.toPrey.normalize(), up, this.config.turnSpeed * dt);
  }

  private sync(): void {
    const up = this.up.copy(this.position).normalize();
    this.right.crossVectors(up, this.forward);
    this.basis.makeBasis(this.right, up, this.forward);
    this.object.quaternion.setFromRotationMatrix(this.basis);
    this.object.position.copy(this.position);
  }
}
