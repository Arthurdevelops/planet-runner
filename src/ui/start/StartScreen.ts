import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { PlayedCharacter } from "@/app/Game";
import type { RosterEntry, SaveRoster } from "@/app/SaveRoster";
import { cleanName, DEFAULT_APPEARANCE, lookOf, randomAppearance, type Appearance } from "@/game/character/appearance";
import { el } from "../dom";
import { AppearanceForm, button, hex } from "./AppearanceForm";
import { CharacterPreview } from "./CharacterPreview";

const DATE_FORMAT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** The steps of the start screen: the title ("press start"), the main menu, the characters, the creation. */
type View = "title" | "menu" | "roster" | "create";

/** An entry of the main menu. */
interface MenuItem {
  readonly button: HTMLButtonElement;
  readonly sub: HTMLElement;
  readonly action: () => void;
}

/**
 * The screen shown when the app opens, before any game, like a video game's title screen: a starry backdrop with
 * a planet turning on it, the logo and a "press any key" prompt. Then the main menu (keyboard or mouse):
 * continue with the last character played, pick one of the characters of this browser (shown turning on a
 * stage, to play or delete), or create a new one (name, silhouette, skin, hair, facial hair, eyes, base clothes),
 * previewed live. Picking or creating a character calls `onPlay`.
 */
export class StartScreen implements Disposable {
  private readonly root = el("div", "start");
  private readonly preview = new CharacterPreview();
  private readonly plateName = el("span", "start-plate__name");
  private readonly plateMeta = el("span", "start-plate__meta");
  private readonly menuView = el("section", "start__view start__view--menu");
  private readonly rosterView = el("section", "start__view");
  private readonly createView = el("section", "start__view");
  private readonly list = el("div", "start__list");
  private readonly playButton = el("button", "start__primary", "Jouer ▸");
  private readonly nameInput = el("input", "start__name");
  private readonly form = new AppearanceForm((appearance) => this.preview.show(lookOf(appearance)));
  private readonly menu: MenuItem[];
  private view: View = "title";
  /** Where the creation goes back to. */
  private createdFrom: View = "menu";
  private activeItem = 0;
  private entries: RosterEntry[] = [];
  private selected: RosterEntry | null = null;
  /** The card whose delete button asks for confirmation. */
  private confirming: string | null = null;

