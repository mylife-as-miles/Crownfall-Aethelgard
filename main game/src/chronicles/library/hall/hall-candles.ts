// Adapted from "Astra — The Great Library" by the Crownfall creator (github.com/swarogan/astra-library-3d), used with the creator's permission, 21 November 2026.
//
// Candlelight without real lights. Every flame in the hall (the chandeliers' candles, the candelabrum, the
// lanterns) lights the surfaces near it through one array of light uniforms injected into the standard material.
// Each frame the flames are sorted along a Morton curve so that neighbours share a group of eight; each group
// carries a bounding sphere, and a fragment outside a group's sphere skips all eight. Within reach, a flame falls
// off as the inverse square, windowed smoothly to nothing at its reach, warm #ffb45f, and passes through the
// material's own Lambert (and, for metal, a share of its GGX). Positions are kept in world space and brought into
// the view by the shader, so any camera (the cube capture of the room included) sees them where they stand; they
// are updated once a frame for every material at once, and the program never changes as flames are lit or put out.
import * as THREE from "three";

/** How far a flame reaches, in metres. */
export const CANDLE_REACH = 7;
const GROUP = 8;

export interface CandleLights {
  /** Places flame `index` (world space) with its strength (0 out). */
  set(index: number, position: THREE.Vector3, strength: number): void;
  /** Sorts the flames into groups and bounds each group; once a frame before drawing. */
  update(): void;
  /** Teaches a standard material to take the candles' light; `metal` adds a little of their specular. */
  patch<T extends THREE.MeshStandardMaterial>(material: T, metal?: boolean): T;
  readonly count: number;
}

/** A 21-bit interleave of a position's cells, so nearby flames sort together. */
function mortonKey(p: THREE.Vector3): number {
  const spread = (value: number) => {
    const cell = Math.max(0, Math.min(127, Math.floor(value / CANDLE_REACH) + 64));
    let out = 0;
    for (let bit = 0; bit < 7; bit++) out |= ((cell >> bit) & 1) << (bit * 3);
    return out;
  };
  return spread(p.x) | (spread(p.y) << 1) | (spread(p.z) << 2);
}

export function createCandleLights(count: number, color = new THREE.Color("#ffb45f")): CandleLights {
  const n = Math.max(1, count), groups = Math.ceil(n / GROUP);
  const candles = { value: Array.from({ length: n }, () => new THREE.Vector4()) };
  const candleGroups = { value: Array.from({ length: groups }, () => new THREE.Vector4()) };
  const candleColor = { value: color.clone() };
  const flames = Array.from({ length: n }, (_, index) => ({ index, key: 0, world: new THREE.Vector3(), strength: 0 }));
  const order = [...flames];
  const min = new THREE.Vector3(), max = new THREE.Vector3(), centre = new THREE.Vector3();
  const reach2 = CANDLE_REACH * CANDLE_REACH;

  const chunk = (metal: boolean) => /* glsl */`
#include <lights_fragment_begin>
for (int group = 0; group < ${groups}; group++) {
  vec3 groupDelta = (viewMatrix * vec4(candleGroups[group].xyz, 1.0)).xyz - geometryPosition;
  if (dot(groupDelta, groupDelta) >= candleGroups[group].w) continue;
  for (int member = 0; member < ${GROUP}; member++) {
    int i = group * ${GROUP} + member;
    if (i >= ${n}) break;
    vec3 d = (viewMatrix * vec4(candles[i].xyz, 1.0)).xyz - geometryPosition;
    float distanceSquared = dot(d, d);
    if (distanceSquared >= ${reach2.toFixed(6)} || candles[i].w <= 0.0) continue;
    float normalDotLight = dot(geometryNormal, d);
    if (normalDotLight <= 0.0) continue;
    float inverse = inversesqrt(max(distanceSquared, 1e-12));
    float dotNL = saturate(normalDotLight * inverse);
    float relativeSquared = distanceSquared * ${(1 / reach2).toFixed(10)};
    float fall = pow2(saturate(1.0 - relativeSquared * relativeSquared)) / max(distanceSquared, 0.01);
    reflectedLight.directDiffuse += dotNL * fall * candles[i].w * candleColor * BRDF_Lambert(material.diffuseColor);
    ${metal ? "reflectedLight.directSpecular += 0.25 * dotNL * fall * candles[i].w * candleColor * BRDF_GGX(d * inverse, geometryViewDir, geometryNormal, material);" : ""}
  }
}`;

  return {
    count: n,
    set(index, position, strength) {
      const flame = flames[index];
      if (!flame) return;
      flame.world.copy(position);
      flame.strength = strength;
      flame.key = mortonKey(position);
    },
    update() {
      order.sort((a, b) => a.key - b.key || a.index - b.index);
      for (let i = 0; i < n; i++) candles.value[i].set(order[i].world.x, order[i].world.y, order[i].world.z, order[i].strength);
      for (let g = 0; g < groups; g++) {
        const start = g * GROUP, end = Math.min(start + GROUP, n);
        min.copy(order[start].world); max.copy(min);
        for (let i = start + 1; i < end; i++) { min.min(order[i].world); max.max(order[i].world); }
        centre.copy(min).add(max).multiplyScalar(0.5);
        let radius2 = 0;
        for (let i = start; i < end; i++) radius2 = Math.max(radius2, centre.distanceToSquared(order[i].world));
        const radius = Math.sqrt(radius2) + CANDLE_REACH + 1e-4;
        candleGroups.value[g].set(centre.x, centre.y, centre.z, radius * radius);
      }
    },
    patch(material, metal = false) {
      const previous = material.onBeforeCompile.bind(material);
      material.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer);
        Object.assign(shader.uniforms, { candles, candleGroups, candleColor });
        shader.fragmentShader = shader.fragmentShader
          .replace("void main()", `uniform vec4 candles[${n}];\nuniform vec4 candleGroups[${groups}];\nuniform vec3 candleColor;\nvoid main()`)
          .replace("#include <lights_fragment_begin>", chunk(metal));
      };
      const key = material.customProgramCacheKey.bind(material);
      material.customProgramCacheKey = () => `${key()}|candles${metal ? "-metal" : ""}`;
      return material;
    },
  };
}
