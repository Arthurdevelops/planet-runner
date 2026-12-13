import { GAME_CONFIG } from "@/config/game.config";
import { el, keycap, shortcutKeycaps } from "./dom";

type ControlId = keyof typeof GAME_CONFIG.controls;

/** What each key of `GAME_CONFIG.controls` does; the type forces a label for every new control. */
const CONTROL_LABELS: Readonly<Record<ControlId, string>> = {
  attack: "Attaquer ; maintenir pour charger un lancer ou un tir",
  anchor: "Maintenir pour rester sur place et viser",
  switchWeapon: "Changer d'arme (principale / secondaire)",
  cast: "Lancer le sort",
  switchSpell: "Changer de sort",
  place: "Poser l'objet porté",
  stow: "Ranger l'objet porté",
  sleep: "Dormir près d'une tente",
  trade: "Commercer avec le marchand d'armes, à côté de lui",
  shop: "Boutique",
  inventory: "Inventaire",
  character: "Personnage : niveau et caractéristiques",
  view: "Changer de vue",
  sound: "Couper ou réactiver le son",
  close: "Fermer le panneau ouvert, sinon pause",
  performance: "Panneau de performances",
};

/** A mouse input shown next to (or instead of) a key. */
type MouseInput = "Souris" | "Clic gauche" | "Clic droit" | "Molette";

interface HelpRow {
  /** A control of `GAME_CONFIG.controls`, or a label of its own for mouse-only and digit rows. */
  readonly control?: ControlId;
  readonly mouse?: MouseInput;
  readonly label?: string;
  readonly digits?: boolean;
}

const GROUPS: readonly { title: string; rows: readonly HelpRow[] }[] = [
  {
    title: "Déplacement et combat",
    rows: [
      { mouse: "Souris", label: "Se déplacer : le personnage court vers le curseur" },
      { control: "attack", mouse: "Clic gauche" },
      { control: "anchor" },
      { control: "switchWeapon", mouse: "Molette" },
      { control: "cast", mouse: "Clic droit" },
      { control: "switchSpell" },
    ],
  },
  {
    title: "Objets",
    rows: [{ control: "place" }, { control: "stow" }, { control: "sleep" }, { control: "trade" }],
  },
  {
    title: "Menus et affichage",
    rows: [
      { control: "shop" },
      { control: "inventory" },
      { control: "character" },
      { digits: true, label: "Choisir une ligne du panneau ouvert" },
      { control: "view" },
      { control: "sound" },
      { control: "close" },
      { control: "performance" },
    ],
  },
];

/** The recap of every control, grouped: keys (and mouse inputs) on the left, what they do on the right. */
export function createControlsHelp(controls = GAME_CONFIG.controls): HTMLElement {
  const root = el("div", "controls-help");
  for (const { title, rows } of GROUPS) {
    root.append(el("h3", "controls-help__title", title));
    const list = el("dl", "controls-help__list");
    for (const row of rows) {
      const keys = el("dt", "controls-help__keys");
      if (row.digits) keys.append(keycap("Digit1"), "–", keycap("Digit9"));
      if (row.control) {
        const key = controls[row.control];
        // The performance panel opens with Cmd (macOS) or Ctrl.
        keys.append(row.control === "performance" ? shortcutKeycaps(key) : keycap(key));
      }
      if (row.mouse) {
        if (row.control) keys.append("/");
        keys.append(el("kbd", "key key--mouse", row.mouse));
      }
      const label = row.label ?? (row.control ? CONTROL_LABELS[row.control] : "");
      list.append(keys, el("dd", "controls-help__label", label));
    }
    root.append(list);
  }
  return root;
}
