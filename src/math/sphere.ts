import * as THREE from "three";
import type { Random } from "./random";

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const scratchUp = new THREE.Vector3();
const scratchAxis = new THREE.Vector3();
const scratchOffset = new THREE.Vector3();

/** Circular blocker on a sphere surface (world space). */
export interface Circle {
  readonly position: THREE.Vector3;
  readonly radius: number;
}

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

/** Uniform random unit direction drawn from `random` (`Vector3.randomDirection` with a custom source). */
export function randomDirection(target: THREE.Vector3, random: Random = Math.random): THREE.Vector3 {
  const theta = random() * Math.PI * 2;
  const u = random() * 2 - 1;
  const c = Math.sqrt(1 - u * u);
  return target.set(c * Math.cos(theta), u, c * Math.sin(theta));
}

/** Random unit direction at least `minAngle` radians away from `avoid`. */
export function randomDirectionAwayFrom(
  avoid: THREE.Vector3,
  minAngle: number,
  target = new THREE.Vector3(),
  random: Random = Math.random,
): THREE.Vector3 {
  do randomDirection(target, random);
  while (target.angleTo(avoid) < minAngle);
  return target;
}

/**
 * Walks `distance` along the great circle set by `position` and its tangent heading `forward`
 * (both updated in place). Writes the applied rotation to `rotation` and returns it.
 */
export function walkOnSphere(
  position: THREE.Vector3,
  forward: THREE.Vector3,
  distance: number,
  radius: number,
  rotation: THREE.Quaternion,
): THREE.Quaternion {
  scratchAxis.crossVectors(scratchUp.copy(position).normalize(), forward).normalize();
  rotation.setFromAxisAngle(scratchAxis, distance / radius);
  position.applyQuaternion(rotation);
  forward.applyQuaternion(rotation);
  return rotation;
}

/** Turns the tangent heading `forward` around `up` toward `desired` (unit), by at most `maxAngle` radians. */
export function turnTowards(
  forward: THREE.Vector3,
  desired: THREE.Vector3,
  up: THREE.Vector3,
  maxAngle: number,
): void {
  const angle = forward.angleTo(desired);
  if (angle < 1e-4) return;
  const sign = Math.sign(scratchAxis.crossVectors(forward, desired).dot(up)) || 1;
  forward.applyAxisAngle(up, sign * Math.min(angle, maxAngle));
}

/** Pushes a circle of `radius` at `position` out of `blocker`; returns whether they overlapped. */
export function pushOutOfCircle(position: THREE.Vector3, radius: number, blocker: Circle): boolean {
  const minDistance = radius + blocker.radius;
  scratchOffset.copy(position).sub(blocker.position);
  const distance = scratchOffset.length();
  if (distance >= minDistance || distance < 1e-6) return false;
  position.copy(blocker.position).addScaledVector(scratchOffset, minDistance / distance);
  return true;
}

/** Pushes a circle out of every blocker it overlaps; returns whether it hit any. */
export function pushOutOfCircles(position: THREE.Vector3, radius: number, blockers: readonly Circle[]): boolean {
  let hit = false;
  for (const blocker of blockers) hit = pushOutOfCircle(position, radius, blocker) || hit;
  return hit;
}
