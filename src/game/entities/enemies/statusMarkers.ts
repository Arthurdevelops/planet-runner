import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import type { StatusMarkers } from "./Enemy";

/** Builds the status markers of every enemy of a horde from one shared set of geometries and materials. */
export interface StatusMarkerFactory {
  create(): StatusMarkers;
  /** Releases the shared parts: dead enemies leave the graph without disposing them. */
  dispose(): void;
}

/** Radius of the frost ring before it is scaled to the enemy's collider. */
const FROST_RADIUS = 0.5;
const DAZE_RADIUS = 0.3;

export function createStatusMarkerFactory(config = GAME_CONFIG.status): StatusMarkerFactory {
  const crystals: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const height = 0.16 + (i % 3) * 0.07;
    crystals.push(
      new THREE.ConeGeometry(0.05, height, 5)
        .translate(0, height / 2, 0)
        .rotateZ(0.35 * (i % 2 === 0 ? 1 : -1))
        .rotateY(angle)
        .translate(Math.cos(angle) * FROST_RADIUS, 0, -Math.sin(angle) * FROST_RADIUS),
    );
  }
  const frostGeometry = mergeGeometries(crystals);
  for (const crystal of crystals) crystal.dispose();
  const frostMaterial = createClayMaterial({
    color: config.frostColor,
    emissive: config.frostColor,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    clearcoat: 1,
  });

  const stars = [0, 1, 2].map((i) => {
    const angle = (i / 3) * Math.PI * 2;
    return new THREE.OctahedronGeometry(0.07, 0)
      .scale(1, 1, 0.5)
      .translate(Math.cos(angle) * DAZE_RADIUS, 0, Math.sin(angle) * DAZE_RADIUS);
  });
  const dazeGeometry = mergeGeometries(stars);
  for (const star of stars) star.dispose();
  const dazeMaterial = createClayMaterial({ color: config.dazeColor, emissive: config.dazeColor, emissiveIntensity: 0.8 });

  return {
    create: () => ({
      frost: new THREE.Mesh(frostGeometry, frostMaterial),
      daze: new THREE.Mesh(dazeGeometry, dazeMaterial),
    }),
    dispose: () => {
      for (const resource of [frostGeometry, frostMaterial, dazeGeometry, dazeMaterial]) resource.dispose();
    },
  };
}
