import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { GameScene } from "@/core/GameScene";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { SoundDirector } from "@/game/audio/SoundDirector";
import type { SoundPlayer } from "@/game/audio/SoundEffects";
import { FollowCamera } from "@/game/camera/FollowCamera";
import { BowShot } from "@/game/combat/BowShot";
import { ChakramThrow } from "@/game/combat/ChakramThrow";
import { CombatEffects } from "@/game/combat/CombatEffects";
import { SpearThrow, type ThrownItemStore } from "@/game/combat/SpearThrow";
import { SwordCombat } from "@/game/combat/SwordCombat";
import { GemField } from "@/game/entities/collectibles/GemField";
import { LootDrops } from "@/game/entities/collectibles/LootDrops";
import { Horde } from "@/game/entities/enemies/Horde";
import { Fireballs } from "@/game/magic/Fireballs";
import { MagicEffects } from "@/game/magic/MagicEffects";
import { Spellcasting, type SpellStore, type Vitals } from "@/game/magic/Spellcasting";
import type { CharacterLook } from "@/game/character/appearance";
import type { CombatPower, Fortune, Perks } from "@/game/character/stats";
import { Merchant } from "@/game/entities/merchant/Merchant";
import { Player } from "@/game/entities/player/Player";
import type { GameEventBus, WorldId } from "@/game/events/GameEvents";
import type { Vendor } from "@/game/items/catalog";
import { createAmbientOcclusion } from "@/game/rendering/ambientOcclusion";
import type { WorldSave } from "@/game/save/SaveData";
import { Gear, type GearStore } from "@/game/systems/Gear";
import { ItemPlacement, type HeldItemStore } from "@/game/systems/ItemPlacement";
import { PointerTargeting } from "@/game/systems/PointerTargeting";
import { Sleep } from "@/game/systems/Sleep";
import { Lighting } from "@/game/world/environment/Lighting";
import { createStarfield } from "@/game/world/environment/Starfield";
import { Arena, arenaClearing } from "@/game/world/arena/Arena";
import { Gateway, gatewayClearing, type Progress } from "@/game/world/gateway/Gateway";
import { LoreStone, loreStoneClearing } from "@/game/world/lore/LoreStone";
import { Planet } from "@/game/world/planet/Planet";
import { randomSeed } from "@/math/random";

export interface PlanetSceneDeps {
  pointer: PointerInput;
  keyboard: KeyboardInput;
  events: GameEventBus;
  inventory: HeldItemStore & ThrownItemStore & GearStore;
  /** Health, to tell whether healing is of any use. */
  health: Vitals;
  /** Mana pool and spell slot. */
  magic: SpellStore;
  /** How hard each weapon and spell hits, from the character's characteristics. */
  power: CombatPower;
  /** How likely the enemies are to drop their resources, from the character's luck. */
  fortune: Fortune;
  /** The indirect bonuses of the outfit worn (the boots'): running speed, mana regeneration, loot magnet. */
  perks: Perks;
  sounds: SoundPlayer;
  /** Which planet to build (`GAME_CONFIG.worlds`). */
  world: WorldId;
  /** The planet as it was left (saved game, or visited earlier), or null for a new planet. */
  saved: WorldSave | null;
  /** The planet the player comes from: they come out of the gateway leading back there, instead of standing where they were left. */
  arrival: WorldId | null;
  /** The character's level: some gateways only open at a level. */
  progress: Progress;
  /** How the character looks. */
  look: CharacterLook;
}

/**
 * Composition root of a planet level: builds the world `world` (its look, enemies, merchants, gateways, arena and
 * stele),
 * wires dependencies, orders updates.
 */
