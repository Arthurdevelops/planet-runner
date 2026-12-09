import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";

type WolfConfig = typeof GAME_CONFIG.wolves;

/** Geometries and materials shared by every wolf of a pack. */
export interface WolfParts {
  readonly fur: THREE.Material;
  readonly belly: THREE.Material;
  readonly nose: THREE.Material;
  readonly eyes: THREE.Material;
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
}

export function createWolfParts(config: WolfConfig = GAME_CONFIG.wolves): WolfParts {
  return {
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
  };
}

/** Body height of the torso center above the ground. */
const BODY_HEIGHT = 0.47;

/** Procedural clay wolf, about knee-high to the character, with a code-driven trot and attack poses. */
export class WolfRig {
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

  constructor(parts: WolfParts) {
    const torso = new THREE.Mesh(parts.torso, parts.fur);
    const ruff = new THREE.Mesh(parts.ruff, parts.belly);
    ruff.position.set(0, 0.03, 0.24);
    this.body.add(torso, ruff);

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
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
    this.root.add(this.body);
  }

  /**
   * @param run normalized trotting intensity, 0 (idle) to 1 (full chase)
   * @param crouch about to leap: low stance, head down
   * @param leap mid-air: body stretched, legs extended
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
  }
}
