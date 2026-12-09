import * as THREE from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { GAME_CONFIG } from "@/config/game.config";

/** GTAO computed at a fraction of the screen resolution; the result is upsampled when blended. */
class ScaledGTAOPass extends GTAOPass {
  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    private readonly resolutionScale: number,
  ) {
    super(scene, camera);
  }

  override setSize(width: number, height: number): void {
    const scale = this.resolutionScale;
    super.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  }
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
