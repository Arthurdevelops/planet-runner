import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { curvedHorn } from "@/game/rendering/shapes";
import type { CosmeticId } from "./catalog";
import type { ItemModel } from "./models";

/**
 * Cosmetic items, each modeled in the frame of the character socket it is worn in (+Z front, +X the
 * character's left), so it fits the figurine of `CharacterRig`:
 * - head: origin at the head's center (head radius 0.3; the eyes are at y 0.06, z 0.26: keep them clear);
 * - torso: the body's frame (torso from y 0.61 to 1.59, radius 0.3; shoulders at x ±0.42, y 1.36);
 * - back: origin at the top of the shoulders (y 1.5 in the body), the cape hanging down behind;
 * - feet: one boot, the right one (the rig mirrors it onto the left foot), origin at the center of the shoe
 *   (half-size 0.14 × 0.084 × 0.2, toe toward +Z); the leg rises from (0, 0, -0.05) along +Y, radius 0.12.
 */
export const OUTFIT_BUILDERS: Record<CosmeticId, () => ItemModel> = {
  beanie: createBeanie,
  wolfHood: createWolfHood,
  wizardHat: createWizardHat,
  goblinHornHelm: createGoblinHornHelm,
  warriorHelmet: createWarriorHelmet,
  tuskHelm: createTuskHelm,
  crown: createCrown,
  runeCrown: createRuneCrown,
  furVest: createFurVest,
  rangerTunic: createRangerTunic,
  orcBrigandine: createOrcBrigandine,
  mageRobe: createMageRobe,
  warriorArmor: createWarriorArmor,
  mossCuirass: createMossCuirass,
  warlordArmor: createWarlordArmor,
  wolfCape: createWolfCape,
  heroCape: createHeroCape,
  wargCape: createWargCape,
  warBanner: createWarBanner,
  wargEyeCape: createWargEyeCape,
  runeWings: createRuneWings,
  leatherSandals: createLeatherSandals,
  rangerBoots: createRangerBoots,
  goblinSlippers: createGoblinSlippers,
  wargBoots: createWargBoots,
  mossBoots: createMossBoots,
  warlordGreaves: createWarlordGreaves,
  runeBoots: createRuneBoots,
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

/** Lit from within: runes, magic gems and eyes. */
function glowing(color: number, intensity = 0.9): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.25, clearcoat: 1 });
}

/** Rough cut stone, its facets showing. */
function stone(color: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, flatShading: true });
}

/** Ivory, for horns, tusks and fangs. */
function ivory(color: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, roughness: 0.45, clearcoat: 0.6 });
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

/** The wolf's head worn as a hood: furry dome, snout over the forehead, yellow eyes, fangs, ears and a neck flap. */
function createWolfHood(config = GAME_CONFIG.cosmetics.wolfHood): ItemModel {
  const object = new THREE.Group();
  const fur = cloth(config.color);
  const pale = createClayMaterial({ color: config.furColor });
  const shell = new THREE.Mesh(dome(0.34).scale(1, 1.05, 1.1), fur);
  shell.position.set(0, 0.08, -0.02);
  const rim = ring(0.335, 0.05, 0.1, pale);
  const flap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10).scale(1.2, 1, 0.6), fur);
  flap.position.set(0, -0.08, -0.25);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10).scale(0.75, 0.55, 1.2), pale);
  snout.position.set(0, 0.32, 0.22);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), createClayMaterial({ color: 0x2a2320 }));
  nose.position.set(0, 0.34, 0.37);
  object.add(shell, rim, flap, snout, nose);
  const eye = glowing(config.eyeColor, 0.5);
  const fang = ivory(0xf4eedf);
  const earGeometry = new THREE.ConeGeometry(0.075, 0.17, 10);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeometry, fur);
    ear.position.set(side * 0.17, 0.44, -0.02);
    ear.rotation.z = -side * 0.3;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), eye);
    glint.position.set(side * 0.09, 0.39, 0.25);
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 8).rotateX(Math.PI), fang);
    tooth.position.set(side * 0.05, 0.22, 0.34);
    object.add(ear, glint, tooth);
  }
  return { object };
}

