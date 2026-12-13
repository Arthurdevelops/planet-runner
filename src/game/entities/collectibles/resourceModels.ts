import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { curvedHorn } from "@/game/rendering/shapes";
import { RESOURCES, type ResourceId, type ResourceShape } from "@/game/items/resources";

/** Builds the drops of one kind: copies of a template sharing its geometries and materials. */
export interface DropModelFactory {
  create(): THREE.Group;
  /** Resting height of the model's origin above the ground. */
  readonly altitude: number;
  /** Shared by every copy; released once no drop of the kind is left. */
  readonly resources: readonly { dispose(): void }[];
}

/** Model of a resource drop, from its shape and color; origin at its center, +Y up. */
export function createResourceModelFactory(id: ResourceId, config = GAME_CONFIG.loot): DropModelFactory {
  const { shape, color } = RESOURCES[id];
  const [template, altitude] = BUILDERS[shape](color, config);
  return fromTemplate(template, altitude);
}

/** Wraps a template: shadows on, its geometries and materials collected for disposal. */
export function fromTemplate(template: THREE.Object3D, altitude: number): DropModelFactory {
  const resources = new Set<{ dispose(): void }>();
  template.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    resources.add(mesh.geometry);
    for (const material of [mesh.material].flat()) resources.add(material);
  });
  const create = () => new THREE.Group().add(template.clone());
  return { create, altitude, resources: [...resources] };
}

const TAU = Math.PI * 2;
type Builder = (color: number, config: typeof GAME_CONFIG.loot) => [THREE.Object3D, number];

const BUILDERS: Readonly<Record<ResourceShape, Builder>> = {
  pelt: createPelt,
  ear: createEar,
  fang: createFang,
  horn: (color) => [lying(curvedHorn(createClayMaterial({ color, clearcoat: 0.3 }), 0.07, 0.42, 0.42, 3), -1.25), 0.22],
  tuft: createTuft,
  tusk: (color) => [lying(curvedHorn(createClayMaterial({ color, roughness: 0.45, clearcoat: 0.6 }), 0.075, 0.56, 0.24, 4), -1.3), 0.22],
  eye: createEye,
  banner: createBanner,
  moss: createMoss,
  shard: createShard,
  sigil: createSigil,
  heart: createHeart,
  core: createCore,
};

/** Shiny material lit from within, for the magical resources. */
function glowing(color: number, intensity: number): THREE.MeshPhysicalMaterial {
  return createClayMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.25, clearcoat: 1 });
}

/** Tips a model over on its side, centered on the origin. */
function lying(object: THREE.Object3D, tilt: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(object);
  object.position.sub(box.getCenter(new THREE.Vector3()));
  const group = new THREE.Group().add(object);
  group.rotation.z = tilt;
  return group;
}

/** Flat clay hide: body, four leg flaps, a tail and a pale belly stripe. */
function createPelt(color: number, config: typeof GAME_CONFIG.loot): [THREE.Object3D, number] {
  const fur = createClayMaterial({ color });
  const belly = createClayMaterial({ color: config.peltBellyColor });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 10).scale(1, 0.16, 1.35), fur));
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8).scale(1, 0.2, 2), belly);
  stripe.position.y = 0.015;
  group.add(stripe);
  const flap = new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.35, 1.7);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const leg = new THREE.Mesh(flap, fur);
      leg.position.set(x * 0.22, -0.005, z * 0.2);
      leg.rotation.y = x * z * 0.9;
      group.add(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8).rotateX(Math.PI / 2).scale(1, 0.5, 1), fur);
  tail.position.z = -0.38;
  group.add(tail);
  return [group, 0.18];
}

/** Pointed goblin ear, a darker hollow inside, leaning back. */
function createEar(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const skin = createClayMaterial({ color });
  const inner = createClayMaterial({ color: new THREE.Color(color).multiplyScalar(0.6).getHex() });
  const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 14).scale(1, 1, 0.3), skin);
  const hollow = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 12).scale(1, 1, 0.3), inner);
  hollow.position.set(0, -0.04, 0.025);
  const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8).scale(1, 0.8, 0.45), skin);
  lobe.position.y = -0.2;
  group.add(ear, hollow, lobe);
  group.rotation.set(-1.1, 0, 0.3);
  return [group, 0.22];
}

/** Curved ivory fang with its dark root. */
function createFang(color: number): [THREE.Object3D, number] {
  const ivory = createClayMaterial({ color, roughness: 0.4, clearcoat: 0.7 });
  const fang = curvedHorn(ivory, 0.065, 0.34, 0.35, 3);
  const root = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 8).scale(1, 0.6, 1), createClayMaterial({ color: 0x8a5a4a }));
  fang.add(root);
  return [lying(fang, -1.2), 0.2];
}

/** A lock of hair tied by a leather band, fanning out. */
function createTuft(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const hair = createClayMaterial({ color });
  const lighter = createClayMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.25).getHex() });
  const strand = new THREE.CapsuleGeometry(0.026, 0.3, 4, 8).translate(0, 0.17, 0);
  for (let i = 0; i < 7; i++) {
    const mesh = new THREE.Mesh(strand, i % 2 ? lighter : hair);
    mesh.rotation.set(Math.sin(i * 2.3) * 0.25, 0, (i - 3) * 0.17);
    group.add(mesh);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.022, 8, 16).rotateX(Math.PI / 2), createClayMaterial({ color: 0x6b4226 }));
  band.position.y = 0.03;
  group.add(band);
  return [lying(group, -1.15), 0.18];
}

