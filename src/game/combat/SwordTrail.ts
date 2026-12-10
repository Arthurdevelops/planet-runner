import * as THREE from "three";
import { easeInOutCubic } from "@/math/easing";
import { SWING_PHASES, type SwingMove } from "./moves";

/** Inner radius of the trail ring, relative to its outer radius (the blade starts past the fist). */
const INNER_RATIO = 0.35;
/** Length of the glowing tail, as a fraction of the whole sweep. */
const TAIL = 0.5;
const TAU = Math.PI * 2;

/**
 * Where each move's trail is drawn, in the character's frame (+Z front, +X its left).
 * Angles run along the ring: horizontal rings map angle a to (cos a, 0, -sin a), so -π/2 is
 * the front and -π the character's right; vertical rings map a to (0, sin a, cos a).
 * `length` is signed: negative sweeps run backward. `roll` tilts the plane around the front axis.
 */
interface TrailShape {
  readonly vertical: boolean;
  readonly center: readonly [number, number, number];
  readonly radius: number;
  readonly start: number;
  readonly length: number;
  readonly roll: number;
}

const SHAPES: Record<SwingMove, TrailShape> = {
  slash: { vertical: false, center: [-0.15, 1.25, 0], radius: 1.6, start: -3.6, length: 3.5, roll: -0.35 },
  backslash: { vertical: false, center: [-0.15, 1.05, 0], radius: 1.6, start: 0.1, length: -3.9, roll: -0.45 },
  overhead: { vertical: true, center: [-0.35, 1.3, 0], radius: 1.65, start: 2.4, length: -3.2, roll: 0 },
  spin: { vertical: false, center: [0, 1.15, 0], radius: 1.75, start: -3.7, length: TAU, roll: 0 },
};

const VERTEX = /* glsl */ `
  varying vec2 vPosition;
  void main() {
    vPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Draws the part of the ring swept between the tail and the head of the blade:
// brightest at the head and toward the blade's tip, fading toward the tail.
const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStart;
  uniform float uLength;
  uniform float uHead;
  uniform float uOpacity;
  varying vec2 vPosition;

  void main() {
    float d = atan(vPosition.y, vPosition.x) - uStart;
    d = uLength >= 0.0 ? mod(d, 6.2831853) : -mod(-d, 6.2831853);
    float t = d / uLength;
    float behind = uHead - t;
    if (t > 1.0 || behind < 0.0 || behind > ${TAIL.toFixed(2)}) discard;

    float along = 1.0 - behind / ${TAIL.toFixed(2)};
    float r = (length(vPosition) - ${INNER_RATIO.toFixed(2)}) / ${(1 - INNER_RATIO).toFixed(2)};
    float radial = smoothstep(0.0, 0.75, r) * (1.0 - smoothstep(0.9, 1.0, r));
    float alpha = along * along * radial * uOpacity;
    vec3 color = mix(uColor, vec3(1.0), smoothstep(0.8, 1.0, along) * 0.7);
    gl_FragColor = vec4(color, alpha);
  }
`;

/** Glowing arc following the blade during one swing, then fading out. Lives in the character's frame. */
export class SwordTrail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private time = 1;
  private duration = 1;

  constructor(geometry = SwordTrail.createGeometry()) {
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color() },
          uStart: { value: 0 },
          uLength: { value: 1 },
          uHead: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.rotation.order = "ZXY";
    this.mesh.visible = false;
  }

  /** Unit ring shared by every trail; the shader masks the swept part. */
  static createGeometry(): THREE.BufferGeometry {
    return new THREE.RingGeometry(INNER_RATIO, 1, 72, 1);
  }

  get active(): boolean {
    return this.time < 1;
  }

  play(move: SwingMove, duration: number, color: number): void {
    const shape = SHAPES[move];
    const { uniforms } = this.mesh.material;
    uniforms.uColor.value.set(color);
    uniforms.uStart.value = shape.start;
    uniforms.uLength.value = shape.length;
    this.mesh.position.fromArray(shape.center);
    this.mesh.scale.setScalar(shape.radius);
    // Ring geometry lies in XY: lay it flat (or stand it up along the front axis), then roll it.
    this.mesh.rotation.set(shape.vertical ? 0 : -Math.PI / 2, shape.vertical ? -Math.PI / 2 : 0, shape.roll);
    this.time = 0;
    this.duration = duration;
    this.mesh.visible = true;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.time = Math.min(1, this.time + dt / this.duration);
    this.mesh.visible = this.active;
    const { windupEnd, strikeEnd } = SWING_PHASES;
    const sweep = THREE.MathUtils.clamp((this.time - windupEnd) / (strikeEnd - windupEnd), 0, 1);
    const fade = THREE.MathUtils.clamp((this.time - strikeEnd) / (1 - strikeEnd), 0, 1);
    const { uniforms } = this.mesh.material;
    // Same easing as the arm, so the head of the trail sticks to the blade.
    uniforms.uHead.value = easeInOutCubic(sweep) + fade * TAIL;
    uniforms.uOpacity.value = this.time < windupEnd ? 0 : 1 - fade;
  }
}
