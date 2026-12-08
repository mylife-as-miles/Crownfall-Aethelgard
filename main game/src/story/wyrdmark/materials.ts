// SPDX-License-Identifier: MIT
// Wyrdmark materials for the desktop renderer: scanned PBR sets (CC0, see the asset folder's SOURCES.md),
// lit by baked per-vertex irradiance instead of real-time lights. The baked-light shader patch follows the
// approach of leonxlnx/room-at-dawn (MIT, Copyright (c) 2026 Leon Lin): irradiance and its dominant direction
// are stored per vertex, so normal maps still shade; the environment map supplies specular only.

import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { familyOf, wyrdmarkSurfaces } from "../../../../shared/story/wyrdmark";
import type { Family, MatKey, Sector, SurfaceSpec } from "../../../../shared/story/wyrdmark";
import { publicUrl } from "../../public-url";

/** Public path of the Wyrdmark assets: shared/, cathedral/ and graveyard/ live under it. */
export const ASSET_ROOT = "/assets/story/wyrdmark";

/** Shared uniforms of the baked-light patch. */
export const GI = {
  uGiScale: { value: 1 },
  uGiSoft: { value: 0 },
  uGiAmbient: { value: new THREE.Color(0, 0, 0) },
  uGiK: { value: 1.35 },          // how strongly normal maps bend the baked light
  uSpecOcc: { value: 0.02 },      // baked irradiance below this starts to shut off reflections
  uNoise: { value: null as THREE.Texture | null },
  uFlameTilt: { value: new THREE.Vector3(0, 0, 0) },
  uTime: { value: 0 },
  /** Scale on the real-time key's specular (Look.keySpecular). */
  uKeySpec: { value: 1 },
  /** Look.giHeightTint: x = y0, y = y1 (y1 <= y0 turns it off); tint in uGiHTint. */
  uGiHeight: { value: new THREE.Vector2(0, 0) },
  uGiHTint: { value: new THREE.Color(1, 1, 1) },
};

const VERT_DECL = /* glsl */`
attribute vec3 gi; attribute vec3 gd;
// centroid: with MSAA a sub-pixel triangle (a candle's top, under its flame, where the baked light is strongest) is shaded at
// the pixel centre outside it, and the extrapolated light ran into the thousands: one sample of it, resolved and bloomed,
// was the blue-ringed speck on the north aisle floor at int_hero (600, 628)
centroid varying vec3 vGi; centroid varying vec3 vGd; varying vec3 vWy;
`;
const VERT_MAIN = /* glsl */`
vGi = gi; vGd = ( viewMatrix * vec4( gd, 0.0 ) ).xyz;
{ vec4 wy = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
  wy = instanceMatrix * wy;
  #endif
  vWy = ( modelMatrix * wy ).xyz; }
`;
const FRAG_DECL = /* glsl */`
centroid varying vec3 vGi; centroid varying vec3 vGd; varying vec3 vWy;
uniform float uGiScale; uniform float uGiSoft; uniform vec3 uGiAmbient; uniform float uGiK; uniform float uSpecOcc; uniform sampler2D uNoise; uniform vec3 uVary; uniform float uTime; uniform float uKeySpec; uniform vec2 uGiHeight; uniform vec3 uGiHTint;
`;
// Replaces <lights_fragment_maps>: baked irradiance for diffuse, the environment for specular only.
const FRAG_LIGHT = /* glsl */`
reflectedLight.directSpecular *= uKeySpec;
#if defined( RE_IndirectDiffuse )
{
	vec3 gF = vGi;
	if ( dot( vGd, vGd ) > 1e-6 ) {
		float ga = dot( normal, vGd ), gb = dot( nonPerturbedNormal, vGd );
		gF *= clamp( ( 1.0 + uGiK * ga ) / max( 0.3, 1.0 + uGiK * gb ), 0.0, 2.5 );
	}
	gF *= uGiScale;
	if ( uGiHeight.y > uGiHeight.x ) gF *= mix( vec3( 1.0 ), uGiHTint, smoothstep( uGiHeight.x, uGiHeight.y, vWy.y ) );
	gF *= 1.0 / ( 1.0 + uGiSoft * max( gF.r, max( gF.g, gF.b ) ) );
	irradiance += ( gF + uGiAmbient ) * PI;
}
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * smoothstep( 0.0, uSpecOcc, dot( vGi, vec3( 0.3333 ) ) * uGiScale );
#endif
`;
// Large-scale colour variation and grime that rises from the floor: breaks the repeat of tiled scans.
const FRAG_VARY = /* glsl */`
#include <map_fragment>
{
	#ifdef USE_MAP
	diffuseColor.rgb = mix( vec3( dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), sampledDiffuseColor.rgb, uVary.z ) * diffuse;
	#endif
	float n1 = texture2D( uNoise, vWy.xz * 0.021 + vWy.y * 0.013 ).r, n2 = texture2D( uNoise, vWy.zy * 0.057 + vWy.x * 0.031 ).g;
	float v = ( n1 * 0.65 + n2 * 0.35 - 0.5 ) * 2.0;
	diffuseColor.rgb *= 1.0 + v * uVary.x;
	diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.86, 0.9, 0.84 ), smoothstep( 0.25, 0.9, n2 ) * uVary.x );
	float low = max( 1.0 - smoothstep( 0.0, 2.6, abs( vWy.y ) ), 1.0 - smoothstep( 0.0, 2.6, abs( vWy.y + 11.0 ) ) );
	diffuseColor.rgb *= 1.0 - uVary.y * low * ( 0.35 + 0.65 * n1 );
}
`;

