import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";
import { createClayMaterial } from "@/game/rendering/clayMaterial";

/** The huge stone portals of the home planet (to Morgrath, or gilded to Valdrak), or a small temporal rift on the others. */
export type GatewayKind = "portal" | "titan" | "rift";

type GatewaysConfig = typeof GAME_CONFIG.gateways;

/** The visual of a gateway, in its own frame: +Y up, +Z the side it faces, the opening across X. */
export interface GatewayModel {
  readonly object: THREE.Group;
  /** What blocks the way around the opening (pillars), as [x, z, radius] in the model's frame. */
  readonly blockers: readonly (readonly [number, number, number])[];
  /** Height of the heart of the opening, where a traveler is drawn in (and thrown out). */
  readonly heart: number;
  /**
   * @param surge 0 to 1: how hard the gateway swirls, while someone goes through
   * @param viewer the camera's position in the model's frame
   */
  update(elapsed: number, surge: number, viewer: THREE.Vector3): void;
  /** A sealed gateway (level too low) is dormant: no vortex, dim runes. */
  setOpen(open: boolean): void;
}

export function createGatewayModel(kind: GatewayKind, config: GatewaysConfig = GAME_CONFIG.gateways): GatewayModel {
  return kind === "rift" ? createRift(config.rift) : createPortal(config[kind]);
}

const TAU = Math.PI * 2;

const VERTEX = /* glsl */ `
  varying vec2 vPosition;
  varying vec2 vUv;
  void main() {
    vPosition = position.xy;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Spiral arms turning around the heart of the opening, darker at the rim, glowing white-cyan at the center.
const VORTEX_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uEdge;
  uniform vec3 uCore;
  uniform vec2 uCenter;
  uniform float uRadius;
  varying vec2 vPosition;

  void main() {
    vec2 p = (vPosition - uCenter) / uRadius;
    float r = length(p);
    float a = atan(p.y, p.x);
    float spin = uTime * (1.6 + 4.0 * uSurge);
    float arms = sin(a * 3.0 + r * 10.0 - spin) * 0.5 + 0.5;
    float ripples = sin(a * 5.0 - r * 16.0 + spin * 0.7) * 0.5 + 0.5;
    float band = mix(arms, ripples, 0.35);
    float core = 1.0 - smoothstep(0.0, 0.5 + 0.2 * uSurge, r);
    vec3 color = mix(uEdge, uCore, clamp(core + band * 0.3, 0.0, 1.0));
    color += uCore * core * core * (0.7 + 1.5 * uSurge);
    float strength = (0.45 + 0.4 * band) * (0.8 + 0.4 * core) * (1.0 + 0.4 * uSurge);
    gl_FragColor = vec4(color * strength, 1.0);
  }
`;

// A jagged tear in the air: a blinding seam that flickers and wavers, haloed by ripples flowing outward.
const RIFT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  uniform vec3 uEdge;
  uniform vec3 uCore;
  varying vec2 vUv;

  void main() {
    float y = vUv.y;
    float x = vUv.x * 2.0 - 1.0;
    float taper = sin(3.14159265 * y);
    float seam = sin(y * 23.0 + 1.3) * 0.08 + sin(y * 41.0 + uTime * 3.0) * 0.025 + sin(y * 7.0 + uTime * 0.7) * 0.05;
    float flicker = 0.9 + 0.1 * sin(uTime * 13.0) * sin(uTime * 7.3);
    float halfWidth = pow(taper, 0.8) * (0.14 + 0.1 * uSurge) * flicker;
    float d = abs(x - seam) / max(halfWidth, 1e-3);
    float core = 1.0 - smoothstep(0.2, 1.0, d);
    float glow = exp(-max(d - 1.0, 0.0) * (1.4 - 0.6 * uSurge)) * pow(taper, 1.5);
    float ripples = 0.5 + 0.5 * sin(d * 5.0 - uTime * 6.0);
    float fade = 1.0 - smoothstep(0.75, 1.0, abs(x));
    vec3 color = uEdge * glow * (0.35 + 0.65 * ripples) + uCore * core * (1.6 + uSurge);
    gl_FragColor = vec4(color * fade, 1.0);
  }
