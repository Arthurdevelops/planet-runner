import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { placeOnSphere } from "@/math/sphere";
import type { Clearing, Obstacle } from "../planet/Planet";

/** Where a planet's arena stands (`GAME_CONFIG.worlds.*.arena`). */
export interface ArenaSettings {
  /** Radians from the spawn point (the north pole)... */
  readonly angle: number;
  /** ...turned this many radians around it, from +Z. */
  readonly heading: number;
}

/** The planet the arena stands on: its pillars become obstacles. */
export interface ArenaGround {
  readonly radius: number;
  addObstacle(obstacle: Obstacle): void;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

/** Unit direction of the arena's center. */
export function arenaDirection({ angle, heading }: ArenaSettings, target = new THREE.Vector3()): THREE.Vector3 {
  return target.set(Math.sin(angle) * Math.sin(heading), Math.cos(angle), Math.sin(angle) * Math.cos(heading));
}

/** The area kept free of trees and rocks: the floor and its ring of pillars. */
export function arenaClearing(settings: ArenaSettings, planetRadius: number, config = GAME_CONFIG.arena): Clearing {
  return { direction: arenaDirection(settings), angle: (config.radius + 3) / planetRadius };
}

/** A slam about to fall: the red circle filling up on the ground. */
interface Telegraph {
  readonly fill: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  readonly edge: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  readonly direction: THREE.Vector3;
  radius: number;
  duration: number;
  time: number;
}

/** A slam that fell: a ring of dust and light running out along the ground. */
interface Shockwave {
  readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  readonly direction: THREE.Vector3;
  radius: number;
  time: number;
}

const SHOCKWAVE_DURATION = 0.45;

/**
 * The arena of the final boss: a round sand floor ringed by stone pillars, four gaps left to come in, four
 * braziers burning at the gaps and a column of light standing over the center, seen from afar. Its pillars block
 * the way. It also draws the boss's slams: while the boss winds one up (`boss:telegraphed`) a red circle fills
 * on the ground where it will hit, then a shockwave runs to its edge (`boss:slammed`).
 */
export class Arena implements Updatable, Disposable {
  readonly object = new THREE.Group();
  /** Unit direction of the center. */
  readonly center: THREE.Vector3;
  private readonly flames: THREE.Mesh[] = [];
  private readonly beam: THREE.MeshBasicMaterial;
  private readonly telegraph: Telegraph;
  private readonly shockwave: Shockwave;
  private readonly unsubscribers: (() => void)[];