/** A glowing eyeball: white, the iris of its color and a slit pupil, looking up. */
function createEye(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const white = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), createClayMaterial({ color: 0xf6efe4, clearcoat: 1, roughness: 0.2 }));
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.153, 20, 8, 0, TAU, 0, 0.55).rotateX(Math.PI / 2), glowing(color, 0.6));
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 6, 0, TAU, 0, 0.3).rotateX(Math.PI / 2).scale(0.35, 1, 1),
    createClayMaterial({ color: 0x1a1414, roughness: 0.2 }),
  );
  group.add(white, iris, pupil);
  group.rotation.x = -0.5;
  return [group, 0.2];
}

/** A swallow-tailed scrap of war banner on a broken pole, with its golden emblem. */
function createBanner(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const shape = new THREE.Shape()
    .moveTo(-0.17, 0.2)
    .lineTo(0.17, 0.2)
    .lineTo(0.17, -0.2)
    .lineTo(0.1, -0.12)
    .lineTo(0.02, -0.21)
    .lineTo(-0.05, -0.1)
    .lineTo(-0.17, -0.2)
    .closePath();
  const cloth = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01),
    createClayMaterial({ color }),
  );
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 16).rotateX(Math.PI / 2), glowing(0xffc145, 0.2));
  emblem.position.y = 0.04;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 8).rotateZ(Math.PI / 2), createClayMaterial({ color: 0x5c3a24 }));
  pole.position.y = 0.21;
  group.add(cloth, emblem, pole);
  group.rotation.x = -0.9;
  return [group, 0.2];
}

/** A soft clump of troll moss in two greens. */
function createMoss(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const dark = createClayMaterial({ color });
  const light = createClayMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xf4ffb0), 0.3).getHex() });
  const lump = new THREE.SphereGeometry(0.1, 12, 8).scale(1, 0.6, 1);
  // [x, y, z, scale]
  const lumps = [
    [0, 0.03, 0, 1.3],
    [0.13, 0, 0.04, 0.9],
    [-0.12, 0, 0.06, 1],
    [0.04, 0, -0.13, 0.95],
    [-0.06, 0.07, -0.06, 0.8],
    [0.07, 0.08, 0.07, 0.7],
  ] as const;
  lumps.forEach(([x, y, z, scale], i) => {
    const mesh = new THREE.Mesh(lump, i % 2 ? light : dark);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    group.add(mesh);
  });
  return [group, 0.1];
}

/** A long glowing crystal flanked by two smaller ones. */
function createShard(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const crystal = glowing(color, 0.9);
  const geometry = new THREE.OctahedronGeometry(0.1, 0).scale(0.7, 2, 0.7);
  const main = new THREE.Mesh(geometry, crystal);
  const left = new THREE.Mesh(geometry, crystal);
  left.scale.setScalar(0.55);
  left.position.set(-0.1, -0.08, 0.02);
  left.rotation.z = 0.6;
  const right = new THREE.Mesh(geometry, crystal);
  right.scale.setScalar(0.45);
  right.position.set(0.09, -0.1, -0.03);
  right.rotation.z = -0.7;
  group.add(main, left, right);
  return [group, 0.3];
}

/** The warlord's golden insignia: a spiked disc with a blood-red gem at its heart. */
function createSigil(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const gold = createClayMaterial({ color, roughness: 0.3, metalness: 0.5, clearcoat: 0.8 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 24).rotateX(Math.PI / 2), gold);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 28), gold);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0).scale(1, 1.3, 0.7), glowing(0xc8323c, 0.7));
  gem.position.z = 0.03;
  group.add(disc, rim, gem);
  const spike = new THREE.ConeGeometry(0.035, 0.1, 8).translate(0, 0.19, 0);
  for (let i = 0; i < 6; i++) {
    const mesh = new THREE.Mesh(spike, gold);
    mesh.rotation.z = (i / 6) * TAU;
    group.add(mesh);
  }
  group.rotation.x = -0.6;
  return [group, 0.28];
}

/** A glossy heart: two lobes, a point and a stub of artery. */
function createHeart(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const flesh = createClayMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.3, clearcoat: 1 });
  const lobe = new THREE.SphereGeometry(0.1, 16, 12);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(lobe, flesh);
    mesh.position.set(side * 0.07, 0.04, 0);
    group.add(mesh);
  }
  const point = new THREE.Mesh(new THREE.ConeGeometry(0.155, 0.2, 16).rotateZ(Math.PI), flesh);
  point.position.y = -0.1;
  const artery = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.1, 10), createClayMaterial({ color: 0x9a3a52 }));
  artery.position.set(0.03, 0.15, 0);
  artery.rotation.z = -0.3;
  group.add(point, artery);
  return [group, 0.26];
}

/** The golem's heart: a faceted stone wrapped in two glowing rune rings. */
function createCore(color: number): [THREE.Object3D, number] {
  const group = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), createClayMaterial({ color: 0x8a8494, flatShading: true }));
  const rune = glowing(color, 1.2);
  const band = new THREE.TorusGeometry(0.165, 0.014, 6, 30);
  const first = new THREE.Mesh(band, rune);
  first.rotation.x = Math.PI / 2.4;
  const second = new THREE.Mesh(band, rune);
  second.rotation.y = Math.PI / 2;
  second.rotation.x = 0.4;
  group.add(stone, first, second);
  return [group, 0.3];
}
