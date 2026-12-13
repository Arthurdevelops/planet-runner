import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { SOUNDS, type SoundId, type Voice } from "./sounds";

/** Plays a sound effect, already placed by the caller. */
export interface SoundPlayer {
  /**
   * @param pan -1 (left) to 1 (right)
   * @param muffle 0 (close, crisp) to 1 (far away, low-passed)
   * @param pitch frequency ratio
   */
  play(sound: SoundId, volume: number, pan: number, muffle: number, pitch: number): void;
}

interface EffectsGraph {
  context: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
}

/** Cutoff of the low-pass in front of a sound, from crisp (muffle 0) to far away (muffle 1), in Hz. */
const CRISP_CUTOFF = 18000;
const FAR_CUTOFF = 650;

/**
 * Sound effects synthesized live with the Web Audio API (no audio file), from the recipes of `sounds.ts`.
 * Lives in `Game` next to the music, with its own audio context; silent while the game's sound is muted
 * (`sound:changed`), like the music.
 * Each sound gets its own low-pass (distance), panner and volume, and is disconnected once it ends.
 * The audio thread is suspended while the game is paused and after a few silent seconds, so silence costs no CPU.
 * Deciding which sound plays, where and how often is the SoundDirector's job.
 */
export class SoundEffects implements SoundPlayer, Disposable {
  private graph: EffectsGraph | null = null;
  private paused = false;
  private muted = false;
  private voices = 0;
  private idleTimer = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(
    events: GameEventBus,
    private readonly config = GAME_CONFIG.sounds,
  ) {
    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => this.setPaused(paused)),
      events.on("sound:changed", ({ muted }) => this.setMuted(muted)),
    ];
  }

  /**
   * Browsers only let audio start from a user gesture (autoplay policy):
   * call this from input events. Returns at once once the audio context exists.
   */
  unlock(): void {
    if (this.graph) return;
    this.graph = this.createGraph();
    this.scheduleIdle();
  }

  play(sound: SoundId, volume: number, pan: number, muffle: number, pitch: number): void {
    const { graph } = this;
    if (!graph || this.paused || this.muted || this.voices >= this.config.maxVoices) return;
    const { context, master, noise } = graph;
    if (context.state !== "running") void context.resume();
    window.clearTimeout(this.idleTimer);

    const level = context.createGain();
    level.gain.value = volume;
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    const muffler = context.createBiquadFilter();
    muffler.type = "lowpass";
    muffler.frequency.value = CRISP_CUTOFF * (FAR_CUTOFF / CRISP_CUTOFF) ** muffle;
    muffler.connect(panner).connect(level).connect(master);

    const voice: Voice = { context, noise, output: muffler, time: context.currentTime + 0.005, pitch, end: 0 };
    SOUNDS[sound](voice);

    // Silent source timed on the audio clock (it freezes with the context): once it ends, every layer has.
    const sentinel = context.createConstantSource();
    sentinel.offset.value = 0;
    sentinel.connect(level);
    sentinel.onended = () => {
      level.disconnect();
      if (--this.voices === 0) this.scheduleIdle();
    };
    sentinel.start(voice.time);
    sentinel.stop(voice.time + voice.end + 0.05);
    this.voices++;
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    window.clearTimeout(this.idleTimer);
    void this.graph?.context.close();
    this.graph = null;
  }

  /** Paused, the sounds freeze with the game and resume with it. */
  private setPaused(paused: boolean): void {
    this.paused = paused;
    const context = this.graph?.context;
    if (!context) return;
    window.clearTimeout(this.idleTimer);
    if (paused) void context.suspend();
    else if (this.voices > 0 && !this.muted) void context.resume();
  }

  /** Muted, the sounds playing are cut at once (the audio thread is suspended) and no new one starts. */
  private setMuted(muted: boolean): void {
    this.muted = muted;
    const context = this.graph?.context;
    if (!context) return;
    window.clearTimeout(this.idleTimer);
    if (muted) void context.suspend();
    else if (this.voices > 0 && !this.paused) void context.resume();
  }

  private scheduleIdle(): void {
    window.clearTimeout(this.idleTimer);
    this.idleTimer = window.setTimeout(() => {
      if (this.voices === 0) void this.graph?.context.suspend();
    }, this.config.idleSuspend * 1000);
  }

  private createGraph(): EffectsGraph {
    const context = new AudioContext();
    // Glues layered sounds together and keeps a busy fight from clipping.
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    compressor.connect(context.destination);
    const master = context.createGain();
    master.gain.value = this.config.volume;
    master.connect(compressor);

    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return { context, master, noise };
  }
}
