import * as THREE from "three";
import type { GAME_CONFIG } from "@/config/game.config";
import type { HitEffects } from "@/game/combat/moves";
import type { EnemyAction, EnemyKind } from "@/game/events/GameEvents";
import { projectOnTangent, pushOutOfCircle, pushOutOfCircles, turnTowards, walkOnSphere, type Circle } from "@/math/sphere";

/** Tuning of an enemy kind (`GAME_CONFIG.enemies.*`): every kind shares the same AI, with its own numbers. */
export type EnemySettings = Pick<
  (typeof GAME_CONFIG.enemies)[EnemyKind],
  | "spawnClearance"
  | "colliderRadius"
  | "wanderSpeed"
  | "wanderTurnRate"
  | "chaseSpeed"
  | "turnSpeed"
  | "acceleration"
  | "aggroRadius"
  | "loseRadius"
  | "attackRange"
  | "windupDuration"
  | "lungeSpeed"
  | "lungeDuration"
  | "hitRange"
  | "damage"
  | "attackCooldown"
  | "calmDuration"
  | "health"
  | "hurtDuration"
  | "knockbackSpeed"
  | "knockbackDamping"
  | "flashDuration"
  | "dyingDuration"
  | "respawnDelay"
  | "callChance"
>;

/** What an enemy hunts. */
export interface Prey {
  readonly position: THREE.Vector3;
  readonly colliderRadius: number;
  /** Sleeping prey (or prey going through a gateway) is left alone. */
  readonly asleep: boolean;
  /** Hit reaction (knock-back, flinch). Damage itself goes through events. */
  takeHit(from: THREE.Vector3): void;
}

/** Ground the enemies roam on. */
export interface EnemyTerrain {
  readonly radius: number;
  readonly obstacles: readonly Circle[];
}

/** The animated model of an enemy (WolfRig, GreenskinRig, GolemRig). */
export interface EnemyRig {
  readonly root: THREE.Object3D;
  /** Struck: white flash and a recoil. */
  hurt(flashDuration: number): void;
  /** Death animation progress, 0 (alive) to 1 (vanished). */
  setDeath(progress: number): void;
  /**
   * @param run normalized running intensity, 0 (idle) to 1 (full chase)
   * @param windup about to attack (a wolf crouches, an orc raises its club)
   * @param attack attacking (leap, swing, stab)
   * @param alert hunting
   */
  animate(dt: number, run: number, speed: number, windup: boolean, attack: boolean, alert: boolean): void;
}

/**
 * Markers of the statuses an enemy may suffer, built from parts shared by the horde: a ring of ice crystals at its
 * feet while chilled, stars circling over its head while stunned.
 */
export interface StatusMarkers {
  readonly frost: THREE.Object3D;
  readonly daze: THREE.Object3D;
}

/**
 * What sets a boss apart from the other enemies (`GAME_CONFIG.boss`): it keeps to its arena (`center`, a unit
 * direction, and `leash` world units around it), heals while nobody fights it, shrugs stuns off, slams the ground
 * every few attacks and rages once badly hurt.
 */
export interface BossTraits {
  readonly center: THREE.Vector3;
  readonly leash: number;
  /** Share of its health healed per second while not fighting. */
  readonly regen: number;
  /** Share of a stun's duration it suffers. */
  readonly stunFactor: number;
  readonly slam: { readonly every: number; readonly windup: number; readonly radius: number; readonly damage: number };
  readonly enrage: { readonly threshold: number; readonly speed: number; readonly windup: number };
}

const NO_EFFECTS: HitEffects = {};

/**
 * wander → (prey close) → chase → (in range) → windup → lunge → recover → chase or wander.
 * The windup is the player's cue: running away before the lunge dodges the attack.
 * A weapon hit interrupts any state: hurt (stagger) → chase, or dying at 0 health.
 */
type EnemyState = "wander" | "chase" | "windup" | "lunge" | "recover" | "hurt" | "dying";

/**
 * What happened during an update: an audible action, an attack that landed (`strike`), or a boss's slam hitting
 * the ground (`slam`: whoever stands within its radius is hit).
 */
export type EnemyCue = EnemyAction | "strike" | "slam";

/** An enemy roaming the planet; hunts the prey when it comes too close. */
export class Enemy {
  readonly object = new THREE.Group();
  /** Position on the sphere surface (world space). */
  readonly position = new THREE.Vector3();
  /** Unit heading, always tangent to the sphere. */
  readonly forward = new THREE.Vector3();

  private state: EnemyState = "wander";
  /** Time left in the current state (or wander leg). */
  private timer = 0;
  private speed = 0;
  /** Wander leg: constant turn rate, or a pause to look around. */
  private turnRate = 0;
  private pausing = false;
  /** Seconds left before the enemy may hunt again (after the prey slept). */
  private calm = 0;
  private hasStruck = false;
  private health: number;
  /** Attacks since the boss last rested: every `slam.every`-th one is a slam. */
  private attacks = 0;
  /** The attack being wound up (or delivered) is a slam. */
  private slamming = false;
  /** Seconds left slowed down by frost, and the share of its speed it keeps meanwhile. */
  private chillTime = 0;
  private chillSlow = 1;
  /** A bleeding wound: health lost per second, for `bleedTime` more seconds. */
  private bleedTime = 0;
  private bleedRate = 0;
  /** Tangent push received when struck, fading over time. */
  private readonly impulse = new THREE.Vector3();
  private readonly preyCircle = { position: new THREE.Vector3(), radius: 0 };