/** Boiled leather cap with two crooked goblin horns and two long green ears drooping on the sides. */
function createGoblinHornHelm(config = GAME_CONFIG.cosmetics.goblinHornHelm): ItemModel {
  const object = new THREE.Group();
  const leather = createClayMaterial({ color: config.color, roughness: 0.85, side: THREE.DoubleSide });
  const cap = new THREE.Mesh(dome(0.33), leather);
  cap.position.y = 0.1;
  object.add(cap, ring(0.33, 0.035, 0.1, leather));
  const horn = ivory(config.hornColor);
  const skin = createClayMaterial({ color: config.earColor });
  const earGeometry = new THREE.ConeGeometry(0.08, 0.32, 12).scale(1, 1, 0.35);
  for (const side of [-1, 1]) {
    const spike = curvedHorn(horn, 0.05, 0.3, side * -0.45, 3);
    spike.position.set(side * 0.14, 0.36, 0.08);
    spike.rotation.set(0.25, 0, side * -0.35);
    const ear = new THREE.Mesh(earGeometry, skin);
    ear.position.set(side * 0.38, 0.02, -0.02);
    ear.rotation.z = side * -1.9; // pointing out and a little down
    object.add(spike, ear);
  }
  return { object };
}

/** Iron helm with cheek guards, two orc tusks curling up from them and a crest of dark hair. */
function createTuskHelm(config = GAME_CONFIG.cosmetics.tuskHelm): ItemModel {
  const object = new THREE.Group();
  const iron = metal(config.color);
  const shell = new THREE.Mesh(dome(0.34), iron);
  shell.position.y = 0.08;
  object.add(shell, ring(0.34, 0.03, 0.08, iron));
  const tusk = ivory(config.tuskColor);
  const guardGeometry = new THREE.BoxGeometry(0.06, 0.2, 0.18);
  for (const side of [-1, 1]) {
    const guard = new THREE.Mesh(guardGeometry, iron);
    guard.position.set(side * 0.31, -0.02, 0.06);
    const spike = curvedHorn(tusk, 0.045, 0.32, side * 0.35, 3);
    spike.position.set(side * 0.31, -0.08, 0.16);
    spike.rotation.set(0.35, 0, side * -0.2);
    object.add(guard, spike);
  }
  const hair = createClayMaterial({ color: config.hairColor });
  const strand = new THREE.CapsuleGeometry(0.035, 0.14, 4, 8);
  for (let i = 0; i < 6; i++) {
    const angle = -0.75 + i * 0.32; // from the front of the dome over to the back
    const mesh = new THREE.Mesh(strand, hair);
    mesh.position.set(0, 0.08 + Math.cos(angle) * 0.36, Math.sin(angle) * 0.36);
    mesh.rotation.x = angle;
    object.add(mesh);
  }
  return { object };
}

/** A band of carved golem stone, standing shards on top, glowing runes and a rune gem in front. */
function createRuneCrown(config = GAME_CONFIG.cosmetics.runeCrown): ItemModel {
  const object = new THREE.Group();
  const rock = stone(config.color);
  const rune = glowing(config.runeColor, 1.1);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.25, 0.14, 8, 1, true), createClayMaterial({ color: config.color, flatShading: true, side: THREE.DoubleSide }));
  band.position.y = 0.24;
  object.add(band, ring(0.262, 0.012, 0.31, rune), ring(0.252, 0.012, 0.17, rune));
  const shard = new THREE.OctahedronGeometry(0.06, 0).scale(0.8, 2, 0.8);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU;
    const mesh = new THREE.Mesh(shard, rock);
    mesh.position.set(Math.sin(angle) * 0.25, 0.38, Math.cos(angle) * 0.25);
    mesh.rotation.z = Math.sin(angle) * -0.25;
    mesh.rotation.x = Math.cos(angle) * 0.25;
    object.add(mesh);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0).scale(1, 1.3, 0.6), glowing(config.gemColor, 1.3));
  gem.position.set(0, 0.24, 0.27);
  object.add(gem);
  return { object };
}

/** Wolf-pelt vest: furry body, thick pale collar, fur on the shoulders and a leather belt with toggles. */
function createFurVest(config = GAME_CONFIG.cosmetics.furVest): ItemModel {
  const object = new THREE.Group();
  const fur = cloth(config.color);
  const pale = createClayMaterial({ color: config.furColor });
  const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.3, 8, 20), fur);
  vest.position.y = 1.1;
  const strap = createClayMaterial({ color: config.strapColor, roughness: 0.9 });
  object.add(vest, ring(0.23, 0.09, 1.5, pale), ring(0.33, 0.04, 0.82, strap));
  const shoulder = dome(0.17).scale(1.1, 0.8, 1.1);
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(shoulder, pale);
    pad.position.set(side * 0.41, 1.36, 0);
    object.add(pad);
  }
  const toggle = new THREE.CapsuleGeometry(0.018, 0.06, 4, 8).rotateZ(Math.PI / 2);
  for (const y of [1.0, 1.15, 1.3]) {
    const mesh = new THREE.Mesh(toggle, ivory(0xf0e6cf));
    mesh.position.set(0, y, 0.335);
    object.add(mesh);
  }
  return { object };
}

