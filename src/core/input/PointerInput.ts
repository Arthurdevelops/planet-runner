import * as THREE from "three";
import { EventBus } from "../EventBus";
import type { Disposable } from "../types";

/** Tracks the pointer over an element in normalized device coordinates (-1..1) and dispatches primary presses. */
export class PointerInput implements Disposable {
  readonly ndc = new THREE.Vector2();
  private active = false;
  private readonly presses = new EventBus<{ press: undefined }>();

  constructor(private readonly element: HTMLElement) {
    element.addEventListener("pointermove", this.handleMove);
    element.addEventListener("pointerleave", this.handleLeave);
    element.addEventListener("pointerdown", this.handleDown);
  }

  /** True while the pointer is over the element. */
  get isActive(): boolean {
    return this.active;
  }

  /** Calls `handler` on each primary button press (left click, touch). Returns the unsubscribe function. */
  onPress(handler: () => void): () => void {
    return this.presses.on("press", handler);
  }

  dispose(): void {
    this.element.removeEventListener("pointermove", this.handleMove);
    this.element.removeEventListener("pointerleave", this.handleLeave);
    this.element.removeEventListener("pointerdown", this.handleDown);
    this.presses.clear();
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
    this.presses.emit("press", undefined);
  };
}
