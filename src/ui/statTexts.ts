import { STAT_IDS, WEAPON_STATS, type StatId } from "@/game/character/stats";
import { ITEMS, type CosmeticItem, type WeaponId } from "@/game/items/catalog";

export const STAT_LABELS: Readonly<Record<StatId, string>> = {
  earth: "Terre",
  agility: "Agilité",
  luck: "Chance",
  intelligence: "Intelligence",
};

/** What each characteristic powers, besides the weapons tied to it. */
const STAT_EXTRAS: Readonly<Record<StatId, string | null>> = {
  earth: null,
  agility: null,
  luck: null,
  intelligence: "sorts",
};

/** Weapons powered by `stat`, in catalog order. */
function weaponsOf(stat: StatId): WeaponId[] {
  return (Object.keys(WEAPON_STATS) as WeaponId[]).filter((id) => WEAPON_STATS[id] === stat);
}

/** "Épée, Hache de guerre, Marteau runique" (and "sorts" for intelligence). */
export function statTargets(stat: StatId): string {
  const names = weaponsOf(stat).map((id) => ITEMS[id].label);
  const extra = STAT_EXTRAS[stat];
  return [...names, ...(extra ? [extra] : [])].join(", ");
}

/** Bonus of an outfit item: "+15 PV · +5 Terre". */
export function itemBonus({ health, stats }: CosmeticItem): string {
  const parts = health > 0 ? [`+${health} PV`] : [];
  for (const stat of STAT_IDS) {
    const points = stats[stat];
    if (points) parts.push(`+${points} ${STAT_LABELS[stat]}`);
  }
  return parts.join(" · ");
}
