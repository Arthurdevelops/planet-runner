/** Source of uniform numbers in [0, 1), like `Math.random`. */
export type Random = () => number;

/** Seeded generator (mulberry32): the same seed always yields the same sequence. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh unsigned 32-bit seed. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 4294967296);
}

/** Uniform float in [min, max) drawn from `random`. */
export function randFloat(random: Random, min: number, max: number): number {
  return min + random() * (max - min);
}
