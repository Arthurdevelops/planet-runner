import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { Particles } from "@/game/rendering/Particles";

const RING_COUNT = 4;
const BLAST_RING_DURATION = 0.45;
const HEAL_RING_DURATION = 0.8;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const SMOKE_COLOR = new THREE.Color(0x4a4048);

interface Ring {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  age: number;
  duration: number;
  /** Radius reached at the end of the ring's life. */
  size: number;
}

/**
 * Visual feedback of the spells: embers trailing behind a fireball, its burst (embers, smoke and a ring of fire),
 * and the healing glow (sparkles rising around the caster and a ring at their feet). Glowing parts are additive
 * and transparent, like the gateways' glow, so the ambient occlusion pass ignores them.
 */
export class MagicEffects implements Updatable {
  readonly group = new THREE.Group();
  private readonly embers: Particles;
  private readonly smoke: Particles;
  private readonly sparkles: Particles;
  private readonly rings: Ring[] = [];
  private readonly emberColors: THREE.Color[];
  private readonly glowColors: THREE.Color[];

  private readonly up = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();

  constructor(private readonly config = GAME_CONFIG.spells) {
    const glowing = () =>
      new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.embers = new Particles({
      geometry: new THREE.OctahedronGeometry(0.08, 0),
      material: glowing(),
      capacity: 260,
      gravity: -1.2, // heat rises
      drag: 3,
      curve: "shrink",
    });
    this.smoke = new Particles({
      geometry: new THREE.SphereGeometry(0.16, 12, 8),
      material: createClayMaterial(),
      capacity: 40,
      gravity: -1.5,
      drag: 3.5,
      curve: "puff",
    });
    this.sparkles = new Particles({
      geometry: new THREE.OctahedronGeometry(0.06, 0),
      material: glowing(),
      capacity: 80,
      gravity: -2.5,
      drag: 1.5,
      curve: "shrink",
    });
    this.emberColors = config.fireball.emberColors.map((hex) => new THREE.Color(hex));
    this.glowColors = config.heal.glowColors.map((hex) => new THREE.Color(hex));

    const ringGeometry = new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < RING_COUNT; i++) {
      const material = glowing();
      material.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(ringGeometry, material);
      mesh.visible = false;
      this.rings.push({ mesh, age: 1, duration: 1, size: 1 });
      this.group.add(mesh);
    }
    this.group.add(this.embers.mesh, this.smoke.mesh, this.sparkles.mesh);
  }

  /** A few embers shed by a fireball at `position` (in the air). */
  trail(position: THREE.Vector3): void {
    const { randFloat } = THREE.MathUtils;
    for (let i = 0; i < 2; i++) {
      this.velocity.randomDirection().multiplyScalar(randFloat(0.3, 0.9));
      const color = this.emberColors[Math.floor(Math.random() * this.emberColors.length)];
      this.embers.emit(position, this.velocity, randFloat(0.25, 0.45), randFloat(0.8, 1.4), color);
    }
  }

  /**
   * A fireball bursts at `position` (in the air): embers, smoke, and a ring of fire `radius` wide on the ground
   * at `ground` (the point of the surface below).
   */
  burst(position: THREE.Vector3, ground: THREE.Vector3, radius: number): void {
    const { randFloat } = THREE.MathUtils;
    const up = this.up.copy(position).normalize();
    for (let i = 0; i < 40; i++) {
      this.velocity.randomDirection().addScaledVector(up, 0.4).setLength(randFloat(2.5, 7));
      const color = this.emberColors[i % this.emberColors.length];
      this.embers.emit(position, this.velocity, randFloat(0.3, 0.6), randFloat(1, 2.2), color);
    }
    for (let i = 0; i < 8; i++) {
      this.velocity.randomDirection().addScaledVector(up, 0.8).setLength(randFloat(0.8, 1.8));
      this.origin.copy(position).addScaledVector(this.velocity, 0.15);
      this.smoke.emit(this.origin, this.velocity, randFloat(0.6, 0.9), randFloat(1.2, 2), SMOKE_COLOR);
    }
    this.ring(ground, radius, this.config.fireball.flameColor, BLAST_RING_DURATION);
  }

  /** The healing glow around a caster standing at `position` (on the surface). */
  heal(position: THREE.Vector3): void {
    const { randFloat } = THREE.MathUtils;
    const up = this.up.copy(position).normalize();
    // Any tangent direction to spread the sparkles around the body.
    this.side.set(1, 0, 0);
    if (Math.abs(this.side.dot(up)) > 0.9) this.side.set(0, 0, 1);
    this.side.addScaledVector(up, -this.side.dot(up)).normalize();
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      this.origin
        .copy(this.side)
        .applyAxisAngle(up, angle)
        .multiplyScalar(randFloat(0.35, 0.7))
        .add(position)
        .addScaledVector(up, randFloat(0.1, 1.4));
      this.velocity.copy(up).multiplyScalar(randFloat(0.6, 1.8));
      const color = this.glowColors[i % this.glowColors.length];
      this.sparkles.emit(this.origin, this.velocity, randFloat(0.6, 1.1), randFloat(0.8, 1.5), color);
    }
    this.ring(position, 1.3, this.config.heal.glowColors[0], HEAL_RING_DURATION);
  }

  update({ dt }: FrameContext): void {
    this.embers.update(dt);
    this.smoke.update(dt);
    this.sparkles.update(dt);
    for (const ring of this.rings) {
      if (ring.age >= ring.duration) continue;
      ring.age += dt;
      const t = Math.min(1, ring.age / ring.duration);
      ring.mesh.scale.setScalar(ring.size * (0.2 + 0.8 * (1 - (1 - t) * (1 - t))));
      ring.mesh.material.opacity = 0.9 * (1 - t);
      ring.mesh.visible = t < 1;
    }
  }

  /** An expanding ring flat on the ground at `position` (on the surface); the oldest ring is reused. */
  private ring(position: THREE.Vector3, size: number, color: number, duration: number): void {
    const ring = this.rings.reduce((oldest, candidate) =>
      candidate.age / candidate.duration > oldest.age / oldest.duration ? candidate : oldest,
    );
    const up = this.up.copy(position).normalize();
    ring.age = 0;
    ring.duration = duration;
    ring.size = size;
    ring.mesh.material.color.setHex(color);
    ring.mesh.visible = true;
    ring.mesh.position.copy(position).addScaledVector(up, 0.05);
    ring.mesh.quaternion.setFromUnitVectors(Y_AXIS, up);
  }
}
