import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { GameEventBus, SleepReason } from "@/game/events/GameEvents";
import { ITEMS } from "@/game/items/catalog";

/** Character able to fall asleep. */
export interface Sleeper {
  readonly position: THREE.Vector3;
  readonly colliderRadius: number;
  /** `hidden`: asleep out of sight (inside a tent). */
  sleep(hidden: boolean): void;
  wake(): void;
}

/**
 * Sleeping, the only way to recover health: in a tent on key press (out of sight, full heal),
 * or on the spot when the player faints. Tents are learnt from `item:placed` (or `addTent` for a saved game).
 * Emits `sleep:changed`, `sleep:started` and `sleep:finished`; HealthState does the healing.
 */
export class Sleep implements Updatable, Disposable {
  private readonly tents: THREE.Vector3[] = [];
  private reason: SleepReason | null = null;
  private timer = 0;
  private canSleep: boolean | null = null;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly sleeper: Sleeper,
    keyboard: KeyboardInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.sleep,
    controls = GAME_CONFIG.controls,
  ) {
    this.unsubscribers = [
      events.on("item:placed", ({ itemId, position }) => {
        if (itemId === "tent") this.addTent(position);
      }),
      events.on("player:fainted", () => this.start("faint", config.faintDuration)),
      keyboard.onPress(controls.sleep, () => {
        if (this.canSleep) this.start("tent", config.tentDuration);
      }),
    ];
  }

  update({ dt }: FrameContext): void {
    if (this.reason) {
      this.timer -= dt;
      if (this.timer <= 0) this.finish(this.reason);
      return;
    }
    this.setCanSleep(this.isNearTent());
  }

  addTent(position: THREE.Vector3): void {
    this.tents.push(position);
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private start(reason: SleepReason, duration: number): void {
    if (this.reason) return;
    this.reason = reason;
    this.timer = duration;
    this.setCanSleep(false);
    this.sleeper.sleep(reason === "tent");
    this.events.emit("sleep:started", { reason, duration });
  }

  private finish(reason: SleepReason): void {
    this.reason = null;
    this.sleeper.wake();
    this.events.emit("sleep:finished", { reason });
  }

  private isNearTent(): boolean {
    const reach = ITEMS.tent.footprint + this.sleeper.colliderRadius + this.config.tentReach;
    for (const tent of this.tents) {
      if (tent.distanceTo(this.sleeper.position) < reach) return true;
    }
    return false;
  }

  private setCanSleep(canSleep: boolean): void {
    if (canSleep === this.canSleep) return;
    this.canSleep = canSleep;
    this.events.emit("sleep:changed", { canSleep });
  }
}
