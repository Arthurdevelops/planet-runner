import * as THREE from "three";
import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/**
 * Tracks the pointer over an element in normalized device coordinates (-1..1)
 * and dispatches primary presses and their releases.
 */
export class PointerInput implements Disposable {
  readonly ndc = new THREE.Vector2();
  private active = false;
  private pressed = false;
  private readonly buttons = new EventBus<{ press: undefined; release: undefined }>();

  constructor(private readonly element: HTMLElement) {
    element.addEventListener("pointermove", this.handleMove);
    element.addEventListener("pointerleave", this.handleLeave);
    element.addEventListener("pointerdown", this.handleDown);
    element.addEventListener("pointerup", this.handleUp);
    element.addEventListener("pointercancel", this.handleUp);
  }

  /** True while the pointer is over the element. */
  get isActive(): boolean {
    return this.active;
  }

  /** Calls `handler` on each primary button press (left click, touch). Returns the unsubscribe function. */
  onPress(handler: () => void): () => void {
    return this.buttons.on("press", handler);
  }

  /** Calls `handler` when the pressed primary button goes up, wherever the pointer is. Returns the unsubscribe function. */
  onRelease(handler: () => void): () => void {
    return this.buttons.on("release", handler);
  }

  dispose(): void {
    this.element.removeEventListener("pointermove", this.handleMove);
    this.element.removeEventListener("pointerleave", this.handleLeave);
    this.element.removeEventListener("pointerdown", this.handleDown);
    this.element.removeEventListener("pointerup", this.handleUp);
    this.element.removeEventListener("pointercancel", this.handleUp);
    this.buttons.clear();
  }

  private readonly handleMove = (event: PointerEvent): void => {
    const rect = this.element.getBoundingClientRect();
    this.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.active = true;
  };

  private readonly handleLeave = (): void => {
    this.active = false;
  };

  private readonly handleDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    this.handleMove(event);
    // Captured so the release reaches the element even over the UI layer or outside the window.
    this.element.setPointerCapture(event.pointerId);
    this.pressed = true;
    this.buttons.emit("press", undefined);
  };

  private readonly handleUp = (event: PointerEvent): void => {
    if (!this.pressed || (event.type === "pointerup" && event.button !== 0)) return;
    this.pressed = false;
    this.buttons.emit("release", undefined);
  };
}