/** Padded brigandine studded with iron, orc-hair fringes on the shoulders and a necklace of wolf fangs. */
function createOrcBrigandine(config = GAME_CONFIG.cosmetics.orcBrigandine): ItemModel {
  const object = new THREE.Group();
  const leather = cloth(config.color);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.325, 0.3, 8, 20), leather);
  body.position.y = 1.1;
  object.add(body, ring(0.33, 0.045, 0.84, createClayMaterial({ color: 0x3a2a1e, roughness: 0.9 })));
  const studMaterial = metal(config.studColor);
  const stud = new THREE.SphereGeometry(0.022, 8, 6);
  for (const y of [0.98, 1.12, 1.26]) {
    for (let i = -2; i <= 2; i++) {
      const angle = i * 0.32 + (y === 1.12 ? 0.16 : 0);
      const mesh = new THREE.Mesh(stud, studMaterial);
      mesh.position.set(Math.sin(angle) * 0.335, y, Math.cos(angle) * 0.335);
      object.add(mesh);
    }
  }
  const hair = createClayMaterial({ color: config.hairColor });
  const strand = new THREE.CapsuleGeometry(0.025, 0.16, 4, 8).translate(0, -0.08, 0);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(strand, hair);
      mesh.position.set(side * (0.33 + i * 0.03), 1.44 - i * 0.02, -0.1 + i * 0.05);
      mesh.rotation.z = side * 0.35;
      object.add(mesh);
    }
  }
  // The necklace hangs over the chest, its fangs pointing down.
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 6, 32), createClayMaterial({ color: 0x3a2a1e }));
  cord.rotation.x = Math.PI / 2 - 0.35;
  cord.position.set(0, 1.47, 0.03);
  const fang = ivory(config.fangColor);
  const fangGeometry = new THREE.ConeGeometry(0.022, 0.08, 8).rotateX(Math.PI);
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.3;
    const mesh = new THREE.Mesh(fangGeometry, fang);
    mesh.position.set(Math.sin(angle) * 0.27, 1.4 - Math.abs(i) * 0.02, 0.24 + Math.cos(angle) * 0.07);
    object.add(mesh);
  }
  object.add(cord);
  return { object };
}

/** Plates of troll hide crossed by two straps, with moss growing on the shoulders and the chest. */
function createMossCuirass(config = GAME_CONFIG.cosmetics.mossCuirass): ItemModel {
  const object = new THREE.Group();
  const hide = createClayMaterial({ color: config.color, roughness: 0.75, clearcoat: 0.3 });
  const plate = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.3, 8, 20), hide);
  plate.position.y = 1.12;
  object.add(plate);
  const strap = createClayMaterial({ color: config.strapColor, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.025, 8, 40).scale(1.4, 1, 1), strap);
    loop.rotation.x = Math.PI / 2;
    const cross = new THREE.Group().add(loop);
    cross.position.y = 1.1;
    cross.rotation.z = side * 0.75;
    object.add(cross);
  }
  const moss = createClayMaterial({ color: config.mossColor });
  const lump = new THREE.SphereGeometry(0.07, 10, 8).scale(1, 0.55, 1);
  // [x, y, z, scale]: clumps on both shoulders and over the heart.
  const clumps = [
    [0.36, 1.45, 0.02, 1.2],
    [0.42, 1.4, -0.08, 0.9],
    [-0.36, 1.46, -0.04, 1.1],
    [-0.3, 1.47, 0.08, 0.8],
    [0.14, 1.3, 0.31, 1],
    [0.2, 1.22, 0.29, 0.7],
    [-0.12, 0.95, 0.32, 0.8],
  ] as const;
  for (const [x, y, z, scale] of clumps) {
    const mesh = new THREE.Mesh(lump, moss);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    mesh.lookAt(x * 4, y, z * 4); // flat against the body
    mesh.rotateX(Math.PI / 2);
    object.add(mesh);
  }
  return { object };
}

