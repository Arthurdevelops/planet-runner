import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { projectOnTangent, pushOutOfCircle, walkOnSphere } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, type ItemId, type WeaponId } from "@/game/items/catalog";
import { createArrow, createItemModel, type ItemModel } from "@/game/items/models";
import { SWING_PHASES, type Pierce } from "./moves";
import type { PierceTarget, Thrower, ThrowTerrain } from "./SpearThrow";
import type { HeldItemSource, Shaker } from "./SwordCombat";

/** An arrow out of the bow: flying, then stuck (in the ground or a tree) until it fades away. */
interface Arrow {
  readonly object: THREE.Group;
  /** Unit direction of the point under the tip, tangent heading, and the arrow's axis (nock → tip). */
  readonly direction: THREE.Vector3;
  readonly heading: THREE.Vector3;
  readonly axis: THREE.Vector3;
  readonly pass: { -readonly [K in keyof Pierce]: Pierce[K] };
  altitude: number;
  climb: number;
  speed: number;
  state: "idle" | "flying" | "stuck";
  /** Seconds since it got stuck. */
  age: number;
  /** Order of release, to reuse the oldest arrow when all of them are out. */
  shot: number;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
/** The arrow leaves the bow this far ahead of the character. */
const RELEASE_AHEAD = 0.5;
/** How deep the tip sinks into the ground. */
const BURIAL = 0.12;
/** Radius of the shaft against obstacles. */
const SHAFT_RADIUS = 0.03;

/**
 * Bow: shows the held bow in the character's hand. Pressing the attack input (key or left click) raises the bow
 * and draws the string; the longer it is held (up to `chargeDuration`), the farther and harder the arrow flies.
 * The charge is reported by "weapon:charge-changed" (the UI gauge). On release the shot plays on, and at
 * SWING_PHASES.hit an arrow leaves the bow (the bow keeps none: arrows are endless) and flies nearly straight
 * along the character's heading. It stops in the first enemy it hits; a tree or a placed item stops it and it
 * sticks there, otherwise it plants itself into the ground. Stuck arrows fade away after a while.
 */
export class BowShot implements Updatable, Disposable {
  /** Arrows in flight or stuck. */
  readonly group = new THREE.Group();

  private weaponId: WeaponId | null = null;
  /** Model in the character's hand. */
  private weapon: ItemModel | null = null;
  /** Seconds the attack input has been held, or -1 when not charging. */
  private chargeTime = -1;
  /** Power of the current shot, 0 to 1, fixed when the attack input is released. */
  private power = 0;
  /** Seconds into the current shot, or -1 when not shooting. */
  private shotTime = -1;
  private shots = 0;
  private readonly arrows: Arrow[] = [];
  /** Reused payloads: the charge is emitted every frame while it grows. */
  private readonly chargeEvent: { weapon: WeaponId; charge: number | null } = { weapon: "bow", charge: null };
  private readonly landEvent = { position: new THREE.Vector3(), blocked: false };
  private readonly unsubscribers: (() => void)[];

  private readonly velocity = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();

