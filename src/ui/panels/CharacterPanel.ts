import { GAME_CONFIG } from "@/config/game.config";
import { STAT_IDS, statMultiplier, zeroPerks, zeroStats, type StatId, type Stats } from "@/game/character/stats";
import type { GameEvents, GameEventBus } from "@/game/events/GameEvents";
import { el, icon, keycap } from "../dom";
import { STAT_ACCENTS, STAT_ICONS } from "../icons";
import { STAT_LABELS, statTargets } from "../statTexts";
import { Panel } from "./Panel";

interface StatRow {
  readonly button: HTMLButtonElement;
  readonly value: HTMLElement;
  readonly detail: HTMLElement;
  readonly power: HTMLElement;
  readonly chips: readonly HTMLButtonElement[];
}

/** Extra spending buttons under each characteristic: a whole level's worth, and every point left. */
const CHIPS: readonly { label: string; points: (unspent: number) => number }[] = [
  { label: `+${GAME_CONFIG.progression.pointsPerLevel}`, points: () => GAME_CONFIG.progression.pointsPerLevel },
  { label: "Tout", points: (unspent) => unspent },
];

/**
 * The character sheet: level, experience toward the next level, maximum health, and the four characteristics
 * with the points spent in each, those added by the outfit, and the damage bonus they give to their weapons.
 * A click on a characteristic (or its number key) spends one point in it, its chips a level's worth or all of
 * them (`stats:spend-requested`).
 */
export class CharacterPanel extends Panel {
  private readonly level = el("span", "level-chip");
  private readonly xpFill = el("div", "sheet__xp-fill");
  private readonly xpText = el("span", "sheet__xp-text");
  private readonly health = el("span", "sheet__value");
  private readonly points = el("span", "sheet__value");
  private readonly pointsRow = el("div", "sheet__row sheet__row--points");
  private readonly rows = new Map<StatId, StatRow>();
  private unspent = 0;
  private readonly unsubscribe: () => void;

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    onClose: () => void,
    controls = GAME_CONFIG.controls,
  ) {
    super(container, { title: "Personnage", shortcut: controls.character, onClose });
    this.headerExtra.append(this.level);
    this.footer.append(
      `Terrasse des monstres pour gagner de l'expérience : ${GAME_CONFIG.progression.pointsPerLevel} points par niveau.`,
    );

    const sheet = el("div", "sheet");
    const xp = el("div", "sheet__xp");
    const track = el("div", "sheet__xp-track");
    track.append(this.xpFill);
    xp.append(track, this.xpText);
    const healthRow = el("div", "sheet__row");
    healthRow.append(el("span", "sheet__label", "Vie max"), this.health);
    this.pointsRow.append(el("span", "sheet__label", "Points à répartir"), this.points);
    sheet.append(xp, healthRow, this.pointsRow);
    this.list.append(sheet, el("h3", "panel__section", "Caractéristiques"));

    STAT_IDS.forEach((stat, index) => {
      const { root, row } = this.createRow(stat, index);
      this.list.append(root);
      this.rows.set(stat, row);
    });

    this.unsubscribe = events.on("character:changed", (character) => this.render(character));
    this.render({ level: 1, xp: 0, xpToNext: 0, unspent: 0, base: zeroStats(), bonus: zeroStats(), maxHealth: 0, perks: zeroPerks() });
  }

  activate(index: number): void {
    const stat = STAT_IDS[index];
    if (stat) this.spend(stat, 1);
  }

  override dispose(): void {
    this.unsubscribe();
    super.dispose();
  }

  private createRow(stat: StatId, index: number): { root: HTMLElement; row: StatRow } {
    const root = el("div", "slot-group");
    root.style.setProperty("--accent", STAT_ACCENTS[stat]);
    const button = el("button", "slot stat");
    button.type = "button";
    const detail = el("span", "slot__desc");
    const power = el("span", "slot__desc stat__power");
    const body = el("span", "slot__body");
    body.append(el("span", "slot__name", STAT_LABELS[stat]), detail, power);
    const value = el("span", "stat__value");
    const side = el("span", "slot__side");
    side.append(value, keycap(`Digit${index + 1}`));
    button.append(icon(STAT_ICONS[stat], "slot__icon"), body, side);
    button.addEventListener("click", () => this.spend(stat, 1));

    const chipsRow = el("div", "slot-group__roles");
    const chips = CHIPS.map(({ label, points }) => {
      const chip = el("button", "chip", label);
      chip.type = "button";
      chip.addEventListener("click", () => this.spend(stat, points(this.unspent)));
      chipsRow.append(chip);
      return chip;
    });
    root.append(button, chipsRow);
    return { root, row: { button, value, detail, power, chips } };
  }

  private spend(stat: StatId, points: number): void {
    if (this.unspent > 0 && points > 0) this.events.emit("stats:spend-requested", { stat, points });
  }

  private render({ level, xp, xpToNext, unspent, base, bonus, maxHealth }: GameEvents["character:changed"]): void {
    this.unspent = unspent;
    this.level.textContent = `Niv. ${level}`;
    this.xpFill.style.width = `${xpToNext > 0 ? (xp / xpToNext) * 100 : 100}%`;
    this.xpText.textContent = xpToNext > 0 ? `${Math.floor(xp)} / ${xpToNext} XP` : "Niveau maximum";
    this.health.textContent = String(maxHealth);
    this.points.textContent = String(unspent);
    this.pointsRow.classList.toggle("sheet__row--ready", unspent > 0);
    for (const [stat, row] of this.rows) this.renderRow(stat, row, base, bonus);
  }

  private renderRow(stat: StatId, { button, value, detail, power, chips }: StatRow, base: Stats, bonus: Stats): void {
    const total = base[stat] + bonus[stat];
    const canSpend = this.unspent > 0;
    value.textContent = String(total);
    detail.textContent = bonus[stat] > 0 ? `${base[stat]} + ${bonus[stat]} d'équipement` : `${base[stat]} répartis`;
    const percent = Math.round((statMultiplier(total) - 1) * 100);
    power.textContent = `+${percent} % : ${statTargets(stat)}`;
    button.disabled = !canSpend;
    button.title = canSpend ? `Ajouter un point en ${STAT_LABELS[stat]}` : "Aucun point à répartir";
    for (const chip of chips) chip.disabled = !canSpend;
  }
}
