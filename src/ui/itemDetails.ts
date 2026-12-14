import { GAME_CONFIG } from "@/config/game.config";
import { PERK_IDS, SPELL_STAT, STAT_IDS, statMultiplier, type StatId, type Stats } from "@/game/character/stats";
import { meleeProfile } from "@/game/combat/melee";
import { categoryOf, ITEM_IDS, ITEMS, type ItemCategory, type ItemId, type WeaponItem } from "@/game/items/catalog";
import { RARITY_COLORS, RARITY_LABELS, RESOURCES, type Rarity, type ResourceId } from "@/game/items/resources";
import { SPELLS, type SpellId } from "@/game/magic/spells";
import { el, icon } from "./dom";
import {
  HEART_ICON,
  ITEM_ICONS,
  MANA_ICON,
  PERK_ACCENTS,
  PERK_ICONS,
  SPELL_ICONS,
  SPELL_ACCENTS,
  STAT_ACCENTS,
  STAT_ICONS,
  WALLET_ICONS,
} from "./icons";
import { PERK_LABELS, STAT_LABELS, weaponEffect } from "./statTexts";

/** What an item is, in the singular. */
export const CATEGORY_NAMES: Readonly<Record<ItemCategory, string>> = {
  placeable: "Objet",
  consumable: "Consommable",
  weapon: "Arme",
  head: "Coiffe",
  torso: "Armure",
  back: "Cape",
  feet: "Bottes",
};

/** The character's characteristics (base and outfit), which make its weapons and spells hit harder. */
export type CharacterStats = Stats;

export function zeroStats(): CharacterStats {
  return Object.fromEntries(STAT_IDS.map((stat) => [stat, 0])) as Record<StatId, number>;
}

/** Each characteristic: its base points plus the outfit's. */
export function totalStats(base: Stats, bonus: Stats): CharacterStats {
  return Object.fromEntries(STAT_IDS.map((stat) => [stat, base[stat] + bonus[stat]])) as Record<StatId, number>;
}

/** "1,5" */
function number(value: number): string {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}

/** "1,2 – 2,4", or "2" when both ends are the same. */
function range(min: number, max: number): string {
  return Math.abs(max - min) < 0.05 ? number(min) : `${number(min)} – ${number(max)}`;
}

/** A line of the details: an icon in its color, what it is, and its value. */
export function statLine(svg: string, color: string, label: string, value: string): HTMLElement {
  const line = el("div", "item-stat");
  line.style.setProperty("--stat", color);
  line.append(icon(svg, "item-stat__icon"), el("span", "item-stat__label", label), el("span", "item-stat__value", value));
  return line;
}

/** A sentence under the lines: a special effect, or a muted remark. */
export function note(text: string, muted = false): HTMLElement {
  return el("p", `item-note${muted ? " item-note--muted" : ""}`, text);
}

/**
 * What a weapon does, with the character's `stats`: its element, its damage per hit (per move of the combo, or from a
 * quick shot to a full charge), its attack speed, the effect of its element and its special abilities.
 */
export function weaponLines(item: WeaponItem, stats: CharacterStats): HTMLElement[] {
  const points = stats[item.stat];
  const multiplier = statMultiplier(points) * item.power;
  const lines = [statLine(STAT_ICONS[item.stat], STAT_ACCENTS[item.stat], "Élément", STAT_LABELS[item.stat])];
  const damage = (label: string, value: string) => statLine(ITEM_ICONS[item.id], RARITY_COLORS[item.rarity], label, value);
  const notes: string[] = [];

  if (item.attack === "swing") {
    const profile = meleeProfile(item.id)!;
    const moves = GAME_CONFIG.sword.moves;
    const hits = profile.combo.flat().map((move) => moves[move].damage * profile.damage * multiplier);
    lines.push(damage("Dégâts par coup", range(Math.min(...hits), Math.max(...hits))));
    lines.push(statLine(ITEM_ICONS[item.id], "var(--muted)", "Vitesse d'attaque", `×${number(profile.speed)}`));
    lines.push(statLine(ITEM_ICONS[item.id], "var(--muted)", "Combo", `${profile.combo.length} coups`));
    if (profile.slam) {
      notes.push(`Coup vertical : onde de choc de ${number(profile.slam.damage * multiplier)} dégâts autour, étourdit ${number(profile.slam.stun)} s.`);
    }
    if (profile.chill) notes.push(`Chaque coup ralentit l'ennemi de ${Math.round((1 - profile.chill.slow) * 100)} % pendant ${number(profile.chill.duration)} s.`);
    if (profile.focus) {
      const { cost, power, echo } = profile.focus;
      notes.push(`En main : sorts ${Math.round((1 - cost) * 100)} % moins chers et ×${number(power)} plus forts.`);
      if (echo) notes.push(`Un sort sur ${echo} sans temps de recharge.`);
    }
    if (profile.offhand) notes.push("Une lame dans chaque main.");
  } else if (item.attack === "return") {
    const hit = GAME_CONFIG.chakram.damage * multiplier;
    lines.push(damage("Dégâts par passage", number(hit)));
    notes.push("Tranche à l'aller comme au retour.");
    if (item.bounces) notes.push(`Rebondit jusqu'à ${item.bounces} fois d'ennemi en ennemi.`);
  } else {
    const config = item.attack === "throw" ? GAME_CONFIG.spear : GAME_CONFIG[item.type as "bow" | "crossbow"];
    const [min, max] = config.damage;
    lines.push(damage(item.attack === "throw" ? "Dégâts (rapide → chargé)" : "Dégâts (rapide → bandé)", range(min * multiplier, max * multiplier)));
    if (item.attack === "throw") notes.push(item.recall ? `Revient seule dans ta main ${number(item.recall)} s après s'être plantée.` : "Transperce tous les ennemis sur son passage. Va la ramasser ensuite.");
    if ("pierces" in config && config.pierces > 1) notes.push(`Traverse jusqu'à ${config.pierces} ennemis.`);
    if (item.volley) notes.push(`Décoche ${item.volley.arrows} flèches en éventail.`);
  }

  const effect = weaponEffect(item.id);
  if (effect) notes.push(effect);
  return [
    ...lines,
    ...notes.map((text) => note(text)),
    note(
      points > 0
        ? `Avec tes ${points} points de ${STAT_LABELS[item.stat]} (+${Math.round((statMultiplier(points) - 1) * 100)} %).`
        : `Chaque point de ${STAT_LABELS[item.stat]} augmente ses dégâts.`,
      true,
    ),
  ];
}