  private readonly up = new THREE.Vector3();
  private readonly toPrey = new THREE.Vector3();
  private readonly home = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();

  constructor(
    readonly kind: EnemyKind,
    /** Tells the enemies apart (each one has its own voice). */
    readonly id: number,
    direction: THREE.Vector3,
    private readonly rig: EnemyRig,
    private readonly terrain: EnemyTerrain,
    readonly config: EnemySettings,
    private readonly markers: StatusMarkers,
    /** Set for a boss only. */
    readonly boss: BossTraits | null = null,
  ) {
    this.health = config.health;
    this.object.add(rig.root);
    // The stars circle just above the head, whatever the size of the creature.
    rig.root.updateMatrixWorld(true);
    const top = new THREE.Box3().setFromObject(rig.root).max.y;
    markers.daze.position.y = top + 0.15;
    markers.frost.scale.setScalar(config.colliderRadius / 0.5);
    markers.frost.visible = markers.daze.visible = false;
    this.object.add(markers.frost, markers.daze);
    this.position.copy(direction).setLength(terrain.radius);
    this.up.copy(this.position).normalize();
    projectOnTangent(this.forward.randomDirection(), this.up).normalize();
    this.sync();
  }

  /** False once the killing blow landed (the death animation may still be playing). */
  get alive(): boolean {
    return this.state !== "dying";
  }

  /** Health left, 0 to 1. */
  get healthRatio(): number {
    return Math.max(0, this.health) / this.config.health;
  }

  /** Fighting: hunting the prey (or staggered by it), not roaming. */
  get engaged(): boolean {
    return this.alive && this.state !== "wander";
  }

  /** A boss badly hurt: faster, quicker to strike. */
  get enraged(): boolean {
    return !!this.boss && this.alive && this.healthRatio < this.boss.enrage.threshold;
  }

  /** The attack being wound up is a slam (a boss's). */
  get isSlamming(): boolean {
    return this.slamming && (this.state === "windup" || this.state === "lunge");
  }

  /** The death animation is over: the enemy can be removed. */
  get vanished(): boolean {
    return this.state === "dying" && this.timer <= 0;
  }

  /**
   * Weapon hit from `from`: knock-back, flash, stagger. Returns true on the killing blow.
   * An unstoppable kind (`hurtDuration` 0) is not staggered: it keeps attacking, and starts hunting if it was not.
   */
  strike(damage: number, from: THREE.Vector3, { stun: fullStun = 0, chill }: HitEffects = NO_EFFECTS): boolean {
    if (!this.alive) return false;
    const { config } = this;
    const stun = fullStun * (this.boss?.stunFactor ?? 1);
    if (chill) {
      this.chillTime = Math.max(this.chillTime, chill.duration);
      this.chillSlow = chill.slow;
    }
    this.health -= damage;
    const up = this.up.copy(this.position).normalize();
    projectOnTangent(this.impulse.copy(this.position).sub(from), up);
    if (this.impulse.lengthSq() < 1e-8) this.impulse.copy(this.forward).negate();
    this.impulse.setLength(config.knockbackSpeed);
    this.rig.hurt(config.flashDuration);
    const killed = this.health <= 0;
    // A stun takes even an unstoppable enemy out of its attack; a plain hit does not cut a stun short.
    const stagger = Math.max(config.hurtDuration, stun, this.state === "hurt" ? this.timer : 0);
    if (killed) this.die();
    else if (stagger > 0) this.enter("hurt", stagger);
    else if (this.state === "wander") this.enter("chase");
    if (stagger > 0) this.speed = 0;
    if (stun > 0 && !killed) this.markers.daze.visible = true;
    return killed;
  }

  /** Opens a wound losing `amount` of health over `duration` seconds; a stronger wound replaces a weaker one. */
  bleed(amount: number, duration: number): void {
    if (!this.alive || amount <= 0 || duration <= 0) return;
    const rate = amount / duration;
    if (this.bleedTime > 0 && this.bleedRate * this.bleedTime > amount) return;
    this.bleedRate = rate;
    this.bleedTime = duration;
  }

  /** The wound bleeds for `dt` seconds; returns true when it kills the enemy. */
  bleedOut(dt: number): boolean {
    if (this.bleedTime <= 0 || !this.alive) return false;
    const step = Math.min(dt, this.bleedTime);
    this.bleedTime -= step;
    this.health -= this.bleedRate * step;
    if (this.health > 0) return false;
    this.die();
    return true;
  }

  private die(): void {
    this.enter("dying", this.config.dyingDuration);
    this.speed = 0;
    this.markers.daze.visible = false;
    this.chillTime = 0;
    this.bleedTime = 0;
  }

