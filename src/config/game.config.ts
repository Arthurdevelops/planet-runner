/** Every gameplay and rendering tunable lives here, so balancing never requires touching logic. */
export const GAME_CONFIG = {
  engine: {
    maxPixelRatio: 1.5, // Retina at 2× costs ~1.8× more pixels for little visible gain
    minPixelRatio: 1, // floor of the adaptive resolution
    minFps: 50, // below this for a whole second, the pixel ratio steps down
    maxDelta: 0.05, // seconds; clamps huge frames (tab switch, breakpoint)
  },
  /**
   * The planets of the universe, linked by gateways. Each one has its own size (`radius`, and `detail` of its
   * ground mesh), look, enemies and music; the first key is where a new game starts. `background` is also the fog
   * color (the fog range depends on the camera view). `gateways`: the passages standing on the planet, each `angle`
   * radians from the spawn point (the north pole), turned `heading` radians around it, and the planet it leads to;
   * `minLevel`: the character level it opens at (sealed before). `enemies`: how many of each kind roam the planet.
   * `merchants`: the wandering merchants of the planet (see `merchants`).
   * `arena`: where the final boss waits (see `arena`). `loreStone`: where the stele explaining the game stands
   * (see `loreStone`), or null. `chords`: pad chords of the ambient music, in MIDI notes,
   * looped (the melody picks among their tones).
   */
  worlds: {
    home: {
      label: "la planète natale",
      radius: 20,
      detail: 24,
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
      enemies: {}, // a peaceful home: the monsters live on the other planets
      merchants: ["weapons", "provisions"] as const,
      gateways: [
        { kind: "portal", angle: 0.55, heading: 0, destination: "gloom", minLevel: 1 },
        { kind: "titan", angle: 0.6, heading: -1.25, destination: "giant", minLevel: 5 },
      ],
      arena: null,
      loreStone: { angle: 0.34, heading: 0.62 },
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
      radius: 20,
      detail: 24,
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
      enemies: { orc: 3, goblin: 5, warg: 2, warlord: 1, troll: 1, golem: 1 },
      merchants: [] as const,
      gateways: [{ kind: "rift", angle: 0.3, heading: 0, destination: "home", minLevel: 1 }],
      arena: null,
      loreStone: null,
      chords: [
        [45, 48, 52, 57], // Am
        [46, 50, 53, 58], // B♭
        [38, 50, 53, 57], // Dm
        [40, 47, 52, 56], // E: the major third that never resolves
      ],
    },
    /** A giant planet, three times the size of the others: every monster roams it, and the final boss waits in its arena. */
    giant: {
      label: "Valdrak, la planète-titan",
      radius: 60,
      detail: 48,
      background: 0x120f1f,
      ground: [0x8a7a4a, 0x6f7a52] as const, // dry gold grass and olive moss
      trees: { style: "round", count: 420, trunkColor: 0x7a5a3c, colors: [0xc98a3c, 0xa8613a, 0x8f9a4a, 0xd9b45a] },
      rocks: { count: 260, colors: [0x8a8494, 0x9c8a7a, 0x6f6878] },
      glowcaps: { count: 90, color: 0xffb86a }, // ember-like mushrooms
      lighting: {
        skyColor: 0xc8b8e8,
        groundColor: 0x5a3c2a,
        hemisphereIntensity: 1.3,
        sunColor: 0xffc88a, // warm, late-afternoon sun
        sunIntensity: 2.2,
      },
      starColor: 0xffe0a8,
      gems: 45,
      enemies: { wolf: 8, warg: 4, goblin: 8, orc: 6, warlord: 3, troll: 2, golem: 3, warchief: 1 },
      merchants: [] as const,
      gateways: [{ kind: "rift", angle: 0.25, heading: 0, destination: "home", minLevel: 1 }],
      arena: { angle: 1.4, heading: Math.PI },
      loreStone: null,
      chords: [
        [41, 48, 53, 57], // F5 with its third: wide and heroic
        [43, 50, 55, 58], // Gm
        [39, 46, 51, 55], // E♭
        [36, 48, 52, 55], // C: the call to battle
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
    /** The same stone arch, gilded with ember runes and a blood-red vortex: the way to Valdrak. */
    titan: {
      enterRadius: 1.2,
      clearance: 0.22,
      width: 2.9,
      height: 3.3,
      pillarRadius: 0.55,
      stoneColor: 0x8a7f74,
      mossColor: 0xb0843c,
      runeColor: 0xffa63d,
      edgeColor: 0xb3202a,
      coreColor: 0xffd27a,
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
  /**
   * Shared by every planet; size, colors and props are set per world (`worlds`). Clearances in radians are meant
   * for a planet of `radius`: on a bigger one they shrink to keep the same width on the ground.
   */
  planet: {
    radius: 20,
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
   * Character progression: slaying enemies earns experience (`enemies.*.xp`); going from level n to n + 1 takes
   * round(`xpBase` × n^`xpGrowth`) of it. Every level reached grants `pointsPerLevel` characteristic points, spent
   * freely in the four characteristics (earth, agility, luck, intelligence). Worn outfit items add their own
   * points (`items.*.stats`) and health (`items.*.health`). Each point of a characteristic makes the weapons it
   * powers (their element, `items.*.stat`) hit `damagePerPoint` harder, and the spells for `spellStat` (fireball
   * damage, healing).
   */
  progression: {
    maxLevel: 50,
    pointsPerLevel: 5,
    xpBase: 10,
    xpGrowth: 1.5,
    damagePerPoint: 0.02, // +2 % per point: +10 % for a whole level's points
    spellStat: "intelligence",
    /** Each point of luck makes every resource drop (`enemies.*.drops`) this much likelier: +1 % of its chance. */
    dropChancePerLuck: 0.01,
  },
  /**
   * Magic: the mana pool fills up over time (`regen` per second) and with every enemy slain (`enemies.*.mana`);
   * casting the spell in the spell slot spends its `cost`.
   */
  mana: {
    max: 100,
    regen: 3,
  },
  /**
   * Spells, cast with a right click or `controls.cast`; key order is the order `controls.switchSpell` cycles through,
   * the first one fills the spell slot of a new game. `cost`: mana spent. `cooldown`: seconds before the next cast.
   * `castDuration`: seconds of the casting gesture; the spell goes off at `release` of it.
   */
  spells: {
    /** Fireball: flies straight ahead and bursts on the first enemy or obstacle, burning everything around. */
    fireball: {
      cost: 20,
      cooldown: 0.7,
      castDuration: 0.45,
      release: 0.4,
      speed: 15, // world units per second, along the surface
      range: 22, // bursts by itself beyond this distance
      height: 1.2, // above the ground
      hitRadius: 0.4, // half-width of its path that touches an enemy
      blastRadius: 2.3,
      damage: 4, // to every enemy caught in the burst: a wolf at once, an orc in three
      shake: 0.35,
      maxFireballs: 4, // in the air at once; the oldest one is reused beyond
      coreColor: 0xfff1b8,
      flameColor: 0xff7a2a,
      emberColors: [0xffe27a, 0xffb347, 0xff6b2a, 0xd83a1a],
    },
    /** Healing: a warm glow restores health at once. Not cast at full health. */
    heal: {
      cost: 30,
      cooldown: 1.5,
      castDuration: 0.6,
      release: 0.45,
      amount: 35,
      glowColors: [0x9dffb0, 0xd6ffe0, 0x7ee081, 0xfff1b8],
    },
  },
  /**
   * Enemies, all driven by the same AI: wander → (player close) → chase → (in range) → windup → attack → recover.
   * The windup is the player's cue: stepping away before the attack dodges it. Every kind keeps its chase speed
   * below the player's maxSpeed, so running away always works. `loot`: [min, max] of each currency or resource
   * always dropped when slain (every kind drops monster orbs). `drops`: chance that each resource (see `resources`)
   * drops too, one at most, raised by the player's luck (`progression.dropChancePerLuck`). `mana`: mana the player gets back on the killing blow.
   * `xp`: experience the player earns by slaying it (see `progression`).
   * `callChance`: chance that an enemy stopping while roaming calls out (a wolf howls...).
   * `hurtDuration`: stagger after a hit, which interrupts any attack; 0 for the unstoppable kinds, which keep
   * attacking through the blows (the player has to dodge).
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
      loot: { wolfPelt: [1, 2], orbs: [1, 1] },
      drops: { wolfFang: 0.3 },
      mana: 8,
      xp: 4, // experience earned by slaying it
      callChance: 0.12, // howls
      scale: 1,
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
      loot: { gems: [3, 5], orbs: [1, 2] },
      drops: { orcHair: 0.4, orcTusk: 0.12 },
      mana: 12,
      xp: 12, // experience earned by slaying it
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
      loot: { gems: [1, 2], orbs: [1, 1] },
      drops: { goblinEar: 0.65, goblinHorn: 0.35 },
      mana: 6,
      xp: 5, // experience earned by slaying it
      callChance: 0.25, // giggles
      scale: 0.72,
      skinColor: 0x9bbf52,
      clothColor: 0x7a4f3a,
      metalColor: 0xb7a89a, // rusty blade
      tuskColor: 0xf0e6cf,
      eyeColor: 0xffe14a,
      weaponColor: 0x4a3326,
    },
    /** Giant black wolf of Morgrath: faster than any greenskin, leaps from afar and bites hard. */
    warg: {
      spawnClearance: 0.8,
      colliderRadius: 0.55,
      wanderSpeed: 1.5,
      wanderTurnRate: 0.9,
      chaseSpeed: 6.3, // nearly as fast as the player
      turnSpeed: 5.5,
      acceleration: 7,
      aggroRadius: 8,
      loseRadius: 13,
      attackRange: 2.3, // crouches farther away than a wolf...
      windupDuration: 0.4,
      lungeSpeed: 11, // ...and leaps farther
      lungeDuration: 0.24,
      hitRange: 1.4,
      damage: 22,
      attackCooldown: 1,
      calmDuration: 4,
      health: 7,
      hurtDuration: 0.25,
      knockbackSpeed: 5,
      knockbackDamping: 8,
      flashDuration: 0.09,
      dyingDuration: 1,
      respawnDelay: 18,
      loot: { gems: [2, 3], orbs: [2, 3] },
      drops: { wargMane: 0.4, wargEye: 0.12 },
      mana: 12,
      xp: 14, // experience earned by slaying it
      callChance: 0.15, // howls
      scale: 1.45,
      furColor: 0x3a3440,
      bellyColor: 0x6a6070,
      noseColor: 0x140f10,
      eyeColor: 0xff3a2a,
    },
    /** Orc chieftain in a horned helmet with a great axe: tougher than an orc, and it barely flinches. */
    warlord: {
      spawnClearance: 0.9,
      colliderRadius: 0.65,
      wanderSpeed: 1,
      wanderTurnRate: 0.6,
      chaseSpeed: 4.8,
      turnSpeed: 4,
      acceleration: 5,
      aggroRadius: 8,
      loseRadius: 13,
      attackRange: 2.4,
      windupDuration: 0.6,
      lungeSpeed: 6,
      lungeDuration: 0.28,
      hitRange: 2.3,
      damage: 30,
      attackCooldown: 1.2,
      calmDuration: 4,
      health: 16, // four full combos
      hurtDuration: 0.12,
      knockbackSpeed: 2,
      knockbackDamping: 10,
      flashDuration: 0.09,
      dyingDuration: 1.3,
      respawnDelay: 35,
      loot: { gems: [5, 8], orbs: [3, 4] },
      drops: { tornBanner: 0.35, warlordSigil: 0.06 },
      mana: 20,
      xp: 35, // experience earned by slaying it
      callChance: 0.25, // war chant
      scale: 1.5,
      skinColor: 0x55703a,
      clothColor: 0x8a2a2a, // blood-red war cloth
      metalColor: 0x7a808c,
      tuskColor: 0xf0e6cf,
      eyeColor: 0xff2a1a,
      weaponColor: 0x4a3326,
    },
    /** Huge cave troll swinging an uprooted tree: very slow, very tough, devastating blows after a long windup. */
    troll: {
      spawnClearance: 0.9,
      colliderRadius: 0.85,
      wanderSpeed: 0.8,
      wanderTurnRate: 0.5,
      chaseSpeed: 3.8,
      turnSpeed: 2.8,
      acceleration: 3,
      aggroRadius: 7.5,
      loseRadius: 12,
      attackRange: 2.9,
      windupDuration: 0.85, // the tree goes up slowly: plenty of time to step away
      lungeSpeed: 4,
      lungeDuration: 0.3,
      hitRange: 2.8,
      damage: 35,
      attackCooldown: 1.6,
      calmDuration: 4,
      health: 20,
      hurtDuration: 0.15,
      knockbackSpeed: 1.2,
      knockbackDamping: 10,
      flashDuration: 0.09,
      dyingDuration: 1.5,
      respawnDelay: 45,
      loot: { gems: [4, 7], orbs: [3, 5] },
      drops: { trollMoss: 0.3, trollHeart: 0.05 },
      mana: 25,
      xp: 40, // experience earned by slaying it
      callChance: 0.2, // grumbles
      scale: 1.9,
      skinColor: 0x7d8f96, // grey-blue, mossy hide
      clothColor: 0x5a4a36,
      metalColor: 0x8d8a84, // stones stuck in the trunk
      tuskColor: 0xe8dcc0,
      eyeColor: 0xffb02a,
      weaponColor: 0x5c4330,
    },
    /**
     * Stone golem held together by glowing runes: the slowest and toughest of all, never staggered by a blow
     * (it keeps winding up through the hits), and its two-fisted slam reaches far.
     */
    golem: {
      spawnClearance: 1,
      colliderRadius: 0.9,
      wanderSpeed: 0.6,
      wanderTurnRate: 0.4,
      chaseSpeed: 3.2,
      turnSpeed: 2.2,
      acceleration: 2.5,
      aggroRadius: 7,
      loseRadius: 11,
      attackRange: 2.6,
      windupDuration: 1, // both fists raised high
      lungeSpeed: 3,
      lungeDuration: 0.3,
      hitRange: 3, // the slam shakes the ground around it
      damage: 40,
      attackCooldown: 1.8,
      calmDuration: 4,
      health: 24,
      hurtDuration: 0, // unstoppable
      knockbackSpeed: 0,
      knockbackDamping: 10,
      flashDuration: 0.09,
      dyingDuration: 1.6,
      respawnDelay: 60,
      loot: { gems: [6, 9], orbs: [4, 6] },
      drops: { runeShard: 0.5, golemHeart: 0.05 },
      mana: 30,
      xp: 50, // experience earned by slaying it
      callChance: 0.15, // rumbles
      scale: 1.6,
      stoneColor: 0x8a8494,
      darkStoneColor: 0x5f5a68,
      mossColor: 0x6f8f4a,
      runeColor: 0x6ff3ff, // eyes, core and runes
    },
    /**
     * Gorrak, the final boss: a giant orc warchief in the arena of Valdrak. Unstoppable, it hits very hard after a
     * short windup; see `boss` for its slam, its rage and its reinforcements. Tuned to be beaten around level 20:
     * barely, with an average outfit and a sword; still with some effort with the best gear (see `boss`).
     */
    warchief: {
      spawnClearance: 0, // it waits in its arena (see `arena`), wherever the player stands
      colliderRadius: 1.3,
      wanderSpeed: 1.2,
      wanderTurnRate: 0.5,
      chaseSpeed: 5.4, // below the player's 7: running away always works
      turnSpeed: 3.2,
      acceleration: 4,
      aggroRadius: 10,
      loseRadius: 26, // it only gives up when the player leaves the arena (`boss.leash`)
      attackRange: 3.4,
      windupDuration: 0.75, // the axe raised: the cue to step back
      lungeSpeed: 7,
      lungeDuration: 0.3,
      hitRange: 3.3,
      damage: 45, // three blows take a 130-health character down, five a 205-health one
      attackCooldown: 1.1,
      calmDuration: 4,
      health: 420, // see `boss` for the fight it makes
      hurtDuration: 0, // unstoppable
      knockbackSpeed: 0,
      knockbackDamping: 10,
      flashDuration: 0.09,
      dyingDuration: 2.4,
      respawnDelay: 240, // back in its arena four minutes later
      loot: {
        gems: [30, 40],
        orbs: [25, 35],
        warlordSigil: [1, 1],
        trollHeart: [1, 1],
        golemHeart: [1, 1],
        runeShard: [3, 5],
        tornBanner: [2, 3],
      },
      drops: { warlordSigil: 0.5, golemHeart: 0.5 },
      mana: 60,
      xp: 500,
      callChance: 0.3, // war cry
      scale: 2.7,
      skinColor: 0x3d4a2a,
      clothColor: 0x3a1640, // royal purple war cloth
      metalColor: 0xc9a046, // gilded helmet, pauldrons and axe
      tuskColor: 0xf6efe4,
      eyeColor: 0xd96bff,
      weaponColor: 0x2a1c14,
    },
  },
  /**
   * The arena of the final boss, on the planets that have one (`worlds.*.arena`): a sand floor ringed by stone
   * pillars with four gaps to come in, braziers, and a column of light standing over it, seen from afar.
   * `radius`: of the floor, in world units; `beam`: height of the column of light.
   */
  /**
   * The Stele of the Ancients, on the home planet (`worlds.*.loreStone`): a huge carved rock that explains how the
   * game works. Within `readRadius` of its foot, `controls.trade` opens what it says. Sizes in world units.
   */
  loreStone: {
    width: 2.4, // half-width of the rock
    height: 6.2,
    depth: 1.5, // half-depth
    colliderRadius: 2.3,
    readRadius: 4.6, // from the stone's center
    clearance: 4.5, // kept free of trees and rocks around it
    stoneColor: 0xa49cb2,
    tabletColor: 0xd9d1c4,
    mossColor: 0x7fb069,
    runeColor: 0x7ff3ff,
    crystalColor: 0x9fd8ff,
  },
  arena: {
    radius: 12,
    pillars: 20, // around the floor, four of them left out for the gaps
    pillarRadius: 0.7,
    pillarHeight: 3.2,
    sandColor: 0xc9a46a,
    stoneColor: 0x8a7f74,
    flameColor: 0xff8a3d,
    beamColor: 0xffb05a,
    beam: 70,
  },
  /**
   * What makes the final boss (`enemies.warchief`) more than a big enemy. It never leaves its arena: past
   * `leash` world units from its center it lets the player go, walks back and heals `regen` of its health per
   * second until the player comes back. Every `slam.every`-th attack is a slam: a long windup (`slam.windup`)
   * while a red circle spreads on the ground, then a shockwave hitting everyone within `slam.radius`, whatever
   * its facing: running out of the circle dodges it. Below `enrage.threshold` of its health it rages: it moves
   * `enrage.speed` times faster and winds up in `enrage.windup` of the time. Each time its health drops under one of
   * `summons.at`, it calls reinforcements around it (`summons.kinds`). A stun lasts `stunFactor` of its duration.
   * Balance at level 20, the fight lasting about two minutes with a sword and an average outfit (around 130 health,
   * 100 points in earth): three blows or two blows and a slam knock the player out, so every windup has to be
   * dodged. With the best gear (an epic outfit, around 205 health, and a heavy weapon) it lasts about one minute
   * and takes five blows: still a fight.
   */
  boss: {
    kind: "warchief",
    name: "Gorrak le Titan",
    leash: 15,
    regen: 0.08,
    stunFactor: 0.3,
    slam: { every: 3, windup: 1.2, radius: 4.6, damage: 40 },
    enrage: { threshold: 0.4, speed: 1.25, windup: 0.7 },
    summons: { at: [0.7, 0.35], kinds: { goblin: 2, orc: 1 } },
    telegraphColor: 0xff3a2a,
    shockwaveColor: 0xffb05a,
  },
  /** Loot popped out of slain enemies: it arcs through the air, lands, then slides toward the player once close. */
  loot: {
    altitude: { gems: 0.45, orbs: 0.55 }, // resting height above the ground (resources: set by their shape)
    popSpeed: 4.5, // initial upward speed when dropped
    scatterSpeed: 1.6, // initial sideways speed when dropped
    gravity: 14,
    magnetRadius: 2.2, // loot slides toward the player inside this distance
    magnetSpeed: 9,
    pickupDistance: 0.55,
    gemScale: 0.6, // dropped gems are smaller than the floating ones
    peltBellyColor: 0xd9d4e0,
    orbColor: 0xb46bff, // monster orbs: a glowing violet pearl wrapped in a swirl
    orbGlowColor: 0x7a2dff,
    orbSwirlColor: 0xf0d8ff,
    beamPulse: 3, // pulses per second of the rarity beams
  },
  /**
   * Rarity of the items and resources, colored like the usual loot code: grey, green, blue, violet, orange.
   * `beam`: height of the column of light standing over a drop of that rarity once it lies on the ground (0: none).
   * An outfit item of a rarity needs at least one resource of that rarity. Legendary items are weapons only: no
   * resource is legendary yet.
   * A weapon of a rarity hits `weaponPower` times harder, and its element's effect (`elements`) has `effect` times its
   * strength (0: none). A legendary weapon also has an effect of its own (`items.*.melee`, `volley`, `recall`, `bounces`).
   */
  rarities: {
    common: { color: 0xb4b4b4, beam: 0, weaponPower: 1, effect: 0 },
    uncommon: { color: 0x5bbf3c, beam: 1.3, weaponPower: 1.05, effect: 0.5 },
    rare: { color: 0x3c9cf0, beam: 2.2, weaponPower: 1.1, effect: 1 },
    epic: { color: 0xb44ff0, beam: 3.4, weaponPower: 1.2, effect: 1.5 },
    legendary: { color: 0xff8c1a, beam: 4.6, weaponPower: 1.5, effect: 2 },
  },
  /**
   * What a weapon's element does to the enemies it hits, at strength 1 (a rare weapon; see `rarities.*.effect`).
   * Earth: a chance (`chance` × strength) to daze the enemy for `duration` seconds. Agility: the wound bleeds, dealing
   * `share` × strength of the hit's damage again over `duration` seconds. Luck: a chance (`chance` × strength) of a
   * critical hit, `multiplier` times the damage. Intelligence: `mana` × strength of mana regained per enemy hit.
   */
  elements: {
    earth: { chance: 0.12, duration: 0.9 },
    agility: { share: 0.3, duration: 3 },
    luck: { chance: 0.12, multiplier: 2 },
    intelligence: { mana: 1.5 },
  },
  /**
   * Resources dropped by slain enemies (`enemies.*.loot` and `enemies.*.drops`), spent at the weapon merchant
   * to get outfit items (`items.*.recipe`). `shape`: the model and icon of the drop; `color`: its main color.
   */
  resources: {
    wolfPelt: { rarity: "common", shape: "pelt", color: 0x8e8fa3 }, // matches the wolves' fur
    goblinEar: { rarity: "common", shape: "ear", color: 0x9bbf52 },
    wolfFang: { rarity: "uncommon", shape: "fang", color: 0xf4eedf },
    goblinHorn: { rarity: "uncommon", shape: "horn", color: 0xd9c49a },
    orcHair: { rarity: "uncommon", shape: "tuft", color: 0x4a3a2c },
    wargMane: { rarity: "uncommon", shape: "tuft", color: 0x3a3440 },
    orcTusk: { rarity: "rare", shape: "tusk", color: 0xf0e6cf },
    wargEye: { rarity: "rare", shape: "eye", color: 0xffb02e },
    tornBanner: { rarity: "rare", shape: "banner", color: 0x8a2a2a },
    trollMoss: { rarity: "rare", shape: "moss", color: 0x7fb069 },
    runeShard: { rarity: "rare", shape: "shard", color: 0x6ff3ff },
    warlordSigil: { rarity: "epic", shape: "sigil", color: 0xffc145 },
    trollHeart: { rarity: "epic", shape: "heart", color: 0xd94f6a },
    golemHeart: { rarity: "epic", shape: "core", color: 0x6ff3ff },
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
    damage: [1.2, 4] as const,
    hitRadius: 0.35, // half-width of the arrow's path that hits enemies
    pierces: 1, // stops in the first enemy hit
    shakePerHit: 0.15,
    turnSmoothing: 18, // how fast the arrow's axis follows its velocity
    stuckDuration: 2.5, // seconds a planted arrow stays before fading out
    fadeDuration: 0.4,
    maxArrows: 8, // arrows in the air or planted at once; the oldest one is reused beyond
  },
  /**
   * Crossbow: handled like the bow (same fields, see `bow`), but cranked faster and shooting heavy bolts that go
   * through up to `pierces` enemies before stopping.
   */
  crossbow: {
    limbColor: 0x5a5f6b, // steel prod
    gripColor: 0x6b4226, // wooden stock
    tipColor: 0xc8d2df,
    stringColor: 0xf3ead8,
    arrowShaftColor: 0x6b4226,
    arrowHeadColor: 0xc8d2df,
    fletchingColor: 0x3d3a4f,
    shootDuration: 0.5,
    chargeDuration: 0.55,
    releaseHeight: 1.35,
    speed: [22, 30] as const,
    lift: [0.5, 0.7] as const,
    gravity: 2.5,
    damage: [2, 3] as const,
    hitRadius: 0.3,
    pierces: 3,
    shakePerHit: 0.2,
    turnSmoothing: 20,
    stuckDuration: 2.5,
    fadeDuration: 0.4,
    maxArrows: 8,
  },
  /**
   * Melee weapons (`attack: "swing"`), all played with the sword's moves (`sword.moves`). `combo`: the moves of
   * each step of the combo (one picked at random when there are several). `damage` and `reach` scale and extend
   * every move, `speed` makes it faster (above 1) or slower; `trail` tints the blade trail (null: the move's color).
   * Optional perks: `slam` (the overhead move sends a shockwave hurting and stunning every enemy within `radius`),
   * `chill` (every hit slows the enemy down to `slow` of its speed for `duration` seconds),
   * `focus` (while in hand, spells cost `cost` of their mana and hit `power` times harder),
   * `offhand` (a second blade in the left hand).
   */
  melee: {
    sword: { combo: [["slash"], ["backslash"], ["overhead", "spin"]], damage: 1, reach: 0, speed: 1, trail: null },
    /** Heavy, slow, wide swings: every blow sweeps all around. */
    battleAxe: { combo: [["spin"], ["spin"], ["overhead"]], damage: 1.25, reach: 0.3, speed: 0.75, trail: 0xff8a5c },
    /** Its overhead blow shakes the ground: the runes burst out in a stunning shockwave. */
    runeHammer: {
      combo: [["slash"], ["overhead"]],
      damage: 1.3,
      reach: 0.1,
      speed: 0.8,
      trail: 0x6ff3ff,
      slam: { radius: 3.2, damage: 2, stun: 1.6, color: 0x6ff3ff },
    },
    /** A sword of ice: chills what it cuts. */
    frostBlade: {
      combo: [["slash"], ["backslash"], ["overhead", "spin"]],
      damage: 1,
      reach: 0.1,
      speed: 1,
      trail: 0x9fe8ff,
      chill: { duration: 2.5, slow: 0.45 },
    },
    /** One in each hand: a flurry of quick, light cuts. */
    twinDaggers: {
      combo: [["slash"], ["backslash"], ["slash"], ["backslash"], ["spin"]],
      damage: 0.7,
      reach: -0.35,
      speed: 1.7,
      trail: 0xc7a6ff,
      offhand: true,
    },
    /** A weak stick in melee, but it channels the magic. */
    mageStaff: {
      combo: [["slash"], ["backslash"]],
      damage: 0.7,
      reach: 0.3,
      speed: 0.9,
      trail: 0xb48cff,
      focus: { cost: 0.6, power: 1.5 },
    },
  },
  /**
   * Chakram (`attack: "return"`): a tap of the attack input flings it; it flies straight out, slicing through every
   * enemy on its way, turns back at `range` (or on an obstacle), slices through them again on its way back and
   * returns to the hand by itself.
   */
  chakram: {
    bladeColor: 0xdfe7f2,
    gripColor: 0x6b4226,
    gemColor: 0xb46bff,
    throwDuration: 0.32,
    height: 1.15, // above the ground
    outSpeed: 17,
    backSpeed: 19,
    range: 12,
    damage: 2,
    hitRadius: 0.5,
    spin: 22, // radians per second
    catchDistance: 0.8,
    shakePerHit: 0.15,
  },
  /** Clay colors of the melee weapons bought with orbs (the chakram's and the crossbow's are in their own sections). */
  weaponLooks: {
    battleAxe: { bladeColor: 0xc8d2df, haftColor: 0x5c3a24, wrapColor: 0xc8323c },
    runeHammer: { headColor: 0x7a808c, haftColor: 0x4a3326, runeColor: 0x6ff3ff },
    frostBlade: { bladeColor: 0xbfefff, guardColor: 0x8fd8ff, gripColor: 0x3d5a80 },
    twinDaggers: { bladeColor: 0xdfe7f2, guardColor: 0x7d5ba6, gripColor: 0x2a2320 },
    mageStaff: { woodColor: 0x6b4a32, clawColor: 0xffc145, orbColor: 0xb48cff },
  },
  /** Status effects of the weapons on the enemies: chilled (frost blade) or stunned (rune hammer). */
  status: {
    frostColor: 0xbfefff,
    dazeColor: 0xffe27a,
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
    wolfHood: { color: 0x8e8fa3, furColor: 0xd9d4e0, eyeColor: 0xffc145 },
    goblinHornHelm: { color: 0x6b4a32, hornColor: 0xd9c49a, earColor: 0x9bbf52 },
    tuskHelm: { color: 0x6f7682, tuskColor: 0xf0e6cf, hairColor: 0x4a3a2c },
    runeCrown: { color: 0x8a8494, runeColor: 0x6ff3ff, gemColor: 0x6ff3ff },
    furVest: { color: 0x8e8fa3, furColor: 0xd9d4e0, strapColor: 0x6b4226 },
    orcBrigandine: { color: 0x5a4636, studColor: 0xa9b3c1, hairColor: 0x4a3a2c, fangColor: 0xf4eedf },
    mossCuirass: { color: 0x7d8f96, mossColor: 0x7fb069, strapColor: 0x3a3440 },
    warlordArmor: { color: 0x3d3437, trimColor: 0x8a2a2a, tuskColor: 0xf0e6cf, sigilColor: 0xffc145 },
    wargCape: { color: 0x3a3440, furColor: 0x5a4a52, claspColor: 0xa9b3c1 },
    warBanner: { poleColor: 0x5c3a24, clothColor: 0x8a2a2a, emblemColor: 0xffc145, hornColor: 0xd9c49a },
    wargEyeCape: { color: 0x2b2a3a, trimColor: 0xffb02e, eyeColor: 0xffb02e },
    runeWings: { color: 0x8a8494, runeColor: 0x6ff3ff, coreColor: 0xd94f6a },
    leatherSandals: { color: 0x8a5a3a, strapColor: 0x5c3a24 },
    rangerBoots: { color: 0x5f7a3a, cuffColor: 0x6b4226, fangColor: 0xf4eedf },
    goblinSlippers: { color: 0x9bbf52, tipColor: 0xd9c49a },
    wargBoots: { color: 0x3a3440, furColor: 0x5a4a52, eyeColor: 0xffb02e },
    mossBoots: { color: 0x7d8f96, mossColor: 0x7fb069 },
    warlordGreaves: { color: 0x3d3437, trimColor: 0x8a2a2a, sigilColor: 0xffc145 },
    runeBoots: { color: 0x8a8494, runeColor: 0x6ff3ff },
  },
  /**
   * How every wandering merchant moves: it strolls around, stops when the player comes close, and at trade range
   * its stall opens. The looks of each merchant are in `merchants`.
   */
  merchant: {
    colliderRadius: 0.4,
    wanderSpeed: 1.1,
    wanderTurnRate: 0.7, // max radians per second while roaming
    turnSpeed: 4,
    acceleration: 5,
    greetRadius: 4.5, // stops walking and turns toward the player inside this distance
    tradeRadius: 2.6, // the stall can be opened inside this distance
  },
  /**
   * The wandering merchants, each with its own stall (see `items`): the weapon merchant (weapons and outfits) and
   * the provisions merchant (objects to set down and consumables). `spawnAngle`: radians from the player's spawn
   * point, close enough to be found early; `spawnHeading`: radians turned around it, so they do not meet at once.
   * `pack`: what sticks out of the backpack (spare spears or potion bottles); `wields`: the item in hand.
   * `voice`: pitch of its gibberish, 1 for the weapon merchant's.
   */
  merchants: {
    weapons: {
      label: "Marchand d'armes",
      spawnAngle: 0.45,
      spawnHeading: 0.9,
      skinColor: 0xe8b493,
      shirtColor: 0x7d5ba6,
      pantsColor: 0x3d3a4f,
      shoeColor: 0x4a3326,
      eyeColor: 0x2a2320,
      hatColor: 0x8a5a3b,
      hatBandColor: 0xffc145,
      packColor: 0xb07a4f,
      pack: "spears",
      wields: "spear",
      signColor: 0xffc145, // spinning coin above the head, visible from afar
      voice: 1,
    },
    provisions: {
      label: "Marchande de provisions",
      spawnAngle: 0.4,
      spawnHeading: -2.2,
      skinColor: 0xc98e62,
      shirtColor: 0x4f9a6a,
      pantsColor: 0x6a4a3a,
      shoeColor: 0x4a3326,
      eyeColor: 0x2a2320,
      hatColor: 0xe6c77a, // straw hat
      hatBandColor: 0xd94f6a,
      packColor: 0x9a6a44,
      pack: "bottles",
      wields: "healthPotion",
      signColor: 0x7ee081,
      voice: 1.3,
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
  /**
   * What a new character can choose at creation (see `game/character/appearance.ts`): body, skin tone, hair
   * (style and color), facial hair, eye color, and the base clothes (cut, top and bottom colors). Each color
   * list starts with the default; the shoes keep `character.shoeColor`.
   */
  appearance: {
    skinTones: [0xffd9bd, 0xffe7d4, 0xeab48c, 0xc98e62, 0x9a6440, 0x6b4428],
    hairColors: [0x5a3a22, 0x2a1d16, 0xa8552a, 0xe6c77a, 0xd9d4cc, 0x7a5ad8],
    eyeColors: [0x2a2320, 0x3b6ea8, 0x3f8a4a, 0x8a5a2a],
    topColors: [0xf47c4a, 0x4a9ef4, 0x6cc46a, 0xe8c85a, 0xb46ad8, 0xe8e4dc, 0x3a3a48],
    bottomColors: [0x5878b0, 0x6a4a3a, 0x3a3a48, 0x6f7a52, 0xa8443a, 0xe8e4dc],
    blushColor: 0xff9a8a,
    beltColor: 0x5a3a26,
    nameLength: 16,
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
    inventory: "i",
    place: "e",
    stow: "r",
    sleep: "f",
    trade: "t", // opens the stall of the merchant standing next to the player
    character: "p", // characteristics panel: level, experience, points to spend
    attack: "Space", // physical code, like the digits; a left click attacks (or throws) too; held down, charges a throw
    switchWeapon: "q", // swaps the primary and secondary weapons, like the mouse wheel
    anchor: "x", // held down, the character stays where it stands and only turns toward the cursor (aiming)
    cast: "c", // casts the spell in the spell slot, like a right click
    switchSpell: "g", // puts the next spell in the spell slot
    view: "v", // switches between the camera views
    sound: "m", // mutes or unmutes every sound of the game (music and sound effects)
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
      // Wargs, warlords and trolls speak like wolves and orcs, deeper (see VOICES in SoundDirector); golems grind and rumble.
      rumble: { volume: 0.7, chance: 0.8, cooldown: 2.5, fatigue: 0.5, spread: 0.05, reach: 14 }, // a golem spots the player
      grind: { volume: 0.6, chance: 0.8, cooldown: 1.5, fatigue: 0.4, spread: 0.06 }, // raising its fists
      quake: { volume: 0.85, spread: 0.06, reach: 16 }, // its slam shakes the ground
      crack: { volume: 0.6, chance: 0.85, cooldown: 0.15, fatigue: 0.3, spread: 0.1 }, // struck stone
      crumble: { volume: 0.75, spread: 0.06, reach: 14 }, // a golem falls apart
      // Magic.
      fireballCast: { volume: 0.6, spread: 0.06 },
      fireballBlast: { volume: 0.85, spread: 0.08, reach: 14 },
      healCast: { volume: 0.55, spread: 0.03 },
      fizzle: { volume: 0.45, spread: 0.05, cooldown: 0.25 }, // not enough mana, or nothing to heal
      spellSwitch: { volume: 0.35, spread: 0.03, cooldown: 0.08 },
      warp: { volume: 0.8 }, // pulled into a gateway
      arrive: { volume: 0.7 }, // thrown out of the gateway on the other side
      greet: { volume: 0.55, spread: 0.05, cooldown: 25 }, // the merchant, when the player comes to trade
      talk: { volume: 0.5, spread: 0.05, cooldown: 0.6 }, // opening the merchant's stall
      potion: { volume: 0.55, spread: 0.08 }, // a consumable drunk
      thanks: { volume: 0.55, spread: 0.05 },
      coins: { volume: 0.5, spread: 0.05 },
      gem: { volume: 0.35 },
      pelt: { volume: 0.4, spread: 0.1, cooldown: 0.05 },
      chakramThrow: { volume: 0.55, spread: 0.06 },
      chakramCatch: { volume: 0.45, spread: 0.05 },
      runeBurst: { volume: 0.8, spread: 0.06, reach: 14 }, // the rune hammer's shockwave
      frost: { volume: 0.45, spread: 0.1, cooldown: 0.05 }, // an enemy chilled by the frost blade
      orb: { volume: 0.4, spread: 0.04, cooldown: 0.04 },
    },
  },
  /**
   * Weapon types: the model, the moves and the way of fighting every weapon of that type shares (the melee
   * weapons are tuned in `melee`, the shooters in `bow` and `crossbow`). `attack` picks the system that handles
   * them: "swing" (SwordCombat), "throw" (SpearThrow), "shoot" (BowShot) or "return" (ChakramThrow).
   */
  weaponTypes: {
    sword: { attack: "swing" },
    spear: { attack: "throw" },
    bow: { attack: "shoot" },
    battleAxe: { attack: "swing" },
    runeHammer: { attack: "swing" },
    frostBlade: { attack: "swing" },
    twinDaggers: { attack: "swing" },
    mageStaff: { attack: "swing" },
    crossbow: { attack: "shoot" },
    chakram: { attack: "return" },
  },
  /**
   * Indirect bonuses of some outfit items (`items.*.perks`, the boots'): each one a fraction added to a
   * multiplier of the character. `moveSpeed`: running speed; `attackSpeed`: how fast every weapon swings, draws
   * and throws; `manaRegen`: mana regained over time; `pickup`: the reach of the loot's magnet.
   */
  perks: {
    /** Caps on the sum worn, so stacking stays sane. */
    max: { moveSpeed: 0.4, attackSpeed: 0.4, manaRegen: 1, pickup: 1.5 },
  },
  /**
   * Buyable items; key order is the display order at the merchants' stalls. Every item has a `rarity` (see
   * `rarities`), to sort and filter the panels.
   * "placeable" items (basic necessities) are sold by the provisions merchant, carried in both arms and set down on
   * the planet; "consumable" items are sold by the provisions merchant too, piled up in the bag and used from the
   * inventory: their `effect` heals (`amount` of health), restores `amount` of mana, gives back every characteristic
   * point spent (`respec`) or lets the player change their looks (`reshape`);
   * "weapon" items are sold by the weapon merchant, wielded in the right hand and owned only once. Each one is of a
   * `type` (see `weaponTypes`: its model and moves) and has its element, the characteristic that powers it (`stat`).
   * Several weapons share a type with other elements: they are told apart by their `tint`, which recolors the
   * type's model (a legendary one also glows). Its rarity sets how hard it hits and how strong its element's effect is
   * (see `rarities`). A legendary weapon has an effect of its
   * own: `melee` overrides parts of its type's profile (see `melee`), `volley` shoots several arrows fanned out
   * `spread` radians apart, `recall` brings a thrown weapon back to the hand that many seconds after it lands,
   * `bounces` sends a chakram on from an enemy hit to the nearest other one within `bounceRange`, that many times.
   * "cosmetic" items are sold by the weapon merchant too, owned only once and worn in their `slot`: while worn,
   * each one adds `health` to the maximum health and its `stats` to the characteristics (see `progression`), and
   * the boots (`slot: "feet"`) their `perks` (see `perks`).
   * They are crafted from the resources in their `recipe`, and have a `rarity` (see `rarities`).
   * The other items cost a `price` in gems, unless a `currency` says otherwise.
   */
  items: {
    campfire: { kind: "placeable", rarity: "common", price: 3, footprint: 0.55, carryScale: 0.5 },
    tent: { kind: "placeable", rarity: "common", price: 5, footprint: 1.15, carryScale: 0.3 },
    chair: { kind: "placeable", rarity: "common", price: 1, footprint: 0.4, carryScale: 0.6 },
    healthPotion: { kind: "consumable", rarity: "common", effect: "heal", amount: 50, price: 4, color: 0xe0435a },
    manaPotion: { kind: "consumable", rarity: "common", effect: "mana", amount: 50, price: 4, color: 0x4a8cf0 },
    reshapePotion: { kind: "consumable", rarity: "rare", effect: "reshape", price: 10, color: 0xff7eb6 },
    respecPotion: { kind: "consumable", rarity: "epic", effect: "respec", price: 15, currency: "orbs", color: 0xb44ff0 },
    sword: { kind: "weapon", type: "sword", stat: "earth", rarity: "common", price: 10 },
    spear: { kind: "weapon", type: "spear", stat: "luck", rarity: "common", price: 15 },
    bow: { kind: "weapon", type: "bow", stat: "agility", rarity: "common", price: 12 },
    // Bought with monster orbs.
    battleAxe: { kind: "weapon", type: "battleAxe", stat: "earth", rarity: "uncommon", price: 12, currency: "orbs" },
    runeHammer: { kind: "weapon", type: "runeHammer", stat: "earth", rarity: "epic", price: 20, currency: "orbs" },
    frostBlade: { kind: "weapon", type: "frostBlade", stat: "luck", rarity: "rare", price: 16, currency: "orbs" },
    twinDaggers: { kind: "weapon", type: "twinDaggers", stat: "agility", rarity: "uncommon", price: 10, currency: "orbs" },
    mageStaff: { kind: "weapon", type: "mageStaff", stat: "intelligence", rarity: "epic", price: 18, currency: "orbs" },
    crossbow: { kind: "weapon", type: "crossbow", stat: "luck", rarity: "rare", price: 14, currency: "orbs" },
    chakram: { kind: "weapon", type: "chakram", stat: "agility", rarity: "rare", price: 15, currency: "orbs" },
    // The same types, with another element.
    galeSword: { kind: "weapon", type: "sword", stat: "agility", rarity: "uncommon", price: 10, currency: "orbs", tint: 0x7ee0b5 },
    quakeSpear: { kind: "weapon", type: "spear", stat: "earth", rarity: "uncommon", price: 11, currency: "orbs", tint: 0xc98a4b },
    stoneChakram: { kind: "weapon", type: "chakram", stat: "earth", rarity: "rare", price: 16, currency: "orbs", tint: 0xb07a45 },
    arcaneBow: { kind: "weapon", type: "bow", stat: "intelligence", rarity: "rare", price: 15, currency: "orbs", tint: 0x9b6bff },
    tricksterDaggers: { kind: "weapon", type: "twinDaggers", stat: "luck", rarity: "rare", price: 14, currency: "orbs", tint: 0x6fb8ff },
    stormAxe: { kind: "weapon", type: "battleAxe", stat: "agility", rarity: "epic", price: 18, currency: "orbs", tint: 0x8fd8ff },
    runeCrossbow: { kind: "weapon", type: "crossbow", stat: "intelligence", rarity: "epic", price: 18, currency: "orbs", tint: 0xff8a5c },
    // Legendary: they glow and hit harder.
    /** Its overhead blow, the last of its combo, sends a shockwave. */
    titanSword: {
      kind: "weapon",
      type: "sword",
      stat: "earth",
      rarity: "legendary",
      price: 40,
      currency: "orbs",
      tint: 0xffb347,
      melee: { slam: { radius: 3, damage: 2, stun: 1.2, color: 0xffb347 } },
    },
    /** Three arrows at once, fanned out. */
    dawnBow: { kind: "weapon", type: "bow", stat: "agility", rarity: "legendary", price: 40, currency: "orbs", tint: 0xffd166, volley: { arrows: 3, spread: 0.2 } },
    /** Comes back to the hand by itself. */
    fortuneSpear: { kind: "weapon", type: "spear", stat: "luck", rarity: "legendary", price: 40, currency: "orbs", tint: 0x5fd0ff, recall: 0.6 },
    /** Bounces from enemy to enemy before coming back. */
    astralChakram: {
      kind: "weapon",
      type: "chakram",
      stat: "intelligence",
      rarity: "legendary",
      price: 45,
      currency: "orbs",
      tint: 0xb48cff,
      bounces: 3,
      bounceRange: 8,
    },
    /** A stronger focus; every third spell leaves no cooldown behind. */
    archmageStaff: {
      kind: "weapon",
      type: "mageStaff",
      stat: "intelligence",
      rarity: "legendary",
      price: 45,
      currency: "orbs",
      tint: 0xff5fd2,
      melee: { focus: { cost: 0.5, power: 1.6, echo: 3 } },
    },
    // Outfit items: crafted from the resources dropped by enemies (`recipe`), by slot then rarity.
    beanie: { kind: "cosmetic", slot: "head", rarity: "common", recipe: { goblinEar: 3, wolfPelt: 2 }, health: 5, stats: { luck: 4 } },
    wolfHood: { kind: "cosmetic", slot: "head", rarity: "common", recipe: { wolfPelt: 6 }, health: 5, stats: { agility: 4 } },
    wizardHat: { kind: "cosmetic", slot: "head", rarity: "uncommon", recipe: { goblinHorn: 3, goblinEar: 3 }, health: 10, stats: { intelligence: 7 } },
    goblinHornHelm: { kind: "cosmetic", slot: "head", rarity: "uncommon", recipe: { goblinHorn: 4, goblinEar: 4 }, health: 10, stats: { earth: 7 } },
    warriorHelmet: { kind: "cosmetic", slot: "head", rarity: "rare", recipe: { orcTusk: 2, orcHair: 3 }, health: 20, stats: { earth: 11 } },
    tuskHelm: { kind: "cosmetic", slot: "head", rarity: "rare", recipe: { orcTusk: 3, orcHair: 5 }, health: 20, stats: { earth: 6, luck: 5 } },
    crown: { kind: "cosmetic", slot: "head", rarity: "epic", recipe: { trollHeart: 1, runeShard: 3, goblinHorn: 3 }, health: 35, stats: { luck: 8, intelligence: 8 } },
    runeCrown: { kind: "cosmetic", slot: "head", rarity: "epic", recipe: { golemHeart: 1, runeShard: 6 }, health: 35, stats: { intelligence: 10, luck: 6 } },
    furVest: { kind: "cosmetic", slot: "torso", rarity: "common", recipe: { wolfPelt: 8 }, health: 5, stats: { earth: 4 } },
    rangerTunic: { kind: "cosmetic", slot: "torso", rarity: "uncommon", recipe: { wolfFang: 4, wolfPelt: 4 }, health: 10, stats: { agility: 7 } },
    orcBrigandine: { kind: "cosmetic", slot: "torso", rarity: "uncommon", recipe: { orcHair: 6, wolfFang: 4 }, health: 10, stats: { earth: 7 } },
    mageRobe: { kind: "cosmetic", slot: "torso", rarity: "rare", recipe: { wargEye: 2, wargMane: 3 }, health: 20, stats: { intelligence: 11 } },
    warriorArmor: { kind: "cosmetic", slot: "torso", rarity: "rare", recipe: { orcTusk: 3, orcHair: 4, wolfPelt: 4 }, health: 20, stats: { earth: 11 } },
    mossCuirass: { kind: "cosmetic", slot: "torso", rarity: "rare", recipe: { trollMoss: 4, wargMane: 4 }, health: 20, stats: { earth: 6, agility: 5 } },
    warlordArmor: { kind: "cosmetic", slot: "torso", rarity: "epic", recipe: { warlordSigil: 1, tornBanner: 3, orcTusk: 3 }, health: 35, stats: { earth: 16 } },
    wolfCape: { kind: "cosmetic", slot: "back", rarity: "common", recipe: { wolfPelt: 6 }, health: 5, stats: { agility: 4 } },
    heroCape: { kind: "cosmetic", slot: "back", rarity: "uncommon", recipe: { wolfFang: 3, goblinHorn: 2, wolfPelt: 3 }, health: 10, stats: { earth: 4, agility: 3 } },
    wargCape: { kind: "cosmetic", slot: "back", rarity: "uncommon", recipe: { wargMane: 5, wolfPelt: 4 }, health: 10, stats: { agility: 7 } },
    warBanner: { kind: "cosmetic", slot: "back", rarity: "rare", recipe: { tornBanner: 3, goblinHorn: 3 }, health: 20, stats: { earth: 5, luck: 6 } },
    wargEyeCape: { kind: "cosmetic", slot: "back", rarity: "rare", recipe: { wargEye: 2, wargMane: 4 }, health: 20, stats: { luck: 11 } },
    runeWings: { kind: "cosmetic", slot: "back", rarity: "epic", recipe: { trollHeart: 1, golemHeart: 1, runeShard: 4 }, health: 35, stats: { agility: 8, intelligence: 8 } },
    // Boots: little health, a few points, and an indirect bonus (`perks`).
    leatherSandals: { kind: "cosmetic", slot: "feet", rarity: "common", recipe: { wolfPelt: 5 }, health: 3, stats: {}, perks: { moveSpeed: 0.06 } },
    rangerBoots: { kind: "cosmetic", slot: "feet", rarity: "uncommon", recipe: { wolfFang: 3, wolfPelt: 4 }, health: 5, stats: { agility: 3 }, perks: { moveSpeed: 0.12 } },
    goblinSlippers: { kind: "cosmetic", slot: "feet", rarity: "uncommon", recipe: { goblinHorn: 2, goblinEar: 5 }, health: 5, stats: { luck: 3 }, perks: { pickup: 0.6 } },
    wargBoots: { kind: "cosmetic", slot: "feet", rarity: "rare", recipe: { wargEye: 1, wargMane: 4 }, health: 10, stats: { agility: 4 }, perks: { attackSpeed: 0.12 } },
    mossBoots: { kind: "cosmetic", slot: "feet", rarity: "rare", recipe: { trollMoss: 3, orcHair: 3 }, health: 10, stats: { intelligence: 4 }, perks: { manaRegen: 0.4 } },
    warlordGreaves: { kind: "cosmetic", slot: "feet", rarity: "epic", recipe: { warlordSigil: 1, orcTusk: 2, tornBanner: 2 }, health: 15, stats: { earth: 6 }, perks: { attackSpeed: 0.18, moveSpeed: 0.06 } },
    runeBoots: { kind: "cosmetic", slot: "feet", rarity: "epic", recipe: { golemHeart: 1, runeShard: 4 }, health: 15, stats: { intelligence: 5 }, perks: { moveSpeed: 0.15, manaRegen: 0.3 } },
  },
  save: {
    storageKey: "planet-runner:save", // localStorage key of the single saved game of older versions (imported once)
    rosterKey: "planet-runner:characters", // localStorage key of the list of characters (their ids)
    slotPrefix: "planet-runner:character:", // + a character's id: the key of its saved game
  },
  placement: {
    margin: 0.3, // gap kept between the player and the item about to be placed
    popDuration: 0.35, // seconds of the "pop" animation when an item is placed
    validColor: 0xbff5d8,
    invalidColor: 0xff6b6b,
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;
