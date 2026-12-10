import * as THREE from "three";
import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/** Pixels per line and per page, for wheel events that scroll by lines or pages instead of pixels. */
const WHEEL_LINE = 16;
const WHEEL_PAGE = 400;

/**
 * Tracks the pointer over an element in normalized device coordinates (-1..1)
 * and dispatches primary presses and their releases, and wheel scrolls.
 */
export class PointerInput implements Disposable {
  readonly ndc = new THREE.Vector2();
  private active = false;
  private pressed = false;
  private readonly buttons = new EventBus<{ press: undefined; release: undefined; wheel: number }>();

  constructor(private readonly element: HTMLElement) {
    element.addEventListener("pointermove", this.handleMove);
    element.addEventListener("pointerleave", this.handleLeave);
    element.addEventListener("pointerdown", this.handleDown);
    element.addEventListener("pointerup", this.handleUp);
    element.addEventListener("pointercancel", this.handleUp);
    element.addEventListener("wheel", this.handleWheel, { passive: true });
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

  /**
   * Calls `handler` with the vertical scroll of each wheel event over the element, in pixels (positive: down).
   * Pinch-zoom gestures (wheel with Ctrl) are ignored. Returns the unsubscribe function.
   */
  onWheel(handler: (deltaY: number) => void): () => void {
    return this.buttons.on("wheel", handler);
  }

  dispose(): void {
    this.element.removeEventListener("pointermove", this.handleMove);
    this.element.removeEventListener("pointerleave", this.handleLeave);
    this.element.removeEventListener("pointerdown", this.handleDown);
    this.element.removeEventListener("pointerup", this.handleUp);
    this.element.removeEventListener("pointercancel", this.handleUp);
    this.element.removeEventListener("wheel", this.handleWheel);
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

  private readonly handleWheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.deltaY === 0) return;
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? WHEEL_PAGE : 1;
    this.buttons.emit("wheel", event.deltaY * scale);
  };
}
