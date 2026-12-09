import type * as THREE from "three";
import type { EventBus } from "@/core/EventBus";

/** Catalog of every gameplay event: name → payload. Add new events here. */
export type GameEvents = {
  "gem:collected": { position: THREE.Vector3 };
  "score:changed": { score: number };
};

export type GameEventBus = EventBus<GameEvents>;
