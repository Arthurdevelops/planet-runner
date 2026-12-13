import { GAME_CONFIG } from "@/config/game.config";

/** Silhouette of the figurine: broad shoulders, or a slimmer one with lashes and rosy cheeks. */
export type BodyType = "masculine" | "feminine";
export type HairStyle = "shaved" | "short" | "spiky" | "bob" | "ponytail" | "long" | "bun";
export type FacialHair = "none" | "mustache" | "goatee" | "beard";
/** Cut of the base clothes worn under any outfit piece. */
export type BaseOutfit = "tshirt" | "tunic" | "dress";

type AppearanceConfig = typeof GAME_CONFIG.appearance;
/** The palettes a color is picked from. */
export type PaletteId = "skinTones" | "hairColors" | "eyeColors" | "topColors" | "bottomColors";

/** How a character looks, chosen at its creation: styles by name, colors by their index in the palettes. */
export interface Appearance {
  body: BodyType;
  skin: number;
  hair: HairStyle;
  hairColor: number;
  facialHair: FacialHair;
  eyes: number;
  outfit: BaseOutfit;
  top: number;
  bottom: number;
}

/** A character: its name and its looks. */
export interface Profile {
  name: string;
  appearance: Appearance;
}

export const BODY_TYPES: Readonly<Record<BodyType, string>> = { masculine: "Masculin", feminine: "Féminin" };
export const HAIR_STYLES: Readonly<Record<HairStyle, string>> = {
  shaved: "Rasé",
  short: "Courts",
  spiky: "En pétard",
  bob: "Carré",
  ponytail: "Queue de cheval",
  long: "Longs",
  bun: "Chignon",
};
export const FACIAL_HAIR: Readonly<Record<FacialHair, string>> = {
  none: "Aucune",
  mustache: "Moustache",
  goatee: "Bouc",
  beard: "Barbe",
};
export const BASE_OUTFITS: Readonly<Record<BaseOutfit, string>> = { tshirt: "T-shirt", tunic: "Tunique", dress: "Robe" };

/** The look of the very first character (and of the games saved before characters could be customized). */
export const DEFAULT_APPEARANCE: Readonly<Appearance> = {
  body: "masculine",
  skin: 0,
  hair: "short",
  hairColor: 0,
  facialHair: "none",
  eyes: 0,
  outfit: "tshirt",
  top: 0,
  bottom: 0,
};

/** Which palette each color field picks from. */
export const COLOR_FIELDS = {
  skin: "skinTones",
  hairColor: "hairColors",
  eyes: "eyeColors",
  top: "topColors",
  bottom: "bottomColors",
} as const satisfies Partial<Record<keyof Appearance, PaletteId>>;

/** The colors and shapes the figurine is modeled from. */
export interface CharacterLook {
  readonly skinColor: number;
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoeColor: number;
  readonly eyeColor: number;
  readonly body: BodyType;
  readonly hair: HairStyle;
  readonly hairColor: number;
  readonly facialHair: FacialHair;
  readonly outfit: BaseOutfit;
}

/** The figurine of an appearance. */
export function lookOf(appearance: Appearance, config: AppearanceConfig = GAME_CONFIG.appearance): CharacterLook {
  return {
    skinColor: config.skinTones[appearance.skin],
    shirtColor: config.topColors[appearance.top],
    pantsColor: config.bottomColors[appearance.bottom],
    shoeColor: GAME_CONFIG.character.shoeColor,
    eyeColor: config.eyeColors[appearance.eyes],
    body: appearance.body,
    hair: appearance.hair,
    hairColor: config.hairColors[appearance.hairColor],
    facialHair: appearance.facialHair,
    outfit: appearance.outfit,
  };
}

/** A random look, for the dice button of the creation screen. */
export function randomAppearance(config: AppearanceConfig = GAME_CONFIG.appearance): Appearance {
  const pick = <T>(values: readonly T[]): T => values[Math.floor(Math.random() * values.length)];
  const index = (palette: PaletteId) => Math.floor(Math.random() * config[palette].length);
  const body = pick(Object.keys(BODY_TYPES) as BodyType[]);
  return {
    body,
    skin: index("skinTones"),
    hair: pick(Object.keys(HAIR_STYLES) as HairStyle[]),
    hairColor: index("hairColors"),
    // Facial hair stays the exception.
    facialHair: Math.random() < (body === "masculine" ? 0.5 : 0.08) ? pick(["mustache", "goatee", "beard"] as const) : "none",
    eyes: index("eyeColors"),
    outfit: pick(Object.keys(BASE_OUTFITS) as BaseOutfit[]),
    top: index("topColors"),
    bottom: index("bottomColors"),
  };
}

/** Checks a saved appearance; anything missing or out of range falls back to the default. */
export function parseAppearance(value: unknown, config: AppearanceConfig = GAME_CONFIG.appearance): Appearance {
  const saved = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const choice = <T extends string>(key: keyof Appearance, options: Readonly<Record<T, string>>): T =>
    (typeof saved[key] === "string" && saved[key] in options ? saved[key] : DEFAULT_APPEARANCE[key]) as T;
  const color = (key: keyof typeof COLOR_FIELDS): number => {
    const index = saved[key];
    const valid = typeof index === "number" && Number.isInteger(index) && index >= 0 && index < config[COLOR_FIELDS[key]].length;
    return valid ? index : DEFAULT_APPEARANCE[key];
  };
  return {
    body: choice("body", BODY_TYPES),
    skin: color("skin"),
    hair: choice("hair", HAIR_STYLES),
    hairColor: color("hairColor"),
    facialHair: choice("facialHair", FACIAL_HAIR),
    eyes: color("eyes"),
    outfit: choice("outfit", BASE_OUTFITS),
    top: color("top"),
    bottom: color("bottom"),
  };
}

/** A trimmed name, cut to the allowed length; empty when there is nothing left. */
export function cleanName(name: string, config: AppearanceConfig = GAME_CONFIG.appearance): string {
  return name.replace(/\s+/g, " ").trim().slice(0, config.nameLength);
}

/** A saved profile, or the default one (`fallbackName`) for a game saved before characters had one. */
export function parseProfile(value: unknown, fallbackName = "Aventurier"): Profile {
  const saved = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const name = typeof saved.name === "string" ? cleanName(saved.name) : "";
  return { name: name || fallbackName, appearance: parseAppearance(saved.appearance) };
}
