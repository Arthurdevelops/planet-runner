import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PerformanceSource } from "@/core/PerformanceMonitor";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { ITEM_IDS } from "@/game/items/catalog";
import { ActionBar } from "./ActionBar";
import { HealthBar } from "./HealthBar";
import { Hud } from "./Hud";
import { InventoryPanel } from "./panels/InventoryPanel";
import type { Panel } from "./panels/Panel";
import { ShopPanel } from "./panels/ShopPanel";
import { PauseMenu } from "./PauseMenu";
import { PerformancePanel } from "./PerformancePanel";
import { ScreenEffects } from "./ScreenEffects";
import { Toast } from "./Toast";

/** UI composition root: builds every widget, binds the UI shortcuts and keeps at most one panel open. */
export class Overlay implements Disposable {
  private readonly screenEffects: ScreenEffects;
  private readonly health: HealthBar;
  private readonly hud: Hud;
  private readonly actionBar: ActionBar;
  private readonly toast: Toast;
  private readonly shop: ShopPanel;
  private readonly inventory: InventoryPanel;
  private readonly performance: PerformancePanel;
  private readonly pauseMenu: PauseMenu;
  private active: Panel | null = null;
  private paused = false;
  private readonly unbindKeys: (() => void)[];
  private readonly unsubscribe: () => void;

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    keyboard: KeyboardInput,
    performance: PerformanceSource,
    controls = GAME_CONFIG.controls,
  ) {
    const close = () => this.show(null);
    // Mounted first so the full-screen layers stay below the HUD.
    this.screenEffects = new ScreenEffects(container, events);
    this.health = new HealthBar(container, events);
    this.hud = new Hud(container, events);
    this.shop = new ShopPanel(container, events, close, controls);
    this.inventory = new InventoryPanel(container, events, close, controls);
    this.toast = new Toast(container, events);
    this.actionBar = new ActionBar(container, events, controls);
    this.performance = new PerformancePanel(container, performance, controls.performance);
    // Mounted last so it covers everything, HUD included.
    this.pauseMenu = new PauseMenu(container, events, controls);

    this.unbindKeys = [
      keyboard.onPress(controls.shop, () => this.toggle(this.shop)),
      keyboard.onPress(controls.inventory, () => this.toggle(this.inventory)),
      keyboard.onPress(controls.close, () => this.back()),
      keyboard.onPress(controls.music, () => events.emit("music:toggle-requested", {})),
      keyboard.onShortcut(controls.performance, () => this.performance.toggle()),
      // Physical digit keys, so AZERTY layouts work without Shift.
      ...ITEM_IDS.map((_, index) => keyboard.onPress(`Digit${index + 1}`, () => this.active?.activate(index))),
    ];
    this.unsubscribe = events.on("pause:changed", ({ paused }) => (this.paused = paused));
  }

  dispose(): void {
    for (const unbind of this.unbindKeys) unbind();
    this.unsubscribe();
    this.screenEffects.dispose();
    this.health.dispose();
    this.hud.dispose();
    this.actionBar.dispose();
    this.toast.dispose();
    this.shop.dispose();
    this.inventory.dispose();
    this.performance.dispose();
    this.pauseMenu.dispose();
  }

  /** Escape: closes the open panel first, otherwise pauses or resumes the game. */
  private back(): void {
    if (this.active) this.show(null);
    else this.events.emit("pause:requested", { paused: !this.paused });
  }

  private toggle(panel: Panel): void {
    this.show(this.active === panel ? null : panel);
  }

  private show(panel: Panel | null): void {
    this.active?.setOpen(false);
    this.active = panel;
    panel?.setOpen(true);
    this.actionBar.setPanelOpen(panel !== null);
  }
}
