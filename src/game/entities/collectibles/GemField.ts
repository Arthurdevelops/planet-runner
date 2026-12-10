import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { placeOnSphere } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";

interface Collector {
  readonly position: THREE.Vector3;
}

interface Gem {
  mesh: THREE.Mesh;
  phase: number;
  baseHeight: number;
}

/** Floating gems that respawn elsewhere when collected; emits `gem:collected`. */
export class GemField implements Updatable {
  readonly group = new THREE.Group();
  private readonly gems: Gem[] = [];
  private readonly direction = new THREE.Vector3();

  constructor(
    private readonly planetRadius: number,
    private readonly collector: Collector,
    private readonly events: GameEventBus,
    count: number = GAME_CONFIG.gems.count,
    private readonly config = GAME_CONFIG.gems,
  ) {
    const geometry = createGemGeometry();
    const material = createGemMaterial(config);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      const gem: Gem = { mesh, phase: Math.random() * Math.PI * 2, baseHeight: 0 };
      this.respawn(gem);
      this.gems.push(gem);
      this.group.add(mesh);
    }
  }

  update({ dt, elapsed }: FrameContext): void {
    const reach = this.config.pickupDistance + this.config.altitude;
    for (const gem of this.gems) {
      const bob = Math.sin(elapsed * 2.5 + gem.phase) * 0.15;
      gem.mesh.position.setLength(gem.baseHeight + bob);
      gem.mesh.rotateY(dt * 2);

      if (gem.mesh.position.distanceTo(this.collector.position) < reach) {
        this.events.emit("gem:collected", { position: gem.mesh.position.clone() });
        this.respawn(gem);
      }
    }
  }

  private respawn(gem: Gem): void {
    placeOnSphere(gem.mesh, this.direction.randomDirection(), this.planetRadius, this.config.altitude);
    gem.baseHeight = gem.mesh.position.length();
  }
}

/** Glossy coat over the clay: the gems read as varnished candy against the matte world. */
export function createGemMaterial(config = GAME_CONFIG.gems): THREE.Material {
  return createClayMaterial({
    color: config.color,
    emissive: config.emissive,
    emissiveIntensity: config.emissiveIntensity,
    roughness: config.roughness,
    clearcoat: config.clearcoat,
    clearcoatRoughness: config.clearcoatRoughness,
  });
}

/** A chunky diamond with thick rounded bevels, as if cut from a slab of clay. */
export function createGemGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
    .moveTo(0, 0.36)
    .lineTo(0.24, 0)
    .lineTo(0, -0.36)
    .lineTo(-0.24, 0)
    .closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 6,
  }).center();
}
