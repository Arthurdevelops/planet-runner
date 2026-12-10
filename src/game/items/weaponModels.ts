import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import type { ItemModel } from "./models";

/**
 * Models of the weapons bought with monster orbs (the crossbow is next to the bow, in `models.ts`).
 * Like every weapon: origin in the middle of the grip, blade (or head) along +Y; blades lie in the XY plane,
 * edges along ±X, like the sword's.
 */
type WeaponBuilderId = "battleAxe" | "runeHammer" | "frostBlade" | "twinDaggers" | "mageStaff" | "chakram";

export const WEAPON_BUILDERS: Readonly<Record<WeaponBuilderId, () => ItemModel>> = {
  battleAxe: createBattleAxe,
  runeHammer: createRuneHammer,
  frostBlade: createFrostBlade,
  twinDaggers: createTwinDaggers,
  mageStaff: createMageStaff,
  chakram: createChakram,
};

/** Distance from the chakram's grip (model origin, on its rim) to the center of its ring, along +Y. */
export const CHAKRAM_CENTER = 0.27;

const LOOKS = GAME_CONFIG.weaponLooks;

function metal(color: number): THREE.Material {
  return createClayMaterial({ color, roughness: 0.3, metalness: 0.55, clearcoat: 1 });
}

/** A flat blade (or bit) extruded from `shape`, thin along Z, with rounded edges. */
function blade(shape: THREE.Shape, material: THREE.Material, thickness = 0.012): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: 10,
    }).translate(0, 0, -thickness / 2),
    material,
  );
}

/** A straight haft from `bottom` to `top` along Y. */
function haft(radius: number, bottom: number, top: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.1, top - bottom, 12).translate(0, (top + bottom) / 2, 0), material);
}

/** Double-bitted war axe on a long haft, a red leather wrap at the grip. */
function createBattleAxe(look = LOOKS.battleAxe): ItemModel {
  const object = new THREE.Group();
  const wood = createClayMaterial({ color: look.haftColor, roughness: 0.9 });
  const steel = metal(look.bladeColor);
  const head = 0.68;
  object.add(haft(0.035, -0.32, 0.86, wood));
  const wrap = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.045, 0.2, 4, 12),
    createClayMaterial({ color: look.wrapColor, roughness: 0.85 }),
  );
  // Two crescent bits, one on each side of the haft.
  for (const side of [-1, 1]) {
    const shape = new THREE.Shape()
      .moveTo(0.04, -0.07)
      .quadraticCurveTo(0.16, -0.09, 0.26, -0.22)
      .quadraticCurveTo(0.36, 0, 0.26, 0.22)
      .quadraticCurveTo(0.16, 0.09, 0.04, 0.07)
      .closePath();
    const bit = blade(shape, steel, 0.018);
    bit.scale.x = side;
    bit.position.y = head;
    object.add(bit);
  }
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), steel);
  socket.position.y = head;
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), steel);
  spike.position.y = 0.92;
  object.add(wrap, socket, spike);
  return { object };
}

/** Square-headed war hammer, carved with glowing runes on both faces and banded with steel. */
function createRuneHammer(look = LOOKS.runeHammer): ItemModel {
  const object = new THREE.Group();
  const wood = createClayMaterial({ color: look.haftColor, roughness: 0.9 });
  const stone = createClayMaterial({ color: look.headColor, roughness: 0.6, metalness: 0.3 });
  const rune = createClayMaterial({ color: look.runeColor, emissive: look.runeColor, emissiveIntensity: 1.2, roughness: 0.3 });
  object.add(haft(0.04, -0.3, 0.62, wood));
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.26), stone);
  head.position.y = 0.7;
  // Faces of the head: rounded striking caps at each end, along X.
  const capGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 16).rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(capGeometry, stone);
    cap.position.set(side * 0.25, 0.7, 0);
    object.add(cap);
  }
  // A rune on each flat side (front and back) and a glowing band around the middle.
  const strokes = [
    new THREE.BoxGeometry(0.025, 0.16, 0.012),
    new THREE.BoxGeometry(0.1, 0.025, 0.012).rotateZ(0.6).translate(0.02, 0.02, 0),
    new THREE.BoxGeometry(0.1, 0.025, 0.012).rotateZ(-0.6).translate(0.02, -0.03, 0),
  ];
  for (const side of [-1, 1]) {
    for (const stroke of strokes) {
      const mark = new THREE.Mesh(stroke, rune);
      mark.position.set(0.1 * side, 0.7, side * 0.133);
      object.add(mark);
    }
  }
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.27, 0.27), rune);
  band.position.y = 0.7;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), metal(0x8a8f99));
  collar.position.y = 0.56;
  object.add(head, band, collar);
  return { object };
}

