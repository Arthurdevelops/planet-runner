/** Every gameplay and rendering tunable lives here, so balancing never requires touching logic. */
export const GAME_CONFIG = {
  engine: {
    maxPixelRatio: 1.5, // Retina at 2× costs ~1.8× more pixels for little visible gain
    minPixelRatio: 1, // floor of the adaptive resolution
    minFps: 50, // below this for a whole second, the pixel ratio steps down
    maxDelta: 0.05, // seconds; clamps huge frames (tab switch, breakpoint)
  },
  world: {
    background: 0x0b1026, // also the fog color; the fog range depends on the camera view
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
    health: 4, // a full sword combo (1 + 1 + 2) takes a wolf down
    hurtDuration: 0.35, // stagger after a sword hit: interrupts any attack
    knockbackSpeed: 7, // initial push speed when struck, world units per second
    knockbackDamping: 8,
    flashDuration: 0.09, // seconds the wolf turns white when struck
    dyingDuration: 0.9, // topples over, then vanishes in a puff of smoke
    respawnDelay: 12, // seconds before a slain wolf is replaced elsewhere on the planet
    peltDrop: [1, 2] as const, // min and max pelts dropped by a slain wolf
  },
  pelts: {
    altitude: 0.18, // resting height above the ground
    popSpeed: 4.5, // initial upward speed when dropped
    scatterSpeed: 1.6, // initial sideways speed when dropped
    gravity: 14,
    magnetRadius: 2.2, // pelts slide toward the player inside this distance
    magnetSpeed: 9,
    pickupDistance: 0.55,
    color: 0x8e8fa3, // matches the wolves' fur
    bellyColor: 0xd9d4e0,
  },
  sword: {
    bladeColor: 0xdfe7f2,
    guardColor: 0xffc145,
    gripColor: 0x6b4226,
    comboWindow: 0.45, // seconds after a swing during which the next press chains the combo
    shakePerHit: 0.35, // camera trauma added per point of damage dealt (0..1 scale)
    /**
     * Gameplay of each move. `duration` covers windup, strike and recovery (see SWING_PHASES).
     * `arc` is the half-angle in front of the player that the blade sweeps (π = all around).
     * `lunge` pushes the player forward; `color` tints the blade trail.
     */
    moves: {
      slash: { duration: 0.34, damage: 1, reach: 1.9, arc: 1.7, lunge: 2.5, color: 0xbfe9ff },
      backslash: { duration: 0.34, damage: 1, reach: 1.9, arc: 1.7, lunge: 2.5, color: 0xffe08a },
      overhead: { duration: 0.5, damage: 2, reach: 2.1, arc: 0.9, lunge: 4, color: 0xff9f6b },
      spin: { duration: 0.55, damage: 2, reach: 2.2, arc: Math.PI, lunge: 0, color: 0xc7a6ff },
    },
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
    smoothing: 6,
    viewSmoothing: 2.5, // how fast the framing and fog ease toward a newly selected view
    /**
     * Views cycled with `controls.view`, in key order; the first one is active at start.
     * Height and distance place the camera above and behind the player; the fog range moves
     * with them so the far view still shows the whole planet, with a light haze on its rim.
     */
    views: {
      close: { height: 11, distance: 8, lookAhead: 2, fogNear: 25, fogFar: 55 },
      far: { height: 30, distance: 10, lookAhead: 0, fogNear: 40, fogFar: 80 },
    },
    shakeMaxOffset: 0.3, // world units at full trauma
    shakeDecay: 2.8, // trauma lost per second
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
  /** Debug panel listing live performance numbers. */
  performancePanel: {
    refreshInterval: 0.25, // seconds between two readings: fast enough to follow, slow enough to read
    goodFps: 55, // at or above: green
    poorFps: 30, // below: red; amber in between
    graphMaxMs: 50, // frame time at the top of the graph; longer frames are clipped
  },
  /** KeyboardEvent.key values (letters are case-insensitive). */
  controls: {
    shop: "s",
    inventory: "i",
    place: "e",
    stow: "r",
    sleep: "f",
    attack: "Space", // physical code, like the digits; a left click attacks too
    view: "v", // switches between the camera views
    music: "m", // mutes or unmutes the music
    close: "Escape", // closes the open panel; with no panel open, pauses or resumes the game
    performance: "i", // with Cmd (macOS) or Ctrl: performance panel
  },
  /**
   * Ambient music generated live with the Web Audio API (no audio file): soft pad chords
   * and sparse piano-like notes with echoes. A handful of oscillators at a time, so its CPU
   * cost is negligible; when muted the audio thread is suspended altogether.
   */
  music: {
    volume: 0.6, // master gain
    pausedVolume: 0.35, // share of the volume kept while the game is paused
    fadeTime: 1.5, // seconds of every volume change (start, mute, pause)
    step: 1.1, // seconds between two melody steps
    stepsPerChord: 8,
    noteChance: 0.32, // probability of a melody note on each step
    restChance: 0.25, // probability that a whole chord passes without melody, to let the music breathe
    noteVolume: 0.12,
    noteDecay: 3.2, // seconds for a melody note to fade out
    melodyRange: [62, 81] as const, // MIDI notes
    padVolume: 0.035, // per chord tone
    padAttack: 3, // seconds of fade in, and of crossfade into the next chord
    padCutoff: 800, // Hz; low-pass that keeps the pads soft
    echoDelays: [0.43, 0.61] as const, // seconds; one echo panned left, one right
    echoFeedback: 0.42,
    echoVolume: 0.35,
    echoCutoff: 2000, // Hz; each repeat gets darker
    /** Pad chords in MIDI notes, looped; the melody picks among their tones. */
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [48, 55, 59, 64], // Cmaj7
      [45, 52, 55, 60], // Am7
      [43, 50, 55, 59], // G
    ] as const,
  },
  /**
   * Buyable items; key order is the display order in the shop.
   * "placeable" items are carried in both arms and set down on the planet;
   * "weapon" items are wielded in the right hand and can be owned only once.
   */
  items: {
    campfire: { kind: "placeable", price: 3, footprint: 0.55, carryScale: 0.5 },
    tent: { kind: "placeable", price: 5, footprint: 1.15, carryScale: 0.3 },
    chair: { kind: "placeable", price: 1, footprint: 0.4, carryScale: 0.6 },
    sword: { kind: "weapon", price: 10 },
  },
  placement: {
    margin: 0.3, // gap kept between the player and the item about to be placed
    popDuration: 0.35, // seconds of the "pop" animation when an item is placed
    validColor: 0xbff5d8,
    invalidColor: 0xff6b6b,
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
