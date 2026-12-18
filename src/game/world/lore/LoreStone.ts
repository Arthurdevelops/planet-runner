import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import type { Clearing, Obstacle } from "../planet/Planet";

/** Where a planet's stele stands (`GAME_CONFIG.worlds.*.loreStone`). */
export interface LoreStoneSettings {
  /** Radians from the spawn point (the north pole)... */
  readonly angle: number;
  /** ...turned this many radians around it, from +Z. */
  readonly heading: number;
}

/** Who reads the stele (the player). */
export interface Reader {
  readonly position: THREE.Vector3;
  /** A sleeping reader cannot read. */
  readonly asleep: boolean;
}

/** The planet the stele stands on: the rock becomes an obstacle. */
export interface LoreStoneGround {
  readonly radius: number;
  addObstacle(obstacle: Obstacle): void;
}

type LoreStoneConfig = typeof GAME_CONFIG.loreStone;

/** Carved headings of the tablet, from top to bottom (the panel tells the whole of each). */
const CARVED_LINES = ["Niveaux", "Caractéristiques", "Consommables", "Habitants", "Portails"];
/** Height of the floating crystal above the top of the rock. */
const CRYSTAL_LIFT = 1.1;

/** Unit direction of the stele on the planet. */
function loreStoneDirection({ angle, heading }: LoreStoneSettings, target = new THREE.Vector3()): THREE.Vector3 {
  return target.set(Math.sin(angle) * Math.sin(heading), Math.cos(angle), Math.sin(angle) * Math.cos(heading));
}

/** The area kept free of trees and rocks around the stele. */
export function loreStoneClearing(settings: LoreStoneSettings, planetRadius: number, config = GAME_CONFIG.loreStone): Clearing {
  return { direction: loreStoneDirection(settings), angle: config.clearance / planetRadius };
}

/**
 * The Stele of the Ancients: a huge mossy rock facing the spawn point, a pale tablet set in its front with glowing
 * carved headings, and a crystal floating above it so it can be spotted from afar. It blocks the way. When the
 * reader stands at its foot it emits `lore:changed` (the UI offers to read it, and opens what it says).
 */
export class LoreStone implements Updatable, Disposable {
  readonly object = new THREE.Group();
  /** Center of the rock's foot, on the surface (world space). */
  readonly position = new THREE.Vector3();
  private readonly crystal: THREE.Mesh;
  private readonly runes: THREE.MeshStandardMaterial;
  private canRead: boolean | null = null;

  constructor(
    settings: LoreStoneSettings,
    ground: LoreStoneGround,
    private readonly reader: Reader,
    private readonly events: GameEventBus,
    private readonly config: LoreStoneConfig = GAME_CONFIG.loreStone,
  ) {
    const up = loreStoneDirection(settings);
    this.position.copy(up).multiplyScalar(ground.radius);
    // Facing the spawn point, like the gateways.
    const { angle, heading } = settings;
    const front = new THREE.Vector3(-Math.cos(angle) * Math.sin(heading), Math.sin(angle), -Math.cos(angle) * Math.cos(heading));
    const side = new THREE.Vector3().crossVectors(up, front);
    this.object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, front));
    this.object.position.copy(this.position);
    ground.addObstacle({ position: this.position.clone(), radius: config.colliderRadius });

    const rock = new THREE.Mesh(createRockGeometry(config), createClayMaterial({ color: config.stoneColor }));
    rock.castShadow = true;
    rock.receiveShadow = true;

    const { tablet, runes } = createTablet(config);
    this.runes = runes;

    this.crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0).scale(0.8, 1.4, 0.8),
      createClayMaterial({
        color: config.crystalColor,
        roughness: 0.2,
        clearcoat: 1,
        emissive: config.crystalColor,
        emissiveIntensity: 0.8,
      }),
    );
    this.crystal.position.y = config.height + CRYSTAL_LIFT;
    this.crystal.castShadow = true;

    this.object.add(rock, tablet, createMoss(config), createFootStones(config), this.crystal);
  }

  update({ elapsed }: FrameContext): void {
    const { config, reader } = this;
    this.crystal.position.y = config.height + CRYSTAL_LIFT + Math.sin(elapsed * 1.6) * 0.15;
    this.crystal.rotation.y = elapsed * 0.8;
    this.runes.emissiveIntensity = 0.75 + Math.sin(elapsed * 2) * 0.25;
    this.setCanRead(!reader.asleep && reader.position.distanceTo(this.position) < config.readRadius);
  }

  /** Leaving the scene stops any reading. */
  dispose(): void {
    if (this.canRead) this.setCanRead(false);
  }

  private setCanRead(canRead: boolean): void {
    if (canRead === this.canRead) return;
    this.canRead = canRead;
    this.events.emit("lore:changed", { canRead });
  }
}

/**
 * A tall lumpy monolith, narrower at the top and with a flattened front where the tablet is set; slightly sunk
 * into the ground. Local frame: +Y up, +Z front.
 */
