import * as THREE from "three";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { Particles } from "@/game/rendering/Particles";
import type { SwingMove } from "./moves";
import { SwordTrail } from "./SwordTrail";

/** Enough for a full combo chained back to back: each trail outlives its swing while it fades. */
const TRAIL_COUNT = 3;
const SHOCKWAVE_COUNT = 2;
const SHOCKWAVE_DURATION = 0.45;
const SHOCKWAVE_COLOR = 0xfff1d6;
/** Radius reached by the shockwave of a plain overhead slam. */
const DEFAULT_SLAM_RADIUS = 2.5;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const SPARK_COLORS = [0xffffff, 0xfff1b8, 0xffd166, 0xff9f6b].map((hex) => new THREE.Color(hex));
/** Shards of ice bursting out of an enemy chilled by the frost blade. */
const FROST_COLORS = [0xffffff, 0xdff7ff, 0xbfefff, 0x8fd8ff].map((hex) => new THREE.Color(hex));
/** Golden sparks of a critical hit; red drops of a bleeding wound. */
const CRITICAL_COLORS = [0xffffff, 0xffe27a, 0xffc145, 0xff8c1a].map((hex) => new THREE.Color(hex));
const BLEED_COLORS = [0xff6b6b, 0xe0435a, 0xb8243c, 0x8a1a2c].map((hex) => new THREE.Color(hex));
const SMOKE_COLORS = [0xf6f2ec, 0xe4dfe8, 0xd3cfdc].map((hex) => new THREE.Color(hex));
const DUST_COLOR = new THREE.Color(0xd8c3a5);
const STAR_COLOR = new THREE.Color(0xffe27a);

interface Shockwave {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  age: number;
  /** Radius reached at the end. */
  size: number;
}

/**
 * Weapon feedback: blade trails (in the fighter's frame), impact sparks on `enemy:hit`,
 * a puff of smoke when a slain enemy vanishes (`enemy:killed`), a shockwave for ground slams
 * (the overhead finisher, and a golem's two-fisted slam: `enemy:acted`) and a puff of dust where a thrown spear lands.
 */
export class CombatEffects implements Updatable, Disposable {
  /** World-space effects: particles and shockwaves. */
  readonly group = new THREE.Group();
  private readonly trails: SwordTrail[] = [];
  private readonly sparks: Particles;
  private readonly puffs: Particles;
  private readonly shockwaves: Shockwave[] = [];
  private readonly unsubscribers: (() => void)[];

  private readonly up = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();

  /** @param anchor object the trails follow (the fighter's root, not its twisting body) */
  constructor(anchor: THREE.Object3D, events: GameEventBus) {
    const trailGeometry = SwordTrail.createGeometry();
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const trail = new SwordTrail(trailGeometry);
      this.trails.push(trail);
      anchor.add(trail.mesh);
    }

    this.sparks = new Particles({
      geometry: new THREE.OctahedronGeometry(0.07, 0),
      material: new THREE.MeshBasicMaterial(),
      capacity: 160,
      gravity: 9,
      drag: 2.5,
      curve: "shrink",
    });
    this.puffs = new Particles({
      geometry: new THREE.SphereGeometry(0.16, 12, 8),
      material: createClayMaterial(),
      capacity: 80,
      gravity: -1.5, // smoke drifts up
      drag: 3.5,
      curve: "puff",
    });
    this.puffs.mesh.castShadow = true;

    const ringGeometry = new THREE.RingGeometry(0.78, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < SHOCKWAVE_COUNT; i++) {
      const mesh = new THREE.Mesh(
        ringGeometry,
        new THREE.MeshBasicMaterial({ color: SHOCKWAVE_COLOR, transparent: true, depthWrite: false }),
      );
      mesh.visible = false;
      this.shockwaves.push({ mesh, age: SHOCKWAVE_DURATION, size: DEFAULT_SLAM_RADIUS });
      this.group.add(mesh);
    }
    this.group.add(this.sparks.mesh, this.puffs.mesh);

