import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { ITEMS, isWeapon, type ConsumableId, type ItemId, type WeaponId, type WeaponType } from "./catalog";
import { OUTFIT_BUILDERS } from "./outfitModels";
import { WEAPON_BUILDERS } from "./weaponModels";

/**
 * A buildable item's visual. Placeable items: origin on the ground, +Y up, +Z front.
 * Weapons: origin in the middle of the grip, blade along +Y (the bow: limbs along ±Y, belly toward +Z; the crossbow:
 * stock along +Z, prod along ±X).
 * Cosmetic items: in the frame of the character's socket they are worn in (see `outfitModels.ts`).
 * Consumables (potion bottles): origin in the middle of the bottle, neck along +Y.
 */
export interface ItemModel {
  readonly object: THREE.Group;
  /** Optional idle animation (flames...). */
  animate?(elapsed: number): void;
  /** Optional bowstring pull, 0 (at rest) to 1 (full draw), with or without an arrow nocked. */
  draw?(pull: number, nocked: boolean): void;
  /**
   * Paired weapons (twin daggers): the second blade, a child of `object` (both are slung on the back together)
   * until the weapon is wielded, when it moves to the left hand.
   */
  readonly offhand?: THREE.Group;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Distance from the spear's grip (model origin) to the tip of its head, along +Y. */
export const SPEAR_TIP = 0.92;
/** Length of an arrow, from its tip (model origin) back to its nock, along -Y. */
export const ARROW_LENGTH = 0.8;
/** The bow's limb tips, from the grip, along ±Y; the string at rest sits behind the grip, along -Z. */
const BOW_HALF_LENGTH = 0.55;
const BOW_STRING_REST = -0.17;
/** How far the string comes back at full draw. */
const BOW_PULL = 0.3;
/** Crossbow: the prod's middle along the stock, its half-span, and how far the string is cranked back. */
const PROD_Z = 0.4;
const PROD_HALF_SPAN = 0.42;
const PROD_SWEEP = 0.12;
const CROSSBOW_PULL = 0.24;
/** Height of the rail on top of the stock, where the bolt rests. */
const RAIL_Y = 0.065;
/** Crossbow bolts: shorter and stouter than arrows (x, y = length, z). */
export const BOLT_SCALE = new THREE.Vector3(1.4, 0.7, 1.4);

/** Colors of an arrow (or a bolt). */
interface ArrowLook {
  readonly arrowShaftColor: number;
  readonly arrowHeadColor: number;
  readonly fletchingColor: number;
}

/** Builds a fresh model with its own geometries and materials, so it can be disposed on its own. */
export function createItemModel(id: ItemId): ItemModel {
  const model = isWeapon(id) ? createWeaponModel(id) : BUILDERS[id as Exclude<ItemId, WeaponId>]();
  model.object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    // Unlit parts (flames, embers) glow: they neither cast nor receive shadows.
    if (mesh.isMesh && !(mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
      mesh.castShadow = mesh.receiveShadow = true;
    }
  });
  return model;
}

const BUILDERS: Record<Exclude<ItemId, WeaponId>, () => ItemModel> = {
  campfire: createCampfire,
  tent: createTent,
  chair: createChair,
  healthPotion: () => createPotion("healthPotion"),
  manaPotion: () => createPotion("manaPotion"),
  reshapePotion: () => createPotion("reshapePotion"),
  respecPotion: () => createPotion("respecPotion"),
  ...OUTFIT_BUILDERS,
};

/** The model of each weapon type; the weapons of a type differ by their tint. */
const WEAPON_TYPE_BUILDERS: Record<WeaponType, () => ItemModel> = {
  sword: createSword,
  spear: createSpear,
  bow: createBow,
  crossbow: createCrossbow,
  ...WEAPON_BUILDERS,
};

/** How far a weapon's tint pulls its colors, and how bright a legendary weapon glows in it. */
const TINT_STRENGTH = 0.55;
const LEGENDARY_GLOW = 0.45;

