import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { projectOnTangent, pushOutOfCircle, walkOnSphere, type Circle } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, type ItemId, type WeaponId } from "@/game/items/catalog";
import { createItemModel, SPEAR_TIP, type ItemModel } from "@/game/items/models";
import { SWING_PHASES, type Pierce } from "./moves";
import type { Shaker } from "./SwordCombat";

/** Character able to throw the weapon it wields. */
export interface Thrower {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly colliderRadius: number;
  readonly asleep: boolean;
  wield(object: THREE.Object3D): void;
  /** Empties the hand only if it still holds `object` (another weapon may have replaced it). */
  unwield(object: THREE.Object3D): void;
  /** Plays the throwing motion over `duration` seconds. */
  hurl(duration: number): void;
}

/** What a thrown weapon goes through (the wolf pack); returns how many new targets were hit. */
export interface PierceTarget {
  pierce(pierce: Pierce): number;
}

/** Visual feedback of a landing (CombatEffects). */
export interface LandingFeedback {
  thud(position: THREE.Vector3): void;
}

/** The inventory, seen from a weapon that leaves the hand and comes back. */
export interface ThrownItemStore {
  readonly held: ItemId | null;
  /** The held item left the hand but stays owned until `retrieve`. */
  releaseHeld(): void;
  /** Picked back up: into the hand if it is empty, otherwise into the bag. */
  retrieve(id: ItemId): void;
}

/** Ground the spear flies over: obstacles (trees, placed items) stop it. */
export interface ThrowTerrain {
  readonly radius: number;
  readonly obstacles: readonly Circle[];
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
/** Radius of the spear's shaft against obstacles. */
const SHAFT_RADIUS = 0.08;
/** The spear leaves the hand this far ahead of the character. */
const RELEASE_AHEAD = 0.5;

/**
 * Spear throwing: shows the held thrown weapon in the character's hand and, on attack input
 * (key or left click), plays the throw. At SWING_PHASES.hit the spear leaves the hand (the inventory
 * keeps it as "away"), flies in a low arc along the character's heading and pierces every wolf
 * on its way, each one once. An obstacle stops it; it then plants itself into the ground.
 * Walking over the planted spear picks it back up.
 */
export class SpearThrow implements Updatable, Disposable {
  /** The spear in flight or planted, and the ring marking it. */
  readonly group = new THREE.Group();

  private weaponId: WeaponId | null = null;
  /** Model in the character's hand. */
  private weapon: ItemModel | null = null;
  /** Seconds into the current throw, or -1 when not throwing. */
  private throwTime = -1;
  /** The spear out of the hand: flying, then planted. */
  private thrownId: WeaponId | null = null;
  private thrown: ItemModel | null = null;
  private flying = false;

  /** Flight state: unit direction of the point under the tip, tangent heading, tip altitude and speeds. */
  private readonly direction = new THREE.Vector3();
  private readonly heading = new THREE.Vector3();
  private altitude = 0;
  private climb = 0;
  private speed = 0;
  /** Axis of the spear (grip → tip), easing toward its velocity. */
  private readonly axis = new THREE.Vector3();
  private readonly pass: Pierce;
  private readonly marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly unsubscribers: (() => void)[];

  private readonly velocity = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();

