import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";

/** Seconds of audio scheduled ahead, so timer jitter (or a throttled tab) never leaves a gap. */
const LOOKAHEAD = 1.5;
const SCHEDULER_INTERVAL_MS = 250;
/** Partials of a melody note (frequency ratio, level): a soft, piano-like bell. */
const PARTIALS = [
  [1, 1],
  [2, 0.25],
] as const;

interface AudioGraph {
  context: AudioContext;
  /** Final volume (mute, pause ducking). */
  master: GainNode;
  /** Every voice ends here; feeds the master directly and through the echoes. */
  mix: GainNode;
  /** Low-pass in front of the mix for the pads. */
  pads: BiquadFilterNode;
}

/**
 * Endless ambient music composed on the fly: a loop of soft pad chords, with a sparse
 * melody drawn from their tones. Lives in `Game`, so it plays across scenes and
 * keeps running while the frame loop is paused (its scheduler is a timer, not an Updatable).
 * Answers `music:toggle-requested` with `music:changed`, and ducks while the game is paused.
 * Each planet has its own chords (`world:changed`): the next chord already belongs to the new planet.
 */
export class AmbientMusic implements Disposable {
  private graph: AudioGraph | null = null;
  private muted = false;
  private paused = false;
  private scheduler = 0;
  private suspendTimer = 0;
  private nextStepTime = 0;
  private step = 0;
  private resting = false;
  private lastNote: number;
  private chords: readonly (readonly number[])[] = GAME_CONFIG.worlds.home.chords;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.music,
  ) {
    this.lastNote = Math.round((config.melodyRange[0] + config.melodyRange[1]) / 2);
    this.unsubscribers = [
      events.on("music:toggle-requested", () => this.setMuted(!this.muted)),
      events.on("pause:changed", ({ paused }) => {
        this.paused = paused;
        this.refresh();
      }),
      events.on("world:changed", ({ world }) => this.setChords(GAME_CONFIG.worlds[world].chords)),
    ];
  }

  /**
   * Browsers only let audio start from a user gesture (autoplay policy):
   * call this from input events. Returns at once when the music already plays or is muted.
   */
  unlock(): void {
    if (this.muted || this.graph?.context.state === "running") return;
    this.refresh();
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    window.clearInterval(this.scheduler);
    window.clearTimeout(this.suspendTimer);
    void this.graph?.context.close();
    this.graph = null;
  }

  /** Switches the progression: the next step starts a chord of the new one, its pad crossfading in. */
  private setChords(chords: readonly (readonly number[])[]): void {
    if (chords === this.chords) return;
    this.chords = chords;
    const { stepsPerChord } = this.config;
    this.step = Math.ceil(this.step / stepsPerChord) * stepsPerChord;
  }

  private setMuted(muted: boolean): void {
    this.muted = muted;
    this.refresh();
    this.events.emit("music:changed", { muted });
  }

  /** Fades toward the volume matching the mute and pause states, and runs or stops the audio thread. */
  private refresh(): void {
    if (!this.graph) {
      if (this.muted) return;
      this.graph = this.createGraph();
    }
    const { context, master } = this.graph;
    const { volume, pausedVolume, fadeTime } = this.config;
    const target = this.muted ? 0 : volume * (this.paused ? pausedVolume : 1);
    master.gain.setTargetAtTime(target, context.currentTime, fadeTime / 3);

    window.clearTimeout(this.suspendTimer);
    if (this.muted) {
      // Once faded out, stop scheduling and suspend the audio thread: muted music costs no CPU.
      this.suspendTimer = window.setTimeout(() => {
        window.clearInterval(this.scheduler);
        this.scheduler = 0;
        void context.suspend();
      }, fadeTime * 1000);
      return;
    }
    void context.resume();
    if (!this.scheduler) {
      this.schedule();
      this.scheduler = window.setInterval(this.schedule, SCHEDULER_INTERVAL_MS);
    }
  }

  private createGraph(): AudioGraph {
    const { echoDelays, echoFeedback, echoVolume, echoCutoff, padCutoff } = this.config;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0; // faded in by refresh()
    master.connect(context.destination);

    const mix = context.createGain();
    mix.connect(master);
    const pads = context.createBiquadFilter();
    pads.type = "lowpass";
    pads.frequency.value = padCutoff;
    pads.Q.value = 0.5;
    pads.connect(mix);

    // Two darkening feedback echoes, one per side: cheap stand-in for a reverb.
    const send = context.createGain();
    send.gain.value = echoVolume;
    mix.connect(send);
    echoDelays.forEach((time, index) => {
      const delay = context.createDelay(time);
      delay.delayTime.value = time;
      const tone = context.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = echoCutoff;
      const feedback = context.createGain();
      feedback.gain.value = echoFeedback;
      const pan = context.createStereoPanner();
      pan.pan.value = index % 2 === 0 ? -0.6 : 0.6;
      send.connect(delay).connect(tone).connect(feedback).connect(delay);
      tone.connect(pan).connect(master);
    });

    return { context, master, mix, pads };
  }

  private readonly schedule = (): void => {
    const graph = this.graph;
    if (!graph) return;
    const now = graph.context.currentTime;
    // After a suspension or a long throttle, restart from now rather than cramming missed steps.
    if (this.nextStepTime < now) this.nextStepTime = now + 0.05;
    while (this.nextStepTime < now + LOOKAHEAD) {
      this.playStep(graph, this.nextStepTime);
      this.nextStepTime += this.config.step;
      this.step++;
    }
  };

  private playStep(graph: AudioGraph, time: number): void {
    const { stepsPerChord, restChance, noteChance } = this.config;
    const { chords } = this;
    const chord = chords[Math.floor(this.step / stepsPerChord) % chords.length];
    if (this.step % stepsPerChord === 0) {
      this.playPad(graph, chord, time);
      this.resting = Math.random() < restChance;
    }
    if (!this.resting && Math.random() < noteChance) this.playNote(graph, this.pickNote(chord), time);
  }

  /** Sustained chord that crossfades into the next one. */
  private playPad({ context, pads }: AudioGraph, chord: readonly number[], time: number): void {
    const { step, stepsPerChord, padVolume, padAttack } = this.config;
    const end = time + step * stepsPerChord;
    for (const note of chord) {
      const oscillator = context.createOscillator();
      oscillator.type = "triangle";
      oscillator.frequency.value = midiToFrequency(note);
      oscillator.detune.value = (Math.random() - 0.5) * 8; // slight drift between chords
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(padVolume, time + padAttack);
      envelope.gain.setValueAtTime(padVolume, end);
      envelope.gain.linearRampToValueAtTime(0, end + padAttack);
      oscillator.connect(envelope).connect(pads);
      oscillator.onended = () => envelope.disconnect();
      oscillator.start(time);
      oscillator.stop(end + padAttack);
    }
  }

  /** Short struck note with a fast attack and a long exponential decay. */
  private playNote({ context, mix }: AudioGraph, note: number, time: number): void {
    const { noteVolume, noteDecay } = this.config;
    const end = time + noteDecay;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(noteVolume, time + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    envelope.connect(mix);
    for (const [ratio, level] of PARTIALS) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = midiToFrequency(note) * ratio;
      const gain = context.createGain();
      gain.gain.value = level;
      oscillator.connect(gain).connect(envelope);
      oscillator.onended = () => {
        gain.disconnect();
        envelope.disconnect();
      };
      oscillator.start(time);
      oscillator.stop(end);
    }
  }

  /** A tone of the chord within the melody range, a small leap away from the previous note. */
  private pickNote(chord: readonly number[]): number {
    const [low, high] = this.config.melodyRange;
    const candidates: number[] = [];
    for (const tone of chord) {
      for (let note = tone; note <= high; note += 12) {
        if (note >= low && note !== this.lastNote && Math.abs(note - this.lastNote) <= 7) candidates.push(note);
      }
    }
    if (candidates.length > 0) this.lastNote = candidates[Math.floor(Math.random() * candidates.length)];
    return this.lastNote;
  }
}

function midiToFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}