  constructor(
    private readonly archer: Thrower,
    private readonly targets: PierceTarget,
    private readonly shaker: Shaker,
    store: HeldItemSource,
    private readonly terrain: ThrowTerrain,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.bow,
    controls = GAME_CONFIG.controls,
  ) {
    for (let i = 0; i < config.maxArrows; i++) {
      const object = createArrow(config);
      object.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) child.castShadow = true;
      });
      object.visible = false;
      this.group.add(object);
      this.arrows.push({
        object,
        direction: new THREE.Vector3(),
        heading: new THREE.Vector3(),
        axis: new THREE.Vector3(),
        pass: { position: new THREE.Vector3(), from: new THREE.Vector3(), radius: config.hitRadius, damage: 0, struck: new Set() },
        altitude: 0,
        climb: 0,
        speed: 0,
        state: "idle",
        age: 0,
        shot: 0,
      });
    }

    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.equip(held)),
      keyboard.onPress(controls.attack, () => this.aim()),
      keyboard.onRelease(controls.attack, () => this.loose()),
      pointer.onPress(() => this.aim()),
      pointer.onRelease(() => this.loose()),
    ];
    this.equip(store.held);
  }

  update({ dt }: FrameContext): void {
    if (this.chargeTime >= 0) this.updateCharge(dt);
    if (this.shotTime >= 0) this.updateShot(dt);
    for (const arrow of this.arrows) {
      if (arrow.state === "flying") this.fly(arrow, dt);
      else if (arrow.state === "stuck") this.fade(arrow, dt);
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.cancelCharge();
  }

  /** Syncs the bow in the archer's hand with the inventory's held item. */
  private equip(held: ItemId | null): void {
    const id = held && hasAttack(held, "shoot") ? held : null;
    if (id === this.weaponId) return;
    this.cancelCharge();
    if (this.weapon) {
      this.archer.unwield(this.weapon.object);
      disposeObject3D(this.weapon.object);
      this.weapon = null;
    }
    this.weaponId = id;
    this.shotTime = -1;
    if (!id) return;
    this.weapon = createItemModel(id);
    this.archer.wield(this.weapon.object);
  }

  /** Attack input pressed: the bow comes up and the string starts drawing. */
  private aim(): void {
    if (!this.weapon || this.chargeTime >= 0 || this.shotTime >= 0 || this.archer.asleep) return;
    this.chargeTime = 0;
    this.archer.aim("shoot", this.config.shootDuration);
    this.weapon.draw?.(0, true);
    this.emitCharge(0);
  }

  private get charge(): number {
    return Math.min(1, this.chargeTime / this.config.chargeDuration);
  }

  private updateCharge(dt: number): void {
    // Knocked out while drawing: the shot is lost.
    if (this.archer.asleep) {
      this.cancelCharge();
      return;
    }
    const before = this.charge;
    this.chargeTime += dt;
    // The string comes back as the bow rises, then a little more with the charge.
    const raise = Math.min(1, this.chargeTime / (this.config.shootDuration * SWING_PHASES.windupEnd));
    this.weapon?.draw?.(raise * (0.4 + 0.6 * this.charge), true);
    if (this.charge !== before) this.emitCharge(this.charge);
  }

  /** Attack input released: the shot plays on with the power drawn so far. */
  private loose(): void {
    if (this.chargeTime < 0) return;
    this.power = this.charge;
    this.shotTime = Math.min(this.chargeTime, this.config.shootDuration * SWING_PHASES.windupEnd);
    this.chargeTime = -1;
    this.archer.hurl();
    this.emitCharge(null);
  }

  private cancelCharge(): void {
    if (this.chargeTime < 0) return;
    this.chargeTime = -1;
    this.archer.lower();
    this.weapon?.draw?.(0, false);
    this.emitCharge(null);
  }

  private emitCharge(charge: number | null): void {
    if (this.weaponId) this.chargeEvent.weapon = this.weaponId;
    this.chargeEvent.charge = charge;
    this.events.emit("weapon:charge-changed", this.chargeEvent);
  }

  private updateShot(dt: number): void {
    // Knocked out mid-shot: the arrow is lost.
    if (this.archer.asleep) {
      this.shotTime = -1;
      this.weapon?.draw?.(0, false);
      return;
    }
    const { shootDuration } = this.config;
    const releaseTime = shootDuration * SWING_PHASES.hit;
    const before = this.shotTime;
    this.shotTime += dt;
    if (before < releaseTime && this.shotTime >= releaseTime) this.release();
    if (this.shotTime >= shootDuration) this.shotTime = -1;
  }

  /** The arrow leaves the bow, as fast and hard as drawn; the oldest arrow is reused when all are out. */
  private release(): void {
    if (!this.weapon) return;
    const arrow =
      this.arrows.find((candidate) => candidate.state === "idle") ??
      this.arrows.reduce((oldest, candidate) => (candidate.shot < oldest.shot ? candidate : oldest));
    const { config, power } = this;
    const { lerp } = THREE.MathUtils;
    const { position, forward } = this.archer;

    arrow.direction.copy(position).addScaledVector(forward, RELEASE_AHEAD).normalize();
    projectOnTangent(arrow.heading.copy(forward), arrow.direction).normalize();
    arrow.altitude = config.releaseHeight;
    arrow.climb = lerp(config.lift[0], config.lift[1], power);
    arrow.speed = lerp(config.speed[0], config.speed[1], power);
    arrow.axis.copy(arrow.heading).multiplyScalar(arrow.speed).addScaledVector(arrow.direction, arrow.climb).normalize();
    arrow.pass.position.copy(arrow.direction).multiplyScalar(this.terrain.radius);
    arrow.pass.damage = lerp(config.damage[0], config.damage[1], power);
    arrow.pass.struck.clear();
    arrow.state = "flying";
    arrow.age = 0;
    arrow.shot = ++this.shots;
    arrow.object.visible = true;
    arrow.object.scale.setScalar(1);
    this.place(arrow);

    this.weapon.draw?.(0, false);
    this.events.emit("bow:shot", { power });
  }

  private fly(arrow: Arrow, dt: number): void {
    const { config } = this;
    const radius = this.terrain.radius;
    const { pass } = arrow;
    pass.from.copy(pass.position);
    walkOnSphere(arrow.direction, arrow.heading, arrow.speed * dt, radius, this.step);
    arrow.climb -= config.gravity * dt;
    arrow.altitude += arrow.climb * dt;
    pass.position.copy(arrow.direction).multiplyScalar(radius);

    // The first enemy hit stops the arrow: it vanishes into it.
    const hits = this.targets.pierce(pass);
    if (hits > 0) {
      this.shaker.addTrauma(config.shakePerHit);
      arrow.state = "idle";
      arrow.object.visible = false;
      return;
    }

    this.velocity.copy(arrow.heading).multiplyScalar(arrow.speed).addScaledVector(arrow.direction, arrow.climb).normalize();
    arrow.axis.lerp(this.velocity, 1 - Math.exp(-config.turnSmoothing * dt)).normalize();

    if (this.hitsObstacle(arrow)) this.stick(arrow, true);
    else if (arrow.altitude <= -BURIAL) {
      arrow.altitude = -BURIAL;
      this.stick(arrow, false);
    }
    this.place(arrow);
  }

  /** Pushes the point under the arrow out of the obstacle it entered; returns whether it hit one. */
  private hitsObstacle(arrow: Arrow): boolean {
    let hit = false;
    for (const obstacle of this.terrain.obstacles) {
      hit = pushOutOfCircle(arrow.pass.position, SHAFT_RADIUS, obstacle) || hit;
    }
    if (hit) {
      arrow.direction.copy(arrow.pass.position).normalize();
      arrow.pass.position.copy(arrow.direction).multiplyScalar(this.terrain.radius);
    }
    return hit;
  }

  private stick(arrow: Arrow, blocked: boolean): void {
    arrow.state = "stuck";
    arrow.age = 0;
    this.landEvent.position.copy(arrow.pass.position);
    this.landEvent.blocked = blocked;
    this.events.emit("arrow:landed", this.landEvent);
  }

  /** Stuck: stays a while, then shrinks away. */
  private fade(arrow: Arrow, dt: number): void {
    const { stuckDuration, fadeDuration } = this.config;
    arrow.age += dt;
    const fading = (arrow.age - stuckDuration) / fadeDuration;
    if (fading <= 0) return;
    if (fading >= 1) {
      arrow.state = "idle";
      arrow.object.visible = false;
      return;
    }
    arrow.object.scale.setScalar(1 - fading);
  }

  /** Places the model's tip at the simulated point, along the arrow's axis. */
  private place(arrow: Arrow): void {
    arrow.object.position.copy(arrow.direction).multiplyScalar(this.terrain.radius + arrow.altitude);
    arrow.object.quaternion.setFromUnitVectors(Y_AXIS, arrow.axis);
  }
}
