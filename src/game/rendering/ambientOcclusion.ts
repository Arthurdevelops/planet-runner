import * as THREE from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { GAME_CONFIG } from "@/config/game.config";

/**
 * GTAO computed at a fraction of the screen resolution; the result is upsampled when blended.
 * Transparent meshes (glows, trails, rings, a gateway's vortex) are hidden from it: they would otherwise
 * be drawn as solid surfaces into its depth and normals, and darken what lies around and behind them.
 */
class ScaledGTAOPass extends GTAOPass {
  private readonly hidden: THREE.Object3D[] = [];

  constructor(
    private readonly world: THREE.Scene,
    camera: THREE.Camera,
    private readonly resolutionScale: number,
  ) {
    super(world, camera);
  }

  override setSize(width: number, height: number): void {
    const scale = this.resolutionScale;
    super.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    this.world.traverseVisible(this.hideTransparent);
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    for (const object of this.hidden) object.visible = true;
    this.hidden.length = 0;
  }

  private readonly hideTransparent = (object: THREE.Object3D): void => {
    const { isMesh, material } = object as THREE.Mesh;
    if (!isMesh || Array.isArray(material) || !material.transparent) return;
    object.visible = false;
    this.hidden.push(object);
  };
}

/** Screen-space ambient occlusion: the soft contact darkening that sells small objects resting on a set. */
export function createAmbientOcclusion(
  scene: THREE.Scene,
  camera: THREE.Camera,
  config = GAME_CONFIG.ambientOcclusion,
): GTAOPass {
  const pass = new ScaledGTAOPass(scene, camera, config.resolutionScale);
  pass.updateGtaoMaterial({ radius: config.radius, thickness: config.thickness, samples: config.samples });
  pass.updatePdMaterial({ samples: config.denoiseSamples });
  pass.blendIntensity = config.intensity;
  pass.enabled = config.enabled;
  return pass;
}