/** Black plate with blood-red skirts, tusked pauldrons and the warlord's golden sigil over the heart. */
function createWarlordArmor(config = GAME_CONFIG.cosmetics.warlordArmor): ItemModel {
  const object = new THREE.Group();
  const plateMaterial = metal(config.color);
  const plate = new THREE.Mesh(new THREE.CapsuleGeometry(0.335, 0.3, 8, 20).scale(1, 1, 1.04), plateMaterial);
  plate.position.y = 1.12;
  const red = cloth(config.trimColor);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.26, 24, 1, true), red);
  skirt.position.y = 0.68;
  const gold = gilded(config.sigilColor);
  const sigil = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 20).rotateX(Math.PI / 2), gold);
  sigil.position.set(0.12, 1.25, 0.335);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), glowing(0xc8323c, 0.7));
  gem.position.set(0.12, 1.25, 0.36);
  object.add(plate, skirt, ring(0.34, 0.045, 0.84, red), sigil, gem);
  const pauldronGeometry = dome(0.19).scale(1.15, 0.8, 1.15);
  const tusk = ivory(config.tuskColor);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(pauldronGeometry, plateMaterial);
    pauldron.position.set(side * 0.42, 1.37, 0);
    pauldron.add(ring(0.21, 0.022, 0, red));
    const spike = curvedHorn(tusk, 0.04, 0.26, side * 0.4, 3);
    spike.position.set(side * 0.06, 0.08, 0);
    spike.rotation.z = side * -0.5;
    pauldron.add(spike);
    object.add(pauldron);
  }
  return { object };
}

/** Thick dark warg mane: shaggy collar, ragged tufts along the hem and two iron clasps. */
function createWargCape(config = GAME_CONFIG.cosmetics.wargCape): ItemModel {
  const object = new THREE.Group();
  const fur = cloth(config.color);
  const shaggy = createClayMaterial({ color: config.furColor });
  const collar = ring(0.3, 0.1, 0, shaggy, Math.PI);
  collar.rotation.x = -Math.PI / 2;
  object.add(createCape(fur), collar);
  const tuft = new THREE.ConeGeometry(0.05, 0.16, 8).rotateX(Math.PI);
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI / 2 + ((i + 0.5) / 9) * Math.PI; // around the back half, like the cape
    const mesh = new THREE.Mesh(tuft, i % 2 ? shaggy : fur);
    mesh.position.set(Math.sin(angle) * 0.44, -1.05 - (i % 2) * 0.03, Math.cos(angle) * 0.44);
    object.add(mesh);
  }
  const iron = metal(config.claspColor);
  const claspGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.025, 12).rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(claspGeometry, iron);
    clasp.position.set(side * 0.29, -0.03, 0.06);
    object.add(clasp);
  }
  return { object };
}

/** The warlord's banner on a pole strapped to the back: swallow-tailed cloth, golden emblem, goblin horns on top. */
function createWarBanner(config = GAME_CONFIG.cosmetics.warBanner): ItemModel {
  const object = new THREE.Group();
  const wood = createClayMaterial({ color: config.poleColor, roughness: 0.85 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.7, 10), wood);
  pole.position.set(0, 0.15, -0.34);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 8).rotateZ(Math.PI / 2), wood);
  bar.position.set(0, 0.88, -0.36);
  const strap = ring(0.32, 0.03, -0.25, createClayMaterial({ color: 0x3a2a1e, roughness: 0.9 }));
  strap.scale.set(1, 1.2, 1);
  object.add(pole, bar, strap);

  const shape = new THREE.Shape()
    .moveTo(-0.28, 0)
    .lineTo(0.28, 0)
    .lineTo(0.28, -0.72)
    .lineTo(0, -0.52)
    .lineTo(-0.28, -0.72)
    .closePath();
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape), cloth(config.clothColor));
  flag.position.set(0, 0.86, -0.39);
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), createClayMaterial({ color: config.emblemColor, roughness: 0.3, metalness: 0.45, side: THREE.DoubleSide }));
  emblem.position.set(0, 0.56, -0.395);
  object.add(flag, emblem);

  const horn = ivory(config.hornColor);
  for (const side of [-1, 1]) {
    const spike = curvedHorn(horn, 0.035, 0.2, side * -0.5, 3);
    spike.position.set(side * 0.03, 1.0, -0.34);
    spike.rotation.z = side * -0.4;
    object.add(spike);
  }
  return { object };
}

