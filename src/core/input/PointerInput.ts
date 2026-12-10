import * as THREE from "three";
import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/** Pixels per line and per page, for wheel events that scroll by lines or pages instead of pixels. */
const WHEEL_LINE = 16;
const WHEEL_PAGE = 400;

/**
 * Tracks the pointer over an element in normalized device coordinates (-1..1)
 * and dispatches primary presses and their releases, secondary presses (right click), and wheel scrolls.
 * The context menu of the element is disabled, so the right click is free for the game.
 */
export class PointerInput implements Disposable {
  readonly ndc = new THREE.Vector2();
  private active = false;
  private pressed = false;
  private readonly buttons = new EventBus<{ press: undefined; release: undefined; secondary: undefined; wheel: number }>();

  constructor(private readonly element: HTMLElement) {
    element.addEventListener("pointermove", this.handleMove);
    element.addEventListener("pointerleave", this.handleLeave);
    element.addEventListener("pointerdown", this.handleDown);
    element.addEventListener("pointerup", this.handleUp);
    element.addEventListener("pointercancel", this.handleUp);
    element.addEventListener("wheel", this.handleWheel, { passive: true });
    element.addEventListener("contextmenu", this.preventMenu);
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

  /** Calls `handler` on each secondary button press (right click). Returns the unsubscribe function. */
  onSecondaryPress(handler: () => void): () => void {
    return this.buttons.on("secondary", handler);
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
    this.element.removeEventListener("contextmenu", this.preventMenu);
    this.buttons.clear();
  }

  private readonly handleMove = (event: PointerEvent): void => {
    const rect = this.element.getBoundingClientRect();
    this.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.active = true;
    // A right click while the left button is held arrives as a move ("chorded" press).
    if (event.type === "pointermove" && event.button === 2 && event.buttons & 2) this.buttons.emit("secondary", undefined);
  };

  private readonly handleLeave = (): void => {
    this.active = false;
  };

  private readonly handleDown = (event: PointerEvent): void => {
    if (event.button === 2) {
      this.handleMove(event);
      this.buttons.emit("secondary", undefined);
      return;
    }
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

  private readonly preventMenu = (event: Event): void => {
    event.preventDefault();
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    if (event.ctrlKey || event.deltaY === 0) return;
    const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? WHEEL_PAGE : 1;
    this.buttons.emit("wheel", event.deltaY * scale);
  };
}
