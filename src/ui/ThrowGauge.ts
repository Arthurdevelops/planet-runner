import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el } from "./dom";

/** Power gauge of a spear throw or a bow shot: shown while the attack input is held, it fills up as the attack charges. */
export class ThrowGauge implements Disposable {
  private readonly root = el("div", "throw-gauge");
  private readonly label = el("span", "throw-gauge__label", "Force");
  private full = false;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, events: GameEventBus) {
    const track = el("div", "throw-gauge__track");
    track.append(el("div", "throw-gauge__fill"));
    this.root.append(this.label, track);
    this.root.setAttribute("role", "meter");
    this.root.setAttribute("aria-label", "Force du tir");
    this.root.setAttribute("aria-valuemin", "0");
    this.root.setAttribute("aria-valuemax", "100");
    container.appendChild(this.root);
    this.unsubscribe = events.on("weapon:charge-changed", ({ charge }) => this.setCharge(charge));
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }

  /** null hides the gauge; it keeps its last level while fading out. */
  private setCharge(charge: number | null): void {
    this.root.classList.toggle("throw-gauge--visible", charge !== null);
    if (charge === null) return;
    // Updated every frame while charging: only the CSS variable changes, the label only when the gauge fills up.
    this.root.style.setProperty("--charge", String(charge));
    this.root.setAttribute("aria-valuenow", String(Math.round(charge * 100)));
    const full = charge >= 1;
    if (full === this.full) return;
    this.full = full;
    this.root.classList.toggle("throw-gauge--full", full);
    this.label.textContent = full ? "Force max !" : "Force";
  }
}