/** Night-blue cape with an amber hem and a great warg eye embroidered in the middle of the back. */
function createWargEyeCape(config = GAME_CONFIG.cosmetics.wargEyeCape): ItemModel {
  const object = new THREE.Group();
  const fabric = cloth(config.color);
  const trim = gilded(config.trimColor);
  const collar = ring(0.31, 0.04, 0, trim, Math.PI);
  collar.rotation.x = -Math.PI / 2;
  const hem = ring(0.44, 0.025, -1, trim, Math.PI);
  hem.rotation.x = -Math.PI / 2;
  object.add(createCape(fabric), collar, hem);
  // On the cape's surface at that height (radius between 0.31 and 0.44), facing backward.
  const eye = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10).scale(1.5, 0.75, 0.25), createClayMaterial({ color: 0xf6efe4 }));
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10).scale(1, 1, 0.35), glowing(config.eyeColor, 0.8));
  iris.position.z = -0.012;
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8).scale(0.4, 1.3, 0.3), createClayMaterial({ color: 0x1a1414 }));
  pupil.position.z = -0.03;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 28).scale(1.55, 0.8, 1), trim);
  eye.add(white, iris, pupil, frame);
  eye.position.set(0, -0.5, -0.385);
  object.add(eye);
  return { object };
}

/** Two wings of carved stone, veined with glowing runes, around the troll's heart still beating between the shoulders. */
function createRuneWings(config = GAME_CONFIG.cosmetics.runeWings): ItemModel {
  const object = new THREE.Group();
  const rock = stone(config.color);
  const rune = glowing(config.runeColor, 1.1);
  // [length, height, rise]: the feathers of a wing, from the top one down.
  const feathers = [
    [0.62, 0.13, 0.12],
    [0.52, 0.12, -0.02],
    [0.4, 0.11, -0.15],
  ] as const;
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    for (const [length, height, rise] of feathers) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(length, height, 0.05).translate(length / 2, 0, 0), rock);
      feather.position.y = rise;
      feather.rotation.z = rise * 1.6;
      const vein = new THREE.Mesh(new THREE.BoxGeometry(length * 0.8, 0.018, 0.02).translate(length * 0.45, 0, 0), rune);
      vein.position.z = -0.03;
      feather.add(vein);
      wing.add(feather);
    }
    wing.position.set(side * 0.1, -0.22, -0.32);
    wing.rotation.set(0, side * 0.35, 0.35);
    wing.scale.x = side; // mirrored on the right
    object.add(wing);
  }
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12).scale(1, 1.15, 0.8), glowing(config.coreColor, 0.6));
  heart.position.set(0, -0.25, -0.33);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 24), rune);
  band.position.copy(heart.position);
  object.add(heart, band);
  return { object };
}

/** Where the leg rises from the shoe, in the feet socket. */
const SHIN_Z = -0.05;

/**
 * A boot: a sole-to-ankle shell over the base shoe, and a shaft `height` high around the shin (none: a sandal).
 * `flare` widens the top of the shaft.
 */
function boot(material: THREE.Material, height: number, flare = 1): THREE.Group {
  const object = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 12).scale(1, 0.62, 1.42), material);
  object.add(foot);
  if (height > 0) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.135 * flare, 0.14, height, 16).translate(0, height / 2, 0), material);
    shaft.position.z = SHIN_Z;
    object.add(shaft);
  }
  return object;
}

/** A thick ring around the shin at `y`: a cuff, a strap. */
function shinRing(radius: number, tube: number, y: number, material: THREE.Material): THREE.Mesh {
  const mesh = ring(radius, tube, y, material);
  mesh.position.z = SHIN_Z;
  return mesh;
}

/** A sole under the foot, a strap across the toes and another around the ankle. */
function createLeatherSandals(config = GAME_CONFIG.cosmetics.leatherSandals): ItemModel {
  const object = new THREE.Group();
  const leather = createClayMaterial({ color: config.color, roughness: 0.85 });
  const strap = createClayMaterial({ color: config.strapColor, roughness: 0.85 });
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 18).scale(1, 1, 1.45), leather);
  sole.position.y = -0.07;
  const toes = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 20, Math.PI), strap);
  toes.position.set(0, -0.03, 0.08);
  toes.rotation.x = -0.2;
  object.add(sole, toes, shinRing(0.13, 0.02, 0.1, strap));
  return { object };
}

