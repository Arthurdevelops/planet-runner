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
import { ThrowGauge } from "./ThrowGauge";
import { Toast } from "./Toast";

/**
 * UI composition root: builds every widget, binds the UI shortcuts and keeps at most one panel open
 * ("panel:changed" tells the game when the character must hold still).
 * The merchant's stall only opens next to the merchant, and closes when the player walks away.
 */
export class Overlay implements Disposable {
  private readonly screenEffects: ScreenEffects;
  private readonly health: HealthBar;
  private readonly hud: Hud;
  private readonly actionBar: ActionBar;
  private readonly toast: Toast;
  private readonly shop: ShopPanel;
  private readonly merchant: ShopPanel;
  private readonly inventory: InventoryPanel;
  private readonly throwGauge: ThrowGauge;
  private readonly performance: PerformancePanel;
  private readonly pauseMenu: PauseMenu;
  private active: Panel | null = null;
  private paused = false;
  private canTrade = false;
  private readonly unbindKeys: (() => void)[];
  private readonly unsubscribers: (() => void)[];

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
    this.shop = new ShopPanel(container, events, close, { vendor: "shop", title: "Boutique", shortcut: controls.shop });
    this.merchant = new ShopPanel(container, events, close, {
      vendor: "merchant",
      title: "Marchand d'armes",
      shortcut: controls.trade,
    });
    this.inventory = new InventoryPanel(container, events, close, controls);
    this.throwGauge = new ThrowGauge(container, events);
    this.toast = new Toast(container, events);
    this.actionBar = new ActionBar(container, events, controls);
    this.performance = new PerformancePanel(container, performance, controls.performance);
    // Mounted last so it covers everything, HUD included.
    this.pauseMenu = new PauseMenu(container, events, controls);

    this.unbindKeys = [
      keyboard.onPress(controls.shop, () => this.toggle(this.shop)),
      keyboard.onPress(controls.inventory, () => this.toggle(this.inventory)),
      keyboard.onPress(controls.trade, () => {
        if (this.canTrade) this.toggle(this.merchant);
      }),
      keyboard.onPress(controls.close, () => this.back()),
      keyboard.onPress(controls.anchor, () => events.emit("anchor:toggle-requested", {})),
      keyboard.onPress(controls.music, () => events.emit("music:toggle-requested", {})),
      keyboard.onShortcut(controls.performance, () => this.performance.toggle()),
      // Physical digit keys, so AZERTY layouts work without Shift.
      ...ITEM_IDS.map((_, index) => keyboard.onPress(`Digit${index + 1}`, () => this.active?.activate(index))),
    ];
    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => (this.paused = paused)),
      events.on("merchant:changed", ({ canTrade }) => {
        this.canTrade = canTrade;
        if (!canTrade && this.active === this.merchant) this.show(null);
      }),
    ];
  }

  dispose(): void {
    for (const unbind of this.unbindKeys) unbind();
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.screenEffects.dispose();
    this.health.dispose();
    this.hud.dispose();
    this.actionBar.dispose();
    this.toast.dispose();
    this.shop.dispose();
    this.merchant.dispose();
    this.inventory.dispose();
    this.throwGauge.dispose();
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
    const wasOpen = this.active !== null;
    this.active?.setOpen(false);
    this.active = panel;
    panel?.setOpen(true);
    this.actionBar.setPanelOpen(panel !== null);
    if (wasOpen !== (panel !== null)) this.events.emit("panel:changed", { open: panel !== null });
  }
}
