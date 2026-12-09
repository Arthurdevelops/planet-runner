import { GAME_CONFIG } from "@/config/game.config";
import { Engine } from "@/core/Engine";
import { EventBus } from "@/core/EventBus";
import { PointerInput } from "@/core/input/PointerInput";
import type { Disposable } from "@/core/types";
import { PlanetScene } from "@/scenes/PlanetScene";
import { Hud } from "@/ui/Hud";
import type { GameEvents } from "@/game/events/GameEvents";
import { ScoreState } from "@/game/state/ScoreState";

export interface GameMounts {
  /** Element that receives the WebGL canvas. */
  viewport: HTMLElement;
  /** Element that receives DOM UI overlays. */
  ui: HTMLElement;
}

/** Application root: owns the long-lived services shared by every scene. */
export class Game implements Disposable {
  readonly events = new EventBus<GameEvents>();
  private readonly engine: Engine;
  private readonly input: PointerInput;
  private readonly score: ScoreState;
  private readonly hud: Hud;

  constructor(mounts: GameMounts) {
    this.engine = new Engine({ container: mounts.viewport, ...GAME_CONFIG.engine });
    this.input = new PointerInput(this.engine.canvas);
    this.score = new ScoreState(this.events);
    this.hud = new Hud(mounts.ui, this.events);
  }

  start(): void {
    this.engine.setScene(new PlanetScene({ input: this.input, events: this.events }));
    this.engine.start();
  }

  dispose(): void {
    this.engine.dispose();
    this.hud.dispose();
    this.score.dispose();
    this.input.dispose();
    this.events.clear();
  }
}
