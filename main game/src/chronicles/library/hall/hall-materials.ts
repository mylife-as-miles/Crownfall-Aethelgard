// The hall's materials: the archive's own physically based family (limestone, dressed and carved
// limestone, floor stone, basalt, bronze, the oculus pattern) from the same generated textures and
// shared descriptors the Atlas uses, and the library's surfaces (wood, sandstone, flagstones). UVs are in metres,
// so each map repeats once per its material's tile; ORM packs occlusion, roughness and metalness in R, G, B.
//
// Decoded pictures are kept for the session: the hall's GPU copies are released after every entrance, and
// the next build only uploads them again.
import * as THREE from "three";
import { getArchiveMaterial, getArchiveTexture, texturePath, textureSizeFor } from "../../../../../shared/chronicles/archive/materials";
import { getLibrarySurface, LIBRARY_ART, librarySurfacePath, type LibrarySurfaceId, type LibrarySurfaceKind } from "../../../../../shared/chronicles/archive/library-surfaces";
import type { ThreeLevelQuality as Quality } from "../../../settings-types";
import { publicUrl } from "../../../public-url";

export type ArchiveSurfaceId = "limestone" | "limestone-dressed" | "limestone-carved" | "floor-stone" | "basalt" | "bronze";
type Kind = "albedo" | "normal" | "orm";

const bitmaps = new Map<string, Promise<ImageBitmap>>();
let loader: THREE.ImageBitmapLoader | null = null;
function bitmap(url: string): Promise<ImageBitmap> {
  let pending = bitmaps.get(url);
  if (!pending) {
    loader ??= new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
    pending = loader.loadAsync(url) as Promise<ImageBitmap>;
    pending.catch(() => bitmaps.delete(url));
    bitmaps.set(url, pending);
  }
  return pending;
}

/** Map sizes per quality: the wood, the walls and the floor are seen closest and keep 1024 at medium. */
const sizeFor = (quality: Quality, id: string): number => {
  if (quality === "high") return 1024;
  if (quality === "low") return 512;
  return id === "wood" || id === "sandstone" || id === "flagstone" || id === "limestone-dressed" ? 1024 : 512;
};

const ARCHIVE_IDS: readonly ArchiveSurfaceId[] = ["limestone", "limestone-dressed", "limestone-carved", "floor-stone", "basalt", "bronze"];
const LIBRARY_IDS: readonly LibrarySurfaceId[] = ["wood", "sandstone", "flagstone"];

const urlOf = (id: string, kind: Kind, quality: Quality): string => {
  if ((LIBRARY_IDS as readonly string[]).includes(id)) return publicUrl(librarySurfacePath(id as LibrarySurfaceId, kind as LibrarySurfaceKind, sizeFor(quality, id)));
  const size = Math.min(sizeFor(quality, id), textureSizeFor("desktop", quality, kind));
  return publicUrl(texturePath(`${id}-${kind}`, size));
};
/** The creator's further art the hall draws: book covers on the archive's volumes, illuminated pages in its open books. */
export const HALL_ART = {
  covers: "/assets/chronicles/library/covers-512x352.webp",
  manuscripts: "/assets/chronicles/library/manuscript-pages-2048x768.webp",
} as const;
const COOKIE_URL = () => publicUrl(texturePath("oculus-cookie", getArchiveTexture("oculus-cookie")!.sizes[0] as number));

/** A decoded picture (loaded by loadHallPictures), for drawing on a canvas. Rows are flipped (WebGL's order). */
export const picture = (path: string): Promise<ImageBitmap> => bitmap(publicUrl(path));

/** Fetches and decodes every picture a quality needs. */
export async function loadHallPictures(quality: Quality): Promise<void> {
  const urls = [...ARCHIVE_IDS, ...LIBRARY_IDS].flatMap((id) => (["albedo", "normal", "orm"] as const).map((kind) => urlOf(id, kind, quality)));
  urls.push(COOKIE_URL(), ...Object.values(LIBRARY_ART).map(publicUrl));
  // The covers and pages are a finish: the hall stands without them.
  await Promise.all(Object.values(HALL_ART).map((path) => bitmap(publicUrl(path)).catch(() => null)));
  await Promise.all(urls.map(bitmap));
}

export interface SurfaceSet {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly orm: THREE.Texture;
  readonly tile: number;
  readonly normalScale: number;
}

