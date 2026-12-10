import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { easeOutBounce } from "@/math/easing";
import type { EnemyRig } from "./Enemy";

type GolemConfig = typeof GAME_CONFIG.enemies.golem;

/** Geometries and materials shared by every golem. */
export interface GolemParts {
  readonly scale: number;
  readonly stone: THREE.Material;
  readonly darkStone: THREE.Material;
  readonly moss: THREE.Material;
  /** Glowing runes: eyes, chest core and the marks on the forearms. */
  readonly rune: THREE.Material;
  /** Swapped onto every part for a split second when struck. */
  readonly flash: THREE.Material;
  readonly torso: THREE.BufferGeometry;
  readonly head: THREE.BufferGeometry;
  readonly shoulder: THREE.BufferGeometry;
  readonly upperArm: THREE.BufferGeometry;
  readonly forearm: THREE.BufferGeometry;
  readonly fist: THREE.BufferGeometry;
  readonly thigh: THREE.BufferGeometry;
  readonly foot: THREE.BufferGeometry;
  readonly eye: THREE.BufferGeometry;
  readonly core: THREE.BufferGeometry;
  /** Glowing marks carved into each forearm. */
  readonly marks: THREE.BufferGeometry;
  readonly mossPatch: THREE.BufferGeometry;
}

export function createGolemParts(config: GolemConfig = GAME_CONFIG.enemies.golem): GolemParts {
  return {
    scale: config.scale,
    stone: createClayMaterial({ color: config.stoneColor, roughness: 0.92 }),
    darkStone: createClayMaterial({ color: config.darkStoneColor, roughness: 0.95 }),
    moss: createClayMaterial({ color: config.mossColor }),
    rune: createClayMaterial({
      color: config.runeColor,
      emissive: config.runeColor,
      emissiveIntensity: 1.2,
      roughness: 0.25,
      clearcoat: 1,
    }),
    flash: createClayMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }),
    torso: createBoulder(0.46, 1).scale(1.25, 1, 0.9),
    head: createBoulder(0.22, 2).scale(1.1, 0.9, 1),
    shoulder: createBoulder(0.24, 3),
    upperArm: createBoulder(0.17, 4).scale(1, 1.3, 1).translate(0, -0.26, 0),
    forearm: createBoulder(0.21, 5).scale(1, 1.25, 1).translate(0, -0.62, 0),
    fist: createBoulder(0.27, 6).translate(0, -0.98, 0.02),
    thigh: createBoulder(0.21, 7).scale(1, 1.2, 1).translate(0, -0.2, 0),
    foot: createBoulder(0.24, 8).scale(1.05, 0.6, 1.35).translate(0, -0.57, 0.06),
    eye: new THREE.SphereGeometry(0.045, 10, 8).scale(1.4, 0.7, 1),
    core: new THREE.IcosahedronGeometry(0.11, 1),
    marks: createMarks(),
    mossPatch: new THREE.SphereGeometry(0.16, 12, 8).scale(1, 0.35, 1),
  };
}

/**
 * Lumpy stone: a sphere pushed in and out by a few fixed waves, so every boulder of the golem has its own
 * shape (`seed`). Vertices are merged so the clay stays smoothly shaded.
 */
