import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PerformanceSource } from "@/core/PerformanceMonitor";
import type { Disposable } from "@/core/types";
import type { GameEventBus, PanelId } from "@/game/events/GameEvents";
import type { Vendor } from "@/game/items/catalog";
import { ActionBar } from "./ActionBar";
import { BossBar } from "./BossBar";
import { HealthBar } from "./HealthBar";
import { Hud } from "./Hud";
import { ManaBar } from "./ManaBar";
import { LevelBar } from "./LevelBar";
import { LootFeed } from "./LootFeed";
import { AppearancePanel } from "./panels/AppearancePanel";
import { CharacterPanel } from "./panels/CharacterPanel";
import { InventoryPanel } from "./panels/InventoryPanel";
import { LorePanel } from "./panels/LorePanel";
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
 * A merchant's stall only opens next to that merchant (the trade key opens the stall of the last one met), and
 * closes when the player walks away; the same key reads the Stele of the Ancients at its foot. A metamorphosis potion opens the new looks (`appearance:edit-started`),
 * closed once they are chosen.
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
  /** The merchants the player stands at, the last one met last. */
  private trading: Vendor[] = [];
  /** The player stands at the foot of the Stele of the Ancients. */
  private reading = false;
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
      weapons: new ShopPanel(container, events, close, {
        vendor: "weapons",
        title: GAME_CONFIG.merchants.weapons.label,
        shortcut: controls.trade,
      }),
      provisions: new ShopPanel(container, events, close, {
        vendor: "provisions",
        title: GAME_CONFIG.merchants.provisions.label,
        shortcut: controls.trade,
      }),
      inventory: new InventoryPanel(container, events, close, controls),
      character: new CharacterPanel(container, events, close, controls),
      appearance: new AppearancePanel(container, events, close),
      lore: new LorePanel(container, close, controls),
    };
    this.throwGauge = new ThrowGauge(container, events);
    this.toast = new Toast(container, events);
    this.lootFeed = new LootFeed(container, events);
    this.actionBar = new ActionBar(container, events, controls);
    this.performance = new PerformancePanel(container, performance, controls.performance);
    // Mounted last so it covers everything, HUD included.
    this.pauseMenu = new PauseMenu(container, events, controls);

    this.unbindKeys = [
      keyboard.onPress(controls.inventory, () => this.toggle("inventory")),
      keyboard.onPress(controls.character, () => this.toggle("character")),
      keyboard.onPress(controls.trade, () => {
        const vendor = this.trading.at(-1);
        if (vendor) this.toggle(vendor);
        else if (this.reading) this.toggle("lore");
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
      events.on("merchant:changed", ({ vendor, canTrade }) => {
        this.trading = this.trading.filter((other) => other !== vendor);
        if (canTrade) this.trading.push(vendor);
        else if (this.active === vendor) this.show(null);
      }),
      events.on("lore:changed", ({ canRead }) => {
        this.reading = canRead;
        if (!canRead && this.active === "lore") this.show(null);
      }),
      events.on("appearance:edit-started", () => this.show("appearance")),
      events.on("appearance:changed", () => {
        if (this.active === "appearance") this.show(null);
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
