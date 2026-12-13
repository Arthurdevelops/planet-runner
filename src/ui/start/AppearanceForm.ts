import { GAME_CONFIG } from "@/config/game.config";
import {
  BASE_OUTFITS,
  BODY_TYPES,
  COLOR_FIELDS,
  DEFAULT_APPEARANCE,
  FACIAL_HAIR,
  HAIR_STYLES,
  type Appearance,
} from "@/game/character/appearance";
import { el } from "../dom";

/** The choices of the form, in order: a style picked by name, or a color picked in a palette. */
type Field =
  | { readonly kind: "style"; readonly key: "body" | "hair" | "facialHair" | "outfit"; readonly label: string; readonly options: Readonly<Record<string, string>> }
  | { readonly kind: "color"; readonly key: keyof typeof COLOR_FIELDS; readonly label: string };

const FIELDS: readonly Field[] = [
  { kind: "style", key: "body", label: "Silhouette", options: BODY_TYPES },
  { kind: "color", key: "skin", label: "Couleur de peau" },
  { kind: "style", key: "hair", label: "Coiffure", options: HAIR_STYLES },
  { kind: "color", key: "hairColor", label: "Couleur des cheveux" },
  { kind: "style", key: "facialHair", label: "Pilosité", options: FACIAL_HAIR },
  { kind: "color", key: "eyes", label: "Yeux" },
  { kind: "style", key: "outfit", label: "Habits de base", options: BASE_OUTFITS },
  { kind: "color", key: "top", label: "Couleur du haut" },
  { kind: "color", key: "bottom", label: "Couleur du bas" },
];

/**
 * Every choice of a character's looks (silhouette, skin, hair, facial hair, eyes, base clothes): a button per style,
 * a swatch per color. Used by the character creation and by the metamorphosis potion. `onChange` hears every change.
 */
export class AppearanceForm {
  readonly root = el("div", "start__form");
  private readonly choices = new Map<string, HTMLButtonElement[]>();
  private current: Appearance = { ...DEFAULT_APPEARANCE };

  constructor(private readonly onChange: (appearance: Appearance) => void) {
    for (const field of FIELDS) this.root.append(this.createField(field));
  }

  get appearance(): Appearance {
    return { ...this.current };
  }

  /** Marks the chosen options, then tells `onChange`. */
  set(appearance: Appearance): void {
    this.current = { ...appearance };
    for (const field of FIELDS) {
      const buttons = this.choices.get(field.key)!;
      const chosen = field.kind === "style" ? Object.keys(field.options).indexOf(appearance[field.key]) : appearance[field.key];
      buttons.forEach((choice, index) => {
        choice.classList.toggle("start-chip--chosen", index === chosen);
        choice.setAttribute("aria-pressed", String(index === chosen));
      });
    }
    this.onChange(this.appearance);
  }

  /** One choice of the form: its label, then a button per style or a swatch per color. */
  private createField(field: Field): HTMLElement {
    const row = el("div", "start-field");
    const options = el("div", `start-field__options start-field__options--${field.kind}`);
    const buttons: HTMLButtonElement[] = [];
    if (field.kind === "style") {
      for (const [value, label] of Object.entries(field.options)) {
        buttons.push(button("start-chip", label, () => this.set({ ...this.current, [field.key]: value })));
      }
    } else {
      GAME_CONFIG.appearance[COLOR_FIELDS[field.key]].forEach((color, index) => {
        const swatch = button("start-swatch", "", () => this.set({ ...this.current, [field.key]: index }));
        swatch.style.setProperty("--swatch", hex(color));
        swatch.setAttribute("aria-label", `${field.label} ${index + 1}`);
        buttons.push(swatch);
      });
    }
    options.append(...buttons);
    this.choices.set(field.key, buttons);
    row.append(el("span", "start-field__label", field.label), options);
    return row;
  }
}

export function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const element = el("button", className, text);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
