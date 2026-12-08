// SPDX-License-Identifier: MIT
// The part collector. Builders add geometry by material key and zone; `assemble` merges everything that
// is not individually named into one mesh per zone and material (few draw calls), tessellates it so the
// per-vertex light bake has somewhere to store light, and welds it. Named parts stay separate objects.

import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { clean, lathe, merge, moved, uvBox } from "./geo";
import type { Geo } from "./geo";

/** Sectors are the spatial groups geometry is merged, culled and lit by. The cathedral zone builds "nave",
 *  "under" and "front" (the west wall with its door leaves and west rose: the one thing both sides look at, so
 *  exterior cameras can draw it without the nave); the graveyard zone builds "yard" and "facade". */
export type Sector = "nave" | "under" | "front" | "facade" | "yard";
export const SECTORS: readonly Sector[] = ["nave", "under", "front", "facade", "yard"];
/** Interior sectors use the nave's captured reflections and exposure; exterior sectors use the sky's. */
export type Family = "interior" | "exterior";
export const familyOf = (sector: Sector): Family => (sector === "nave" || sector === "under" || sector === "front" ? "interior" : "exterior");

/** A material key: one of the shared surfaces (surfaces.ts) or one a zone declares in its own `surfaces`. */
export type MatKey = string;

export interface PartOptions { name?: string; uv?: "box" | "keep"; tess?: number; sector?: Sector; userData?: Record<string, unknown> }
interface Part { geo: Geo; mat: MatKey; sector: Sector; name?: string; tess: number; userData?: Record<string, unknown>; chunk: string }

export interface Candle { x: number; y: number; z: number; sector: Sector; power: number }
/** A window that lets daylight in: used by the bake (emission) and by the light-shaft meshes. */
export interface WindowLight { centre: [number, number, number]; normal: [number, number, number]; width: number; height: number; kind: MatKey; sector: Sector }
/** A baked point or spot light that is not a candle flame (lanterns, a glow in the breach...). Linear RGB radiant intensity. */
export interface BakedLight { position: [number, number, number]; color: [number, number, number]; sector: Sector; radius?: number; direction?: [number, number, number]; cone?: number }
/** A local volume of mist or haze: an ellipsoid of extra fog density, drawn by the render pipeline (up to 8 nearest). */
export interface FogVolume { centre: [number, number, number]; radii: [number, number, number]; density: number; color: [number, number, number]; family: Family }

const DEFAULT_TESS: Record<Sector, number> = { nave: 1.5, under: 2.6, front: 1.8, facade: 4, yard: 4 };

/** Many copies of one geometry drawn as a single InstancedMesh. The bake stores one light value per instance,
 *  sampled at `anchor` (a point in the geometry's own space, default its origin lifted 0.3 m) facing `normal`. */
export interface InstanceOptions { name?: string; sector?: Sector; userData?: Record<string, unknown>; anchor?: [number, number, number]; normal?: [number, number, number]; castShadow?: boolean }
interface InstancePart { geo: Geo; mat: MatKey; sector: Sector; matrices: Float32Array; opts: InstanceOptions }

export class Kit {
  /** The sector new parts go to unless a part says otherwise. Builders set this at their start. */
  sector: Sector = "nave";
  readonly parts: Part[] = [];
  readonly candles: Candle[] = [];
  readonly windows: WindowLight[] = [];
  readonly lights: BakedLight[] = [];
  readonly fog: FogVolume[] = [];
  readonly instanced: InstancePart[] = [];
  /** Optional spatial split of the merged statics: unnamed parts whose box `chunker` labels go to their own mesh per
   *  sector, material and label (named `wyrdmark.static.<sector>.<mat>.<label>`), so they can be culled apart, for
   *  example from the floor mirror. Unset (the default) merges as before. */
  chunker: ((box: THREE.Box3) => string) | null = null;
  /** Model packs (.wygm, made by tools/model_pack.mjs) preloaded by the host for the zones' `models` lists. */
  models: Readonly<Record<string, Geo>> = {};

  /** Geometry of a preloaded model pack (a fresh copy, uv as authored: add it with uv "keep"). The path is the
   *  one listed in the zone's `models`, relative to the asset root. */
  model(path: string): Geo {
    const g = this.models[path];
    if (!g) throw new Error(`wyrdmark: model "${path}" is not loaded: list it in the zone's models`);
    return g.clone();
  }

  /** Add `matrices.length / 16` instances of `geo` (column-major 4x4 each, world space) as one InstancedMesh. */
  instances(mat: MatKey, geo: Geo, matrices: Float32Array, opts: InstanceOptions = {}): void {
    if (matrices.length % 16 !== 0) throw new Error("wyrdmark: instance matrices must be 16 floats each");
    this.instanced.push({ geo: mergeVertices(clean(geo), 1e-4), mat, sector: opts.sector ?? this.sector, matrices, opts });
  }

  add(mat: MatKey, geo: Geo | readonly Geo[], opts: PartOptions = {}): void {
    const list = Array.isArray(geo) ? (geo as readonly Geo[]) : [geo as Geo];
    if (!list.length) return;
    const sector = opts.sector ?? this.sector;
    let g = list.length > 1 ? merge(list.map(clean)) : clean(list[0]);
    if (opts.uv !== "keep") g = uvBox(g);
    let chunk = "";
    if (this.chunker && !opts.name) { g.computeBoundingBox(); chunk = this.chunker(g.boundingBox!); }
    this.parts.push({ geo: g, mat, sector, name: opts.name, tess: opts.tess ?? DEFAULT_TESS[sector], userData: opts.userData, chunk });
  }

