import * as THREE from "three";
import type { Disposable } from "../types";

/** Tracks the pointer over an element in normalized device coordinates (-1..1). */
export class PointerInput implements Disposable {
  readonly ndc = new THREE.Vector2();
  private active = false;

  constructor(private readonly element: HTMLElement) {
    element.addEventListener("pointermove", this.handleMove);
    element.addEventListener("pointerleave", this.handleLeave);
  }

  /** True while the pointer is over the element. */
  get isActive(): boolean {
    return this.active;
  }

  dispose(): void {
    this.element.removeEventListener("pointermove", this.handleMove);
    this.element.removeEventListener("pointerleave", this.handleLeave);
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
}