    this.unsubscribers = [
      events.on("enemy:hit", ({ position, killed, status, critical, cause }) => {
        if (cause === "bleed") return;
        const colors = critical ? CRITICAL_COLORS : status === "chilled" ? FROST_COLORS : status === "bleeding" ? BLEED_COLORS : SPARK_COLORS;
        this.impact(position, killed || critical, colors);
      }),
      events.on("enemy:killed", ({ position }) => this.vanish(position)),
      events.on("enemy:acted", ({ kind, action, position }) => {
        if (kind === "golem" && action === "attack") this.slam(position);
      }),
    ];
  }

  /** Draws the blade trail of `move`, tinted `color`. */
  swing(move: SwingMove, duration: number, color: number): void {
    const trail = this.trails.find((candidate) => !candidate.active) ?? this.trails[0];
    trail.play(move, duration, color);
    // Keep the most recent trail last so the fallback above recycles the oldest one.
    this.trails.push(...this.trails.splice(this.trails.indexOf(trail), 1));
  }

  /**
   * Sword slammed into the ground at `position` (on the surface): shockwave and a ring of dust. The rune hammer's
   * shockwave spreads `radius` wide, tinted `color`, with sparks of its runes.
   */
  slam(position: THREE.Vector3, radius = DEFAULT_SLAM_RADIUS, color = SHOCKWAVE_COLOR): void {
    const shockwave = this.shockwaves.reduce((oldest, candidate) => (candidate.age > oldest.age ? candidate : oldest));
    const up = this.up.copy(position).normalize();
    shockwave.age = 0;
    shockwave.size = radius;
    shockwave.mesh.material.color.setHex(color);
    shockwave.mesh.visible = true;
    shockwave.mesh.position.copy(position).addScaledVector(up, 0.04);
    shockwave.mesh.quaternion.setFromUnitVectors(Y_AXIS, up);

    for (let i = 0; i < 12; i++) {
      // Random tangent direction, then a little lift.
      this.velocity.randomDirection().addScaledVector(up, -this.velocity.dot(up)).setLength(THREE.MathUtils.randFloat(2.5, 4));
      this.velocity.addScaledVector(up, 1.2);
      this.origin.copy(position).addScaledVector(up, 0.1);
      this.puffs.emit(this.origin, this.velocity, THREE.MathUtils.randFloat(0.45, 0.7), THREE.MathUtils.randFloat(0.7, 1.2), DUST_COLOR);
    }
  }

  /** A thrown weapon planted itself at `position` (on the surface): a small puff of dust. */
  thud(position: THREE.Vector3): void {
    const up = this.up.copy(position).normalize();
    this.origin.copy(position).addScaledVector(up, 0.08);
    for (let i = 0; i < 7; i++) {
      this.velocity.randomDirection().addScaledVector(up, -this.velocity.dot(up)).setLength(THREE.MathUtils.randFloat(1, 2));
      this.velocity.addScaledVector(up, 0.8);
      this.puffs.emit(this.origin, this.velocity, THREE.MathUtils.randFloat(0.35, 0.55), THREE.MathUtils.randFloat(0.45, 0.8), DUST_COLOR);
    }
  }

  update({ dt }: FrameContext): void {
    for (const trail of this.trails) trail.update(dt);
    this.sparks.update(dt);
    this.puffs.update(dt);
    for (const shockwave of this.shockwaves) {
      if (shockwave.age >= SHOCKWAVE_DURATION) continue;
      shockwave.age += dt;
      const t = Math.min(1, shockwave.age / SHOCKWAVE_DURATION);
      shockwave.mesh.scale.setScalar(shockwave.size * (0.12 + 0.88 * (1 - (1 - t) * (1 - t))));
      shockwave.mesh.material.opacity = 0.85 * (1 - t);
      shockwave.mesh.visible = t < 1;
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** Sparks bursting out of a struck enemy; a bigger burst with golden stars on the killing blow. */
  private impact(position: THREE.Vector3, killed: boolean, colors: readonly THREE.Color[]): void {
    const up = this.up.copy(position).normalize();
    this.origin.copy(position).addScaledVector(up, 0.45);
    const count = killed ? 30 : 16;
    for (let i = 0; i < count; i++) {
      this.velocity.randomDirection().addScaledVector(up, 0.7).setLength(THREE.MathUtils.randFloat(3, killed ? 7.5 : 5.5));
      const color = killed && i % 3 === 0 ? STAR_COLOR : colors[i % colors.length];
      const size = killed && i % 3 === 0 ? 1.8 : THREE.MathUtils.randFloat(0.6, 1.2);
      this.sparks.emit(this.origin, this.velocity, THREE.MathUtils.randFloat(0.25, 0.5), size, color);
    }
    for (let i = 0; i < 3; i++) {
      this.velocity.randomDirection().addScaledVector(up, 0.5).setLength(1.2);
      this.puffs.emit(this.origin, this.velocity, 0.4, 0.6, SMOKE_COLORS[0]);
    }
  }

  /** A slain enemy disappears in a cloud of clay smoke with a few twinkles. */
  private vanish(position: THREE.Vector3): void {
    const up = this.up.copy(position).normalize();
    for (let i = 0; i < 16; i++) {
      this.velocity.randomDirection().addScaledVector(up, 0.8).setLength(THREE.MathUtils.randFloat(1, 2.4));
      this.origin.copy(position).addScaledVector(up, 0.3).addScaledVector(this.velocity, 0.12);
      const size = THREE.MathUtils.randFloat(1, 1.9);
      this.puffs.emit(this.origin, this.velocity, THREE.MathUtils.randFloat(0.6, 0.95), size, SMOKE_COLORS[i % SMOKE_COLORS.length]);
    }
    this.origin.copy(position).addScaledVector(up, 0.5);
    for (let i = 0; i < 10; i++) {
      this.velocity.randomDirection().addScaledVector(up, 1.2).setLength(THREE.MathUtils.randFloat(2, 4));
      this.sparks.emit(this.origin, this.velocity, THREE.MathUtils.randFloat(0.5, 0.8), 1.4, STAR_COLOR);
    }
  }
}
