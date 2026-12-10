import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { easeOutBounce } from "@/math/easing";
import type { EnemyRig } from "./Enemy";

/** The humanoid enemies of Morgrath. */
export type GreenskinKind = "orc" | "goblin";

type GreenskinConfig = (typeof GAME_CONFIG.enemies)[GreenskinKind];

/** Body proportions of a kind, before the kind's `scale` (a unit close to the player's figurine). */
interface Build {
  hipY: number;
  hipX: number;
  legLength: number;
  legRadius: number;
  torsoY: number;
  torsoRadius: number;
  torsoLength: number;
  /** Squash of the torso: a barrel chest for the orc, a skinny one for the goblin. */
  torsoScale: readonly [number, number, number];
  shoulderY: number;
  shoulderX: number;
  armLength: number;
  armRadius: number;
  headY: number;
  headZ: number;
  headRadius: number;
  earLength: number;
  earRadius: number;
  /** Forward pitch of the body at rest. */
  hunch: number;
}

const BUILDS: Readonly<Record<GreenskinKind, Build>> = {
  orc: {
    hipY: 0.62,
    hipX: 0.17,
    legLength: 0.3,
    legRadius: 0.14,
    torsoY: 1.05,
    torsoRadius: 0.36,
    torsoLength: 0.3,
    torsoScale: [1.18, 1, 0.95],
    shoulderY: 1.32,
    shoulderX: 0.5,
    armLength: 0.4,
    armRadius: 0.13,
    headY: 1.56,
    headZ: 0.1,
    headRadius: 0.25,
    earLength: 0.16,
    earRadius: 0.06,
    hunch: 0.15,
  },
  goblin: {
    hipY: 0.5,
    hipX: 0.11,
    legLength: 0.3,
    legRadius: 0.08,
    torsoY: 0.9,
    torsoRadius: 0.22,
    torsoLength: 0.24,
    torsoScale: [1, 1, 0.9],
    shoulderY: 1.08,
    shoulderX: 0.3,
    armLength: 0.36,
    armRadius: 0.07,
    headY: 1.4,
    headZ: 0.12,
    headRadius: 0.3,
    earLength: 0.42,
    earRadius: 0.09,
    hunch: 0.32,
  },
};

/**
 * Weapon arm pose: `arm` is the shoulder pitch (the arm hangs along -Y; negative raises it forward, then up
 * and behind the head), `grip` the weapon's angle from the forearm, `lean` the body's forward pitch,
 * `crouch` how low the body sinks.
 */
interface ArmPose {
  arm: number;
  grip: number;
  lean: number;
  crouch: number;
}

/** The orc raises its club behind its head and smashes it down; the goblin draws its dagger back and stabs. */
const POSES: Readonly<Record<GreenskinKind, Readonly<Record<"rest" | "windup" | "attack", ArmPose>>>> = {
  orc: {
    rest: { arm: -0.35, grip: 1.4, lean: 0, crouch: 0 },
    windup: { arm: -3.3, grip: 1.4, lean: -0.25, crouch: 0.04 },
    attack: { arm: -1.2, grip: 2.9, lean: 0.45, crouch: 0.1 },
  },
  goblin: {
    rest: { arm: -0.5, grip: 1.9, lean: 0, crouch: 0 },
    windup: { arm: 0.8, grip: 0.9, lean: 0.25, crouch: 0.12 },
    attack: { arm: -1.5, grip: 3.07, lean: 0.4, crouch: 0.04 },
  },
};

/** Geometries and materials shared by every greenskin of a kind. */
export interface GreenskinParts {
  readonly kind: GreenskinKind;
  readonly scale: number;
  readonly skin: THREE.Material;
  readonly cloth: THREE.Material;
  readonly metal: THREE.Material;
  readonly tusk: THREE.Material;
  readonly eyes: THREE.Material;
  readonly wood: THREE.Material;
  /** Swapped onto every part for a split second when struck. */
  readonly flash: THREE.Material;
  readonly torso: THREE.BufferGeometry;
  readonly belt: THREE.BufferGeometry;
  readonly loincloth: THREE.BufferGeometry;
  readonly head: THREE.BufferGeometry;
  /** Orc: heavy underbite; goblin: long pointed nose. */
  readonly snout: THREE.BufferGeometry;
  readonly ear: THREE.BufferGeometry;
  readonly eye: THREE.BufferGeometry;
  readonly fang: THREE.BufferGeometry;
  readonly leg: THREE.BufferGeometry;
  readonly foot: THREE.BufferGeometry;
  readonly arm: THREE.BufferGeometry;
  readonly hand: THREE.BufferGeometry;
  /** Orc: a metal pauldron on the left shoulder; goblin: none. */
  readonly pauldron: THREE.BufferGeometry | null;
  /** Weapon, grip at the origin and pointing along +Y: wooden part, metal part. */
  readonly weaponWood: THREE.BufferGeometry;
  readonly weaponMetal: THREE.BufferGeometry;
}