  /** A wax candle standing on (x, y, z) with a flame registered at its tip. */
  candle(x: number, y: number, z: number, height = 0.24, radius = 0.024, power = 1): void {
    this.add("wax", moved(lathe([[radius, 0], [radius, height], [radius * 0.5, height + 0.004]], 7), x, y, z), { uv: "keep", tess: 0 });
    this.candles.push({ x, y: y + height + 0.035, z, sector: this.sector, power });
  }
}

export type MaterialFor = (key: MatKey, sector: Sector) => THREE.Material;

function finish(parts: readonly Part[]): Geo {
  const tess = new Map<number, Geo[]>();
  for (const p of parts) { const list = tess.get(p.tess); if (list) list.push(p.geo); else tess.set(p.tess, [p.geo]); }
  const done: Geo[] = [];
  for (const [maxEdge, list] of tess) {
    const g = merge(list);
    done.push(maxEdge > 0 ? clean(new TessellateModifier(maxEdge, 5).modify(g)) : g);
  }
  const out = mergeVertices(merge(done), 1e-4);
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Teardrop used for every candle flame (instanced). */
export function flameGeometry(segments = 7): Geo {
  return lathe([[0.0005, -0.02], [0.011, -0.008], [0.014, 0.008], [0.009, 0.03], [0.0035, 0.052], [0.0005, 0.07]], segments);
}

export interface Assembled { root: THREE.Group; sectors: Record<Sector, THREE.Group>; candles: readonly Candle[]; windows: readonly WindowLight[]; lights: readonly BakedLight[]; fog: readonly FogVolume[] }

export function assemble(kit: Kit, materialFor: MaterialFor): Assembled {
  const root = new THREE.Group();
  root.name = "wyrdmark";
  const zones = {} as Record<Sector, THREE.Group>;
  for (const zone of SECTORS) { const g = new THREE.Group(); g.name = `wyrdmark.sector.${zone}`; zones[zone] = g; root.add(g); }
  const statics = new Map<string, Part[]>(), named = new Map<string, Part[]>();
  for (const p of kit.parts) {
    const map = p.name ? named : statics, key = p.name ? `${p.name}|${p.mat}` : `${p.sector}|${p.mat}${p.chunk ? `|${p.chunk}` : ""}`;
    const list = map.get(key); if (list) list.push(p); else map.set(key, [p]);
  }
  for (const [key, list] of statics) {
    const mesh = new THREE.Mesh(finish(list), materialFor(list[0].mat, list[0].sector));
    mesh.name = `wyrdmark.static.${key.replaceAll("|", ".")}`;
    mesh.userData.matKey = list[0].mat; mesh.userData.sector = list[0].sector;
    zones[list[0].sector].add(mesh);
  }
  const groups = new Map<string, THREE.Object3D>();
  for (const [key, list] of named) {
    const name = list[0].name!, mesh = new THREE.Mesh(finish(list), materialFor(list[0].mat, list[0].sector));
    mesh.userData.matKey = list[0].mat; mesh.userData.sector = list[0].sector;
    for (const p of list) if (p.userData) Object.assign(mesh.userData, p.userData);
    const sameName = [...named.keys()].filter((k) => k.startsWith(`${name}|`)).length;
    if (sameName === 1) { mesh.name = name; zones[list[0].sector].add(mesh); continue; }
    let group = groups.get(name);
    if (!group) { group = new THREE.Group(); group.name = name; groups.set(name, group); zones[list[0].sector].add(group); }
    mesh.name = `${name}:${key.split("|")[1]}`;
    group.add(mesh);
  }
  // Flames: one instanced mesh per zone, so later code can tilt or snuff them by instance.
  for (const zone of SECTORS) {
    const list = kit.candles.filter((c) => c.sector === zone);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(flameGeometry(), materialFor("flame", zone), list.length);
    mesh.name = `wyrdmark.${zone}.flames`;
    mesh.userData.flames = true; mesh.userData.sector = zone; mesh.userData.gi = false;
    const m = new THREE.Matrix4();
    list.forEach((c, i) => { m.makeTranslation(c.x, c.y, c.z); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    zones[zone].add(mesh);
  }
  kit.instanced.forEach((part, index) => {
    const count = part.matrices.length / 16, mesh = new THREE.InstancedMesh(part.geo, materialFor(part.mat, part.sector), count), m = new THREE.Matrix4();
    mesh.name = part.opts.name ?? `wyrdmark.instances.${part.sector}.${index}`;
    for (let i = 0; i < count; i += 1) { m.fromArray(part.matrices, i * 16); mesh.setMatrixAt(i, m); }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    Object.assign(mesh.userData, part.opts.userData, { matKey: part.mat, sector: part.sector, giInstanced: true, giAnchor: part.opts.anchor ?? [0, 0.3, 0], giNormal: part.opts.normal ?? [0, 1, 0], castShadow: part.opts.castShadow !== false });
    zones[part.sector].add(mesh);
  });
  root.userData.candles = kit.candles;
  root.userData.windows = kit.windows;
  return { root, sectors: zones, candles: kit.candles, windows: kit.windows, lights: kit.lights, fog: kit.fog };
}
