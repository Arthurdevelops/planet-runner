import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { projectOnTangent } from "@/math/sphere";

/** Anything the camera can follow across a sphere. */
export interface SurfaceFollowTarget {
  readonly position: THREE.Vector3;
  /** Rotation the target underwent this frame; carries the camera's reference heading along. */
  readonly lastMove: THREE.Quaternion;
}

/** Distance fog whose range follows the active view (THREE.Fog fits). */
export interface ViewFog {
  near: number;
  far: number;
}

interface ViewSettings {
  height: number;
  distance: number;
  lookAhead: number;
  fogNear: number;
  fogFar: number;
}

const VIEW_KEYS = ["height", "distance", "lookAhead", "fogNear", "fogFar"] as const;

/**
 * Third-person camera that does not yaw with the character: its reference
 * direction is carried along the sphere with the target's movement, so
 * "up on screen" stays stable and mouse steering never feeds back on itself.
 * A key cycles through the views of `config.views` (close, far…); framing and fog ease into the new one.
 */
export class FollowCamera implements Updatable, Disposable {
  /** Smoothed position, before the shake offset. */
  private readonly smoothed = new THREE.Vector3();
  /** 0..1; the shake amplitude grows with its square, so small hits stay subtle. */
  private trauma = 0;
  private time = 0;
  private readonly shake = new THREE.Vector3();
  private readonly reference = new THREE.Vector3(0, 0, 1);
  private readonly up = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly lookAt = new THREE.Vector3();
  private readonly views: readonly ViewSettings[];
  private viewIndex = 0;
  /** Current framing, eased toward the active view. */
  private readonly view: ViewSettings;
  private readonly unbindKey: () => void;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly target: SurfaceFollowTarget,
    private readonly fog: ViewFog,
    keyboard: KeyboardInput,
    private readonly config = GAME_CONFIG.camera,
    controls = GAME_CONFIG.controls,
  ) {
    this.views = Object.values(config.views);
    this.view = { ...this.views[0] };
    this.unbindKey = keyboard.onPress(controls.view, () => {
      this.viewIndex = (this.viewIndex + 1) % this.views.length;
    });
    this.applyFog();
    this.follow(0, true);
  }

  /** Tangent direction that points "up" on screen. */
  get forward(): THREE.Vector3 {
    return this.reference;
  }

  /** Adds screen shake (impacts). `amount` in 0..1, accumulated and capped at 1. */
  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update({ dt }: FrameContext): void {
    this.easeView(dt);
    this.follow(dt, false);
    this.applyShake(dt);
  }

  dispose(): void {
    this.unbindKey();
  }

  private easeView(dt: number): void {
    const target = this.views[this.viewIndex];
    const t = 1 - Math.exp(-this.config.viewSmoothing * dt);
    for (const key of VIEW_KEYS) this.view[key] += (target[key] - this.view[key]) * t;
    this.applyFog();
  }

  private applyFog(): void {
    this.fog.near = this.view.fogNear;
    this.fog.far = this.view.fogFar;
  }

  private follow(dt: number, snap: boolean): void {
    const { position, lastMove } = this.target;
    const up = this.up.copy(position).normalize();
    this.reference.applyQuaternion(lastMove);
    projectOnTangent(this.reference, up).normalize();

    this.desired
      .copy(position)
      .addScaledVector(up, this.view.height)
      .addScaledVector(this.reference, -this.view.distance);
    this.lookAt.copy(position).addScaledVector(this.reference, this.view.lookAhead);

    if (snap) {
      this.smoothed.copy(this.desired);
      this.camera.up.copy(up);
    } else {
      const t = 1 - Math.exp(-this.config.smoothing * dt);
      this.smoothed.lerp(this.desired, t);
      this.camera.up.lerp(up, t).normalize();
    }
    this.camera.position.copy(this.smoothed);
    this.camera.lookAt(this.lookAt);
  }

  /** Jitters the camera along its own right/up axes with a few out-of-phase sines (cheap, smooth noise). */
  private applyShake(dt: number): void {
    if (this.trauma <= 0) return;
    this.time += dt;
    const amplitude = this.trauma * this.trauma * this.config.shakeMaxOffset;
    const t = this.time * 38;
    this.shake.set(
      (Math.sin(t) + Math.sin(t * 2.3 + 1.7) * 0.5) * amplitude,
      (Math.sin(t * 1.7 + 0.4) + Math.sin(t * 3.1 + 2.2) * 0.5) * amplitude,
      0,
    );
    this.camera.position.add(this.shake.applyQuaternion(this.camera.quaternion));
    this.trauma = Math.max(0, this.trauma - this.config.shakeDecay * dt);
  }
}
