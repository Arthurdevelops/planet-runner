import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { randFloat, type Random } from "@/math/random";
import { placeOnSphere, randomDirectionAwayFrom } from "@/math/sphere";

/** Circular blocker on the planet surface (world space). */
export interface Obstacle {
  readonly position: THREE.Vector3;
  readonly radius: number;
}

/** Area of the surface kept free of props (around a gateway): `angle` radians around `direction`. */
export interface Clearing {
  readonly direction: THREE.Vector3;
  readonly angle: number;
}

interface ScatterOptions {
  radius: number;
  count: number;
  /** Direction kept clear (the spawn point) and the minimum angle from it, in radians. */
  avoid: THREE.Vector3;
  clearance: number;
  /**
   * Extra areas kept clear. Props drawn there are dropped rather than drawn again, so the random sequence
   * (and the rest of the layout) stays the same as without them.
   */
  clearings: readonly Clearing[];
  /** Source of every random draw: a seeded one rebuilds the same layout. */
  random: Random;
}

/** Round trees: a trunk under a cluster of foliage balls. Dead trees: a gnarled trunk with bare branches. */
export type TreeStyle = "round" | "dead";

interface TreeOptions extends ScatterOptions {
  style: TreeStyle;
  colliderRadius: number;
  trunkColor: number;
  /** Foliage colors of round trees, bark colors of dead ones. */
  colors: readonly number[];
}

interface ColorOptions extends ScatterOptions {
  colors: readonly number[];
}

function inClearing(direction: THREE.Vector3, clearings: readonly Clearing[]): boolean {
  for (const clearing of clearings) if (direction.angleTo(clearing.direction) < clearing.angle) return true;
  return false;
}

export function createTrees(options: TreeOptions): { meshes: THREE.InstancedMesh[]; obstacles: Obstacle[] } {
  return options.style === "dead" ? createDeadTrees(options) : createRoundTrees(options);
}

function createRoundTrees(options: TreeOptions): { meshes: THREE.InstancedMesh[]; obstacles: Obstacle[] } {
  const { radius, count, avoid, clearance, clearings, random, colliderRadius, trunkColor, colors } = options;
  const trunks = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.16, 0.7, 4, 8).translate(0, 0.45, 0),
    createClayMaterial({ color: trunkColor }),
    count,
  );
  // Foliage is a cluster of squashed balls, like a lump of clay pressed together by hand.
  // Segment counts are kept low: smooth normals and the clay relief hide the facets, and
  // every triangle here is drawn 70 times in three passes (color, shadow, ambient occlusion).
  const foliage = new THREE.InstancedMesh(
    mergeGeometries([
      new THREE.SphereGeometry(0.72, 16, 10).translate(0, 1.6, 0),
      new THREE.SphereGeometry(0.5, 12, 8).translate(0.5, 1.25, 0.12),
      new THREE.SphereGeometry(0.46, 12, 8).translate(-0.42, 1.3, -0.2),
      new THREE.SphereGeometry(0.42, 12, 8).translate(0.05, 2.15, -0.05),
    ]),
    createClayMaterial({ sheenColor: 0xe4f5d6 }),
    count,
  );

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const color = new THREE.Color();
  const obstacles: Obstacle[] = [];
  let placed = 0;
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, 0, random() * Math.PI * 2);
    dummy.scale.setScalar(randFloat(random, 0.8, 1.3));
    if (inClearing(direction, clearings)) continue;
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    foliage.setMatrixAt(placed, dummy.matrix);
    foliage.setColorAt(placed, color.set(colors[i % colors.length]));
    obstacles.push({ position: dummy.position.clone(), radius: colliderRadius });
    placed++;
  }

  const meshes = [trunks, foliage];
  for (const mesh of meshes) {
    mesh.count = placed;
    mesh.castShadow = mesh.receiveShadow = true;
    // Instances span the whole planet, so the bounding sphere must be recomputed or they get culled.
    mesh.computeBoundingSphere();
  }
  return { meshes, obstacles };
}

/**
 * Dead trees: a crooked trunk splitting into bare, twisted branches, one merged geometry tinted per instance.
 * Each tree leans a little, as if the planet itself were sick.
 */
