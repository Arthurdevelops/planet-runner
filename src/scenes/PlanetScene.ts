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
import { CombatEffects } from "@/game/combat/CombatEffects";
import { SpearThrow, type ThrownItemStore } from "@/game/combat/SpearThrow";
import { SwordCombat } from "@/game/combat/SwordCombat";
import { GemField } from "@/game/entities/collectibles/GemField";
import { PeltDrops } from "@/game/entities/collectibles/PeltDrops";
import { Merchant } from "@/game/entities/merchant/Merchant";
import { Player } from "@/game/entities/player/Player";
import { WolfPack } from "@/game/entities/wolves/WolfPack";
import type { GameEventBus } from "@/game/events/GameEvents";
import { createAmbientOcclusion } from "@/game/rendering/ambientOcclusion";
import type { WorldSave } from "@/game/save/SaveData";
import { ItemPlacement, type HeldItemStore } from "@/game/systems/ItemPlacement";
import { PointerTargeting } from "@/game/systems/PointerTargeting";
import { Sleep } from "@/game/systems/Sleep";
import { Lighting } from "@/game/world/environment/Lighting";
import { createStarfield } from "@/game/world/environment/Starfield";
import { Planet } from "@/game/world/planet/Planet";
import { randomSeed } from "@/math/random";

export interface PlanetSceneDeps {
  pointer: PointerInput;
  keyboard: KeyboardInput;
  events: GameEventBus;
  inventory: HeldItemStore & ThrownItemStore;
  sounds: SoundPlayer;
  /** The level of a saved game to resume, or null for a new planet. */
  saved: WorldSave | null;
}

/** Composition root of the planet level: builds the world, wires dependencies, orders updates. */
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

  constructor({ pointer, keyboard, events, inventory, sounds, saved }: PlanetSceneDeps) {
    const { world, camera: cameraConfig } = GAME_CONFIG;
    const fog = new THREE.Fog(world.background);
    this.scene.background = new THREE.Color(world.background);
    this.scene.fog = fog;
    this.camera = new THREE.PerspectiveCamera(cameraConfig.fov, 1, cameraConfig.near, cameraConfig.far);

    const planet = new Planet(saved?.seed ?? randomSeed());
    const player = new Player(planet);
    // Before anything that reads where the player stands: the camera snaps to it, wolves spawn away from it.
    if (saved) {
      const { position, forward } = saved.player;
      player.placeAt(new THREE.Vector3().fromArray(position), new THREE.Vector3().fromArray(forward));
    }
    const followCamera = new FollowCamera(this.camera, player, fog, keyboard);
    const targeting = new PointerTargeting(pointer, this.camera, planet.ground, player, events);
    const placement = new ItemPlacement(player, inventory, planet, keyboard, events);
    const wolves = new WolfPack(planet, player, events);
    const combatEffects = new CombatEffects(player.object, events);
    const combat = new SwordCombat(player, wolves, combatEffects, followCamera, inventory, keyboard, pointer, events);
    const spear = new SpearThrow(player, wolves, combatEffects, followCamera, inventory, planet, keyboard, pointer, events);
    const merchant = new Merchant(planet, player, events);
    const sleep = new Sleep(player, keyboard, events);
    const gems = new GemField(planet.radius, player, events);
    const pelts = new PeltDrops(planet.radius, player, events);
    const lighting = new Lighting(player, followCamera);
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
      player.object,
      merchant.object,
      placement.group,
      spear.group,
      wolves.group,
      combatEffects.group,
      gems.group,
      pelts.group,
      targeting.marker,
      lighting.group,
      createStarfield(),
    );

    this.systems = [
      targeting,
      player,
      placement,
      combat,
      spear,
      wolves,
      merchant,
      sleep,
      followCamera,
      gems,
      pelts,
      combatEffects,
      soundDirector,
      lighting,
    ];

    const ambientOcclusion = createAmbientOcclusion(this.scene, this.camera);
    this.effects = [ambientOcclusion];
    this.disposables = [
      targeting,
      followCamera,
      placement,
      combat,
      spear,
      merchant,
      combatEffects,
      wolves,
      sleep,
      pelts,
      soundDirector,
      ambientOcclusion,
    ];
  }

  /** Where the level stands, for a saved game. */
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
