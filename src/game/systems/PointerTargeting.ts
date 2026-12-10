import * as THREE from "three";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, Updatable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";

/** Receives the surface point the controller wants to reach. */
export interface Steerable {
  setDestination(point: THREE.Vector3 | null): void;
  /** Anchored: turns toward the destination without walking to it. */
  setAnchored(anchored: boolean): void;
}

/**
 * Mouse controller: raycasts the pointer onto a surface every frame
 * (the camera moves even when the mouse is still) and steers the target there.
 * "anchor:requested" anchors the target while the anchor key is held (it only turns toward the cursor, to aim)
 * and frees it on release; while a UI panel is open the target gets no destination at all and holds still.
 */
export class PointerTargeting implements Updatable, Disposable {
  readonly marker: THREE.Mesh;

  private anchored = false;
  private panelOpen = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly hitPoint = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly unsubscribers: (() => void)[];
  private static readonly MARKER_UP = new THREE.Vector3(0, 1, 0);

  constructor(
    private readonly input: PointerInput,
    private readonly camera: THREE.Camera,
    private readonly surface: THREE.Object3D,
    private readonly steerable: Steerable,
    private readonly events: GameEventBus,
  ) {
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.4, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    this.marker.visible = false;
    this.unsubscribers = [
      events.on("anchor:requested", ({ anchored }) => this.setAnchored(anchored)),
      events.on("panel:changed", ({ panel }) => {
        this.panelOpen = panel !== null;
        // Anchored meanwhile too, so not even a sword lunge moves the character.
        steerable.setAnchored(this.anchored || this.panelOpen);
      }),
    ];
  }

  update(): void {
    const point = this.panelOpen ? null : this.pick();
    this.steerable.setDestination(point);

    this.marker.visible = point !== null;
    if (point) {
      this.normal.copy(point).normalize();
      this.marker.position.copy(point).addScaledVector(this.normal, 0.05);
      this.marker.quaternion.setFromUnitVectors(PointerTargeting.MARKER_UP, this.normal);
    }
  }

  /** The anchor does not outlive the scene: the UI is told the character walks again. */
  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    if (this.anchored) this.events.emit("anchor:changed", { anchored: false });
  }

  private setAnchored(anchored: boolean): void {
    if (anchored === this.anchored) return;
    this.anchored = anchored;
    this.steerable.setAnchored(anchored || this.panelOpen);
    this.events.emit("anchor:changed", { anchored });
  }

  private pick(): THREE.Vector3 | null {
    if (!this.input.isActive) return null;
    this.raycaster.setFromCamera(this.input.ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.surface, false)[0];
    return hit ? this.hitPoint.copy(hit.point) : null;
  }
}