export interface HallMaterials {
  /** A PBR material over a surface, tinted and adjusted. */
  surface(id: ArchiveSurfaceId | LibrarySurfaceId, options?: SurfaceOptions): THREE.MeshStandardMaterial;
  readonly cookie: THREE.Texture;
  /** The creator's runner, rug and rose-window glass (sRGB, clamped). */
  readonly art: Record<keyof typeof LIBRARY_ART, THREE.Texture>;
  /** The covers and illuminated pages, where they could be had. */
  readonly pages: { readonly covers: THREE.Texture | null; readonly manuscripts: THREE.Texture | null };
  /** Every texture created, for upload and disposal. */
  readonly textures: THREE.Texture[];
  readonly materials: THREE.Material[];
  dispose(): void;
}

export interface SurfaceOptions {
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  normalScale?: number;
  side?: THREE.Side;
  /** Polygon offset, for a surface laid flush on another. */
  offset?: boolean;
}

/** Reflection strength per surface, as the archive sets it. */
const ENVIRONMENT: Readonly<Record<string, number>> = { "floor-stone": 0.9, bronze: 1.1, basalt: 0.5, wood: 0.55, flagstone: 0.5, sandstone: 0.25 };

export async function createHallMaterials(quality: Quality, anisotropy: number, environment: THREE.Texture | null): Promise<HallMaterials> {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const sets = new Map<string, SurfaceSet>();
  const make = async (url: string, colorSpace: THREE.ColorSpace, tile: number) => {
    const texture = new THREE.Texture(await bitmap(url));
    texture.flipY = false;
    texture.colorSpace = colorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / tile, 1 / tile);
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    textures.push(texture);
    return texture;
  };
  for (const id of [...ARCHIVE_IDS, ...LIBRARY_IDS]) {
    const library = (LIBRARY_IDS as readonly string[]).includes(id);
    const descriptor = library ? getLibrarySurface(id as LibrarySurfaceId) : getArchiveMaterial(id)!;
    const tile = descriptor.tile;
    sets.set(id, {
      map: await make(urlOf(id, "albedo", quality), THREE.SRGBColorSpace, tile),
      normalMap: await make(urlOf(id, "normal", quality), THREE.NoColorSpace, tile),
      orm: await make(urlOf(id, "orm", quality), THREE.NoColorSpace, tile),
      tile,
      normalScale: (library ? (descriptor as { normalScale: number }).normalScale : (descriptor as { normalScale?: number }).normalScale) ?? 1,
    });
  }
  const cookie = await make(COOKIE_URL(), THREE.NoColorSpace, 1);
  cookie.wrapS = cookie.wrapT = THREE.ClampToEdgeWrapping;
  const art = {} as Record<keyof typeof LIBRARY_ART, THREE.Texture>;
  for (const [key, path] of Object.entries(LIBRARY_ART) as [keyof typeof LIBRARY_ART, string][]) {
    art[key] = await make(publicUrl(path), THREE.SRGBColorSpace, 1);
  }
  art.roseGlass.wrapS = art.roseGlass.wrapT = THREE.ClampToEdgeWrapping;
  const optional = async (path: string) => {
    try {
      const texture = await make(publicUrl(path), THREE.SRGBColorSpace, 1);
      texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
      return texture;
    } catch { return null; }
  };
  const pages = { covers: await optional(HALL_ART.covers), manuscripts: await optional(HALL_ART.manuscripts) };

  return {
    surface(id, options = {}) {
      const set = sets.get(id)!;
      const material = new THREE.MeshStandardMaterial({
        color: options.color ?? 0xffffff,
        map: set.map,
        normalMap: set.normalMap,
        roughnessMap: set.orm,
        metalnessMap: set.orm,
        aoMap: set.orm,
        roughness: options.roughness ?? 1,
        metalness: options.metalness ?? 1,
        envMap: environment,
        envMapIntensity: options.envMapIntensity ?? ENVIRONMENT[id] ?? 0.35,
        side: options.side ?? THREE.FrontSide,
      });
      const scale = options.normalScale ?? set.normalScale;
      material.normalScale.set(scale, scale);
      if (options.offset) {
        material.polygonOffset = true;
        material.polygonOffsetFactor = -1;
        material.polygonOffsetUnits = -2;
      }
      materials.push(material);
      return material;
    },
    cookie,
    art,
    pages,
    textures,
    materials,
    dispose() {
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      materials.length = 0;
      textures.length = 0;
    },
  };
}

