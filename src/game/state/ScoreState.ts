import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";

/** Session score. Reacts to gameplay events and publishes `score:changed`. */
export class ScoreState implements Disposable {
  private value = 0;
  private readonly unsubscribe: () => void;

  constructor(private readonly events: GameEventBus) {
    this.unsubscribe = events.on("gem:collected", () => this.add(1));
  }

  get current(): number {
    return this.value;
  }

  add(points: number): void {
    this.value += points;
    this.events.emit("score:changed", { score: this.value });
  }

  reset(): void {
    this.value = 0;
    this.events.emit("score:changed", { score: 0 });
  }

  dispose(): void {
    this.unsubscribe();
  }
}
