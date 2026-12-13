import { GAME_CONFIG } from "@/config/game.config";

/** Every sound effect, named after its cue in `GAME_CONFIG.sounds.cues`. */
export type SoundId = keyof typeof GAME_CONFIG.sounds.cues;

/** One playing sound: where its layers connect and when they start. */
export interface Voice {
  readonly context: BaseAudioContext;
  /** A second of white noise, shared by every voice. */
  readonly noise: AudioBuffer;
  readonly output: AudioNode;
  /** Start time on the audio clock. */
  readonly time: number;
  /** Frequency ratio applied to every layer (variation, size of the creature). */
  readonly pitch: number;
  /** Seconds after `time` when the last layer stops; every layer extends it. */
  end: number;
}

/** A frequency in Hz, or a contour of [seconds after the layer's start, Hz] points glided through. */
type Contour = number | readonly (readonly [number, number])[];

interface Envelope {
  /** Seconds after the voice's start. */
  readonly start?: number;
  readonly attack?: number;
  readonly hold?: number;
  readonly decay: number;
  readonly gain: number;
}

interface ToneLayer extends Envelope {
  readonly type?: OscillatorType;
  readonly frequency: Contour;
  /** Pitch wobble: rate in Hz, depth in cents. */
  readonly vibrato?: readonly [number, number];
  /** Amplitude flutter (growls, creaks): rate in Hz, depth 0 to 1. */
  readonly rough?: readonly [number, number];
  /** Centers of parallel band-passes in Hz, like the formants of a vowel. Not scaled by the pitch. */
  readonly formants?: readonly number[];
  readonly q?: number;
}

interface NoiseLayer extends Envelope {
  readonly filter: BiquadFilterType;
  readonly frequency: Contour;
  readonly q?: number;
  readonly rough?: readonly [number, number];
}

/** Formants of a few vowels (a, é, i, o, ou): enough for a creature's or a merchant's gibberish. */
const VOWELS = [
  [800, 1200],
  [400, 2000],
  [300, 2300],
  [450, 800],
  [325, 700],
] as const;
const VOWEL_O = VOWELS[3];
/** Band-passes keep a small share of a sawtooth: brings formant voices back to the level of the other layers. */
const FORMANT_MAKEUP = 3;
/** Voice of the weapon merchant, in Hz. */
const MERCHANT_VOICE = 210;

/**
 * Procedural recipes, one per sound. Each recipe layers enveloped oscillators and filtered noise;
 * the random draws inside make every play slightly different, so a sound repeated never sounds canned.
 */
