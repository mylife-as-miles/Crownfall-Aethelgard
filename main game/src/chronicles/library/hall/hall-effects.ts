// The hall's light and air: the books' material (one draw for every spine, each book's own picture from the
// atlas), the light in the air (soft additive cards through the doorway and down from the rose window,
// moving with slow noise), the motes of dust that drift in it, and the finish (bloom, the eye's adaptation, a soft
// vignette and a fine grain) at medium quality and above.
//
// The cards and motes blend additively and write no depth, so they need no sorting: they add the same light
// in any order, and the depth buffer still hides them behind stone.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";
import type { ThreeLevelQuality as Quality } from "../../../settings-types";

// ---------------------------------------------------------------- books

export const FACE = { spine: 0, pages: 1, cloth: 2 } as const;

/**
 * A unit book: its spine faces +x, its covers ±z, its pages the rest. UVs on the spine run along the book
 * from its foot (v = 0) and across from the reader's left (u = 0) when seen from +x.
 */
export function unitBook(): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], faces: number[] = [];
  const quad = (corners: number[][], normal: number[], uv: number[][], face: number) => {
    for (const index of [0, 1, 2, 0, 2, 3]) { positions.push(...corners[index]); normals.push(...normal); uvs.push(...uv[index]); faces.push(face); }
  };
  const h = 0.5;
  const unit = [[0, 0], [1, 0], [1, 1], [0, 1]];
  // Spine (+x): seen from +x, the reader's left is +z.
  quad([[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]], [1, 0, 0], unit, FACE.spine);
  // Fore-edge (-x), top and bottom: pages.
  quad([[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]], [-1, 0, 0], unit, FACE.pages);
  quad([[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]], [0, 1, 0], unit, FACE.pages);
  quad([[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]], [0, -1, 0], unit, FACE.pages);
  // Covers (±z): cloth.
  quad([[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]], [0, 0, 1], unit, FACE.cloth);
  quad([[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]], [0, 0, -1], unit, FACE.cloth);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(faces, 1));
  return geometry;
}

/**
 * Cloth and paper under the lamps: the spine from the atlas slot each instance carries (aSlot), covers in its
 * cloth (instanceColor), or, where an instance carries a cover (aCover, a UV box on `covers`), that design.
 */
export function bookMaterial(atlas: THREE.Texture, environment: THREE.Texture | null, covers: THREE.Texture | null = null): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.74, metalness: 0, envMap: environment, envMapIntensity: 0.3 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.coverMap = { value: covers };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aSlot;\nattribute vec4 aCover;\nattribute float aFace;\nvarying vec2 vSlotUv;\nvarying vec4 vCover;\nvarying float vFace;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSlotUv = aSlot.xy + uv * aSlot.zw;\nvCover = vec4(aCover.xy + uv * aCover.zw, aCover.z, 0.0);\nvFace = aFace;")
      .replace("#include <color_vertex>", "#include <color_vertex>\nif (aFace < 0.5 || (aFace > 1.5 && aCover.z > 0.0)) vColor.rgb = vec3(1.0); else if (aFace < 1.5) vColor.rgb = vec3(0.62, 0.56, 0.45);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vSlotUv;\nvarying vec4 vCover;\nvarying float vFace;\n${covers ? "uniform sampler2D coverMap;" : ""}`)
      .replace("#include <map_fragment>", `if (vFace < 0.5) diffuseColor *= texture2D(map, vSlotUv);${covers ? "\nelse if (vFace > 1.5 && vCover.z > 0.0) diffuseColor.rgb *= texture2D(coverMap, vCover.xy).rgb;" : ""}`);
  };
  material.customProgramCacheKey = () => `library-hall-books${covers ? "-covers" : ""}`;
  return material;
}

// ---------------------------------------------------------------- light in the air

const SHAFT_VERTEX = /* glsl */`
attribute vec3 aBeam; // x: across the opening (-1..1), y: up the opening (0..1), z: along the beam (0..1)
varying vec3 vBeam;
varying float vFacing;
varying float vNear;
varying vec3 vWorld;
void main() {
  vBeam = aBeam;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec3 view = normalize(cameraPosition - world.xyz);
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vFacing = abs(dot(n, view));
  vNear = length(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const SHAFT_FRAGMENT = /* glsl */`
