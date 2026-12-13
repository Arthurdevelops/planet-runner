import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { projectOnTangent, pushOutOfCircles, turnTowards, walkOnSphere } from "@/math/sphere";
import type { AimMove, SwingMove } from "@/game/combat/moves";
import type { CosmeticSlot, WeaponSlot } from "@/game/items/catalog";
import type { CastGesture } from "@/game/magic/spells";
import type { Planet } from "@/game/world/planet/Planet";
import type { CharacterLook } from "@/game/character/appearance";
import type { Perks } from "@/game/character/stats";
import { CharacterRig } from "./CharacterRig";

/**
 * Player movement on the sphere surface. It does not read input itself:
 * a controller (e.g. PointerTargeting) calls `setDestination` each frame.
 */
export class Player implements Updatable {
  readonly object = new THREE.Group();
  /** Position on the sphere surface (world space). */
  readonly position: THREE.Vector3;
  /** Unit heading, always tangent to the sphere. */
  readonly forward = new THREE.Vector3(0, 0, 1);
  /** Rotation applied this frame by moving on the sphere; followers reuse it. */
  readonly lastMove = new THREE.Quaternion();

  private destination: THREE.Vector3 | null = null;
  private anchored = false;
  private speed = 0;
  private sleeping = false;
  /** Going through a gateway: 0 standing, 1 shrunk into its heart. */
  private warpAmount = 0;
  /** Tangent push (bite knock-back, sword lunge), fading over time. */
  private readonly impulse = new THREE.Vector3();
  private readonly rig: CharacterRig;

  private readonly up = new THREE.Vector3();
  private readonly toTarget = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();

  /** @param look how the character looks (chosen at its creation) */
  constructor(
    private readonly planet: Planet,
    look: CharacterLook,
    /** The boots' perks: running speed. */
    private readonly perks: Perks,
    private readonly config = GAME_CONFIG.player,
  ) {
    this.rig = new CharacterRig(look);
    this.position = new THREE.Vector3(0, planet.radius, 0);
    this.object.add(this.rig.root);
    this.syncObject();
  }

  /** Sets the character down at rest on the surface below `position`, heading along `forward` (a saved game). */
  placeAt(position: THREE.Vector3, forward: THREE.Vector3): void {
    const up = this.up.copy(position).normalize();
    this.position.copy(up).multiplyScalar(this.planet.radius);
    projectOnTangent(this.forward.copy(forward), up).normalize();
    this.syncObject();
  }

  /** Point on the surface to run toward, or null to stop. */
  setDestination(point: THREE.Vector3 | null): void {
    this.destination = point;
  }

  /** Anchored, the character stays where it stands and only turns toward its destination (to aim a throw). */
  setAnchored(anchored: boolean): void {
    this.anchored = anchored;
  }

  get colliderRadius(): number {
    return this.config.colliderRadius;
  }

  /** Out of action: asleep, or going through a gateway. */
  get asleep(): boolean {
    return this.sleeping || this.warpAmount > 0;
  }

  /** Puts `object` in the character's arms (null empties them). Movement is unaffected. */
  carry(object: THREE.Object3D | null): void {
    this.rig.carry(object);
  }

  /** Stops moving and lies down; `hidden` hides the character (asleep inside a tent). */
  sleep(hidden: boolean): void {
    this.sleeping = true;
    this.impulse.set(0, 0, 0);
    this.object.visible = !hidden;
    this.rig.setSleeping(true);
  }

  wake(): void {
    this.sleeping = false;
    this.object.visible = true;
    this.rig.setSleeping(false);
  }

  /**
   * Going through a gateway: at `amount` 1 the character is shrunk into the opening's heart, `height`
   * above the ground, spun around. It cannot move while `amount` is above 0.
   */
  warp(amount: number, height: number): void {
    this.warpAmount = amount;
    const { root } = this.rig;
    root.scale.setScalar(1 - 0.95 * amount);
    root.position.y = height * amount;
    root.rotation.y = amount * Math.PI * 6;
  }

  /** Puts a weapon in the right hand (and its twin, if any, in the left one), replacing the one held. */
  wield(object: THREE.Object3D, offhand?: THREE.Object3D): void {
    this.rig.wield(object, offhand);
  }

