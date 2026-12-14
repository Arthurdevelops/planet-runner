import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { SwingMove } from "@/game/combat/moves";
import type { EnemyAction, EnemyHitCause, EnemyKind, GameEventBus } from "@/game/events/GameEvents";
import { hasAttack, vendorOf, VENDORS, type Vendor, type WeaponId } from "@/game/items/catalog";
import { RESOURCES, type Rarity } from "@/game/items/resources";
import type { SoundPlayer } from "./SoundEffects";
import type { SoundId } from "./sounds";

/** Who hears the world: sounds fade and get muffled with their distance to it. */
export interface Listener {
  readonly position: THREE.Vector3;
}

/** How a cue behaves; see `GAME_CONFIG.sounds`. */
interface SoundCue {
  readonly volume: number;
  readonly chance?: number;
  readonly cooldown?: number;
  readonly fatigue?: number;
  readonly reach?: number;
  readonly spread?: number;
}

/** Sound and pitch of each sword move: the backhand is a touch lower than the forehand. */
const SWING_SOUNDS: Readonly<Record<SwingMove, readonly [SoundId, number]>> = {
  slash: ["swing", 1.08],
  backslash: ["swing", 0.94],
  overhead: ["heavySwing", 1],
  spin: ["spinSwing", 1],
};

const WOLF_CALLS = { alert: "bark", windup: "growl", attack: "snarl", call: "howl" } as const;
const ORC_CALLS = { alert: "roar", windup: "heave", attack: "bellow", call: "chant" } as const;

/** What each kind of enemy says when it acts. Wargs speak like wolves, warlords and trolls like orcs (see VOICES). */
const CALLS: Readonly<Record<EnemyKind, Readonly<Record<EnemyAction, SoundId>>>> = {
  wolf: WOLF_CALLS,
  warg: WOLF_CALLS,
  orc: ORC_CALLS,
  warlord: ORC_CALLS,
  warchief: ORC_CALLS,
  troll: ORC_CALLS,
  goblin: { alert: "cackle", windup: "hiss", attack: "screech", call: "giggle" },
  golem: { alert: "rumble", windup: "grind", attack: "quake", call: "rumble" },
};

/** Cries of a struck enemy: hurt, then on the killing blow. */
const CRIES: Readonly<Record<EnemyKind, readonly [SoundId, SoundId]>> = {
  wolf: ["yelp", "whimper"],
  warg: ["yelp", "whimper"],
  orc: ["orcHurt", "orcDeath"],
  warlord: ["orcHurt", "orcDeath"],
  warchief: ["orcHurt", "orcDeath"],
  troll: ["orcHurt", "orcDeath"],
  goblin: ["goblinHurt", "goblinDeath"],
  golem: ["crack", "crumble"],
};

/** What the player hears when an enemy's attack lands. */
const IMPACTS: Readonly<Record<EnemyKind, SoundId>> = {
  wolf: "bite",
  warg: "bite",
  orc: "clubHit",
  warlord: "slash",
  warchief: "slash",
  troll: "clubHit",
  goblin: "stab",
  golem: "clubHit",
};

/** Average pitch of each kind's voice and blows: the bigger the creature, the deeper. */
const VOICES: Readonly<Record<EnemyKind, number>> = {
  wolf: 1,
  warg: 0.72,
  orc: 1,
  warlord: 0.85,
  warchief: 0.55, // the deepest voice of all
  troll: 0.62,
  goblin: 1,
  golem: 1,
};

/** Sound of a weapon meeting an enemy; a fireball's burst is heard on its own (`fireball:exploded`). */
const WEAPON_HITS: Readonly<Record<EnemyHitCause, SoundId | null>> = { strike: "slash", pierce: "pierce", blast: null, bleed: null };

/** Spread of the enemies' voices around their kind's average pitch: each one keeps its own. */
const VOICE_RANGE = 0.22;

/**
 * Turns gameplay events into sound, so the world sounds alive rather than mechanical.
 * Every cue follows its rules from `GAME_CONFIG.sounds.cues`: a chance to be heard at all, a cooldown,
 * and a fatigue that makes a cue played a lot fade into the background for a while (a wolf crouching
 * does not always growl, and less so in the middle of a fight). Each enemy has its own voice, and rests it
 * after a call. A howl may be answered by another wolf far away. Gateways whoosh when they pull the player
 * in, and shimmer when they throw them out on the other side. Sounds are placed around the listener:
 * quieter and muffled with distance, panned along the camera's right.
 */