/** Long blade of ice with a jagged crystal guard: pale, glossy and faintly glowing. */
function createFrostBlade(look = LOOKS.frostBlade): ItemModel {
  const object = new THREE.Group();
  const ice = createClayMaterial({
    color: look.bladeColor,
    emissive: look.bladeColor,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    clearcoat: 1,
  });
  const shape = new THREE.Shape()
    .moveTo(-0.055, 0)
    .lineTo(0.055, 0)
    .lineTo(0.065, 0.3)
    .lineTo(0.045, 0.34) // a notch of broken ice
    .lineTo(0.055, 0.66)
    .lineTo(0, 0.84)
    .lineTo(-0.055, 0.66)
    .lineTo(-0.065, 0.42)
    .lineTo(-0.045, 0.38)
    .closePath();
  const edge = blade(shape, ice);
  edge.position.y = 0.13;
  const crystal = createClayMaterial({ color: look.guardColor, emissive: look.guardColor, emissiveIntensity: 0.3, roughness: 0.15, clearcoat: 1 });
  const guard = new THREE.Group();
  guard.position.y = 0.11;
  for (const [x, height, tilt] of [
    [0.1, 0.16, -0.9],
    [-0.1, 0.16, 0.9],
    [0.06, 0.1, -0.4],
    [-0.06, 0.1, 0.4],
  ] as const) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.035, height, 6).translate(0, height / 2, 0), crystal);
    shard.position.x = x;
    shard.rotation.z = tilt;
    guard.add(shard);
  }
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10),
    createClayMaterial({ color: look.gripColor, roughness: 0.85 }),
  );
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), crystal);
  pommel.position.y = -0.13;
  object.add(edge, guard, grip, pommel);
  return { object };
}

/** One short dagger: leaf blade, violet crossguard, dark grip. */
function createDagger(look: typeof LOOKS.twinDaggers): THREE.Group {
  const dagger = new THREE.Group();
  const shape = new THREE.Shape()
    .moveTo(-0.04, 0)
    .lineTo(0.04, 0)
    .quadraticCurveTo(0.06, 0.18, 0, 0.36)
    .quadraticCurveTo(-0.06, 0.18, -0.04, 0)
    .closePath();
  const edge = blade(shape, metal(look.bladeColor), 0.01);
  edge.position.y = 0.09;
  const guard = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.12, 4, 8).rotateZ(Math.PI / 2),
    createClayMaterial({ color: look.guardColor, roughness: 0.4, metalness: 0.3 }),
  );
  guard.position.y = 0.08;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.14, 10),
    createClayMaterial({ color: look.gripColor, roughness: 0.9 }),
  );
  dagger.add(edge, guard, grip);
  return dagger;
}

/** A pair of daggers: the second one rides next to the first (slung on the back) until it moves to the left hand. */
function createTwinDaggers(look = LOOKS.twinDaggers): ItemModel {
  const object = createDagger(look);
  const offhand = createDagger(look);
  offhand.position.set(0.07, 0.05, 0.03);
  offhand.rotation.z = -0.25;
  object.add(offhand);
  return { object, offhand };
}

/** Gnarled wooden staff whose golden claw holds a glowing orb. */
function createMageStaff(look = LOOKS.mageStaff): ItemModel {
  const object = new THREE.Group();
  const wood = createClayMaterial({ color: look.woodColor, roughness: 0.9 });
  object.add(haft(0.035, -0.75, 0.82, wood));
  // Knots along the shaft.
  const knotGeometry = new THREE.SphereGeometry(0.05, 10, 8);
  for (const [y, x] of [[-0.4, 0.02], [0.3, -0.02], [0.6, 0.015]] as const) {
    const knot = new THREE.Mesh(knotGeometry, wood);
    knot.position.set(x, y, 0);
    knot.scale.set(1, 1.4, 1);
    object.add(knot);
  }
  const gold = createClayMaterial({ color: look.clawColor, roughness: 0.35, metalness: 0.45, clearcoat: 0.6 });
  const orbY = 0.97;
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 6).translate(0, 0.1, 0), gold);
    claw.position.set(Math.cos(angle) * 0.03, 0.82, Math.sin(angle) * 0.03);
    claw.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5);
    object.add(claw);
  }
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 18, 12),
    createClayMaterial({ color: look.orbColor, emissive: look.orbColor, emissiveIntensity: 1.1, roughness: 0.15, clearcoat: 1 }),
  );
  orb.position.y = orbY;
  object.add(orb);
  return { object };
}

/**
 * Chakram: a steel ring with spikes all around, held by a leather grip on its rim (the model's origin); the ring
 * lies in the XY plane, its center CHAKRAM_CENTER above the grip.
 */
function createChakram(config = GAME_CONFIG.chakram): ItemModel {
  const object = new THREE.Group();
  const steel = metal(config.bladeColor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(CHAKRAM_CENTER, 0.03, 10, 40).scale(1, 1, 0.6), steel);
  ring.position.y = CHAKRAM_CENTER;
  object.add(ring);
  const spikeGeometry = new THREE.ConeGeometry(0.035, 0.11, 4).scale(1, 1, 0.35).translate(0, 0.05, 0);
  for (let i = 1; i < 8; i++) {
    // No spike where the hand holds it.
    const angle = -Math.PI / 2 + (i / 8) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeometry, steel);
    spike.position.set(Math.cos(angle) * (CHAKRAM_CENTER + 0.02), CHAKRAM_CENTER + Math.sin(angle) * (CHAKRAM_CENTER + 0.02), 0);
    spike.rotation.z = angle - Math.PI / 2;
    object.add(spike);
  }
  const grip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.04, 0.1, 4, 10).rotateZ(Math.PI / 2),
    createClayMaterial({ color: config.gripColor, roughness: 0.9 }),
  );
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.045, 0),
    createClayMaterial({ color: config.gemColor, emissive: config.gemColor, emissiveIntensity: 0.6, roughness: 0.2, clearcoat: 1 }),
  );
  gem.position.y = CHAKRAM_CENTER * 2;
  object.add(grip, gem);
  return { object };
}
