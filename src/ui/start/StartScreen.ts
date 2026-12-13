import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { PlayedCharacter } from "@/app/Game";
import type { RosterEntry, SaveRoster } from "@/app/SaveRoster";
import {
  BASE_OUTFITS,
  BODY_TYPES,
  cleanName,
  COLOR_FIELDS,
  DEFAULT_APPEARANCE,
  FACIAL_HAIR,
  HAIR_STYLES,
  lookOf,
  randomAppearance,
  type Appearance,
} from "@/game/character/appearance";
import { el } from "../dom";
import { CharacterPreview } from "./CharacterPreview";

/** The choices of the creation form, in order: a style picked by name, or a color picked in a palette. */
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

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/**
 * The screen shown when the app opens, before any game: the characters of this browser (last played first),
 * one selected and shown turning on a stage, to resume (`Jouer`) or delete; and the creation of a new character
 * (name, silhouette, skin, hair, facial hair, eyes, base clothes), previewed live. With no character yet, it
 * opens on the creation. Picking or creating a character calls `onPlay`.
 */
export class StartScreen implements Disposable {
  private readonly root = el("div", "start");
  private readonly preview = new CharacterPreview();
  private readonly rosterView = el("section", "start__view");
  private readonly createView = el("section", "start__view");
  private readonly list = el("div", "start__list");
  private readonly playButton = el("button", "start__primary", "Jouer");
  private readonly nameInput = el("input", "start__name");
  private readonly choices = new Map<string, HTMLButtonElement[]>();
  private entries: RosterEntry[] = [];
  private selected: RosterEntry | null = null;
  private appearance: Appearance = { ...DEFAULT_APPEARANCE };
  /** The card whose delete button asks for confirmation. */
  private confirming: string | null = null;