function createRockGeometry({ width, height, depth }: LoreStoneConfig): THREE.BufferGeometry {
  let geometry: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 3);
  geometry.deleteAttribute("normal");
  geometry.deleteAttribute("uv");
  geometry = mergeVertices(geometry);
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const bump = 1 + 0.09 * Math.sin(v.x * 5.1 + v.y * 2.3) * Math.cos(v.z * 4.7 - v.y * 3.1) + 0.05 * Math.sin(v.y * 9.7 + v.x * 3);
    v.multiplyScalar(bump);
    // Narrower toward the top, flat in front.
    const taper = 1 - 0.28 * Math.max(0, v.y);
    v.x *= taper;
    if (v.z > 0.7) v.z = 0.7 + (v.z - 0.7) * 0.15;
    position.setXYZ(i, v.x * width, (v.y + 1) * (height / 2) - 0.35, v.z * depth);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The pale slab set in the rock's front, and the glowing carved lettering on it. */
function createTablet(config: LoreStoneConfig): { tablet: THREE.Group; runes: THREE.MeshStandardMaterial } {
  const tablet = new THREE.Group();
  const width = 2.9;
  const height = 3.7;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.26), createClayMaterial({ color: config.tabletColor }));
  slab.castShadow = true;
  slab.receiveShadow = true;

  const texture = new THREE.CanvasTexture(drawTablet(config.runeColor));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const runes = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    transparent: true,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const lettering = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, height - 0.2), runes);
  lettering.position.z = 0.135;

  tablet.add(slab, lettering);
  tablet.position.set(0, config.height * 0.47, config.depth * 0.72 + 0.04);
  // Leaning back a little, like a stone set by hand.
  tablet.rotation.x = -0.07;
  return { tablet, runes };
}

/** The carved face of the tablet: a frame, the stele's name and the headings of what it explains. */
function drawTablet(color: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 540;
  canvas.height = 700;
  const context = canvas.getContext("2d")!;
  const ink = `#${color.toString(16).padStart(6, "0")}`;
  context.strokeStyle = ink;
  context.fillStyle = ink;
  context.shadowColor = ink;
  context.shadowBlur = 14;
  context.textAlign = "center";
  context.textBaseline = "middle";

  context.lineWidth = 6;
  context.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);
  context.lineWidth = 2;
  context.strokeRect(38, 38, canvas.width - 76, canvas.height - 76);

  context.font = "700 50px Georgia, 'Times New Roman', serif";
  context.fillText("STÈLE", canvas.width / 2, 104);
  context.font = "700 34px Georgia, 'Times New Roman', serif";
  context.fillText("DES ANCIENS", canvas.width / 2, 152);
  context.font = "28px Georgia, serif";
  context.fillText("— ✦ —", canvas.width / 2, 198);

  context.textAlign = "left";
  context.font = "600 34px Georgia, 'Times New Roman', serif";
  CARVED_LINES.forEach((line, index) => {
    const y = 262 + index * 70;
    context.fillText("◆", 82, y);
    context.fillText(line, 124, y);
  });

  context.textAlign = "center";
  context.font = "italic 24px Georgia, serif";
  context.fillText(`Approche et appuie sur ${GAME_CONFIG.controls.trade.toUpperCase()}`, canvas.width / 2, canvas.height - 78);
  return canvas;
}

/** Soft moss cushions on the top and shoulders of the rock. */
function createMoss({ width, height, depth, mossColor }: LoreStoneConfig): THREE.Group {
  const moss = new THREE.Group();
  const material = createClayMaterial({ color: mossColor });
  const tufts: readonly (readonly [number, number, number, number])[] = [
    [0, height - 0.45, 0, 0.9],
    [-width * 0.6, height * 0.72, depth * 0.3, 0.55],
    [width * 0.55, height * 0.62, -depth * 0.4, 0.6],
    [-width * 0.75, 0.5, depth * 0.6, 0.7],
    [width * 0.8, 0.35, depth * 0.3, 0.6],
  ];
  for (const [x, y, z, size] of tufts) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10).scale(1.2, 0.45, 1), material);
    tuft.position.set(x, y, z);
    tuft.castShadow = true;
    moss.add(tuft);
  }
  return moss;
}

/** A few smaller stones lying around the foot. */
function createFootStones({ width, depth, stoneColor }: LoreStoneConfig): THREE.Group {
  const stones = new THREE.Group();
  const material = createClayMaterial({ color: new THREE.Color(stoneColor).multiplyScalar(0.92) });
  const placements: readonly (readonly [number, number, number])[] = [
    [-width - 0.6, depth * 0.9, 0.55],
    [width + 0.5, depth * 1.1, 0.45],
    [width + 0.2, -depth - 0.3, 0.6],
    [-width * 0.6, -depth - 0.4, 0.5],
    [width * 0.15, depth + 1.4, 0.3],
  ];
  placements.forEach(([x, z, size], index) => {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), material);
    stone.position.set(x, size * 0.35, z);
    stone.rotation.set(index * 0.7, index * 1.3, index * 0.4);
    stone.castShadow = true;
    stone.receiveShadow = true;
    stones.add(stone);
  });
  return stones;
}
