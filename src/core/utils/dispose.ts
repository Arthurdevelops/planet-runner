import * as THREE from "three";

/** Frees the GPU resources of a whole subtree; shared geometries/materials are disposed once. */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((object) => {
    const renderable = object as Partial<THREE.Mesh>;
    if (renderable.geometry) geometries.add(renderable.geometry);
    if (renderable.material) {
      const list = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      for (const material of list) materials.add(material);
    }
    if ((object as THREE.InstancedMesh).isInstancedMesh) (object as THREE.InstancedMesh).dispose();
  });

  for (const material of materials) {
    for (const value of Object.values(material)) {
      if ((value as THREE.Texture | null)?.isTexture) (value as THREE.Texture).dispose();
    }
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
}
