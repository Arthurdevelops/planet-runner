import { GAME_CONFIG } from "@/config/game.config";
import { hasAttack, type ItemId, type WeaponOfAttack } from "@/game/items/catalog";
import type { SwingMove } from "./moves";

/** Weapons swung in melee (SwordCombat). */
export type MeleeWeaponId = WeaponOfAttack<"swing">;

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

/** A weapon channelling the magic: spells cost `cost` of their mana and hit `power` times harder. */
export interface SpellFocus {
  readonly cost: number;
  readonly power: number;
}

export const MELEE: Readonly<Record<MeleeWeaponId, MeleeProfile>> = GAME_CONFIG.melee;

/** The magic focus of the item in hand (the mage staff), if any. */
export function spellFocus(held: ItemId | null): SpellFocus | null {
  return held && hasAttack(held, "swing") ? (MELEE[held].focus ?? null) : null;
}
