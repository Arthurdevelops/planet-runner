import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { createRandom } from "@/math/random";
import { createGlowcaps, createRocks, createTrees, type Clearing, type Obstacle, type TreeStyle } from "./props";

export type { Clearing, Obstacle };

/** What a planet looks like (`GAME_CONFIG.worlds.*`). */
export interface PlanetLook {
  /** Size of the planet, and subdivision of its ground mesh. */
  readonly radius: number;
  readonly detail: number;
  /** Two ground tones, blended by low-frequency noise. */
  readonly ground: readonly [number, number];
  readonly trees: { readonly style: TreeStyle; readonly count: number; readonly trunkColor: number; readonly colors: readonly number[] };
  readonly rocks: { readonly count: number; readonly colors: readonly number[] };
  readonly glowcaps: { readonly count: number; readonly color: number };
}

/** Spawn point of the player: the planet's north pole. */
export const SPAWN_DIRECTION = new THREE.Vector3(0, 1, 0);

/**
 * The planet: ground, trees, rocks (and glowing mushrooms on gloomy planets), looking as `look` says.
 * Props are scattered from `seed`, so the same seed always rebuilds the same planet (a saved game keeps
 * its seed); `clearings` (around a gateway) are kept free of them.
 */
export class Planet {
  readonly group = new THREE.Group();
  /** The walkable surface, used for raycasting. */
  readonly ground: THREE.Mesh;
  readonly radius: number;
  private readonly obstacleList: Obstacle[];

  constructor(
    readonly seed: number,
    look: PlanetLook,
    clearings: readonly Clearing[],
    config = GAME_CONFIG.planet,
  ) {
    const random = createRandom(seed);
    const { radius } = look;
    this.radius = radius;
    this.ground = createGround(radius, look.detail, look.ground);
    // The spawn clearing keeps the same width on the ground, whatever the size of the planet.
    const spawnClearance = config.spawnClearance * (config.radius / radius);
    this.group.add(this.ground);

    const trees = createTrees({
      ...look.trees,
      radius,
      avoid: SPAWN_DIRECTION,
      clearance: spawnClearance,
      clearings,
      random,
      colliderRadius: config.treeColliderRadius,
    });
    this.group.add(...trees.meshes);
    this.obstacleList = trees.obstacles;

    const rocks = createRocks({
      ...look.rocks,
      radius,
      avoid: SPAWN_DIRECTION,
      clearance: spawnClearance * 0.6,
      clearings,
      random,
    });
    this.group.add(rocks);

    if (look.glowcaps.count > 0) {
      this.group.add(
        createGlowcaps({
          ...look.glowcaps,
          radius,
          avoid: SPAWN_DIRECTION,
          clearance: spawnClearance * 0.6,
          clearings,
          random,
        }),
      );
    }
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
