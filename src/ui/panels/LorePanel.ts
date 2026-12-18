import { GAME_CONFIG } from "@/config/game.config";
import { el, keycap } from "../dom";
import { STAT_LABELS } from "../statTexts";
import { Panel } from "./Panel";

type Controls = typeof GAME_CONFIG.controls;

/** One carved chapter of the stele: a rune, a heading, a short line, and the rules as a list (text and keys). */
interface Chapter {
  readonly rune: string;
  readonly title: string;
  readonly lead: string;
  readonly points: readonly (readonly (string | { key: string })[])[];
}

/**
 * What the Stele of the Ancients says: how the game works, in five carved chapters (levels, characteristics,
 * consumables, inhabitants, gateways). Opened with the trade key at the foot of the stele (`lore:changed`).
 * The numbers come from the configuration, so the stele never lies after a rebalance.
 */
export class LorePanel extends Panel {
  constructor(container: HTMLElement, onClose: () => void, controls: Controls = GAME_CONFIG.controls) {
    super(container, { title: "Stèle des Anciens", shortcut: controls.trade, onClose, wide: true });
    this.list.classList.add("lore");
    const intro = el(
      "p",
      "lore__intro",
      "Voyageur, ces runes furent gravées pour ceux qui s'éveillent sur cette planète. Lis-les : elles disent comment survivre dans l'univers.",
    );
    const chapters = el("div", "lore__chapters");
    for (const chapter of chaptersOf(controls)) chapters.append(renderChapter(chapter));
    this.list.append(intro, chapters);
    this.footer.append("Reviens lire la stèle quand tu veux : elle se dresse près de ton point d'arrivée.");
  }

  activate(): void {}
}

function renderChapter({ rune, title, lead, points }: Chapter): HTMLElement {
  const card = el("article", "lore-card");
  const header = el("header", "lore-card__header");
  header.append(el("span", "lore-card__rune", rune), el("h3", "lore-card__title", title));
  const list = el("ul", "lore-card__points");
  for (const parts of points) {
    const item = el("li");
    for (const part of parts) item.append(typeof part === "string" ? part : keycap(part.key));
    list.append(item);
  }
  card.append(header, el("p", "lore-card__lead", lead), list);
  return card;
}

function chaptersOf(controls: Controls): Chapter[] {
  const { maxLevel, pointsPerLevel, damagePerPoint } = GAME_CONFIG.progression;
  const { worlds, merchants } = GAME_CONFIG;
  const percent = Math.round(damagePerPoint * 100);
  const [gloomGate, giantGate] = worlds.home.gateways;
  return [
    {
      rune: "ᚱ",
      title: "Niveaux",
      lead: "Chaque monstre vaincu te rapporte de l'expérience.",
      points: [
        [`Remplis la barre d'expérience pour monter de niveau, jusqu'au niveau ${maxLevel}.`],
        [`Chaque niveau te donne ${pointsPerLevel} points de caractéristique à dépenser.`],
        ["Certains portails restent scellés tant que ton niveau est trop bas."],
        ["Ta fiche de personnage : ", { key: controls.character }],
      ],
    },
    {
      rune: "ᛟ",
      title: "Caractéristiques",
      lead: `${STAT_LABELS.earth}, ${STAT_LABELS.agility}, ${STAT_LABELS.luck} et ${STAT_LABELS.intelligence} : à toi de choisir où investir.`,
      points: [
        [`Chaque arme est liée à un élément : chaque point dans sa caractéristique ajoute +${percent} % de dégâts.`],
        [`${STAT_LABELS.intelligence} renforce aussi tes sorts (boule de feu, soin).`],
        [`${STAT_LABELS.luck} rend le butin des monstres plus fréquent.`],
        ["Les tenues et les bottes ajoutent des bonus : vitesse, régénération de magie, aimant à butin…"],
      ],
    },
    {
      rune: "ᛉ",
      title: "Consommables",
      lead: "Des potions à garder dans ton sac pour les moments difficiles.",
      points: [
        ["Potion de soin et potion de magie : elles rendent de la vie ou du mana."],
        ["Potion d'oubli : rend tous tes points de caractéristique pour les répartir à nouveau."],
        ["Potion de métamorphose : change l'apparence de ton personnage."],
        ["Utilise-les depuis l'inventaire : ", { key: controls.inventory }],
      ],
    },
    {
      rune: "ᛗ",
      title: "Habitants",
      lead: "Deux marchands se promènent sur la planète natale. Repère la pièce qui tourne au-dessus de leur tête.",
      points: [
        [`${merchants.weapons.label} : armes, tenues et bottes.`],
        [`${merchants.provisions.label} : potions, tentes et objets à poser.`],
        ["Approche-toi et appuie sur ", { key: controls.trade }, " pour commercer."],
        ["Paie avec les gemmes ramassées au sol et les orbes laissés par les monstres."],
      ],
    },
    {
      rune: "ᛞ",
      title: "Portails",
      lead: "Des arches de pierre relient les planètes. Marche dans leur cœur pour voyager.",
      points: [
        [`L'arche violette mène à ${worlds[gloomGate.destination].label} : orques, gobelins et trolls t'y attendent.`],
        [`L'arche dorée mène à ${worlds[giantGate.destination].label}, ouverte au niveau ${giantGate.minLevel}. Le chef de guerre y attend dans son arène.`],
        ["Sur les autres planètes, une faille te ramène ici."],
        ["Chaque planète reste telle que tu l'as laissée."],
      ],
    },
  ];
}