export function createGreenskinParts(kind: GreenskinKind, config: GreenskinConfig): GreenskinParts {
  const build = BUILDS[kind];
  const orc = kind === "orc";
  const [sx, sy, sz] = build.torsoScale;
  return {
    kind,
    scale: config.scale,
    skin: createClayMaterial({ color: config.skinColor }),
    cloth: createClayMaterial({ color: config.clothColor }),
    metal: createClayMaterial({ color: config.metalColor, roughness: 0.4, metalness: 0.5, clearcoat: 0.6 }),
    tusk: createClayMaterial({ color: config.tuskColor, roughness: 0.35, clearcoat: 0.8 }),
    // Glowing beads: the first thing seen of a greenskin in the gloom.
    eyes: createClayMaterial({
      color: config.eyeColor,
      emissive: config.eyeColor,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      clearcoat: 1,
    }),
    wood: createClayMaterial({ color: config.weaponColor, roughness: 0.9 }),
    flash: createClayMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }),
    torso: new THREE.CapsuleGeometry(build.torsoRadius, build.torsoLength, 8, 18).scale(sx, sy, sz),
    belt: new THREE.CylinderGeometry(build.torsoRadius * sx * 1.02, build.torsoRadius * sx * 1.05, 0.12, 20),
    loincloth: new THREE.SphereGeometry(build.torsoRadius * 0.7, 12, 8).scale(1, 1.1, 0.25),
    head: new THREE.SphereGeometry(build.headRadius, 22, 16).scale(orc ? 1.1 : 1, orc ? 0.92 : 0.95, 1),
    snout: orc
      ? new THREE.SphereGeometry(build.headRadius * 0.62, 16, 10).scale(1.35, 0.7, 0.9)
      : new THREE.ConeGeometry(0.06, 0.3, 10).rotateX(Math.PI / 2).translate(0, 0, 0.12),
    // Pointing out sideways along +X, with a slight droop handled by the mesh rotation.
    ear: new THREE.ConeGeometry(build.earRadius, build.earLength, 10)
      .scale(1, 1, 0.45)
      .rotateZ(-Math.PI / 2)
      .translate(build.earLength / 2, 0, 0),
    eye: new THREE.SphereGeometry(orc ? 0.035 : 0.05, 10, 8),
    fang: new THREE.ConeGeometry(orc ? 0.035 : 0.018, orc ? 0.11 : 0.05, 8),
    leg: new THREE.CapsuleGeometry(build.legRadius, build.legLength, 4, 10).translate(
      0,
      -(build.legLength / 2 + build.legRadius),
      0,
    ),
    foot: new THREE.SphereGeometry(build.legRadius * 1.15, 12, 8).scale(1, 0.6, 1.5),
    arm: new THREE.CapsuleGeometry(build.armRadius, build.armLength, 4, 10).translate(
      0,
      -(build.armLength / 2 + build.armRadius),
      0,
    ),
    hand: new THREE.SphereGeometry(build.armRadius * 1.25, 12, 8),
    pauldron: orc ? new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1) : null,
    weaponWood: orc ? createClubWood() : createDaggerHandle(),
    weaponMetal: orc ? createClubSpikes() : createDaggerBlade(),
  };
}

/** Seconds of the recoil when struck. */
const RECOIL_DURATION = 0.3;
/** Fractions of the death animation: toppled over by TOPPLE_END, starts vanishing at VANISH_START. */
const TOPPLE_END = 0.35;
const VANISH_START = 0.7;

/**
 * Procedural clay orc or goblin (one rig, two builds): a hunched humanoid with glowing eyes and a weapon
 * in its right hand, with a code-driven run cycle, a windup and an attack pose.
 * Local +X is the creature's left (+Z its front), like the player's figurine.
 */
