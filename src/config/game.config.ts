/** Every gameplay and rendering tunable lives here, so balancing never requires touching logic. */
export const GAME_CONFIG = {
  engine: {
    maxPixelRatio: 1.5, // Retina at 2× costs ~1.8× more pixels for little visible gain
    minPixelRatio: 1, // floor of the adaptive resolution
    minFps: 50, // below this for a whole second, the pixel ratio steps down
    maxDelta: 0.05, // seconds; clamps huge frames (tab switch, breakpoint)
  },
  world: {
    background: 0x0b1026,
    fogNear: 25,
    fogFar: 55,
  },
  /** Shared "modeling clay" look applied by createClayMaterial. */
  clay: {
    roughness: 0.78,
    sheen: 0.55,
    sheenRoughness: 0.85,
    lumpFrequency: 2.2, // broad uneven pushes, per world unit
    lumpDepth: 0.03, // world units
    fingerprintFrequency: 3, // swirl size of the fingerprint pattern, per world unit
    fingerprintRidges: 6, // ridges per swirl
    fingerprintDepth: 0.0012, // world units
  },
  planet: {
    radius: 20,
    detail: 24,
    colors: [0x8fcf72, 0xb5dc85] as const, // blended by low-frequency noise
    treeCount: 70,
    treeColliderRadius: 0.35,
    trunkColor: 0xc48a5c,
    foliageColors: [0x6fc27a, 0x92d17a, 0x5fb08f] as const,
    rockCount: 40,
    rockColors: [0xcfc4b8, 0xb9b0c9, 0xd8b9a4] as const,
    spawnClearance: 0.25, // radians kept free of trees around the spawn point
  },
  player: {
    maxSpeed: 7, // world units per second
    turnSpeed: 8, // radians per second
    acceleration: 10, // damping factor toward the target speed
    stopDistance: 0.5,
    colliderRadius: 0.35,
    knockbackSpeed: 9, // initial push speed when bitten, world units per second
    knockbackDamping: 7, // how fast the push fades
  },
  health: {
    max: 100,
    faintRecovery: 50, // health on waking up after fainting
  },
  wolves: {
    count: 6,
    spawnClearance: 0.7, // radians kept free of wolves around the player's spawn point
    colliderRadius: 0.4,
    wanderSpeed: 1.3,
    wanderTurnRate: 0.9, // max radians per second while roaming
    chaseSpeed: 5.2, // below the player's maxSpeed: running away always works
    turnSpeed: 5,
    acceleration: 6,
    aggroRadius: 6, // the player gets noticed inside this distance
    loseRadius: 11, // and lost beyond it
    attackRange: 1.7, // distance at which the wolf crouches before leaping
    windupDuration: 0.45, // crouch time: the player's window to dodge
    lungeSpeed: 9,
    lungeDuration: 0.22,
    hitRange: 1.1, // the leap bites if the player is this close during it
    damage: 15,
    attackCooldown: 1.1,
    calmDuration: 4, // seconds wolves leave the player alone after waking up
    furColor: 0x8e8fa3,
    bellyColor: 0xd9d4e0,
    noseColor: 0x2a2320,
    eyeColor: 0xffc145,
  },
  sleep: {
    tentReach: 0.9, // extra distance from a tent's footprint within which the player can sleep
    tentDuration: 3, // seconds
    faintDuration: 3.5,
  },
  character: {
    skinColor: 0xffd9bd,
    shirtColor: 0xf47c4a,
    pantsColor: 0x5878b0,
    shoeColor: 0x6a4a3a,
    eyeColor: 0x2a2320,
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
    skyColor: 0xd6defc, // cool fill: shadows read slightly blue, like a photographed clay set
    groundColor: 0x8c6e5a,
    hemisphereIntensity: 1.5,
    sunColor: 0xffe4c8,
    sunIntensity: 2.4,
    shadowMapSize: 1024,
    shadowExtent: 18,
    shadowRadius: 3, // in shadow-map texels: widens the PCF filter for soft, diffuse shadow edges
  },
  ambientOcclusion: {
    enabled: true,
    resolutionScale: 0.5, // AO is a soft gradient: half resolution is indistinguishable and ~4× cheaper
    radius: 0.6, // world units
    thickness: 1.2,
    intensity: 0.9,
    samples: 8,
    denoiseSamples: 8,
  },
  gems: {
    count: 15,
    altitude: 0.9,
    pickupDistance: 0.6,
    color: 0xff7eb6,
    emissive: 0x8a1f55,
    emissiveIntensity: 0.4,
    roughness: 0.45,
    clearcoat: 0.8,
    clearcoatRoughness: 0.3,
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
    sleep: "f",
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