/** The model of `id`'s type, recolored toward its tint; a legendary weapon also glows in it. */
function createWeaponModel(id: WeaponId): ItemModel {
  const { type, tint, rarity } = ITEMS[id];
  const model = WEAPON_TYPE_BUILDERS[type]();
  if (tint === undefined) return model;
  const color = new THREE.Color(tint);
  const legendary = rarity === "legendary";
  // A material may be shared by several meshes: recolored once.
  const done = new Set<THREE.Material>();
  const recolor = (object: THREE.Object3D): void =>
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (done.has(material)) continue;
        done.add(material);
        const standard = material as THREE.MeshStandardMaterial;
        if (!standard.color) continue;
        standard.color.lerp(color, TINT_STRENGTH);
        // Legendary: a soft glow all over, the parts already glowing (runes, orbs) taking the tint.
        if (legendary && standard.isMeshStandardMaterial) {
          if (standard.emissive.getHex() === 0) {
            standard.emissive.copy(color);
            standard.emissiveIntensity = LEGENDARY_GLOW;
          } else standard.emissive.lerp(color, TINT_STRENGTH);
        }
      }
    });
  recolor(model.object);
  // The second dagger rides inside `object` until wielded, but may be handed apart.
  if (model.offhand && !model.offhand.parent) recolor(model.offhand);
  return model;
}

function createCampfire(): ItemModel {
  const object = new THREE.Group();

  const stone = createClayMaterial({ color: 0x8a8f99, roughness: 1 });
  const stoneGeometry = new THREE.DodecahedronGeometry(0.11, 0);
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const angle = (i / stones) * Math.PI * 2;
    const mesh = new THREE.Mesh(stoneGeometry, stone);
    mesh.position.set(Math.cos(angle) * 0.42, 0.05, Math.sin(angle) * 0.42);
    mesh.rotation.set(i, i * 2.3, 0);
    mesh.scale.set(1, 0.7, 1).multiplyScalar(0.85 + (i % 3) * 0.12);
    object.add(mesh);
  }

  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff4d00 }),
  );
  embers.position.y = 0.02;
  object.add(embers);

  // Logs leaning against each other like a teepee.
  const wood = createClayMaterial({ color: 0x6b4226, roughness: 0.9 });
  const logGeometry = new THREE.CylinderGeometry(0.045, 0.06, 0.62, 6);
  const base = new THREE.Vector3();
  const top = new THREE.Vector3();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    base.set(Math.cos(angle) * 0.27, 0, Math.sin(angle) * 0.27);
    top.set(Math.cos(angle) * 0.03, 0.5, Math.sin(angle) * 0.03);
    const log = new THREE.Mesh(logGeometry, wood);
    log.position.addVectors(base, top).multiplyScalar(0.5);
    log.quaternion.setFromUnitVectors(Y_AXIS, top.sub(base).normalize());
    object.add(log);
  }

  const outer = createFlame(0.2, 0.6, 0xff7a1a);
  const inner = createFlame(0.11, 0.4, 0xffd166);
  outer.position.y = inner.position.y = 0.04;
  object.add(outer, inner);

  return {
    object,
    animate(elapsed) {
      outer.scale.set(1 + Math.sin(elapsed * 13) * 0.08, 1 + Math.sin(elapsed * 9.3) * 0.14, 1 + Math.cos(elapsed * 11) * 0.08);
      inner.scale.set(1, 1 + Math.sin(elapsed * 15 + 1) * 0.18, 1);
      outer.rotation.y = elapsed * 1.7;
      inner.rotation.y = -elapsed * 2.3;
    },
  };
}

function createFlame(radius: number, height: number, color: number): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.ConeGeometry(radius, height, 7).translate(0, height / 2, 0),
    new THREE.MeshBasicMaterial({ color }),
  );
}

