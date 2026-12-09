import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { GameScene } from "@/core/GameScene";
import type { PointerInput } from "@/core/input/PointerInput";
import type { FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { FollowCamera } from "@/game/camera/FollowCamera";
import { GemField } from "@/game/entities/collectibles/GemField";
import { Player } from "@/game/entities/player/Player";
import type { GameEventBus } from "@/game/events/GameEvents";
import { PointerTargeting } from "@/game/systems/PointerTargeting";
import { Lighting } from "@/game/world/environment/Lighting";
import { createStarfield } from "@/game/world/environment/Starfield";
import { Planet } from "@/game/world/planet/Planet";

export interface PlanetSceneDeps {
  input: PointerInput;
  events: GameEventBus;
}

/** Composition root of the planet level: builds the world, wires dependencies, orders updates. */
export class PlanetScene implements GameScene {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  /** Run in this exact order every frame: input → simulation → camera → effects. */
  private readonly systems: Updatable[];

  constructor({ input, events }: PlanetSceneDeps) {
    const { world, camera: cameraConfig } = GAME_CONFIG;
    this.scene.background = new THREE.Color(world.background);
    this.scene.fog = new THREE.Fog(world.background, world.fogNear, world.fogFar);
    this.camera = new THREE.PerspectiveCamera(cameraConfig.fov, 1, cameraConfig.near, cameraConfig.far);

    const planet = new Planet();
    const player = new Player(planet);
    const followCamera = new FollowCamera(this.camera, player);
    const targeting = new PointerTargeting(input, this.camera, planet.ground, player);
    const gems = new GemField(planet.radius, player, events);
    const lighting = new Lighting(player, followCamera);

    this.scene.add(
      planet.group,
      player.object,
      gems.group,
      targeting.marker,
      lighting.group,
      createStarfield(),
    );

    this.systems = [targeting, player, followCamera, gems, lighting];
  }

  update(frame: FrameContext): void {
    for (const system of this.systems) system.update(frame);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    disposeObject3D(this.scene);
    this.scene.clear();
  }
}
