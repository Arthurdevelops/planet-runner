/** Every gameplay and rendering tunable lives here, so balancing never requires touching logic. */
export const GAME_CONFIG = {
  engine: {
    maxPixelRatio: 1.5, // Retina at 2× costs ~1.8× more pixels for little visible gain
    minPixelRatio: 1, // floor of the adaptive resolution
    minFps: 50, // below this for a whole second, the pixel ratio steps down
    maxDelta: 0.05, // seconds; clamps huge frames (tab switch, breakpoint)
  },
  /**
   * The planets of the universe, linked by gateways. Each one has its own look, enemies and music;
   * the first key is where a new game starts. `background` is also the fog color (the fog range depends
   * on the camera view). `gateway`: the passage standing on the planet, `angle` radians from the spawn point
   * (the north pole), and the planet it leads to. `enemies`: how many of each kind roam the planet.
   * `chords`: pad chords of the ambient music, in MIDI notes, looped (the melody picks among their tones).
   */
  worlds: {
    home: {
      label: "la planète natale",
      background: 0x0b1026,
      ground: [0x8fcf72, 0xb5dc85] as const, // blended by low-frequency noise
      trees: { style: "round", count: 70, trunkColor: 0xc48a5c, colors: [0x6fc27a, 0x92d17a, 0x5fb08f] },
      rocks: { count: 40, colors: [0xcfc4b8, 0xb9b0c9, 0xd8b9a4] },
      glowcaps: { count: 0, color: 0xffffff },
      lighting: {
        skyColor: 0xd6defc, // cool fill: shadows read slightly blue, like a photographed clay set
        groundColor: 0x8c6e5a,
        hemisphereIntensity: 1.5,
        sunColor: 0xffe4c8,
        sunIntensity: 2.4,
      },
      starColor: 0xffffff,
      gems: 15,
      enemies: { wolf: 6 },
      merchant: true,
      gateway: { kind: "portal", angle: 0.55, destination: "gloom" },
      chords: [
        [53, 57, 60, 64], // Fmaj7
        [48, 55, 59, 64], // Cmaj7
        [45, 52, 55, 60], // Am7
        [43, 50, 55, 59], // G
      ],
    },
    /** Grim, unsettling planet: dead trees, blood-red haze, orcs and goblins. */
    gloom: {
      label: "Morgrath",
      background: 0x1c0a12,
      ground: [0x4a3a3f, 0x5c4632] as const,
      trees: { style: "dead", count: 60, trunkColor: 0x4a3a35, colors: [0x4a3a35, 0x3d3437, 0x56443a] },
      rocks: { count: 55, colors: [0x5a5060, 0x4a4248, 0x6a5548] },
      glowcaps: { count: 45, color: 0x9dff6a }, // sickly glowing mushrooms
      lighting: {
        skyColor: 0xb08aa8,
        groundColor: 0x3a1418,
        hemisphereIntensity: 1.1,
        sunColor: 0xff8a5c, // low, blood-orange sun
        sunIntensity: 1.9,
      },
      starColor: 0xff9f8f,
      gems: 8,
      enemies: { orc: 3, goblin: 5 },
      merchant: false,
      gateway: { kind: "rift", angle: 0.3, destination: "home" },
      chords: [
        [45, 48, 52, 57], // Am
        [46, 50, 53, 58], // B♭
        [38, 50, 53, 57], // Dm
        [40, 47, 52, 56], // E: the major third that never resolves
      ],
    },
  },
  /**
   * Gateways between the planets. Walking into one pulls the player in (`travelDuration`) while the screen
   * veils, then the destination planet loads and the player is thrown out of its own gateway (`emergeDuration`),
   * `arrivalDistance` in front of it. `enterRadius`: distance from the gateway's center that pulls the player in.
   * `clearance`: radians kept free of trees and rocks around it.
   */
  gateways: {
    travelDuration: 1.4,
    emergeDuration: 0.9,
    arrivalDistance: 2.6,
    /** Huge stone arch around a swirling vortex, on the home planet. */
    portal: {
      enterRadius: 1.2,
      clearance: 0.22,
      width: 2.9, // from the center to each pillar's axis
      height: 3.3, // of the pillars, where the arch springs
      pillarRadius: 0.55,
      stoneColor: 0x9c94a8,
      mossColor: 0x7fb069,
      runeColor: 0xb48cff,
      edgeColor: 0x6a3dff, // vortex, outside to center
      coreColor: 0x7ff3ff,
    },
    /** Small temporal rift floating above the ground, on the other planets. */
    rift: {
      enterRadius: 0.8,
      clearance: 0.12,
      height: 2.4,
      shardColor: 0x6a5f78,
      edgeColor: 0x8a3dff,
      coreColor: 0xd8fbff,
    },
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
  /** Shape shared by every planet; colors and props are set per world (`worlds`). */
  planet: {
    radius: 20,
    detail: 24,
    treeColliderRadius: 0.35,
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
  /**
   * Enemies, all driven by the same AI: wander → (player close) → chase → (in range) → windup → attack → recover.
   * The windup is the player's cue: stepping away before the attack dodges it. Every kind keeps its chase speed
   * below the player's maxSpeed, so running away always works. `loot`: [min, max] of each currency dropped
   * when slain. `callChance`: chance that an enemy stopping while roaming calls out (a wolf howls...).
   */
  enemies: {
    wolf: {
      spawnClearance: 0.7, // radians kept free of enemies around the player's spawn point
      colliderRadius: 0.4,
      wanderSpeed: 1.3,
      wanderTurnRate: 0.9, // max radians per second while roaming
      chaseSpeed: 5.2,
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
      calmDuration: 4, // seconds enemies leave the player alone after waking up (or arriving through a gateway)
      health: 4, // a full sword combo (1 + 1 + 2) takes a wolf down
      hurtDuration: 0.35, // stagger after a sword hit: interrupts any attack
      knockbackSpeed: 7, // initial push speed when struck, world units per second
      knockbackDamping: 8,
      flashDuration: 0.09, // seconds the enemy turns white when struck
      dyingDuration: 0.9, // topples over, then vanishes in a puff of smoke
      respawnDelay: 12, // seconds before a slain enemy is replaced elsewhere on the planet
      loot: { pelts: [1, 2] },
      callChance: 0.12, // howls
      furColor: 0x8e8fa3,
      bellyColor: 0xd9d4e0,
      noseColor: 0x2a2320,
      eyeColor: 0xffc145,
    },
    /** Hulking brute with a spiked club: slow, tough, hits hard after a long, readable windup. */
    orc: {
      spawnClearance: 0.8,
      colliderRadius: 0.55,
      wanderSpeed: 1,
      wanderTurnRate: 0.6,
      chaseSpeed: 4.3,
      turnSpeed: 3.5,
      acceleration: 4,
      aggroRadius: 7,
      loseRadius: 12,
      attackRange: 2.1,
      windupDuration: 0.7, // club raised high
      lungeSpeed: 4.5,
      lungeDuration: 0.25,
      hitRange: 2, // the club reaches far
      damage: 25,
      attackCooldown: 1.4,
      calmDuration: 4,
      health: 9, // two full combos, or three good spear throws
      hurtDuration: 0.2,
      knockbackSpeed: 3, // barely budges
      knockbackDamping: 9,
      flashDuration: 0.09,
      dyingDuration: 1.1,
      respawnDelay: 20,
      loot: { gems: [3, 5] },
      callChance: 0.2, // grumbles a war chant
      scale: 1.3,
      skinColor: 0x6f8f4a,
      clothColor: 0x5a4636,
      metalColor: 0x8a8f99,
      tuskColor: 0xf0e6cf,
      eyeColor: 0xff4a2a,
      weaponColor: 0x6b4a32,
    },
    /** Small, fast and frail, with a rusty dagger: comes in numbers and darts in for quick stabs. */
    goblin: {
      spawnClearance: 0.6,
      colliderRadius: 0.3,
      wanderSpeed: 1.6,
      wanderTurnRate: 1.2,
      chaseSpeed: 6.2,
      turnSpeed: 7,
      acceleration: 8,
      aggroRadius: 6.5,
      loseRadius: 10,
      attackRange: 1.4,
      windupDuration: 0.32,
      lungeSpeed: 8.5,
      lungeDuration: 0.2,
      hitRange: 1,
      damage: 8,
      attackCooldown: 0.9,
      calmDuration: 4,
      health: 2,
      hurtDuration: 0.4,
      knockbackSpeed: 9,
      knockbackDamping: 7,
      flashDuration: 0.09,
      dyingDuration: 0.8,
      respawnDelay: 9,
      loot: { gems: [1, 2] },
      callChance: 0.25, // giggles
      scale: 0.72,
      skinColor: 0x9bbf52,
      clothColor: 0x7a4f3a,
      metalColor: 0xb7a89a, // rusty blade
      tuskColor: 0xf0e6cf,
      eyeColor: 0xffe14a,
      weaponColor: 0x4a3326,
    },
  },
  /** Loot popped out of slain enemies: it arcs through the air, lands, then slides toward the player once close. */
  loot: {
    altitude: { pelts: 0.18, gems: 0.45 }, // resting height above the ground
    popSpeed: 4.5, // initial upward speed when dropped
    scatterSpeed: 1.6, // initial sideways speed when dropped
    gravity: 14,
    magnetRadius: 2.2, // loot slides toward the player inside this distance
    magnetSpeed: 9,
    pickupDistance: 0.55,
    gemScale: 0.6, // dropped gems are smaller than the floating ones
    peltColor: 0x8e8fa3, // matches the wolves' fur
    peltBellyColor: 0xd9d4e0,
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
  /**
   * Thrown weapon: holding the attack input cocks the arm and charges the throw; on release the spear
   * leaves the hand at SWING_PHASES.hit of the throw, flies in a low arc, pierces every wolf on its way
   * and sticks into the ground, where walking over it picks it up.
   * `[min, max]` pairs are the values of a quick tap and of a full charge.
   */
  spear: {
    shaftColor: 0x9c6b43,
    headColor: 0xdfe7f2,
    bindingColor: 0xf47c4a,
    throwDuration: 0.5, // seconds of the throw animation (windup, release, recovery)
    chargeDuration: 1.2, // seconds of holding the attack input for a full-power throw
    releaseHeight: 1.45, // height of the spear's tip above the ground when it leaves the hand
    speed: [7, 18] as const, // horizontal speed, world units per second
    lift: [1, 1.6] as const, // initial upward speed
    gravity: 3.2, // low gravity: the spear flies almost straight, then dips at the end (~10 units at min power, ~30 at max)
    burial: 0.25, // how deep the tip sinks into the ground on landing
    damage: [1, 4] as const, // a wolf has 4 health: a full-power pass takes it down
    hitRadius: 0.55, // half-width of the spear's path that pierces enemies
    shakePerHit: 0.25,
    turnSmoothing: 14, // how fast the spear's axis follows its velocity (smooths bounces off obstacles)
    pickupDistance: 0.7,
    markerColor: 0xffe08a, // ring pulsing at the foot of a planted spear, so it is easy to find
  },
  /**
   * Bow: holding the attack input raises the bow and draws the string; on release an arrow leaves at
   * SWING_PHASES.hit of the shot, flies fast and nearly straight, and stops in the first enemy it meets
   * (or sticks into a tree or the ground, then fades). Arrows are endless. `[min, max]` pairs are the values
   * of a quick tap and of a full draw.
   */
  bow: {
    limbColor: 0x8a5a3b,
    gripColor: 0x4a3326,
    tipColor: 0xffc145,
    stringColor: 0xf3ead8,
    arrowShaftColor: 0xd9b48a,
    arrowHeadColor: 0xdfe7f2,
    fletchingColor: 0xf47c4a,
    shootDuration: 0.45, // seconds of the shot animation (raise, release, recovery)
    chargeDuration: 0.9, // seconds of holding the attack input for a full draw
    releaseHeight: 1.35, // height of the arrow above the ground when it leaves the bow
    speed: [14, 26] as const, // horizontal speed, world units per second (~17 units of range at min, ~35 at max)
    lift: [0.8, 1.1] as const, // initial upward speed
    gravity: 3,
    damage: [1, 3] as const,
    hitRadius: 0.35, // half-width of the arrow's path that hits enemies
    shakePerHit: 0.15,
    turnSmoothing: 18, // how fast the arrow's axis follows its velocity
    stuckDuration: 2.5, // seconds a planted arrow stays before fading out
    fadeDuration: 0.4,
    maxArrows: 8, // arrows in the air or planted at once; the oldest one is reused beyond
  },
  /** Primary and secondary weapons: the one not in hand is slung across the back. */
  loadout: {
    wheelThreshold: 40, // accumulated wheel delta (pixels) that switches weapons: one notch of a mouse wheel
    switchCooldown: 0.3, // seconds after a switch during which the wheel is ignored (a trackpad keeps scrolling)
    drawDuration: 0.35, // seconds of the arm reaching over the shoulder to draw a weapon
  },
  /** Clay colors of the cosmetic items (`items.*.kind === "cosmetic"`), worn on the head, the torso or the back. */
  cosmetics: {
    wizardHat: { color: 0x5b3f9e, bandColor: 0xffc145, starColor: 0xffe27a },
    warriorHelmet: { color: 0xa9b3c1, hornColor: 0xf0e6cf },
    beanie: { color: 0xd94f4f, rimColor: 0xf6efe4 },
    crown: { color: 0xffc145, gemColor: 0xff7eb6 },
    warriorArmor: { color: 0xa9b3c1, beltColor: 0x6b4226, emblemColor: 0xffc145 },
    mageRobe: { color: 0x5b3f9e, trimColor: 0xffc145 },
    rangerTunic: { color: 0x5f7a3a, strapColor: 0x6b4226, hoodColor: 0x4c6330 },
    heroCape: { color: 0xc8323c, claspColor: 0xffc145 },
    wolfCape: { color: 0x8e8fa3, furColor: 0xd9d4e0 }, // matches the wolves' fur
  },
  /** Wandering weapon merchant: it stops when the player comes close; at trade range its stall opens. */
  merchant: {
    spawnAngle: 0.45, // radians from the player's spawn point: close enough to be found early
    colliderRadius: 0.4,
    wanderSpeed: 1.1,
    wanderTurnRate: 0.7, // max radians per second while roaming
    turnSpeed: 4,
    acceleration: 5,
    greetRadius: 4.5, // stops walking and turns toward the player inside this distance
    tradeRadius: 2.6, // the stall can be opened inside this distance
    skinColor: 0xe8b493,
    shirtColor: 0x7d5ba6,
    pantsColor: 0x3d3a4f,
    shoeColor: 0x4a3326,
    eyeColor: 0x2a2320,
    hatColor: 0x8a5a3b,
    hatBandColor: 0xffc145,
    packColor: 0xb07a4f,
    signColor: 0xffc145, // spinning coin above the head, visible from afar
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
  /** Shadows of the sun; the light colors are set per world (`worlds.*.lighting`). */
  lighting: {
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
    count: 15, // per planet: overridden by `worlds.*.gems`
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
    // The color depends on the planet: see `worlds.*.starColor`.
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
    trade: "t", // opens the weapon merchant's stall when standing next to him
    attack: "Space", // physical code, like the digits; a left click attacks (or throws) too; held down, charges a throw
    switchWeapon: "q", // swaps the primary and secondary weapons, like the mouse wheel
    anchor: "x", // held down, the character stays where it stands and only turns toward the cursor (aiming)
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
    // The pad chords depend on the planet: see `worlds.*.chords`.
  },
  /**
   * Sound effects synthesized live with the Web Audio API (no audio file); the SoundDirector decides
   * which ones play, so the same action never sounds mechanical. Rules of each cue:
   * - `volume` (0..1) at the listener;
   * - `chance` that it plays at all (default 1);
   * - `cooldown`: seconds before the same cue may play again (default 0);
   * - `fatigue`: every play divides the next chances by (1 + fatigue × recent plays), the count of recent
   *   plays halving every `fatigueHalfLife` seconds: a cue heard a lot fades into the background (default 0);
   * - `reach`: distance at which its volume halves (default `reach`);
   * - `spread`: random pitch variation, ± ratio (default 0).
   */
  sounds: {
    volume: 0.8, // master gain of the effects (the music has its own)
    maxVoices: 24, // sounds playing at once; beyond, new ones are dropped
    idleSuspend: 6, // seconds of silence before the audio thread is suspended (no CPU cost)
    fatigueHalfLife: 6,
    reach: 9,
    muffleDistance: 22, // sounds this far away are fully low-passed
    audibleThreshold: 0.03, // a sound quieter than this is not played at all
    panWidth: 0.75, // stereo width of the sounds placed around the listener
    voiceRest: 3, // seconds an enemy stays silent after a call (bark, growl, roar, cackle...)
    howlAnswerChance: 0.5, // a wolf far away answers a howl
    howlAnswerDelay: [1.2, 3.2] as const,
    gemStreakWindow: 2.5, // gems picked within this many seconds of each other climb the scale
    gemScale: [0, 2, 4, 7, 9, 12, 14, 16] as const, // semitones of the gem streak (major pentatonic)
    cues: {
      swing: { volume: 0.45, spread: 0.06 },
      heavySwing: { volume: 0.55, spread: 0.05 },
      spinSwing: { volume: 0.5, spread: 0.05 },
      slam: { volume: 0.8, spread: 0.08 },
      slash: { volume: 0.7, spread: 0.1, cooldown: 0.04 }, // a spin hitting three wolves: not three cracks at once
      pierce: { volume: 0.7, spread: 0.1, cooldown: 0.04 },
      spearDraw: { volume: 0.35, spread: 0.08 },
      chargeReady: { volume: 0.3, spread: 0.02 }, // a throw or a shot fully charged
      bowDraw: { volume: 0.35, spread: 0.06 },
      bowShot: { volume: 0.55, spread: 0.06 },
      arrowLand: { volume: 0.5, spread: 0.12, cooldown: 0.05, reach: 10 },
      weaponDraw: { volume: 0.45, spread: 0.05, cooldown: 0.1 }, // a weapon taken from the back
      dress: { volume: 0.4, spread: 0.08, cooldown: 0.1 }, // a cosmetic item put on or taken off
      spearThrow: { volume: 0.6, spread: 0.04 },
      spearLand: { volume: 0.65, spread: 0.1, reach: 12 },
      spearBlocked: { volume: 0.7, spread: 0.1, reach: 12 },
      spearPickup: { volume: 0.4, spread: 0.03 },
      bark: { volume: 0.6, chance: 0.7, cooldown: 1.5, fatigue: 0.5, spread: 0.08 }, // a wolf spots the player
      growl: { volume: 0.6, chance: 0.6, cooldown: 1.2, fatigue: 0.7, spread: 0.08 }, // crouching before the leap
      snarl: { volume: 0.55, chance: 0.55, cooldown: 0.8, fatigue: 0.5, spread: 0.08 }, // leaping
      bite: { volume: 0.75, spread: 0.1 },
      grunt: { volume: 0.5, chance: 0.7, cooldown: 1.5, fatigue: 0.6, spread: 0.08 }, // the player, bitten
      yelp: { volume: 0.55, chance: 0.85, cooldown: 0.15, fatigue: 0.3, spread: 0.12 },
      whimper: { volume: 0.55, spread: 0.1 },
      poof: { volume: 0.45, spread: 0.15 },
      howl: { volume: 0.5, cooldown: 14, fatigue: 0.8, spread: 0.06, reach: 30 }, // carries across the planet
      roar: { volume: 0.65, chance: 0.8, cooldown: 2, fatigue: 0.5, spread: 0.06, reach: 12 }, // an orc spots the player
      heave: { volume: 0.55, chance: 0.7, cooldown: 1.2, fatigue: 0.6, spread: 0.08 }, // raising its club
      bellow: { volume: 0.6, chance: 0.6, cooldown: 1, fatigue: 0.5, spread: 0.08 }, // swinging it down
      chant: { volume: 0.45, cooldown: 12, fatigue: 0.8, spread: 0.06, reach: 20 }, // grumbling while roaming
      clubHit: { volume: 0.8, spread: 0.08 },
      orcHurt: { volume: 0.6, chance: 0.85, cooldown: 0.2, fatigue: 0.3, spread: 0.08 },
      orcDeath: { volume: 0.65, spread: 0.06 },
      cackle: { volume: 0.55, chance: 0.75, cooldown: 1.2, fatigue: 0.5, spread: 0.1 }, // a goblin spots the player
      hiss: { volume: 0.5, chance: 0.6, cooldown: 0.8, fatigue: 0.6, spread: 0.1 }, // crouching before the stab
      screech: { volume: 0.5, chance: 0.55, cooldown: 0.7, fatigue: 0.5, spread: 0.1 }, // darting in
      giggle: { volume: 0.4, cooldown: 8, fatigue: 0.8, spread: 0.1, reach: 18 },
      stab: { volume: 0.75, spread: 0.1 },
      goblinHurt: { volume: 0.55, chance: 0.85, cooldown: 0.15, fatigue: 0.3, spread: 0.12 },
      goblinDeath: { volume: 0.55, spread: 0.1 },
      warp: { volume: 0.8 }, // pulled into a gateway
      arrive: { volume: 0.7 }, // thrown out of the gateway on the other side
      greet: { volume: 0.55, spread: 0.05, cooldown: 25 }, // the merchant, when the player comes to trade
      talk: { volume: 0.5, spread: 0.05, cooldown: 0.6 }, // opening the merchant's stall
      thanks: { volume: 0.55, spread: 0.05 },
      coins: { volume: 0.5, spread: 0.05 },
      gem: { volume: 0.35 },
      pelt: { volume: 0.4, spread: 0.1, cooldown: 0.05 },
    },
  },
  /**
   * Buyable items; key order is the display order in the shop and at the merchant's stall.
   * "placeable" items (basic necessities) are sold by the shop, carried in both arms and set down on the planet;
   * "weapon" items are sold by the weapon merchant, wielded in the right hand and owned only once.
   * A weapon's `attack` picks the system that handles it: "swing" (SwordCombat), "throw" (SpearThrow) or "shoot" (BowShot).
   * "cosmetic" items are sold by the weapon merchant too, owned only once and worn in their `slot` (purely visual).
   * Prices are in gems unless a `currency` says otherwise.
   */
  items: {
    campfire: { kind: "placeable", price: 3, footprint: 0.55, carryScale: 0.5 },
    tent: { kind: "placeable", price: 5, footprint: 1.15, carryScale: 0.3 },
    chair: { kind: "placeable", price: 1, footprint: 0.4, carryScale: 0.6 },
    sword: { kind: "weapon", attack: "swing", price: 10 },
    spear: { kind: "weapon", attack: "throw", price: 15 },
    bow: { kind: "weapon", attack: "shoot", price: 12 },
    wizardHat: { kind: "cosmetic", slot: "head", price: 8 },
    warriorHelmet: { kind: "cosmetic", slot: "head", price: 12 },
    beanie: { kind: "cosmetic", slot: "head", price: 3 },
    crown: { kind: "cosmetic", slot: "head", price: 30 },
    warriorArmor: { kind: "cosmetic", slot: "torso", price: 20 },
    mageRobe: { kind: "cosmetic", slot: "torso", price: 12 },
    rangerTunic: { kind: "cosmetic", slot: "torso", price: 8 },
    heroCape: { kind: "cosmetic", slot: "back", price: 10 },
    wolfCape: { kind: "cosmetic", slot: "back", price: 6, currency: "pelts" },
  },
  save: {
    storageKey: "planet-runner:save", // localStorage key of the single saved game
  },
  placement: {
    margin: 0.3, // gap kept between the player and the item about to be placed
    popDuration: 0.35, // seconds of the "pop" animation when an item is placed
    validColor: 0xbff5d8,
    invalidColor: 0xff6b6b,
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
