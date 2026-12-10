import { GAME_CONFIG } from "@/config/game.config";
import type { EnemyKind } from "@/game/events/GameEvents";
import type { EnemyRig, EnemySettings } from "./Enemy";
import { createGreenskinParts, GreenskinRig } from "./GreenskinRig";
import { createWolfParts, WolfRig } from "./WolfRig";

/** An enemy kind ready to spawn: its tuning, its loot and a rig factory sharing one set of parts. */
export interface Species {
  readonly kind: EnemyKind;
  readonly config: EnemySettings;
  /** [min, max] of each currency dropped when slain. */
  readonly loot: Readonly<Partial<Record<"gems" | "pelts", readonly [number, number]>>>;
  createRig(): EnemyRig;
  /** Releases the shared parts: they may be out of the graph if every enemy of the kind is waiting to respawn. */
  dispose(): void;
}

/** How each kind is built: geometries and materials are created once and shared by its instances. */
const FACTORIES: Readonly<Record<EnemyKind, () => Species>> = {
  wolf: () => {
    const config = GAME_CONFIG.enemies.wolf;
    const parts = createWolfParts(config);
    return {
      kind: "wolf",
      config,
      loot: config.loot,
      createRig: () => new WolfRig(parts),
      dispose: () => {
        for (const resource of Object.values(parts)) resource.dispose();
      },
    };
  },
  orc: () => createGreenskinSpecies("orc"),
  goblin: () => createGreenskinSpecies("goblin"),
};

export function createSpecies(kind: EnemyKind): Species {
  return FACTORIES[kind]();
}

function createGreenskinSpecies(kind: "orc" | "goblin"): Species {
  const config = GAME_CONFIG.enemies[kind];
  const parts = createGreenskinParts(kind, config);
  return {
    kind,
    config,
    loot: config.loot,
    createRig: () => new GreenskinRig(parts),
    dispose: () => {
      for (const resource of Object.values(parts)) {
        if (resource && typeof resource === "object" && "dispose" in resource) resource.dispose();
      }
    },
  };
}
