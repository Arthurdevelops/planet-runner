import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import type { CosmeticId } from "./catalog";
import type { ItemModel } from "./models";

/**
 * Cosmetic items, each modeled in the frame of the character socket it is worn in (+Z front, +X the
 * character's left), so it fits the figurine of `CharacterRig`:
 * - head: origin at the head's center (head radius 0.3; the eyes are at y 0.06, z 0.26: keep them clear);
 * - torso: the body's frame (torso from y 0.61 to 1.59, radius 0.3; shoulders at x ±0.42, y 1.36);
 * - back: origin at the top of the shoulders (y 1.5 in the body), the cape hanging down behind.
 */
export const OUTFIT_BUILDERS: Record<CosmeticId, () => ItemModel> = {
  wizardHat: createWizardHat,
  warriorHelmet: createWarriorHelmet,
  beanie: createBeanie,
  crown: createCrown,
  warriorArmor: createWarriorArmor,
  mageRobe: createMageRobe,
  rangerTunic: createRangerTunic,
  heroCape: createHeroCape,
  wolfCape: createWolfCape,
};

const TAU = Math.PI * 2;

/** Polished metal, for helmets and armor plates. */
function metal(color: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, roughness: 0.35, metalness: 0.55, clearcoat: 0.8, side: THREE.DoubleSide });
}

/** Shiny gold trim. */
function gilded(color: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, roughness: 0.3, metalness: 0.45, clearcoat: 0.8, side: THREE.DoubleSide });
}

/** Soft cloth, seen from both sides (open shapes: brims, capes, robes). */
function cloth(color: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, side: THREE.DoubleSide });
}

/** Horizontal ring around the vertical axis, at height `y`. */
function ring(radius: number, tube: number, y: number, material: THREE.Material, arc = TAU): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 32, arc), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/** Upper half of a sphere (a dome), open at the bottom. */
function dome(radius: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, 28, 14, 0, TAU, 0, Math.PI / 2);
}

/** Wide brim, tall pointed crown whose tip flops backward, golden band and a few stars. */
function createWizardHat(config = GAME_CONFIG.cosmetics.wizardHat): ItemModel {
  const object = new THREE.Group();
  const felt = cloth(config.color);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 32), felt);
  brim.position.y = 0.16;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.4, 24), felt);
  crown.position.y = 0.36;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.38, 24).translate(0, 0.19, 0), felt);
  tip.position.y = 0.56;
  tip.rotation.x = -0.55;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.268, 0.07, 24), gilded(config.bandColor));
  band.position.y = 0.215;
  object.add(brim, crown, tip, band);

  const star = createClayMaterial({
    color: config.starColor,
    roughness: 0.3,
    metalness: 0.4,
    emissive: config.starColor,
    emissiveIntensity: 0.35,
  });
  const starGeometry = new THREE.OctahedronGeometry(0.04, 0);
  // [angle around the crown (0 = front), height above the brim]
  for (const [angle, height] of [[0.4, 0.22], [-0.9, 0.31], [2.6, 0.27], [4.1, 0.15]] as const) {
    const radius = 0.27 - 0.3 * height + 0.012;
    const mesh = new THREE.Mesh(starGeometry, star);
    mesh.position.set(Math.sin(angle) * radius, 0.16 + height, Math.cos(angle) * radius);
    mesh.rotation.set(angle, angle * 2, 0);
    object.add(mesh);
  }
  return { object };
}

