import * as THREE from "three";
import { GAME_CONFIG } from "@/config/game.config";

const WHITE = new THREE.Color(0xffffff);

/**
 * Matte, slightly dusty PBR material with a procedural relief: soft lumps plus
 * swirling fingerprint ridges. The relief is computed from the object's local
 * position, so it sticks to moving meshes and needs neither UVs nor textures.
 */
export function createClayMaterial(
  parameters: THREE.MeshPhysicalMaterialParameters = {},
  config = GAME_CONFIG.clay,
): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    roughness: config.roughness,
    sheen: config.sheen,
    sheenRoughness: config.sheenRoughness,
    ...parameters,
  });
  // A sheen tinted toward white gives clay its soft, powdery rim.
  if (parameters.sheenColor === undefined) material.sheenColor.copy(material.color).lerp(WHITE, 0.6);

  const constants = /* glsl */ `
    #define CLAY_LUMP_FREQUENCY ${glslFloat(config.lumpFrequency)}
    #define CLAY_LUMP_DEPTH ${glslFloat(config.lumpDepth)}
    #define CLAY_PRINT_FREQUENCY ${glslFloat(config.fingerprintFrequency)}
    #define CLAY_PRINT_RIDGES ${glslFloat(config.fingerprintRidges)}
    #define CLAY_PRINT_DEPTH ${glslFloat(config.fingerprintDepth)}
  `;

  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vClayPosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvClayPosition = transformed;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${constants}\n${CLAY_FRAGMENT_PARS}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${CLAY_FRAGMENT_NORMAL}`);
  };
  // Every clay material injects the same code, so they can share one program per variant.
  material.customProgramCacheKey = () => "clay";
  return material;
}

function glslFloat(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : `${value}`;
}

const CLAY_FRAGMENT_PARS = /* glsl */ `
  varying vec3 vClayPosition;

  float clayHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  // Smooth value noise in [0, 1].
  float clayNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(clayHash(i), clayHash(i + vec3(1, 0, 0)), f.x),
          mix(clayHash(i + vec3(0, 1, 0)), clayHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(clayHash(i + vec3(0, 0, 1)), clayHash(i + vec3(1, 0, 1)), f.x),
          mix(clayHash(i + vec3(0, 1, 1)), clayHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }

  // Height in world units: broad lumps + fingerprint ridges (iso-lines of a noise field).
  // The ridges fade out once they get smaller than a couple of pixels, to avoid shimmering.
  float clayHeight(vec3 p) {
    float lumps = clayNoise(p * CLAY_LUMP_FREQUENCY) * CLAY_LUMP_DEPTH;
    float ridgeWidth = 1.0 / (CLAY_PRINT_FREQUENCY * CLAY_PRINT_RIDGES);
    float fade = 1.0 - smoothstep(0.15, 0.5, length(fwidth(p)) / ridgeWidth);
    float ridges = sin(clayNoise(p * CLAY_PRINT_FREQUENCY) * CLAY_PRINT_RIDGES * 6.2831853);
    return lumps + ridges * CLAY_PRINT_DEPTH * fade;
  }

  // Bump mapping from screen-space derivatives (Mikkelsen 2010). Unnormalized
  // derivatives keep the slope independent of distance and resolution.
  vec3 clayPerturbNormal(vec3 position, vec3 normal, float height, float facing) {
    vec3 sigmaX = dFdx(position);
    vec3 sigmaY = dFdy(position);
    vec3 r1 = cross(sigmaY, normal);
    vec3 r2 = cross(normal, sigmaX);
    float det = dot(sigmaX, r1) * facing;
    vec3 gradient = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
    return normalize(abs(det) * normal - gradient);
  }
`;

const CLAY_FRAGMENT_NORMAL = /* glsl */ `
  normal = clayPerturbNormal(-vViewPosition, normal, clayHeight(vClayPosition), faceDirection);
`;
