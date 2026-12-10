import { GAME_CONFIG } from "@/config/game.config";
import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { nextSpell, SPELL_IDS, SPELLS, type SpellId } from "@/game/magic/spells";
import { el, icon, keycap } from "./dom";
import { MANA_ICON, MOUSE_RIGHT_ICON, SPELL_ACCENTS, SPELL_ICONS } from "./icons";

/**
 * The spell slot, in the bottom-left corner: the spell ready to cast, its mana cost and its keys. The icon dims
 * when the pool is too low, and a sweep shows the cooldown after a cast. With a magic focus in hand (the mage staff),
 * the cost shown is the reduced one and the slot glows. A click (or `controls.switchSpell`)
 * puts the next spell in the slot (`spell:equip-requested`).
 */
export class SpellSlot implements Disposable {
  private readonly root = el("div", "spell-slot");
  private readonly button = el("button", "spell-slot__button");
  private readonly icon = el("span", "spell-slot__icon");
  private readonly name = el("span", "spell-slot__name");
  private readonly cost = el("span", "spell-slot__cost");
  private spell: SpellId = SPELL_IDS[0];
  private mana: number;
  /** Share of the mana a spell costs with the weapon in hand. */
  private costRatio = 1;
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus, controls = GAME_CONFIG.controls, config = GAME_CONFIG.mana) {
    this.button.type = "button";
    // Never focused: Space (attack) would otherwise click it.
    this.button.tabIndex = -1;
    this.button.append(this.icon, el("span", "spell-slot__cooldown"));
    this.button.addEventListener("click", () => events.emit("spell:equip-requested", { spell: nextSpell(this.spell) }));

    const cast = el("span", "spell-slot__keys");
    cast.append(icon(MOUSE_RIGHT_ICON, "action__icon"), "/", keycap(controls.cast), "Lancer");
    const change = el("span", "spell-slot__keys");
    change.append(keycap(controls.switchSpell), "Changer de sort");
    const body = el("span", "spell-slot__body");
    const heading = el("span", "spell-slot__heading");
    heading.append(this.name, this.cost);
    body.append(heading, cast, change);
    this.root.append(this.button, body);
    container.appendChild(this.root);

    this.mana = config.max;
    this.render();
    this.unsubscribers = [
      events.on("spell:changed", ({ spell }) => {
        this.spell = spell;
        this.render();
      }),
      events.on("mana:changed", ({ mana }) => {
        this.mana = mana;
        this.root.classList.toggle("spell-slot--drained", mana < this.costOf(this.spell));
      }),
      events.on("spell:focus-changed", ({ cost }) => {
        this.costRatio = cost;
        this.root.classList.toggle("spell-slot--focused", cost < 1);
        this.render();
      }),
      events.on("spell:cast", ({ cooldown }) => {
        this.root.style.setProperty("--cooldown", `${cooldown}s`);
        this.root.classList.remove("spell-slot--cooling");
        void this.root.offsetWidth; // restart the CSS animation
        this.root.classList.add("spell-slot--cooling");
      }),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }

  /** Mana actually spent by `spell`, with the weapon in hand (rounded like the game does). */
  private costOf(spell: SpellId): number {
    return Math.round(SPELLS[spell].cost * this.costRatio);
  }

  private render(): void {
    const { label, description } = SPELLS[this.spell];
    const cost = this.costOf(this.spell);
    this.root.style.setProperty("--accent", SPELL_ACCENTS[this.spell]);
    this.icon.innerHTML = SPELL_ICONS[this.spell];
    this.name.textContent = label;
    this.cost.replaceChildren(icon(MANA_ICON), String(cost));
    this.button.title = `${label} : ${description}. Cliquer pour changer de sort`;
    this.button.setAttribute("aria-label", `Sort : ${label}. Changer de sort`);
    this.root.classList.toggle("spell-slot--drained", this.mana < cost);
  }
}
