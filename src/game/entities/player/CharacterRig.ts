import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { SWING_PHASES, type ArmMove } from "@/game/combat/moves";
import type { CosmeticSlot, WeaponSlot } from "@/game/items/catalog";
import type { CastGesture } from "@/game/magic/spells";
import type { CharacterLook } from "@/game/character/appearance";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { modelFeatures } from "./characterFeatures";
import { easeInOutCubic, easeOutCubic } from "@/math/easing";

/** Clay colors of a figurine (the player, the merchant...). */
export interface CharacterPalette {
  readonly skinColor: number;
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoeColor: number;
  readonly eyeColor: number;
}

/** Arm pitch (radians) of the carrying pose: forearms held out in front of the chest. */
const CARRY_ARM_PITCH = -1.15;
/** Seconds of the backward jolt when bitten. */
const FLINCH_DURATION = 0.3;
/** Lift of the lying body so the torso rests on the ground instead of sinking into it. */
const LYING_LIFT = 0.3;
const TAU = Math.PI * 2;

/**
 * Sword-arm pose. `x`, `y`, `z`: shoulder Euler angles (the arm hangs along -Y; negative x raises it
 * forward, negative z raises it outward). `grip`: blade angle from the forearm axis toward the front
 * (0 = blade extends the arm). `twist`, `lean`, `lift`: body yaw, pitch and hop. `pull`: the left hand
 * drawing a bowstring back to the chest (0 = left arm free).
 */
interface SwordPose {
  x: number;
  y: number;
  z: number;
  grip: number;
  twist: number;
  lean: number;
  lift: number;
  pull: number;
}

/** Relaxed guard: blade held forward, slightly up. */
const GUARD: Readonly<SwordPose> = { x: -0.35, y: 0, z: -0.25, grip: 1.3, twist: 0, lean: 0, lift: 0, pull: 0 };

/** Each move goes guard → windup → strike → guard. `hop` lifts the body mid-strike. */
const SWINGS: Record<ArmMove, { windup: SwordPose; strike: SwordPose; hop: number }> = {
  // Forehand: high on the right, down across to the left.
  slash: {
    windup: { x: 0, y: 0, z: -2.1, grip: 0.35, twist: -0.6, lean: -0.05, lift: 0, pull: 0 },
    strike: { x: 0, y: 2.5, z: -1.2, grip: 0.15, twist: 0.6, lean: 0.2, lift: 0, pull: 0 },
    hop: 0,
  },
  // Backhand: low on the left, rising across to the right.
  backslash: {
    windup: { x: 0, y: 2.5, z: -1.15, grip: 0.35, twist: 0.7, lean: 0.1, lift: 0, pull: 0 },
    strike: { x: 0, y: -0.3, z: -2.05, grip: 0.15, twist: -0.6, lean: -0.05, lift: 0, pull: 0 },
    hop: 0.08,
  },
  // Jump, sword raised behind the head, then slammed into the ground.
  overhead: {
    windup: { x: -3.3, y: 0, z: -0.15, grip: 0.5, twist: 0, lean: -0.2, lift: 0.22, pull: 0 },
    strike: { x: -0.7, y: 0, z: -0.1, grip: 0.2, twist: 0, lean: 0.38, lift: -0.05, pull: 0 },
    hop: 0.25,
  },
  // Coils back, then a full turn with the blade held out.
  spin: {
    windup: { x: 0, y: 0.2, z: -1.45, grip: 0.15, twist: -0.8, lean: 0.05, lift: -0.05, pull: 0 },
    strike: { x: 0, y: 0.2, z: -1.5, grip: 0.15, twist: TAU + 0.2, lean: 0.1, lift: 0, pull: 0 },
    hop: 0.2,
  },
  // Javelin throw: arm cocked behind the head, shoulders turned back, then whipped forward.
  // The grip compensates the arm so the spear stays level, pointing ahead, all along.
  throw: {
    windup: { x: -3.5, y: 0, z: -0.35, grip: -1.85, twist: -0.6, lean: -0.15, lift: 0, pull: 0 },
    strike: { x: -1.45, y: 0.2, z: -0.3, grip: 0.05, twist: 0.45, lean: 0.3, lift: 0, pull: 0 },
    hop: 0.05,
  },
  // Bow shot: bow arm held straight out in front, bow upright; the left hand draws the string to the chest,
  // then lets go (the arrow leaves halfway through the strike).
  shoot: {
    windup: { x: -1.5, y: 0, z: -0.12, grip: 1.5, twist: 0, lean: -0.05, lift: 0, pull: 1 },
    strike: { x: -1.42, y: 0, z: -0.12, grip: 1.5, twist: 0, lean: 0.02, lift: 0, pull: 0.25 },
    hop: 0,
  },
  // Draw: the hand reaches over the right shoulder for the weapon slung across the back, then brings it to guard.
  draw: {
    windup: { x: -2.9, y: 0, z: -0.45, grip: 0.3, twist: -0.25, lean: -0.05, lift: 0, pull: 0 },
    strike: { x: -1, y: 0, z: -0.3, grip: 1.1, twist: 0.05, lean: 0.03, lift: 0, pull: 0 },
    hop: 0,
  },
};

