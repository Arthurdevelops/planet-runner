import { DEFAULT_APPEARANCE, lookOf, randomAppearance, type Appearance } from "@/game/character/appearance";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el } from "../dom";
import { AppearanceForm, button } from "../start/AppearanceForm";
import { CharacterPreview } from "../start/CharacterPreview";
import { Panel } from "./Panel";

/**
 * The metamorphosis: opened by a metamorphosis potion (`appearance:edit-started`), it shows the character's looks
 * on a turning figurine, every choice of the creation to change them, and asks for the new looks
 * (`appearance:change-requested`): the potion is only drunk then. Closing it keeps the potion.
 * The figurine has its own little renderer, only while the panel is open.
 */
export class AppearancePanel extends Panel {
  private readonly stage = el("div", "metamorphosis__stage");
  private preview: CharacterPreview | null = null;
  private readonly form = new AppearanceForm((appearance) => this.preview?.show(lookOf(appearance)));
  /** How the character looks now. */
  private current: Appearance = { ...DEFAULT_APPEARANCE };
  private readonly unsubscribers: (() => void)[];

  constructor(
    container: HTMLElement,
    private readonly events: GameEventBus,
    onClose: () => void,
  ) {
    super(container, { title: "Potion de métamorphose", onClose, wide: true });
    this.list.classList.add("metamorphosis");
    const side = el("div", "metamorphosis__form");
    const actions = el("div", "start__actions");
    actions.append(
      button("start__secondary", "Annuler", onClose),
      button("start__secondary", "Aléatoire", () => this.form.set(randomAppearance())),
      button("start__primary", "Boire la potion", () => this.confirm()),
    );
    side.append(this.form.root, actions);
    this.list.append(this.stage, side);
    this.footer.append("Choisis ta nouvelle apparence : la potion n'est bue qu'une fois confirmée.");
    this.unsubscribers = [events.on("appearance:changed", ({ appearance }) => (this.current = { ...appearance }))];
  }

  override setOpen(open: boolean): void {
    super.setOpen(open);
    if (open) {
      this.preview ??= new CharacterPreview();
      this.stage.append(this.preview.root);
      this.form.set(this.current);
    } else {
      this.preview?.dispose();
      this.preview = null;
    }
  }

  activate(): void {}

  override dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.preview?.dispose();
    super.dispose();
  }

  private confirm(): void {
    this.events.emit("appearance:change-requested", { appearance: this.form.appearance });
  }
}