`;

/** Glowing surfaces add light without hiding what is behind; they cast no shadow and take no ambient occlusion. */
function createGlowMaterial(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSurge: { value: 0 }, ...uniforms },
    vertexShader: VERTEX,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Small glowing specks, one InstancedMesh, placed every frame by `place`. */
class Motes {
  readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  constructor(
    count: number,
    color: number,
    size: number,
    private readonly place: (index: number, elapsed: number, target: THREE.Object3D) => void,
  ) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(size, 6, 4),
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      count,
    );
    this.mesh.frustumCulled = false; // positions change every frame: the bounding sphere would go stale
  }

  update(elapsed: number): void {
    for (let i = 0; i < this.mesh.count; i++) {
      this.place(i, elapsed, this.dummy);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Huge clay arch of stacked stones, mossy and carved with glowing runes, standing on a round platform
 * around a swirling vortex. Its two pillars block the way: the opening is between them.
 */
function createPortal(config: GatewaysConfig["portal"] | GatewaysConfig["titan"]): GatewayModel {
  const { width, height, pillarRadius } = config;
  const object = new THREE.Group();
  const stone = createClayMaterial({ color: config.stoneColor });
  const darkStone = createClayMaterial({ color: new THREE.Color(config.stoneColor).multiplyScalar(0.75).getHex() });
  const moss = createClayMaterial({ color: config.mossColor });
  const runes = createClayMaterial({
    color: config.runeColor,
    emissive: config.runeColor,
    emissiveIntensity: 1,
    roughness: 0.3,
    clearcoat: 1,
  });

  // Sunk into the ground so its rim meets the curved surface.
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.45, 40), darkStone);
  platform.position.y = -0.2;
  object.add(platform);

  // Each pillar: a wide footing, then three stones stacked slightly askew, as if set by hand.
  const tilts = [0.06, -0.05, 0.04];
  for (const side of [-1, 1]) {
    const x = side * width;
    const footing = new THREE.Mesh(new THREE.CylinderGeometry(pillarRadius * 1.3, pillarRadius * 1.45, 0.6, 16), stone);
    footing.position.set(x, 0, 0);
    object.add(footing);
    const stoneHeight = (height - 0.3) / 3;
    for (let i = 0; i < 3; i++) {
      const block = new THREE.Mesh(
        new THREE.CylinderGeometry(pillarRadius * (0.95 + 0.05 * i), pillarRadius * (1.02 - 0.03 * i), stoneHeight * 0.96, 14),
        i % 2 === 0 ? stone : darkStone,
      );
      block.position.set(x, 0.3 + stoneHeight * (i + 0.5), 0);
      block.rotation.set(tilts[i] * side, i * 0.7, tilts[(i + 1) % 3]);
      object.add(block);
    }
    const lump = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(1, 0.35, 1), moss);
    lump.position.set(x + side * 0.15, 0.32, 0.25);
    object.add(lump);
  }

  const arch = new THREE.Mesh(new THREE.TorusGeometry(width, 0.5, 14, 40, Math.PI), stone);
  arch.position.y = height;
  object.add(arch);
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 1.15), darkStone);
  keystone.position.y = height + width;
  object.add(keystone);
  for (const angle of [0.62, 0.95, 2.3]) {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8).scale(1.4, 0.4, 1), moss);
    lump.position.set(Math.cos(angle) * width, height + Math.sin(angle) * width + 0.42, 0.05);
    lump.rotation.z = angle - Math.PI / 2;
    object.add(lump);
  }

  // Runes carved on both faces of the arch and up the pillars.
  const runeGeometry = new THREE.BoxGeometry(0.16, 0.26, 0.06);
  for (const face of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const angle = 0.18 * Math.PI + (i / 6) * 0.64 * Math.PI;
      const rune = new THREE.Mesh(runeGeometry, runes);
      rune.position.set(Math.cos(angle) * width, height + Math.sin(angle) * width, face * 0.5);
      rune.rotation.z = angle - Math.PI / 2;
      object.add(rune);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const rune = new THREE.Mesh(runeGeometry, runes);
        rune.position.set(side * width, 1 + i * 0.85, face * pillarRadius * 0.97);
        object.add(rune);
      }
    }
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), runes);
    crest.position.set(0, height + width, face * 0.6);
    object.add(crest);
  }
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) child.castShadow = child.receiveShadow = true;
  });
  platform.castShadow = false;

  // The opening: straight sides between the pillars, rounded under the arch; slightly sunk into the ground.
  const inner = width - pillarRadius;
  const shape = new THREE.Shape()
    .moveTo(-inner, -0.3)
    .lineTo(-inner, height)
    .absarc(0, height, inner, Math.PI, 0, true)
    .lineTo(inner, -0.3)
    .closePath();
  const heart = height * 0.8;
  const vortexMaterial = createGlowMaterial(VORTEX_FRAGMENT, {
    uEdge: { value: new THREE.Color(config.edgeColor) },
    uCore: { value: new THREE.Color(config.coreColor) },
    uCenter: { value: new THREE.Vector2(0, heart) },
    uRadius: { value: inner + 0.9 },
  });
  const vortex = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), vortexMaterial);
  object.add(vortex);

  // Specks spiraling into the heart, a little in front of and behind the vortex.
  let surge = 0;
  const spiral = inner - 0.1;
  const motes = new Motes(40, config.coreColor, 0.05, (index, elapsed, target) => {
    const offset = (index * 0.618) % 1;
    const t = (elapsed * (0.25 + 0.15 * offset) * (1 + 2 * surge) + offset) % 1;
    const angle = offset * TAU * 3 + t * 5;
    const radius = (1 - t) * spiral;
    target.position.set(
      Math.cos(angle) * radius,
      heart + Math.sin(angle) * Math.min(radius, heart - 0.2),
      (index % 2 === 0 ? 1 : -1) * 0.12 * (1 - t),
    );
    target.scale.setScalar(0.5 + 1.2 * t);
  });
  object.add(motes.mesh);

  return {
    object,
    blockers: [-1, 1].map((side) => [side * width, 0, pillarRadius * 1.3] as const),
    heart,
    update(elapsed, nextSurge) {
      surge = nextSurge;
      vortexMaterial.uniforms.uTime.value = elapsed;
      vortexMaterial.uniforms.uSurge.value = surge;
      runes.emissiveIntensity = vortex.visible ? 0.7 + 0.3 * Math.sin(elapsed * 1.7) + 1.2 * surge : 0.12;
      motes.update(elapsed);
    },
    setOpen(open) {
      vortex.visible = motes.mesh.visible = open;
    },
  };
}

/** One of the rock shards caught in the rift's frozen time, orbiting it. */
interface Shard {
  readonly mesh: THREE.Mesh;
  readonly radius: number;
  readonly height: number;
  readonly phase: number;
}

/**
 * Small temporal rift: a flickering tear in the air, always turned toward the camera, with rock shards
 * frozen in slow orbit around it and a rune circle pulsing on the ground. Nothing blocks the way.
 */
function createRift(config: GatewaysConfig["rift"]): GatewayModel {
  const object = new THREE.Group();
  const { height } = config;
  const heart = 0.35 + height / 2;

  const tear = new THREE.Group();
  const riftMaterial = createGlowMaterial(RIFT_FRAGMENT, {
    uEdge: { value: new THREE.Color(config.edgeColor) },
    uCore: { value: new THREE.Color(config.coreColor) },
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, height), riftMaterial);
  plane.position.y = heart;
  tear.add(plane);
  object.add(tear);

  const circleMaterial = new THREE.MeshBasicMaterial({
    color: config.edgeColor,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.08, 48).rotateX(-Math.PI / 2), circleMaterial);
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 6).rotateX(-Math.PI / 2), circleMaterial);
  outer.position.y = inner.position.y = 0.04;
  object.add(outer, inner);

  const shardMaterial = createClayMaterial({ color: config.shardColor });
  const shardGeometry = new THREE.IcosahedronGeometry(0.13, 0);
  const shards: Shard[] = [];
  for (let i = 0; i < 7; i++) {
    const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
    mesh.castShadow = true;
    mesh.scale.set(1, 0.6 + (i % 3) * 0.4, 0.8);
    shards.push({ mesh, radius: 0.7 + (i % 3) * 0.18, height: 0.45 + (i / 6) * (height - 0.3), phase: i * 2.4 });
    object.add(mesh);
  }

  // Specks of light rising around the tear.
  let surge = 0;
  const motes = new Motes(18, config.coreColor, 0.04, (index, elapsed, target) => {
    const offset = (index * 0.618) % 1;
    const t = (elapsed * (0.2 + 0.1 * offset) * (1 + 2 * surge) + offset) % 1;
    const angle = offset * TAU + elapsed * 0.8;
    const radius = 0.3 + 0.35 * Math.sin(offset * 9 + t * 3) ** 2;
    target.position.set(Math.cos(angle) * radius, 0.25 + t * (height + 0.3), Math.sin(angle) * radius);
    target.scale.setScalar(Math.sin(Math.PI * t));
  });
  object.add(motes.mesh);

  return {
    object,
    blockers: [],
    heart,
    update(elapsed, nextSurge, viewer) {
      surge = nextSurge;
      // Turned toward the camera: a thin tear would vanish seen edge-on.
      tear.rotation.y = Math.atan2(viewer.x, viewer.z);
      riftMaterial.uniforms.uTime.value = elapsed;
      riftMaterial.uniforms.uSurge.value = surge;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2);
      circleMaterial.opacity = 0.35 + 0.35 * pulse + 0.3 * surge;
      outer.scale.setScalar(1 + 0.06 * pulse + 0.3 * surge);
      inner.rotation.y = -elapsed * 0.6;
      // Time runs slow around the rift: the shards barely drift, and rush around while it opens.
      const orbit = elapsed * (0.15 + 1.5 * surge);
      for (const shard of shards) {
        const angle = shard.phase + orbit;
        shard.mesh.position.set(
          Math.cos(angle) * shard.radius,
          shard.height + Math.sin(elapsed * 0.9 + shard.phase) * 0.06,
          Math.sin(angle) * shard.radius,
        );
        shard.mesh.rotation.set(elapsed * 0.2 + shard.phase, elapsed * 0.3, 0);
      }
      motes.update(elapsed);
    },
    setOpen(open) {
      tear.visible = motes.mesh.visible = open;
    },
  };
}
