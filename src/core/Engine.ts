import * as THREE from "three";
import type { GameScene } from "./GameScene";
import type { Disposable, FrameContext } from "./types";

export interface EngineOptions {
  container: HTMLElement;
  maxPixelRatio: number;
  maxDelta: number;
}

/** Owns the renderer, the frame loop and resizing. Knows nothing about gameplay. */
export class Engine implements Disposable {
  readonly renderer: THREE.WebGLRenderer;

  private readonly timer = new THREE.Timer();
  private readonly frame = { dt: 0, elapsed: 0 } satisfies FrameContext;
  private activeScene: GameScene | null = null;

  constructor(private readonly options: EngineOptions) {
    // Half-float output buffer: enables renderer.setEffects() and keeps HDR values until tone mapping.
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      outputBufferType: THREE.HalfFloatType,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, options.maxPixelRatio));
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

  start(): void {
    this.timer.reset();
    this.renderer.setAnimationLoop(this.tick);
  }

  stop(): void {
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
    this.frame.dt = Math.min(this.timer.getDelta(), this.options.maxDelta);
    this.frame.elapsed = this.timer.getElapsed();

    const scene = this.activeScene;
    if (!scene) return;
    scene.update(this.frame);
    this.renderer.render(scene.scene, scene.camera);
  };

  private readonly handleResize = (): void => {
    const { clientWidth: width, clientHeight: height } = this.options.container;
    this.renderer.setSize(width, height);
    this.activeScene?.resize(width, height);
  };
}