/** Rounded metal helmet with a rim, a nose guard and two curved ivory horns. */
function createWarriorHelmet(config = GAME_CONFIG.cosmetics.warriorHelmet): ItemModel {
  const object = new THREE.Group();
  const steel = metal(config.color);
  const shell = new THREE.Mesh(dome(0.33), steel);
  shell.position.y = 0.1;
  const rim = ring(0.33, 0.032, 0.1, steel);
  const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.035), steel);
  nasal.position.set(0, 0.06, 0.34);
  object.add(shell, rim, nasal);

  const ivory = createClayMaterial({ color: config.hornColor, roughness: 0.55, clearcoat: 0.4 });
  const baseGeometry = new THREE.CylinderGeometry(0.042, 0.068, 0.2, 12).translate(0, 0.1, 0);
  const tipGeometry = new THREE.ConeGeometry(0.042, 0.18, 12).translate(0, 0.09, 0);
  for (const side of [-1, 1]) {
    // Out to the side, then curving up.
    const horn = new THREE.Mesh(baseGeometry, ivory);
    horn.position.set(side * 0.28, 0.24, 0);
    horn.rotation.z = -side * 1.15;
    const tip = new THREE.Mesh(tipGeometry, ivory);
    tip.position.y = 0.19;
    tip.rotation.z = side * 0.85;
    horn.add(tip);
    object.add(horn);
  }
  return { object };
}

/** Knitted beanie: folded rim, a stripe and a fluffy pompom. */
function createBeanie(config = GAME_CONFIG.cosmetics.beanie): ItemModel {
  const object = new THREE.Group();
  const shell = new THREE.Mesh(dome(0.32), cloth(config.color));
  shell.position.y = 0.13;
  const wool = createClayMaterial({ color: config.rimColor });
  const rim = ring(0.318, 0.055, 0.15, wool);
  const stripe = ring(0.278, 0.022, 0.29, wool);
  const pompom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), wool);
  pompom.position.y = 0.5;
  object.add(shell, rim, stripe, pompom);
  return { object };
}

/** Golden band with six points topped with beads, and pink gems set in front. */
function createCrown(config = GAME_CONFIG.cosmetics.crown): ItemModel {
  const object = new THREE.Group();
  const gold = gilded(config.color);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.235, 0.13, 28, 1, true), gold);
  band.position.y = 0.24;
  object.add(band);

  const pointGeometry = new THREE.ConeGeometry(0.045, 0.13, 10);
  const beadGeometry = new THREE.SphereGeometry(0.026, 10, 8);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU;
    const point = new THREE.Mesh(pointGeometry, gold);
    point.position.set(Math.sin(angle) * 0.245, 0.37, Math.cos(angle) * 0.245);
    const bead = new THREE.Mesh(beadGeometry, gold);
    bead.position.y = 0.075;
    point.add(bead);
    object.add(point);
  }

  const gem = createClayMaterial({
    color: config.gemColor,
    roughness: 0.3,
    clearcoat: 1,
    emissive: config.gemColor,
    emissiveIntensity: 0.25,
  });
  const gemGeometry = new THREE.SphereGeometry(0.036, 12, 8).scale(1, 1, 0.6);
  for (const angle of [-0.65, 0, 0.65]) {
    const mesh = new THREE.Mesh(gemGeometry, gem);
    mesh.position.set(Math.sin(angle) * 0.252, 0.24, Math.cos(angle) * 0.252);
    mesh.rotation.y = angle;
    object.add(mesh);
  }
  return { object };
}

/** Metal breastplate, rounded pauldrons with golden trim, leather belt and a golden emblem. */
function createWarriorArmor(config = GAME_CONFIG.cosmetics.warriorArmor): ItemModel {
  const object = new THREE.Group();
  const steel = metal(config.color);
  const gold = gilded(config.emblemColor);
  const plate = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.3, 8, 20).scale(1, 1, 1.04), steel);
  plate.position.y = 1.12;
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 20).rotateX(Math.PI / 2), gold);
  emblem.position.set(0, 1.2, 0.345);
  const belt = ring(0.335, 0.045, 0.86, createClayMaterial({ color: config.beltColor, roughness: 0.9 }));
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.03), gold);
  buckle.position.set(0, 0.86, 0.375);
  object.add(plate, emblem, belt, buckle);

  const pauldronGeometry = dome(0.17).scale(1.1, 0.75, 1.1);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeometry, steel);
    pauldron.position.set(side * 0.42, 1.37, 0);
    const trim = ring(0.187, 0.022, 0, gold);
    pauldron.add(trim);
    object.add(pauldron);
  }
  return { object };
}