function createBoulder(radius: number, seed: number): THREE.BufferGeometry {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(radius, 3).deleteAttribute("normal").deleteAttribute("uv"));
  const position = geometry.getAttribute("position");
  const vertex = new THREE.Vector3();
  const direction = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    const { x, y, z } = direction.copy(vertex).normalize();
    const bump =
      0.1 * Math.sin(3.1 * x + seed * 1.7) * Math.cos(2.7 * y + seed) +
      0.07 * Math.sin(4.3 * z + seed * 2.3) +
      0.05 * Math.cos(5.9 * (x + y) + seed * 0.7);
    vertex.multiplyScalar(1 + bump);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Three short glowing strokes, like runes carved into the stone (on the forearm's front). */
function createMarks(): THREE.BufferGeometry {
  const strokes = [
    new THREE.BoxGeometry(0.03, 0.16, 0.03).translate(0, -0.6, 0.24),
    new THREE.BoxGeometry(0.12, 0.03, 0.03).translate(0, -0.56, 0.24),
    new THREE.BoxGeometry(0.03, 0.09, 0.03).rotateZ(0.7).translate(0.04, -0.68, 0.23),
  ];
  const merged = mergeGeometries(strokes);
  for (const stroke of strokes) stroke.dispose();
  return merged;
}

/** Arm pose: `arm` is the shoulder pitch (the arm hangs along -Y; negative raises it forward, then up). */
interface FistPose {
  arm: number;
  lean: number;
  crouch: number;
}

/** Both fists come up over the head, then slam down in front. */
const POSES: Readonly<Record<"rest" | "windup" | "attack", FistPose>> = {
  rest: { arm: -0.1, lean: 0, crouch: 0 },
  windup: { arm: -2.9, lean: -0.3, crouch: 0 },
  attack: { arm: -0.75, lean: 0.5, crouch: 0.2 },
};

const HIP_Y = 0.72;
const HIP_X = 0.3;
const SHOULDER_Y = 1.42;
const SHOULDER_X = 0.62;
/** Seconds of the recoil when struck: a golem barely rocks. */
const RECOIL_DURATION = 0.25;
/** Fractions of the death animation: fallen to its knees by KNEEL_END, starts vanishing at VANISH_START. */
const KNEEL_END = 0.4;
const VANISH_START = 0.65;

/**
 * Procedural stone golem: lumpy boulders held together by glowing runes (eyes, a core in the chest, marks on
 * the forearms), with huge fists and stumpy legs. A heavy, swaying walk; both fists rise over its head for the
 * windup and slam the ground in front for the attack. When slain it sinks to its knees and its boulders drift apart.
 * Local +X is the creature's left (+Z its front), like the player's figurine.
 */
export class GolemRig implements EnemyRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly eyes: THREE.Mesh[] = [];
  /** Rest position of every boulder, which drift apart as the golem crumbles. */
  private readonly pieces: { readonly object: THREE.Object3D; readonly rest: THREE.Vector3 }[] = [];
  private readonly pose: FistPose = { arm: 0, lean: 0, crouch: 0 };
  private walkPhase = Math.random() * Math.PI * 2;
  private glowPhase = Math.random() * Math.PI * 2;
  private windupBlend = 0;
  private attackBlend = 0;
  private alertBlend = 0;
  private recoilTime = 0;
  private flashTime = 0;
  /** Death animation progress, 0 (alive) to 1 (vanished). */
  private death = 0;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(private readonly parts: GolemParts) {
    const torso = new THREE.Mesh(parts.torso, parts.stone);
    torso.position.y = 1.12;
    const core = new THREE.Mesh(parts.core, parts.rune);
    core.position.set(0, 1.16, 0.38);
    const belly = new THREE.Mesh(parts.shoulder, parts.darkStone);
    belly.position.set(0, 0.8, 0.05);
    belly.scale.set(1.3, 0.9, 1.1);
    const moss = new THREE.Mesh(parts.mossPatch, parts.moss);
    moss.position.set(-0.22, 1.5, -0.05);
    moss.rotation.z = 0.35;
    this.body.add(torso, core, belly, moss);

    this.head.position.set(0, 1.62, 0.16);
    const head = new THREE.Mesh(parts.head, parts.darkStone);
    this.head.add(head);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(parts.eye, parts.rune);
      eye.position.set(side * 0.08, 0.02, 0.2);
      eye.rotation.z = side * -0.25; // a frown
      this.eyes.push(eye);
      this.head.add(eye);
    }
    this.body.add(this.head);

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(parts.shoulder, parts.stone);
      shoulder.position.set(side * SHOULDER_X, SHOULDER_Y + 0.06, 0);
      this.body.add(shoulder);
    }
    const shoulderMoss = new THREE.Mesh(parts.mossPatch, parts.moss);
    shoulderMoss.position.set(SHOULDER_X, SHOULDER_Y + 0.26, 0);
    shoulderMoss.scale.setScalar(0.8);
    this.body.add(shoulderMoss);

    this.leftLeg = this.addLeg(HIP_X);
    this.rightLeg = this.addLeg(-HIP_X);
    this.leftArm = this.addArm(SHOULDER_X);
    this.rightArm = this.addArm(-SHOULDER_X);

    for (const child of this.body.children) this.pieces.push({ object: child, rest: child.position.clone() });
    this.body.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      this.meshes.push(mesh);
      this.materials.push(mesh.material as THREE.Material);
    });
    this.root.add(this.body);
    this.root.scale.setScalar(parts.scale);
  }

  hurt(flashDuration: number): void {
    this.recoilTime = RECOIL_DURATION;
    this.flashTime = flashDuration;
  }

  setDeath(progress: number): void {
    this.death = progress;
  }

  animate(dt: number, run: number, speed: number, windup: boolean, attack: boolean, alert: boolean): void {
    const { damp, lerp } = THREE.MathUtils;
    const { pose } = this;
    this.walkPhase += dt * (3 + speed * 1.5);
    this.glowPhase += dt * (alert ? 6 : 2);
    this.windupBlend = damp(this.windupBlend, windup ? 1 : 0, 6, dt);
    this.attackBlend = damp(this.attackBlend, attack ? 1 : 0, 18, dt);
    this.alertBlend = damp(this.alertBlend, alert ? 1 : 0, 4, dt);

    pose.arm = lerp(POSES.rest.arm, POSES.windup.arm, this.windupBlend);
    pose.lean = lerp(POSES.rest.lean, POSES.windup.lean, this.windupBlend);
    pose.crouch = lerp(POSES.rest.crouch, POSES.windup.crouch, this.windupBlend);
    pose.arm = lerp(pose.arm, POSES.attack.arm, this.attackBlend);
    pose.lean = lerp(pose.lean, POSES.attack.lean, this.attackBlend);
    pose.crouch = lerp(pose.crouch, POSES.attack.crouch, this.attackBlend);
    const busy = Math.max(this.windupBlend, this.attackBlend);

    // Heavy steps: short strides, the whole body rolling from one foot to the other.
    const stride = Math.sin(this.walkPhase) * 0.5 * run;
    this.leftLeg.rotation.x = stride;
    this.rightLeg.rotation.x = -stride;
    const armSwing = stride * 0.6 * (1 - busy);
    this.leftArm.rotation.x = pose.arm - armSwing - 0.25 * this.alertBlend * (1 - busy);
    this.rightArm.rotation.x = pose.arm + armSwing - 0.25 * this.alertBlend * (1 - busy);
    this.leftArm.rotation.z = 0.12 + 0.2 * this.windupBlend;
    this.rightArm.rotation.z = -0.12 - 0.2 * this.windupBlend;

    this.recoilTime = Math.max(0, this.recoilTime - dt);
    const recoil = Math.sin((this.recoilTime / RECOIL_DURATION) * Math.PI);
    this.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.05 * run - pose.crouch;
    this.body.rotation.z = Math.sin(this.walkPhase) * 0.06 * run;
    this.body.rotation.x = 0.06 + 0.06 * run + pose.lean - 0.12 * recoil;
    this.head.rotation.x = -0.1 * busy - 0.2 * recoil;
    // The runes breathe slowly, and flicker faster while it hunts.
    const glow = 1 + Math.sin(this.glowPhase) * 0.15;
    for (const eye of this.eyes) eye.scale.set(glow, glow, 1);

    this.flashTime = Math.max(0, this.flashTime - dt);
    const flashing = this.flashTime > 0;
    for (let i = 0; i < this.meshes.length; i++) {
      this.meshes[i].material = flashing ? this.parts.flash : this.materials[i];
    }

    this.animateDeath();
  }

  /** Sinks to its knees, its runes go out, then its boulders drift apart while it shrinks away. */
  private animateDeath(): void {
    const d = this.death;
    if (d <= 0) return;
    const { lerp } = THREE.MathUtils;
    const kneel = easeOutBounce(Math.min(1, d / KNEEL_END));
    this.body.position.y -= 0.45 * kneel;
    this.body.rotation.x = lerp(this.body.rotation.x, 0.45, kneel);
    this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, -1.3, kneel);
    this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, -1.3, kneel);
    this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, 0.3, kneel);
    this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, 0.3, kneel);
    for (const eye of this.eyes) eye.scale.setScalar(1 - kneel);
    const vanish = Math.max(0, (d - VANISH_START) / (1 - VANISH_START));
    const drift = 1 + 0.35 * vanish;
    for (const { object, rest } of this.pieces) object.position.set(rest.x * drift, rest.y, rest.z * drift);
    this.root.scale.setScalar(this.parts.scale * (1 - vanish * vanish));
  }

  private addLeg(x: number): THREE.Group {
    const { parts } = this;
    const pivot = new THREE.Group();
    pivot.position.set(x, HIP_Y, 0);
    pivot.add(new THREE.Mesh(parts.thigh, parts.stone), new THREE.Mesh(parts.foot, parts.darkStone));
    this.body.add(pivot);
    return pivot;
  }

  private addArm(x: number): THREE.Group {
    const { parts } = this;
    const pivot = new THREE.Group();
    pivot.position.set(x, SHOULDER_Y, 0);
    pivot.add(
      new THREE.Mesh(parts.upperArm, parts.darkStone),
      new THREE.Mesh(parts.forearm, parts.stone),
      new THREE.Mesh(parts.marks, parts.rune),
      new THREE.Mesh(parts.fist, parts.stone),
    );
    this.body.add(pivot);
    return pivot;
  }
}