uniform sampler2D uNoise;
uniform float uTime;
uniform float uIntensity;
uniform float uOpen;
uniform vec3 uColor;
uniform float uLength;
varying vec3 vBeam;
varying float vFacing;
varying float vNear;
varying vec3 vWorld;
void main() {
  float across = abs(vBeam.x);
  float opening = smoothstep(uOpen + 0.08, uOpen - 0.12, across);
  float edges = smoothstep(1.0, 0.55, across) * smoothstep(0.0, 0.12, vBeam.y) * smoothstep(1.0, 0.8, vBeam.y);
  float along = smoothstep(0.0, 0.04, vBeam.z) * pow(1.0 - vBeam.z, 1.7);
  vec2 drift = vec2(uTime * 0.012, -uTime * 0.02);
  float n = texture2D(uNoise, vWorld.xz * 0.11 + vWorld.y * 0.05 + drift).r * 0.65 + texture2D(uNoise, vWorld.zy * 0.23 - drift * 1.7).r * 0.35;
  float streaks = 0.55 + 0.9 * smoothstep(0.25, 0.85, n);
  float facing = smoothstep(0.0, 0.55, vFacing);
  float near = smoothstep(0.25, 2.2, vNear);
  float a = uIntensity * opening * edges * along * streaks * facing * near;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

export interface Beam {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
}

/**
 * Cards filling the light that pours from an opening: rays from `source` through the opening's rectangle
 * (`corners`: bottom-left, bottom-right, top-right, top-left), run on for `reach` of their way. Vertical
 * slices across the opening and horizontal ones up it, so the beam reads as a volume from any side.
 */
export function beam(source: THREE.Vector3, corners: readonly THREE.Vector3[], reach: number, noise: THREE.Texture, color: THREE.Color): Beam {
  const positions: number[] = [], normals: number[] = [], beams: number[] = [];
  const [bl, br, tr, tl] = corners;
  const onOpening = (sx: number, sy: number) => {
    const bottom = bl.clone().lerp(br, (sx + 1) / 2), top = tl.clone().lerp(tr, (sx + 1) / 2);
    return bottom.lerp(top, sy);
  };
  const far = (point: THREE.Vector3) => point.clone().sub(source).multiplyScalar(reach).add(point);
  const card = (a: [number, number], b: [number, number]) => {
    // A quad between two lines through the opening, from the opening out to the far end.
    const pa = onOpening(...a), pb = onOpening(...b), fa = far(pa), fb = far(pb);
    const corners4 = [pa, pb, fb, fa];
    const beam4 = [[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], 1], [a[0], a[1], 1]];
    const normal = new THREE.Vector3().subVectors(pb, pa).cross(new THREE.Vector3().subVectors(fa, pa)).normalize();
    for (const index of [0, 1, 2, 0, 2, 3]) {
      positions.push(corners4[index].x, corners4[index].y, corners4[index].z);
      normals.push(normal.x, normal.y, normal.z);
      beams.push(...beam4[index]);
    }
  };
  for (const sx of [-0.85, -0.45, 0, 0.45, 0.85]) card([sx, 0], [sx, 1]);
  for (const sy of [0.12, 0.4, 0.7]) card([-1, sy], [1, sy]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("aBeam", new THREE.Float32BufferAttribute(beams, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    vertexShader: SHAFT_VERTEX,
    fragmentShader: SHAFT_FRAGMENT,
    uniforms: { uNoise: { value: noise }, uTime: { value: 0 }, uIntensity: { value: 0 }, uOpen: { value: 1 }, uColor: { value: color.clone() }, uLength: { value: reach } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return { mesh, material };
}

// ---------------------------------------------------------------- motes of dust

const MOTE_VERTEX = /* glsl */`
attribute vec4 aSeed;
uniform float uTime;
uniform float uSize;
uniform vec3 uSource;
uniform vec4 uOpening; // x: half width, y: bottom, z: top, w: the opening's z
uniform float uOpen;
varying float vBright;
void main() {
  vec3 p = position;
  float t = uTime * (0.25 + aSeed.x * 0.35) + aSeed.y * 40.0;
  p += vec3(sin(t * 0.9 + aSeed.z * 6.0) * 0.12, sin(t * 0.5) * 0.08 - mod(uTime * 0.02 * aSeed.w, 0.6), cos(t * 0.7 + aSeed.y * 3.0) * 0.12);
  // In the doorway's light (outside) a mote catches it; in the hall the lamps give each a little.
  float lit = 0.35;
  if (p.z > uOpening.w) {
    float k = (uOpening.w - uSource.z) / (p.z - uSource.z);
    vec3 q = uSource + (p - uSource) * k;
    lit = smoothstep(uOpening.x * uOpen + 0.1, uOpening.x * uOpen - 0.2, abs(q.x)) * step(uOpening.y, q.y) * step(q.y, uOpening.z) * 1.6;
  }
  vBright = lit * (0.5 + 0.5 * sin(t * 3.1 + aSeed.w * 9.0));
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (0.6 + aSeed.z * 0.8) / max(0.3, -view.z);
}`;

const MOTE_FRAGMENT = /* glsl */`
uniform vec3 uColor;
uniform float uIntensity;
varying float vBright;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  gl_FragColor = vec4(uColor * a * vBright * uIntensity, 1.0);
}`;

export interface Motes { readonly points: THREE.Points; readonly material: THREE.ShaderMaterial }

/** Dust in boxes of air (min and max corners), `count` motes in all, shared out by volume. */
export function motes(regions: readonly [THREE.Vector3, THREE.Vector3][], count: number, seed = 1): Motes {
  let s = seed * 2654435761 >>> 0;
  const random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const volumes = regions.map(([a, b]) => (b.x - a.x) * (b.y - a.y) * (b.z - a.z));
  const total = volumes.reduce((sum, v) => sum + v, 0);
  const positions: number[] = [], seeds: number[] = [];
  regions.forEach(([a, b], index) => {
    const n = Math.round((count * volumes[index]) / total);
    for (let i = 0; i < n; i++) {
      positions.push(a.x + (b.x - a.x) * random(), a.y + (b.y - a.y) * random(), a.z + (b.z - a.z) * random());
      seeds.push(random(), random(), random(), random());
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 }, uSize: { value: 30 }, uSource: { value: new THREE.Vector3() }, uOpening: { value: new THREE.Vector4(1.2, 0.5, 5, -0.3) },
      uOpen: { value: 0 }, uColor: { value: new THREE.Color(1, 0.82, 0.55) }, uIntensity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 11;
  return { points, material };
}

// ---------------------------------------------------------------- the finish

const FINISH = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.34 }, uGrain: { value: 0.022 }, uAspect: { value: 16 / 9 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uVignette;
uniform float uGrain;
uniform float uAspect;
varying vec2 vUv;
float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void main() {
  vec4 color = texture2D(tDiffuse, vUv);
  vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
  float r = length(d) * 1.45;
  color.rgb *= 1.0 - uVignette * smoothstep(0.35, 1.05, r);
  float g = hash(vUv * 1024.0 + fract(uTime * 7.31) * 113.0) - 0.5;
  float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  color.rgb += g * uGrain * (0.6 + 0.4 * (1.0 - luma));
  gl_FragColor = color;
}`,
};

// ---------------------------------------------------------------- the eye's adaptation
// The eye adjusts to the light where the visitor stands: the frame is metered (the log of its luminance, weighted to
// the centre, over a small copy of it), the adapted level follows the metered one with a 0.5 s time constant, and the
// frame is scaled toward the hall's middle grey within 0.7 EV either way. All on the GPU (1 by 1 targets, nothing
// read back), so it costs two tiny draws and a full-screen multiply. Outside the doors it is held off (`strength`
// 0): the night is meant to be dark. A held frame (a capture) is drawn already adapted, the same every time.

/** The adaptation's settings: its time constant (s), its reach either way (EV), and the hall's middle grey: log2 of the
 * metered luminance (after the scene's exposure) that is left as it is. Set on the approved hall reveal (the view down
 * the hall, which meters about -4.1): brighter views (a section close to, -3.6; the gallery, -3.7) come down toward
 * it, darker corners (by the front wall, -4.7) come up, never by more than 0.7 EV. */
export const ADAPTATION = { seconds: 0.5, reach: 0.7, middle: -4.0 } as const;

const QUAD_VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

export interface Adaptation {
  /** The next frame adapts at once (a new run, a cut). */
  reset(): void;
  /** How strongly it acts, 0..1 (held off outside). */
  strength: number;
  /** Held where it is (the short style's flare is not adapted to). */
  frozen: boolean;
  /** The scene's own exposure (renderer.toneMappingExposure), which the meter takes into account. */
  exposure: number;
  /** In debug only: the adapted level and the correction applied (EV), read back from the GPU. */
  read(renderer: THREE.WebGLRenderer): { level: number; ev: number } | null;
}

class AdaptPass extends Pass implements Adaptation {
  strength = 1;
  exposure = 1;
  frozen = false;
  private readonly small = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly levels = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  private readonly probe = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private current = 0;
  private snap = true;
  private last = -1;
  private time = 0;
  private held = false;
  private readonly down = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() } },
    vertexShader: QUAD_VERTEX,
    // A 4 by 4 box of the frame per texel of the small copy, as log luminance (so a flame does not swamp it).
    fragmentShader: /* glsl */`
uniform sampler2D tDiffuse; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  float sum = 0.0;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec3 c = texture2D(tDiffuse, vUv + (vec2(float(i), float(j)) - 1.5) * uTexel).rgb;
    sum += log2(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
  }
  gl_FragColor = vec4(sum / 16.0, 0.0, 0.0, 1.0);
}`,
  });
  private readonly adapt = new THREE.ShaderMaterial({
    uniforms: { tSmall: { value: null }, tPrevious: { value: null }, uRate: { value: 1 }, uExposure: { value: 0 } },
    vertexShader: QUAD_VERTEX,
    // Centre-weighted mean of the small copy, then eased toward from the last adapted level.
    fragmentShader: /* glsl */`
uniform sampler2D tSmall; uniform sampler2D tPrevious; uniform float uRate; uniform float uExposure; varying vec2 vUv;
void main() {
  float sum = 0.0, weights = 0.0;
  for (int j = 0; j < 36; j++) for (int i = 0; i < 64; i++) {
    vec2 uv = (vec2(float(i), float(j)) + 0.5) / vec2(64.0, 36.0);
    vec2 d = (uv - vec2(0.5, 0.52)) * vec2(1.0, 0.8);
    float w = exp(-dot(d, d) * 5.0);
    sum += texture2D(tSmall, uv).r * w;
    weights += w;
  }
  float metered = sum / weights + uExposure;
  float previous = texture2D(tPrevious, vec2(0.5)).r;
  gl_FragColor = vec4(mix(previous, metered, uRate), 0.0, 0.0, 1.0);
}`,
  });
  private readonly apply = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tLevel: { value: null }, uMiddle: { value: ADAPTATION.middle }, uReach: { value: ADAPTATION.reach }, uStrength: { value: 1 } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: /* glsl */`
uniform sampler2D tDiffuse; uniform sampler2D tLevel; uniform float uMiddle; uniform float uReach; uniform float uStrength; varying vec2 vUv;
void main() {
  float ev = clamp(uMiddle - texture2D(tLevel, vec2(0.5)).r, -uReach, uReach) * uStrength;
  vec4 c = texture2D(tDiffuse, vUv);
  gl_FragColor = vec4(c.rgb * exp2(ev), c.a);
}`,
  });
  private readonly encode = new THREE.ShaderMaterial({
    uniforms: { tLevel: { value: null }, uMiddle: { value: ADAPTATION.middle }, uReach: { value: ADAPTATION.reach }, uStrength: { value: 1 } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: /* glsl */`
uniform sampler2D tLevel; uniform float uMiddle; uniform float uReach; uniform float uStrength; varying vec2 vUv;
void main() {
  float level = texture2D(tLevel, vec2(0.5)).r;
  float ev = clamp(uMiddle - level, -uReach, uReach) * uStrength;
  gl_FragColor = vec4(clamp((level + 16.0) / 32.0, 0.0, 1.0), clamp(ev / 2.0 + 0.5, 0.0, 1.0), 0.0, 1.0);
}`,
  });
  private readonly quad = new FullScreenQuad();

  /** The time of the frame about to be drawn (s), and whether it is held. */
  at(time: number, held: boolean): void { this.time = time; this.held = held; }
  reset(): void { this.snap = true; }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.25, this.time - this.last));
    this.last = this.time;
    const rate = this.frozen && !this.snap ? 0 : this.snap || this.held ? 1 : 1 - Math.exp(-dt / ADAPTATION.seconds);
    this.snap = false;
    this.quad.material = this.down;
    this.down.uniforms.tDiffuse.value = readBuffer.texture;
    this.down.uniforms.uTexel.value.set(1 / Math.max(1, readBuffer.width), 1 / Math.max(1, readBuffer.height));
    renderer.setRenderTarget(this.small);
    this.quad.render(renderer);
    const previous = this.levels[this.current], next = this.levels[1 - this.current];
    this.quad.material = this.adapt;
    this.adapt.uniforms.tSmall.value = this.small.texture;
    this.adapt.uniforms.tPrevious.value = previous.texture;
    this.adapt.uniforms.uRate.value = rate;
    this.adapt.uniforms.uExposure.value = Math.log2(Math.max(1e-3, this.exposure));
    renderer.setRenderTarget(next);
    this.quad.render(renderer);
    this.current = 1 - this.current;
    this.quad.material = this.apply;
    this.apply.uniforms.tDiffuse.value = readBuffer.texture;
    this.apply.uniforms.tLevel.value = next.texture;
    this.apply.uniforms.uStrength.value = this.strength;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  read(renderer: THREE.WebGLRenderer): { level: number; ev: number } | null {
    try {
      this.quad.material = this.encode;
      this.encode.uniforms.tLevel.value = this.levels[this.current].texture;
      this.encode.uniforms.uStrength.value = this.strength;
      renderer.setRenderTarget(this.probe);
      this.quad.render(renderer);
      const pixel = new Uint8Array(4);
      renderer.readRenderTargetPixels(this.probe, 0, 0, 1, 1, pixel);
      renderer.setRenderTarget(null);
      return { level: (pixel[0] / 255) * 32 - 16, ev: (pixel[1] / 255 - 0.5) * 2 };
    } catch { return null; }
  }

  dispose(): void {
    this.small.dispose();
    for (const target of this.levels) target.dispose();
    this.probe.dispose();
    for (const material of [this.down, this.adapt, this.apply, this.encode]) material.dispose();
    this.quad.dispose();
  }
}

export interface Finish {
  /** Draws a frame; a held one (a capture) is drawn already adapted. */
  render(time: number, held?: boolean): void;
  readonly adapt: Adaptation;
  setSize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}

/** Bloom, the eye's adaptation, then the tone map, a soft vignette and a fine animated grain; MSAA on the scene's own target. */
export function finish(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, quality: Quality): Finish {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === "high" ? 4 : 2 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  // Only the flames, the glass and what stands right by them bloom: the threshold is in the scene's linear light,
  // before the exposure and the tone map.
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), quality === "high" ? 0.3 : 0.26, 0.42, 1.7);
  composer.addPass(bloom);
  const adapt = new AdaptPass();
  composer.addPass(adapt);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(FINISH);
  composer.addPass(grade);
  return {
    adapt,
    render(time, held = false) {
      grade.uniforms.uTime.value = time;
      adapt.exposure = renderer.toneMappingExposure;
      adapt.at(time, held);
      composer.render();
    },
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      grade.uniforms.uAspect.value = width / Math.max(1, height);
    },
    dispose() {
      bloom.dispose();
      adapt.dispose();
      grade.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}
