import { GAME_CONFIG } from "@/config/game.config";
import { Engine } from "@/core/Engine";
import { EventBus } from "@/core/EventBus";
import { KeyboardInput } from "@/core/input/KeyboardInput";
import { PointerInput } from "@/core/input/PointerInput";
import type { Disposable } from "@/core/types";
import { PlanetScene } from "@/scenes/PlanetScene";
import { Overlay } from "@/ui/Overlay";
import type { GameEvents } from "@/game/events/GameEvents";
import { Shop } from "@/game/shop/Shop";
import { HealthState } from "@/game/state/HealthState";
import { InventoryState } from "@/game/state/InventoryState";
import { WalletState } from "@/game/state/WalletState";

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
  private readonly pointer: PointerInput;
  private readonly keyboard: KeyboardInput;
  private readonly wallet: WalletState;
  private readonly inventory: InventoryState;
  private readonly health: HealthState;
  private readonly shop: Shop;
  private readonly overlay: Overlay;

  constructor(mounts: GameMounts) {
    this.engine = new Engine({ container: mounts.viewport, ...GAME_CONFIG.engine });
    this.pointer = new PointerInput(this.engine.canvas);
    this.keyboard = new KeyboardInput();
    this.wallet = new WalletState(this.events);
    this.inventory = new InventoryState(this.events);
    this.health = new HealthState(this.events);
    this.shop = new Shop(this.events, this.wallet, this.inventory);
    this.overlay = new Overlay(mounts.ui, this.events, this.keyboard, this.engine);
  }

  start(): void {
    this.engine.setScene(
      new PlanetScene({
        pointer: this.pointer,
        keyboard: this.keyboard,
        events: this.events,
        inventory: this.inventory,
      }),
    );
    this.engine.start();
  }

  dispose(): void {
    this.engine.dispose();
    this.overlay.dispose();
    this.shop.dispose();
    this.inventory.dispose();
    this.health.dispose();
    this.wallet.dispose();
    this.keyboard.dispose();
    this.pointer.dispose();
    this.events.clear();
  }
}
