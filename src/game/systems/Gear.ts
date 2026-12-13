import type * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import type { KeyboardInput } from "@/core/input/KeyboardInput";
import type { PointerInput } from "@/core/input/PointerInput";
import type { Disposable, FrameContext, Updatable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import type { GameEventBus } from "@/game/events/GameEvents";
import {
  COSMETIC_SLOTS,
  ITEMS,
  WEAPON_SLOTS,
  type CosmeticId,
  type CosmeticSlot,
  type ItemId,
  type Loadout,
  type Outfit,
  type WeaponId,
  type WeaponSlot,
  type WeaponType,
} from "@/game/items/catalog";
import { createItemModel, type ItemModel } from "@/game/items/models";

/** Character that wears an outfit and slings its spare weapons across its back. */
export interface Outfitted {
  readonly asleep: boolean;
  dress(slot: CosmeticSlot, object: THREE.Object3D | null): void;
  sheathe(slot: WeaponSlot, object: THREE.Object3D | null): void;
  /** Reaches over the shoulder for the weapon now in hand. */
  drawWeapon(duration: number): void;
}

/** The inventory, seen from what the character has on it. */
export interface GearStore {
  readonly held: ItemId | null;
  readonly weapons: Loadout;
  readonly outfit: Outfit;
  /** Lying in the world (a thrown spear): neither in hand nor on the back. */
  isAway(id: ItemId): boolean;
  /** Draws the other weapon (or puts the carried item back in the bag and draws the active one). */
  switchWeapon(): void;
}

/**
 * How each weapon type hangs in its back socket (whose +Y runs up along its slant): `flip` turns it upside down
 * (the sword's hilt sticks out over the shoulder), `offset` slides it along the slant, `turn` spins it around
 * its length so it lies flat against the back (the bow's limbs curve in its YZ plane), `tilt` stands it up
 * (the crossbow's stock points along +Z).
 */
const SLUNG: Readonly<Record<WeaponType, { flip: boolean; offset: number; turn: number; tilt: number }>> = {
  sword: { flip: true, offset: 0.32, turn: 0, tilt: 0 },
  spear: { flip: false, offset: 0, turn: 0, tilt: 0 },
  bow: { flip: false, offset: 0, turn: Math.PI / 2, tilt: 0 },
  battleAxe: { flip: false, offset: -0.2, turn: 0, tilt: 0 },
  runeHammer: { flip: false, offset: -0.15, turn: 0, tilt: 0 },
  frostBlade: { flip: true, offset: 0.36, turn: 0, tilt: 0 },
  twinDaggers: { flip: true, offset: 0.15, turn: 0, tilt: 0 },
  mageStaff: { flip: false, offset: -0.1, turn: 0, tilt: 0 },
  crossbow: { flip: false, offset: 0, turn: 0, tilt: -Math.PI / 2 },
  chakram: { flip: false, offset: -0.2, turn: 0, tilt: 0 },
};

/**
 * Dresses the character in the inventory's outfit (`outfit:changed`) and slings the loadout weapons that are
 * not in hand across its back (`inventory:changed`); a weapon coming to hand from the back plays the draw
 * animation (`weapon:drawn`). The switch key and the mouse wheel swap the primary and secondary weapons:
 * the wheel accumulates its scroll up to `wheelThreshold`, then rests for `switchCooldown` (a trackpad keeps
 * scrolling long after the gesture).
 */
export class Gear implements Updatable, Disposable {
  private readonly worn: Record<CosmeticSlot, { id: CosmeticId; model: ItemModel } | null> = {
    head: null,
    torso: null,
    back: null,
    feet: null,
  };
  private readonly slung: ({ id: WeaponId; model: ItemModel } | null)[] = [null, null];
  private scroll = 0;
  private cooldown = 0;
  private readonly unsubscribers: (() => void)[];

  constructor(
    private readonly character: Outfitted,
    private readonly store: GearStore,
    keyboard: KeyboardInput,
    pointer: PointerInput,
    events: GameEventBus,
    private readonly config = GAME_CONFIG.loadout,
    controls = GAME_CONFIG.controls,
  ) {
    this.unsubscribers = [
      events.on("outfit:changed", ({ outfit }) => this.dress(outfit)),
      events.on("inventory:changed", () => this.sling()),
      events.on("weapon:drawn", () => character.drawWeapon(config.drawDuration)),
      keyboard.onPress(controls.switchWeapon, () => this.switchWeapon()),
      pointer.onWheel((deltaY) => this.wheel(deltaY)),
    ];
    this.dress(store.outfit);
    this.sling();
  }

  update({ dt }: FrameContext): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  private switchWeapon(): void {
    if (!this.character.asleep) this.store.switchWeapon();
  }

  private wheel(deltaY: number): void {
    if (this.cooldown > 0) return;
    // A change of direction starts over.
    if (Math.sign(deltaY) !== Math.sign(this.scroll)) this.scroll = 0;
    this.scroll += deltaY;
    if (Math.abs(this.scroll) < this.config.wheelThreshold) return;
    this.scroll = 0;
    this.cooldown = this.config.switchCooldown;
    this.switchWeapon();
  }

  /** Rebuilds the outfit pieces that changed. */
  private dress(outfit: Outfit): void {
    for (const slot of COSMETIC_SLOTS) {
      const id = outfit[slot];
      const current = this.worn[slot];
      if (current?.id === id) continue;
      this.character.dress(slot, null);
      if (current) disposeObject3D(current.model.object);
      this.worn[slot] = null;
      if (!id) continue;
      const model = createItemModel(id);
      this.character.dress(slot, model.object);
      this.worn[slot] = { id, model };
    }
  }

  /** Slings across the back each loadout weapon that is neither in hand nor lying in the world. */
  private sling(): void {
    const { weapons, held } = this.store;
    for (const slot of WEAPON_SLOTS) {
      const weapon = weapons[slot];
      const id = weapon && weapon !== held && !this.store.isAway(weapon) ? weapon : null;
      const current = this.slung[slot];
      if (current?.id === id) continue;
      this.character.sheathe(slot, null);
      if (current) disposeObject3D(current.model.object);
      this.slung[slot] = null;
      if (!id) continue;
      const model = createItemModel(id);
      const { flip, offset, turn, tilt } = SLUNG[ITEMS[id].type];
      model.object.position.y = offset;
      model.object.rotation.set(tilt, turn, flip ? Math.PI : 0);
      this.character.sheathe(slot, model.object);
      this.slung[slot] = { id, model };
    }
  }
}