  constructor(
    settings: ArenaSettings,
    private readonly ground: ArenaGround,
    events: GameEventBus,
    config = GAME_CONFIG.arena,
    boss = GAME_CONFIG.boss,
  ) {
    const { radius: planet } = ground;
    this.center = arenaDirection(settings);
    const sand = createClayMaterial({ color: config.sandColor, roughness: 0.95 });
    const stone = createClayMaterial({ color: config.stoneColor });
    const darkStone = createClayMaterial({ color: new THREE.Color(config.stoneColor).multiplyScalar(0.72).getHex() });

    // The floor: a cap of the planet, raised a hair above the ground.
    const floor = new THREE.Mesh(sphereCap(planet + 0.03, config.radius / planet, 0), sand);
    floor.quaternion.setFromUnitVectors(Y_AXIS, this.center);
    floor.receiveShadow = true;
    // A darker rim of stones around the sand.
    const rim = new THREE.Mesh(sphereCap(planet + 0.05, config.radius / planet, 0.92), darkStone);
    rim.quaternion.copy(floor.quaternion);
    rim.receiveShadow = true;
    this.object.add(floor, rim);

    // Pillars all around, four of them left out for the gaps; a brazier burns in each gap.
    const { side, front } = tangentBasis(this.center);
    const ringRadius = config.radius + 0.6;
    const gapEvery = config.pillars / 4;
    const flame = createClayMaterial({ color: config.flameColor, emissive: config.flameColor, emissiveIntensity: 2.2, roughness: 0.4 });
    const pillarGeometry = new THREE.CylinderGeometry(config.pillarRadius * 0.85, config.pillarRadius, config.pillarHeight, 10).translate(
      0,
      config.pillarHeight / 2,
      0,
    );
    const capGeometry = new THREE.BoxGeometry(config.pillarRadius * 2.3, 0.35, config.pillarRadius * 2.3).translate(0, config.pillarHeight + 0.15, 0);
    const bowlGeometry = new THREE.CylinderGeometry(0.5, 0.3, 0.45, 12).translate(0, 1.15, 0);
    const standGeometry = new THREE.CylinderGeometry(0.12, 0.2, 1, 8).translate(0, 0.5, 0);
    const flameGeometry = new THREE.ConeGeometry(0.32, 0.9, 10).translate(0, 1.75, 0);
    for (let i = 0; i < config.pillars; i++) {
      const azimuth = (i / config.pillars) * TAU + Math.PI / config.pillars;
      const direction = surfaceDirection(this.center, side, front, azimuth, ringRadius / planet);
      if (i % gapEvery === 0) {
        // The gap's brazier, a little inside the ring.
        const brazier = new THREE.Group();
        const bowl = new THREE.Mesh(bowlGeometry, darkStone);
        const stand = new THREE.Mesh(standGeometry, stone);
        const fire = new THREE.Mesh(flameGeometry, flame);
        bowl.castShadow = stand.castShadow = true;
        brazier.add(stand, bowl, fire);
        placeOnSphere(brazier, surfaceDirection(this.center, side, front, azimuth, (ringRadius - 1.6) / planet), planet, 0, 0);
        this.flames.push(fire);
        this.object.add(brazier);
        ground.addObstacle({ position: brazier.position.clone(), radius: 0.45 });
        continue;
      }
      const pillar = new THREE.Group();
      const shaft = new THREE.Mesh(pillarGeometry, i % 2 ? stone : darkStone);
      const cap = new THREE.Mesh(capGeometry, darkStone);
      shaft.castShadow = cap.castShadow = true;
      shaft.rotation.z = Math.sin(i * 7.1) * 0.04; // set by hand, a little askew
      pillar.add(shaft, cap);
      placeOnSphere(pillar, direction, planet, -0.1, azimuth);
      this.object.add(pillar);
      ground.addObstacle({ position: direction.clone().multiplyScalar(planet), radius: config.pillarRadius + 0.1 });
    }

    // The column of light over the center: the way to the boss, seen from far across the planet.
    this.beam = new THREE.MeshBasicMaterial({
      color: config.beamColor,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, config.beam, 20, 1, true).translate(0, config.beam / 2, 0), this.beam);
    placeOnSphere(column, this.center, planet, 0, 0);
    this.object.add(column);

    // The slam's circle and shockwave, one of each (there is one boss), hidden until used.
    const red = glow(boss.telegraphColor, 0.3);
    this.telegraph = {
      fill: new THREE.Mesh(sphereCap(planet + 0.08, boss.slam.radius / planet, 0), red),
      edge: new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), glow(boss.telegraphColor, 0.9)),
      direction: new THREE.Vector3(),
      radius: boss.slam.radius,
      duration: 1,
      time: 0,
    };
    this.shockwave = {
      ring: new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), glow(boss.shockwaveColor, 0.9)),
      direction: new THREE.Vector3(),
      radius: boss.slam.radius,
      time: SHOCKWAVE_DURATION,
    };
    this.telegraph.fill.visible = this.telegraph.edge.visible = this.shockwave.ring.visible = false;
    this.object.add(this.telegraph.fill, this.telegraph.edge, this.shockwave.ring);

    this.unsubscribers = [
      events.on("boss:telegraphed", ({ position, radius, duration }) => {
        const { telegraph } = this;
        telegraph.direction.copy(position).normalize();
        telegraph.radius = radius;
        telegraph.duration = duration;
        telegraph.time = 0;
        telegraph.fill.quaternion.setFromUnitVectors(Y_AXIS, telegraph.direction);
        telegraph.fill.visible = telegraph.edge.visible = true;
      }),
      events.on("boss:slammed", ({ position, radius }) => {
        this.telegraph.fill.visible = this.telegraph.edge.visible = false;
        this.shockwave.direction.copy(position).normalize();
        this.shockwave.radius = radius;
        this.shockwave.time = 0;
        this.shockwave.ring.visible = true;
      }),
      // The boss fell, or was struck down mid-windup: no slam is coming.
      events.on("boss:changed", ({ engaged }) => {
        if (!engaged) this.telegraph.fill.visible = this.telegraph.edge.visible = false;
      }),
    ];
  }

  update({ dt, elapsed }: FrameContext): void {
    for (let i = 0; i < this.flames.length; i++) {
      const flicker = 1 + Math.sin(elapsed * 11 + i * 2.3) * 0.12 + Math.sin(elapsed * 17 + i) * 0.06;
      this.flames[i].scale.set(1, flicker, 1);
    }
    this.beam.opacity = 0.28 + Math.sin(elapsed * 1.3) * 0.08;

    const { telegraph, shockwave } = this;
    if (telegraph.edge.visible) {
      telegraph.time += dt;
      const k = Math.min(1, telegraph.time / telegraph.duration);
      telegraph.fill.material.opacity = 0.15 + 0.35 * k + 0.1 * Math.sin(elapsed * 18) * k;
      // The edge closes in on the boss, then sits on the circle's rim when the slam falls.
      this.placeRing(telegraph.edge, telegraph.direction, telegraph.radius * (0.15 + 0.85 * k));
    }
    if (shockwave.ring.visible) {
      shockwave.time += dt;
      const k = Math.min(1, shockwave.time / SHOCKWAVE_DURATION);
      this.placeRing(shockwave.ring, shockwave.direction, shockwave.radius * (0.2 + 0.9 * k));
      shockwave.ring.material.opacity = 0.9 * (1 - k);
      if (k >= 1) shockwave.ring.visible = false;
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** Lays a flat ring of `radius` (measured along the ground) around `direction`, right on the curved surface. */
  private placeRing(ring: THREE.Mesh, direction: THREE.Vector3, radius: number): void {
    const angle = radius / this.ground.radius;
    const planet = this.ground.radius + 0.1;
    ring.quaternion.setFromUnitVectors(Y_AXIS, direction);
    ring.position.copy(direction).multiplyScalar(planet * Math.cos(angle));
    const scale = Math.max(0.01, planet * Math.sin(angle));
    ring.scale.set(scale, 1, scale);
  }
}

/** A cap of a sphere of `radius` around +Y, `angle` radians wide; `from` (0 to 1) of it left out in the middle (a band). */
function sphereCap(radius: number, angle: number, from: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, 64, 6, 0, TAU, angle * from, angle * (1 - from));
}

/** Additive glow, seen through nothing (it lies on the ground). */
function glow(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Two tangent directions at `up`, for laying things out around it. */
function tangentBasis(up: THREE.Vector3): { side: THREE.Vector3; front: THREE.Vector3 } {
  const reference = Math.abs(up.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : Y_AXIS;
  const side = new THREE.Vector3().crossVectors(reference, up).normalize();
  const front = new THREE.Vector3().crossVectors(up, side).normalize();
  return { side, front };
}

/** The surface direction `angle` radians from `up`, toward `azimuth` around it. */
function surfaceDirection(up: THREE.Vector3, side: THREE.Vector3, front: THREE.Vector3, azimuth: number, angle: number): THREE.Vector3 {
  return up
    .clone()
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(side, Math.sin(angle) * Math.cos(azimuth))
    .addScaledVector(front, Math.sin(angle) * Math.sin(azimuth))
    .normalize();
}
