import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { projectOnTangent } from "@/math/sphere";
import type { Perks } from "@/game/character/stats";
import type { GameEventBus } from "@/game/events/GameEvents";
import {
  costEntries,
  isCurrency,
  RARITIES,
  RESOURCE_IDS,
  RESOURCES,
  type Rarity,
  type WalletEntry,
} from "@/game/items/resources";
import { createGemGeometry, createGemMaterial } from "./GemField";
import { createResourceModelFactory, fromTemplate, type DropModelFactory } from "./resourceModels";

interface Collector {
  readonly position: THREE.Vector3;
}

interface Drop {
  readonly entry: WalletEntry;
  readonly object: THREE.Group;
  /** Column of light over a drop of an uncommon or rarer resource, lit once it lies on the ground. */
  readonly beam: THREE.Object3D | null;
  /** Position of the drop's base (world space). */
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  grounded: boolean;
  yaw: number;
  spin: number;
  phase: number;
}

/** Event emitted when a drop of each currency is picked up (resources: `resource:collected`). */
const COLLECTED = { gems: "gem:collected", orbs: "orb:collected" } as const;

const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Loot of slain enemies (`enemy:killed`): gems, the monster orbs every enemy drops, and resources (wolf pelts,
 * goblin horns...). Popped out of the body, each drop arcs through the air, lands, then slides toward the player
 * once close (the boots' `pickup` perk widens that reach). A resource of an uncommon or rarer kind stands under a column of light of its rarity's color.
 * Walking over a drop emits `gem:collected`, `orb:collected` or `resource:collected`, like the other sources of
 * these.
 */
export class LootDrops implements Updatable, Disposable {
  readonly group = new THREE.Group();
  private readonly drops: Drop[] = [];
  private readonly models: Readonly<Record<WalletEntry, DropModelFactory>>;
  private readonly beams: RarityBeams;
  /** Shared by every drop; released here since no drop may be left in the graph at disposal. */
  private readonly resources: { dispose(): void }[];
  private readonly unsubscribe: () => void;

  private readonly up = new THREE.Vector3();
  private readonly toCollector = new THREE.Vector3();

  constructor(
    private readonly planetRadius: number,
    private readonly collector: Collector,
    private readonly events: GameEventBus,
    private readonly perks: Perks,
    private readonly config = GAME_CONFIG.loot,
  ) {
    this.models = {
      gems: createGemModelFactory(config),
      orbs: createOrbModelFactory(config),
      ...(Object.fromEntries(RESOURCE_IDS.map((id) => [id, createResourceModelFactory(id, config)])) as Record<
        (typeof RESOURCE_IDS)[number],
        DropModelFactory
      >),
    };
    this.beams = createRarityBeams();
    this.resources = [...Object.values(this.models).flatMap((model) => model.resources), ...this.beams.resources];
    this.unsubscribe = events.on("enemy:killed", ({ position, loot }) => {
      for (const [entry, amount] of costEntries(loot)) {
        for (let i = 0; i < amount; i++) this.drop(position, entry);
      }
    });
  }

  update({ dt, elapsed }: FrameContext): void {
    const { config } = this;
    this.beams.pulse(elapsed * config.beamPulse * Math.PI * 2);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      const { altitude } = this.models[drop.entry];
      const ground = this.planetRadius + altitude;
      const up = this.up.copy(drop.position).normalize();

      if (!drop.grounded) {
        drop.velocity.addScaledVector(up, -config.gravity * dt);
        drop.position.addScaledVector(drop.velocity, dt);
        drop.yaw += drop.spin * dt;
        if (drop.position.length() <= ground && drop.velocity.dot(up) < 0) {
          drop.grounded = true;
          drop.velocity.set(0, 0, 0);
          if (drop.beam) drop.beam.visible = true;
        }
      } else {
        drop.yaw += dt * 1.2;
        projectOnTangent(this.toCollector.copy(this.collector.position).sub(drop.position), up);
        const distance = this.toCollector.length();
        const magnetRadius = config.magnetRadius * this.perks.perk("pickup");
        if (distance < magnetRadius && distance > 1e-4) {
          const pull = config.magnetSpeed * (1 - distance / magnetRadius) + 1;
          drop.position.addScaledVector(this.toCollector, Math.min(1, (pull * dt) / distance));
        }
      }
      if (drop.grounded) drop.position.setLength(ground);

      if (drop.position.distanceTo(this.collector.position) < config.pickupDistance + altitude) {
        this.collect(drop);
        this.group.remove(drop.object);
        this.drops.splice(i, 1);
        continue;
      }

      // Hovering slightly and breathing once on the ground, so it reads as a pickup.
      const bob = drop.grounded ? 0.05 + Math.sin(elapsed * 3 + drop.phase) * 0.05 : 0;
      drop.object.position.copy(drop.position).addScaledVector(up.copy(drop.position).normalize(), bob);
      drop.object.quaternion.setFromUnitVectors(Y_AXIS, up);
      drop.object.rotateY(drop.yaw);
      if (!drop.grounded) drop.object.rotateX(Math.sin(drop.yaw) * 0.6);
      // The beam stands on the ground whatever the bob.
      if (drop.beam) drop.beam.position.y = -altitude - bob;
    }
  }

  dispose(): void {
    this.unsubscribe();
    for (const resource of this.resources) resource.dispose();
  }

  private collect({ entry, position }: Drop): void {
    if (isCurrency(entry)) this.events.emit(COLLECTED[entry], { position: position.clone() });
    else this.events.emit("resource:collected", { resource: entry, position: position.clone() });
  }

  /** Throws a drop up out of `from`, scattered sideways. */
  private drop(from: THREE.Vector3, entry: WalletEntry): void {
    const { randFloat } = THREE.MathUtils;
    const up = this.up.copy(from).normalize();
    const model = this.models[entry];
    const object = model.create();
    const beam = isCurrency(entry) ? null : this.beams.create(RESOURCES[entry].rarity);
    if (beam) {
      beam.visible = false;
      object.add(beam);
    }
    const drop: Drop = {
      entry,
      object,
      beam,
      position: from.clone().setLength(this.planetRadius + model.altitude),
      velocity: new THREE.Vector3(),
      grounded: false,
      yaw: Math.random() * Math.PI * 2,
      spin: randFloat(-9, 9),
      phase: Math.random() * Math.PI * 2,
    };
    projectOnTangent(drop.velocity.randomDirection(), up).setLength(this.config.scatterSpeed * randFloat(0.5, 1));
    drop.velocity.addScaledVector(up, this.config.popSpeed * randFloat(0.85, 1.15));
    this.drops.push(drop);
    this.group.add(drop.object);
  }
}

