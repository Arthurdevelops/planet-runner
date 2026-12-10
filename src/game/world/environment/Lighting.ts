import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Updatable } from "@/core/types";

/** What the lighting needs to keep its shadow frustum centered on the action. */
export interface LightingAnchor {
  readonly position: THREE.Vector3;
}

export interface ViewHeading {
  /** Tangent direction pointing "up" on screen. */
  readonly forward: THREE.Vector3;
}

/** Light colors of a planet (`GAME_CONFIG.worlds.*.lighting`). */
export interface LightingPalette {
  readonly skyColor: number;
  readonly groundColor: number;
  readonly hemisphereIntensity: number;
  readonly sunColor: number;
  readonly sunIntensity: number;
}

/** Sky light + a sun that follows the anchor so a small shadow map stays sharp anywhere on the sphere. */
export class Lighting implements Updatable {
  readonly group = new THREE.Group();
  private readonly sun: THREE.DirectionalLight;
  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();

  constructor(
    private readonly anchor: LightingAnchor,
    private readonly heading: ViewHeading,
    palette: LightingPalette,
    config = GAME_CONFIG.lighting,
  ) {
    this.group.add(new THREE.HemisphereLight(palette.skyColor, palette.groundColor, palette.hemisphereIntensity));

    this.sun = new THREE.DirectionalLight(palette.sunColor, palette.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
    this.sun.shadow.radius = config.shadowRadius;
    const camera = this.sun.shadow.camera;
    camera.left = camera.bottom = -config.shadowExtent;
    camera.right = camera.top = config.shadowExtent;
    camera.near = 1;
    camera.far = 60;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.group.add(this.sun, this.sun.target);
  }

  update(): void {
    const { position } = this.anchor;
    const up = this.up.copy(position).normalize();
    this.sun.target.position.copy(position);
    this.sun.position
      .copy(position)
      .addScaledVector(up, 25)
      .addScaledVector(this.heading.forward, 8)
      .add(this.side.crossVectors(up, this.heading.forward).multiplyScalar(10));
  }
}
