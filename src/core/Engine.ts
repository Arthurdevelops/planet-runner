import * as THREE from "three";
import type { GameScene } from "./GameScene";
import { PerformanceMonitor, type PerformanceReport, type PerformanceSource } from "./PerformanceMonitor";
import type { Disposable, FrameContext } from "./types";

export interface EngineOptions {
  container: HTMLElement;
  maxPixelRatio: number;
  /** Lowest pixel ratio the adaptive resolution may fall back to. */
  minPixelRatio: number;
  /** Average frame rate below which the pixel ratio steps down. */
  minFps: number;
  maxDelta: number;
}

/** Pixel ratio removed at each adaptive step. */
const PIXEL_RATIO_STEP = 0.25;
/** Seconds of frames averaged before deciding to step the resolution down. */
const FPS_SAMPLE_WINDOW = 1;

/** Owns the renderer, the frame loop and resizing. Knows nothing about gameplay. */
export class Engine implements Disposable, PerformanceSource {
  readonly renderer: THREE.WebGLRenderer;

  private readonly timer = new THREE.Timer();
  private readonly frame = { dt: 0, elapsed: 0 } satisfies FrameContext;
  private activeScene: GameScene | null = null;
  private running = false;
  private pixelRatio: number;
  private sampleTime = 0;
  private sampleFrames = 0;
  private readonly monitor: PerformanceMonitor;
  private gpuName: string | null = null;

  constructor(private readonly options: EngineOptions) {
    this.pixelRatio = Math.min(window.devicePixelRatio, options.maxPixelRatio);
    // Half-float output buffer: enables renderer.setEffects() and keeps HDR values until tone mapping.
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      outputBufferType: THREE.HalfFloatType,
    });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Reset once per frame in tick(): the counters then sum every render() of the frame (GTAO passes included).
    this.renderer.info.autoReset = false;
    this.monitor = new PerformanceMonitor(options.maxDelta);
    options.container.appendChild(this.renderer.domElement);

    this.timer.connect(document);
    window.addEventListener("resize", this.handleResize);
    this.handleResize();
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Replaces the active scene and disposes the previous one. */
  setScene(next: GameScene): void {
    this.renderer.setEffects(null);
    this.activeScene?.dispose();
    this.activeScene = next;
    this.renderer.setEffects(next.effects ?? null);
    next.resize(this.options.container.clientWidth, this.options.container.clientHeight);
  }

  /** Starts or resumes the frame loop. The time spent stopped is skipped, not simulated. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer.reset();
    this.renderer.setAnimationLoop(this.tick);
  }

  /** Stops the frame loop: no update, no render, so no CPU or GPU work. The canvas keeps the last frame. */
  stop(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  dispose(): void {
    this.stop();
    window.removeEventListener("resize", this.handleResize);
    this.renderer.setEffects(null);
    this.activeScene?.dispose();
    this.activeScene = null;
    this.timer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private readonly tick = (): void => {
    this.timer.update();
    const delta = this.timer.getDelta();
    this.frame.dt = Math.min(delta, this.options.maxDelta);
    this.frame.elapsed = this.timer.getElapsed();
    this.adaptResolution(delta);

    const scene = this.activeScene;
    if (!scene) return;
    const start = performance.now();
    scene.update(this.frame);
    const updated = performance.now();
    this.render();
    this.monitor.record(delta, updated - start, performance.now() - updated);
  };

  private render(): void {
    const scene = this.activeScene;
    if (!scene) return;
    this.renderer.info.reset();
    this.renderer.render(scene.scene, scene.camera);
  }

  /** Fills `report` with live numbers; meant for debug overlays polling a few times per second. */
  readPerformance(report: PerformanceReport): void {
    this.monitor.read(report);
    const { render, memory, programs } = this.renderer.info;
    report.drawCalls = render.calls;
    report.triangles = render.triangles;
    report.points = render.points;
    report.lines = render.lines;
    report.geometries = memory.geometries;
    report.textures = memory.textures;
    report.programs = programs?.length ?? 0;
    report.width = this.canvas.width;
    report.height = this.canvas.height;
    report.pixelRatio = this.pixelRatio;
    report.maxPixelRatio = Math.min(window.devicePixelRatio, this.options.maxPixelRatio);
    let objects = 0;
    this.activeScene?.scene.traverse(() => objects++);
    report.objects = objects;
    report.gpu = this.gpuName ??= readGpuName(this.renderer.getContext());
  }

  /**
   * Steps the pixel ratio down while the average frame rate stays under `minFps`.
   * Never steps back up: on a vsynced display a fast frame says nothing about headroom,
   * so going up would oscillate and every change reallocates the render targets.
   */
  private adaptResolution(delta: number): void {
    if (this.pixelRatio <= this.options.minPixelRatio) return;
    // Hitches (tab switch, shader compilation) are not representative of steady-state cost.
    if (delta > this.options.maxDelta) return;

    this.sampleTime += delta;
    this.sampleFrames++;
    if (this.sampleTime < FPS_SAMPLE_WINDOW) return;

    const fps = this.sampleFrames / this.sampleTime;
    this.sampleTime = 0;
    this.sampleFrames = 0;
    if (fps >= this.options.minFps) return;

    this.pixelRatio = Math.max(this.options.minPixelRatio, this.pixelRatio - PIXEL_RATIO_STEP);
    this.renderer.setPixelRatio(this.pixelRatio);
  }

  private readonly handleResize = (): void => {
    const { clientWidth: width, clientHeight: height } = this.options.container;
    this.renderer.setSize(width, height);
    this.activeScene?.resize(width, height);
    // Resizing clears the canvas: redraw the frozen frame while the loop is stopped.
    if (!this.running) this.render();
  };
}

/** GPU model from the driver, e.g. "Apple M2 Pro" out of "ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, …)". */
function readGpuName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const raw = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const angle = /^ANGLE \([^,]+, (.+?)(?:, [^,]*)?\)$/.exec(raw);
  return (angle ? angle[1] : raw)
    .replace(/^ANGLE \w+ Renderer: /, "") // macOS: "ANGLE Metal Renderer: Apple M2 Pro"
    .replace(/ \(0x[0-9a-f]+\).*$/i, ""); // Windows: "NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 …"
}