  constructor(
    container: HTMLElement,
    private readonly roster: SaveRoster,
    private readonly onPlay: (character: PlayedCharacter) => void,
  ) {
    // The title: logo, tagline and the blinking prompt.
    const logo = el("h1", "start-logo");
    logo.append(el("span", "start-logo__top", "Planet"), el("span", "start-logo__bottom", "Runner"));
    const tagline = el("p", "start__tagline", "Un univers de planètes à explorer");
    const prompt = el("p", "start__prompt", "Appuie sur une touche pour commencer");
    const brand = el("div", "start__brand");
    brand.append(logo, tagline, prompt);

    // The main menu.
    this.menu = [
      this.menuItem("Continuer", () => this.continueLast()),
      this.menuItem("Personnages", () => this.show("roster")),
      this.menuItem("Nouvelle partie", () => this.showCreation()),
    ];
    const menuList = el("nav", "start-menu");
    menuList.setAttribute("aria-label", "Menu principal");
    for (const item of this.menu) menuList.append(item.button);
    this.menuView.append(menuList);

    // The roster: the cards, then play or start over.
    this.playButton.type = "button";
    this.playButton.addEventListener("click", () => this.play());
    const rosterActions = el("div", "start__actions");
    rosterActions.append(
      button("start__secondary", "← Retour", () => this.show("menu")),
      button("start__secondary", "+ Nouveau", () => this.showCreation()),
      this.playButton,
    );
    this.rosterView.append(heading("Personnages"), this.list, rosterActions);

    // The creation: a name, then every choice.
    this.nameInput.type = "text";
    this.nameInput.maxLength = GAME_CONFIG.appearance.nameLength;
    this.nameInput.placeholder = "Nom du personnage";
    this.nameInput.setAttribute("aria-label", "Nom du personnage");
    this.nameInput.addEventListener("input", () => this.setPlate(cleanName(this.nameInput.value) || "Nouvel aventurier", "Création"));
    this.nameInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") this.create();
    });
    const createActions = el("div", "start__actions");
    createActions.append(
      button("start__secondary", "← Retour", () => this.back()),
      button("start__secondary", "Aléatoire", () => this.form.set(randomAppearance())),
      button("start__primary", "Commencer l'aventure ▸", () => this.create()),
    );
    this.createView.append(heading("Nouveau personnage"), this.nameInput, this.form.root, createActions);

    const panel = el("div", "start__panel");
    panel.append(this.menuView, this.rosterView, this.createView);
    const plate = el("div", "start-plate");
    plate.append(this.plateName, this.plateMeta);
    const stage = el("div", "start__stage");
    stage.append(el("div", "start__halo"), this.preview.root, plate);
    const body = el("div", "start__body");
    body.append(panel, stage);

    const hints = el("footer", "start__hints");
    hints.append(hint("↑ ↓", "Naviguer"), hint("Entrée", "Valider"), hint("Échap", "Retour"));
    const version = el("span", "start__version", "v0.1.0");

    this.root.append(backdrop(), brand, body, hints, version);
    container.append(this.root);
    window.addEventListener("keydown", this.onKey);
    this.root.addEventListener("pointerdown", this.onTitlePointer);

    this.entries = roster.list();
    this.show("title");
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    this.preview.dispose();
    this.root.remove();
  }

  private menuItem(label: string, action: () => void): MenuItem {
    const item = el("button", "start-menu__item");
    item.type = "button";
    const sub = el("span", "start-menu__sub");
    item.append(el("span", "start-menu__label", label), sub);
    item.addEventListener("click", action);
    item.addEventListener("pointerenter", () => this.focusItem(this.menu.findIndex((other) => other.button === item)));
    item.addEventListener("focus", () => this.focusItem(this.menu.findIndex((other) => other.button === item), false));
    return { button: item, sub, action };
  }

  private readonly onTitlePointer = (): void => {
    if (this.view === "title") this.show("menu");
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.view === "title") {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      this.show("menu");
      return;
    }
    if (event.key === "Escape") {
      this.back();
      return;
    }
    if (this.view === "menu" && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      this.moveFocus(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    const confirm = event.key === "Enter" || (event.key === " " && this.view === "menu");
    if (!confirm) return;
    // A focused button answers Enter by itself; a character card plays.
    const target = event.target as HTMLElement | null;
    const onCard = target?.classList.contains("start-card__pick") ?? false;
    if (target instanceof HTMLButtonElement && !onCard) return;
    if (this.view === "menu") {
      event.preventDefault();
      this.menu[this.activeItem]?.action();
    } else if (this.view === "roster") this.play();
  };

  private back(): void {
    if (this.view === "create") this.show(this.createdFrom);
    else if (this.view === "roster") this.show("menu");
    else if (this.view === "menu") this.show("title");
  }

  private show(view: View): void {
    this.view = view;
    this.root.dataset.view = view;
    this.menuView.hidden = view !== "menu";
    this.rosterView.hidden = view !== "roster";
    this.createView.hidden = view !== "create";
    this.confirming = null;
    if (view === "menu") this.showMenu();
    else if (view === "roster") this.showRoster();
  }

  private showMenu(): void {
    this.entries = this.roster.list();
    const last = this.entries[0];
    const [continueItem, rosterItem] = this.menu;
    continueItem.button.hidden = !last;
    rosterItem.button.hidden = this.entries.length === 0;
    if (last) continueItem.sub.textContent = `${last.profile.name} · Niveau ${last.level} · ${GAME_CONFIG.worlds[last.world].label}`;
    const count = this.entries.length;
    rosterItem.sub.textContent = `${count} aventurier${count > 1 ? "s" : ""}`;
    this.menu[2].sub.textContent = "Créer un nouvel aventurier";
    this.focusItem(this.menu.findIndex((item) => !item.button.hidden));
    this.showEntry(last ?? null);
  }

  private showRoster(): void {
    this.entries = this.roster.list();
    if (this.entries.length === 0) {
      this.show("menu");
      return;
    }
    this.renderList();
    this.select(this.selected && this.entries.includes(this.selected) ? this.selected : (this.entries[0] ?? null));
  }

  private showCreation(): void {
    if (this.view !== "create") this.createdFrom = this.view === "roster" ? "roster" : "menu";
    this.show("create");
    this.nameInput.value = "";
    this.form.set({ ...DEFAULT_APPEARANCE });
    this.setPlate("Nouvel aventurier", "Création");
    this.nameInput.focus();
  }

  /**
   * Highlights a menu entry. The keyboard focus only follows when it already is in the menu (Tab): otherwise the
   * key that left the title (Space goes off on key up) would click the entry it just landed on.
   */
  private focusItem(index: number, moveFocus = true): void {
    if (index < 0) return;
    this.activeItem = index;
    this.menu.forEach((item, other) => item.button.classList.toggle("start-menu__item--active", other === index));
    const focused = this.menu.some((item) => item.button === document.activeElement);
    if (moveFocus && focused) this.menu[index].button.focus();
  }

  /** The next (or previous) visible menu entry, wrapping around. */
  private moveFocus(step: 1 | -1): void {
    const count = this.menu.length;
    for (let offset = 1; offset <= count; offset++) {
      const index = (this.activeItem + step * offset + count * count) % count;
      if (!this.menu[index].button.hidden) {
        this.focusItem(index);
        return;
      }
    }
  }

  private renderList(): void {
    this.list.replaceChildren(
      ...this.entries.map((entry) => {
        const card = el("div", "start-card");
        card.classList.toggle("start-card--selected", entry === this.selected);
        const pick = button("start-card__pick", "", () => this.select(entry));
        pick.addEventListener("dblclick", () => this.play());
        pick.append(
          swatches(entry.profile.appearance),
          el("span", "start-card__name", entry.profile.name),
          el("span", "start-card__meta", `Niveau ${entry.level} · ${GAME_CONFIG.worlds[entry.world].label}`),
          el("span", "start-card__date", entry.savedAt ? `Joué le ${DATE_FORMAT.format(entry.savedAt)}` : ""),
          el("span", "start-card__level", String(entry.level)),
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
    [...this.list.children].forEach((card, index) => card.classList.toggle("start-card--selected", this.entries[index] === entry));
    this.showEntry(entry);
  }

  /** The figurine of `entry` on the stage, with its name plate (a default figurine when there is none). */
  private showEntry(entry: RosterEntry | null): void {
    this.preview.show(lookOf(entry ? entry.profile.appearance : DEFAULT_APPEARANCE));
    if (entry) this.setPlate(entry.profile.name, `Niveau ${entry.level} · ${GAME_CONFIG.worlds[entry.world].label}`);
    else this.setPlate("Nouvel aventurier", "Ton aventure commence ici");
  }

  private setPlate(name: string, meta: string): void {
    this.plateName.textContent = name;
    this.plateMeta.textContent = meta;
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
    this.show(this.entries.length === 0 ? "menu" : "roster");
  }

  private continueLast(): void {
    const last = this.entries[0];
    if (last) this.onPlay({ id: last.id, profile: last.profile });
  }

  private play(): void {
    if (this.selected) this.onPlay({ id: this.selected.id, profile: this.selected.profile });
  }

  private create(): void {
    const name = cleanName(this.nameInput.value) || "Aventurier";
    this.onPlay({ id: this.roster.createId(), profile: { name, appearance: this.form.appearance } });
  }
}

function heading(text: string): HTMLElement {
  const title = el("h2", "start__heading");
  title.append(el("span", "start__heading-mark", "◆"), text);
  return title;
}

function hint(key: string, label: string): HTMLElement {
  const item = el("span", "start__hint");
  item.append(el("kbd", "key", key), label);
  return item;
}

/**
 * The scenery behind everything: drifting star layers, a nebula, and the home planet turning, ringed, with a moon
 * on its orbit. Pure CSS, so the start screen costs no extra renderer.
 */
function backdrop(): HTMLElement {
  const scenery = el("div", "start-sky");
  scenery.setAttribute("aria-hidden", "true");
  const planet = el("div", "start-planet");
  planet.append(el("div", "start-planet__surface"), el("div", "start-planet__shade"));
  const moon = el("div", "start-moon");
  moon.append(el("div", "start-moon__body"));
  const system = el("div", "start-system");
  system.append(el("div", "start-planet__glow"), el("div", "start-orbit start-orbit--back"), planet, el("div", "start-orbit start-orbit--front"), moon);
  scenery.append(
    el("div", "start-sky__stars start-sky__stars--far"),
    el("div", "start-sky__stars start-sky__stars--near"),
    el("div", "start-sky__nebula"),
    system,
    el("div", "start-sky__comet"),
    el("div", "start-sky__vignette"),
  );
  return scenery;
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