/** Make a standard material read the baked light. Zones' custom materials may call this too, and may pass `extra`
 *  to edit the shader further (wetness, triplanar, vertex AO...). In the patched shader: `vWy` is the world position
 *  (both stages), `vGi` the baked irradiance / PI, `uNoise` a tiling RGBA noise texture, `uTime` seconds; the albedo
 *  edits go after "#include <map_fragment>" (use the marker "// wyrdmark:albedo"), roughness after
 *  "#include <roughnessmap_fragment>". `extra.key` must be unique per variant. */
export function patchGi(mat: THREE.MeshStandardMaterial, vary = 0, grime = 0, extra?: { key: string; onCompile(shader: THREE.WebGLProgramParametersWithUniforms): void }, sat = 1): THREE.MeshStandardMaterial {
  const uVary = { value: new THREE.Vector3(vary, grime, sat) };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, GI, { uVary });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>${VERT_DECL}`).replace("#include <project_vertex>", `#include <project_vertex>${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>${FRAG_DECL}`).replace("#include <lights_fragment_maps>", FRAG_LIGHT).replace("#include <map_fragment>", `${FRAG_VARY}\n// wyrdmark:albedo\n`);
    extra?.onCompile(shader);
  };
  mat.customProgramCacheKey = () => `wyrdmark-gi|${extra?.key ?? ""}`;
  return mat;
}

export function noiseTexture(): THREE.DataTexture {
  const n = 256, data = new Uint8Array(n * n * 4);
  let s = 90210;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const layer = (cells: number) => { const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i += 1) g[i] = rnd(); return (x: number, y: number) => { const fx = (x / n) * cells, fy = (y / n) * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty); const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)], c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  for (let ch = 0; ch < 4; ch += 1) { const ls = [layer(4), layer(8), layer(16), layer(32), layer(64)]; for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { let v = 0, amp = 0.5; for (const l of ls) { v += l(x, y) * amp; amp *= 0.5; } data[(y * n + x) * 4 + ch] = Math.max(0, Math.min(255, Math.round(((v / 0.96875 - 0.5) * 1.7 + 0.5) * 255))); } }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** What a zone's custom material factory is given. */
export interface MaterialContext {
  key: MatKey; sector: Sector; family: Family; spec: SurfaceSpec;
  /** Load a texture under the asset root (cached). `tile` is metres per repeat. */
  texture(path: string, srgb: boolean, tile?: number): THREE.Texture;
  /** A standard, bake-lit material from a surface description. `extra` edits its shader (see patchGi). */
  standard(spec: SurfaceSpec, extra?: { key: string; onCompile(shader: THREE.WebGLProgramParametersWithUniforms): void }): THREE.MeshStandardMaterial;
  /** Register a texture you created yourself so it is counted and disposed. */
  track(texture: THREE.Texture): void;
}
export type MaterialFactory = (ctx: MaterialContext) => THREE.Material;

export interface MaterialLibrary {
  materialFor(key: MatKey, sector: Sector): THREE.Material;
  /** Resolves when every texture requested so far has arrived. */
  ready: Promise<void>;
  /** Environment map for specular, per family (interior: the captured nave; exterior: the sky). `intensity` is the
   *  look's (sky.intensity outside); each surface scales it by its own envIntensity. */
  setEnvironment(family: Family, env: THREE.Texture, intensity: number): void;
  textureBytes(): number;
  dispose(): void;
}