/** Left-arm angles (pitch, roll) of each casting gesture: thrust straight ahead, or raised high above the head. */
const CAST_ARM: Readonly<Record<CastGesture, { x: number; z: number }>> = {
  thrust: { x: -1.6, z: -0.2 },
  raise: { x: -2.9, z: 0.25 },
};
/** Share of a cast spent reaching out; the hand then holds, glowing, and lowers over the rest. */
const CAST_REACH = 0.35;

/** Left-arm angles (pitch, roll) of a full bowstring pull: the hand comes to the middle of the chest. */
const PULL_ARM = { x: -1.3, z: -0.9 } as const;

/** Where the cape hangs from: top of the shoulders, on the body's axis. */
const CAPE_PIVOT = new THREE.Vector3(0, 1.5, 0);
/** Weapons slung across the back, crossed: depth behind the body's axis, without and with a cape. */
const SHEATH_DEPTH = [-0.4, -0.5] as const;
/** Slant of each slung weapon (primary, secondary) from the vertical. */
const SHEATH_SLANT = [0.6, -0.6] as const;

/**
 * Procedural clay figurine with a code-driven run cycle. Swap for a glTF rig later.
 * Local +X is the character's left (+Z is its front), so its right hand, holding the sword, is at -X.
 * Outfit pieces are worn in sockets (`dress`) and weapons slung across the back (`sheathe`).
 * Given a full `CharacterLook` (the player), it also wears the looks chosen at the character's creation: body
 * shape, hair, facial hair and the cut of its base clothes (see `characterFeatures.ts`).
 */
export class CharacterRig {
  readonly root = new THREE.Group();

  private readonly body = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  /** Attachment point of carried objects, in front of the chest; follows the body's bob and lean. */
  private readonly carrySocket = new THREE.Group();
  /** Right fist: the wielded weapon is attached here, blade along the socket's +Y. */
  private readonly handSocket = new THREE.Group();
  /** Left fist: the twin of a paired weapon (the second dagger), held like the right one at rest. */
  private readonly offhandSocket = new THREE.Group();
  /**
   * Where each cosmetic item is worn, in the body frame (+Z front): the head socket is at the head's center,
   * the torso socket at the body's origin, the back socket at the top of the shoulders (the cape sways from there),
   * the feet socket at the center of the right shoe (it swings with the right leg).
   */
  private readonly outfitSockets: Record<CosmeticSlot, THREE.Group> = {
    head: new THREE.Group(),
    torso: new THREE.Group(),
    back: new THREE.Group(),
    feet: new THREE.Group(),
  };
  /** Left shoe: wears a mirrored twin of the boot worn on the right foot. */
  private readonly leftFootSocket = new THREE.Group();
  /** The base shoes, hidden under boots. */
  private readonly shoes: THREE.Mesh[] = [];
  /** Weapons slung across the back (primary, secondary), crossed; each socket's +Y runs along its slant. */
  private readonly sheaths = [new THREE.Group(), new THREE.Group()] as const;
  private runPhase = 0;
  private carrying = false;
  /** 0 = arms swinging, 1 = carrying pose; eased so the pose change is smooth. */
  private carryBlend = 0;
  private wielding = false;
  /** 0 = arm swinging freely, 1 = sword guard; eased like the carry pose. */
  private wieldBlend = 0;
  private swingMove: ArmMove | null = null;
  /** Progress of the current swing, 0 to 1. */
  private swingTime = 0;
  private swingDuration = 1;
  /** The swing stops at the end of its windup until `followThrough` (a throw being charged). */
  private cocked = false;
  private readonly pose: SwordPose = { ...GUARD };
  private sleeping = false;
  /** 0 = standing, 1 = lying on the back; eased like the carry pose. */
  private sleepBlend = 0;
  private flinchTime = 0;
  /** Casting gesture of the left hand, and its progress (0 to 1). */
  private castGesture: CastGesture | null = null;
  private castTime = 0;
  private castDuration = 1;
  /** Glow in the left hand while casting. */
  private readonly castGlow: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  /** The top of the hair: hidden under a hat. */
  private readonly crown: THREE.Object3D | null = null;