export const SOUNDS: Readonly<Record<SoundId, (voice: Voice) => void>> = {
  // Sword: a whoosh of air, with a faint ring of the blade.
  swing: (voice) => {
    noise(voice, { filter: "bandpass", q: 1.2, frequency: [[0, 500], [0.25, 2600]], attack: 0.07, decay: 0.18, gain: 0.9 });
    tone(voice, { frequency: [[0, 2400], [0.3, 2200]], decay: 0.25, gain: 0.04 });
  },
  heavySwing: (voice) => {
    noise(voice, { filter: "bandpass", q: 1, frequency: [[0, 300], [0.4, 1400]], attack: 0.12, decay: 0.28, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: 400, attack: 0.1, decay: 0.25, gain: 0.5 });
  },
  spinSwing: (voice) => {
    noise(voice, { filter: "bandpass", q: 1.2, frequency: [[0, 400], [0.3, 2000]], attack: 0.1, decay: 0.2, gain: 0.8 });
    noise(voice, { filter: "bandpass", q: 1.2, frequency: [[0, 600], [0.35, 2400]], start: 0.18, attack: 0.1, decay: 0.25, gain: 1 });
  },
  slam: (voice) => {
    tone(voice, { frequency: [[0, 140], [0.45, 38]], decay: 0.45, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: [[0, 900], [0.4, 150]], decay: 0.4, gain: 0.8 });
    noise(voice, { filter: "bandpass", frequency: 2500, decay: 0.08, gain: 0.3 });
  },
  // Blade meeting fur: a sharp crack, a dull thump and a short ring.
  slash: (voice) => {
    noise(voice, { filter: "bandpass", q: 2, frequency: 1800, attack: 0.002, decay: 0.07, gain: 0.9 });
    tone(voice, { frequency: [[0, 180], [0.15, 70]], decay: 0.15, gain: 0.8 });
    tone(voice, { type: "triangle", frequency: [[0, 1300], [0.18, 1100]], decay: 0.18, gain: 0.08 });
  },
  pierce: (voice) => {
    noise(voice, { filter: "bandpass", q: 3, frequency: 1100, attack: 0.002, decay: 0.05, gain: 0.8 });
    tone(voice, { frequency: [[0, 240], [0.12, 90]], decay: 0.12, gain: 0.7 });
  },
  // Spear: the arm cocks (cloth and wood creak), full power rings, the throw whistles, the spear lands.
  spearDraw: (voice) => {
    noise(voice, { filter: "bandpass", q: 2, frequency: [[0, 700], [0.27, 1500]], attack: 0.15, decay: 0.12, gain: 0.5 });
    tone(voice, { type: "triangle", frequency: [[0, 110], [0.3, 140]], rough: [30, 0.8], attack: 0.1, decay: 0.2, gain: 0.12 });
  },
  // A throw or a shot fully charged: a bright ring.
  chargeReady: (voice) => {
    tone(voice, { frequency: 1568, attack: 0.003, decay: 0.35, gain: 0.5 });
    tone(voice, { frequency: 2349, start: 0.05, attack: 0.003, decay: 0.3, gain: 0.3 });
  },
  spearThrow: (voice) => {
    noise(voice, { filter: "bandpass", q: 1.4, frequency: [[0, 350], [0.5, 1800]], attack: 0.08, decay: 0.45, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: 500, attack: 0.05, decay: 0.2, gain: 0.4 });
  },
  spearLand: (voice) => {
    tone(voice, { frequency: [[0, 110], [0.25, 45]], attack: 0.003, decay: 0.25, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: [[0, 1200], [0.2, 200]], decay: 0.2, gain: 0.7 });
    // The shaft quivers once planted.
    tone(voice, { type: "triangle", frequency: [[0, 520], [0.35, 480]], vibrato: [22, 40], decay: 0.35, gain: 0.08 });
  },
  spearBlocked: (voice) => {
    tone(voice, { frequency: [[0, 330], [0.12, 180]], decay: 0.12, gain: 0.9 });
    noise(voice, { filter: "bandpass", q: 4, frequency: 900, decay: 0.06, gain: 0.7 });
    tone(voice, { frequency: [[0, 100], [0.18, 50]], start: 0.18, decay: 0.18, gain: 0.5 });
  },
  // Bow: the string creaks as it is drawn, twangs on release, the arrow whistles off and thuds into wood or earth.
  bowDraw: (voice) => {
    tone(voice, { type: "triangle", frequency: [[0, 180], [0.35, 260]], rough: [45, 0.7], attack: 0.08, decay: 0.3, gain: 0.14 });
    noise(voice, { filter: "bandpass", q: 3, frequency: [[0, 1800], [0.3, 2600]], attack: 0.1, decay: 0.2, gain: 0.25 });
  },
  bowShot: (voice) => {
    tone(voice, { type: "triangle", frequency: [[0, 190], [0.2, 150]], vibrato: [28, 60], attack: 0.002, decay: 0.25, gain: 0.6 });
    noise(voice, { filter: "bandpass", q: 1.6, frequency: [[0, 900], [0.25, 3000]], attack: 0.02, decay: 0.22, gain: 0.5 });
  },
  arrowLand: (voice) => {
    tone(voice, { frequency: [[0, 240], [0.1, 120]], attack: 0.002, decay: 0.1, gain: 0.7 });
    noise(voice, { filter: "bandpass", q: 3, frequency: 1300, decay: 0.05, gain: 0.5 });
    tone(voice, { type: "triangle", frequency: [[0, 700], [0.2, 640]], vibrato: [30, 50], decay: 0.2, gain: 0.05 });
  },
  // Gear: a weapon pulled from the back (a scrape and a ring), an outfit put on or off (a rustle of cloth).
  weaponDraw: (voice) => {
    noise(voice, { filter: "bandpass", q: 2.5, frequency: [[0, 2200], [0.22, 4200]], attack: 0.03, decay: 0.2, gain: 0.45 });
    tone(voice, { frequency: [[0, 1850], [0.4, 1800]], start: 0.15, attack: 0.003, decay: 0.4, gain: 0.08 });
  },
  dress: (voice) => {
    noise(voice, { filter: "bandpass", q: 0.9, frequency: [[0, 700], [0.2, 1600]], attack: 0.05, decay: 0.16, gain: 0.5 });
    noise(voice, { filter: "bandpass", q: 0.9, frequency: [[0, 1200], [0.15, 600]], start: 0.16, attack: 0.04, decay: 0.14, gain: 0.35 });
  },
  spearPickup: (voice) => {
    noise(voice, { filter: "bandpass", frequency: 1500, decay: 0.08, gain: 0.2 });
    tone(voice, { type: "triangle", frequency: 660, decay: 0.12, gain: 0.4 });
    tone(voice, { type: "triangle", frequency: 990, start: 0.07, decay: 0.18, gain: 0.35 });
  },
  // Wolves: a gruff bark when they spot the player, a low growl, a snarl as they leap, the snap of the jaws.
  bark: (voice) => {
    const barks = Math.random() < 0.5 ? 2 : 1;
    for (let i = 0; i < barks; i++) wolfBark(voice, i * rand(0.17, 0.24));
  },
  growl: (voice) => {
    const length = rand(0.5, 0.8);
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, rand(75, 95)], [length, rand(70, 85)]],
      rough: [rand(24, 32), 0.9],
      formants: [350, 600],
      q: 2,
      attack: 0.12,
      decay: length,
      gain: 0.7,
    });
    noise(voice, { filter: "bandpass", q: 2, frequency: 300, rough: [28, 0.8], attack: 0.12, decay: length, gain: 0.35 });
  },
  snarl: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 160], [0.08, 240], [0.3, 140]],
      rough: [35, 0.8],
      formants: VOWELS[0],
      attack: 0.02,
      decay: 0.28,
      gain: 0.8,
    });
    noise(voice, { filter: "bandpass", frequency: 1800, attack: 0.02, decay: 0.2, gain: 0.35 });
  },
  bite: (voice) => {
    noise(voice, { filter: "bandpass", q: 3, frequency: 2500, attack: 0.001, decay: 0.03, gain: 1 });
    noise(voice, { filter: "bandpass", q: 3, frequency: 2200, start: 0.06, attack: 0.001, decay: 0.03, gain: 0.9 });
    tone(voice, { frequency: [[0, 200], [0.1, 80]], start: 0.06, decay: 0.1, gain: 0.7 });
  },
  // The player's "oof" when bitten.
  grunt: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 150], [0.18, 105]],
      formants: VOWEL_O,
      attack: 0.02,
      decay: 0.18,
      gain: 0.6,
    });
    noise(voice, { filter: "lowpass", frequency: 1500, attack: 0.02, decay: 0.15, gain: 0.2 });
  },
  yelp: (voice) => {
    tone(voice, {
      type: "triangle",
      frequency: [[0, 800], [0.05, 1500], [0.22, 900]],
      vibrato: [18, 60],
      attack: 0.01,
      decay: 0.22,
      gain: 0.6,
    });
  },
  // A long falling whine, then the body hits the ground.
  whimper: (voice) => {
    tone(voice, {
      type: "triangle",
      frequency: [[0, 1100], [0.15, 1250], [0.8, 420]],
      vibrato: [7, 80],
      attack: 0.03,
      decay: 0.85,
      gain: 0.5,
    });
    tone(voice, { frequency: [[0, 550], [0.15, 625], [0.8, 210]], attack: 0.03, decay: 0.85, gain: 0.12 });
    tone(voice, { frequency: [[0, 90], [0.2, 45]], start: 0.5, decay: 0.2, gain: 0.5 });
  },
  poof: (voice) => {
    noise(voice, { filter: "lowpass", q: 0.7, frequency: [[0, 2000], [0.47, 250]], attack: 0.02, decay: 0.45, gain: 0.8 });
    noise(voice, { filter: "bandpass", frequency: [[0, 600], [0.4, 300]], attack: 0.05, decay: 0.35, gain: 0.3 });
  },
  howl: (voice) => {
    const low = rand(320, 360);
    const high = rand(540, 620);
    const length = rand(1.8, 2.4);
    tone(voice, {
      type: "triangle",
      frequency: [[0, low], [0.35, high], [length * 0.65, high * 1.04], [length, low * 1.2]],
      vibrato: [5, 25],
      formants: [700, 1100],
      q: 1.5,
      attack: 0.25,
      hold: length * 0.5,
      decay: length * 0.5,
      gain: 0.7,
    });
    noise(voice, { filter: "bandpass", frequency: 900, attack: 0.25, hold: length * 0.5, decay: length * 0.5, gain: 0.05 });
  },
  // Orcs: deep, rough voices; the club whooshes and thuds.
  roar: (voice) => {
    const length = rand(0.6, 0.9);
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, rand(90, 110)], [0.15, rand(130, 150)], [length, rand(70, 85)]],
      rough: [rand(28, 36), 0.7],
      formants: VOWELS[0],
      q: 3,
      attack: 0.05,
      decay: length,
      gain: 0.9,
    });
    noise(voice, { filter: "bandpass", q: 1.5, frequency: 500, rough: [30, 0.6], attack: 0.05, decay: length, gain: 0.3 });
  },
  heave: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 85], [0.4, 110]],
      rough: [22, 0.6],
      formants: VOWEL_O,
      attack: 0.08,
      decay: 0.4,
      gain: 0.7,
    });
    noise(voice, { filter: "bandpass", q: 1.2, frequency: [[0, 300], [0.4, 900]], attack: 0.2, decay: 0.2, gain: 0.3 });
  },
  bellow: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 140], [0.25, 80]],
      rough: [30, 0.6],
      formants: VOWELS[0],
      attack: 0.02,
      decay: 0.3,
      gain: 0.8,
    });
    noise(voice, { filter: "bandpass", q: 1, frequency: [[0, 1600], [0.25, 300]], attack: 0.03, decay: 0.25, gain: 0.7 });
  },
  // A low, rhythmic grumble: three or four syllables of a war chant.
  chant: (voice) => {
    let start = 0;
    for (let i = randInt(3, 4); i > 0; i--) {
      const length = rand(0.18, 0.28);
      tone(voice, {
        type: "sawtooth",
        frequency: [[0, rand(75, 95)], [length, rand(65, 80)]],
        rough: [20, 0.4],
        formants: VOWELS[randInt(0, VOWELS.length - 1)],
        q: 4,
        start,
        attack: 0.03,
        decay: length,
        gain: 0.7,
      });
      start += length + rand(0.08, 0.16);
    }
  },
  clubHit: (voice) => {
    tone(voice, { frequency: [[0, 120], [0.3, 40]], attack: 0.002, decay: 0.3, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: [[0, 1400], [0.2, 200]], decay: 0.2, gain: 0.9 });
    noise(voice, { filter: "bandpass", q: 3, frequency: 2200, decay: 0.04, gain: 0.4 });
  },
  orcHurt: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 130], [0.2, 95]],
      rough: [30, 0.5],
      formants: VOWEL_O,
      attack: 0.01,
      decay: 0.22,
      gain: 0.8,
    });
  },
  orcDeath: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 140], [0.2, 160], [1, 55]],
      rough: [18, 0.6],
      formants: VOWELS[0],
      attack: 0.03,
      decay: 1,
      gain: 0.8,
    });
    tone(voice, { frequency: [[0, 80], [0.3, 35]], start: 0.7, decay: 0.3, gain: 0.8 });
    noise(voice, { filter: "lowpass", frequency: 500, start: 0.7, decay: 0.25, gain: 0.6 });
  },
  // Goblins: shrill, nasal and quick.
  cackle: (voice) => {
    let start = 0;
    for (let i = randInt(4, 6); i > 0; i--) {
      const frequency = rand(520, 640);
      tone(voice, {
        type: "sawtooth",
        frequency: [[0, frequency], [0.07, frequency * 0.85]],
        formants: VOWELS[1],
        q: 6,
        start,
        attack: 0.005,
        decay: 0.07,
        gain: 0.6,
      });
      start += rand(0.08, 0.11);
    }
  },
  hiss: (voice) => {
    noise(voice, { filter: "highpass", q: 1, frequency: 3500, attack: 0.08, decay: 0.3, gain: 0.5 });
    tone(voice, { type: "sawtooth", frequency: 420, rough: [40, 0.5], formants: VOWELS[2], attack: 0.08, decay: 0.3, gain: 0.25 });
  },
  screech: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 700], [0.06, 1100], [0.25, 800]],
      vibrato: [25, 50],
      formants: VOWELS[1],
      q: 5,
      attack: 0.01,
      decay: 0.25,
      gain: 0.6,
    });
  },
  giggle: (voice) => {
    let start = 0;
    const base = rand(600, 720);
    for (let i = 0; i < 5; i++) {
      const frequency = base * 2 ** (-i / 12);
      tone(voice, { type: "triangle", frequency: [[0, frequency], [0.08, frequency * 1.1]], start, decay: 0.08, gain: 0.5 });
      start += 0.11;
    }
  },
  stab: (voice) => {
    noise(voice, { filter: "bandpass", q: 4, frequency: 3200, attack: 0.001, decay: 0.04, gain: 0.9 });
    tone(voice, { frequency: [[0, 260], [0.08, 110]], decay: 0.08, gain: 0.6 });
  },
  goblinHurt: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 900], [0.15, 650]],
      formants: VOWELS[2],
      q: 6,
      attack: 0.005,
      decay: 0.15,
      gain: 0.6,
    });
  },
  goblinDeath: (voice) => {
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, 950], [0.1, 1150], [0.6, 380]],
      vibrato: [9, 70],
      formants: VOWELS[1],
      q: 5,
      attack: 0.01,
      decay: 0.6,
      gain: 0.6,
    });
    tone(voice, { frequency: [[0, 120], [0.15, 60]], start: 0.45, decay: 0.15, gain: 0.5 });
  },
  // Golems: stone grinding on stone, a rumble from deep inside, the ground shaking under the slam.
  rumble: (voice) => {
    const length = rand(0.9, 1.3);
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, rand(45, 55)], [length * 0.4, rand(60, 70)], [length, rand(38, 45)]],
      rough: [rand(12, 18), 0.8],
      formants: VOWEL_O,
      q: 2,
      attack: 0.2,
      decay: length,
      gain: 0.9,
    });
    noise(voice, { filter: "lowpass", q: 1.5, frequency: 260, rough: [9, 0.9], attack: 0.2, decay: length, gain: 0.6 });
  },
  grind: (voice) => {
    noise(voice, { filter: "bandpass", q: 2.5, frequency: [[0, 500], [0.8, 900]], rough: [26, 0.9], attack: 0.15, decay: 0.7, gain: 0.7 });
    tone(voice, { type: "sawtooth", frequency: [[0, 60], [0.8, 80]], rough: [20, 0.7], attack: 0.15, decay: 0.7, gain: 0.35 });
  },
  quake: (voice) => {
    tone(voice, { frequency: [[0, 90], [0.6, 28]], attack: 0.003, decay: 0.6, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: [[0, 1600], [0.5, 120]], attack: 0.003, decay: 0.55, gain: 1 });
    // Pebbles rattling down after the blow.
    for (let i = 0; i < 4; i++) {
      noise(voice, { filter: "bandpass", q: 4, frequency: rand(1500, 3000), start: 0.15 + i * rand(0.05, 0.09), decay: 0.03, gain: 0.25 });
    }
  },
  crack: (voice) => {
    noise(voice, { filter: "bandpass", q: 3, frequency: rand(1600, 2400), attack: 0.001, decay: 0.05, gain: 0.9 });
    tone(voice, { frequency: [[0, 160], [0.12, 70]], decay: 0.12, gain: 0.6 });
  },
  crumble: (voice) => {
    tone(voice, { frequency: [[0, 70], [1.1, 30]], rough: [8, 0.6], attack: 0.05, decay: 1.1, gain: 0.8 });
    noise(voice, { filter: "lowpass", frequency: [[0, 900], [1.2, 200]], rough: [14, 0.8], attack: 0.05, decay: 1.2, gain: 0.8 });
    for (let i = 0; i < 7; i++) {
      noise(voice, { filter: "bandpass", q: 3, frequency: rand(700, 2200), start: rand(0.1, 1.2), decay: 0.05, gain: 0.35 });
    }
  },
  // Magic: a crackling whoosh of fire, its burst, a rising shimmer of healing, a dull fizzle, a soft page turn.
  fireballCast: (voice) => {
    noise(voice, { filter: "bandpass", q: 1.2, frequency: [[0, 300], [0.35, 1800]], attack: 0.05, decay: 0.35, gain: 0.9 });
    noise(voice, { filter: "highpass", frequency: 2500, rough: [45, 0.9], attack: 0.05, decay: 0.3, gain: 0.3 }); // crackle
    tone(voice, { frequency: [[0, 120], [0.3, 220]], attack: 0.05, decay: 0.3, gain: 0.35 });
  },
  fireballBlast: (voice) => {
    tone(voice, { frequency: [[0, 110], [0.5, 35]], attack: 0.003, decay: 0.5, gain: 1 });
    noise(voice, { filter: "lowpass", frequency: [[0, 3000], [0.6, 250]], attack: 0.003, decay: 0.6, gain: 1 });
    noise(voice, { filter: "highpass", frequency: 3000, rough: [35, 0.9], start: 0.05, attack: 0.02, decay: 0.5, gain: 0.25 }); // flames
  },
  healCast: (voice) => {
    for (const [frequency, start] of [[784, 0], [988, 0.08], [1175, 0.16], [1568, 0.24]] as const) {
      tone(voice, { frequency, start, vibrato: [6, 15], attack: 0.02, decay: 0.7, gain: 0.25 });
      tone(voice, { type: "triangle", frequency: frequency * 2, start, attack: 0.02, decay: 0.4, gain: 0.06 });
    }
    noise(voice, { filter: "bandpass", q: 2, frequency: [[0, 2000], [0.8, 6000]], attack: 0.2, decay: 0.6, gain: 0.12 });
  },
  fizzle: (voice) => {
    tone(voice, { type: "triangle", frequency: [[0, 330], [0.25, 180]], attack: 0.01, decay: 0.25, gain: 0.5 });
    noise(voice, { filter: "bandpass", q: 1.5, frequency: [[0, 1500], [0.25, 500]], decay: 0.2, gain: 0.3 });
  },
  spellSwitch: (voice) => {
    noise(voice, { filter: "bandpass", q: 1, frequency: [[0, 1500], [0.15, 3000]], attack: 0.02, decay: 0.12, gain: 0.3 });
    tone(voice, { frequency: 1175, start: 0.05, attack: 0.003, decay: 0.3, gain: 0.3 });
  },
  // Gateways: a rising swirl of wind and a deep hum when pulled in, a glassy shimmer when thrown out.
  warp: (voice) => {
    noise(voice, { filter: "bandpass", q: 2, frequency: [[0, 200], [1.3, 3000]], attack: 0.6, hold: 0.4, decay: 0.4, gain: 1 });
    tone(voice, { frequency: [[0, 55], [1.4, 110]], vibrato: [6, 30], attack: 0.3, hold: 0.7, decay: 0.4, gain: 0.6 });
    tone(voice, { type: "triangle", frequency: [[0, 220], [1.4, 880]], vibrato: [11, 40], attack: 0.5, hold: 0.5, decay: 0.4, gain: 0.15 });
  },
  arrive: (voice) => {
    noise(voice, { filter: "bandpass", q: 1.5, frequency: [[0, 2500], [0.8, 400]], attack: 0.02, decay: 0.8, gain: 0.6 });
    for (const [frequency, start] of [[1047, 0], [1319, 0.06], [1568, 0.12], [2093, 0.18]] as const) {
      tone(voice, { frequency, start, attack: 0.003, decay: 0.6, gain: 0.25 });
    }
  },
  // Merchant: gibberish syllables, like a voice heard from afar.
  greet: (voice) => babble(voice, 3, 4, 0),
  talk: (voice) => babble(voice, randInt(5, 8), 0, 0),
  thanks: (voice) => babble(voice, 3, 5, 0.25),
  // A potion drunk: three gulps, then a little sparkle.
  potion: (voice) => {
    for (const start of [0, 0.16, 0.32]) {
      tone(voice, { frequency: [[0, 180], [0.1, 420]], start, attack: 0.01, decay: 0.1, gain: 0.45 });
      noise(voice, { filter: "lowpass", frequency: 700, start, attack: 0.01, decay: 0.08, gain: 0.25 });
    }
    tone(voice, { frequency: 1568, start: 0.5, vibrato: [7, 20], attack: 0.01, decay: 0.5, gain: 0.18 });
    tone(voice, { frequency: 2093, start: 0.58, attack: 0.01, decay: 0.4, gain: 0.12 });
  },
  coins: (voice) => {
    const notes = [2093, 2637, 3136, 2794];
    let start = 0;
    for (let i = randInt(4, 6); i > 0; i--) {
      const frequency = notes[randInt(0, notes.length - 1)];
      tone(voice, { frequency, start, attack: 0.002, decay: 0.25, gain: 0.35 });
      // Inharmonic partial: metal, not glass.
      tone(voice, { frequency: frequency * 2.76, start, attack: 0.002, decay: 0.12, gain: 0.12 });
      start += rand(0.04, 0.09);
    }
  },
  gem: (voice) => {
    tone(voice, { frequency: 1320, attack: 0.003, decay: 0.4, gain: 0.6 });
    tone(voice, { frequency: 2640, start: 0.03, attack: 0.003, decay: 0.3, gain: 0.25 });
    tone(voice, { type: "triangle", frequency: 1980, start: 0.06, attack: 0.003, decay: 0.25, gain: 0.15 });
  },
  pelt: (voice) => {
    noise(voice, { filter: "lowpass", frequency: 900, attack: 0.01, decay: 0.12, gain: 0.6 });
    tone(voice, { frequency: [[0, 220], [0.1, 330]], decay: 0.1, gain: 0.3 });
  },
  // Orb weapons: the chakram whirs off and lands back in the hand, the rune hammer's shockwave hums, frost crackles.
  chakramThrow: (voice) => {
    noise(voice, { filter: "bandpass", q: 3, frequency: [[0, 900], [0.5, 1600]], rough: [28, 0.9], attack: 0.03, decay: 0.5, gain: 0.8 });
    tone(voice, { type: "triangle", frequency: [[0, 520], [0.5, 640]], vibrato: [28, 60], attack: 0.03, decay: 0.45, gain: 0.12 });
  },
  chakramCatch: (voice) => {
    noise(voice, { filter: "bandpass", q: 2, frequency: 2200, decay: 0.05, gain: 0.5 });
    tone(voice, { frequency: [[0, 1400], [0.3, 1380]], attack: 0.003, decay: 0.35, gain: 0.12 });
    tone(voice, { frequency: [[0, 160], [0.1, 110]], decay: 0.1, gain: 0.4 });
  },
  runeBurst: (voice) => {
    tone(voice, { frequency: [[0, 100], [0.5, 40]], attack: 0.003, decay: 0.5, gain: 0.9 });
    noise(voice, { filter: "lowpass", frequency: [[0, 1400], [0.4, 200]], decay: 0.4, gain: 0.7 });
    tone(voice, { type: "triangle", frequency: [[0, 440], [0.7, 880]], vibrato: [9, 30], attack: 0.02, decay: 0.7, gain: 0.2 });
    tone(voice, { frequency: [[0, 660], [0.7, 1320]], start: 0.05, attack: 0.02, decay: 0.6, gain: 0.12 });
  },
  frost: (voice) => {
    noise(voice, { filter: "highpass", frequency: 4000, rough: [40, 0.8], attack: 0.005, decay: 0.25, gain: 0.4 });
    tone(voice, { frequency: 2349, attack: 0.002, decay: 0.3, gain: 0.15 });
    tone(voice, { frequency: 3136, start: 0.04, attack: 0.002, decay: 0.25, gain: 0.1 });
  },
  // A monster orb: a hollow, glassy chime with a low hum of the soul inside.
  orb: (voice) => {
    tone(voice, { frequency: [[0, 880], [0.4, 900]], vibrato: [7, 25], attack: 0.005, decay: 0.45, gain: 0.45 });
    tone(voice, { frequency: 1318, start: 0.05, attack: 0.005, decay: 0.35, gain: 0.2 });
    tone(voice, { type: "triangle", frequency: [[0, 165], [0.3, 220]], attack: 0.02, decay: 0.3, gain: 0.2 });
  },
};

