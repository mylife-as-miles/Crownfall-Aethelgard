/** Checks the village life layer's links between separate walking areas against the actual village geometry before any
 * villager walks them (shared/legacy/aethelgard/characters/village-ambient-life.ts).
 *
 * A leg is kept only when, along its whole straight length:
 * - nothing solid stands in the way at knee, waist or head height, along its middle and 0.3 m to either side
 *   (stone walls, gravestones, fences, posts; alpha-cut foliage such as grass and leaves does not count);
 * - the ground stays within 0.45 m of the straight line between its ends (no ditch, step or water between).
 *
 * The straight links are checked at once. The village's yards are walled, so most straight links cross a wall; a
 * background search then looks for a bend through a gap in the wall (two checked legs), a little at a time so the
 * page stays responsive, and hands each link it finds to the life layer.
 */
import { Raycaster, Vector3, type Material, type Mesh, type Object3D } from 'three';
import { proposeVillageAmbientLinks, type VillageAmbientLink } from '../../../../shared/legacy/aethelgard/characters/village-ambient-life';
import type { VillageSiteLayout, VillageSitePoint } from '../../../../shared/legacy/aethelgard/characters/village-site';

const HEIGHTS = [0.35, 1.0, 1.7], SIDES = [-0.3, 0, 0.3], GROUND_TOLERANCE = 0.45;
const foliage = (m: Material | Material[]) => (Array.isArray(m) ? m : [m]).every(x => x.transparent || (x.alphaTest ?? 0) > 0);

export interface VillageAmbientLinkCheck { readonly links: readonly VillageAmbientLink[]; readonly rejected: readonly string[]; readonly rays: number;
  /** What stopped the refused links: a solid mesh by name and height, or the ground. */
  readonly blockers: Readonly<Record<string, number>>; readonly meshes: { readonly solid: number; readonly ground: number } }

function createLegTester(source: Object3D) {
  source.updateWorldMatrix(true, true);
  const solid: Object3D[] = [], ground: Object3D[] = [];
  source.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    if (/landscape|terrain/i.test(`${mesh.name} ${mesh.parent?.name ?? ''}`)) ground.push(mesh);
    else if (!foliage(mesh.material)) solid.push(mesh);
  });
  const ray = new Raycaster(), from = new Vector3(), to = new Vector3(), dir = new Vector3(), scale = new Vector3();
  const down = new Vector3(0, -1, 0).transformDirection(source.matrixWorld);
  const blockers: Record<string, number> = {};
  let rays = 0;
  const blocked = (why: string) => { blockers[why] = (blockers[why] ?? 0) + 1; return false; };
  const world = (p: readonly number[], out: Vector3) => source.localToWorld(out.set(p[0], p[1], p[2]));
  /** Ground height (source frame) under (x, z) near `y`, or null. */
  function groundAt(x: number, z: number, y: number): number | null {
    if (!ground.length) return y;
    world([x, y + 3, z], from); ray.set(from, down); ray.far = 6 * source.getWorldScale(scale).y; rays++;
    const hit = ray.intersectObjects(ground, false)[0];
    return hit ? source.worldToLocal(hit.point.clone()).y : null;
  }
  function clearLeg(a: VillageSitePoint, b: VillageSitePoint): boolean {
    const dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1, rx = dz / n, rz = -dx / n;
    for (const h of HEIGHTS) for (const side of SIDES) {
      world([a[0] + rx * side, a[1] + h, a[2] + rz * side], from);
      world([b[0] + rx * side, b[1] + h, b[2] + rz * side], to);
      dir.subVectors(to, from); const far = dir.length(); ray.set(from, dir.normalize()); ray.far = far; rays++;
      const hit = ray.intersectObjects(solid, false)[0];
      if (hit) return blocked(`${hit.object.name || hit.object.parent?.name || 'unnamed'}@${h}`);
    }
    for (let i = 1; i < 6; i++) {
      const t = i / 6, y = a[1] + (b[1] - a[1]) * t, g = groundAt(a[0] + dx * t, a[2] + dz * t, y);
      if (g === null) return blocked('no-ground');
      if (Math.abs(g - y) > GROUND_TOLERANCE) return blocked('ground-step');
    }
    return true;
  }
  return { clearLeg, groundAt, blockers, get rays() { return rays; }, meshes: { solid: solid.length, ground: ground.length } };
}

