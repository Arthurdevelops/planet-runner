import { GAME_CONFIG } from "@/config/game.config";
import { typeWithAttack, type ItemId, type TypeOfAttack } from "@/game/items/catalog";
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

/** A weapon channelling the magic: spells cost `cost` of their mana and hit `power` times harder. */
export interface SpellFocus {
  readonly cost: number;
  readonly power: number;
}

export const MELEE: Readonly<Record<MeleeType, MeleeProfile>> = GAME_CONFIG.melee;

/** The magic focus of the item in hand (a mage staff), if any. */
export function spellFocus(held: ItemId | null): SpellFocus | null {
  const type = typeWithAttack(held, "swing");
  return type ? (MELEE[type].focus ?? null) : null;
}
