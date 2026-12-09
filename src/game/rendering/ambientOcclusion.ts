import * as THREE from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { GAME_CONFIG } from "@/config/game.config";

/** Screen-space ambient occlusion: the soft contact darkening that sells small objects resting on a set. */
export function createAmbientOcclusion(
  scene: THREE.Scene,
  camera: THREE.Camera,
  config = GAME_CONFIG.ambientOcclusion,
): GTAOPass {
  const pass = new GTAOPass(scene, camera);
  pass.updateGtaoMaterial({ radius: config.radius, thickness: config.thickness, samples: config.samples });
  pass.blendIntensity = config.intensity;
  pass.enabled = config.enabled;
  return pass;
}
