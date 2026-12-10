import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { easeOutBounce } from "@/math/easing";
import type { EnemyRig } from "./Enemy";

/** The four-legged enemies: wolves on the home planet, wargs (giant black wolves) on Morgrath. */
export type WolfKind = "wolf" | "warg";

type WolfConfig = (typeof GAME_CONFIG.enemies)[WolfKind];

/** Geometries and materials shared by every wolf (or warg) of a pack. */
export interface WolfParts {
  readonly scale: number;
  readonly fur: THREE.Material;
  readonly belly: THREE.Material;
  readonly nose: THREE.Material;
  readonly eyes: THREE.Material;
  /** Swapped onto every part for a split second when the wolf is struck. */
  readonly flash: THREE.Material;
  readonly torso: THREE.BufferGeometry;
  readonly ruff: THREE.BufferGeometry;
  readonly head: THREE.BufferGeometry;
  readonly snout: THREE.BufferGeometry;
  readonly tip: THREE.BufferGeometry;
  readonly ear: THREE.BufferGeometry;
  readonly eye: THREE.BufferGeometry;
  readonly leg: THREE.BufferGeometry;
  readonly paw: THREE.BufferGeometry;
  readonly tail: THREE.BufferGeometry;
  /** Warg: a ridge of bristling fur along the spine; wolf: none. */
  readonly mane: THREE.BufferGeometry | null;
}

export function createWolfParts(kind: WolfKind, config: WolfConfig = GAME_CONFIG.enemies[kind]): WolfParts {
  return {
    scale: config.scale,
    fur: createClayMaterial({ color: config.furColor }),
    belly: createClayMaterial({ color: config.bellyColor }),
    nose: createClayMaterial({ color: config.noseColor, roughness: 0.3, clearcoat: 1 }),
    // Glossy amber beads, slightly glowing so they read in the shade of the trees.
    eyes: createClayMaterial({
      color: config.eyeColor,
      emissive: config.eyeColor,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      clearcoat: 1,
    }),
    flash: createClayMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }),
    torso: new THREE.CapsuleGeometry(0.2, 0.46, 8, 18).rotateX(Math.PI / 2).scale(1, 0.92, 1),
    ruff: new THREE.SphereGeometry(0.23, 20, 14),
    head: new THREE.SphereGeometry(0.17, 20, 14).scale(1, 0.9, 1.05),
    snout: new THREE.CapsuleGeometry(0.07, 0.12, 6, 12).rotateX(Math.PI / 2),
    tip: new THREE.SphereGeometry(0.04, 10, 8),
    ear: new THREE.ConeGeometry(0.065, 0.15, 10),
    eye: new THREE.SphereGeometry(0.03, 10, 8),
    leg: new THREE.CapsuleGeometry(0.055, 0.28, 4, 10).translate(0, -0.195, 0),
    paw: new THREE.SphereGeometry(0.065, 12, 8).scale(1, 0.6, 1.3),
    // Hangs backward (-Z) from its pivot.
    tail: new THREE.CapsuleGeometry(0.07, 0.28, 6, 12).rotateX(Math.PI / 2).translate(0, 0, -0.2),
    mane: kind === "warg" ? createMane() : null,
  };
}

/** Tufts of fur standing up along the spine, tallest at the shoulders, leaning back. */
function createMane(): THREE.BufferGeometry {
  const tufts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const height = 0.17 - 0.09 * t;
    tufts.push(
      new THREE.ConeGeometry(0.06, height, 8)
        .scale(1, 1, 0.6)
        .translate(0, height / 2, 0)
        .rotateX(-0.6)
        .translate(0, 0.17 - 0.03 * t, 0.3 - 0.5 * t),
    );
  }
  const merged = mergeGeometries(tufts);
  for (const tuft of tufts) tuft.dispose();
  return merged;
}

/** Body height of the torso center above the ground. */
const BODY_HEIGHT = 0.47;
/** Seconds of the recoil when struck. */
const RECOIL_DURATION = 0.3;
/** Fractions of the death animation: toppled over by TOPPLE_END, starts vanishing at VANISH_START. */
const TOPPLE_END = 0.35;
const VANISH_START = 0.7;

/**
 * Procedural clay wolf, about knee-high to the character (a warg is the same beast, bigger and bristling),
 * with a code-driven trot and attack poses.
 */
