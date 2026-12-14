import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { projectOnTangent, pushOutOfCircle, walkOnSphere } from "@/math/sphere";
import type { CombatPower } from "@/game/character/stats";
import type { GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, ITEMS, typeWithAttack, type ItemId, type TypeOfAttack, type WeaponId } from "@/game/items/catalog";
import { BOLT_SCALE, createArrow, createItemModel, type ItemModel } from "@/game/items/models";
import { weaponEffects } from "./elements";
import { SWING_PHASES, type Pierce } from "./moves";
import type { PierceTarget, Thrower, ThrowTerrain } from "./SpearThrow";
import type { HeldItemSource, Shaker } from "./SwordCombat";

/** Weapon types that shoot (BowShot). */
type ShooterId = TypeOfAttack<"shoot">;

/** Tuning of a bow or a crossbow; see `GAME_CONFIG.bow`. */
type ShooterSettings = typeof GAME_CONFIG.bow | typeof GAME_CONFIG.crossbow;

const SHOOTERS: Readonly<Record<ShooterId, ShooterSettings>> = { bow: GAME_CONFIG.bow, crossbow: GAME_CONFIG.crossbow };

/** An arrow (or a bolt) out of the bow: flying, then stuck (in the ground or a tree) until it fades away. */
interface Arrow {
  readonly object: THREE.Group;
  /** Tuning of the weapon that shoots it. */
  readonly settings: ShooterSettings;
  readonly scale: THREE.Vector3;
  /** Unit direction of the point under the tip, tangent heading, and the arrow's axis (nock → tip). */
  readonly direction: THREE.Vector3;
  readonly heading: THREE.Vector3;
  readonly axis: THREE.Vector3;
  readonly pass: { -readonly [K in keyof Pierce]: Pierce[K] };
  altitude: number;
  climb: number;
  speed: number;
  /** Enemies it may still go through before stopping. */
  pierces: number;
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
 * Bow and crossbow: shows the held one in the character's hand, each with its own tuning (`GAME_CONFIG.bow`,
 * `GAME_CONFIG.crossbow`) and its own pool of arrows or bolts. For the bow: Pressing the attack input (key or left click) raises the bow
 * and draws the string; the longer it is held (up to `chargeDuration`), the farther and harder the arrow flies.
 * The charge is reported by "weapon:charge-changed" (the UI gauge). On release the shot plays on, and at
 * SWING_PHASES.hit an arrow leaves the bow (the bow keeps none: arrows are endless) and flies nearly straight
 * along the character's heading. It stops in the first enemy it hits (a crossbow bolt goes through `pierces` of
 * them); a tree or a placed item stops it and it sticks there, otherwise it plants itself into the ground.
 * Stuck arrows fade away after a while.
 */
export class BowShot implements Updatable, Disposable {
  /** Arrows in flight or stuck. */
  readonly group = new THREE.Group();

