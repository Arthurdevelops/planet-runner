import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/**
 * Dispatches discrete key presses (auto-repeat and shortcuts with Ctrl/Alt/Meta are ignored).
 * Handlers can bind a layout-aware `KeyboardEvent.key` ("e", "Escape") or a physical
 * `KeyboardEvent.code` ("Digit1"); never bind both forms of the same key.
 */
export class KeyboardInput implements Disposable {
  private readonly presses = new EventBus<Record<string, undefined>>();

  constructor(private readonly target: Window = window) {
    target.addEventListener("keydown", this.handleKeyDown);
  }

  /** Returns the unsubscribe function. */
  onPress(key: string, handler: () => void): () => void {
    return this.presses.on(normalize(key), handler);
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.handleKeyDown);
    this.presses.clear();
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
    this.presses.emit(normalize(event.key), undefined);
    if (event.code !== event.key) this.presses.emit(event.code, undefined);
  };
}

function normalize(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}
