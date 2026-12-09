import * as THREE from "three";

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Places `object` on a sphere of `radius` and aligns its local +Y with the surface normal. */
export function placeOnSphere(
  object: THREE.Object3D,
  direction: THREE.Vector3,
  radius: number,
  altitude = 0,
  yaw = Math.random() * Math.PI * 2,
): void {
  const up = direction.clone().normalize();
  object.position.copy(up).multiplyScalar(radius + altitude);
  object.quaternion.setFromUnitVectors(Y_AXIS, up);
  object.rotateY(yaw);
}

/** Removes the component of `v` along the unit vector `normal`, leaving it tangent to the sphere. */
export function projectOnTangent(v: THREE.Vector3, normal: THREE.Vector3): THREE.Vector3 {
  return v.addScaledVector(normal, -v.dot(normal));
}

/** Random unit direction at least `minAngle` radians away from `avoid`. */
export function randomDirectionAwayFrom(
  avoid: THREE.Vector3,
  minAngle: number,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  do target.randomDirection();
  while (target.angleTo(avoid) < minAngle);
  return target;
}
