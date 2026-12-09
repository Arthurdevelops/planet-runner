/** Every gameplay and rendering tunable lives here, so balancing never requires touching logic. */
export const GAME_CONFIG = {
  engine: {
    maxPixelRatio: 2,
    maxDelta: 0.05, // seconds; clamps huge frames (tab switch, breakpoint)
  },
  world: {
    background: 0x0b1026,
    fogNear: 25,
    fogFar: 55,
  },
  planet: {
    radius: 20,
    detail: 14,
    color: 0x6fbf5a,
    treeCount: 70,
    treeColliderRadius: 0.35,
    rockCount: 40,
    spawnClearance: 0.25, // radians kept free of trees around the spawn point
  },
  player: {
    maxSpeed: 7, // world units per second
    turnSpeed: 8, // radians per second
    acceleration: 10, // damping factor toward the target speed
    stopDistance: 0.5,
    colliderRadius: 0.35,
  },
  camera: {
    fov: 55,
    near: 0.1,
    far: 500,
    height: 11,
    distance: 8,
    lookAhead: 2,
    smoothing: 6,
  },
  lighting: {
    hemisphereIntensity: 1.4,
    sunIntensity: 2.6,
    shadowMapSize: 2048,
    shadowExtent: 18,
  },
  gems: {
    count: 15,
    altitude: 0.9,
    pickupDistance: 0.6,
  },
  stars: {
    count: 1500,
    minDistance: 150,
    maxDistance: 300,
  },
  /** KeyboardEvent.key values (letters are case-insensitive). */
  controls: {
    shop: "s",
    inventory: "i",
    place: "e",
    stow: "r",
    close: "Escape",
  },
  /** Buyable items; key order is the display order in the shop. */
  items: {
    campfire: { price: 3, footprint: 0.55, carryScale: 0.5 },
    tent: { price: 5, footprint: 1.15, carryScale: 0.3 },
    chair: { price: 1, footprint: 0.4, carryScale: 0.6 },
  },
  placement: {
    margin: 0.3, // gap kept between the player and the item about to be placed
    popDuration: 0.35, // seconds of the "pop" animation when an item is placed
    validColor: 0xbff5d8,
    invalidColor: 0xff6b6b,
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