function wolfBark(voice: Voice, start: number): void {
  tone(voice, {
    type: "sawtooth",
    frequency: [[0, 260], [0.14, 170]],
    rough: [40, 0.4],
    formants: Math.random() < 0.5 ? VOWELS[0] : VOWEL_O,
    start,
    attack: 0.01,
    decay: 0.14,
    gain: 0.9,
  });
  noise(voice, { filter: "bandpass", frequency: 900, start, attack: 0.005, decay: 0.08, gain: 0.3 });
}

/**
 * `syllables` short vowels around the merchant's voice, each with a chance of a consonant click.
 * `rise`: semitones climbed from the first syllable to the last (questions, cheerful thanks); `delay` in seconds.
 */
function babble(voice: Voice, syllables: number, rise: number, delay: number): void {
  let start = delay;
  for (let i = 0; i < syllables; i++) {
    const length = rand(0.06, 0.11) * (i === syllables - 1 ? 1.6 : 1);
    const step = syllables > 1 ? (i / (syllables - 1)) * rise : 0;
    const frequency = MERCHANT_VOICE * 2 ** ((rand(-3, 3) + step) / 12);
    tone(voice, {
      type: "sawtooth",
      frequency: [[0, frequency], [length, frequency * rand(0.92, 1.06)]],
      formants: VOWELS[randInt(0, VOWELS.length - 1)],
      q: 7,
      start,
      attack: 0.012,
      decay: length,
      gain: 0.5,
    });
    if (Math.random() < 0.5) noise(voice, { filter: "highpass", frequency: 3000, start, decay: 0.02, gain: 0.25 });
    start += length + rand(0.02, 0.05);
  }
}

