import type * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";

/** The sword's moves: forehand slash, backhand slash, then one of two finishers. */
export type SwingMove = keyof typeof GAME_CONFIG.sword.moves;

/** Moves held at the end of their windup while the attack input charges them: the spear throw, the bow shot. */
export type AimMove = "throw" | "shoot";

/** Every armed move the character can play: the sword's swings, the aimed moves, and drawing a weapon from the back. */
export type ArmMove = SwingMove | AimMove | "draw";

/**
 * Timeline of every swing (and throw or shot), as fractions of its duration: windup until `windupEnd`,
 * the blade sweeps until `strikeEnd` (it connects, or the spear or arrow leaves, at `hit`), then the arm recovers.
 * Shared by the gameplay (hit timing), the character pose and the blade trail.
 */
export const SWING_PHASES = { windupEnd: 0.28, hit: 0.42, strikeEnd: 0.58 } as const;

/**
 * Move played at `step` (0-based) of `combo` (the moves of each step, one picked at random when there are several),
 * or null once the combo is over.
 */
export function comboMove(combo: readonly (readonly SwingMove[])[], step: number): SwingMove | null {
  const moves = combo[step];
  return moves ? moves[Math.floor(Math.random() * moves.length)] : null;
}

/** What a weapon does to an enemy besides the damage: stuns it, or chills it (slows it down). */
export interface HitEffects {
  /** Seconds the enemy stays stunned, even an unstoppable one. */
  readonly stun?: number;
  /** Seconds the enemy is slowed down, and to which share of its speed. */
  readonly chill?: { readonly duration: number; readonly slow: number };
}

/** A melee sweep: what lies within `reach` of `origin` and `arc` radians of `forward` is struck. */
export interface Strike {
  readonly origin: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly reach: number;
  /** Half-angle of the sweep; π strikes all around. */
  readonly arc: number;
  readonly damage: number;
  readonly effects: HitEffects;
}

/**
 * A thrown weapon or an arrow passing through: every target within `radius` of `position` (on the surface)
 * that is not yet in `struck` takes `damage` and is knocked away from `from`, then joins `struck`.
 */
export interface Pierce {
  readonly position: THREE.Vector3;
  readonly from: THREE.Vector3;
  readonly radius: number;
  readonly damage: number;
  readonly struck: Set<unknown>;
}

/** A burst (fireball): every target within `radius` of `position` (on the surface) takes `damage` and is blown away from it. */
export interface Blast {
  readonly position: THREE.Vector3;
  readonly radius: number;
  readonly damage: number;
  readonly effects?: HitEffects;
}
