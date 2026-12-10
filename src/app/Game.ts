import { GAME_CONFIG } from "@/config/game.config";
import { Engine } from "@/core/Engine";
import { EventBus } from "@/core/EventBus";
import { KeyboardInput } from "@/core/input/KeyboardInput";
import { PointerInput } from "@/core/input/PointerInput";
import type { Disposable } from "@/core/types";
import { PlanetScene } from "@/scenes/PlanetScene";
import { Overlay } from "@/ui/Overlay";
import { AmbientMusic } from "@/game/audio/AmbientMusic";
import { SoundEffects } from "@/game/audio/SoundEffects";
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
  private readonly music: AmbientMusic;
  private readonly sounds: SoundEffects;
  private readonly unsubscribe: () => void;
  private paused = false;

  constructor(mounts: GameMounts) {
    this.engine = new Engine({ container: mounts.viewport, ...GAME_CONFIG.engine });
    this.pointer = new PointerInput(this.engine.canvas);
    this.keyboard = new KeyboardInput();
    this.wallet = new WalletState(this.events);
    this.inventory = new InventoryState(this.events);
    this.health = new HealthState(this.events);
    this.shop = new Shop(this.events, this.wallet, this.inventory);
    this.overlay = new Overlay(mounts.ui, this.events, this.keyboard, this.engine);
    this.music = new AmbientMusic(this.events);
    this.sounds = new SoundEffects(this.events);
    this.unsubscribe = this.events.on("pause:requested", ({ paused }) => this.setPaused(paused));
    // Audio may only start after a user gesture; unlock() is a no-op once the audio runs.
    window.addEventListener("pointerdown", this.unlockAudio);
    window.addEventListener("keydown", this.unlockAudio);
  }

  start(): void {
    this.engine.setScene(
      new PlanetScene({
        pointer: this.pointer,
        keyboard: this.keyboard,
        events: this.events,
        inventory: this.inventory,
        sounds: this.sounds,
      }),
    );
    this.engine.start();
  }

  dispose(): void {
    window.removeEventListener("pointerdown", this.unlockAudio);
    window.removeEventListener("keydown", this.unlockAudio);
    this.unsubscribe();
    this.music.dispose();
    this.sounds.dispose();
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

  /**
   * Pausing stops the frame loop (the frozen frame stays on screen) and mutes every shortcut
   * but the pause key, so no gameplay action can run between two frames.
   */
  private setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) {
      this.engine.stop();
      this.keyboard.lock([GAME_CONFIG.controls.close, GAME_CONFIG.controls.music]);
    } else {
      this.keyboard.unlock();
      this.engine.start();
    }
    this.events.emit("pause:changed", { paused });
  }

  private readonly unlockAudio = (): void => {
    this.music.unlock();
    this.sounds.unlock();
  };
}
