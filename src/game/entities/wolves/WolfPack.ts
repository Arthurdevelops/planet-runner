import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { FrameContext, Updatable } from "@/core/types";
import { randomDirectionAwayFrom } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";
import { Wolf, type Prey, type WolfTerrain } from "./Wolf";
import { createWolfParts } from "./WolfRig";

/** Spawns the wolves away from the prey, keeps them from overlapping and emits `player:hit` on bites. */
export class WolfPack implements Updatable {
  readonly group = new THREE.Group();
  private readonly wolves: Wolf[] = [];
  private readonly offset = new THREE.Vector3();

  constructor(
    terrain: WolfTerrain,
    private readonly prey: Prey,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.wolves,
  ) {
    const parts = createWolfParts(config);
    const avoid = prey.position.clone().normalize();
    const direction = new THREE.Vector3();
    for (let i = 0; i < config.count; i++) {
      const wolf = new Wolf(randomDirectionAwayFrom(avoid, config.spawnClearance, direction), parts, terrain, config);
      this.wolves.push(wolf);
      this.group.add(wolf.object);
    }
  }

  update({ dt }: FrameContext): void {
    this.separate();
    for (const wolf of this.wolves) {
      if (wolf.update(dt, this.prey)) {
        this.events.emit("player:hit", { damage: this.config.damage, from: wolf.position.clone() });
      }
    }
  }

  /** Pushes overlapping wolves apart; each wolf snaps back onto the surface in its own update. */
  private separate(): void {
    const minDistance = this.config.colliderRadius * 2;
    for (let i = 0; i < this.wolves.length; i++) {
      for (let j = i + 1; j < this.wolves.length; j++) {
        const a = this.wolves[i].position;
        const b = this.wolves[j].position;
        const distance = this.offset.copy(a).sub(b).length();
        if (distance >= minDistance || distance < 1e-6) continue;
        this.offset.multiplyScalar((minDistance - distance) / (2 * distance));
        a.add(this.offset);
        b.sub(this.offset);
      }
    }
  }
}
