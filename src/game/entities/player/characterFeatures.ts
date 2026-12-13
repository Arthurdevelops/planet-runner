import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { CharacterLook } from "@/game/character/appearance";
import { createClayMaterial } from "@/game/rendering/clayMaterial";

const TAU = Math.PI * 2;
/** Radius of the figurine's head (see CharacterRig). */
const HEAD = 0.3;

/** The parts of the figurine the features are modeled on, in the body frame (+Y up, +Z front). */
export interface FigureParts {
  readonly body: THREE.Group;
  readonly head: THREE.Mesh;
  readonly torso: THREE.Mesh;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
}

/**
 * Models what a character chose at its creation on its figurine: body shape, hair, facial hair and the cut
 * of its base clothes (the colors are set by the rig's materials). Returns the top of the hair, which a hat
 * hides (`CharacterRig.dress`); long hair, a ponytail or a bob still show under it.
 */
export function modelFeatures(look: CharacterLook, parts: FigureParts, config = GAME_CONFIG.appearance): THREE.Group {
  const hairMaterial = createClayMaterial({ color: look.hairColor, roughness: 0.75 });
  const shirt = createClayMaterial({ color: look.shirtColor });

  // Hair and beard are modeled around the head's center.
  const head = new THREE.Group();
  head.position.copy(parts.head.position);
  parts.body.add(head);
  const crown = new THREE.Group();
  head.add(crown);
  modelHair(look, hairMaterial, crown, head);
  modelFacialHair(look, hairMaterial, head);

  if (look.body === "feminine") {
    // Slimmer shoulders and waist, lashes over the eyes and rosy cheeks.
    parts.torso.scale.set(0.88, 1, 0.9);
    const lash = new THREE.BoxGeometry(0.075, 0.018, 0.02);
    const dark = createClayMaterial({ color: 0x1c1512 });
    const blush = createClayMaterial({ color: config.blushColor, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(lash, dark);
      mesh.position.set(side * 0.1, 0.1, 0.255);
      mesh.rotation.z = side * -0.25;
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8).scale(1, 0.6, 0.3), blush);
      cheek.position.set(side * 0.17, -0.04, 0.235);
      cheek.rotation.y = side * 0.6;
      head.add(mesh, cheek);
    }
  }

  // Short sleeves over the shoulders, then the cut's lower part.
  for (const arm of [parts.leftArm, parts.rightArm]) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.1, 4, 12), shirt);
    sleeve.position.y = -0.1;
    arm.add(sleeve);
  }
  if (look.outfit === "tunic") {
    // A flared hem down to the hips, and a leather belt.
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.37, 0.3, 24, 1, true), shirt);
    hem.position.y = 0.76;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 28).rotateX(Math.PI / 2), createClayMaterial({ color: config.beltColor }));
    belt.position.y = 0.9;
    parts.body.add(hem, belt);
  } else if (look.outfit === "dress") {
    // A long skirt flaring down to the knees.
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.46, 0.56, 28, 1, true), shirt);
    skirt.position.y = 0.64;
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.025, 6, 32).rotateX(Math.PI / 2), shirt);
    hem.position.y = 0.36;
    parts.body.add(skirt, hem);
  }
  // Open shells (hair, hems): their inside shows through the openings.
  for (const material of [shirt, hairMaterial]) material.side = THREE.DoubleSide;
  return crown;
}

/**
 * A band of a sphere around the head, `theta` radians down from the top, leaving a `gap` (radians around the
 * vertical) open over the face.
 */
function shell(radius: number, theta: readonly [number, number], gap = 0): THREE.SphereGeometry {
  // Three's spheres run phi from -X; the face (+Z) is at phi = π / 2.
  return new THREE.SphereGeometry(radius, 28, 14, Math.PI / 2 + gap / 2, TAU - gap, theta[0], theta[1] - theta[0]);
}

/** A band of a sphere over the face only, `width` radians around the vertical, `theta` down from the top. */
function mask(radius: number, theta: readonly [number, number], width: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, 20, 10, Math.PI / 2 - width / 2, width, theta[0], theta[1] - theta[0]);
}

function modelHair(look: CharacterLook, material: THREE.Material, crown: THREE.Group, head: THREE.Group): void {
  if (look.hair === "shaved") return;
  // The cap: the top half of the head, tipped back so it clears the forehead.
  const cap = new THREE.Mesh(shell(HEAD * 1.06, [0, Math.PI * 0.5]), material);
  cap.rotation.x = -0.32;
  crown.add(cap);

  switch (look.hair) {
    case "spiky":
      for (let i = 0; i < 9; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), material);
        const yaw = (i / 9) * TAU;
        const tilt = 0.55 + (i % 2) * 0.25;
        const direction = new THREE.Vector3(Math.sin(tilt) * Math.sin(yaw), Math.cos(tilt), Math.sin(tilt) * Math.cos(yaw) - 0.35).normalize();
        spike.position.copy(direction).multiplyScalar(HEAD * 1.02);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        crown.add(spike);
      }
      break;
    case "bun": {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), material);
      bun.position.set(0, 0.25, -0.17);
      crown.add(bun);
      break;
    }
    case "bob":
    case "long": {
      // Down the sides and the back, the face left open.
      const sides = new THREE.Mesh(shell(HEAD * 1.1, [Math.PI * 0.28, Math.PI * 0.66], 2.1), material);
      head.add(sides);
      if (look.hair === "long") {
        const curtain = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 6, 14).scale(1.45, 1, 0.55), material);
        curtain.position.set(0, -0.32, -0.19);
        curtain.rotation.x = 0.12;
        head.add(curtain);
      }
      break;
    }
    case "ponytail": {
      const tie = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), material);
      tie.position.set(0, 0.06, -0.31);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.3, 6, 10), material);
      tail.position.set(0, -0.15, -0.38);
      tail.rotation.x = 0.35;
      head.add(tie, tail);
      break;
    }
    case "short":
      break;
  }
}

function modelFacialHair(look: CharacterLook, material: THREE.Material, head: THREE.Group): void {
  if (look.facialHair === "none") return;
  // Under the nose, a little curled up at both ends.
  for (const side of [-1, 1]) {
    const whisker = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.07, 4, 8), material);
    whisker.position.set(side * 0.05, -0.085, 0.285);
    whisker.rotation.z = side * 1.25;
    head.add(whisker);
  }
  if (look.facialHair === "goatee") {
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), material);
    goatee.position.set(0, -0.26, 0.2);
    goatee.rotation.x = Math.PI - 0.5;
    head.add(goatee);
  } else if (look.facialHair === "beard") {
    // The lower face, from ear to ear, and a rounded tuft under the chin.
    const beard = new THREE.Mesh(mask(HEAD * 1.07, [Math.PI * 0.6, Math.PI * 0.95], 2.6), material);
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10).scale(1.2, 1, 0.8), material);
    tuft.position.set(0, -0.27, 0.15);
    head.add(beard, tuft);
  }
}
