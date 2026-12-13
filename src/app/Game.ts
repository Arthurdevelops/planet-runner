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
import type { GameEvents, WorldId } from "@/game/events/GameEvents";
import { Consumables } from "@/game/consumables/Consumables";
import { Shop } from "@/game/shop/Shop";
import { CharacterState } from "@/game/state/CharacterState";
import { HealthState } from "@/game/state/HealthState";
import { InventoryState } from "@/game/state/InventoryState";
import { MagicState } from "@/game/state/MagicState";
import { WalletState } from "@/game/state/WalletState";
import { SAVE_VERSION, type SaveData, type WorldSave } from "@/game/save/SaveData";
import { lookOf, type Appearance, type Profile } from "@/game/character/appearance";
import type { SaveRoster } from "./SaveRoster";

/** The character played: its id in the roster, its name and looks. */
export interface PlayedCharacter {
  readonly id: string;
  readonly profile: Profile;
}

export interface GameMounts {
  /** Element that receives the WebGL canvas. */
  viewport: HTMLElement;
  /** Element that receives DOM UI overlays. */
  ui: HTMLElement;
}

/**
 * Application root: owns the long-lived services shared by every scene, and the planets.
 * It keeps every planet visited (`worlds`) so that going back through a gateway finds it as it was left,
 * and swaps the planet scene when the player goes through one (`travel:requested`). It owns the character's
 * profile too: a metamorphosis potion changes its looks (`appearance:changed`), and the planet is rebuilt around
 * the new figurine.
 */
export class Game implements Disposable {
  readonly events = new EventBus<GameEvents>();
  private readonly engine: Engine;
  private readonly pointer: PointerInput;
  private readonly keyboard: KeyboardInput;
  private readonly wallet: WalletState;
  private readonly inventory: InventoryState;
  private readonly health: HealthState;
  private readonly magic: MagicState;
  private readonly progression: CharacterState;
  private readonly shop: Shop;
  private readonly consumables: Consumables;
  private readonly overlay: Overlay;
  private readonly music: AmbientMusic;
  private readonly sounds: SoundEffects;

  private scene: PlanetScene | null = null;
  /** The planet the player is on, and every planet visited, as last left. */
  private world: WorldId = "home";
  private worlds: Partial<Record<WorldId, WorldSave>> = {};
  private traveling = false;
  private readonly unsubscribers: (() => void)[];
  private paused = false;
  /** Every sound of the game (music and effects) is off. */
  private muted = false;
  /** The character's name and looks (a metamorphosis potion changes the looks). */
  private profile: Profile;

  /**
   * @param character who is played: their saved game is resumed, or a new game starts (and is saved at once)
   * @param roster where every character's game is saved
   * @param onQuit called once the player asked to go back to the start screen (the game saved first)
   */
  constructor(
    mounts: GameMounts,
    private readonly character: PlayedCharacter,
    private readonly roster: SaveRoster,
    private readonly onQuit: () => void,
  ) {
    this.profile = character.profile;
    this.engine = new Engine({ container: mounts.viewport, ...GAME_CONFIG.engine });
    this.pointer = new PointerInput(this.engine.canvas);
    this.keyboard = new KeyboardInput();
    this.wallet = new WalletState(this.events);
    this.inventory = new InventoryState(this.events);
    this.health = new HealthState(this.events);
    this.magic = new MagicState(this.events);
    this.progression = new CharacterState(this.events);
    this.shop = new Shop(this.events, this.wallet, this.inventory);
    this.consumables = new Consumables(this.events, this.inventory, this.health, this.magic, this.progression, {
      reshape: (appearance) => this.reshape(appearance),
    });
    this.overlay = new Overlay(mounts.ui, this.events, this.keyboard, this.engine);
    this.music = new AmbientMusic(this.events);
    this.sounds = new SoundEffects(this.events);
    this.unsubscribers = [
      this.events.on("pause:requested", ({ paused }) => this.setPaused(paused)),
      this.events.on("sound:toggle-requested", () => {
        this.muted = !this.muted;
        this.events.emit("sound:changed", { muted: this.muted });
      }),
      this.events.on("save:requested", () => this.save()),
      this.events.on("quit:requested", () => {
        this.save();
        // After the event: the game is torn down by its owner.
        queueMicrotask(this.onQuit);
      }),
      this.events.on("travel:requested", ({ destination }) => this.travel(destination)),
    ];
    // Audio may only start after a user gesture; unlock() is a no-op once the audio runs.
    window.addEventListener("pointerdown", this.unlockAudio);
    window.addEventListener("keydown", this.unlockAudio);
  }

