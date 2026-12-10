import * as THREE from "three";
import type { GameScene } from "./GameScene";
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
export class Engine implements Disposable {
  readonly renderer: THREE.WebGLRenderer;

  private readonly timer = new THREE.Timer();
  private readonly frame = { dt: 0, elapsed: 0 } satisfies FrameContext;
  private activeScene: GameScene | null = null;
  private running = false;
  private pixelRatio: number;
  private sampleTime = 0;
  private sampleFrames = 0;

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

    this.activeScene?.update(this.frame);
    this.render();
  };

  private render(): void {
    const scene = this.activeScene;
    if (scene) this.renderer.render(scene.scene, scene.camera);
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
