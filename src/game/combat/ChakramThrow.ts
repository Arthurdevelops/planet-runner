import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import type { CombatPower } from "@/game/character/stats";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, ITEMS, type ItemId, type WeaponId } from "@/game/items/catalog";
import { createItemModel, type ItemModel } from "@/game/items/models";
import { CHAKRAM_CENTER } from "@/game/items/weaponModels";
import { projectOnTangent, walkOnSphere } from "@/math/sphere";
import { weaponEffects } from "./elements";
import { SWING_PHASES, type Pierce } from "./moves";
import type { PierceTarget, ThrownItemStore, Thrower, ThrowTerrain } from "./SpearThrow";
import type { Shaker } from "./SwordCombat";

/** What a chakram goes through, and where a bouncing one goes next: the nearest enemy not hit yet. */
export interface BounceTarget extends PierceTarget {
  nearest(position: THREE.Vector3, range: number, exclude: ReadonlySet<unknown>, out: THREE.Vector3): boolean;
}

const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** A bouncing chakram flies this far past its new target before turning back, if it bounces no more. */
const BOUNCE_OVERSHOOT = 1.5;
/** The chakram leaves the hand this far ahead of the character. */
const RELEASE_AHEAD = 0.5;
/** Radius of the ring against obstacles. */
const RING_RADIUS = CHAKRAM_CENTER;

/**
 * Chakram: shows the held chakram in the character's hand. A press of the attack input (key or left click) plays a
 * quick throw (no charge); at SWING_PHASES.hit the chakram leaves the hand (the inventory keeps it as "away") and
 * flies straight out, spinning flat, at a constant height, slicing through every enemy on its way (each one once).
 * At the end of its range, or on an obstacle, it turns back and homes in on the thrower, slicing through the
 * enemies again (it flies over the obstacles on the way back), and returns to the hand by itself
 * (`chakram:caught`): back in hand, or slung across the back if another weapon was drawn meanwhile.
 * A bouncing chakram (the astral chakram) goes on from an enemy hit on the way out to the nearest enemy not hit yet
 * within `bounceRange`, up to `bounces` times, before turning back.
 */
export class ChakramThrow implements Updatable, Disposable {
  /** The chakram in flight. */
  readonly group = new THREE.Group();

  private weaponId: WeaponId | null = null;
  /** Model in the character's hand. */
  private weapon: ItemModel | null = null;
  /** Seconds into the current throw, or -1 when not throwing. */
  private throwTime = -1;
  /** The chakram out of the hand, and which way it flies. */
  private thrownId: WeaponId | null = null;
  private thrown: ItemModel | null = null;
  private returning = false;
  /** Point of the surface under the ring's center, tangent heading, distance flown out, spin angle. */
  private readonly ground = new THREE.Vector3();
  private readonly heading = new THREE.Vector3();
  private travelled = 0;
  private spin = 0;
  /** Bounces left on the way out. */
  private bounces = 0;
  private readonly bounceTarget = new THREE.Vector3();
  private readonly pass: { -readonly [K in keyof Pierce]: Pierce[K] };
  /** Reused payload: its position is the point under the chakram. */
  private readonly catchEvent: { position: THREE.Vector3 };
  private readonly unsubscribers: (() => void)[];

  private readonly up = new THREE.Vector3();
  private readonly toThrower = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();

