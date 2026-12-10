import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { projectOnTangent } from "@/math/sphere";
import type { Currency, GameEventBus } from "@/game/events/GameEvents";
import { createGemGeometry, createGemMaterial } from "./GemField";

interface Collector {
  readonly position: THREE.Vector3;
}

interface Drop {
  readonly currency: Currency;
  readonly object: THREE.Group;
  /** Position of the drop's base (world space). */
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  grounded: boolean;
  yaw: number;
  spin: number;
  phase: number;
}

/** Event emitted when a drop of each currency is picked up. */
const COLLECTED = {
  gems: "gem:collected",
  pelts: "pelt:collected",
  orbs: "orb:collected",
} as const satisfies Record<Currency, string>;

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Loot of slain enemies (`enemy:killed`): wolf pelts, gems, and the monster orbs every enemy drops. Popped out of
 * the body, each drop arcs through the air, lands, then slides toward the player once close. Walking over one
 * emits `pelt:collected`, `gem:collected` or `orb:collected`, like the other sources of these currencies.
 */
export class LootDrops implements Updatable, Disposable {
  readonly group = new THREE.Group();
  private readonly drops: Drop[] = [];
  private readonly models: Readonly<Record<Currency, () => THREE.Group>>;
  /** Shared by every drop; released here since no drop may be left in the graph at disposal. */
  private readonly resources: { dispose(): void }[];
  private readonly unsubscribe: () => void;

  private readonly up = new THREE.Vector3();
  private readonly toCollector = new THREE.Vector3();

  constructor(
    private readonly planetRadius: number,
    private readonly collector: Collector,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.loot,
  ) {
    const pelt = createPeltModelFactory(config);
    const gem = createGemModelFactory(config);
    const orb = createOrbModelFactory(config);
    this.models = { pelts: pelt.create, gems: gem.create, orbs: orb.create };
    this.resources = [...pelt.resources, ...gem.resources, ...orb.resources];
    this.unsubscribe = events.on("enemy:killed", ({ position, loot }) => {
      for (const currency of Object.keys(COLLECTED) as Currency[]) {
        for (let i = 0; i < loot[currency]; i++) this.drop(position, currency);
      }
    });
  }

  update({ dt, elapsed }: FrameContext): void {
    const { config } = this;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      const altitude = config.altitude[drop.currency];
      const ground = this.planetRadius + altitude;
      const up = this.up.copy(drop.position).normalize();

      if (!drop.grounded) {
        drop.velocity.addScaledVector(up, -config.gravity * dt);
        drop.position.addScaledVector(drop.velocity, dt);
        drop.yaw += drop.spin * dt;
        if (drop.position.length() <= ground && drop.velocity.dot(up) < 0) {
          drop.grounded = true;
          drop.velocity.set(0, 0, 0);
        }
      } else {
        drop.yaw += dt * 1.2;
        projectOnTangent(this.toCollector.copy(this.collector.position).sub(drop.position), up);
        const distance = this.toCollector.length();
        if (distance < config.magnetRadius && distance > 1e-4) {
          const pull = config.magnetSpeed * (1 - distance / config.magnetRadius) + 1;
          drop.position.addScaledVector(this.toCollector, Math.min(1, (pull * dt) / distance));
        }
      }
      if (drop.grounded) drop.position.setLength(ground);

      if (drop.position.distanceTo(this.collector.position) < config.pickupDistance + altitude) {
        this.events.emit(COLLECTED[drop.currency], { position: drop.position.clone() });
        this.group.remove(drop.object);
        this.drops.splice(i, 1);
        continue;
      }

      // Hovering slightly and breathing once on the ground, so it reads as a pickup.
      const bob = drop.grounded ? 0.05 + Math.sin(elapsed * 3 + drop.phase) * 0.05 : 0;
      drop.object.position.copy(drop.position).addScaledVector(up.copy(drop.position).normalize(), bob);
      drop.object.quaternion.setFromUnitVectors(Y_AXIS, up);
      drop.object.rotateY(drop.yaw);
      if (!drop.grounded) drop.object.rotateX(Math.sin(drop.yaw) * 0.6);
    }
  }

  dispose(): void {
    this.unsubscribe();
    for (const resource of this.resources) resource.dispose();
  }

  /** Throws a drop up out of `from`, scattered sideways. */
  private drop(from: THREE.Vector3, currency: Currency): void {
    const { randFloat } = THREE.MathUtils;
    const up = this.up.copy(from).normalize();
    const drop: Drop = {
      currency,
      object: this.models[currency](),
      position: from.clone().setLength(this.planetRadius + this.config.altitude[currency]),
      velocity: new THREE.Vector3(),
      grounded: false,
      yaw: Math.random() * Math.PI * 2,
      spin: randFloat(-9, 9),
      phase: Math.random() * Math.PI * 2,
    };
    projectOnTangent(drop.velocity.randomDirection(), up).setLength(this.config.scatterSpeed * randFloat(0.5, 1));
    drop.velocity.addScaledVector(up, this.config.popSpeed * randFloat(0.85, 1.15));
    this.drops.push(drop);
    this.group.add(drop.object);
  }
}

