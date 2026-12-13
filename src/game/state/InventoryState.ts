import type { Disposable } from "@/core/types";
import type { GameEventBus } from "../events/GameEvents";
import {
  COSMETIC_SLOTS,
  isCosmetic,
  isPlaceable,
  isUnique,
  isWeapon,
  ITEM_IDS,
  ITEMS,
  WEAPON_SLOTS,
  type ConsumableId,
  type CosmeticId,
  type CosmeticSlot,
  type ItemId,
  type Loadout,
  type Outfit,
  type PlaceableId,
  type WeaponId,
  type WeaponSlot,
} from "../items/catalog";
import type { InventorySave } from "../save/SaveData";

/**
 * Owned items and what the character has on it:
 * - the bag: a count per placeable and per consumable; weapons and outfits are owned once (count 1);
 * - the loadout: a primary and a secondary weapon, one of them `active`. It is in hand when `drawn` and the hands
 *   are not busy carrying a placeable; otherwise it is slung across the back with the other one;
 * - the outfit: the cosmetic item worn in each slot.
 * The item in hand (`held`) is the carried placeable, if any, else the drawn weapon. Items thrown out of the hand
 * (the spear) stay owned while they lie in the world ("away") until retrieved.
 * Publishes `inventory:changed`, `outfit:changed` and `weapon:drawn`.
 */
export class InventoryState implements Disposable {
  private readonly counts = zeroCounts();
  private readonly away = zeroCounts();
  private carried: PlaceableId | null = null;
  private readonly loadout: [WeaponId | null, WeaponId | null] = [null, null];
  private activeSlot: WeaponSlot = 0;
  /** The active weapon is meant to be in hand (false once stowed with `stow`). */
  private drawn = true;
  private readonly worn: Record<CosmeticSlot, CosmeticId | null> = emptyOutfit();
  /** Item in hand as last published, to tell when a weapon comes to hand. */
  private lastHeld: ItemId | null = null;
  private readonly unsubscribers: (() => void)[];

  constructor(private readonly events: GameEventBus) {
    this.unsubscribers = [
      events.on("inventory:take-requested", ({ itemId }) => this.take(itemId)),
      events.on("loadout:assign-requested", ({ itemId, slot }) => this.assign(itemId, slot)),
      events.on("outfit:wear-requested", ({ itemId }) => this.wear(itemId)),
    ];
  }

  get held(): ItemId | null {
    return this.carried ?? this.drawnWeapon;
  }

  get weapons(): Loadout {
    return this.loadout;
  }

  get active(): WeaponSlot {
    return this.activeSlot;
  }

  get outfit(): Outfit {
    return this.worn;
  }

  count(id: ItemId): number {
    return this.counts[id];
  }

  owns(id: ItemId): boolean {
    return this.counts[id] > 0 || this.carried === id || this.away[id] > 0;
  }

  /** Lying in the world (a thrown spear). */
  isAway(id: ItemId): boolean {
    return this.away[id] > 0;
  }

  /**
   * A new item: placeables and consumables go to the bag; a weapon takes a free loadout slot (in hand if the active
   * slot was empty); an outfit is put on if nothing is worn in its slot.
   */
  add(id: ItemId): void {
    if (isUnique(id) && this.owns(id)) return;
    this.counts[id]++;
    if (isCosmetic(id)) {
      const { slot } = ITEMS[id];
      if (!this.worn[slot]) this.setWorn(slot, id);
    } else if (isWeapon(id)) {
      const free = WEAPON_SLOTS.find((slot) => !this.loadout[slot]);
      if (free !== undefined) {
        this.loadout[free] = id;
        if (!this.loadout[this.activeSlot]) this.activeSlot = free;
      }
    }
    this.publish();
  }

  /**
   * Puts `id` in hand: a placeable comes out of the bag (the one carried goes back); a weapon is drawn
   * (taking the active slot if it is not in the loadout); an outfit is put on or taken off. A consumable is not
   * taken in hand: it is used up (`consume`).
   */
  take(id: ItemId): boolean {
    if (isCosmetic(id)) return this.wear(id);
    if (!isWeapon(id) && !isPlaceable(id)) return false;
    if (isPlaceable(id)) {
      if (this.carried === id) return true;
      if (this.counts[id] === 0) return false;
      if (this.carried) this.counts[this.carried]++;
      this.counts[id]--;
      this.carried = id;
      this.publish();
      return true;
    }
    if (this.counts[id] === 0) return false;
    const index = this.loadout.indexOf(id);
    const slot: WeaponSlot = index === 0 || index === 1 ? index : this.activeSlot;
    this.loadout[slot] = id;
    this.activeSlot = slot;
    this.drawn = true;
    this.putBackCarried();
    this.publish();
    return true;
  }

