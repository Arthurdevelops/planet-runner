import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { projectOnTangent } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";

interface Collector {
  readonly position: THREE.Vector3;
}

interface Pelt {
  readonly object: THREE.Group;
  /** Position of the pelt's base (world space). */
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  grounded: boolean;
  yaw: number;
  spin: number;
  phase: number;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Wolf pelts: popped out of slain wolves (`wolf:killed`), they arc through the air, land,
 * then slide toward the player once close. Walking over one emits `pelt:collected`.
 */
export class PeltDrops implements Updatable, Disposable {
  readonly group = new THREE.Group();
  private readonly pelts: Pelt[] = [];
  private readonly createModel: () => THREE.Group;
  /** Shared by every pelt; released here since no pelt may be left in the graph at disposal. */
  private readonly resources: { dispose(): void }[];
  private readonly unsubscribe: () => void;

  private readonly up = new THREE.Vector3();
  private readonly toCollector = new THREE.Vector3();

  constructor(
    private readonly planetRadius: number,
    private readonly collector: Collector,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.pelts,
  ) {
    ({ create: this.createModel, resources: this.resources } = createPeltModelFactory(config));
    this.unsubscribe = events.on("wolf:killed", ({ position, pelts }) => {
      for (let i = 0; i < pelts; i++) this.drop(position);
    });
  }

  update({ dt, elapsed }: FrameContext): void {
    const { config } = this;
    const ground = this.planetRadius + config.altitude;
    for (let i = this.pelts.length - 1; i >= 0; i--) {
      const pelt = this.pelts[i];
      const up = this.up.copy(pelt.position).normalize();

      if (!pelt.grounded) {
        pelt.velocity.addScaledVector(up, -config.gravity * dt);
        pelt.position.addScaledVector(pelt.velocity, dt);
        pelt.yaw += pelt.spin * dt;
        if (pelt.position.length() <= ground && pelt.velocity.dot(up) < 0) {
          pelt.grounded = true;
          pelt.velocity.set(0, 0, 0);
        }
      } else {
        pelt.yaw += dt * 1.2;
        projectOnTangent(this.toCollector.copy(this.collector.position).sub(pelt.position), up);
        const distance = this.toCollector.length();
        if (distance < config.magnetRadius && distance > 1e-4) {
          const pull = config.magnetSpeed * (1 - distance / config.magnetRadius) + 1;
          pelt.position.addScaledVector(this.toCollector, Math.min(1, (pull * dt) / distance));
        }
      }
      if (pelt.grounded) pelt.position.setLength(ground);

      if (pelt.position.distanceTo(this.collector.position) < config.pickupDistance + config.altitude) {
        this.events.emit("pelt:collected", { position: pelt.position.clone() });
        this.group.remove(pelt.object);
        this.pelts.splice(i, 1);
        continue;
      }

      // Hovering slightly and breathing once on the ground, so it reads as a pickup.
      const bob = pelt.grounded ? 0.05 + Math.sin(elapsed * 3 + pelt.phase) * 0.05 : 0;
      pelt.object.position.copy(pelt.position).addScaledVector(up.copy(pelt.position).normalize(), bob);
      pelt.object.quaternion.setFromUnitVectors(Y_AXIS, up);
      pelt.object.rotateY(pelt.yaw);
      if (!pelt.grounded) pelt.object.rotateX(Math.sin(pelt.yaw) * 0.6);
    }
  }

  dispose(): void {
    this.unsubscribe();
    for (const resource of this.resources) resource.dispose();
  }

  /** Throws a pelt up out of `from`, scattered sideways. */
  private drop(from: THREE.Vector3): void {
    const { randFloat } = THREE.MathUtils;
    const up = this.up.copy(from).normalize();
    const pelt: Pelt = {
      object: this.createModel(),
      position: from.clone().setLength(this.planetRadius + this.config.altitude),
      velocity: new THREE.Vector3(),
      grounded: false,
      yaw: Math.random() * Math.PI * 2,
      spin: randFloat(-9, 9),
      phase: Math.random() * Math.PI * 2,
    };
    projectOnTangent(pelt.velocity.randomDirection(), up).setLength(this.config.scatterSpeed * randFloat(0.5, 1));
    pelt.velocity.addScaledVector(up, this.config.popSpeed * randFloat(0.85, 1.15));
    this.pelts.push(pelt);
    this.group.add(pelt.object);
  }
}

/** Flat clay hide: body, four leg flaps, a tail and a pale belly stripe. Geometries and materials are shared. */
function createPeltModelFactory(config: typeof GAME_CONFIG.pelts) {
  const fur = createClayMaterial({ color: config.color });
  const belly = createClayMaterial({ color: config.bellyColor });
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
