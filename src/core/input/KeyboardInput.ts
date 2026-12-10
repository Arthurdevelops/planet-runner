import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/**
 * Dispatches discrete key presses (auto-repeat and shortcuts with Ctrl/Alt/Meta are ignored)
 * and the matching releases, for keys held down (charged actions).
 * Handlers can bind a layout-aware `KeyboardEvent.key` ("e", "Escape") or a physical
 * `KeyboardEvent.code` ("Digit1"); never bind both forms of the same key.
 * `onShortcut` binds Cmd+key (macOS) or Ctrl+key instead.
 */
export class KeyboardInput implements Disposable {
  private readonly presses = new EventBus<Record<string, undefined>>();
  private readonly releases = new EventBus<Record<string, undefined>>();
  private readonly shortcuts = new EventBus<Record<string, undefined>>();
  private allowed: ReadonlySet<string> | null = null;
  /** Physical key held down → the names its press was dispatched under, released together. */
  private readonly held = new Map<string, string[]>();

  constructor(private readonly target: Window = window) {
    target.addEventListener("keydown", this.handleKeyDown);
    target.addEventListener("keyup", this.handleKeyUp);
    target.addEventListener("blur", this.releaseAll);
  }

  /** Returns the unsubscribe function. */
  onPress(key: string, handler: () => void): () => void {
    return this.presses.on(normalize(key), handler);
  }

  /**
   * Called when a key whose press was dispatched goes up, even while locked (or when the window loses focus),
   * so a press is always followed by its release. Returns the unsubscribe function.
   */
  onRelease(key: string, handler: () => void): () => void {
    return this.releases.on(normalize(key), handler);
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
    this.target.removeEventListener("keyup", this.handleKeyUp);
    this.target.removeEventListener("blur", this.releaseAll);
    this.presses.clear();
    this.releases.clear();
    this.shortcuts.clear();
    this.held.clear();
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
    const pressed: string[] = [];
    const key = normalize(event.key);
    if (this.dispatch(key)) pressed.push(key);
    if (event.code !== event.key && this.dispatch(event.code)) pressed.push(event.code);
    // Keyed by the physical key: its `key` value may differ on release (modifier pressed in between).
    if (pressed.length > 0) this.held.set(event.code, pressed);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const pressed = this.held.get(event.code);
    if (!pressed) return;
    this.held.delete(event.code);
    for (const key of pressed) this.releases.emit(key, undefined);
  };

  /** The window lost focus: its keyup events will never come. */
  private readonly releaseAll = (): void => {
    const held = [...this.held.values()];
    this.held.clear();
    for (const pressed of held) for (const key of pressed) this.releases.emit(key, undefined);
  };

  /** Returns whether the press went through the lock. */
  private dispatch(key: string): boolean {
    if (this.allowed && !this.allowed.has(key)) return false;
    this.presses.emit(key, undefined);
    return true;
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
