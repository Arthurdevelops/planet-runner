import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";

export function createStarfield(color: number, config = GAME_CONFIG.stars): THREE.Points {
  const positions = new Float32Array(config.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < config.count; i++) {
    v.randomDirection().multiplyScalar(THREE.MathUtils.randFloat(config.minDistance, config.maxDistance));
    v.toArray(positions, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color, size: 1.2, sizeAttenuation: true, fog: false }),
  );
}
