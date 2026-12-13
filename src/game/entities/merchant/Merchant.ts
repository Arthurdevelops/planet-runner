import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { projectOnTangent, pushOutOfCircle, pushOutOfCircles, turnTowards, walkOnSphere, type Circle } from "@/math/sphere";
import { CharacterRig } from "@/game/entities/player/CharacterRig";
import type { GameEventBus } from "@/game/events/GameEvents";
import type { Vendor } from "@/game/items/catalog";
import { createItemModel } from "@/game/items/models";
import { createClayMaterial } from "@/game/rendering/clayMaterial";

/** Who the merchant trades with. */
export interface Customer {
  readonly position: THREE.Vector3;
  readonly colliderRadius: number;
  /** A sleeping customer cannot trade. */
  readonly asleep: boolean;
}

/** Ground the merchant strolls on. */
export interface MerchantTerrain {
  readonly radius: number;
  readonly obstacles: readonly Circle[];
}

/** How a merchant looks: its clothes, hat, backpack and the item in hand. */
type MerchantLook = (typeof GAME_CONFIG.merchants)[Vendor];

/** Share of the run cycle played while strolling: a calm walk, not a sprint. */
const WALK_INTENSITY = 0.45;
/** Height of the spinning coin above the merchant's feet. */
const SIGN_HEIGHT = 2.6;

/**
 * A wandering merchant (`vendor`): a clay figurine with a hat and a backpack. The weapon merchant carries spare
 * spears and a spear in hand; the provisions merchant, potion bottles and a potion in hand.
 * It strolls around the planet, stops and turns toward the customer when they come close,
 * and emits `merchant:changed` when trading becomes possible or not (the UI opens its stall,
 * the Shop accepts its items' purchases only then).
 */
export class Merchant implements Updatable, Disposable {
  readonly object = new THREE.Group();
  /** Position on the sphere surface (world space). */
  readonly position = new THREE.Vector3();
  /** Unit heading, always tangent to the sphere. */
  readonly forward = new THREE.Vector3();

  private speed = 0;
  /** Time left in the current wander leg. */
  private timer = 0;
  private turnRate = 0;
  private pausing = false;
  private canTrade: boolean | null = null;
  private readonly rig: CharacterRig;
  private readonly sign: THREE.Mesh;
  private readonly customerCircle = { position: new THREE.Vector3(), radius: 0 };

  private readonly up = new THREE.Vector3();
  private readonly toCustomer = new THREE.Vector3();
  private readonly step = new THREE.Quaternion();
  private readonly right = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();

