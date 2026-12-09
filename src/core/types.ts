/** Per-frame timing shared by every updatable object. */
export interface FrameContext {
  /** Seconds since the previous frame, clamped by the engine. */
  readonly dt: number;
  /** Seconds since the engine started. */
  readonly elapsed: number;
}

export interface Updatable {
  update(frame: FrameContext): void;
}

export interface Disposable {
  dispose(): void;
}
