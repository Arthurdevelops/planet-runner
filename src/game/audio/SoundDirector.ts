import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { SwingMove } from "@/game/combat/moves";
import type { GameEventBus, WolfAction } from "@/game/events/GameEvents";
import { vendorOf } from "@/game/items/catalog";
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

/** What a wolf says when it acts. */
const WOLF_CALLS: Readonly<Record<WolfAction, SoundId>> = {
  alert: "bark",
  crouch: "growl",
  lunge: "snarl",
  howl: "howl",
};

/** Spread of the wolves' voices around the average pitch: each wolf keeps its own. */
const WOLF_VOICE_RANGE = 0.22;

/**
 * Turns gameplay events into sound, so the world sounds alive rather than mechanical.
 * Every cue follows its rules from `GAME_CONFIG.sounds.cues`: a chance to be heard at all, a cooldown,
 * and a fatigue that makes a cue played a lot fade into the background for a while (a wolf crouching
 * does not always growl, and less so in the middle of a fight). Each wolf has its own voice, and rests it
 * after a call. A howl may be answered by another wolf far away. Sounds are placed around the listener:
 * quieter and muffled with distance, panned along the camera's right.
 */
export class SoundDirector implements Updatable, Disposable {
  /** Seconds of play; the frame loop stops while paused, so does this clock. */
  private time = 0;
  private readonly lastPlayed: Record<SoundId, number>;
  /** Recent plays of each cue, halving every `fatigueHalfLife`, as of `wearyAt`. */
  private readonly weariness: Record<SoundId, number>;
  private readonly wearyAt: Record<SoundId, number>;
  /** Wolf id → time its voice is free again. */
  private readonly wolfVoices = new Map<number, number>();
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
      events.on("sword:slammed", ({ position }) => this.cue("slam", position)),
      events.on("spear:charge-changed", ({ charge }) => this.onCharge(charge)),
      events.on("spear:thrown", ({ power }) => {
        const { lerp } = THREE.MathUtils;
        this.cue("spearThrow", null, lerp(0.6, 1, power), lerp(0.85, 1.15, power));
      }),
      events.on("spear:landed", ({ position, blocked }) => this.cue(blocked ? "spearBlocked" : "spearLand", position)),
      events.on("spear:retrieved", () => this.cue("spearPickup", null)),
      events.on("wolf:acted", ({ id, action, position }) => this.wolfCall(id, action, position)),
      events.on("wolf:hit", ({ position, killed, cause }) => {
        this.cue(cause === "strike" ? "slash" : "pierce", position);
        this.cue(killed ? "whimper" : "yelp", position);
      }),
      events.on("wolf:killed", ({ position }) => this.cue("poof", position)),
      events.on("player:hit", ({ from }) => {
        this.cue("bite", from);
        this.cue("grunt", null);
      }),
      events.on("merchant:changed", ({ canTrade }) => {
        if (canTrade) this.cue("greet", null);
      }),
      events.on("panel:changed", ({ panel }) => {
        if (panel === "merchant") this.cue("talk", null);
      }),
      events.on("item:purchased", ({ itemId }) => {
        this.cue("coins", null);
        if (vendorOf(itemId) === "merchant") this.cue("thanks", null);
      }),
      events.on("gem:collected", () => this.onGem()),
      events.on("pelt:collected", () => this.cue("pelt", null)),
    ];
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

  /** A wolf calls only when its voice has rested; howls may get an answer from the distance. */
  private wolfCall(id: number, action: WolfAction, position: THREE.Vector3): void {
    if ((this.wolfVoices.get(id) ?? 0) > this.time) return;
    // Spread evenly by the golden ratio: neighbouring ids get clearly different voices.
    const voice = 1 + (((id * 0.618) % 1) - 0.5) * WOLF_VOICE_RANGE;
    if (!this.cue(WOLF_CALLS[action], position, 1, voice)) return;
    this.restVoice(id);
    if (action === "howl" && this.answerAt < 0 && Math.random() < this.config.howlAnswerChance) {
      const [min, max] = this.config.howlAnswerDelay;
      this.answerAt = this.time + THREE.MathUtils.randFloat(min, max);
    }
  }

  private restVoice(id: number): void {
    // Wolves come and go: forget the voices that have long rested.
    if (this.wolfVoices.size > 32) {
      for (const [wolf, freeAt] of this.wolfVoices) if (freeAt < this.time) this.wolfVoices.delete(wolf);
    }
    this.wolfVoices.set(id, this.time + this.config.wolfVoiceRest);
  }

  /** A wolf beyond sight answers: faint, muffled, from a random side. */
  private answerHowl(): void {
    const { randFloat, randFloatSpread } = THREE.MathUtils;
    const { volume } = this.config.cues.howl;
    this.sounds.play("howl", volume * randFloat(0.2, 0.35), randFloatSpread(1.6), randFloat(0.7, 0.9), randFloat(0.85, 1.1));
  }

  /** The arm cocks at the start of the charge; a ring tells when it is full. */
  private onCharge(charge: number | null): void {
    if (charge !== null && this.charge === null) this.cue("spearDraw", null);
    if (charge !== null && charge >= 1 && (this.charge ?? 0) < 1) this.cue("spearReady", null);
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