  constructor(
    private readonly thrower: Thrower,
    private readonly targets: PierceTarget,
    private readonly feedback: LandingFeedback,
    private readonly shaker: Shaker,
    private readonly store: ThrownItemStore,
    private readonly terrain: ThrowTerrain,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    events: GameEventBus,
    private readonly config = GAME_CONFIG.spear,
    controls = GAME_CONFIG.controls,
  ) {
    this.pass = {
      position: new THREE.Vector3(),
      from: new THREE.Vector3(),
      radius: config.hitRadius,
      damage: config.damage,
      struck: new Set(),
    };
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: config.markerColor, transparent: true, opacity: 0.7, depthWrite: false }),
    );
    this.marker.visible = false;
    this.group.add(this.marker);

    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.equip(held)),
      keyboard.onPress(controls.attack, () => this.attack()),
      pointer.onPress(() => this.attack()),
    ];
    this.equip(store.held);
  }

  update({ dt, elapsed }: FrameContext): void {
    if (this.throwTime >= 0) this.updateThrow(dt);
    if (!this.thrown) return;
    if (this.flying) this.fly(dt);
    else this.lie(elapsed);
  }

  /** The world goes away with the scene: a spear left in it goes back to the inventory instead of being lost. */
  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    if (this.thrownId) this.store.retrieve(this.thrownId);
  }

  /** Syncs the weapon in the thrower's hand with the inventory's held item. */
  private equip(held: ItemId | null): void {
    const id = held && hasAttack(held, "throw") ? held : null;
    if (id === this.weaponId) return;
    if (this.weapon) {
      this.thrower.unwield(this.weapon.object);
      disposeObject3D(this.weapon.object);
      this.weapon = null;
    }
    this.weaponId = id;
    this.throwTime = -1;
    if (!id) return;
    this.weapon = createItemModel(id);
    this.thrower.wield(this.weapon.object);
  }

  private attack(): void {
    if (!this.weapon || this.throwTime >= 0 || this.thrower.asleep) return;
    this.throwTime = 0;
    this.thrower.hurl(this.config.throwDuration);
  }

  private updateThrow(dt: number): void {
    // Knocked out mid-throw: the spear stays in hand.
    if (this.thrower.asleep) {
      this.throwTime = -1;
      return;
    }
    const { throwDuration } = this.config;
    const releaseTime = throwDuration * SWING_PHASES.hit;
    const before = this.throwTime;
    this.throwTime += dt;
    if (before < releaseTime && this.throwTime >= releaseTime) this.release();
    if (this.throwTime >= throwDuration) this.throwTime = -1;
  }

  /** The spear leaves the hand: the model moves from the character to the world. */
  private release(): void {
    const weapon = this.weapon;
    const id = this.weaponId;
    if (!weapon || !id) return;
    const { config } = this;
    const { position, forward } = this.thrower;

    this.direction.copy(position).addScaledVector(forward, RELEASE_AHEAD).normalize();
    projectOnTangent(this.heading.copy(forward), this.direction).normalize();
    this.altitude = config.releaseHeight;
    this.climb = config.lift;
    this.speed = config.speed;
    this.axis.copy(this.heading).multiplyScalar(this.speed).addScaledVector(this.direction, this.climb).normalize();
    this.pass.position.copy(this.direction).multiplyScalar(this.terrain.radius);
    this.pass.struck.clear();

    this.thrower.unwield(weapon.object);
    // Handed over to the flight before the inventory update, so equip() does not dispose it.
    this.weapon = null;
    this.thrown = weapon;
    this.thrownId = id;
    this.flying = true;
    this.group.add(weapon.object);
    this.placeSpear();
    this.store.releaseHeld();
  }

  private fly(dt: number): void {
    const { config } = this;
    const radius = this.terrain.radius;
    this.pass.from.copy(this.pass.position);
    walkOnSphere(this.direction, this.heading, this.speed * dt, radius, this.step);
    this.climb -= config.gravity * dt;
    this.altitude += this.climb * dt;
    this.pass.position.copy(this.direction).multiplyScalar(radius);

    // Obstacles stop the spear dead: it drops at their foot.
    if (this.speed > 0 && this.hitsObstacle()) {
      this.speed = 0;
      this.climb = Math.min(this.climb, 0);
    }

    const hits = this.targets.pierce(this.pass);
    if (hits > 0) this.shaker.addTrauma(config.shakePerHit * Math.min(hits, 3));

    this.velocity.copy(this.heading).multiplyScalar(this.speed).addScaledVector(this.direction, this.climb).normalize();
    this.axis.lerp(this.velocity, 1 - Math.exp(-config.turnSmoothing * dt)).normalize();

    if (this.altitude <= -config.burial) this.land();
    this.placeSpear();
  }

  /** Pushes the point under the spear out of the obstacle it entered; returns whether it hit one. */
  private hitsObstacle(): boolean {
    let hit = false;
    for (const obstacle of this.terrain.obstacles) {
      hit = pushOutOfCircle(this.pass.position, SHAFT_RADIUS, obstacle) || hit;
    }
    if (hit) {
      this.direction.copy(this.pass.position).normalize();
      this.pass.position.copy(this.direction).multiplyScalar(this.terrain.radius);
    }
    return hit;
  }

  private land(): void {
    this.flying = false;
    this.altitude = -this.config.burial;
    this.feedback.thud(this.pass.position);
    this.marker.position.copy(this.pass.position).addScaledVector(this.direction, 0.04);
    this.marker.quaternion.setFromUnitVectors(Y_AXIS, this.direction);
    this.marker.visible = true;
  }

  /** Planted: the ring pulses until the thrower walks over the spear and picks it up. */
  private lie(elapsed: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4);
    this.marker.scale.setScalar(1 + 0.25 * pulse);
    this.marker.material.opacity = 0.35 + 0.45 * pulse;

    const { thrower } = this;
    if (thrower.asleep) return;
    if (thrower.position.distanceTo(this.pass.position) > this.config.pickupDistance + thrower.colliderRadius) return;
    this.pickUp();
  }

  private pickUp(): void {
    const { thrown, thrownId } = this;
    if (!thrown || !thrownId) return;
    this.group.remove(thrown.object);
    disposeObject3D(thrown.object);
    this.thrown = null;
    this.thrownId = null;
    this.marker.visible = false;
    // Back in the hand (a fresh model is built by equip) or in the bag if the hands are busy.
    this.store.retrieve(thrownId);
  }

  /** Places the model so its tip sits at the simulated point, along the spear's axis. */
  private placeSpear(): void {
    const object = this.thrown?.object;
    if (!object) return;
    this.tip.copy(this.direction).multiplyScalar(this.terrain.radius + this.altitude);
    object.position.copy(this.tip).addScaledVector(this.axis, -SPEAR_TIP);
    object.quaternion.setFromUnitVectors(Y_AXIS, this.axis);
  }
}