/**
 * Stone that has stood in weather and candle smoke: the map's own occlusion darkens its joints under every light
 * (the standard material only lets it shade the ambient) and leaves the mortar matt, a slow world-space mottle, a
 * darkening toward the ground and cooler, cleaner patches break up a large face, its roughness varies about 0.85
 * (by 0.15) so candlelight catches some stones and not others, and a fine pitting is raised from the same noise on
 * top of the map's own normals (faded with distance, where it would only shimmer). `noise` is a tiling
 * single-channel noise.
 */
export function weathered<T extends THREE.MeshStandardMaterial>(material: T, noise: THREE.Texture, options: { strength?: number; ground?: number; joints?: number; pitting?: number } = {}): T {
  const strength = options.strength ?? 1, ground = options.ground ?? 0.3, joints = options.joints ?? 0.75, pitting = options.pitting ?? 1;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.uniforms.weatherNoise = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWeather;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n{ vec4 weatherAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nweatherAt = instanceMatrix * weatherAt;\n#endif\nvWeather = (modelMatrix * weatherAt).xyz; }");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vWeather;
uniform sampler2D weatherNoise;
float weatherJoint = 1.0;
float weatherMottle = 0.5;
vec3 weatherBump(vec3 position, vec3 normal, vec2 slope, float facing) {
  vec3 sigmaX = normalize(dFdx(position)), sigmaY = normalize(dFdy(position));
  vec3 r1 = cross(sigmaY, normal), r2 = cross(normal, sigmaX);
  float det = dot(sigmaX, r1) * facing;
  vec3 gradient = sign(det) * (slope.x * r1 + slope.y * r2);
  return normalize(abs(det) * normal - gradient);
}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec2 wp = vec2(vWeather.x + vWeather.z * 0.7, vWeather.y);
  float broad = texture2D(weatherNoise, wp * 0.045).r;
  float mid = texture2D(weatherNoise, wp * 0.19 + 0.37).r;
  float streak = texture2D(weatherNoise, vec2(wp.x * 0.6, wp.y * 0.05) + 0.11).r;
  weatherMottle = mid;
  float fine = texture2D(weatherNoise, wp * 0.71 + 0.53).r;
  float grime = clamp((1.0 - broad) * 0.55 + (1.0 - streak) * 0.3 + smoothstep(${(2.4).toFixed(2)}, 0.0, vWeather.y) * ${ground.toFixed(2)}, 0.0, 1.0);
  vec3 tint = mix(vec3(1.0), vec3(0.9, 0.93, 1.0), smoothstep(0.55, 0.85, mid));
  diffuseColor.rgb *= tint * mix(1.0, 0.6, grime * ${(0.75 * strength).toFixed(3)}) * (0.92 + 0.16 * mid) * (0.84 + 0.32 * fine);
#ifdef USE_AOMAP
  float jointAo = texture2D(aoMap, vAoMapUv).r;
  weatherJoint = jointAo;
  diffuseColor.rgb *= mix(1.0, jointAo * jointAo, ${joints.toFixed(2)});
#endif
}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = clamp(mix(roughnessFactor, 0.85 + 0.15 * (weatherMottle * 2.0 - 1.0), 0.7), 0.55, 1.0);
roughnessFactor = mix(1.0, roughnessFactor, smoothstep(0.35, 0.75, weatherJoint));`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{
  vec2 wq = vec2(vWeather.x + vWeather.z * 0.7, vWeather.y + vWeather.z * 0.3);
  float pits = texture2D(weatherNoise, wq * 1.7 + 0.13).r * 0.55 + texture2D(weatherNoise, wq * 5.3 + 0.61).r * 0.45;
  // A few millimetres of relief, as a slope per metre of the surface under each pixel.
  float depth = pits * ${(0.006 * pitting).toFixed(4)};
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  float near = smoothstep(14.0, 3.0, length(vViewPosition));
  vec2 slope = vec2(dFdx(depth) / max(length(dx), 1e-5), dFdy(depth) / max(length(dy), 1e-5)) * near;
  normal = weatherBump(-vViewPosition, normal, clamp(slope, -0.6, 0.6), faceDirection);
}`);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|weathered-${strength}-${ground}-${joints}-${pitting}`;
  return material;
}
