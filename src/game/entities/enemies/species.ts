import { GAME_CONFIG } from "@/config/game.config";
import type { EnemyKind } from "@/game/events/GameEvents";
import type { ResourceId, WalletEntry } from "@/game/items/resources";
import type { EnemyRig, EnemySettings } from "./Enemy";
import { createGolemParts, GolemRig } from "./GolemRig";
import { createGreenskinParts, GreenskinRig, type GreenskinKind } from "./GreenskinRig";
import { createWolfParts, WolfRig, type WolfKind } from "./WolfRig";

/** An enemy kind ready to spawn: its tuning, its loot and a rig factory sharing one set of parts. */
export interface Species {
  readonly kind: EnemyKind;
  readonly config: EnemySettings;
  /** [min, max] of each currency or resource always dropped when slain. */
  readonly loot: Readonly<Partial<Record<WalletEntry, readonly [number, number]>>>;
  /** Chance that each resource drops too (one at most), before the player's luck. */
  readonly drops: Readonly<Partial<Record<ResourceId, number>>>;
  createRig(): EnemyRig;
  /** Releases the shared parts: they may be out of the graph if every enemy of the kind is waiting to respawn. */
  dispose(): void;
}

/** How each kind is built: geometries and materials are created once and shared by its instances. */
const FACTORIES: Readonly<Record<EnemyKind, () => Species>> = {
  wolf: () => createWolfSpecies("wolf"),
  warg: () => createWolfSpecies("warg"),
  orc: () => createGreenskinSpecies("orc"),
  goblin: () => createGreenskinSpecies("goblin"),
  warlord: () => createGreenskinSpecies("warlord"),
  warchief: () => createGreenskinSpecies("warchief"),
  troll: () => createGreenskinSpecies("troll"),
  golem: () => {
    const config = GAME_CONFIG.enemies.golem;
    const parts = createGolemParts(config);
    return {
      kind: "golem",
      config,
      loot: config.loot,
      drops: config.drops,
      createRig: () => new GolemRig(parts),
      dispose: () => disposeParts(parts),
    };
  },
};

export function createSpecies(kind: EnemyKind): Species {
  return FACTORIES[kind]();
}

function createWolfSpecies(kind: WolfKind): Species {
  const config = GAME_CONFIG.enemies[kind];
  const parts = createWolfParts(kind, config);
  return {
    kind,
    config,
    loot: config.loot,
    drops: config.drops,
    createRig: () => new WolfRig(parts),
    dispose: () => disposeParts(parts),
  };
}

function createGreenskinSpecies(kind: GreenskinKind): Species {
  const config = GAME_CONFIG.enemies[kind];
  const parts = createGreenskinParts(kind, config);
  return {
    kind,
    config,
    loot: config.loot,
    drops: config.drops,
    createRig: () => new GreenskinRig(parts),
    dispose: () => disposeParts(parts),
  };
}

/** Disposes every geometry and material of a set of parts (other fields: kind, scale, missing parts). */
function disposeParts(parts: object): void {
  for (const resource of Object.values(parts)) {
    if (resource && typeof resource === "object" && "dispose" in resource) resource.dispose();
  }
}
