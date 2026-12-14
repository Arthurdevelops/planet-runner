import { GAME_CONFIG } from "@/config/game.config";
import { ITEM_IDS, ITEMS, isWeapon, type WeaponId } from "@/game/items/catalog";
import { meleeProfile } from "./melee";
import type { HitEffects } from "./moves";

/**
 * The effects of a weapon's hits: those of its type (the frost blade's chill) and its element's
 * (`GAME_CONFIG.elements`), as strong as its rarity (`rarities.*.effect`; none for a common weapon).
 */
function effectsOf(id: WeaponId, elements = GAME_CONFIG.elements): HitEffects {
  const { stat, rarity } = ITEMS[id];
  const strength = GAME_CONFIG.rarities[rarity].effect;
  const chill = meleeProfile(id)?.chill;
  const effects: { -readonly [K in keyof HitEffects]: HitEffects[K] } = chill ? { chill } : {};
  if (strength <= 0) return effects;
  switch (stat) {
    case "earth":
      effects.daze = { chance: elements.earth.chance * strength, duration: elements.earth.duration };
      break;
    case "agility":
      effects.bleed = { share: elements.agility.share * strength, duration: elements.agility.duration };
      break;
    case "luck":
      effects.crit = { chance: elements.luck.chance * strength, multiplier: elements.luck.multiplier };
      break;
    case "intelligence":
      effects.mana = elements.intelligence.mana * strength;
      break;
  }
  return effects;
}

/** The effects of each weapon's hits, computed once. */
const WEAPON_EFFECTS = Object.fromEntries(ITEM_IDS.filter(isWeapon).map((id) => [id, effectsOf(id)])) as Readonly<
  Record<WeaponId, HitEffects>
>;

export function weaponEffects(id: WeaponId): HitEffects {
  return WEAPON_EFFECTS[id];
}