  /** Empties the right hand if it still holds `object`. */
  unwield(object: THREE.Object3D): void {
    this.rig.unwield(object);
  }

  /** Puts on a cosmetic item in `slot` (null takes it off). */
  dress(slot: CosmeticSlot, object: THREE.Object3D | null): void {
    this.rig.dress(slot, object);
  }

  /** Slings a weapon across the back in `slot` (null empties it). */
  sheathe(slot: WeaponSlot, object: THREE.Object3D | null): void {
    this.rig.sheathe(slot, object);
  }

  /** Reaches over the shoulder for the weapon now in hand, over `duration` seconds. */
  drawWeapon(duration: number): void {
    if (!this.asleep) this.rig.swing("draw", duration);
  }

  /** Plays a sword move and lunges forward at `lunge` world units per second (not when anchored). */
  swing(move: SwingMove, duration: number, lunge: number): void {
    this.rig.swing(move, duration);
    if (lunge > 0 && !this.anchored) this.impulse.copy(this.forward).multiplyScalar(lunge);
  }

  /** Starts `move` (a throw, a bow shot) over `duration` seconds and holds the end of its windup while it charges. */
  aim(move: AimMove, duration: number): void {
    this.rig.windUp(move, duration);
  }

  /** Plays the rest of the move started by `aim`; the weapon releases its projectile at SWING_PHASES.hit. */
  hurl(): void {
    this.rig.followThrough();
  }

  /** Lowers the arm cocked by `aim` without throwing or shooting. */
  lower(): void {
    this.rig.lower();
  }

  /** Casts a spell with the free hand (`gesture`), glowing `color`, over `duration` seconds. */
  cast(gesture: CastGesture, duration: number, color: number): void {
    if (!this.asleep) this.rig.cast(gesture, duration, color);
  }

  /** Bite reaction: pushed away from `from` and a flinch. Health is handled through events. */
  takeHit(from: THREE.Vector3): void {
    const up = this.up.copy(this.position).normalize();
    projectOnTangent(this.impulse.copy(this.position).sub(from), up);
    if (this.impulse.lengthSq() < 1e-8) this.impulse.copy(this.forward).negate();
    this.impulse.setLength(this.config.knockbackSpeed);
    this.rig.flinch();
  }

  update({ dt }: FrameContext): void {
    const { radius } = this.planet;
    const { stopDistance, acceleration } = this.config;
    const maxSpeed = this.config.maxSpeed * this.perks.perk("moveSpeed");
    const up = this.up.copy(this.position).normalize();

    let desiredSpeed = 0;
    if (this.destination && !this.asleep) {
      const arc = up.angleTo(this.toTarget.copy(this.destination).normalize()) * radius;
      projectOnTangent(this.toTarget.copy(this.destination).sub(this.position), up);
      if (arc > stopDistance && this.toTarget.lengthSq() > 1e-8) {
        turnTowards(this.forward, this.toTarget.normalize(), up, this.config.turnSpeed * dt);
        if (!this.anchored) desiredSpeed = maxSpeed * Math.min(1, arc / 2);
      }
    }
    this.speed = THREE.MathUtils.damp(this.speed, desiredSpeed, acceleration, dt);

    walkOnSphere(this.position, this.forward, this.speed * dt, radius, this.lastMove);
    if (this.impulse.lengthSq() > 1e-4) {
      this.position.addScaledVector(this.impulse, dt);
      this.impulse.multiplyScalar(Math.exp(-this.config.knockbackDamping * dt));
    }

    pushOutOfCircles(this.position, this.config.colliderRadius, this.planet.obstacles);

    this.position.setLength(radius);
    up.copy(this.position).normalize();
    projectOnTangent(this.forward, up).normalize();
    projectOnTangent(this.impulse, up);

    this.rig.animate(dt, this.speed / maxSpeed, this.speed);
    this.syncObject();
  }

  private syncObject(): void {
    const up = this.up.copy(this.position).normalize();
    this.right.crossVectors(up, this.forward);
    this.basis.makeBasis(this.right, up, this.forward);
    this.object.quaternion.setFromRotationMatrix(this.basis);
    this.object.position.copy(this.position);
  }
}