function createTent(): ItemModel {
  const object = new THREE.Group();
  const halfWidth = 0.85;
  const height = 1.25;
  const depth = 1.6;

  const shape = new THREE.Shape();
  shape.moveTo(-halfWidth, 0);
  shape.lineTo(halfWidth, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const canvas = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2),
    createClayMaterial({ color: 0xe76f51, roughness: 0.85 }),
  );

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-0.36, 0);
  doorShape.lineTo(0.36, 0);
  doorShape.lineTo(0, 0.82);
  doorShape.closePath();
  const door = new THREE.Mesh(
    new THREE.ShapeGeometry(doorShape),
    createClayMaterial({ color: 0x3a1f1a, roughness: 1 }),
  );
  door.position.z = depth / 2 + 0.005;

  const wood = createClayMaterial({ color: 0x7a4e2d, roughness: 0.9 });
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, depth + 0.3, 6).rotateX(Math.PI / 2), wood);
  ridge.position.y = height;
  const poleGeometry = new THREE.CylinderGeometry(0.03, 0.03, height + 0.12, 6).translate(0, (height + 0.12) / 2, 0);
  for (const z of [-1, 1]) {
    const pole = new THREE.Mesh(poleGeometry, wood);
    pole.position.z = z * (depth / 2 + 0.12);
    object.add(pole);
  }

  const groundSheet = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2 + 0.2, 0.03, depth + 0.5),
    createClayMaterial({ color: 0x3d405b, roughness: 1 }),
  );
  groundSheet.position.set(0, 0.015, 0.1);

  object.add(groundSheet, canvas, door, ridge);
  return { object };
}

/** A round glass bottle of colored liquid, corked, with a glint of light inside. */
function createPotion(id: ConsumableId): ItemModel {
  const object = new THREE.Group();
  const { color } = ITEMS[id];
  const glass = createClayMaterial({ color: 0xe8f4ff, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.45 });
  const liquid = createClayMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.35, clearcoat: 0.8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), glass);
  const inside = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 12, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.7), liquid);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 14), glass);
  neck.position.y = 0.16;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.06, 12), createClayMaterial({ color: 0xb07a4f, roughness: 0.9 }));
  cork.position.y = 0.23;
  object.add(body, inside, neck, cork);
  return { object };
}

function createChair(): ItemModel {
  const object = new THREE.Group();
  const fabric = createClayMaterial({ color: 0x2a9d8f, roughness: 0.8 });
  const frame = createClayMaterial({ color: 0x2b2d42, roughness: 0.4, metalness: 0.5 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.45), fabric);
  seat.position.y = 0.42;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.04), fabric);
  back.position.set(0, 0.7, -0.22);
  back.rotation.x = -0.18;

  const legGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6).translate(0, 0.21, 0);
  for (const x of [-0.23, 0.23]) {
    for (const z of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(legGeometry, frame);
      leg.position.set(x, 0, z);
      object.add(leg);
    }
    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.44), frame);
    armrest.position.set(x * 1.12, 0.6, 0);
    const support = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 6), frame);
    support.position.set(x * 1.12, 0.51, 0.19);
    object.add(armrest, support);
  }

  object.add(seat, back);
  return { object };
}

/** Chunky toy sword: rounded blade with a pointed tip, golden guard and pommel, leather grip. */
function createSword(config = GAME_CONFIG.sword): ItemModel {
  const object = new THREE.Group();
  const gold = createClayMaterial({ color: config.guardColor, roughness: 0.35, metalness: 0.4, clearcoat: 0.6 });

  const bladeShape = new THREE.Shape()
    .moveTo(-0.05, 0)
    .lineTo(0.05, 0)
    .lineTo(0.05, 0.58)
    .lineTo(0, 0.72)
    .lineTo(-0.05, 0.58)
    .closePath();
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 3,
    }).translate(0, 0.13, -0.006),
    createClayMaterial({ color: config.bladeColor, roughness: 0.28, metalness: 0.55, clearcoat: 1 }),
  );

  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 4, 10).rotateZ(Math.PI / 2), gold);
  guard.position.y = 0.11;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10),
    createClayMaterial({ color: config.gripColor, roughness: 0.9 }),
  );
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), gold);
  pommel.position.y = -0.12;

  object.add(blade, guard, grip, pommel);
  return { object };
}

