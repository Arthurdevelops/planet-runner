import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createRocks, createTrees, type Obstacle } from "./props";

export type { Obstacle };

/** Spawn point of the player: the planet's north pole. */
export const SPAWN_DIRECTION = new THREE.Vector3(0, 1, 0);

export class Planet {
  readonly group = new THREE.Group();
  /** The walkable surface, used for raycasting. */
  readonly ground: THREE.Mesh;
  readonly radius: number;
  private readonly obstacleList: Obstacle[];

  constructor(config = GAME_CONFIG.planet) {
    this.radius = config.radius;
    this.ground = createGround(config.radius, config.detail, config.color);
    this.group.add(this.ground);

    const trees = createTrees({
      radius: config.radius,
      count: config.treeCount,
      avoid: SPAWN_DIRECTION,
      clearance: config.spawnClearance,
      colliderRadius: config.treeColliderRadius,
    });
    this.group.add(...trees.meshes);
    this.obstacleList = trees.obstacles;

    const rocks = createRocks({
      radius: config.radius,
      count: config.rockCount,
      avoid: SPAWN_DIRECTION,
      clearance: config.spawnClearance * 0.6,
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

function createGround(radius: number, detail: number, color: number): THREE.Mesh {
  // Non-indexed geometry: one random tint per triangle gives a low-poly look.
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const colors: number[] = [];
  const base = new THREE.Color(color);
  const tint = new THREE.Color();
  for (let i = 0; i < geometry.attributes.position.count; i += 3) {
    tint.copy(base).offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.08);
    for (let v = 0; v < 3; v++) colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
  );
  ground.receiveShadow = true;
  return ground;
}
