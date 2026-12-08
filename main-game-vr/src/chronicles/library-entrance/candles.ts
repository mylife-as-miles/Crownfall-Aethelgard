// Adapted from "Astra — The Great Library" by the Crownfall creator (github.com/swarogan/astra-library-3d), used with the creator's permission, 21 November 2026.
//
// Candlelight as clustered point-light uniforms, no real-time lights: every flame in the room is a candle;
// candles are sorted along a Morton curve and packed in small groups, each with a bounding sphere grown by the
// candle's reach, so a surface skips whole groups that cannot reach it. Astra evaluates this per fragment on its
// PBR materials; on Quest the same loop runs per vertex on the library's unlit surfaces (the room is
// tessellated for it), and because our candles never move in the room's frame the grouping is done once.
// Also adapted: the candle flame (a lathed teardrop that sways and flickers, blue at the root, a hot core
// toward the eye) and its soft halo, and the dust's soft sprite. Pure parts here; GLSL as strings.

/** A candle's reach, its strength (before flicker), and its colour (#ffb45f). */
export const CANDLE_REACH = 2.9;
export const CANDLE_STRENGTH = 0.32;
export const CANDLE_COLOR = '#ffb45f';
/** Candles per group: small, so Quest's vertex loop culls finely. */
export const GROUP_SIZE = 4;

export interface CandlePoint {
  position: readonly [number, number, number];
  /** Lighting order (0..7), -1 the portal's lanterns, -2 the desk. */
  lamp: number;
  seed: number;
  /** Its share of light (1 a single candle). */
  power?: number;
}

/** A 21-bit Morton key of a point quantised over the room (about 10 m across, from -6 m). */
export function mortonKey(x: number, y: number, z: number): number {
  const q = (v: number) => Math.max(0, Math.min(127, Math.floor((v + 6) / 12 * 127)));
  const spread = (v: number) => { let out = 0; for (let s = 0; s < 7; s++) out |= ((v >> s) & 1) << (s * 3); return out; };
  return spread(q(x)) | (spread(q(y)) << 1) | (spread(q(z)) << 2);
}

export interface CandleClusters {
  /** Candles in Morton order. */
  order: CandlePoint[];
  /** Each group's centre and squared radius (members' extent plus the candle reach). */
  groups: [number, number, number, number][];
}

/** Sorts candles along the Morton curve and packs them in groups with bounding spheres. `pinned` candles (the
 * desk's, which follows the desk) each keep a group of their own at the end. */
export function clusterCandles(candles: readonly CandlePoint[], pinned: readonly CandlePoint[] = []): CandleClusters {
  const order = candles.map((candle, index) => ({ candle, index, key: mortonKey(...candle.position) }))
    .sort((a, b) => a.key - b.key || a.index - b.index).map((entry) => entry.candle);
  const groups: [number, number, number, number][] = [];
  for (let start = 0; start < order.length; start += GROUP_SIZE) groups.push(bound(order.slice(start, start + GROUP_SIZE)));
  // Pad the last ordinary group so pinned candles start a group of their own.
  while (order.length % GROUP_SIZE !== 0) order.push({ position: [0, -100, 0], lamp: -3, seed: 0 });
  for (const candle of pinned) {
    order.push(candle);
    for (let k = 1; k < GROUP_SIZE; k++) order.push({ position: [0, -100, 0], lamp: -3, seed: 0 });
    groups.push(bound([candle]));
  }
  return { order, groups };
}

export function bound(members: readonly CandlePoint[]): [number, number, number, number] {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of members) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], m.position[a]); max[a] = Math.max(max[a], m.position[a]); }
  const c = [0, 1, 2].map((a) => (min[a] + max[a]) / 2);
  let r = 0;
  for (const m of members) r = Math.max(r, Math.hypot(m.position[0] - c[0], m.position[1] - c[1], m.position[2] - c[2]));
  const radius = r + CANDLE_REACH + 1e-4;
  return [c[0], c[1], c[2], radius * radius];
}

/** A flame's brightness at `time` seconds: Astra's two slow waves round a steady 0.94. */
export const candleFlicker = (time: number, seed: number): number => 0.94 + 0.045 * Math.sin(time * 7.1 + seed) + 0.025 * Math.sin(time * 13.7 + seed);

/**
 * The per-vertex candle loop. `p` and `n` are in the room's frame. A candle on the far side of the door wall
 * from the point is skipped (the wall stands in for a shadow). The doorway's spill is one more light, shining out.
 */
