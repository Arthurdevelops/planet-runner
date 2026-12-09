import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { projectOnTangent } from "@/math/sphere";
import type { Planet } from "@/game/world/planet/Planet";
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
  private speed = 0;
  private readonly rig = new CharacterRig();

  private readonly up = new THREE.Vector3();
  private readonly toTarget = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private readonly offset = new THREE.Vector3();

  constructor(
    private readonly planet: Planet,
    private readonly config = GAME_CONFIG.player,
  ) {
    this.position = new THREE.Vector3(0, planet.radius, 0);
    this.object.add(this.rig.root);
    this.syncObject();
  }

  /** Point on the surface to run toward, or null to stop. */
  setDestination(point: THREE.Vector3 | null): void {
    this.destination = point;
  }

  get colliderRadius(): number {
    return this.config.colliderRadius;
  }

  /** Puts `object` in the character's arms (null empties them). Movement is unaffected. */
  carry(object: THREE.Object3D | null): void {
    this.rig.carry(object);
  }

  update({ dt }: FrameContext): void {
    const { radius } = this.planet;
    const { maxSpeed, stopDistance, acceleration } = this.config;
    const up = this.up.copy(this.position).normalize();

    let desiredSpeed = 0;
    if (this.destination) {
      const arc = up.angleTo(this.toTarget.copy(this.destination).normalize()) * radius;
      projectOnTangent(this.toTarget.copy(this.destination).sub(this.position), up);
      if (arc > stopDistance && this.toTarget.lengthSq() > 1e-8) {
        this.turnTowards(this.toTarget.normalize(), up, dt);
        desiredSpeed = maxSpeed * Math.min(1, arc / 2);
      }
    }
    this.speed = THREE.MathUtils.damp(this.speed, desiredSpeed, acceleration, dt);

    // Walk along the great circle: rotate around (up × forward).
    this.axis.crossVectors(up, this.forward).normalize();
    this.lastMove.setFromAxisAngle(this.axis, (this.speed * dt) / radius);
    this.position.applyQuaternion(this.lastMove);
    this.forward.applyQuaternion(this.lastMove);

    this.resolveCollisions();

    this.position.setLength(radius);
    up.copy(this.position).normalize();
    projectOnTangent(this.forward, up).normalize();

    this.rig.animate(dt, this.speed / maxSpeed, this.speed);
    this.syncObject();
  }

  private turnTowards(desired: THREE.Vector3, up: THREE.Vector3, dt: number): void {
    const angle = this.forward.angleTo(desired);
    if (angle < 1e-4) return;
    const sign = Math.sign(this.axis.crossVectors(this.forward, desired).dot(up)) || 1;
    this.forward.applyAxisAngle(up, sign * Math.min(angle, this.config.turnSpeed * dt));
  }

  private resolveCollisions(): void {
    for (const obstacle of this.planet.obstacles) {
      const minDistance = this.config.colliderRadius + obstacle.radius;
      this.offset.copy(this.position).sub(obstacle.position);
      const distance = this.offset.length();
      if (distance < minDistance && distance > 1e-6) {
        this.position.copy(obstacle.position).addScaledVector(this.offset, minDistance / distance);
      }
    }
  }

  private syncObject(): void {
    const up = this.up.copy(this.position).normalize();
    this.right.crossVectors(up, this.forward);
    this.basis.makeBasis(this.right, up, this.forward);
    this.object.quaternion.setFromRotationMatrix(this.basis);
    this.object.position.copy(this.position);
  }
}
