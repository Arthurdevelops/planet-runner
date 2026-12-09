import { GAME_CONFIG } from "@/config/game.config";

export type ItemId = keyof typeof GAME_CONFIG.items;

export interface ItemDefinition {
  readonly id: ItemId;
  readonly label: string;
  readonly description: string;
  /** Cost in gems. */
  readonly price: number;
  /** Collision radius once placed on the planet. */
  readonly footprint: number;
  /** Uniform scale of the model while the player carries it. */
  readonly carryScale: number;
}

const TEXTS: Record<ItemId, Pick<ItemDefinition, "label" | "description">> = {
  campfire: { label: "Feu de camp", description: "De quoi se réchauffer à la tombée de la nuit." },
  tent: { label: "Tente", description: "Un abri douillet pour dormir sous les étoiles." },
  chair: { label: "Chaise de camping", description: "Idéale pour contempler l'horizon." },
};

/** Item ids in display order. */
export const ITEM_IDS = Object.keys(GAME_CONFIG.items) as ItemId[];

/** Static item catalog: texts plus the tunables from `GAME_CONFIG.items`. */
export const ITEMS = Object.fromEntries(
  ITEM_IDS.map((id) => [id, { id, ...TEXTS[id], ...GAME_CONFIG.items[id] }]),
) as Record<ItemId, ItemDefinition>;