export class SoundDirector implements Updatable, Disposable {
  /** Seconds of play; the frame loop stops while paused, so does this clock. */
  private time = 0;
  private readonly lastPlayed: Record<SoundId, number>;
  /** Recent plays of each cue, halving every `fatigueHalfLife`, as of `wearyAt`. */
  private readonly weariness: Record<SoundId, number>;
  private readonly wearyAt: Record<SoundId, number>;
  /** Enemy id → time its voice is free again. */
  private readonly voices = new Map<number, number>();
  /** Time a far-away wolf answers the last howl, or -1. */
  private answerAt = -1;
  private gemStreak = 0;
  private lastGem = -Infinity;
  private charge: number | null = null;
  private readonly right = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly sounds: SoundPlayer,
    private readonly listener: Listener,
    private readonly camera: THREE.Camera,
    events: GameEventBus,
    private readonly config = GAME_CONFIG.sounds,
  ) {
    const ids = Object.keys(config.cues) as SoundId[];
    this.lastPlayed = Object.fromEntries(ids.map((id) => [id, -Infinity])) as Record<SoundId, number>;
    this.weariness = Object.fromEntries(ids.map((id) => [id, 0])) as Record<SoundId, number>;
    this.wearyAt = Object.fromEntries(ids.map((id) => [id, 0])) as Record<SoundId, number>;

    this.unsubscribers = [
      events.on("sword:swung", ({ move }) => {
        const [sound, pitch] = SWING_SOUNDS[move];
        this.cue(sound, null, 1, pitch);
      }),
      events.on("sword:slammed", ({ position, runic }) => {
        this.cue("slam", position);
        if (runic) this.cue("runeBurst", position);
      }),
      events.on("chakram:thrown", () => this.cue("chakramThrow", null)),
      events.on("chakram:caught", () => this.cue("chakramCatch", null)),
      events.on("weapon:charge-changed", ({ weapon, charge }) => this.onCharge(weapon, charge)),
      events.on("spear:thrown", ({ power }) => {
        const { lerp } = THREE.MathUtils;
        this.cue("spearThrow", null, lerp(0.6, 1, power), lerp(0.85, 1.15, power));
      }),
      events.on("spear:landed", ({ position, blocked }) => this.cue(blocked ? "spearBlocked" : "spearLand", position)),
      events.on("spear:retrieved", () => this.cue("spearPickup", null)),
      events.on("bow:shot", ({ power }) => this.cue("bowShot", null, THREE.MathUtils.lerp(0.7, 1, power), THREE.MathUtils.lerp(0.9, 1.1, power))),
      events.on("arrow:landed", ({ position, blocked }) => this.cue("arrowLand", position, 1, blocked ? 1.15 : 0.9)),
      events.on("weapon:drawn", () => this.cue("weaponDraw", null)),
      events.on("outfit:changed", () => this.cue("dress", null)),
      events.on("enemy:acted", ({ kind, id, action, position }) => this.enemyCall(kind, id, action, position)),
      events.on("enemy:hit", ({ kind, position, killed, cause, status, critical }) => {
        const hit = WEAPON_HITS[cause];
        if (hit) this.cue(hit, position);
        // A critical hit lands with a heavy thud on top.
        if (critical) this.cue("clubHit", position, 1, 1.4);
        if (status === "chilled") this.cue("frost", position);
        this.cue(CRIES[kind][killed ? 1 : 0], position, 1, VOICES[kind]);
      }),
      events.on("enemy:killed", ({ position }) => this.cue("poof", position)),
      events.on("player:hit", ({ from, by }) => {
        this.cue(IMPACTS[by], from, 1, Math.sqrt(VOICES[by]));
        this.cue("grunt", null);
      }),
      events.on("spell:cast", ({ spell }) => this.cue(spell === "heal" ? "healCast" : "fireballCast", null)),
      events.on("spell:failed", () => this.cue("fizzle", null)),
      events.on("spell:changed", () => this.cue("spellSwitch", null)),
      // A level reached rings like a warm healing glow, a little higher.
      events.on("character:leveled-up", () => this.cue("healCast", null, 1, 1.25)),
      events.on("fireball:exploded", ({ position }) => this.cue("fireballBlast", position)),
      events.on("travel:started", () => this.cue("warp", null)),
      // The boss's slam shakes the ground; its reinforcements answer its war chant.
      events.on("boss:slammed", ({ position }) => {
        this.cue("quake", position, 1, 0.7);
        this.cue("clubHit", position, 1, 0.6);
      }),
      events.on("boss:summoned", ({ position }) => this.cue("chant", position, 1, 0.6)),
      events.on("gateway:locked", () => this.cue("fizzle", null)),
      events.on("world:changed", ({ arrived }) => {
        if (arrived) this.cue("arrive", null);
      }),
      // Each merchant speaks with its own voice.
      events.on("merchant:changed", ({ vendor, canTrade }) => {
        if (canTrade) this.cue("greet", null, 1, voiceOf(vendor));
      }),
      events.on("panel:changed", ({ panel }) => {
        const vendor = VENDORS.find((id) => id === panel);
        if (vendor) this.cue("talk", null, 1, voiceOf(vendor));
      }),
      events.on("item:purchased", ({ itemId }) => {
        this.cue("coins", null);
        this.cue("thanks", null, 1, voiceOf(vendorOf(itemId)));
      }),
      events.on("item:used", () => this.cue("potion", null)),
      events.on("item:use-failed", () => this.cue("fizzle", null)),
      events.on("gem:collected", () => this.onGem()),
      events.on("resource:collected", ({ resource }) => this.onResource(RESOURCES[resource].rarity)),
      events.on("orb:collected", () => this.cue("orb", null)),
    ];
  }

  /** A soft rustle for the common and uncommon resources, a chime for the rare ones, a sparkle on top for the epic. */
  private onResource(rarity: Rarity): void {
    if (rarity === "common" || rarity === "uncommon") this.cue("pelt", null, 1, rarity === "common" ? 1 : 1.15);
    else this.cue("orb", null, 1, rarity === "rare" ? 1.3 : 1.6);
    if (rarity === "epic") this.cue("healCast", null, 1, 1.5);
  }

  update({ dt }: FrameContext): void {
    this.time += dt;
    this.right.setFromMatrixColumn(this.camera.matrixWorld, 0);
    if (this.answerAt >= 0 && this.time >= this.answerAt) {
      this.answerAt = -1;
      this.answerHowl();
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /**
   * Plays `id` at `position` (null: right at the listener) if its rules allow it.
   * Returns whether it played: a sound too far away to be heard does not count.
   */
  private cue(id: SoundId, position: THREE.Vector3 | null, gain = 1, pitch = 1): boolean {
    const { config, time } = this;
    const rule: SoundCue = config.cues[id];
    if (time - this.lastPlayed[id] < (rule.cooldown ?? 0)) return false;
    const chance = (rule.chance ?? 1) / (1 + (rule.fatigue ?? 0) * this.wearinessOf(id));
    if (Math.random() >= chance) return false;

    let volume = rule.volume * gain;
    let pan = 0;
    let muffle = 0;
    if (position) {
      const distance = this.offset.copy(position).sub(this.listener.position).length();
      // Half the volume at `reach`, then fading with the square of the distance.
      volume /= 1 + (distance / (rule.reach ?? config.reach)) ** 2;
      muffle = Math.min(1, distance / config.muffleDistance);
      if (distance > 1e-3) pan = THREE.MathUtils.clamp(this.offset.dot(this.right) / distance, -1, 1) * config.panWidth;
    }
    if (volume < config.audibleThreshold) return false;

    this.lastPlayed[id] = time;
    this.weariness[id] = this.wearinessOf(id) + 1;
    this.wearyAt[id] = time;
    const spread = rule.spread ?? 0;
    this.sounds.play(id, volume, pan, muffle, pitch * (1 + THREE.MathUtils.randFloatSpread(2 * spread)));
    return true;
  }

  private wearinessOf(id: SoundId): number {
    return this.weariness[id] * 0.5 ** ((this.time - this.wearyAt[id]) / this.config.fatigueHalfLife);
  }

  /** An enemy calls only when its voice has rested; wolf howls may get an answer from the distance. */
  private enemyCall(kind: EnemyKind, id: number, action: EnemyAction, position: THREE.Vector3): void {
    if ((this.voices.get(id) ?? 0) > this.time) return;
    // Spread evenly by the golden ratio: neighbouring ids get clearly different voices.
    const voice = VOICES[kind] * (1 + (((id * 0.618) % 1) - 0.5) * VOICE_RANGE);
    if (!this.cue(CALLS[kind][action], position, 1, voice)) return;
    this.restVoice(id);
    const howl = CALLS[kind][action] === "howl";
    if (howl && this.answerAt < 0 && Math.random() < this.config.howlAnswerChance) {
      const [min, max] = this.config.howlAnswerDelay;
      this.answerAt = this.time + THREE.MathUtils.randFloat(min, max);
    }
  }

  private restVoice(id: number): void {
    // Enemies come and go: forget the voices that have long rested.
    if (this.voices.size > 32) {
      for (const [enemy, freeAt] of this.voices) if (freeAt < this.time) this.voices.delete(enemy);
    }
    this.voices.set(id, this.time + this.config.voiceRest);
  }

  /** A wolf beyond sight answers: faint, muffled, from a random side. */
  private answerHowl(): void {
    const { randFloat, randFloatSpread } = THREE.MathUtils;
    const { volume } = this.config.cues.howl;
    this.sounds.play("howl", volume * randFloat(0.2, 0.35), randFloatSpread(1.6), randFloat(0.7, 0.9), randFloat(0.85, 1.1));
  }

  /** The arm cocks (or the string creaks) at the start of the charge; a ring tells when it is full. */
  private onCharge(weapon: WeaponId, charge: number | null): void {
    if (charge !== null && this.charge === null) this.cue(hasAttack(weapon, "shoot") ? "bowDraw" : "spearDraw", null);
    if (charge !== null && charge >= 1 && (this.charge ?? 0) < 1) this.cue("chargeReady", null);
    this.charge = charge;
  }

  /** Gems picked in quick succession climb the scale. */
  private onGem(): void {
    const { gemScale, gemStreakWindow } = this.config;
    this.gemStreak = this.time - this.lastGem < gemStreakWindow ? Math.min(this.gemStreak + 1, gemScale.length - 1) : 0;
    this.lastGem = this.time;
    this.cue("gem", null, 1, 2 ** (gemScale[this.gemStreak] / 12));
  }
}

/** Pitch of a merchant's gibberish. */
function voiceOf(vendor: Vendor): number {
  return GAME_CONFIG.merchants[vendor].voice;
}
