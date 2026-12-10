import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import type { GameEventBus, WorldId } from "@/game/events/GameEvents";
import { easeInOutCubic, easeOutCubic } from "@/math/easing";
import type { Clearing, Obstacle } from "../planet/Planet";
import { createGatewayModel, type GatewayKind, type GatewayModel } from "./gatewayModels";

/** Where a planet's gateway stands and where it leads (`GAME_CONFIG.worlds.*.gateway`). */
export interface GatewaySettings {
  readonly kind: GatewayKind;
  /** Radians from the spawn point (the north pole), toward +Z. */
  readonly angle: number;
  readonly destination: WorldId;
}

/** Who goes through the gateway (the player). */
export interface Traveler {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  /** A sleeping traveler is not drawn in. */
  readonly asleep: boolean;
  placeAt(position: THREE.Vector3, forward: THREE.Vector3): void;
  /** 0: standing; 1: shrunk into the gateway's heart, `height` above the ground. Out of action above 0. */
  warp(amount: number, height: number): void;
}

/** The planet the gateway stands on: its pillars become obstacles. */
export interface GatewayGround {
  readonly radius: number;
  addObstacle(obstacle: Obstacle): void;
}

type Phase = "idle" | "pulling" | "emerging";

/** Surface direction of a gateway standing `angle` radians from the spawn point. */
function gatewayDirection(angle: number, target: THREE.Vector3): THREE.Vector3 {
  return target.set(0, Math.cos(angle), Math.sin(angle));
}

/** The area kept free of trees and rocks around a gateway; known before the planet (and the gateway) is built. */
export function gatewayClearing(settings: GatewaySettings, config = GAME_CONFIG.gateways): Clearing {
  return { direction: gatewayDirection(settings.angle, new THREE.Vector3()), angle: config[settings.kind].clearance };
}

/**
 * A passage to another planet: walking into its heart draws the traveler in. The traveler shrinks and spins
 * into the opening while `travel:started` veils the screen; at the end of the pull `travel:requested` asks the
 * game to load the destination. On the other side, `receive` throws the traveler out of the destination's
 * gateway. A gateway only pulls someone who has stepped out of it first, so arriving never sends one back.
 */
export class Gateway implements Updatable {
  readonly object = new THREE.Group();
  /** Center of the opening, on the surface (world space). */
  readonly position = new THREE.Vector3();
  /** Tangent direction the gateway faces: toward the spawn point. */
  private readonly front = new THREE.Vector3();
  private readonly model: GatewayModel;
  private readonly enterRadius: number;
  private phase: Phase = "idle";
  private time = 0;
  private armed = false;
  private requested = false;
  private surge = 0;
  private readonly pullFrom = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly viewerLocal = new THREE.Vector3();

  constructor(
    private readonly settings: GatewaySettings,
    ground: GatewayGround,
    private readonly traveler: Traveler,
    /** The camera: a rift turns toward it. */
    private readonly viewer: THREE.Object3D,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.gateways,
  ) {
    const up = gatewayDirection(settings.angle, new THREE.Vector3());
    this.position.copy(up).multiplyScalar(ground.radius);
    this.front.set(0, Math.sin(settings.angle), -Math.cos(settings.angle));
    this.enterRadius = config[settings.kind].enterRadius;

    this.model = createGatewayModel(settings.kind, config);
    this.object.add(this.model.object);
    const side = new THREE.Vector3().crossVectors(up, this.front);
    this.object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, this.front));
    this.object.position.copy(this.position);
    this.object.updateMatrixWorld();
    for (const [x, z, radius] of this.model.blockers) {
      const position = new THREE.Vector3(x, 0, z).applyMatrix4(this.object.matrixWorld).setLength(ground.radius);
      ground.addObstacle({ position, radius });
    }
  }

  /** The traveler just came through from another planet: set down in front of the gateway and thrown out of it. */
  receive(): void {
    this.target.copy(this.position).addScaledVector(this.front, this.config.arrivalDistance);
    this.traveler.placeAt(this.target, this.front);
    this.traveler.warp(1, this.model.heart);
    this.phase = "emerging";
    this.time = 0;
    this.armed = false;
  }

  update({ dt, elapsed }: FrameContext): void {
    const { traveler, config } = this;
    let surge = 0;
    switch (this.phase) {
      case "idle": {
        const distance = traveler.position.distanceTo(this.position);
        // Armed once the traveler stands outside: not right after arriving, nor in a game saved in the doorway.
        if (!this.armed) this.armed = distance > this.enterRadius;
        else if (!traveler.asleep && distance < this.enterRadius) this.pull();
        break;
      }
      case "pulling": {
        this.time += dt;
        const k = Math.min(1, this.time / config.travelDuration);
        this.target.lerpVectors(this.pullFrom, this.position, easeOutCubic(Math.min(1, k * 2)));
        traveler.placeAt(this.target, traveler.forward);
        traveler.warp(easeInOutCubic(k), this.model.heart);
        surge = 1;
        if (k >= 1 && !this.requested) {
          this.requested = true;
          this.events.emit("travel:requested", { destination: this.settings.destination });
        }
        break;
      }
      case "emerging": {
        this.time += dt;
        const k = Math.min(1, this.time / config.emergeDuration);
        traveler.warp(1 - easeOutCubic(k), this.model.heart);
        surge = 1 - k;
        if (k >= 1) this.phase = "idle";
        break;
      }
    }
    this.surge = THREE.MathUtils.damp(this.surge, surge, 4, dt);
    this.object.worldToLocal(this.viewerLocal.copy(this.viewer.position));
    this.model.update(elapsed, this.surge, this.viewerLocal);
  }

  private pull(): void {
    this.phase = "pulling";
    this.time = 0;
    this.requested = false;
    this.pullFrom.copy(this.traveler.position);
    this.events.emit("travel:started", { destination: this.settings.destination, duration: this.config.travelDuration });
  }
}
