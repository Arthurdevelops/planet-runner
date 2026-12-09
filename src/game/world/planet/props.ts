import * as THREE from "three";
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
}

interface TreeOptions extends ScatterOptions {
  colliderRadius: number;
}

export function createTrees(options: TreeOptions): { meshes: THREE.InstancedMesh[]; obstacles: Obstacle[] } {
  const { radius, count, avoid, clearance, colliderRadius } = options;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6).translate(0, 0.6, 0),
    new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 1, flatShading: true }),
    count,
  );
  const leaves = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.9, 2.2, 7).translate(0, 2.2, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f7d4a, roughness: 0.9, flatShading: true }),
    count,
  );

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  const obstacles: Obstacle[] = [];
  for (let i = 0; i < count; i++) {
    placeOnSphere(dummy, randomDirectionAwayFrom(avoid, clearance, direction), radius);
    dummy.scale.setScalar(THREE.MathUtils.randFloat(0.8, 1.4));
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    leaves.setMatrixAt(i, dummy.matrix);
    obstacles.push({ position: dummy.position.clone(), radius: colliderRadius });
  }

  const meshes = [trunks, leaves];
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = true;
    // Instances span the whole planet, so the bounding sphere must be recomputed or they get culled.
    mesh.computeBoundingSphere();
  }
  return { meshes, obstacles };
}

export function createRocks(options: ScatterOptions): THREE.InstancedMesh {
  const { radius, count, avoid, clearance } = options;
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.35, 0),
    new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 1, flatShading: true }),
    count,
  );
  rocks.castShadow = rocks.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    placeOnSphere(dummy, randomDirectionAwayFrom(avoid, clearance, direction), radius, 0.05);
    dummy.scale.set(
      THREE.MathUtils.randFloat(0.6, 1.4),
      THREE.MathUtils.randFloat(0.4, 0.9),
      THREE.MathUtils.randFloat(0.6, 1.4),
    );
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.computeBoundingSphere();
  return rocks;
}
