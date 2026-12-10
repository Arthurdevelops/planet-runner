import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/**
 * Dispatches discrete key presses (auto-repeat and shortcuts with Ctrl/Alt/Meta are ignored).
 * Handlers can bind a layout-aware `KeyboardEvent.key` ("e", "Escape") or a physical
 * `KeyboardEvent.code` ("Digit1"); never bind both forms of the same key.
 * `onShortcut` binds Cmd+key (macOS) or Ctrl+key instead.
 */
export class KeyboardInput implements Disposable {
  private readonly presses = new EventBus<Record<string, undefined>>();
  private readonly shortcuts = new EventBus<Record<string, undefined>>();
  private allowed: ReadonlySet<string> | null = null;

  constructor(private readonly target: Window = window) {
    target.addEventListener("keydown", this.handleKeyDown);
  }

  /** Returns the unsubscribe function. */
  onPress(key: string, handler: () => void): () => void {
    return this.presses.on(normalize(key), handler);
  }

  /** Binds Cmd+key or Ctrl+key and overrides the browser's own action for it. Returns the unsubscribe function. */
  onShortcut(key: string, handler: () => void): () => void {
    return this.shortcuts.on(normalize(key), handler);
  }

  /**
   * Until `unlock()`, only presses of the `allowed` keys are dispatched (e.g. the resume key of a pause menu).
   * Cmd/Ctrl shortcuts (debug tools) are not affected.
   */
  lock(allowed: readonly string[]): void {
    this.allowed = new Set(allowed.map(normalize));
  }

  unlock(): void {
    this.allowed = null;
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.handleKeyDown);
    this.presses.clear();
    this.shortcuts.clear();
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey) return;
    if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.metaKey || event.ctrlKey) {
      // Shift is left to the browser: Ctrl+Shift+I opens the dev tools.
      if (!event.shiftKey) this.dispatchShortcut(event);
      return;
    }
    if (event.repeat) return;
    this.dispatch(normalize(event.key));
    if (event.code !== event.key) this.dispatch(event.code);
  };

  private dispatch(key: string): void {
    if (this.allowed && !this.allowed.has(key)) return;
    this.presses.emit(key, undefined);
  }

  private dispatchShortcut(event: KeyboardEvent): void {
    const key = normalize(event.key);
    // Unbound shortcuts (copy, reload…) keep their browser behavior.
    if (!this.shortcuts.has(key)) return;
    event.preventDefault();
    if (!event.repeat) this.shortcuts.emit(key, undefined);
  }
}

function normalize(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}