  constructor(config: CharacterPalette | CharacterLook = GAME_CONFIG.character) {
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

    this.leftLeg = this.addLimb(0.12, 0.5, pants, 0.14, 0.75);
    this.rightLeg = this.addLimb(0.12, 0.5, pants, -0.14, 0.75);
    this.leftArm = this.addLimb(0.09, 0.42, skin, 0.42, 1.36);
    this.rightArm = this.addLimb(0.09, 0.42, skin, -0.42, 1.36);
    const feet = [this.leftFootSocket, this.outfitSockets.feet];
    [this.leftLeg, this.rightLeg].forEach((leg, index) => {
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10).scale(1, 0.6, 1.4), shoes);
      shoe.position.set(0, -0.72, 0.05);
      feet[index].position.copy(shoe.position);
      leg.add(shoe, feet[index]);
      this.shoes.push(shoe);
    });

    if ("hair" in config) {
      this.crown = modelFeatures(config, { body: this.body, head, torso, leftArm: this.leftArm, rightArm: this.rightArm });
    }
    this.body.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
    this.carrySocket.position.set(0, 0.98, 0.5);
    this.body.add(this.carrySocket);
    this.handSocket.position.y = -0.56;
    this.rightArm.add(this.handSocket);
    this.offhandSocket.position.y = -0.56;
    this.offhandSocket.rotation.x = Math.PI - GUARD.grip;
    this.leftArm.add(this.offhandSocket);
    this.castGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.castGlow.position.y = -0.62;
    this.castGlow.visible = false;
    this.leftArm.add(this.castGlow);
    this.outfitSockets.head.position.copy(head.position);
    this.outfitSockets.back.position.copy(CAPE_PIVOT);
    this.body.add(this.outfitSockets.head, this.outfitSockets.torso, this.outfitSockets.back);
    this.sheaths.forEach((sheath, slot) => {
      sheath.position.set(0, 1.12, SHEATH_DEPTH[0] - 0.04 * slot);
      sheath.rotation.z = SHEATH_SLANT[slot];
      this.body.add(sheath);
    });
    this.root.add(this.body);
  }

  /** Replaces the carried object (null empties the arms). */
  carry(object: THREE.Object3D | null): void {
    this.carrySocket.clear();
    if (object) this.carrySocket.add(object);
    this.carrying = object !== null;
  }

  /** Puts a weapon (origin on the grip, blade along +Y) in the right hand, replacing the one held. */
  wield(object: THREE.Object3D, offhand?: THREE.Object3D): void {
    this.handSocket.clear();
    this.handSocket.add(object);
    this.offhandSocket.clear();
    if (offhand) {
      // It rode next to the main blade until now: straight in the fist from here on.
      offhand.position.set(0, 0, 0);
      offhand.rotation.set(0, 0, 0);
      this.offhandSocket.add(offhand);
    }
    this.wielding = true;
  }

  /**
   * Empties the right hand if it holds `object`; a weapon wielded since then is left alone.
   * A move in progress plays on (a throw's follow-through) while the arm eases out of the guard.
   */
  unwield(object: THREE.Object3D): void {
    if (object.parent !== this.handSocket) return;
    this.handSocket.remove(object);
    this.offhandSocket.clear();
    this.wielding = false;
  }

  /** Attaches an accessory (hat, backpack...) to the body, so it follows its bob, lean and twist. */
  attach(object: THREE.Object3D): void {
    this.body.add(object);
  }

  /**
   * Puts on a cosmetic item (null takes it off), modeled in its slot's socket frame (see `outfitSockets`).
   * A cape pushes the weapons slung across the back a little further out.
   */
  dress(slot: CosmeticSlot, object: THREE.Object3D | null): void {
    const socket = this.outfitSockets[slot];
    socket.clear();
    if (object) socket.add(object);
    if (slot === "head" && this.crown) this.crown.visible = !object;
    if (slot === "feet") {
      // The left boot: the right one mirrored (sharing its geometries and materials, freed with it).
      this.leftFootSocket.clear();
      if (object) {
        const twin = object.clone();
        twin.scale.x *= -1;
        this.leftFootSocket.add(twin);
      }
      for (const shoe of this.shoes) shoe.visible = !object;
    }
    if (slot !== "back") return;
    const depth = SHEATH_DEPTH[object ? 1 : 0];
    this.sheaths.forEach((sheath, index) => (sheath.position.z = depth - 0.04 * index));
  }

  /** Slings a weapon across the back in `slot` (null empties it); the model is placed in the socket by the caller. */
  sheathe(slot: WeaponSlot, object: THREE.Object3D | null): void {
    const sheath = this.sheaths[slot];
    sheath.clear();
    if (object) sheath.add(object);
  }

  /** Plays `move` over `duration` seconds, interrupting the current swing if any. */
  swing(move: ArmMove, duration: number): void {
    this.swingMove = move;
    this.swingDuration = duration;
    this.swingTime = 0;
    this.cocked = false;
  }

  /** Starts `move` like `swing`, but holds the end of its windup until `followThrough` or `lower`. */
  windUp(move: ArmMove, duration: number): void {
    this.swing(move, duration);
    this.cocked = true;
  }

  /** Plays the rest of the move held by `windUp`, from wherever its windup got to. */
  followThrough(): void {
    this.cocked = false;
  }

  /** Drops the move held by `windUp` without playing it. */
  lower(): void {
    if (!this.cocked) return;
    this.cocked = false;
    this.swingMove = null;
  }

  /** Casts a spell with the left hand: `gesture` over `duration` seconds, the hand glowing `color`. */
  cast(gesture: CastGesture, duration: number, color: number): void {
    this.castGesture = gesture;
    this.castDuration = duration;
    this.castTime = 0;
    this.castGlow.material.color.setHex(color);
  }

  setSleeping(sleeping: boolean): void {
    this.sleeping = sleeping;
    if (sleeping) {
      this.swingMove = null;
      this.cocked = false;
      this.castGesture = null;
    }
  }

  /** Short backward jolt (bitten). */
  flinch(): void {
    this.flinchTime = FLINCH_DURATION;
  }

  /** @param run normalized running intensity, 0 (idle) to 1 (full speed) */
  animate(dt: number, run: number, speed: number): void {
    const { damp, lerp } = THREE.MathUtils;
    this.runPhase += dt * (4 + speed * 1.6);
    const swing = Math.sin(this.runPhase) * 0.9 * run;
    this.carryBlend = damp(this.carryBlend, this.carrying ? 1 : 0, 10, dt);
    const carry = this.carryBlend;
    this.wieldBlend = damp(this.wieldBlend, this.wielding ? 1 : 0, 10, dt);
    const wield = this.wieldBlend;
    this.sleepBlend = damp(this.sleepBlend, this.sleeping ? 1 : 0, 6, dt);
    this.flinchTime = Math.max(0, this.flinchTime - dt);
    const flinch = Math.sin((this.flinchTime / FLINCH_DURATION) * Math.PI) * 0.4;

    const attack = this.updateSwordPose(dt);
    const pose = this.pose;
    // Legs keep running but take a wider stance while attacking.
    this.leftLeg.rotation.x = swing * (1 - 0.5 * attack);
    this.rightLeg.rotation.x = -swing * (1 - 0.5 * attack);
    this.leftLeg.rotation.z = 0.15 * attack;
    this.rightLeg.rotation.z = -0.15 * attack;

    this.leftArm.rotation.x = lerp(-swing * 0.8, CARRY_ARM_PITCH + swing * 0.08, carry);
    // Hands come together around the carried object; the free hand swings out for balance.
    this.leftArm.rotation.z = -0.25 * carry + 0.7 * attack;
    // Drawing a bowstring overrides both.
    const pull = pose.pull * wield;
    this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, PULL_ARM.x, pull);
    this.leftArm.rotation.z = lerp(this.leftArm.rotation.z, PULL_ARM.z, pull);
    // Casting overrides everything else the left arm does.
    const cast = this.updateCast(dt);
    if (this.castGesture) {
      const arm = CAST_ARM[this.castGesture];
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, arm.x, cast);
      this.leftArm.rotation.z = lerp(this.leftArm.rotation.z, arm.z, cast);
    }
    this.castGlow.visible = cast > 0.05;
    this.castGlow.scale.setScalar(cast * (1 + Math.sin(this.castTime * 40) * 0.12));
    const freeSwing = lerp(swing * 0.8, CARRY_ARM_PITCH - swing * 0.08, carry);
    const guardSway = swing * 0.25 * (1 - attack);
    this.rightArm.rotation.set(
      lerp(freeSwing, pose.x + guardSway, wield),
      pose.y * wield,
      lerp(0.25 * carry, pose.z, wield),
    );
    this.handSocket.rotation.x = Math.PI - pose.grip;

    const bob = Math.abs(Math.sin(this.runPhase)) * 0.12 * run;
    const lean = 0.18 * run * (1 - 0.5 * carry) - flinch + pose.lean * wield;
    // Lying down = tipping backward around the feet, onto the back.
    const awake = 1 - this.sleepBlend;
    this.body.position.y = lerp(bob + pose.lift * wield, LYING_LIFT, this.sleepBlend);
    this.body.rotation.x = lerp(lean, -Math.PI / 2, this.sleepBlend);
    this.body.rotation.y = pose.twist * wield * awake;
    // The cape trails behind with the speed and flutters with the stride.
    this.outfitSockets.back.rotation.x = 0.06 + 0.5 * run + Math.sin(this.runPhase * 2) * 0.06 * run;
  }

  /** Advances the casting gesture; returns how far the left arm is raised into it, 0 to 1. */
  private updateCast(dt: number): number {
    if (!this.castGesture) return 0;
    this.castTime += dt / this.castDuration;
    if (this.castTime >= 1) {
      this.castGesture = null;
      return 0;
    }
    const t = this.castTime;
    return t < CAST_REACH ? easeOutCubic(t / CAST_REACH) : 1 - easeInOutCubic((t - CAST_REACH) / (1 - CAST_REACH));
  }

  /** Samples the sword pose of the current swing (or the guard); returns the attack intensity, 0 to 1. */
  private updateSwordPose(dt: number): number {
    const move = this.swingMove;
    if (!move) {
      Object.assign(this.pose, GUARD);
      return 0;
    }
    this.swingTime += dt / this.swingDuration;
    if (this.cocked) this.swingTime = Math.min(this.swingTime, SWING_PHASES.windupEnd);
    if (this.swingTime >= 1) {
      this.swingMove = null;
      Object.assign(this.pose, GUARD);
      return 0;
    }

    const t = this.swingTime;
    const { windupEnd, strikeEnd } = SWING_PHASES;
    const { windup, strike, hop } = SWINGS[move];
    if (t < windupEnd) {
      lerpPose(this.pose, GUARD, windup, easeOutCubic(t / windupEnd));
    } else if (t < strikeEnd) {
      const k = (t - windupEnd) / (strikeEnd - windupEnd);
      lerpPose(this.pose, windup, strike, easeInOutCubic(k));
      this.pose.lift += hop * Math.sin(Math.PI * k);
    } else {
      const k = easeInOutCubic((t - strikeEnd) / (1 - strikeEnd));
      lerpPose(this.pose, strike, GUARD, k);
      // Unwind to the nearest full turn so a spin ends facing forward instead of spinning back.
      this.pose.twist = THREE.MathUtils.lerp(strike.twist, Math.round(strike.twist / TAU) * TAU, k);
    }
    return Math.sin(Math.PI * t);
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

function lerpPose(out: SwordPose, a: Readonly<SwordPose>, b: Readonly<SwordPose>, t: number): void {
  const { lerp } = THREE.MathUtils;
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.z = lerp(a.z, b.z, t);
  out.grip = lerp(a.grip, b.grip, t);
  out.twist = lerp(a.twist, b.twist, t);
  out.lean = lerp(a.lean, b.lean, t);
  out.lift = lerp(a.lift, b.lift, t);
  out.pull = lerp(a.pull, b.pull, t);
}