/** What the checks found for one village model and site, saved in the browser so later visits skip the rays (tens
 * of seconds against the licensed village, all of it while the village loads). Keyed by the model's checksum and a
 * digest of the site's anchors and routes; a different model or site checks again. */
export interface VillageAmbientLinkCache {
  readonly links: readonly VillageAmbientLink[]; readonly gates: readonly VillageAmbientLink[];
  /** True once the background search has run to its end; until then a later visit searches again. */
  readonly searched: boolean;
}
const CACHE_VERSION = 2;
export function ambientLinkCacheKey(site: VillageSiteLayout, sourceSha256: string): string {
  let hash = 0x811c9dc5;
  const add = (text: string) => { for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193) >>> 0; } };
  for (const anchor of site.anchors) add(`${anchor.id}:${anchor.sourceGroundPoint.map(v => v.toFixed(3)).join(',')};`);
  for (const route of site.routes) add(`${route.from}>${route.to};`);
  return `crownfall.ealdholt.ambient-links.v${CACHE_VERSION}:${sourceSha256}:${hash.toString(16)}`;
}
const validLink = (value: unknown): value is VillageAmbientLink => {
  const link = value as VillageAmbientLink, point = (p: unknown) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  return !!link && typeof link.from === 'string' && typeof link.to === 'string' && point(link.a) && point(link.b) && Number.isFinite(link.gap) && (link.via === undefined || point(link.via));
};
export function readAmbientLinkCache(key: string): VillageAmbientLinkCache | null {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null') as VillageAmbientLinkCache | null;
    return parsed && Array.isArray(parsed.links) && Array.isArray(parsed.gates) && typeof parsed.searched === 'boolean' && parsed.links.every(validLink) && parsed.gates.every(validLink) ? parsed : null;
  } catch { return null; }
}
export function writeAmbientLinkCache(key: string, cache: VillageAmbientLinkCache): void {
  try { globalThis.localStorage?.setItem(key, JSON.stringify(cache)); } catch { /* checked again next visit */ }
}

/** The straight links, checked now. */
export function checkVillageAmbientLinks(site: VillageSiteLayout, source: Object3D): VillageAmbientLinkCheck {
  const tester = createLegTester(source);
  const rejected = new Set<string>();
  let links: readonly VillageAmbientLink[] = [];
  for (let round = 0; round < 60; round++) {
    links = proposeVillageAmbientLinks(site, { rejected });
    let changed = false;
    for (const link of links) if (!tester.clearLeg(link.a, link.b)) { rejected.add(`${link.from}>${link.to}`); changed = true; }
    if (!changed) break;
  }
  return { links: links.filter(link => !rejected.has(`${link.from}>${link.to}`)), rejected: [...rejected], rays: tester.rays, blockers: tester.blockers, meshes: tester.meshes };
}

/** Searches, a few milliseconds at a time, for a bend through a gap in the wall between areas still apart. Each found
 * link is handed to `found` at once. Returns a cancel function and a live report. */