/** Supple green leather up the calf, a brown cuff studded with a wolf's fang. */
function createRangerBoots(config = GAME_CONFIG.cosmetics.rangerBoots): ItemModel {
  const object = boot(createClayMaterial({ color: config.color, roughness: 0.8 }), 0.26);
  const cuff = createClayMaterial({ color: config.cuffColor, roughness: 0.85 });
  object.add(shinRing(0.145, 0.035, 0.25, cuff));
  const fang = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 8), ivory(config.fangColor));
  fang.position.set(-0.13, 0.2, SHIN_Z + 0.04);
  fang.rotation.z = Math.PI;
  object.add(fang);
  return { object };
}

/** Low slippers with long toes curling up, a little bell on each tip. */
function createGoblinSlippers(config = GAME_CONFIG.cosmetics.goblinSlippers): ItemModel {
  const object = boot(cloth(config.color), 0.06);
  const tip = curvedHorn(cloth(config.color), 0.06, 0.2, 0.9, 4);
  tip.position.set(0, 0, 0.17);
  tip.rotation.x = Math.PI / 2;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), gilded(config.tipColor));
  bell.position.set(0, 0.13, 0.3);
  object.add(tip, bell);
  return { object };
}

/** Dark fur boots with a shaggy cuff and an amber warg eye on the side. */
function createWargBoots(config = GAME_CONFIG.cosmetics.wargBoots): ItemModel {
  const object = boot(createClayMaterial({ color: config.color, roughness: 0.9 }), 0.3, 1.1);
  const fur = createClayMaterial({ color: config.furColor, roughness: 1, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 6), fur);
    tuft.position.set(Math.cos(angle) * 0.16, 0.3, SHIN_Z + Math.sin(angle) * 0.16);
    tuft.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5);
    object.add(tuft);
  }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8).scale(1, 0.7, 0.5), glowing(config.eyeColor, 0.7));
  eye.position.set(-0.15, 0.15, SHIN_Z);
  object.add(eye);
  return { object };
}

/** Grey troll-hide boots, clumps of moss growing on the toes and the cuff. */
function createMossBoots(config = GAME_CONFIG.cosmetics.mossBoots): ItemModel {
  const object = boot(createClayMaterial({ color: config.color, roughness: 0.9 }), 0.22);
  const moss = createClayMaterial({ color: config.mossColor, roughness: 1, flatShading: true });
  const clumps = [
    [0.05, 0.06, 0.12, 0.05],
    [-0.06, 0.05, 0.1, 0.04],
    [0.1, 0.24, SHIN_Z, 0.05],
    [-0.09, 0.23, SHIN_Z + 0.05, 0.045],
    [0, 0.25, SHIN_Z - 0.12, 0.05],
  ] as const;
  for (const [x, y, z, size] of clumps) {
    const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), moss);
    clump.position.set(x, y, z);
    object.add(clump);
  }
  return { object };
}

/** Black plate greaves: a pointed knee guard edged in red, the warlord's golden sigil on the shin. */
function createWarlordGreaves(config = GAME_CONFIG.cosmetics.warlordGreaves): ItemModel {
  const plate = metal(config.color);
  const object = boot(plate, 0.34);
  const trim = metal(config.trimColor);
  object.add(shinRing(0.145, 0.025, 0.06, trim), shinRing(0.145, 0.025, 0.33, trim));
  const guard = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), plate);
  guard.position.set(0, 0.4, SHIN_Z + 0.1);
  guard.rotation.x = 0.3;
  const sigil = new THREE.Mesh(new THREE.CircleGeometry(0.04, 6), gilded(config.sigilColor));
  sigil.position.set(0, 0.2, SHIN_Z + 0.143);
  object.add(guard, sigil);
  return { object };
}

/** Carved stone boots, glowing runes up the shin and around the sole. */
function createRuneBoots(config = GAME_CONFIG.cosmetics.runeBoots): ItemModel {
  const object = boot(stone(config.color), 0.28);
  const rune = glowing(config.runeColor, 1.1);
  object.add(shinRing(0.142, 0.012, 0.12, rune), shinRing(0.142, 0.012, 0.22, rune));
  const sole = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 6, 28).scale(1, 1.42, 1), rune);
  sole.rotation.x = Math.PI / 2;
  sole.position.y = -0.05;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), rune);
  gem.position.set(0, 0.17, SHIN_Z + 0.15);
  object.add(sole, gem);
  return { object };
}