function tone(voice: Voice, layer: ToneLayer): void {
  const { context } = voice;
  const { gain, start, stop } = envelope(voice, layer);
  let input: AudioNode = gain;
  if (layer.formants) input = formants(context, input, layer.formants, layer.q ?? 6);
  if (layer.rough) input = flutter(context, input, layer.rough, start, stop);

  const oscillator = context.createOscillator();
  oscillator.type = layer.type ?? "sine";
  glide(oscillator.frequency, layer.frequency, start, voice.pitch);
  if (layer.vibrato) {
    const [rate, cents] = layer.vibrato;
    const lfo = context.createOscillator();
    lfo.frequency.value = rate;
    const depth = context.createGain();
    depth.gain.value = cents;
    lfo.connect(depth).connect(oscillator.detune);
    lfo.start(start);
    lfo.stop(stop);
  }
  oscillator.connect(input);
  oscillator.start(start);
  oscillator.stop(stop);
}

function noise(voice: Voice, layer: NoiseLayer): void {
  const { context } = voice;
  const { gain, start, stop } = envelope(voice, layer);
  let input: AudioNode = gain;
  if (layer.rough) input = flutter(context, input, layer.rough, start, stop);

  const filter = context.createBiquadFilter();
  filter.type = layer.filter;
  filter.Q.value = layer.q ?? 1;
  glide(filter.frequency, layer.frequency, start, voice.pitch);
  filter.connect(input);
  const source = context.createBufferSource();
  source.buffer = voice.noise;
  source.loop = true;
  source.connect(filter);
  // A random offset into the shared noise: no two hisses are the same.
  source.start(start, Math.random() * voice.noise.duration);
  source.stop(stop);
}

