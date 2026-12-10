/** Frames kept for the frame-time graph (~4 s at 60 Hz). */
export const PERFORMANCE_HISTORY = 240;
/** Seconds of the most recent frames averaged into the headline numbers. */
const AVERAGE_WINDOW = 1;

/** Live performance numbers. Filled in place by `PerformanceSource.readPerformance`, so polling never allocates. */
export interface PerformanceReport {
  /** Frames per second, averaged over the last second. */
  fps: number;
  /** Average interval between two frames over the last second, in ms. */
  frameMs: number;
  /** Slowest frame of the last second, in ms. */
  worstFrameMs: number;
  /** Average CPU time spent in the game logic (scene update), in ms. */
  updateMs: number;
  /** Average CPU time spent submitting the render, in ms. The GPU executes the commands later. */
  renderMs: number;
  /** Frames longer than the engine's `maxDelta` since start: visible freezes. */
  hitches: number;
  /** Counters of the last frame, summed over every render() of the frame (post-processing included). */
  drawCalls: number;
  triangles: number;
  points: number;
  lines: number;
  /** GPU resources currently uploaded. */
  geometries: number;
  textures: number;
  programs: number;
  /** Object3D nodes in the active scene graph. */
  objects: number;
  /** Drawing buffer size, in device pixels. */
  width: number;
  height: number;
  pixelRatio: number;
  /** Pixel ratio the adaptive resolution started from. */
  maxPixelRatio: number;
  /** JS heap in MB, `null` where the browser does not expose it (only Chromium does). */
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  /** GPU model as reported by the WebGL driver. */
  gpu: string;
  /** Ring buffer of frame intervals in ms, oldest first starting at `historyHead`. */
  readonly frameHistory: Float32Array;
  historyHead: number;
  historyCount: number;
}

/** Anything that can report live performance numbers (implemented by `Engine`). */
export interface PerformanceSource {
  readPerformance(report: PerformanceReport): void;
}

export function createPerformanceReport(): PerformanceReport {
  return {
    fps: 0,
    frameMs: 0,
    worstFrameMs: 0,
    updateMs: 0,
    renderMs: 0,
    hitches: 0,
    drawCalls: 0,
    triangles: 0,
    points: 0,
    lines: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
    objects: 0,
    width: 0,
    height: 0,
    pixelRatio: 1,
    maxPixelRatio: 1,
    heapUsedMb: null,
    heapLimitMb: null,
    gpu: "",
    frameHistory: new Float32Array(PERFORMANCE_HISTORY),
    historyHead: 0,
    historyCount: 0,
  };
}

/** Chromium-only, non-standard heap counters. */
interface PerformanceMemory {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

const BYTES_PER_MB = 1024 * 1024;

/** Records frame timings into ring buffers and derives the rolling statistics. Allocation-free per frame. */
export class PerformanceMonitor {
  private readonly frameMs = new Float32Array(PERFORMANCE_HISTORY);
  private readonly updateMs = new Float32Array(PERFORMANCE_HISTORY);
  private readonly renderMs = new Float32Array(PERFORMANCE_HISTORY);
  private head = 0;
  private count = 0;
  private hitches = 0;

  /** @param hitchSeconds frames longer than this count as freezes. */
  constructor(private readonly hitchSeconds: number) {}

  /** `delta` in seconds (unclamped), CPU timings in ms. */
  record(delta: number, updateMs: number, renderMs: number): void {
    if (delta <= 0) return;
    if (delta > this.hitchSeconds) this.hitches++;
    this.frameMs[this.head] = delta * 1000;
    this.updateMs[this.head] = updateMs;
    this.renderMs[this.head] = renderMs;
    this.head = (this.head + 1) % PERFORMANCE_HISTORY;
    this.count = Math.min(this.count + 1, PERFORMANCE_HISTORY);
  }

  /** Fills the timing, history and heap fields of `report`. */
  read(report: PerformanceReport): void {
    let frames = 0;
    let total = 0;
    let worst = 0;
    let update = 0;
    let render = 0;
    // Walk back from the newest frame until a second's worth of frames is covered.
    while (frames < this.count && total < AVERAGE_WINDOW * 1000) {
      const index = (this.head - 1 - frames + PERFORMANCE_HISTORY) % PERFORMANCE_HISTORY;
      const frame = this.frameMs[index];
      total += frame;
      worst = Math.max(worst, frame);
      update += this.updateMs[index];
      render += this.renderMs[index];
      frames++;
    }
    report.fps = total > 0 ? (frames * 1000) / total : 0;
    report.frameMs = frames > 0 ? total / frames : 0;
    report.worstFrameMs = worst;
    report.updateMs = frames > 0 ? update / frames : 0;
    report.renderMs = frames > 0 ? render / frames : 0;
    report.hitches = this.hitches;

    report.frameHistory.set(this.frameMs);
    report.historyHead = this.count < PERFORMANCE_HISTORY ? 0 : this.head;
    report.historyCount = this.count;

    const memory = (performance as Performance & { memory?: PerformanceMemory }).memory;
    report.heapUsedMb = memory ? memory.usedJSHeapSize / BYTES_PER_MB : null;
    report.heapLimitMb = memory ? memory.jsHeapSizeLimit / BYTES_PER_MB : null;
  }
}