export function searchVillageAmbientGates(site: VillageSiteLayout, source: Object3D, kept: readonly VillageAmbientLink[],
  found: (links: readonly VillageAmbientLink[]) => void, options: { readonly sliceMilliseconds?: number; readonly maxGap?: number; readonly progress?: () => void;
    /** Holds the search until this is true (the village shown), so it does not slow the load. */
    readonly startWhen?: () => boolean } = {}) {
  const tester = createLegTester(source), slice = options.sliceMilliseconds ?? 6, maxGap = options.maxGap ?? 14;
  const points = new Map(site.anchors.map(a => [a.id, a.sourceGroundPoint] as const));
  // Areas from the certified routes plus the links already kept.
  const adjacent = new Map<string, Set<string>>();
  for (const r of [...site.routes, ...kept]) for (const [a, b] of [[r.from, r.to], [r.to, r.from]]) (adjacent.get(a) ?? adjacent.set(a, new Set()).get(a)!).add(b);
  const area = new Map<string, number>(), members: string[][] = [];
  for (const id of [...adjacent.keys()].sort()) {
    if (area.has(id)) continue;
    const list: string[] = [], stack = [id]; area.set(id, members.length);
    while (stack.length) { const at = stack.pop()!; list.push(at); for (const to of adjacent.get(at)!) if (!area.has(to)) { area.set(to, members.length); stack.push(to); } }
    members.push(list);
  }
  const parent = members.map((_, i) => i), find = (i: number): number => parent[i] === i ? i : (parent[i] = find(parent[i]));
  // Work list: for each pair of areas, its eight closest anchor pairs, closest areas first.
  const pairs: { i: number; k: number; from: string; to: string; a: VillageSitePoint; b: VillageSitePoint; gap: number }[] = [];
  for (let i = 0; i < members.length; i++) for (let k = i + 1; k < members.length; k++) {
    const list: typeof pairs = [];
    for (const from of members[i]) for (const to of members[k]) {
      const a = points.get(from)!, b = points.get(to)!, gap = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (gap <= maxGap && Math.abs(b[1] - a[1]) <= 0.4) list.push({ i, k, from, to, a, b, gap });
    }
    pairs.push(...list.sort((x, y) => x.gap - y.gap).slice(0, 8));
  }
  pairs.sort((x, y) => x.gap - y.gap);
  const report = { areas: members.length, joined: 0, tried: 0, links: [] as [string, string, number][], done: false };
  function* search(): Generator<void> {
    for (const pair of pairs) {
      if (find(pair.i) === find(pair.k)) continue;
      const dx = pair.b[0] - pair.a[0], dz = pair.b[2] - pair.a[2], n = Math.hypot(dx, dz) || 1, px = dz / n, pz = -dx / n;
      let hit: VillageAmbientLink | null = null;
      for (const t of [0.5, 0.35, 0.65]) {
        for (const offset of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
          report.tried++;
          const x = pair.a[0] + dx * t + px * offset, z = pair.a[2] + dz * t + pz * offset;
          const g = tester.groundAt(x, z, pair.a[1] + (pair.b[1] - pair.a[1]) * t);
          yield;
          if (g === null) continue;
          const via: VillageSitePoint = [x, g, z];
          if (tester.clearLeg(pair.a, via) && tester.clearLeg(via, pair.b)) {
            hit = { from: pair.from, to: pair.to, a: pair.a, b: pair.b, via, gap: Math.hypot(x - pair.a[0], z - pair.a[2]) + Math.hypot(pair.b[0] - x, pair.b[2] - z) };
            break;
          }
          yield;
        }
        if (hit) break;
      }
      if (hit) { parent[find(pair.i)] = find(pair.k); report.joined++; report.links.push([hit.from, hit.to, +hit.gap.toFixed(2)]); found([hit]); }
    }
    report.done = true;
  }
  const steps = search();
  let timer = 0, cancelled = false;
  const run = () => {
    if (cancelled) return;
    if (options.startWhen && !options.startWhen()) { timer = window.setTimeout(run, 1000); return; }
    const until = performance.now() + slice;
    while (performance.now() < until) if (steps.next().done) { options.progress?.(); return; }
    if (report.tried % 24 === 0) options.progress?.();
    timer = window.setTimeout(run, 16);
  };
  timer = window.setTimeout(run, 500);
  return { cancel(): void { cancelled = true; window.clearTimeout(timer); }, report, get rays() { return tester.rays; }, blockers: tester.blockers };
}