interface RarityBeams {
  /** A beam and its ground halo, or null for a rarity without beam (common). */
  create(rarity: Rarity): THREE.Object3D | null;
  /** Makes every beam breathe; `phase` in radians. */
  pulse(phase: number): void;
  readonly resources: readonly { dispose(): void }[];
}

/**
 * Columns of light over the rare drops, one additive material per rarity: a tapering cylinder, taller for the rarer
 * ones (`GAME_CONFIG.rarities`), and a halo on the ground.
 */
function createRarityBeams(rarities = GAME_CONFIG.rarities): RarityBeams {
  const column = new THREE.CylinderGeometry(0.07, 0.17, 1, 14, 1, true).translate(0, 0.5, 0);
  const halo = new THREE.RingGeometry(0.2, 0.36, 28).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  const materials = new Map<Rarity, THREE.MeshBasicMaterial>();
  for (const rarity of RARITIES) {
    if (rarities[rarity].beam <= 0) continue;
    materials.set(
      rarity,
      new THREE.MeshBasicMaterial({
        color: rarities[rarity].color,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
  }
  return {
    create(rarity) {
      const material = materials.get(rarity);
      if (!material) return null;
      const group = new THREE.Group();
      const beam = new THREE.Mesh(column, material);
      beam.scale.y = rarities[rarity].beam;
      group.add(beam, new THREE.Mesh(halo, material));
      return group;
    },
    pulse(phase) {
      for (const material of materials.values()) material.opacity = 0.32 + Math.sin(phase) * 0.12;
    },
    resources: [column, halo, ...materials.values()],
  };
}

/** A smaller copy of the floating gems, standing upright. Geometry and material are shared. */
function createGemModelFactory(config: typeof GAME_CONFIG.loot): DropModelFactory {
  const geometry = createGemGeometry().scale(config.gemScale, config.gemScale, config.gemScale);
  return fromTemplate(new THREE.Mesh(geometry, createGemMaterial()), config.altitude.gems);
}

/**
 * Monster orb: a glowing violet pearl inside a tilted swirl ring, with a bright speck of soul at its heart.
 * Geometries and materials are shared.
 */
function createOrbModelFactory(config: typeof GAME_CONFIG.loot): DropModelFactory {
  const pearl = new THREE.SphereGeometry(0.17, 20, 14);
  const speck = new THREE.SphereGeometry(0.06, 10, 8);
  const swirl = new THREE.TorusGeometry(0.24, 0.022, 8, 28).rotateX(Math.PI / 2);
  const shell = createClayMaterial({
    color: config.orbColor,
    emissive: config.orbGlowColor,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    clearcoat: 1,
  });
  const heart = createClayMaterial({ color: config.orbSwirlColor, emissive: config.orbSwirlColor, emissiveIntensity: 1.2 });
  const group = new THREE.Group();
  const core = new THREE.Mesh(speck, heart);
  core.position.set(0.05, 0.06, 0.1); // seen through the pearl's side
  const ring = new THREE.Mesh(swirl, heart);
  ring.rotation.set(0.5, 0, 0.35);
  group.add(new THREE.Mesh(pearl, shell), core, ring);
  return fromTemplate(group, config.altitude.orbs);
}
