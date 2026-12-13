import * as THREE from "three";
import type { Disposable } from "@/core/types";
import { disposeObject3D } from "@/core/utils/dispose";
import type { CharacterLook } from "@/game/character/appearance";
import { CharacterRig } from "@/game/entities/player/CharacterRig";
import { createClayMaterial } from "@/game/rendering/clayMaterial";
import { el } from "../dom";

/** Turns per second of the figurine when nobody drags it. */
const TURN_SPEED = 0.35;
/** Radians turned per pixel dragged. */
const DRAG_TURN = 0.012;

/**
 * The character's clay figurine on a small round stage, turning slowly, in its own little renderer (the game
 * is not running yet on the start screen). Dragging it turns it by hand. `show` swaps the figurine for another look.
 */
export class CharacterPreview implements Disposable {
  readonly root = el("div", "preview");
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  private readonly turntable = new THREE.Group();
  private rig: CharacterRig | null = null;
  private yaw = 0.5;
  private dragging: number | null = null;
  private last = performance.now();
  private frame = 0;
  private readonly resizeObserver: ResizeObserver;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.root.append(this.renderer.domElement);

    this.camera.position.set(0, 1.55, 6.2);
    this.camera.lookAt(0, 1.05, 0);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
    sun.position.set(2.5, 5, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 4;
    const rim = new THREE.DirectionalLight(0x9fb8ff, 1.1);
    rim.position.set(-3, 3, -4);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3050, 1.6), sun, rim);
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.2, 48), createClayMaterial({ color: 0x5a6a8a }));
    stage.position.y = -0.1;
    stage.receiveShadow = true;
    this.scene.add(stage, this.turntable);

    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", (event) => {
      this.dragging = event.clientX;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (this.dragging === null) return;
      this.yaw += (event.clientX - this.dragging) * DRAG_TURN;
      this.dragging = event.clientX;
    });
    const release = () => (this.dragging = null);
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.root);
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Shows the figurine of `look` (null: an empty stage). */
  show(look: CharacterLook | null): void {
    if (this.rig) {
      this.turntable.remove(this.rig.root);
      disposeObject3D(this.rig.root);
    }
    this.rig = look ? new CharacterRig(look) : null;
    if (this.rig) this.turntable.add(this.rig.root);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.show(null);
    disposeObject3D(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.root.remove();
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.root;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (this.dragging === null) this.yaw += TURN_SPEED * dt;
    this.turntable.rotation.y = this.yaw;
    this.rig?.animate(dt, 0, 0);
    this.renderer.render(this.scene, this.camera);
  };
}
