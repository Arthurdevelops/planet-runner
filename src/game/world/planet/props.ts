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

interface ScatterOptions {
  radius: number;
  count: number;
  /** Direction kept clear (the spawn point) and the minimum angle from it, in radians. */
  avoid: THREE.Vector3;
  clearance: number;
  /** Source of every random draw: a seeded one rebuilds the same layout. */
  random: Random;
}

interface TreeOptions extends ScatterOptions {
  colliderRadius: number;
  trunkColor: number;
  foliageColors: readonly number[];
}

interface RockOptions extends ScatterOptions {
  colors: readonly number[];
}

export function createTrees(options: TreeOptions): { meshes: THREE.InstancedMesh[]; obstacles: Obstacle[] } {
  const { radius, count, avoid, clearance, random, colliderRadius, trunkColor, foliageColors } = options;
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
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, 0, random() * Math.PI * 2);
    dummy.scale.setScalar(randFloat(random, 0.8, 1.3));
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    foliage.setMatrixAt(i, dummy.matrix);
    foliage.setColorAt(i, color.set(foliageColors[i % foliageColors.length]));
    obstacles.push({ position: dummy.position.clone(), radius: colliderRadius });
  }

  const meshes = [trunks, foliage];
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = true;
    // Instances span the whole planet, so the bounding sphere must be recomputed or they get culled.
    mesh.computeBoundingSphere();
  }
  return { meshes, obstacles };
}

export function createRocks(options: RockOptions): THREE.InstancedMesh {
  const { radius, count, avoid, clearance, random, colors } = options;
  const rocks = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.35, 12, 8),
    createClayMaterial({ sheenColor: 0xf4eee8 }),
    count,
  );
  rocks.castShadow = rocks.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    randomDirectionAwayFrom(avoid, clearance, direction, random);
    placeOnSphere(dummy, direction, radius, 0.05, random() * Math.PI * 2);
    // Flattened pebbles.
    dummy.scale.set(randFloat(random, 0.7, 1.4), randFloat(random, 0.4, 0.7), randFloat(random, 0.7, 1.4));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, color.set(colors[i % colors.length]));
  }
  rocks.computeBoundingSphere();
  return rocks;
}