  /** Resumes the saved game if there is one; the UI exists by now, so restored states reach it. */
  start(): void {
    const saved = this.roster.load(this.character.id);
    // States first: the scene's systems read the held item when they are built.
    if (saved) this.restore(saved);
    else this.progression.publish();
    this.events.emit("appearance:changed", { appearance: this.profile.appearance });
    this.enter(saved?.world ?? this.world, null);
    this.engine.start();
    // A new character joins the roster right away.
    if (!saved) this.save();
  }

  dispose(): void {
    window.removeEventListener("pointerdown", this.unlockAudio);
    window.removeEventListener("keydown", this.unlockAudio);
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.music.dispose();
    this.sounds.dispose();
    this.engine.dispose();
    this.overlay.dispose();
    this.shop.dispose();
    this.consumables.dispose();
    this.inventory.dispose();
    this.health.dispose();
    this.magic.dispose();
    this.progression.dispose();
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
      this.keyboard.lock([GAME_CONFIG.controls.close, GAME_CONFIG.controls.sound]);
    } else {
      this.keyboard.unlock();
      this.engine.start();
    }
    this.events.emit("pause:changed", { paused });
  }

  /** Builds the scene of `world` as it was left; `arrival`: the planet the player comes from, through a gateway. */
  private enter(world: WorldId, arrival: WorldId | null): void {
    this.world = world;
    this.scene = new PlanetScene({
      pointer: this.pointer,
      keyboard: this.keyboard,
      events: this.events,
      inventory: this.inventory,
      health: this.health,
      magic: this.magic,
      power: this.progression,
      fortune: this.progression,
      perks: this.progression,
      sounds: this.sounds,
      world,
      saved: this.worlds[world] ?? null,
      arrival,
      progress: this.progression,
      look: lookOf(this.profile.appearance),
    });
    this.engine.setScene(this.scene);
    this.events.emit("world:changed", { world, arrived: arrival !== null });
  }

  /**
   * The gateway asks for travel in the middle of a frame: the scene is swapped once the frame is over,
   * not while its systems are still updating. The planet left behind is kept as it is.
   */
  private travel(destination: WorldId): void {
    if (this.traveling) return;
    this.traveling = true;
    queueMicrotask(() => {
      this.traveling = false;
      const from = this.world;
      if (this.scene) this.worlds[from] = this.scene.snapshot();
      this.enter(destination, from);
    });
  }

  /**
   * New looks: the figurine is rebuilt with the whole planet, as it was left (enemies, gems and loot respawn),
   * once the current frame is over; then the game is saved.
   */
  private reshape(appearance: Appearance): void {
    this.profile = { ...this.profile, appearance };
    this.events.emit("appearance:changed", { appearance });
    queueMicrotask(() => {
      if (!this.scene) return;
      this.worlds[this.world] = this.scene.snapshot();
      this.enter(this.world, null);
      this.save();
    });
  }

  private save(): void {
    if (!this.scene) return;
    const saved = this.roster.save(this.character.id, {
      version: SAVE_VERSION,
      profile: this.profile,
      savedAt: Date.now(),
      wallet: this.wallet.snapshot(),
      inventory: this.inventory.snapshot(),
      health: this.health.current,
      magic: this.magic.snapshot(),
      character: this.progression.snapshot(),
      world: this.world,
      worlds: { ...this.worlds, [this.world]: this.scene.snapshot() },
    });
    this.events.emit("save:finished", { saved });
  }

  private restore({ wallet, inventory, health, magic, character, worlds }: SaveData): void {
    this.wallet.restore(wallet);
    this.progression.restore(character);
    // The outfit sets the maximum health (through the character) before the health is put back.
    this.inventory.restore(inventory);
    this.health.restore(health);
    this.magic.restore(magic);
    this.worlds = { ...worlds };
  }

  private readonly unlockAudio = (): void => {
    this.music.unlock();
    this.sounds.unlock();
  };
}
