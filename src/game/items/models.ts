import * as THREE from "three";
import type { ItemId } from "./catalog";

/** A buildable item's visual. Origin sits on the ground, +Y is up and +Z is the front. */
export interface ItemModel {
  readonly object: THREE.Group;
  /** Optional idle animation (flames...). */
  animate?(elapsed: number): void;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/** Builds a fresh model with its own geometries and materials, so it can be disposed on its own. */
export function createItemModel(id: ItemId): ItemModel {
  const model = BUILDERS[id]();
  model.object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    // Unlit parts (flames, embers) glow: they neither cast nor receive shadows.
    if (mesh.isMesh && !(mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
      mesh.castShadow = mesh.receiveShadow = true;
    }
  });
  return model;
}

const BUILDERS: Record<ItemId, () => ItemModel> = {
  campfire: createCampfire,
  tent: createTent,
  chair: createChair,
};

function createCampfire(): ItemModel {
  const object = new THREE.Group();

  const stone = new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 1, flatShading: true });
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
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9, flatShading: true });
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
    new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.85, flatShading: true }),
  );

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-0.36, 0);
  doorShape.lineTo(0.36, 0);
  doorShape.lineTo(0, 0.82);
  doorShape.closePath();
  const door = new THREE.Mesh(
    new THREE.ShapeGeometry(doorShape),
    new THREE.MeshStandardMaterial({ color: 0x3a1f1a, roughness: 1 }),
  );
  door.position.z = depth / 2 + 0.005;

  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.9 });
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
    new THREE.MeshStandardMaterial({ color: 0x3d405b, roughness: 1 }),
  );
  groundSheet.position.set(0, 0.015, 0.1);

  object.add(groundSheet, canvas, door, ridge);
  return { object };
}

function createChair(): ItemModel {
  const object = new THREE.Group();
  const fabric = new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.8 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.4, metalness: 0.5 });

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