/** Long flared robe down to the shins, golden collar, belt and hem. */
function createMageRobe(config = GAME_CONFIG.cosmetics.mageRobe): ItemModel {
  const object = new THREE.Group();
  // Profile from the neck down: [radius, height].
  const profile = [
    [0.2, 1.6],
    [0.3, 1.5],
    [0.33, 1.3],
    [0.34, 1.05],
    [0.37, 0.8],
    [0.44, 0.45],
    [0.48, 0.3],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  const robe = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), cloth(config.color));
  const gold = gilded(config.trimColor);
  object.add(robe, ring(0.25, 0.05, 1.54, gold), ring(0.348, 0.035, 1.0, gold), ring(0.478, 0.03, 0.3, gold));
  return { object };
}

/** Leather tunic with flaps over the hips, a belt, a baldric across the chest and a hood on the shoulders. */
function createRangerTunic(config = GAME_CONFIG.cosmetics.rangerTunic): ItemModel {
  const object = new THREE.Group();
  const leather = cloth(config.color);
  const tunic = new THREE.Mesh(new THREE.CapsuleGeometry(0.315, 0.32, 8, 20), leather);
  tunic.position.y = 1.08;
  const flaps = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.18, 24, 1, true), leather);
  flaps.position.y = 0.66;
  const strap = createClayMaterial({ color: config.strapColor, roughness: 0.9 });
  const belt = ring(0.325, 0.04, 0.8, strap);
  // An ellipse around the torso, tilted from the left shoulder down to the right hip.
  const baldric = new THREE.Group();
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.026, 8, 40).scale(1.4, 1, 1), strap);
  loop.rotation.x = Math.PI / 2;
  baldric.add(loop);
  baldric.position.y = 1.1;
  baldric.rotation.z = -0.75;
  const hoodMaterial = cloth(config.hoodColor);
  const collar = ring(0.22, 0.075, 1.5, hoodMaterial);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(1.2, 0.8, 0.7), hoodMaterial);
  hood.position.set(0, 1.5, -0.25);
  object.add(tunic, flaps, belt, baldric, collar, hood);
  return { object };
}

/** Half a flared cylinder hanging behind the shoulders, from the socket down. */
function createCape(material: THREE.Material): THREE.Mesh {
  const height = 1;
  return new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.44, height, 20, 1, true, Math.PI / 2, Math.PI).translate(0, -height / 2, 0),
    material,
  );
}

/** Bright red cape, rolled collar and two golden clasps. */
function createHeroCape(config = GAME_CONFIG.cosmetics.heroCape): ItemModel {
  const object = new THREE.Group();
  const fabric = cloth(config.color);
  // The collar follows the cape's top edge, around the back.
  const collar = ring(0.31, 0.04, 0, fabric, Math.PI);
  collar.rotation.x = -Math.PI / 2;
  object.add(createCape(fabric), collar);
  const gold = gilded(config.claspColor);
  const claspGeometry = new THREE.SphereGeometry(0.045, 12, 8);
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(claspGeometry, gold);
    clasp.position.set(side * 0.29, -0.03, 0.05);
    object.add(clasp);
  }
  return { object };
}

/** Grey wolf-fur cape with a thick pale collar and two little ears at the back. */
function createWolfCape(config = GAME_CONFIG.cosmetics.wolfCape): ItemModel {
  const object = new THREE.Group();
  const fur = cloth(config.color);
  const collar = ring(0.3, 0.08, 0, createClayMaterial({ color: config.furColor }), Math.PI);
  collar.rotation.x = -Math.PI / 2;
  object.add(createCape(fur), collar);
  const earGeometry = new THREE.ConeGeometry(0.055, 0.12, 10);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeometry, fur);
    ear.position.set(side * 0.12, 0.1, -0.3);
    ear.rotation.z = -side * 0.25;
    object.add(ear);
  }
  return { object };
}
