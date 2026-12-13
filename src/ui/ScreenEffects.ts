import type { Disposable } from "@/core/types";
import type { GameEventBus, SleepReason, WorldId } from "@/game/events/GameEvents";
import { el } from "./dom";

const CAPTIONS: Record<SleepReason, string> = {
  tent: "Bonne nuit sous la tente…",
  faint: "Trop de blessures… vous perdez connaissance",
};

/** Caption of the veil while going through a gateway, by destination. */
const JOURNEYS: Record<WorldId, string> = {
  home: "La faille temporelle vous ramène chez vous…",
  gloom: "Le portail vous aspire vers une planète inconnue…",
  giant: "Le portail doré vous emporte vers la planète-titan…",
};

/** Seconds the veil takes to lift once the destination is loaded. */
const ARRIVAL_FADE = 0.9;

/**
 * Full-screen feedback layers under the HUD: a red vignette flash on each hit, a night fade while
 * the player sleeps (the health bar stays visible above it), and a swirling veil while the player goes
 * through a gateway (it closes during the pull, then lifts on the new planet).
 */
export class ScreenEffects implements Disposable {
  private readonly damage = el("div", "screen-damage");
  private readonly night = el("div", "screen-sleep");
  private readonly caption = el("p", "screen-sleep__caption");
  private readonly travel = el("div", "screen-travel");
  private readonly journey = el("p", "screen-travel__caption");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    const zzz = el("div", "screen-sleep__zzz");
    zzz.append(el("span", undefined, "Z"), el("span", undefined, "z"), el("span", undefined, "z"));
    this.night.append(zzz, this.caption);
    this.travel.append(this.journey);
    container.append(this.damage, this.night, this.travel);

    this.unsubscribers = [
      events.on("player:hit", () => this.flashDamage()),
      events.on("sleep:started", ({ reason }) => {
        this.caption.textContent = CAPTIONS[reason];
        this.night.classList.toggle("screen-sleep--faint", reason === "faint");
        this.night.classList.add("screen-sleep--visible");
      }),
      events.on("sleep:finished", () => this.night.classList.remove("screen-sleep--visible")),
      events.on("travel:started", ({ destination, duration }) => {
        this.journey.textContent = JOURNEYS[destination];
        this.travel.dataset.destination = destination;
        this.travel.style.transitionDuration = `${duration}s`;
        this.travel.classList.add("screen-travel--visible");
      }),
      events.on("world:changed", ({ arrived }) => {
        if (!arrived) return;
        this.travel.style.transitionDuration = `${ARRIVAL_FADE}s`;
        this.travel.classList.remove("screen-travel--visible");
      }),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.damage.remove();
    this.night.remove();
    this.travel.remove();
  }

  private flashDamage(): void {
    this.damage.classList.remove("screen-damage--flash");
    void this.damage.offsetWidth; // restart the CSS animation
    this.damage.classList.add("screen-damage--flash");
  }
}
