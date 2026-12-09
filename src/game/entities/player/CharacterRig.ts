import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";

/** Arm pitch (radians) of the carrying pose: forearms held out in front of the chest. */
const CARRY_ARM_PITCH = -1.15;
/** Seconds of the backward jolt when bitten. */
const FLINCH_DURATION = 0.3;
/** Lift of the lying body so the torso rests on the ground instead of sinking into it. */
const LYING_LIFT = 0.3;

/** Procedural clay figurine with a code-driven run cycle. Swap for a glTF rig later. */
export class CharacterRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  /** Attachment point of carried objects, in front of the chest; follows the body's bob and lean. */
  private readonly carrySocket = new THREE.Group();
  private runPhase = 0;
  private carrying = false;
  /** 0 = arms swinging, 1 = carrying pose; eased so the pose change is smooth. */
  private carryBlend = 0;
  private sleeping = false;
  /** 0 = standing, 1 = lying on the back; eased like the carry pose. */
  private sleepBlend = 0;
  private flinchTime = 0;

  constructor(config = GAME_CONFIG.character) {
    const skin = createClayMaterial({ color: config.skinColor });
    const shirt = createClayMaterial({ color: config.shirtColor });
    const pants = createClayMaterial({ color: config.pantsColor });
    const shoes = createClayMaterial({ color: config.shoeColor });
    // Glossy beads pressed into the clay.
    const eyes = createClayMaterial({ color: config.eyeColor, roughness: 0.25, clearcoat: 1 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.38, 8, 20), shirt);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 28, 20), skin);
    head.position.y = 1.7;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), skin);
    nose.position.set(0, 1.67, 0.29);
    this.body.add(torso, head, nose);

    const eyeGeometry = new THREE.SphereGeometry(0.045, 12, 8);
    for (const x of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(eyeGeometry, eyes);
      eye.position.set(x, 1.76, 0.26);
      this.body.add(eye);
    }

    this.leftLeg = this.addLimb(0.12, 0.5, pants, -0.14, 0.75);
    this.rightLeg = this.addLimb(0.12, 0.5, pants, 0.14, 0.75);
    this.leftArm = this.addLimb(0.09, 0.42, skin, -0.42, 1.36);
    this.rightArm = this.addLimb(0.09, 0.42, skin, 0.42, 1.36);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10).scale(1, 0.6, 1.4), shoes);
      shoe.position.set(0, -0.72, 0.05);
      leg.add(shoe);
    }

    this.body.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
    this.carrySocket.position.set(0, 0.98, 0.5);
    this.body.add(this.carrySocket);
    this.root.add(this.body);
  }

  /** Replaces the carried object (null empties the arms). */
  carry(object: THREE.Object3D | null): void {
    this.carrySocket.clear();
    if (object) this.carrySocket.add(object);
    this.carrying = object !== null;
  }

  setSleeping(sleeping: boolean): void {
    this.sleeping = sleeping;
  }

  /** Short backward jolt (bitten). */
  flinch(): void {
    this.flinchTime = FLINCH_DURATION;
  }

  /** @param run normalized running intensity, 0 (idle) to 1 (full speed) */
  animate(dt: number, run: number, speed: number): void {
    this.runPhase += dt * (4 + speed * 1.6);
    const swing = Math.sin(this.runPhase) * 0.9 * run;
    this.carryBlend = THREE.MathUtils.damp(this.carryBlend, this.carrying ? 1 : 0, 10, dt);
    const carry = this.carryBlend;
    this.sleepBlend = THREE.MathUtils.damp(this.sleepBlend, this.sleeping ? 1 : 0, 6, dt);
    this.flinchTime = Math.max(0, this.flinchTime - dt);
    const flinch = Math.sin((this.flinchTime / FLINCH_DURATION) * Math.PI) * 0.4;

    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = THREE.MathUtils.lerp(-swing * 0.8, CARRY_ARM_PITCH + swing * 0.08, carry);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(swing * 0.8, CARRY_ARM_PITCH - swing * 0.08, carry);
    // Hands come together around the carried object.
    this.leftArm.rotation.z = 0.25 * carry;
    this.rightArm.rotation.z = -0.25 * carry;
    const bob = Math.abs(Math.sin(this.runPhase)) * 0.12 * run;
    const lean = 0.18 * run * (1 - 0.5 * carry) - flinch;
    // Lying down = tipping backward around the feet, onto the back.
    this.body.position.y = THREE.MathUtils.lerp(bob, LYING_LIFT, this.sleepBlend);
    this.body.rotation.x = THREE.MathUtils.lerp(lean, -Math.PI / 2, this.sleepBlend);
  }

  private addLimb(radius: number, length: number, material: THREE.Material, x: number, y: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10), material);
    mesh.position.y = -(length / 2 + radius);
    pivot.add(mesh);
    this.body.add(pivot);
    return pivot;
  }
}
