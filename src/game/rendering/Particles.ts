import * as THREE from "three";

export interface ParticleOptions {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  capacity: number;
  /** Pull toward the planet's center, world units per second²; negative values make particles rise. */
  gravity: number;
  /** Velocity damping factor per second. */
  drag: number;
  /** Size over life: "shrink" (sparks) or "puff" (swells quickly, then deflates). */
  curve: "shrink" | "puff";
}

interface Particle {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly spinAxis: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
}

/**
 * Fixed pool of particles drawn by one InstancedMesh (a single draw call). Emitting past
 * the capacity recycles the oldest slot. Gravity follows the planet: it pulls toward the origin.
 */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private next = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly down = new THREE.Vector3();
  private static readonly HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(private readonly options: ParticleOptions) {
    this.mesh = new THREE.InstancedMesh(options.geometry, options.material, options.capacity);
    this.mesh.frustumCulled = false; // particles fly anywhere; the bounding sphere would go stale
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < options.capacity; i++) {
      this.particles.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        spinAxis: new THREE.Vector3().randomDirection(),
        life: 0,
        maxLife: 1,
        size: 1,
      });
      this.mesh.setMatrixAt(i, Particles.HIDDEN);
      this.mesh.setColorAt(i, white);
    }
  }

  emit(position: THREE.Vector3, velocity: THREE.Vector3, life: number, size: number, color: THREE.Color): void {
    const index = this.next;
    this.next = (this.next + 1) % this.particles.length;
    const particle = this.particles[index];
    particle.position.copy(position);
    particle.velocity.copy(velocity);
    particle.life = particle.maxLife = life;
    particle.size = size;
    this.mesh.setColorAt(index, color);
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    const { gravity, drag, curve } = this.options;
    const damping = Math.exp(-drag * dt);
    let changed = false;
    for (let i = 0; i < this.particles.length; i++) {
      const particle = this.particles[i];
      if (particle.life <= 0) continue;
      changed = true;
      particle.life -= dt;
      if (particle.life <= 0) {
        this.mesh.setMatrixAt(i, Particles.HIDDEN);
        continue;
      }
      this.down.copy(particle.position).normalize();
      particle.velocity.addScaledVector(this.down, -gravity * dt).multiplyScalar(damping);
      particle.position.addScaledVector(particle.velocity, dt);

      const age = 1 - particle.life / particle.maxLife;
      const grow = curve === "shrink" ? 1 - age : Math.sin(Math.PI * Math.sqrt(age));
      this.quaternion.setFromAxisAngle(particle.spinAxis, age * 6);
      this.scale.setScalar(particle.size * grow);
      this.mesh.setMatrixAt(i, this.matrix.compose(particle.position, this.quaternion, this.scale));
    }
    if (changed) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