  private weaponId: WeaponId | null = null;
  /** Type of the weapon in hand: its tuning and its pool of arrows. */
  private shooter: ShooterId = "bow";
  /** Model in the character's hand. */
  private weapon: ItemModel | null = null;
  /** Tuning of the weapon in hand. */
  private config: ShooterSettings;
  /** Seconds the attack input has been held, or -1 when not charging. */
  private chargeTime = -1;
  /** Power of the current shot, 0 to 1, fixed when the attack input is released. */
  private power = 0;
  /** Seconds into the current shot, or -1 when not shooting. */
  private shotTime = -1;
  private shots = 0;
  private readonly pools: Readonly<Record<ShooterId, Arrow[]>>;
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
    private readonly combatPower: CombatPower,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    private readonly events: GameEventBus,
    private readonly shooters = SHOOTERS,
    controls = GAME_CONFIG.controls,
  ) {
    this.config = shooters.bow;
    const pool = (id: ShooterId): Arrow[] => {
      const settings = shooters[id];
      const scale = id === "crossbow" ? BOLT_SCALE : new THREE.Vector3(1, 1, 1);
      return Array.from({ length: settings.maxArrows }, () => {
        const object = createArrow(settings);
        object.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) child.castShadow = true;
        });
        object.visible = false;
        this.group.add(object);
        const arrow: Arrow = {
          object,
          settings,
          scale,
          direction: new THREE.Vector3(),
          heading: new THREE.Vector3(),
          axis: new THREE.Vector3(),
          pass: { position: new THREE.Vector3(), from: new THREE.Vector3(), radius: settings.hitRadius, damage: 0, struck: new Set() },
          altitude: 0,
          climb: 0,
          speed: 0,
          pierces: 0,
          state: "idle",
          age: 0,
          shot: 0,
        };
        this.arrows.push(arrow);
        return arrow;
      });
    };
    this.pools = { bow: pool("bow"), crossbow: pool("crossbow") };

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
    // A faster attack draws and shoots faster: its timings run on a quicker clock.
    const attackDt = dt * this.combatPower.attackSpeed();
    if (this.chargeTime >= 0) this.updateCharge(attackDt);
    if (this.shotTime >= 0) this.updateShot(attackDt);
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
    this.shooter = typeWithAttack(id, "shoot")!;
    this.config = this.shooters[this.shooter];
    this.weapon = createItemModel(id);
    this.archer.wield(this.weapon.object);
  }

  /** Attack input pressed: the bow comes up and the string starts drawing. */
  private aim(): void {
    if (!this.weapon || this.chargeTime >= 0 || this.shotTime >= 0 || this.archer.asleep) return;
    this.chargeTime = 0;
    this.archer.aim("shoot", this.config.shootDuration / this.combatPower.attackSpeed());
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

  /**
   * The arrow leaves the bow, as fast and hard as drawn; the oldest arrow is reused when all are out. A volley bow
   * (the Dawn bow) looses several at once, fanned out around the aim.
   */
  private release(): void {
    if (!this.weapon || !this.weaponId) return;
    const volley = ITEMS[this.weaponId].volley;
    const arrows = volley?.arrows ?? 1;
    for (let i = 0; i < arrows; i++) this.fire(volley ? (i - (arrows - 1) / 2) * volley.spread : 0);
    this.weapon.draw?.(0, false);
    this.events.emit("bow:shot", { power: this.power });
  }

  /** Sends an arrow off, `yaw` radians to the left of the aim. */
  private fire(yaw: number): void {
    const weaponId = this.weaponId!;
    const pool = this.pools[this.shooter];
    const arrow =
      pool.find((candidate) => candidate.state === "idle") ??
      pool.reduce((oldest, candidate) => (candidate.shot < oldest.shot ? candidate : oldest));
    const { config, power } = this;
    const { lerp } = THREE.MathUtils;
    const { position, forward } = this.archer;

    arrow.direction.copy(position).addScaledVector(forward, RELEASE_AHEAD).normalize();
    projectOnTangent(arrow.heading.copy(forward), arrow.direction).normalize();
    if (yaw !== 0) arrow.heading.applyAxisAngle(arrow.direction, yaw);
    arrow.altitude = config.releaseHeight;
    arrow.climb = lerp(config.lift[0], config.lift[1], power);
    arrow.speed = lerp(config.speed[0], config.speed[1], power);
    arrow.axis.copy(arrow.heading).multiplyScalar(arrow.speed).addScaledVector(arrow.direction, arrow.climb).normalize();
    arrow.pass.position.copy(arrow.direction).multiplyScalar(this.terrain.radius);
    arrow.pass.damage = lerp(config.damage[0], config.damage[1], power) * this.combatPower.weapon(weaponId);
    arrow.pass.struck.clear();
    arrow.pass.effects = weaponEffects(weaponId);
    arrow.pierces = config.pierces;
    arrow.state = "flying";
    arrow.age = 0;
    arrow.shot = ++this.shots;
    arrow.object.visible = true;
    arrow.object.scale.copy(arrow.scale);
    this.place(arrow);
  }

  private fly(arrow: Arrow, dt: number): void {
    const config = arrow.settings;
    const radius = this.terrain.radius;
    const { pass } = arrow;
    pass.from.copy(pass.position);
    walkOnSphere(arrow.direction, arrow.heading, arrow.speed * dt, radius, this.step);
    arrow.climb -= config.gravity * dt;
    arrow.altitude += arrow.climb * dt;
    pass.position.copy(arrow.direction).multiplyScalar(radius);

    // The first enemy hit stops an arrow: it vanishes into it. A bolt goes through a few more first.
    const hits = this.targets.pierce(pass);
    if (hits > 0) {
      this.shaker.addTrauma(config.shakePerHit);
      arrow.pierces -= hits;
      if (arrow.pierces <= 0) {
        arrow.state = "idle";
        arrow.object.visible = false;
        return;
      }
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
    const { stuckDuration, fadeDuration } = arrow.settings;
    arrow.age += dt;
    const fading = (arrow.age - stuckDuration) / fadeDuration;
    if (fading <= 0) return;
    if (fading >= 1) {
      arrow.state = "idle";
      arrow.object.visible = false;
      return;
    }
    arrow.object.scale.copy(arrow.scale).multiplyScalar(1 - fading);
  }

  /** Places the model's tip at the simulated point, along the arrow's axis. */
  private place(arrow: Arrow): void {
    arrow.object.position.copy(arrow.direction).multiplyScalar(this.terrain.radius + arrow.altitude);
    arrow.object.quaternion.setFromUnitVectors(Y_AXIS, arrow.axis);
  }
}
