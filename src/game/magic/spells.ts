import { GAME_CONFIG } from "@/config/game.config";

/** Every spell that can be put in the spell slot. */
export type SpellId = keyof typeof GAME_CONFIG.spells;

/** How the character casts with its free (left) hand: thrust forward (fireball) or raised high (healing). */
export type CastGesture = "thrust" | "raise";

/** In `GAME_CONFIG.spells` key order: the order the spell slot cycles through. */
export const SPELL_IDS = Object.keys(GAME_CONFIG.spells) as SpellId[];

export interface SpellDefinition {
  readonly id: SpellId;
  readonly label: string;
  readonly description: string;
  /** Mana spent per cast. */
  readonly cost: number;
  /** Seconds before the next cast. */
  readonly cooldown: number;
}

const TEXTS: Readonly<Record<SpellId, { label: string; description: string }>> = {
  fireball: { label: "Boule de feu", description: "Explose sur le premier ennemi touché et brûle tout autour" },
  heal: { label: "Soin", description: `Rend ${GAME_CONFIG.spells.heal.amount} points de vie` },
};

/** Static description of every spell (texts and costs), for the game and the UI alike. */
export const SPELLS: Readonly<Record<SpellId, SpellDefinition>> = Object.fromEntries(
  SPELL_IDS.map((id) => {
    const { cost, cooldown } = GAME_CONFIG.spells[id];
    return [id, { id, ...TEXTS[id], cost, cooldown }];
  }),
) as Record<SpellId, SpellDefinition>;

export function isSpellId(value: unknown): value is SpellId {
  return typeof value === "string" && (SPELL_IDS as readonly string[]).includes(value);
}

/** The spell after `spell` in the cycle. */
export function nextSpell(spell: SpellId): SpellId {
  return SPELL_IDS[(SPELL_IDS.indexOf(spell) + 1) % SPELL_IDS.length];
}