export class PlanetScene implements GameScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly effects: THREE.Effect[];

  /** Run in this exact order every frame: input → simulation → camera → effects. */
  private readonly systems: Updatable[];
  /** Objects holding listeners, subscriptions or GPU resources outside the graph, released with the scene. */
  private readonly disposables: Disposable[];
  private readonly planet: Planet;
  private readonly player: Player;
  private readonly placement: ItemPlacement;

  constructor({ pointer, keyboard, events, inventory, health, magic, power, fortune, perks, sounds, world: worldId, saved, arrival, progress, look }: PlanetSceneDeps) {
    const { camera: cameraConfig } = GAME_CONFIG;
    const world = GAME_CONFIG.worlds[worldId];
    const fog = new THREE.Fog(world.background);
    this.scene.background = new THREE.Color(world.background);
    this.scene.fog = fog;
    this.camera = new THREE.PerspectiveCamera(cameraConfig.fov, 1, cameraConfig.near, cameraConfig.far);

    const clearings = world.gateways.map((settings) => gatewayClearing(settings, world.radius));
    if (world.arena) clearings.push(arenaClearing(world.arena, world.radius));
    if (world.loreStone) clearings.push(loreStoneClearing(world.loreStone, world.radius));
    const planet = new Planet(saved?.seed ?? randomSeed(), world, clearings);
    const player = new Player(planet, look, perks);
    const gateways = world.gateways.map((settings) => new Gateway(settings, planet, player, this.camera, events, progress));
    const arena = world.arena ? new Arena(world.arena, planet, events) : null;
    const loreStone = world.loreStone ? new LoreStone(world.loreStone, planet, player, events) : null;
    // Before anything that reads where the player stands: the camera snaps to it, enemies spawn away from it.
    if (arrival) (gateways.find((gateway) => gateway.destination === arrival) ?? gateways[0]).receive();
    else if (saved) {
      const { position, forward } = saved.player;
      player.placeAt(new THREE.Vector3().fromArray(position), new THREE.Vector3().fromArray(forward));
    }
    const followCamera = new FollowCamera(this.camera, player, fog, keyboard);
    const targeting = new PointerTargeting(pointer, this.camera, planet.ground, player, events);
    const placement = new ItemPlacement(player, inventory, planet, keyboard, events);
    const gear = new Gear(player, inventory, keyboard, pointer, events);
    const horde = new Horde(planet, player, events, world.enemies, fortune, arena);
    const combatEffects = new CombatEffects(player.object, events);
    const combat = new SwordCombat(player, horde, combatEffects, followCamera, inventory, power, keyboard, pointer, events);
    const spear = new SpearThrow(player, horde, combatEffects, followCamera, inventory, planet, power, keyboard, pointer, events);
    const bow = new BowShot(player, horde, followCamera, inventory, planet, power, keyboard, pointer, events);
    const chakram = new ChakramThrow(player, horde, followCamera, inventory, planet, power, keyboard, pointer, events);
    const magicEffects = new MagicEffects();
    const fireballs = new Fireballs(horde, planet, magicEffects, followCamera, events);
    const spellcasting = new Spellcasting(player, magic, health, fireballs, magicEffects, inventory, power, perks, keyboard, pointer, events);
    // Only on the planets where merchants roam.
    const merchants = (world.merchants as readonly Vendor[]).map((vendor) => new Merchant(planet, player, events, vendor));
    const sleep = new Sleep(player, keyboard, events);
    const gems = new GemField(planet.radius, player, events, world.gems);
    const loot = new LootDrops(planet.radius, player, events, perks);
    const lighting = new Lighting(player, followCamera, world.lighting);
    const soundDirector = new SoundDirector(sounds, player, this.camera, events);
    if (saved) {
      placement.restore(saved.placed);
      for (const { itemId, position } of saved.placed) {
        if (itemId === "tent") sleep.addTent(new THREE.Vector3().fromArray(position));
      }
    }
    this.planet = planet;
    this.player = player;
    this.placement = placement;

    this.scene.add(
      planet.group,
      ...gateways.map((gateway) => gateway.object),
      player.object,
      placement.group,
      spear.group,
      bow.group,
      chakram.group,
      fireballs.group,
      horde.group,
      combatEffects.group,
      magicEffects.group,
      gems.group,
      loot.group,
      targeting.marker,
      lighting.group,
      createStarfield(world.starColor),
    );
    for (const merchant of merchants) this.scene.add(merchant.object);
    if (arena) this.scene.add(arena.object);
    if (loreStone) this.scene.add(loreStone.object);

    this.systems = [
      targeting,
      player,
      ...gateways,
      ...(arena ? [arena] : []),
      ...(loreStone ? [loreStone] : []),
      placement,
      gear,
      combat,
      spear,
      bow,
      chakram,
      spellcasting,
      fireballs,
      horde,
      ...merchants,
      sleep,
      followCamera,
      gems,
      loot,
      combatEffects,
      magicEffects,
      soundDirector,
      lighting,
    ];

    const ambientOcclusion = createAmbientOcclusion(this.scene, this.camera);
    this.effects = [ambientOcclusion];
    this.disposables = [
      targeting,
      followCamera,
      placement,
      gear,
      combat,
      spear,
      bow,
      chakram,
      spellcasting,
      ...merchants,
      combatEffects,
      horde,
      ...(arena ? [arena] : []),
      ...(loreStone ? [loreStone] : []),
      sleep,
      loot,
      soundDirector,
      ambientOcclusion,
    ];
  }

  /** Where the planet stands, for a saved game (or for coming back to it later). */
  snapshot(): WorldSave {
    const { position: p, forward: f } = this.player;
    return {
      seed: this.planet.seed,
      player: { position: [p.x, p.y, p.z], forward: [f.x, f.y, f.z] },
      placed: this.placement.snapshot(),
    };
  }

  update(frame: FrameContext): void {
    for (const system of this.systems) system.update(frame);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    for (const disposable of this.disposables) disposable.dispose();
    disposeObject3D(this.scene);
    this.scene.clear();
  }
}