export class GreenskinRig implements EnemyRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly weapon = new THREE.Group();
  private readonly ears: THREE.Object3D[] = [];
  private readonly eyes: THREE.Mesh[] = [];
  private readonly build: Build;
  private readonly poses: (typeof POSES)[GreenskinKind];
  private readonly pose: ArmPose = { arm: 0, grip: 0, lean: 0, crouch: 0 };
  private runPhase = Math.random() * Math.PI * 2;
  private twitchPhase = Math.random() * Math.PI * 2;
  private windupBlend = 0;
  private attackBlend = 0;
  private alertBlend = 0;
  private recoilTime = 0;
  private flashTime = 0;
  /** Death animation progress, 0 (alive) to 1 (vanished). */
  private death = 0;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(private readonly parts: GreenskinParts) {
    const build = (this.build = BUILDS[parts.kind]);
    this.poses = POSES[parts.kind];
    const orc = parts.kind === "orc";

    const torso = new THREE.Mesh(parts.torso, parts.skin);
    torso.position.y = build.torsoY;
    const belt = new THREE.Mesh(parts.belt, parts.cloth);
    belt.position.y = build.hipY + 0.08;
    const loincloth = new THREE.Mesh(parts.loincloth, parts.cloth);
    loincloth.position.set(0, build.hipY - 0.06, build.torsoRadius * 0.75);
    loincloth.rotation.x = 0.15;
    this.body.add(torso, belt, loincloth);

    this.head.position.set(0, build.headY, build.headZ);
    const head = new THREE.Mesh(parts.head, parts.skin);
    const snout = new THREE.Mesh(parts.snout, parts.skin);
    // The orc's jaw juts out under its face; the goblin's nose sticks out of its middle.
    snout.position.set(0, orc ? -0.1 : -0.02, build.headRadius * (orc ? 0.55 : 0.85));
    if (!orc) snout.rotation.x = 0.25; // droops
    this.head.add(head, snout);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(parts.eye, parts.eyes);
      eye.position.set(side * build.headRadius * 0.38, orc ? 0.04 : 0.06, build.headRadius * 0.88);
      this.eyes.push(eye);
      const ear = new THREE.Mesh(parts.ear, parts.skin);
      ear.position.set(side * build.headRadius * 0.9, orc ? 0.02 : 0.05, -0.02);
      ear.rotation.set(0, side === 1 ? 0.35 : Math.PI - 0.35, orc ? -0.2 : 0.3);
      this.ears.push(ear);
      const fang = new THREE.Mesh(parts.fang, parts.tusk);
      // Orc tusks curve up out of the lower jaw; goblin fangs poke down from the upper lip.
      if (orc) fang.position.set(side * 0.1, -0.03, build.headRadius * 1.02);
      else {
        fang.position.set(side * 0.06, -0.14, build.headRadius * 0.86);
        fang.rotation.x = Math.PI;
      }
      fang.rotation.z = side * (orc ? -0.25 : 0);
      this.head.add(eye, ear, fang);
    }
    this.body.add(this.head);

    this.leftLeg = this.addLeg(build.hipX);
    this.rightLeg = this.addLeg(-build.hipX);
    this.leftArm = this.addArm(build.shoulderX);
    this.rightArm = this.addArm(-build.shoulderX);
    if (parts.pauldron) {
      const pauldron = new THREE.Mesh(parts.pauldron, parts.metal);
      pauldron.position.set(0.04, 0.02, 0);
      pauldron.rotation.z = -0.3;
      this.leftArm.add(pauldron);
    }
    this.weapon.add(new THREE.Mesh(parts.weaponWood, parts.wood), new THREE.Mesh(parts.weaponMetal, parts.metal));
    this.weapon.position.y = -(build.armLength + build.armRadius * 2);
    this.rightArm.add(this.weapon);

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
    const { build, pose, poses } = this;
    this.runPhase += dt * (5 + speed * 1.8);
    this.twitchPhase += dt * 11;
    this.windupBlend = damp(this.windupBlend, windup ? 1 : 0, 12, dt);
    this.attackBlend = damp(this.attackBlend, attack ? 1 : 0, 22, dt);
    this.alertBlend = damp(this.alertBlend, alert ? 1 : 0, 6, dt);

    lerpPose(pose, poses.rest, poses.windup, this.windupBlend);
    lerpPose(pose, pose, poses.attack, this.attackBlend);
    const busy = Math.max(this.windupBlend, this.attackBlend);

    const swing = Math.sin(this.runPhase) * 0.8 * run;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    // The free arm swings with the stride and comes up as a fist while hunting.
    this.leftArm.rotation.x = -swing * 0.8 - 0.5 * this.alertBlend;
    this.leftArm.rotation.z = 0.15 + 0.15 * busy;
    this.rightArm.rotation.x = pose.arm + swing * 0.3 * (1 - busy);
    this.rightArm.rotation.z = -0.15;
    this.weapon.rotation.x = pose.grip;

    this.recoilTime = Math.max(0, this.recoilTime - dt);
    const recoil = Math.sin((this.recoilTime / RECOIL_DURATION) * Math.PI);
    const bob = Math.abs(Math.sin(this.runPhase)) * 0.08 * run;
    this.body.position.y = bob - pose.crouch;
    this.body.rotation.x = build.hunch + 0.12 * run + pose.lean - 0.35 * recoil;
    // Head stays level-ish with the hunch, thrown back by a hit.
    this.head.rotation.x = -0.6 * build.hunch - 0.15 * busy - 0.45 * recoil;
    // Ears twitch while roaming and flatten back while hunting.
    const twitch = Math.sin(this.twitchPhase) * Math.max(0, Math.sin(this.twitchPhase * 0.23)) * 0.25;
    for (let i = 0; i < this.ears.length; i++) {
      this.ears[i].rotation.x = twitch * (1 - this.alertBlend) * (i === 0 ? 1 : -1) - 0.35 * this.alertBlend;
    }

    this.flashTime = Math.max(0, this.flashTime - dt);
    const flashing = this.flashTime > 0;
    for (let i = 0; i < this.meshes.length; i++) {
      this.meshes[i].material = flashing ? this.parts.flash : this.materials[i];
    }

    this.animateDeath(lerp);
  }

  private animateDeath(lerp: (a: number, b: number, t: number) => number): void {
    const d = this.death;
    const topple = easeOutBounce(Math.min(1, d / TOPPLE_END));
    // Falls flat on its back around its heels; lifted so it rests on the ground instead of sinking into it.
    this.root.rotation.x = -topple * Math.PI * 0.5;
    this.root.position.y = topple * this.build.torsoRadius * this.parts.scale;
    this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -2.6, topple);
    this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -2.4, topple);
    for (const eye of this.eyes) eye.scale.y = 1 - 0.85 * topple;
    const vanish = Math.max(0, (d - VANISH_START) / (1 - VANISH_START));
    this.root.scale.setScalar(this.parts.scale * (1 - vanish * vanish));
  }

  private addLeg(x: number): THREE.Group {
    const { build, parts } = this;
    const pivot = new THREE.Group();
    pivot.position.set(x, build.hipY, 0);
    const foot = new THREE.Mesh(parts.foot, parts.skin);
    foot.position.set(0, -(build.legLength + build.legRadius * 2) + build.legRadius * 0.4, 0.06);
    pivot.add(new THREE.Mesh(parts.leg, parts.skin), foot);
    this.body.add(pivot);
    return pivot;
  }

  private addArm(x: number): THREE.Group {
    const { build, parts } = this;
    const pivot = new THREE.Group();
    pivot.position.set(x, build.shoulderY, 0);
    const hand = new THREE.Mesh(parts.hand, parts.skin);
    hand.position.y = -(build.armLength + build.armRadius * 2);
    pivot.add(new THREE.Mesh(parts.arm, parts.skin), hand);
    this.body.add(pivot);
    return pivot;
  }
}

