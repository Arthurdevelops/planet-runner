import type * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";

/** The sword's moves: forehand slash, backhand slash, then one of two finishers. */
export type SwingMove = keyof typeof GAME_CONFIG.sword.moves;

/**
 * Timeline of every swing, as fractions of its duration: windup until `windupEnd`,
 * the blade sweeps until `strikeEnd` (it connects at `hit`), then the arm recovers.
 * Shared by the gameplay (hit timing), the character pose and the blade trail.
 */
export const SWING_PHASES = { windupEnd: 0.28, hit: 0.42, strikeEnd: 0.58 } as const;

/** Combo order: two alternating slashes, then a finisher picked at random. */
const OPENERS: readonly SwingMove[] = ["slash", "backslash"];
const FINISHERS: readonly SwingMove[] = ["overhead", "spin"];

/** Move played at `step` (0-based) of a combo, or null once the combo is over. */
export function comboMove(step: number): SwingMove | null {
  if (step < OPENERS.length) return OPENERS[step];
  if (step === OPENERS.length) return FINISHERS[Math.floor(Math.random() * FINISHERS.length)];
  return null;
}

/** A melee sweep: what lies within `reach` of `origin` and `arc` radians of `forward` is struck. */
export interface Strike {
  readonly origin: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly reach: number;
  /** Half-angle of the sweep; π strikes all around. */
  readonly arc: number;
  readonly damage: number;
}