function createDeadTrees(options: TreeOptions): { meshes: THREE.InstancedMesh[]; obstacles: Obstacle[] } {
  const { radius, count, avoid, clearance, clearings, random, colliderRadius, colors } = options;
  const branch = (length: number, thickness: number, x: number, y: number, tilt: number, turn: number) =>
    new THREE.CapsuleGeometry(thickness, length, 4, 8)
      .translate(0, length / 2, 0)
      .rotateZ(tilt)
      .rotateY(turn)
      .translate(x, y, 0);
  const parts = [
    new THREE.CapsuleGeometry(0.17, 1.3, 4, 10).translate(0, 0.6, 0),
    branch(0.9, 0.1, 0.05, 1.1, -0.7, 0.3),
    branch(0.75, 0.08, -0.05, 1.35, 0.8, -0.6),
    branch(0.6, 0.07, 0, 1.6, -0.35, 2.2),
    branch(0.5, 0.06, 0, 1.75, 0.45, 1.4),
    // Twigs hooked at the ends of the main branches.
    branch(0.35, 0.04, 0.62, 1.75, 0.6, 0.3),
    branch(0.3, 0.035, -0.6, 1.9, -0.7, -0.6),
  ];
  const trees = new THREE.InstancedMesh(mergeGeometries(parts), createClayMaterial({ sheenColor: 0x8a7a80 }), count);
  for (const part of parts) part.dispose();

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const color = new THREE.Color();
  const obstacles: Obstacle[] = [];
  let placed = 0;
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, -0.05, random() * Math.PI * 2);
    dummy.rotateX(randFloat(random, -0.18, 0.18));
    dummy.scale.setScalar(randFloat(random, 0.85, 1.35));
    if (inClearing(direction, clearings)) continue;
    dummy.updateMatrix();
    trees.setMatrixAt(placed, dummy.matrix);
    trees.setColorAt(placed, color.set(colors[i % colors.length]));
    obstacles.push({ position: direction.clone().multiplyScalar(radius), radius: colliderRadius });
    placed++;
  }
  trees.count = placed;
  trees.castShadow = trees.receiveShadow = true;
  trees.computeBoundingSphere();
  return { meshes: [trees], obstacles };
}

export function createRocks(options: ColorOptions): THREE.InstancedMesh {
  const { radius, count, avoid, clearance, clearings, random, colors } = options;
  const rocks = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.35, 12, 8),
    createClayMaterial({ sheenColor: 0xf4eee8 }),
    count,
  );
  rocks.castShadow = rocks.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const color = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, 0.05, random() * Math.PI * 2);
    // Flattened pebbles.
    dummy.scale.set(randFloat(random, 0.7, 1.4), randFloat(random, 0.4, 0.7), randFloat(random, 0.7, 1.4));
    if (inClearing(direction, clearings)) continue;
    dummy.updateMatrix();
    rocks.setMatrixAt(placed, dummy.matrix);
    rocks.setColorAt(placed, color.set(colors[i % colors.length]));
    placed++;
  }
  rocks.count = placed;
  rocks.computeBoundingSphere();
  return rocks;
}

/**
 * Clusters of small glowing mushrooms, harmless and walked through: the only light of a gloomy planet's ground.
 * Drawn after the trees and rocks, so adding them leaves the rest of the layout unchanged.
 */
export function createGlowcaps(options: ScatterOptions & { color: number }): THREE.InstancedMesh {
  const { radius, count, avoid, clearance, clearings, random, color } = options;
  const cap = (x: number, z: number, size: number) => [
    new THREE.CylinderGeometry(0.025 * size, 0.035 * size, 0.18 * size, 6).translate(x, 0.09 * size, z),
    new THREE.SphereGeometry(0.09 * size, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, 0.7, 1)
      .translate(x, 0.17 * size, z),
  ];
  const parts = [...cap(0, 0, 1.3), ...cap(0.16, 0.05, 0.9), ...cap(-0.08, 0.15, 0.7), ...cap(-0.12, -0.12, 1)];
  const mushrooms = new THREE.InstancedMesh(
    mergeGeometries(parts),
    createClayMaterial({ color, emissive: color, emissiveIntensity: 0.8 }),
    count,
  );
  for (const part of parts) part.dispose();
  mushrooms.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  let placed = 0;
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, -0.02, random() * Math.PI * 2);
    dummy.scale.setScalar(randFloat(random, 0.8, 1.6));
    if (inClearing(direction, clearings)) continue;
    dummy.updateMatrix();
    mushrooms.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  mushrooms.count = placed;
  mushrooms.computeBoundingSphere();
  return mushrooms;
}