  constructor(
    private readonly terrain: MerchantTerrain,
    private readonly customer: Customer,
    private readonly events: GameEventBus,
    readonly vendor: Vendor,
    private readonly config = GAME_CONFIG.merchant,
    look: MerchantLook = GAME_CONFIG.merchants[vendor],
  ) {
    this.rig = new CharacterRig(look);
    for (const accessory of createAccessories(look)) this.rig.attach(accessory);
    this.rig.wield(createItemModel(look.wields).object);
    this.sign = createSign(look.signColor);
    this.sign.position.y = SIGN_HEIGHT;
    this.object.add(this.rig.root, this.sign);

    // Starts a short walk away from the customer, so they meet early; each merchant on its own side.
    const home = this.up.copy(customer.position).normalize();
    const reference = Math.abs(home.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const axis = projectOnTangent(reference, home).normalize().applyAxisAngle(home, look.spawnHeading);
    this.position.copy(home).applyAxisAngle(axis, look.spawnAngle).setLength(terrain.radius);
    this.up.copy(this.position).normalize();
    projectOnTangent(this.forward.randomDirection(), this.up).normalize();
    this.sync();
  }

  update({ dt, elapsed }: FrameContext): void {
    const { config, customer } = this;
    const up = this.up.copy(this.position).normalize();
    const distance = this.position.distanceTo(customer.position);
    const greeting = !customer.asleep && distance < config.greetRadius;

    let desiredSpeed = 0;
    if (greeting) {
      projectOnTangent(this.toCustomer.copy(customer.position).sub(this.position), up);
      if (this.toCustomer.lengthSq() > 1e-8) {
        turnTowards(this.forward, this.toCustomer.normalize(), up, config.turnSpeed * dt);
      }
    } else {
      this.timer -= dt;
      if (this.timer <= 0) this.pickWanderLeg();
      this.forward.applyAxisAngle(up, this.turnRate * dt);
      desiredSpeed = this.pausing ? 0 : config.wanderSpeed;
    }
    this.speed = THREE.MathUtils.damp(this.speed, desiredSpeed, config.acceleration, dt);
    walkOnSphere(this.position, this.forward, this.speed * dt, this.terrain.radius, this.step);

    const blocked = pushOutOfCircles(this.position, config.colliderRadius, this.terrain.obstacles);
    if (blocked && !greeting) this.timer = 0; // bumped into something: pick a new direction
    if (!customer.asleep) {
      this.customerCircle.position.copy(customer.position);
      this.customerCircle.radius = customer.colliderRadius;
      pushOutOfCircle(this.position, config.colliderRadius, this.customerCircle);
    }

    this.position.setLength(this.terrain.radius);
    up.copy(this.position).normalize();
    projectOnTangent(this.forward, up).normalize();

    this.rig.animate(dt, (this.speed / config.wanderSpeed) * WALK_INTENSITY, this.speed);
    this.sign.position.y = SIGN_HEIGHT + Math.sin(elapsed * 2.2) * 0.08;
    this.sign.rotation.y = elapsed * 1.6;
    this.sync();

    this.setCanTrade(!customer.asleep && distance < config.tradeRadius);
  }

  /** Leaving the scene ends any trade in progress. */
  dispose(): void {
    if (this.canTrade) this.setCanTrade(false);
  }

  private setCanTrade(canTrade: boolean): void {
    if (canTrade === this.canTrade) return;
    this.canTrade = canTrade;
    this.events.emit("merchant:changed", { vendor: this.vendor, canTrade });
  }

  private pickWanderLeg(): void {
    const { randFloat, randFloatSpread } = THREE.MathUtils;
    this.pausing = Math.random() < 0.35;
    this.turnRate = this.pausing ? 0 : randFloatSpread(2 * this.config.wanderTurnRate);
    this.timer = this.pausing ? randFloat(1.5, 3.5) : randFloat(2, 5);
  }

  private sync(): void {
    const up = this.up.copy(this.position).normalize();
    this.right.crossVectors(up, this.forward);
    this.basis.makeBasis(this.right, up, this.forward);
    this.object.quaternion.setFromRotationMatrix(this.basis);
    this.object.position.copy(this.position);
  }
}

/**
 * Wide-brimmed hat and a backpack with spare spears (or potion bottles) sticking out, in the figurine's body frame
 * (+Z front).
 */
function createAccessories(config: MerchantLook): THREE.Object3D[] {
  const hatMaterial = createClayMaterial({ color: config.hatColor });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 28), hatMaterial);
  brim.position.y = 1.88;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.28, 22), hatMaterial);
  crown.position.y = 2.02;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.247, 0.252, 0.06, 22),
    createClayMaterial({ color: config.hatBandColor }),
  );
  band.position.y = 1.93;

  const pack = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 20, 14).scale(1, 1.2, 0.6),
    createClayMaterial({ color: config.packColor }),
  );
  pack.position.set(0, 1.1, -0.38);

  const spare = config.pack === "spears" ? createSpareSpears() : createSpareBottles();
  const accessories = [brim, crown, band, pack, spare];
  for (const accessory of accessories) {
    accessory.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
  }
  return accessories;
}

/** Two spare spears sticking out of the backpack. */
function createSpareSpears(): THREE.Group {
  const spare = new THREE.Group();
  const wood = createClayMaterial({ color: GAME_CONFIG.spear.shaftColor, roughness: 0.9 });
  const metal = createClayMaterial({ color: GAME_CONFIG.spear.headColor, roughness: 0.3, metalness: 0.5, clearcoat: 1 });
  const shaftGeometry = new THREE.CylinderGeometry(0.036, 0.036, 1, 10);
  const headGeometry = new THREE.ConeGeometry(0.065, 0.18, 10).translate(0, 0.59, 0);
  for (const side of [-1, 1]) {
    const shaft = new THREE.Mesh(shaftGeometry, wood);
    shaft.add(new THREE.Mesh(headGeometry, metal));
    shaft.position.set(side * 0.1, 1.42, -0.44);
    shaft.rotation.set(-0.25, 0, side * 0.18);
    spare.add(shaft);
  }
  return spare;
}

/** Three potion bottles peeking out of the top of the backpack. */
function createSpareBottles(): THREE.Group {
  const spare = new THREE.Group();
  const placements = [
    { id: "healthPotion", x: -0.12, tilt: 0.3 },
    { id: "manaPotion", x: 0.02, tilt: -0.05 },
    { id: "respecPotion", x: 0.14, tilt: -0.35 },
  ] as const;
  for (const { id, x, tilt } of placements) {
    const bottle = createItemModel(id).object;
    bottle.scale.setScalar(0.8);
    bottle.position.set(x, 1.4, -0.42);
    bottle.rotation.set(-0.2, 0, tilt);
    spare.add(bottle);
  }
  return spare;
}

/** Golden coin spinning above the head, so the merchant can be spotted from afar. */
function createSign(color: number): THREE.Mesh {
  const sign = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24).rotateX(Math.PI / 2),
    createClayMaterial({
      color,
      roughness: 0.35,
      metalness: 0.4,
      clearcoat: 0.6,
      emissive: color,
      emissiveIntensity: 0.3,
    }),
  );
  sign.castShadow = true;
  return sign;
}
