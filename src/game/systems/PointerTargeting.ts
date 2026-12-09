import * as THREE from "three";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Updatable } from "@/core/types";

/** Receives the surface point the controller wants to reach. */
export interface Steerable {
  setDestination(point: THREE.Vector3 | null): void;
}

/**
 * Mouse controller: raycasts the pointer onto a surface every frame
 * (the camera moves even when the mouse is still) and steers the target there.
 */
export class PointerTargeting implements Updatable {
  readonly marker: THREE.Mesh;

  private readonly raycaster = new THREE.Raycaster();
  private readonly hitPoint = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private static readonly MARKER_UP = new THREE.Vector3(0, 1, 0);

  constructor(
    private readonly input: PointerInput,
    private readonly camera: THREE.Camera,
    private readonly surface: THREE.Object3D,
    private readonly steerable: Steerable,
  ) {
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.4, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    this.marker.visible = false;
  }

  update(): void {
    const point = this.pick();
    this.steerable.setDestination(point);

    this.marker.visible = point !== null;
    if (point) {
      this.normal.copy(point).normalize();
      this.marker.position.copy(point).addScaledVector(this.normal, 0.05);
      this.marker.quaternion.setFromUnitVectors(PointerTargeting.MARKER_UP, this.normal);
    }
  }

  private pick(): THREE.Vector3 | null {
    if (!this.input.isActive) return null;
    this.raycaster.setFromCamera(this.input.ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.surface, false)[0];
    return hit ? this.hitPoint.copy(hit.point) : null;
  }
}