/** Long, sturdy wooden spear: leaf-shaped metal head on a colored binding, rounded butt cap. Tip at SPEAR_TIP. */
function createSpear(config = GAME_CONFIG.spear): ItemModel {
  const object = new THREE.Group();
  const headLength = 0.3;
  const shaftTop = SPEAR_TIP - headLength;
  const shaftBottom = -0.78;
  const wood = createClayMaterial({ color: config.shaftColor, roughness: 0.9 });

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.048, shaftTop - shaftBottom, 12).translate(0, (shaftTop + shaftBottom) / 2, 0),
    wood,
  );
  const butt = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), wood);
  butt.position.y = shaftBottom;

  const binding = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.058, 0.09, 4, 12),
    createClayMaterial({ color: config.bindingColor, roughness: 0.8 }),
  );
  binding.position.y = shaftTop - 0.04;

  const headShape = new THREE.Shape()
    .moveTo(0, 0)
    .quadraticCurveTo(0.1, headLength * 0.35, 0, headLength)
    .quadraticCurveTo(-0.1, headLength * 0.35, 0, 0);
  const head = new THREE.Mesh(
    new THREE.ExtrudeGeometry(headShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 10,
    }).translate(0, shaftTop, -0.008),
    createClayMaterial({ color: config.headColor, roughness: 0.28, metalness: 0.55, clearcoat: 1 }),
  );

  object.add(shaft, butt, binding, head);
  return { object };
}

/** Wooden longbow with a leather grip and golden tips; the string bends back to a nock point as it is drawn. */
function createBow(config = GAME_CONFIG.bow): ItemModel {
  const object = new THREE.Group();
  // The limbs curve forward through the grip: the curve passes through the origin.
  const limbs = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, -BOW_HALF_LENGTH, BOW_STRING_REST),
        new THREE.Vector3(0, 0, -BOW_STRING_REST),
        new THREE.Vector3(0, BOW_HALF_LENGTH, BOW_STRING_REST),
      ),
      24,
      0.026,
      8,
    ),
    createClayMaterial({ color: config.limbColor, roughness: 0.85 }),
  );
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.17, 12),
    createClayMaterial({ color: config.gripColor, roughness: 0.9 }),
  );
  const gold = createClayMaterial({ color: config.tipColor, roughness: 0.35, metalness: 0.4, clearcoat: 0.6 });
  const tipGeometry = new THREE.SphereGeometry(0.036, 12, 8);
  const top = new THREE.Vector3(0, BOW_HALF_LENGTH, BOW_STRING_REST);
  const bottom = new THREE.Vector3(0, -BOW_HALF_LENGTH, BOW_STRING_REST);
  for (const end of [top, bottom]) {
    const tip = new THREE.Mesh(tipGeometry, gold);
    tip.position.copy(end);
    object.add(tip);
  }

  // Two straight halves of string meeting at the nock point; unit length, stretched by `draw`.
  const stringMaterial = createClayMaterial({ color: config.stringColor, roughness: 0.6 });
  const stringGeometry = new THREE.CylinderGeometry(0.007, 0.007, 1, 5);
  const upper = new THREE.Mesh(stringGeometry, stringMaterial);
  const lower = new THREE.Mesh(stringGeometry, stringMaterial);
  const arrow = createArrow(config);
  arrow.rotation.x = Math.PI / 2; // tip along +Z, toward the target
  arrow.position.x = 0.045; // rests against the side of the grip
  object.add(limbs, grip, upper, lower, arrow);

  const nock = new THREE.Vector3();
  const span = new THREE.Vector3();
  const stretch = (mesh: THREE.Mesh, end: THREE.Vector3) => {
    span.subVectors(end, nock);
    mesh.position.copy(nock).addScaledVector(span, 0.5);
    mesh.scale.y = span.length();
    mesh.quaternion.setFromUnitVectors(Y_AXIS, span.normalize());
  };
  const draw = (pull: number, nocked: boolean) => {
    nock.set(0, 0, BOW_STRING_REST - BOW_PULL * pull);
    stretch(upper, top);
    stretch(lower, bottom);
    arrow.visible = nocked;
    arrow.position.z = nock.z + ARROW_LENGTH;
  };
  draw(0, false);
  return { object, draw };
}

/**
 * Crossbow: a wooden stock pointing at the target (+Z) with a rail on top, a steel prod across its front, and a
 * string cranked back along the rail as it is drawn; the bolt lies on the rail, tip forward.
 */