function lerpPose(out: ArmPose, a: Readonly<ArmPose>, b: Readonly<ArmPose>, t: number): void {
  const { lerp } = THREE.MathUtils;
  out.arm = lerp(a.arm, b.arm, t);
  out.grip = lerp(a.grip, b.grip, t);
  out.lean = lerp(a.lean, b.lean, t);
  out.crouch = lerp(a.crouch, b.crouch, t);
}

/** Knobbly club: a handle swelling into a heavy head. */
function createClubWood(): THREE.BufferGeometry {
  return mergeGeometries([
    new THREE.CylinderGeometry(0.05, 0.045, 0.5, 10).translate(0, 0.12, 0),
    new THREE.SphereGeometry(0.15, 14, 10).scale(1, 1.7, 1).translate(0, 0.52, 0),
  ]);
}

/** Iron spikes driven into the club's head. */
function createClubSpikes(): THREE.BufferGeometry {
  const spikes: THREE.BufferGeometry[] = [];
  const spike = new THREE.ConeGeometry(0.035, 0.12, 8).translate(0, 0.06, 0);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const height = 0.44 + (i % 2) * 0.16;
    spikes.push(
      spike
        .clone()
        .rotateZ(-Math.PI / 2)
        .rotateY(angle)
        .translate(Math.cos(angle) * 0.14, height, -Math.sin(angle) * 0.14),
    );
  }
  spikes.push(spike.clone().translate(0, 0.76, 0));
  spike.dispose();
  const merged = mergeGeometries(spikes);
  for (const geometry of spikes) geometry.dispose();
  return merged;
}

/** Short wrapped grip of the goblin's dagger. */
function createDaggerHandle(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8).translate(0, 0.02, 0);
}

/** Notched, rusty blade with a crossguard. */
function createDaggerBlade(): THREE.BufferGeometry {
  return mergeGeometries([
    new THREE.BoxGeometry(0.16, 0.035, 0.05).translate(0, 0.1, 0),
    new THREE.ConeGeometry(0.05, 0.36, 4).scale(1, 1, 0.3).translate(0, 0.29, 0),
  ]);
}
