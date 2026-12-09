import type * as THREE from "three";
import type { Disposable, Updatable } from "./types";

/**
 * A self-contained screen of the game (level, menu, cutscene...).
 * The engine updates and renders exactly one active GameScene at a time.
 */
export interface GameScene extends Updatable, Disposable {
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  resize(width: number, height: number): void;
}