function createCrossbow(config = GAME_CONFIG.crossbow): ItemModel {
  const object = new THREE.Group();
  const wood = createClayMaterial({ color: config.gripColor, roughness: 0.85 });
  const steel = createClayMaterial({ color: config.limbColor, roughness: 0.35, metalness: 0.55, clearcoat: 0.6 });
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.8).translate(0, RAIL_Y - 0.045, 0.06), wood);
  const butt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.2).translate(0, -0.03, -0.3), wood);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.03).translate(0, -0.03, 0.05), steel);
  const leftTip = new THREE.Vector3(PROD_HALF_SPAN, RAIL_Y, PROD_Z - PROD_SWEEP);
  const rightTip = new THREE.Vector3(-PROD_HALF_SPAN, RAIL_Y, PROD_Z - PROD_SWEEP);
  const prod = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(rightTip, new THREE.Vector3(0, RAIL_Y, PROD_Z + PROD_SWEEP), leftTip),
      20,
      0.024,
      8,
    ),
    steel,
  );
  const tipGeometry = new THREE.SphereGeometry(0.032, 10, 8);
  const tipMaterial = createClayMaterial({ color: config.tipColor, roughness: 0.35, metalness: 0.4, clearcoat: 0.6 });
  for (const end of [leftTip, rightTip]) {
    const tip = new THREE.Mesh(tipGeometry, tipMaterial);
    tip.position.copy(end);
    object.add(tip);
  }

  const stringMaterial = createClayMaterial({ color: config.stringColor, roughness: 0.6 });
  const stringGeometry = new THREE.CylinderGeometry(0.006, 0.006, 1, 5);
  const left = new THREE.Mesh(stringGeometry, stringMaterial);
  const right = new THREE.Mesh(stringGeometry, stringMaterial);
  const bolt = createArrow(config);
  bolt.rotation.x = Math.PI / 2; // tip along +Z, toward the target
  bolt.scale.copy(BOLT_SCALE);
  bolt.position.y = RAIL_Y + 0.02;
  object.add(stock, butt, trigger, prod, left, right, bolt);

  const nock = new THREE.Vector3();
  const span = new THREE.Vector3();
  const stretch = (mesh: THREE.Mesh, end: THREE.Vector3) => {
    span.subVectors(end, nock);
    mesh.position.copy(nock).addScaledVector(span, 0.5);
    mesh.scale.y = span.length();
    mesh.quaternion.setFromUnitVectors(Y_AXIS, span.normalize());
  };
  const draw = (pull: number, nocked: boolean) => {
    nock.set(0, RAIL_Y, PROD_Z - PROD_SWEEP - CROSSBOW_PULL * pull);
    stretch(left, leftTip);
    stretch(right, rightTip);
    bolt.visible = nocked;
    bolt.position.z = nock.z + ARROW_LENGTH * BOLT_SCALE.y;
  };
  draw(0, false);
  return { object, draw };
}

/** Arrow: metal head, light shaft and colored fletching. Origin at the tip, shaft along -Y. */
export function createArrow(config: ArrowLook = GAME_CONFIG.bow): THREE.Group {
  const object = new THREE.Group();
  const headLength = 0.12;
  const shaftLength = ARROW_LENGTH - headLength;
  const head = new THREE.Mesh(
    new THREE.ConeGeometry(0.034, headLength, 8).translate(0, -headLength / 2, 0),
    createClayMaterial({ color: config.arrowHeadColor, roughness: 0.3, metalness: 0.55, clearcoat: 1 }),
  );
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, shaftLength, 6).translate(0, -headLength - shaftLength / 2, 0),
    createClayMaterial({ color: config.arrowShaftColor, roughness: 0.8 }),
  );
  object.add(head, shaft);
  const feather = createClayMaterial({ color: config.fletchingColor, roughness: 0.9 });
  const featherGeometry = new THREE.BoxGeometry(0.005, 0.13, 0.045).translate(0, -ARROW_LENGTH + 0.1, 0.028);
  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(featherGeometry, feather);
    vane.rotation.y = (i / 3) * Math.PI * 2;
    object.add(vane);
  }
  return object;
}