  constructor(
    container: HTMLElement,
    private readonly roster: SaveRoster,
    private readonly onPlay: (character: PlayedCharacter) => void,
  ) {
    const title = el("header", "start__header");
    title.append(el("h1", "start__title", "Planet Runner"), el("p", "start__subtitle", "Choisis ton aventurier"));

    // The roster: the cards, then play or start over.
    const newGame = button("start__secondary", "+ Nouvelle partie", () => this.showCreation());
    this.playButton.type = "button";
    this.playButton.addEventListener("click", () => this.play());
    const rosterActions = el("div", "start__actions");
    rosterActions.append(newGame, this.playButton);
    this.rosterView.append(el("h2", "start__heading", "Personnages"), this.list, rosterActions);

    // The creation: a name, then every choice.
    this.nameInput.type = "text";
    this.nameInput.maxLength = GAME_CONFIG.appearance.nameLength;
    this.nameInput.placeholder = "Nom du personnage";
    this.nameInput.setAttribute("aria-label", "Nom du personnage");
    this.nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") this.create();
    });
    const form = el("div", "start__form");
    for (const field of FIELDS) form.append(this.createField(field));
    const random = button("start__secondary", "Aléatoire", () => this.setAppearance(randomAppearance()));
    const back = button("start__secondary start__back", "← Retour", () => this.showRoster());
    const create = button("start__primary", "Commencer l'aventure", () => this.create());
    const createActions = el("div", "start__actions");
    createActions.append(back, random, create);
    this.createView.append(el("h2", "start__heading", "Nouveau personnage"), this.nameInput, form, createActions);

    const panel = el("div", "start__panel");
    panel.append(this.rosterView, this.createView);
    const body = el("div", "start__body");
    body.append(panel, this.preview.root);
    this.root.append(title, body);
    container.append(this.root);
    window.addEventListener("keydown", this.onKey);

    this.entries = roster.list();
    if (this.entries.length > 0) this.showRoster();
    else this.showCreation();
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    this.preview.dispose();
    this.root.remove();
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && !this.createView.hidden && this.entries.length > 0) this.showRoster();
    else if (event.key === "Enter" && !this.rosterView.hidden) this.play();
  };

  private showRoster(): void {
    this.createView.hidden = true;
    this.rosterView.hidden = false;
    this.confirming = null;
    this.renderList();
    this.select(this.selected && this.entries.includes(this.selected) ? this.selected : (this.entries[0] ?? null));
  }

  private showCreation(): void {
    this.rosterView.hidden = true;
    this.createView.hidden = false;
    // The way back only leads somewhere if there is a character to go back to.
    this.createView.querySelector<HTMLElement>(".start__back")!.hidden = this.entries.length === 0;
    this.nameInput.value = "";
    this.setAppearance({ ...DEFAULT_APPEARANCE });
    this.nameInput.focus();
  }

  private renderList(): void {
    this.list.replaceChildren(
      ...this.entries.map((entry) => {
        const card = el("div", "start-card");
        card.classList.toggle("start-card--selected", entry === this.selected);
        const pick = button("start-card__pick", "", () => this.select(entry));
        pick.addEventListener("dblclick", () => this.play());
        const { label } = GAME_CONFIG.worlds[entry.world];
        const meta = `Niveau ${entry.level} · ${label}`;
        pick.append(
          swatches(entry.profile.appearance),
          el("span", "start-card__name", entry.profile.name),
          el("span", "start-card__meta", meta),
          el("span", "start-card__date", entry.savedAt ? `Joué le ${DATE_FORMAT.format(entry.savedAt)}` : ""),
        );
        // Deleting takes a second click, on the same button.
        const confirming = this.confirming === entry.id;
        const remove = button(`start-card__delete${confirming ? " start-card__delete--confirm" : ""}`, confirming ? "Supprimer ?" : "✕", () =>
          this.remove(entry),
        );
        remove.title = confirming ? "Cliquer à nouveau pour supprimer définitivement" : `Supprimer ${entry.profile.name}`;
        card.append(pick, remove);
        return card;
      }),
    );
  }

  private select(entry: RosterEntry | null): void {
    this.selected = entry;
    this.playButton.disabled = entry === null;
    for (const card of this.list.children) {
      card.classList.toggle("start-card--selected", this.entries[[...this.list.children].indexOf(card)] === entry);
    }
    this.preview.show(entry ? lookOf(entry.profile.appearance) : null);
  }

  private remove(entry: RosterEntry): void {
    if (this.confirming !== entry.id) {
      this.confirming = entry.id;
      this.renderList();
      return;
    }
    this.roster.remove(entry.id);
    this.entries = this.roster.list();
    this.confirming = null;
    if (this.entries.length === 0) this.showCreation();
    else this.showRoster();
  }

  private play(): void {
    if (this.selected) this.onPlay({ id: this.selected.id, profile: this.selected.profile });
  }

  private create(): void {
    const name = cleanName(this.nameInput.value) || "Aventurier";
    this.onPlay({ id: this.roster.createId(), profile: { name, appearance: { ...this.appearance } } });
  }

  /** One choice of the form: its label, then a button per style or a swatch per color. */
  private createField(field: Field): HTMLElement {
    const row = el("div", "start-field");
    const options = el("div", `start-field__options start-field__options--${field.kind}`);
    const buttons: HTMLButtonElement[] = [];
    if (field.kind === "style") {
      for (const [value, label] of Object.entries(field.options)) {
        buttons.push(button("start-chip", label, () => this.setAppearance({ ...this.appearance, [field.key]: value })));
      }
    } else {
      GAME_CONFIG.appearance[COLOR_FIELDS[field.key]].forEach((color, index) => {
        const swatch = button("start-swatch", "", () => this.setAppearance({ ...this.appearance, [field.key]: index }));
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

  /** Marks the chosen options and shows the figurine as it now looks. */
  private setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    for (const field of FIELDS) {
      const buttons = this.choices.get(field.key)!;
      const chosen = field.kind === "style" ? Object.keys(field.options).indexOf(appearance[field.key]) : appearance[field.key];
      buttons.forEach((choice, index) => {
        choice.classList.toggle("start-chip--chosen", index === chosen);
        choice.setAttribute("aria-pressed", String(index === chosen));
      });
    }
    this.preview.show(lookOf(appearance));
  }
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const element = el("button", className, text);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Three dots of a character's colors (skin, hair, top), to tell the cards apart at a glance. */
function swatches(appearance: Appearance): HTMLElement {
  const look = lookOf(appearance);
  const dots = el("span", "start-card__colors");
  for (const color of [look.skinColor, look.hairColor, look.shirtColor]) {
    const dot = el("span", "start-card__dot");
    dot.style.background = hex(color);
    dots.append(dot);
  }
  return dots;
}