  /** Makes `id` the weapon of `slot`; if it was already in the other slot, the two swap. */
  assign(id: WeaponId, slot: WeaponSlot): void {
    if (this.counts[id] === 0 || this.loadout[slot] === id) return;
    const from = this.loadout.indexOf(id);
    if (from >= 0) this.loadout[from] = this.loadout[slot];
    this.loadout[slot] = id;
    this.publish();
  }

  /**
   * Switch key or wheel: carrying a placeable, it goes back to the bag and the active weapon comes to hand;
   * otherwise the other weapon is drawn (or the only one, if it was stowed).
   */
  switchWeapon(): void {
    if (this.carried) {
      this.putBackCarried();
      this.drawn = true;
    } else {
      const other: WeaponSlot = this.activeSlot === 0 ? 1 : 0;
      if (this.loadout[other]) this.activeSlot = other;
      else if (this.drawn) return;
      this.drawn = true;
    }
    this.publish();
  }

  /** Puts the carried item back in the bag; with none, the weapon in hand goes onto the back. */
  stow(): void {
    if (this.carried) this.putBackCarried();
    else if (this.drawnWeapon) this.drawn = false;
    else return;
    this.publish();
  }

  /** Removes the carried item for good: it now lives in the world. */
  consumeHeld(): void {
    if (!this.carried) return;
    this.carried = null;
    this.publish();
  }

  /** Uses up one `id` from the bag; false when there is none. */
  consume(id: ConsumableId): boolean {
    if (this.counts[id] === 0) return false;
    this.counts[id]--;
    this.publish(false);
    return true;
  }

  /** The weapon in hand left it (thrown) but stays owned, and in its loadout slot, until `retrieve`. */
  releaseHeld(): void {
    const weapon = this.carried ? null : this.drawnWeapon;
    if (!weapon) return;
    this.away[weapon]++;
    this.publish(false);
  }

  /** Picks an item back up from the world: back in hand if it is the active weapon and the hands are free. */
  retrieve(id: ItemId): void {
    if (this.away[id] === 0) return;
    this.away[id]--;
    this.publish(false);
  }

  /** Puts on a cosmetic item owned, or takes it off if it is already worn. */
  wear(id: CosmeticId): boolean {
    if (this.counts[id] === 0) return false;
    const { slot } = ITEMS[id];
    this.setWorn(slot, this.worn[slot] === id ? null : id);
    return true;
  }

  /** Items lying in the world (a thrown spear) are saved as owned: the world they lie in is not saved. */
  snapshot(): InventorySave {
    return {
      counts: { ...this.counts },
      carried: this.carried,
      weapons: [...this.loadout],
      active: this.activeSlot,
      drawn: this.drawn,
      outfit: { ...this.worn },
    };
  }

  /** Puts back the items of a saved game. */
  restore({ counts, carried, weapons, active, drawn, outfit }: InventorySave): void {
    Object.assign(this.counts, counts);
    Object.assign(this.away, zeroCounts());
    this.carried = carried;
    this.loadout[0] = weapons[0];
    this.loadout[1] = weapons[1];
    this.activeSlot = active;
    this.drawn = drawn;
    Object.assign(this.worn, outfit);
    this.publish(false);
    this.events.emit("outfit:changed", { outfit: { ...this.worn } });
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
  }

  /** The active weapon, if it is drawn and not lying in the world. */
  private get drawnWeapon(): WeaponId | null {
    const weapon = this.loadout[this.activeSlot];
    return this.drawn && weapon && this.away[weapon] === 0 ? weapon : null;
  }

  private putBackCarried(): void {
    if (!this.carried) return;
    this.counts[this.carried]++;
    this.carried = null;
  }

  private setWorn(slot: CosmeticSlot, id: CosmeticId | null): void {
    this.worn[slot] = id;
    this.events.emit("outfit:changed", { outfit: { ...this.worn } });
  }

  /** @param announce whether a weapon coming to hand is drawn from the back (not when picked up from the ground) */
  private publish(announce = true): void {
    const { held } = this;
    this.events.emit("inventory:changed", {
      counts: { ...this.counts },
      held,
      away: { ...this.away },
      weapons: [...this.loadout],
      active: this.activeSlot,
    });
    const drawnWeapon = held === this.lastHeld || this.carried ? null : this.drawnWeapon;
    this.lastHeld = held;
    if (announce && drawnWeapon) this.events.emit("weapon:drawn", { weapon: drawnWeapon });
  }
}

function zeroCounts(): Record<ItemId, number> {
  return Object.fromEntries(ITEM_IDS.map((id) => [id, 0])) as Record<ItemId, number>;
}

function emptyOutfit(): Record<CosmeticSlot, CosmeticId | null> {
  return Object.fromEntries(COSMETIC_SLOTS.map((slot) => [slot, null])) as Record<CosmeticSlot, CosmeticId | null>;
}