/** What an item gives: a weapon's damage, an outfit item's bonus, a potion's effect. */
export function itemLines(id: ItemId, stats: CharacterStats): HTMLElement[] {
  const item = ITEMS[id];
  if (item.kind === "weapon") return weaponLines(item, stats);
  if (item.kind === "consumable") {
    if (item.effect === "heal") return [statLine(HEART_ICON, "var(--health)", "Points de vie rendus", `+${item.amount}`)];
    if (item.effect === "mana") return [statLine(MANA_ICON, "var(--mana)", "Magie rendue", `+${item.amount}`)];
    return [];
  }
  if (item.kind !== "cosmetic") return [];
  const lines: HTMLElement[] = [];
  if (item.health > 0) lines.push(statLine(HEART_ICON, "var(--health)", "Points de vie", `+${item.health}`));
  for (const stat of STAT_IDS) {
    const points = item.stats[stat];
    if (points) lines.push(statLine(STAT_ICONS[stat], STAT_ACCENTS[stat], STAT_LABELS[stat], `+${points}`));
  }
  for (const perk of PERK_IDS) {
    const bonus = item.perks[perk];
    if (bonus) lines.push(statLine(PERK_ICONS[perk], PERK_ACCENTS[perk], PERK_LABELS[perk], `+${Math.round(bonus * 100)} %`));
  }
  return lines;
}

/** Name, rarity and kind over a description, then what the thing gives. */
function card(name: string, kind: string, description: string, lines: readonly HTMLElement[], rarity?: Rarity): HTMLElement[] {
  const head = el("div", "item-tip__head");
  if (rarity) {
    head.style.setProperty("--rarity", RARITY_COLORS[rarity]);
    head.append(el("span", "item-tip__rarity", RARITY_LABELS[rarity]));
  }
  head.append(el("strong", "item-tip__name", name), el("span", "item-tip__kind", kind));
  const parts = [head, el("p", "item-tip__desc", description)];
  if (lines.length) {
    const box = el("div", "item-tip__lines");
    box.append(...lines);
    parts.push(box);
  }
  return parts;
}

/** The tooltip of an item. */
export function itemTip(id: ItemId, stats: CharacterStats): HTMLElement[] {
  const item = ITEMS[id];
  return card(item.label, CATEGORY_NAMES[categoryOf(id)], item.description, itemLines(id, stats), item.rarity);
}

/** The tooltip of a spell: its cost, its cooldown and its damage or healing, with the character's Intelligence. */
export function spellTip(id: SpellId, stats: CharacterStats): HTMLElement[] {
  const { label, description, cost, cooldown } = SPELLS[id];
  const multiplier = statMultiplier(stats[SPELL_STAT]);
  const lines = [
    id === "fireball"
      ? statLine(SPELL_ICONS[id], SPELL_ACCENTS[id], "Dégâts (zone)", number(GAME_CONFIG.spells.fireball.damage * multiplier))
      : statLine(HEART_ICON, "var(--health)", "Soin", `+${Math.round(GAME_CONFIG.spells.heal.amount * multiplier)}`),
    statLine(MANA_ICON, "var(--mana)", "Coût", `${cost} magie`),
    statLine(SPELL_ICONS[id], "var(--muted)", "Recharge", `${number(cooldown)} s`),
    note(`Chaque point de ${STAT_LABELS[SPELL_STAT]} le rend plus puissant.`, true),
  ];
  return card(label, "Sort", description, lines);
}

/** The tooltip of a resource: who drops it and what it is used for. */
export function resourceTip(id: ResourceId): HTMLElement[] {
  const { label, rarity, source } = RESOURCES[id];
  const uses = ITEM_IDS.filter((item) => (ITEMS[item].cost[id] ?? 0) > 0).map((item) => ITEMS[item].label);
  const lines = [statLine(WALLET_ICONS[id], RARITY_COLORS[rarity], "Lâché par", source)];
  if (uses.length) lines.push(note(`Sert à fabriquer : ${uses.join(", ")}.`));
  return card(label, "Ressource", "Récupérée sur les ennemis vaincus, elle sert à fabriquer des tenues chez le marchand d'armes.", lines, rarity);
}
