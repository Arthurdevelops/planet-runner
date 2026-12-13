import type { Disposable } from "@/core/types";
import type { GameEventBus } from "@/game/events/GameEvents";
import { el, icon } from "./dom";
import { canGoFullscreen, onFullscreenChange, toggleFullscreen } from "./fullscreen";
import { EXIT_FULLSCREEN_ICON, FULLSCREEN_ICON, SOUND_OFF_ICON, SOUND_ON_ICON } from "./icons";

/**
 * Round buttons in the top-right corner: mute or unmute every sound of the game (`sound:toggle-requested`),
 * and play in full screen (hidden where the browser does not allow it).
 */
export class ScreenButtons implements Disposable {
  private readonly root = el("div", "screen-buttons");
  private readonly sound = button();
  private readonly fullscreen = button();
  private readonly unsubscribers: (() => void)[];

  constructor(container: HTMLElement, events: GameEventBus) {
    this.sound.addEventListener("click", () => events.emit("sound:toggle-requested", {}));
    this.fullscreen.addEventListener("click", toggleFullscreen);
    this.fullscreen.hidden = !canGoFullscreen();
    this.root.append(this.sound, this.fullscreen);
    container.appendChild(this.root);

    this.setMuted(false);
    this.setFullscreen(false);
    this.unsubscribers = [
      events.on("sound:changed", ({ muted }) => this.setMuted(muted)),
      onFullscreenChange((fullscreen) => this.setFullscreen(fullscreen)),
    ];
  }

  dispose(): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.root.remove();
  }

  private setMuted(muted: boolean): void {
    this.sound.replaceChildren(icon(muted ? SOUND_OFF_ICON : SOUND_ON_ICON));
    this.sound.title = muted ? "Réactiver le son" : "Couper le son";
    this.sound.setAttribute("aria-pressed", String(muted));
  }

  private setFullscreen(fullscreen: boolean): void {
    this.fullscreen.replaceChildren(icon(fullscreen ? EXIT_FULLSCREEN_ICON : FULLSCREEN_ICON));
    this.fullscreen.title = fullscreen ? "Quitter le plein écran" : "Plein écran";
  }
}

/** Never focused: Space (attack) would otherwise click it again. */
function button(): HTMLButtonElement {
  const element = el("button", "screen-button");
  element.type = "button";
  element.tabIndex = -1;
  element.addEventListener("pointerdown", (event) => event.preventDefault());
  return element;
}
