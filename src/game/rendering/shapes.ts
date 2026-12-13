import * as THREE from "three";

/**
 * Tapering horn (or tusk, or fang) built of `segments` pieces, each bent by `bend` radians around Z from the
 * previous one: base of radius `base` at the origin, rising along +Y over `length`.
 */
export function curvedHorn(material: THREE.Material, base: number, length: number, bend: number, segments: number): THREE.Group {
  const root = new THREE.Group();
  const step = length / segments;
  let parent: THREE.Object3D = root;
  for (let i = 0; i < segments; i++) {
    const bottom = base * (1 - i / segments);
    const top = base * (1 - (i + 1) / segments);
    const geometry =
      i === segments - 1
        ? new THREE.ConeGeometry(bottom, step, 12).translate(0, step / 2, 0)
        : new THREE.CylinderGeometry(top, bottom, step, 12).translate(0, step / 2, 0);
    const mesh = new THREE.Mesh(geometry, material);
    if (i > 0) {
      mesh.position.y = step;
      mesh.rotation.z = bend;
    }
    parent.add(mesh);
    parent = mesh;
  }
  return root;
}