/** A smaller copy of the floating gems, standing upright. Geometry and material are shared. */
function createGemModelFactory(config: typeof GAME_CONFIG.loot) {
  const geometry = createGemGeometry().scale(config.gemScale, config.gemScale, config.gemScale);
  const material = createGemMaterial();
  const create = (): THREE.Group => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    return new THREE.Group().add(mesh);
  };
  return { create, resources: [geometry, material] };
}

/**
 * Monster orb: a glowing violet pearl inside a tilted swirl ring, with a bright speck of soul at its heart.
 * Geometries and materials are shared.
 */
function createOrbModelFactory(config: typeof GAME_CONFIG.loot) {
  const pearl = new THREE.SphereGeometry(0.17, 20, 14);
  const speck = new THREE.SphereGeometry(0.06, 10, 8);
  const swirl = new THREE.TorusGeometry(0.24, 0.022, 8, 28).rotateX(Math.PI / 2);
  const shell = createClayMaterial({
    color: config.orbColor,
    emissive: config.orbGlowColor,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    clearcoat: 1,
  });
  const heart = createClayMaterial({ color: config.orbSwirlColor, emissive: config.orbSwirlColor, emissiveIntensity: 1.2 });
  const create = (): THREE.Group => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(pearl, shell);
    body.castShadow = true;
    const core = new THREE.Mesh(speck, heart);
    core.position.set(0.05, 0.06, 0.1); // seen through the pearl's side
    const ring = new THREE.Mesh(swirl, heart);
    ring.rotation.set(0.5, 0, 0.35);
    group.add(body, core, ring);
    return group;
  };
  return { create, resources: [pearl, speck, swirl, shell, heart] };
}

/** Flat clay hide: body, four leg flaps, a tail and a pale belly stripe. Geometries and materials are shared. */
function createPeltModelFactory(config: typeof GAME_CONFIG.loot) {
  const fur = createClayMaterial({ color: config.peltColor });
  const belly = createClayMaterial({ color: config.peltBellyColor });
  const body = new THREE.SphereGeometry(0.22, 18, 10).scale(1, 0.16, 1.35);
  const stripe = new THREE.SphereGeometry(0.1, 14, 8).scale(1, 0.2, 2);
  const flap = new THREE.SphereGeometry(0.075, 10, 6).scale(1, 0.35, 1.7);
  const tail = new THREE.CapsuleGeometry(0.045, 0.2, 4, 8).rotateX(Math.PI / 2).scale(1, 0.5, 1);

  const create = (): THREE.Group => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(body, fur));
    const belt = new THREE.Mesh(stripe, belly);
    belt.position.y = 0.015;
    group.add(belt);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const leg = new THREE.Mesh(flap, fur);
        leg.position.set(x * 0.22, -0.005, z * 0.2);
        leg.rotation.y = x * z * 0.9;
        group.add(leg);
      }
    }
    const tailMesh = new THREE.Mesh(tail, fur);
    tailMesh.position.z = -0.38;
    group.add(tailMesh);
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.castShadow = true;
    });
    return group;
  };
  return { create, resources: [fur, belly, body, stripe, flap, tail] };
}