  constructor(
    private readonly thrower: Thrower,
    private readonly targets: BounceTarget,
    private readonly shaker: Shaker,
    private readonly store: ThrownItemStore,
    private readonly terrain: ThrowTerrain,
    private readonly combatPower: CombatPower,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.chakram,
    controls = GAME_CONFIG.controls,
  ) {
    this.pass = {
      position: new THREE.Vector3(),
      from: new THREE.Vector3(),
      radius: config.hitRadius,
      damage: config.damage,
      struck: new Set(),
    };
    this.catchEvent = { position: this.pass.position };
    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.equip(held)),
      keyboard.onPress(controls.attack, () => this.fling()),
      pointer.onPress(() => this.fling()),
    ];
    this.equip(store.held);
  }

  update({ dt }: FrameContext): void {
    if (this.throwTime >= 0) this.updateThrow(dt * this.combatPower.attackSpeed());
    if (this.thrown) this.fly(dt);
  }

  /** The world goes away with the scene: a chakram in flight goes back to the inventory instead of being lost. */
  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    if (this.thrownId) this.store.retrieve(this.thrownId);
  }

  /** Syncs the chakram in the thrower's hand with the inventory's held item. */
  private equip(held: ItemId | null): void {
    const id = held && hasAttack(held, "return") ? held : null;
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

  /** Attack input pressed: a quick throw, without charging. */
  private fling(): void {
    if (!this.weapon || this.throwTime >= 0 || this.thrower.asleep) return;
    this.throwTime = 0;
    this.thrower.aim("throw", this.config.throwDuration / this.combatPower.attackSpeed());
    this.thrower.hurl();
  }

  private updateThrow(dt: number): void {
    // Knocked out mid-throw: the chakram stays in hand.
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

  /** The chakram leaves the hand: the model moves from the character to the world. */
  private release(): void {
    const weapon = this.weapon;
    const id = this.weaponId;
    if (!weapon || !id) return;
    const { position, forward } = this.thrower;
    const up = this.up.copy(position).normalize();
    this.ground.copy(position);
    projectOnTangent(this.heading.copy(forward), up).normalize();
    walkOnSphere(this.ground, this.heading, RELEASE_AHEAD, this.terrain.radius, this.step);
    this.pass.position.copy(this.ground);
    this.pass.damage = this.config.damage * this.combatPower.weapon(id);
    this.pass.effects = weaponEffects(id);
    this.pass.struck.clear();
    this.travelled = 0;
    this.returning = false;
    this.bounces = ITEMS[id].bounces ?? 0;

    this.thrower.unwield(weapon.object);
    // Handed over to the flight before the inventory update, so equip() does not dispose it.
    this.weapon = null;
    this.thrown = weapon;
    this.thrownId = id;
    this.group.add(weapon.object);
    this.place();
    this.store.releaseHeld();
    this.events.emit("chakram:thrown", {});
  }

  private fly(dt: number): void {
    const { config } = this;
    const radius = this.terrain.radius;
    this.pass.from.copy(this.pass.position);
    if (!this.returning) {
      const distance = config.outSpeed * dt;
      walkOnSphere(this.ground, this.heading, distance, radius, this.step);
      this.travelled += distance;
      if (this.travelled >= config.range || this.hitsObstacle()) this.turnBack();
    } else {
      const up = this.up.copy(this.ground).normalize();
      projectOnTangent(this.toThrower.copy(this.thrower.position).sub(this.ground), up);
      const distance = this.toThrower.length();
      if (distance < config.catchDistance + this.thrower.colliderRadius) {
        this.catch();
        return;
      }
      this.heading.copy(this.toThrower).divideScalar(distance);
      walkOnSphere(this.ground, this.heading, Math.min(config.backSpeed * dt, distance), radius, this.step);
    }
    this.pass.position.copy(this.ground);
    const hits = this.targets.pierce(this.pass);
    if (hits > 0) this.shaker.addTrauma(config.shakePerHit * Math.min(hits, 3));
    if (hits > 0 && !this.returning && this.bounces > 0) this.bounce();
    this.spin += config.spin * dt;
    this.place();
  }

  /** Heads for the nearest enemy not hit yet, if one is in reach. */
  private bounce(): void {
    const range = (this.thrownId && ITEMS[this.thrownId].bounceRange) || 0;
    if (!this.targets.nearest(this.ground, range, this.pass.struck, this.bounceTarget)) return;
    const up = this.up.copy(this.ground).normalize();
    projectOnTangent(this.toThrower.copy(this.bounceTarget).sub(this.ground), up);
    const distance = this.toThrower.length();
    if (distance < 1e-4) return;
    this.heading.copy(this.toThrower).divideScalar(distance);
    this.travelled = Math.max(0, this.config.range - distance - BOUNCE_OVERSHOOT);
    this.bounces--;
  }

  /** Every enemy may be sliced again on the way back. */
  private turnBack(): void {
    this.returning = true;
    this.pass.struck.clear();
  }

  private hitsObstacle(): boolean {
    for (const obstacle of this.terrain.obstacles) {
      if (this.ground.distanceTo(obstacle.position) < obstacle.radius + RING_RADIUS) return true;
    }
    return false;
  }

  /** Back in the thrower's hand (a fresh model is built by equip), or on its back if the hands are busy. */
  private catch(): void {
    const { thrown, thrownId } = this;
    if (!thrown || !thrownId) return;
    this.group.remove(thrown.object);
    disposeObject3D(thrown.object);
    this.thrown = null;
    this.thrownId = null;
    this.events.emit("chakram:caught", this.catchEvent);
    this.store.retrieve(thrownId);
  }

  /** Lays the ring flat, `height` above its ground point, spinning around its center. */
  private place(): void {
    const object = this.thrown?.object;
    if (!object) return;
    const up = this.up.copy(this.ground).normalize();
    object.quaternion.setFromUnitVectors(Z_AXIS, up);
    object.rotateZ(this.spin);
    // The model's origin is its grip, on the rim: shift it so the ring's center sits over the ground point.
    this.offset.set(0, CHAKRAM_CENTER, 0).applyQuaternion(object.quaternion);
    object.position.copy(this.ground).addScaledVector(up, this.config.height).sub(this.offset);
  }
}
