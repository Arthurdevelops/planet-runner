import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import { easeOutBack } from "@/math/easing";
import { projectOnTangent } from "@/math/sphere";
import type { GameEventBus } from "@/game/events/GameEvents";
import { isPlaceable, ITEMS, type ItemId, type PlaceableId } from "@/game/items/catalog";
import { createItemModel, type ItemModel } from "@/game/items/models";
import type { PlacedItemSave } from "@/game/save/SaveData";
import type { Obstacle } from "@/game/world/planet/Planet";

/** Character able to hold an object while it keeps moving. */
export interface Carrier {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly colliderRadius: number;
  carry(object: THREE.Object3D | null): void;
}

/** Source of truth of the item in hand (the inventory). */
export interface HeldItemStore {
  readonly held: ItemId | null;
  /** Puts the held item back in the bag. */
  stow(): void;
  /** Removes the held item for good: it now lives in the world. */
  consumeHeld(): void;
}

export interface BuildableGround {
  readonly radius: number;
  readonly obstacles: readonly Obstacle[];
  addObstacle(obstacle: Obstacle): void;
}

interface PlacedItem {
  readonly id: PlaceableId;
  readonly model: ItemModel;
  age: number;
}

/**
 * Shows the inventory's held placeable item in the carrier's arms, previews where it would land
 * (a ring in front of the character, red when blocked) and places it on key press.
 * Placed items become obstacles.
 */
export class ItemPlacement implements Updatable, Disposable {
  /** Placed items and the footprint preview. */
  readonly group = new THREE.Group();

  private heldId: PlaceableId | null = null;
  private heldModel: ItemModel | null = null;
  private canPlace: boolean | null = null;
  private readonly placed: PlacedItem[] = [];
  private readonly footprint: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly unsubscribers: (() => void)[];

  private readonly spot = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();
  private readonly facing = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  private static readonly RING_UP = new THREE.Vector3(0, 1, 0);

  constructor(
    private readonly carrier: Carrier,
    private readonly store: HeldItemStore,
    private readonly ground: BuildableGround,
    keyboard: KeyboardInput,
    private readonly events: GameEventBus,
    private readonly config = GAME_CONFIG.placement,
    controls = GAME_CONFIG.controls,
  ) {
    this.footprint = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.65, depthWrite: false }),
    );
    this.footprint.visible = false;
    this.group.add(this.footprint);

    this.unsubscribers = [
      events.on("inventory:changed", ({ held }) => this.hold(held)),
      keyboard.onPress(controls.place, () => this.place()),
      keyboard.onPress(controls.stow, () => store.stow()),
    ];
    this.hold(store.held);
  }

  update({ dt, elapsed }: FrameContext): void {
    this.heldModel?.animate?.(elapsed);
    for (const item of this.placed) {
      item.model.animate?.(elapsed);
      if (item.age < this.config.popDuration) {
        item.age += dt;
        item.model.object.scale.setScalar(easeOutBack(Math.min(1, item.age / this.config.popDuration)));
      }
    }

    if (!this.heldId) return;
    const canPlace = this.updateSpot(ITEMS[this.heldId].footprint);
    this.footprint.position.copy(this.spot).addScaledVector(this.normal, 0.04);
    this.footprint.quaternion.setFromUnitVectors(ItemPlacement.RING_UP, this.normal);
    if (canPlace !== this.canPlace) {
      this.canPlace = canPlace;
      this.footprint.material.color.set(canPlace ? this.config.validColor : this.config.invalidColor);
      this.events.emit("placement:changed", { canPlace });
    }
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  snapshot(): PlacedItemSave[] {
    return this.placed.map(({ id, model: { object } }) => {
      const { position: p, quaternion: q } = object;
      return { itemId: id, position: [p.x, p.y, p.z], quaternion: [q.x, q.y, q.z, q.w] };
    });
  }

  /** Sets down the items of a saved game, already settled: no pop and no `item:placed`. */
  restore(items: readonly PlacedItemSave[]): void {
    for (const { itemId, position, quaternion } of items) {
      const model = createItemModel(itemId);
      model.object.position.fromArray(position);
      model.object.quaternion.fromArray(quaternion);
      this.group.add(model.object);
      this.placed.push({ id: itemId, model, age: this.config.popDuration });
      this.ground.addObstacle({ position: model.object.position.clone(), radius: ITEMS[itemId].footprint });
    }
  }

  /** Syncs the model in the carrier's arms with the inventory's held item (weapons are wielded elsewhere). */
  private hold(held: ItemId | null): void {
    const id = held && isPlaceable(held) ? held : null;
    if (id === this.heldId) return;
    if (this.heldModel) {
      this.carrier.carry(null);
      disposeObject3D(this.heldModel.object);
      this.heldModel = null;
    }
    this.heldId = id;
    this.canPlace = null;
    this.footprint.visible = id !== null;
    if (!id) return;

    const { carryScale, footprint } = ITEMS[id];
    this.heldModel = createItemModel(id);
    this.heldModel.object.scale.setScalar(carryScale);
    this.carrier.carry(this.heldModel.object);
    this.footprint.scale.setScalar(footprint);
  }

  private place(): void {
    const id = this.heldId;
    const model = this.heldModel;
    if (!id || !model) return;
    const { footprint } = ITEMS[id];
    if (!this.updateSpot(footprint)) {
      this.events.emit("placement:blocked", { itemId: id });
      return;
    }

    // Hand the carried model over to the world instead of rebuilding it.
    this.heldId = null;
    this.heldModel = null;
    this.canPlace = null;
    this.footprint.visible = false;
    this.carrier.carry(null);

    // Front (+Z) turned toward the character, so the tent door faces it.
    this.facing.copy(this.carrier.forward).negate();
    projectOnTangent(this.facing, this.normal).normalize();
    this.side.crossVectors(this.normal, this.facing);
    model.object.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.side, this.normal, this.facing));
    model.object.position.copy(this.spot);
    model.object.scale.setScalar(0);
    this.group.add(model.object);
    this.placed.push({ id, model, age: 0 });

    const position = this.spot.clone();
    this.ground.addObstacle({ position, radius: footprint });
    this.store.consumeHeld();
    this.events.emit("item:placed", { itemId: id, position: position.clone() });
  }

  /** Computes the landing spot in front of the carrier; returns whether it is free. */
  private updateSpot(footprint: number): boolean {
    const { position, forward, colliderRadius } = this.carrier;
    const reach = footprint + colliderRadius + this.config.margin;
    this.spot.copy(position).addScaledVector(forward, reach).setLength(this.ground.radius);
    this.normal.copy(this.spot).normalize();
    for (const obstacle of this.ground.obstacles) {
      if (this.spot.distanceTo(obstacle.position) < footprint + obstacle.radius) return false;
    }
    return true;
  }
}