export function candleChunk(candles: number, groups: number): string {
  const reach2 = (CANDLE_REACH * CANDLE_REACH).toFixed(6), inverse = (1 / (CANDLE_REACH * CANDLE_REACH)).toFixed(8);
  return /* glsl */ `
  uniform vec4 uCandles[${candles}];
  uniform vec4 uCandleGroups[${groups}];
  uniform vec3 uCandleColor;
  uniform vec4 uSpill;
  uniform vec3 uSpillColor;
  uniform float uWallZ;
  vec3 roomLight(vec3 p, vec3 n) {
    vec3 sum = vec3(0.);
    bool outside = p.z > uWallZ + .56, inside = p.z < uWallZ - .25;
    for (int group = 0; group < ${groups}; group++) {
      vec3 groupDelta = uCandleGroups[group].xyz - p;
      if (dot(groupDelta, groupDelta) >= uCandleGroups[group].w) continue;
      for (int member = 0; member < ${GROUP_SIZE}; member++) {
        vec4 candle = uCandles[group * ${GROUP_SIZE} + member];
        if (candle.w <= 0.) continue;
        bool candleOutside = candle.z > uWallZ + .3;
        if ((candleOutside && inside) || (!candleOutside && outside)) continue;
        vec3 d = candle.xyz - p;
        float distanceSquared = dot(d, d);
        if (distanceSquared >= ${reach2}) continue;
        float normalDotLight = dot(n, d);
        float dotNL = clamp((normalDotLight * inversesqrt(max(distanceSquared, 1e-12)) + .2) / 1.2, 0., 1.);
        float relativeSquared = distanceSquared * ${inverse};
        float fall = pow(clamp(1. - relativeSquared * relativeSquared, 0., 1.), 2.) / max(distanceSquared, .12);
        sum += dotNL * fall * candle.w * uCandleColor;
      }
    }
    if (uSpill.w > 0. && !inside) {
      vec3 d = uSpill.xyz - p;
      float dist = length(d);
      vec3 l = d / max(dist, 1e-4);
      float lambert = max(0., (dot(n, l) + .25) / 1.25);
      sum += uSpillColor * uSpill.w * lambert * clamp(-l.z * 1.5, 0., 1.) / (1. + dist * dist / 3.2);
    }
    return sum;
  }
  `;
}

/** The flame: Astra's teardrop profile (radius, height) for a 0.22-unit flame; scaled per candle. */
export const FLAME_PROFILE: readonly (readonly [number, number])[] = [[0, 0], [0.006, 0.005], [0.016, 0.018], [0.024, 0.045], [0.026, 0.072], [0.022, 0.103], [0.016, 0.135], [0.009, 0.169], [0.003, 0.201], [0, 0.22]];

export const FLAME_VERTEX = /* glsl */ `
  attribute vec4 base;
  attribute vec2 lamp;
  uniform float uTime;
  uniform float uMotion;
  uniform float uLit;
  uniform float uLantern;
  uniform float uDesk;
  varying float vHeight;
  varying vec3 vViewNormal;
  varying float vOn;
  void main() {
    vec3 p = position - base.xyz;
    float t = uTime * uMotion + lamp.y * 6.2831;
    float h = clamp(p.y / (.22 * base.w), 0., 1.);
    float m = uMotion;
    p.x += (sin(t * 7.1 - h * 5.) * .017 + sin(t * 13.3 - h * 8.) * .006) * h * h * base.w * m;
    p.z += sin(t * 9.7 + h * 4.) * .008 * h * h * base.w * m;
    p.y *= .94 + (.045 * sin(t * 11.) + .025 * sin(t * 19.3)) * m;
    float index = lamp.x;
    vOn = index < -1.5 ? uDesk : index < -.5 ? uLantern : clamp(uLit - index, 0., 1.);
    p *= step(.001, vOn);
    vHeight = h;
    vViewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(base.xyz + p, 1.);
  }
`;
export const FLAME_FRAGMENT = /* glsl */ `
  varying float vHeight;
  varying vec3 vViewNormal;
  varying float vOn;
  void main() {
    float core = pow(max(normalize(vViewNormal).z, 0.), 1.5) * (1. - smoothstep(.45, .95, vHeight));
    vec3 color = mix(vec3(1.3, .21, .008), vec3(2.2, 1.3, .3), core);
    color = mix(vec3(.12, .2, .7), color, smoothstep(.015, .14, vHeight));
    gl_FragColor = vec4(color * vOn, 1.);
  }
`;
/** The halo's falloff (Astra's), on an eye-facing quad with corners in -1..1. */
export const HALO_FALLOFF = /* glsl */ `
  float haloAlpha(vec2 corner) {
    float r = length(corner);
    float edge = 1. - smoothstep(.45, 1., r);
    return .16 * exp(-r * r * 6.) * edge * edge;
  }
`;
