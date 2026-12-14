import { GAME_CONFIG } from "@/config/game.config";
import { hasAttack, ITEM_IDS, ITEMS, type ItemId, type TypeOfAttack, type WeaponId } from "@/game/items/catalog";
import type { SwingMove } from "./moves";

/** Weapon types swung in melee (SwordCombat). */
export type MeleeType = TypeOfAttack<"swing">;

/** How a melee weapon fights; see `GAME_CONFIG.melee`. */
export interface MeleeProfile {
  readonly combo: readonly (readonly SwingMove[])[];
  readonly damage: number;
  readonly reach: number;
  readonly speed: number;
  readonly trail: number | null;
  readonly slam?: { readonly radius: number; readonly damage: number; readonly stun: number; readonly color: number };
  readonly chill?: { readonly duration: number; readonly slow: number };
  readonly focus?: SpellFocus;
  readonly offhand?: boolean;
}

/**
 * A weapon channelling the magic: spells cost `cost` of their mana and hit `power` times harder; with `echo`, every
 * `echo`th spell leaves no cooldown behind.
 */
export interface SpellFocus {
  readonly cost: number;
  readonly power: number;
  readonly echo?: number;
}

export const MELEE: Readonly<Record<MeleeType, MeleeProfile>> = GAME_CONFIG.melee;

/** The profile of each melee weapon: its type's, with the parts its item overrides (a legendary's `melee`). */
const PROFILES = Object.fromEntries(
  ITEM_IDS.filter((id) => hasAttack(id, "swing")).map((id) => {
    const item = ITEMS[id as WeaponId];
    return [id, { ...MELEE[item.type as MeleeType], ...item.melee }];
  }),
) as Readonly<Partial<Record<WeaponId, MeleeProfile>>>;

/** The melee profile of `id`, if it is a melee weapon. */
export function meleeProfile(id: ItemId | null): MeleeProfile | null {
  return (id && PROFILES[id as WeaponId]) || null;
}

/** The magic focus of the item in hand (a mage staff), if any. */
export function spellFocus(held: ItemId | null): SpellFocus | null {
  return meleeProfile(held)?.focus ?? null;
}
