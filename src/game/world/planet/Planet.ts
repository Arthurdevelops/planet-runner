import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { createRandom } from "@/math/random";
import { createRocks, createTrees, type Obstacle } from "./props";

export type { Obstacle };

/** Spawn point of the player: the planet's north pole. */
export const SPAWN_DIRECTION = new THREE.Vector3(0, 1, 0);

/**
 * The planet: ground, trees and rocks. Trees and rocks are scattered from `seed`,
 * so the same seed always rebuilds the same planet (a saved game keeps its seed).
 */
export class Planet {
  readonly group = new THREE.Group();
  /** The walkable surface, used for raycasting. */
  readonly ground: THREE.Mesh;
  readonly radius: number;
  private readonly obstacleList: Obstacle[];

  constructor(
    readonly seed: number,
    config = GAME_CONFIG.planet,
  ) {
    const random = createRandom(seed);
    this.radius = config.radius;
    this.ground = createGround(config.radius, config.detail, config.colors);
    this.group.add(this.ground);

    const trees = createTrees({
      radius: config.radius,
      count: config.treeCount,
      avoid: SPAWN_DIRECTION,
      clearance: config.spawnClearance,
      random,
      colliderRadius: config.treeColliderRadius,
      trunkColor: config.trunkColor,
      foliageColors: config.foliageColors,
    });
    this.group.add(...trees.meshes);
    this.obstacleList = trees.obstacles;

    const rocks = createRocks({
      radius: config.radius,
      count: config.rockCount,
      avoid: SPAWN_DIRECTION,
      clearance: config.spawnClearance * 0.6,
      random,
      colors: config.rockColors,
    });
    this.group.add(rocks);
  }

  get obstacles(): readonly Obstacle[] {
    return this.obstacleList;
  }

  /** Registers a blocker added at runtime (e.g. an item placed by the player). */
  addObstacle(obstacle: Obstacle): void {
    this.obstacleList.push(obstacle);
  }
}

function createGround(radius: number, detail: number, colors: readonly [number, number]): THREE.Mesh {
  // Smooth vertex-color patches: two clay tones blended by a few low-frequency waves over the sphere.
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const position = geometry.attributes.position;
  const [colorA, colorB] = colors.map((color) => new THREE.Color(color));
  const tint = new THREE.Color();
  const data = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / radius;
    const y = position.getY(i) / radius;
    const z = position.getZ(i) / radius;
    const wave = Math.sin(x * 4.1 + 1.3) * Math.cos(y * 3.7) + Math.sin(z * 5.3 + x * 2.1);
    tint.lerpColors(colorA, colorB, THREE.MathUtils.clamp(0.5 + wave * 0.3, 0, 1)).toArray(data, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));

  const ground = new THREE.Mesh(
    geometry,
    createClayMaterial({ vertexColors: true, sheenColor: colorB.clone().lerp(new THREE.Color(0xffffff), 0.5) }),
  );
  ground.receiveShadow = true;
  return ground;
}