  /** Advances the AI, movement and animation. Returns what the enemy did this frame, if anything. */
  update(dt: number, prey: Prey): EnemyCue | null {
    const { config } = this;
    this.updateMarkers(dt);
    if (this.state === "dying") return this.updateDying(dt);
    const up = this.up.copy(this.position).normalize();
    const distance = this.position.distanceTo(prey.position);
    this.calm = prey.asleep ? config.calmDuration : Math.max(0, this.calm - dt);
    const hunting = this.calm === 0;
    // Chilled, it moves, winds up and recovers in slow motion.
    const slow = this.chillTime > 0 ? this.chillSlow : 1;
    this.timer -= dt * slow;

    // A boss only fights inside its arena: the prey out of it is let go.
    const inReach = !this.boss || this.fromCenter(prey.position) < this.boss.leash;
    const rage = this.enraged ? this.boss!.enrage : null;

    let desiredSpeed = 0;
    let cue: EnemyCue | null = null;
    switch (this.state) {
      case "wander":
        if (this.boss) this.rest(dt);
        if (hunting && inReach && distance < config.aggroRadius) {
          this.enter("chase");
          cue = "alert";
          break;
        }
        if (this.timer <= 0 && this.pickWanderLeg()) cue = "call";
        this.forward.applyAxisAngle(up, this.turnRate * dt);
        if (this.boss && this.fromCenter(this.position) > this.boss.leash * 0.4) this.face(this.homePosition(), up, dt);
        desiredSpeed = this.pausing ? 0 : config.wanderSpeed;
        break;
      case "chase":
        if (!hunting || !inReach || distance > config.loseRadius) {
          this.enter("wander");
          break;
        }
        this.face(prey.position, up, dt);
        if (distance < config.attackRange) {
          this.attacks++;
          this.slamming = !!this.boss && this.attacks % this.boss.slam.every === 0;
          const windup = this.slamming ? this.boss!.slam.windup : config.windupDuration;
          this.enter("windup", windup * (rage?.windup ?? 1));
          cue = "windup";
        } else desiredSpeed = config.chaseSpeed * (rage?.speed ?? 1);
        break;
      case "windup":
        // A slam is aimed at the ground around it: no need to turn.
        if (!this.slamming) this.face(prey.position, up, dt);
        if (!hunting) this.enter("wander");
        else if (this.timer <= 0) {
          this.enter("lunge", config.lungeDuration);
          this.hasStruck = false;
          cue = this.slamming ? "slam" : "attack";
        }
        break;
      case "lunge":
        // Heading is locked when the attack starts: a sidestep dodges it. A slam hits once, when it falls.
        if (!this.slamming && !this.hasStruck && hunting && distance < config.hitRange) {
          this.hasStruck = true;
          cue = "strike";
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
        if (this.timer <= 0) {
          this.enter(hunting ? "chase" : "wander");
          this.markers.daze.visible = false;
        }
        break;
    }

    const lunge = this.slamming ? 0 : config.lungeSpeed * (rage?.speed ?? 1);
    this.speed = this.state === "lunge" ? lunge : THREE.MathUtils.damp(this.speed, desiredSpeed, config.acceleration, dt);
    walkOnSphere(this.position, this.forward, this.speed * slow * dt, this.terrain.radius, this.step);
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
    this.rig.animate(dt * slow, Math.min(1, this.speed / config.chaseSpeed), this.speed * slow, state === "windup", state === "lunge", alert);
    this.sync();
    return cue;
  }

  /** A boss nobody fights heals, and starts its attack pattern over. */
  private rest(dt: number): void {
    const { boss, config } = this;
    if (!boss) return;
    this.health = Math.min(config.health, this.health + boss.regen * config.health * dt);
    this.attacks = 0;
    this.slamming = false;
  }

  /** Distance from the boss's arena center to `position`, along the ground (world units). */
  private fromCenter(position: THREE.Vector3): number {
    return this.boss ? this.boss.center.angleTo(position) * this.terrain.radius : 0;
  }

  private homePosition(): THREE.Vector3 {
    return this.home.copy(this.boss!.center).multiplyScalar(this.terrain.radius);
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

  /** Frost fades away; the stun stars circle. */
  private updateMarkers(dt: number): void {
    this.chillTime = Math.max(0, this.chillTime - dt);
    this.markers.frost.visible = this.chillTime > 0;
    if (this.markers.daze.visible) this.markers.daze.rotation.y += dt * 5;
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

  private enter(state: EnemyState, duration = 0): void {
    this.state = state;
    this.timer = duration;
  }

  /** Returns true when the enemy stops to call out (a wolf howls...). */
  private pickWanderLeg(): boolean {
    const { randFloat, randFloatSpread } = THREE.MathUtils;
    this.pausing = Math.random() < 0.3;
    this.turnRate = this.pausing ? 0 : randFloatSpread(2 * this.config.wanderTurnRate);
    this.timer = this.pausing ? randFloat(1, 2.5) : randFloat(1.5, 4);
    return this.pausing && Math.random() < this.config.callChance;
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
