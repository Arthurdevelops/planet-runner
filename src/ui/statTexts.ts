import { PERK_IDS, STAT_IDS, type PerkId, type StatId } from "@/game/character/stats";
import { isWeapon, ITEM_IDS, ITEMS, type CosmeticItem, type ItemId, type WeaponId } from "@/game/items/catalog";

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

/** The indirect bonuses of the boots: "Vitesse de course". */
export const PERK_LABELS: Readonly<Record<PerkId, string>> = {
  moveSpeed: "Vitesse de course",
  attackSpeed: "Vitesse d'attaque",
  manaRegen: "Régénération de magie",
  pickup: "Rayon de ramassage",
};

/** Weapons powered by `stat`, in catalog order. */
function weaponsOf(stat: StatId): WeaponId[] {
  return ITEM_IDS.filter((id): id is WeaponId => isWeapon(id) && ITEMS[id].stat === stat);
}

/** "Épée, Hache de guerre, Marteau runique" (and "sorts" for intelligence). */
export function statTargets(stat: StatId): string {
  const names = weaponsOf(stat).map((id) => ITEMS[id].label);
  const extra = STAT_EXTRAS[stat];
  return [...names, ...(extra ? [extra] : [])].join(", ");
}

/** Bonus of an outfit item: "+15 PV · +5 Terre · +12 % Vitesse de course". */
export function itemBonus({ health, stats, perks }: CosmeticItem): string {
  const parts = health > 0 ? [`+${health} PV`] : [];
  for (const stat of STAT_IDS) {
    const points = stats[stat];
    if (points) parts.push(`+${points} ${STAT_LABELS[stat]}`);
  }
  for (const perk of PERK_IDS) {
    const bonus = perks[perk];
    if (bonus) parts.push(perkText(perk, bonus));
  }
  return parts.join(" · ");
}

/** "+12 % Vitesse de course". */
export function perkText(perk: PerkId, bonus: number): string {
  return `+${Math.round(bonus * 100)} % ${PERK_LABELS[perk]}`;
}

/** The characteristic (element) powering an item, if it is a weapon. */
export function weaponElement(id: ItemId): StatId | null {
  return isWeapon(id) ? ITEMS[id].stat : null;
}

/** "Élément : Terre (la Terre augmente ses dégâts)", or "" for an item that is not a weapon. */
export function elementHint(id: ItemId): string {
  const stat = weaponElement(id);
  return stat ? `Élément : ${STAT_LABELS[stat]} (chaque point de ${STAT_LABELS[stat]} augmente ses dégâts)` : "";
}
