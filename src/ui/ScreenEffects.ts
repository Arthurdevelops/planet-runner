import type { Disposable } from "@/core/types";
import type { GameEventBus, SleepReason } from "@/game/events/GameEvents";
import { el } from "./dom";

const CAPTIONS: Record<SleepReason, string> = {
  tent: "Bonne nuit sous la tente…",
  faint: "Trop de morsures… vous perdez connaissance",
};

/**
 * Full-screen feedback layers under the HUD: a red vignette flash on each bite,
 * and a night fade while the player sleeps (the health bar stays visible above it).
 */
export class ScreenEffects implements Disposable {
  private readonly damage = el("div", "screen-damage");
  private readonly night = el("div", "screen-sleep");
  private readonly caption = el("p", "screen-sleep__caption");
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    const zzz = el("div", "screen-sleep__zzz");
    zzz.append(el("span", undefined, "Z"), el("span", undefined, "z"), el("span", undefined, "z"));
    this.night.append(zzz, this.caption);
    container.append(this.damage, this.night);

    this.unsubscribers = [
      events.on("player:hit", () => this.flashDamage()),
      events.on("sleep:started", ({ reason }) => {
        this.caption.textContent = CAPTIONS[reason];
        this.night.classList.toggle("screen-sleep--faint", reason === "faint");
        this.night.classList.add("screen-sleep--visible");
      }),
      events.on("sleep:finished", () => this.night.classList.remove("screen-sleep--visible")),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.damage.remove();
    this.night.remove();
  }

  private flashDamage(): void {
    this.damage.classList.remove("screen-damage--flash");
    void this.damage.offsetWidth; // restart the CSS animation
    this.damage.classList.add("screen-damage--flash");
  }
}