export function createMaterials(renderer: THREE.WebGLRenderer, factories: Readonly<Record<MatKey, MaterialFactory>> = {}): MaterialLibrary {
  const loader = new THREE.TextureLoader(), pending: Promise<unknown>[] = [], textures: THREE.Texture[] = [], cache = new Map<string, THREE.Texture>();
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  // GPU-compressed sets (tools/pack_textures.py): transcoded by the repo's Basis decoder under /decoders/basis/
  const ktx2 = new KTX2Loader().setTranscoderPath(publicUrl("/decoders/basis/")).setWorkerLimit(2).detectSupport(renderer);
  const surfaces = wyrdmarkSurfaces();
  GI.uNoise.value ??= noiseTexture();
  /** `path` ends in .ktx2 (compressed, the default for texture sets) or an image extension. */
  const texture = (path: string, srgb: boolean, tile = 1): THREE.Texture => {
    const key = `${path}|${tile}`, hit = cache.get(key);
    if (hit) return hit;
    const url = publicUrl(`${ASSET_ROOT}/${path}`), compressed = path.endsWith(".ktx2");
    const sampling = (tex: THREE.Texture) => { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / tile, 1 / tile); tex.anisotropy = Math.min(8, maxAnisotropy); tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; tex.needsUpdate = true; };
    let t: THREE.Texture;
    if (compressed) {
      // The loader is asynchronous; hand out a stand-in now (never uploaded while empty) and fill it when the file arrives.
      const stand = new THREE.CompressedTexture([], 1, 1);
      t = stand;
      pending.push(new Promise<void>((resolve) => { ktx2.load(url, (loaded) => { stand.copy(loaded); sampling(stand); resolve(); }, undefined, (error) => { console.error(`[wyrdmark] texture failed: ${path}`, error); resolve(); }); }));
    } else { const image = loader.load(url); t = image; sampling(image); pending.push(new Promise<void>((resolve) => { const poll = () => (image.image ? resolve() : setTimeout(poll, 50)); poll(); })); }
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile);
    cache.set(key, t); textures.push(t);
    return t;
  };
  const made = new Map<string, THREE.Material>();
  const byFamily: Record<Family, THREE.MeshStandardMaterial[]> = { interior: [], exterior: [] };
  const standardFor = (family: Family) => (s: SurfaceSpec, extra?: { key: string; onCompile(shader: THREE.WebGLProgramParametersWithUniforms): void }): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...(s.tint ?? [1, 1, 1])), roughness: s.rough ?? 1, metalness: s.metal ?? 0, side: s.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
    if (s.set && s.tile) {
      const ext = s.format === "ktx2" ? "ktx2" : "jpg";
      m.map = texture(`${s.set}/diff.${ext}`, true, s.tile);
      m.normalMap = texture(`${s.set}/nor.${ext}`, false, s.tile); m.normalScale.setScalar(s.normal ?? 1);
      if (s.arm) { const arm = texture(`${s.set}/arm.${ext}`, false, s.tile); m.roughnessMap = arm; m.aoMap = arm; m.aoMapIntensity = 0.9; if (s.metal) m.metalnessMap = arm; }
      else m.roughnessMap = texture(`${s.set}/rough.${ext}`, false, s.tile);
    }
    if (s.emissive) { m.emissive = new THREE.Color(...s.emissive); m.emissiveIntensity = 1; }
    patchGi(m, s.vary ?? 0, s.grime ?? 0, extra, s.sat ?? 1);
    m.userData.envScale = s.envIntensity ?? 1;
    byFamily[family].push(m);
    return m;
  };
  const materialFor = (key: MatKey, sector: Sector): THREE.Material => {
    const family = familyOf(sector), id = `${key}|${family}`, hit = made.get(id);
    if (hit) return hit;
    const spec = surfaces[key];
    if (!spec) console.warn(`[wyrdmark] unknown surface "${key}": add it to the zone's surfaces`);
    const s: SurfaceSpec = spec ?? { tint: [1, 0, 1] }, factory = factories[key];
    let m: THREE.Material;
    if (factory) m = factory({ key, sector, family, spec: s, texture, standard: standardFor(family), track: (t) => { textures.push(t); } });
    else if (s.kind === "unlit") m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(s.tint ?? [0, 0, 0])), toneMapped: false, side: s.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
    else m = standardFor(family)(s);
    if (key === "flame" && !m.userData.wyFlame) {   // a zone factory may supply its own flame shader (userData.wyFlame)
      m.onBeforeCompile = (shader) => { shader.uniforms.uFlameTilt = GI.uFlameTilt; shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uFlameTilt;").replace("#include <begin_vertex>", "#include <begin_vertex>\n{ float h = max( 0.0, position.y + 0.02 ) / 0.09; transformed += uFlameTilt * h * h * 0.09; }"); };
    }
    m.name = `wyrdmark.${key}.${family}`;
    made.set(id, m);
    return m;
  };
  return {
    materialFor,
    get ready() { return Promise.all(pending).then(() => undefined); },
    setEnvironment(family, env, intensity) { for (const m of byFamily[family]) { m.envMap = env; m.envMapIntensity = intensity * ((m.userData.envScale as number | undefined) ?? 1); m.needsUpdate = true; } },
    /** GPU bytes of every texture loaded so far: compressed mip chains as stored, images as RGBA8 with mips. */
    textureBytes() {
      let sum = 0;
      for (const t of new Set(textures)) {
        const c = t as THREE.CompressedTexture;
        if (c.isCompressedTexture) { for (const mip of c.mipmaps ?? []) sum += (mip.data as ArrayBufferView | undefined)?.byteLength ?? 0; continue; }
        const img = t.image as { width?: number; height?: number } | undefined;
        if (img?.width && img.height) sum += img.width * img.height * 4 * (t.generateMipmaps ? 4 / 3 : 1);
      }
      return Math.round(sum);
    },
    dispose() { for (const t of textures) t.dispose(); for (const m of made.values()) m.dispose(); ktx2.dispose(); },
  };
}