/** Gain node connected to the voice's output, shaped attack → hold → exponential decay. */
function envelope(voice: Voice, layer: Envelope): { gain: GainNode; start: number; stop: number } {
  const start = voice.time + (layer.start ?? 0);
  const attack = layer.attack ?? 0.005;
  const sustainEnd = start + attack + (layer.hold ?? 0);
  const stop = sustainEnd + layer.decay;
  const gain = voice.context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(layer.gain, start + attack);
  gain.gain.setValueAtTime(layer.gain, sustainEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, stop);
  gain.connect(voice.output);
  voice.end = Math.max(voice.end, stop - voice.time);
  return { gain, start, stop };
}

function glide(param: AudioParam, contour: Contour, start: number, scale: number): void {
  if (typeof contour === "number") {
    param.setValueAtTime(contour * scale, start);
    return;
  }
  param.setValueAtTime(contour[0][1] * scale, start + contour[0][0]);
  for (let i = 1; i < contour.length; i++) {
    param.exponentialRampToValueAtTime(contour[i][1] * scale, start + contour[i][0]);
  }
}

/** Parallel band-passes into `to`; returns their common input. */
function formants(context: BaseAudioContext, to: AudioNode, centers: readonly number[], q: number): AudioNode {
  const input = context.createGain();
  input.gain.value = FORMANT_MAKEUP;
  for (const center of centers) {
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = center;
    band.Q.value = q;
    input.connect(band).connect(to);
  }
  return input;
}

/** Amplitude modulation in front of `to`; returns its input. */
function flutter(
  context: BaseAudioContext,
  to: AudioNode,
  [rate, depth]: readonly [number, number],
  start: number,
  stop: number,
): AudioNode {
  const modulated = context.createGain();
  modulated.gain.value = 1 - depth / 2;
  const lfo = context.createOscillator();
  lfo.frequency.value = rate * rand(0.85, 1.15);
  const amount = context.createGain();
  amount.gain.value = depth / 2;
  lfo.connect(amount).connect(modulated.gain);
  lfo.start(start);
  lfo.stop(stop);
  modulated.connect(to);
  return modulated;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}
