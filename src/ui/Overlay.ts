import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PerformanceSource } from "@/core/PerformanceMonitor";
import type { Disposable } from "@/core/types";
import type { GameEventBus, PanelId } from "@/game/events/GameEvents";
import { ActionBar } from "./ActionBar";
import { BossBar } from "./BossBar";
import { HealthBar } from "./HealthBar";
import { Hud } from "./Hud";
import { ManaBar } from "./ManaBar";
import { LevelBar } from "./LevelBar";
import { LootFeed } from "./LootFeed";
import { CharacterPanel } from "./panels/CharacterPanel";
import { InventoryPanel } from "./panels/InventoryPanel";
import { DIGIT_KEYS, type Panel } from "./panels/Panel";
import { ShopPanel } from "./panels/ShopPanel";
import { PauseMenu } from "./PauseMenu";
import { PerformancePanel } from "./PerformancePanel";
import { ScreenButtons } from "./ScreenButtons";
import { ScreenEffects } from "./ScreenEffects";
import { SpellSlot } from "./SpellSlot";
import { ThrowGauge } from "./ThrowGauge";
import { Toast } from "./Toast";

/**
 * UI composition root: builds every widget, binds the UI shortcuts and keeps at most one panel open
 * ("panel:changed" tells the game when the character must hold still, and who the player talks to).
 * The merchant's stall only opens next to the merchant, and closes when the player walks away.
 */
export class Overlay implements Disposable {
  private readonly screenEffects: ScreenEffects;
  private readonly health: HealthBar;
  private readonly mana: ManaBar;
  private readonly level: LevelBar;
  private readonly hud: Hud;
  private readonly screenButtons: ScreenButtons;
  private readonly spellSlot: SpellSlot;
  private readonly actionBar: ActionBar;
  private readonly toast: Toast;
  private readonly lootFeed: LootFeed;
  private readonly panels: Readonly<Record<PanelId, Panel>>;
  private readonly throwGauge: ThrowGauge;
  private readonly bossBar: BossBar;
  private readonly performance: PerformancePanel;
  private readonly pauseMenu: PauseMenu;
  private active: PanelId | null = null;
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
    this.mana = new ManaBar(container, events);
    this.level = new LevelBar(container, events, controls);
    this.hud = new Hud(container, events);
    this.bossBar = new BossBar(container, events);
    this.screenButtons = new ScreenButtons(container, events);
    this.spellSlot = new SpellSlot(container, events, controls);
    this.panels = {
      shop: new ShopPanel(container, events, close, { vendor: "shop", title: "Boutique", shortcut: controls.shop }),
      merchant: new ShopPanel(container, events, close, {
        vendor: "merchant",
        title: "Marchand d'armes",
        shortcut: controls.trade,
      }),
      inventory: new InventoryPanel(container, events, close, controls),
      character: new CharacterPanel(container, events, close, controls),
    };
    this.throwGauge = new ThrowGauge(container, events);
    this.toast = new Toast(container, events);
    this.lootFeed = new LootFeed(container, events);
    this.actionBar = new ActionBar(container, events, controls);
    this.performance = new PerformancePanel(container, performance, controls.performance);
    // Mounted last so it covers everything, HUD included.
    this.pauseMenu = new PauseMenu(container, events, controls);

    this.unbindKeys = [
      keyboard.onPress(controls.shop, () => this.toggle("shop")),
      keyboard.onPress(controls.inventory, () => this.toggle("inventory")),
      keyboard.onPress(controls.character, () => this.toggle("character")),
      keyboard.onPress(controls.trade, () => {
        if (this.canTrade) this.toggle("merchant");
      }),
      keyboard.onPress(controls.close, () => this.back()),
      // Held down: the character stays put until the key goes up.
      keyboard.onPress(controls.anchor, () => events.emit("anchor:requested", { anchored: true })),
      keyboard.onRelease(controls.anchor, () => events.emit("anchor:requested", { anchored: false })),
      keyboard.onPress(controls.sound, () => events.emit("sound:toggle-requested", {})),
      keyboard.onShortcut(controls.performance, () => this.performance.toggle()),
      // Physical digit keys, so AZERTY layouts work without Shift.
      ...Array.from({ length: DIGIT_KEYS }, (_, index) =>
        keyboard.onPress(`Digit${index + 1}`, () => {
          if (this.active) this.panels[this.active].activate(index);
        }),
      ),
    ];
    this.unsubscribers = [
      events.on("pause:changed", ({ paused }) => (this.paused = paused)),
      events.on("merchant:changed", ({ canTrade }) => {
        this.canTrade = canTrade;
        if (!canTrade && this.active === "merchant") this.show(null);
      }),
    ];
  }

  dispose(): void {
    for (const unbind of this.unbindKeys) unbind();
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.screenEffects.dispose();
    this.health.dispose();
    this.mana.dispose();
    this.level.dispose();
    this.hud.dispose();
    this.bossBar.dispose();
    this.screenButtons.dispose();
    this.spellSlot.dispose();
    this.actionBar.dispose();
    this.toast.dispose();
    this.lootFeed.dispose();
    for (const panel of Object.values(this.panels)) panel.dispose();
    this.throwGauge.dispose();
    this.performance.dispose();
    this.pauseMenu.dispose();
  }

  /** Escape: closes the open panel first, otherwise pauses or resumes the game. */
  private back(): void {
    if (this.active) this.show(null);
    else this.events.emit("pause:requested", { paused: !this.paused });
  }

  private toggle(panel: PanelId): void {
    this.show(this.active === panel ? null : panel);
  }

  private show(panel: PanelId | null): void {
    if (panel === this.active) return;
    if (this.active) this.panels[this.active].setOpen(false);
    this.active = panel;
    if (panel) this.panels[panel].setOpen(true);
    this.actionBar.setPanelOpen(panel !== null);
    this.events.emit("panel:changed", { panel });
  }
}