export class WolfRig implements EnemyRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly tail = new THREE.Group();
  /** Diagonal pairs move together (trot): front-left with back-right. */
  private readonly legsA: THREE.Group[];
  private readonly legsB: THREE.Group[];
  private readonly frontLegs: THREE.Group[];
  private readonly backLegs: THREE.Group[];
  private gaitPhase = Math.random() * Math.PI * 2;
  private wagPhase = Math.random() * Math.PI * 2;
  private crouchBlend = 0;
  private leapBlend = 0;
  private alertBlend = 0;
  private recoilTime = 0;
  private flashTime = 0;
  /** Death animation progress, 0 (alive) to 1 (vanished). */
  private death = 0;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly eyes: THREE.Mesh[] = [];

  constructor(private readonly parts: WolfParts) {
    const torso = new THREE.Mesh(parts.torso, parts.fur);
    const ruff = new THREE.Mesh(parts.ruff, parts.belly);
    ruff.position.set(0, 0.03, 0.24);
    this.body.add(torso, ruff);
    if (parts.mane) this.body.add(new THREE.Mesh(parts.mane, parts.fur));

    this.head.position.set(0, 0.2, 0.4);
    const head = new THREE.Mesh(parts.head, parts.fur);
    const snout = new THREE.Mesh(parts.snout, parts.belly);
    snout.position.set(0, -0.05, 0.17);
    const nose = new THREE.Mesh(parts.tip, parts.nose);
    nose.position.set(0, -0.03, 0.3);
    this.head.add(head, snout, nose);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(parts.ear, parts.fur);
      ear.position.set(side * 0.09, 0.15, -0.03);
      ear.rotation.z = -side * 0.25;
      const eye = new THREE.Mesh(parts.eye, parts.eyes);
      eye.position.set(side * 0.075, 0.04, 0.135);
      this.head.add(ear, eye);
      this.eyes.push(eye);
    }
    this.body.add(this.head);

    this.tail.position.set(0, 0.06, -0.4);
    this.tail.add(new THREE.Mesh(parts.tail, parts.fur));
    this.body.add(this.tail);

    const leg = (x: number, z: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, -0.08, z);
      const paw = new THREE.Mesh(parts.paw, parts.belly);
      paw.position.set(0, -0.37, 0.03);
      pivot.add(new THREE.Mesh(parts.leg, parts.fur), paw);
      this.body.add(pivot);
      return pivot;
    };
    const frontLeft = leg(-0.11, 0.24);
    const frontRight = leg(0.11, 0.24);
    const backLeft = leg(-0.11, -0.24);
    const backRight = leg(0.11, -0.24);
    this.legsA = [frontLeft, backRight];
    this.legsB = [frontRight, backLeft];
    this.frontLegs = [frontLeft, frontRight];
    this.backLegs = [backLeft, backRight];

    this.body.position.y = BODY_HEIGHT;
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

  /** Struck by the sword: white flash and a backward recoil. */
  hurt(flashDuration: number): void {
    this.recoilTime = RECOIL_DURATION;
    this.flashTime = flashDuration;
  }

  /** Death animation progress, 0 to 1: topples onto its side, eyes shut, then shrinks away. */
  setDeath(progress: number): void {
    this.death = progress;
  }

  /**
   * @param run normalized trotting intensity, 0 (idle) to 1 (full chase)
   * @param crouch windup, about to leap: low stance, head down
   * @param leap attack, mid-air: body stretched, legs extended
   * @param alert hunting: ears and tail up, no wagging
   */
  animate(dt: number, run: number, speed: number, crouch: boolean, leap: boolean, alert: boolean): void {
    const { damp, lerp } = THREE.MathUtils;
    this.gaitPhase += dt * (5 + speed * 2.4);
    this.wagPhase += dt * 9;
    this.crouchBlend = damp(this.crouchBlend, crouch ? 1 : 0, 14, dt);
    this.leapBlend = damp(this.leapBlend, leap ? 1 : 0, 18, dt);
    this.alertBlend = damp(this.alertBlend, alert ? 1 : 0, 6, dt);
    const c = this.crouchBlend;
    const l = this.leapBlend;

    const swing = Math.sin(this.gaitPhase) * 0.75 * run * (1 - l);
    for (const leg of this.legsA) leg.rotation.x = swing;
    for (const leg of this.legsB) leg.rotation.x = -swing;
    // Mid-leap: front paws reach forward, hind legs push back.
    for (const leg of this.frontLegs) leg.rotation.x += -1.1 * l + 0.35 * c;
    for (const leg of this.backLegs) leg.rotation.x += 0.9 * l - 0.35 * c;

    const bob = Math.abs(Math.sin(this.gaitPhase)) * 0.06 * run;
    this.body.position.y = BODY_HEIGHT + bob - 0.12 * c + 0.12 * l;
    // Positive pitch tips the nose down.
    this.body.rotation.x = 0.06 * run + 0.12 * c - 0.22 * l;
    this.head.rotation.x = 0.35 * c - 0.15 * l + Math.sin(this.gaitPhase * 2) * 0.05 * run;

    const wag = Math.sin(this.wagPhase) * 0.5 * (1 - this.alertBlend) * (1 - run * 0.6);
    this.tail.rotation.x = lerp(-0.55, 0.25, this.alertBlend) - 0.3 * c;
    this.tail.rotation.y = wag;

    // Recoil: head thrown up, body squashed then stretched back.
    this.recoilTime = Math.max(0, this.recoilTime - dt);
    const recoil = Math.sin((this.recoilTime / RECOIL_DURATION) * Math.PI);
    this.body.rotation.x -= 0.35 * recoil;
    this.head.rotation.x -= 0.5 * recoil;
    this.body.scale.set(1 + 0.18 * recoil, 1 - 0.2 * recoil, 1 + 0.1 * recoil);

    this.flashTime = Math.max(0, this.flashTime - dt);
    const flashing = this.flashTime > 0;
    for (let i = 0; i < this.meshes.length; i++) {
      this.meshes[i].material = flashing ? this.parts.flash : this.materials[i];
    }

    this.animateDeath();
  }

  private animateDeath(): void {
    const d = this.death;
    const topple = easeOutBounce(Math.min(1, d / TOPPLE_END));
    // Rolls onto its side; lifted so the body rests on the ground instead of sinking into it.
    this.root.rotation.z = topple * Math.PI * 0.5;
    this.root.position.y = topple * 0.2 * this.parts.scale;
    for (const leg of this.frontLegs) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, -0.5, topple);
    for (const leg of this.backLegs) leg.rotation.x = THREE.MathUtils.lerp(leg.rotation.x, 0.5, topple);
    for (const eye of this.eyes) eye.scale.y = 1 - 0.85 * topple;
    const vanish = Math.max(0, (d - VANISH_START) / (1 - VANISH_START));
    this.root.scale.setScalar(this.parts.scale * (1 - vanish * vanish));
  }
}
