import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { projectOnTangent } from "@/math/sphere";

/** Anything the camera can follow across a sphere. */
export interface SurfaceFollowTarget {
  readonly position: THREE.Vector3;
  /** Rotation the target underwent this frame; carries the camera's reference heading along. */
  readonly lastMove: THREE.Quaternion;
}

/**
 * Third-person camera that does not yaw with the character: its reference
 * direction is carried along the sphere with the target's movement, so
 * "up on screen" stays stable and mouse steering never feeds back on itself.
 */
export class FollowCamera implements Updatable {
  private readonly reference = new THREE.Vector3(0, 0, 1);
  private readonly up = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly target: SurfaceFollowTarget,
    private readonly config = GAME_CONFIG.camera,
  ) {
    this.follow(0, true);
  }

  /** Tangent direction that points "up" on screen. */
  get forward(): THREE.Vector3 {
    return this.reference;
  }

  update({ dt }: FrameContext): void {
    this.follow(dt, false);
  }

  private follow(dt: number, snap: boolean): void {
    const { position, lastMove } = this.target;
    const up = this.up.copy(position).normalize();
    this.reference.applyQuaternion(lastMove);
    projectOnTangent(this.reference, up).normalize();

    this.desired
      .copy(position)
      .addScaledVector(up, this.config.height)
      .addScaledVector(this.reference, -this.config.distance);
    this.lookAt.copy(position).addScaledVector(this.reference, this.config.lookAhead);

    if (snap) {
      this.camera.position.copy(this.desired);
      this.camera.up.copy(up);
    } else {
      const t = 1 - Math.exp(-this.config.smoothing * dt);
      this.camera.position.lerp(this.desired, t);
      this.camera.up.lerp(up, t).normalize();
    }
    this.camera.lookAt(this.lookAt);
  }
}
