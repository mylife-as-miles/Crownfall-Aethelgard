/** Village life layer, shared by Desktop and Native. Presentation only: it changes what the sampled frame shows, never
 * a save, a life fact, a journey or a counter.
 *
 * The strict population keeps a villager out of sight unless their exact destination and the whole route there are
 * source-certified, so most of Ealdholt stood empty. This layer fills the day for the villagers it cannot show:
 *
 * - Errands: from their own measured doorstep a villager walks the village's certified routes to the well, a
 *   neighbour's door or a lane point, pauses there, and walks home. Two pausing side by side face each other and talk.
 * - Work, chosen from the villager's own published work clips: felling or sawing wood beside a real tree and carrying
 *   the bundle home, gathering at the woods' edge with a basket, drawing water at the well and carrying the bucket
 *   home, and children playing in the lanes. A body whose clip is not qualified falls back to a plain walk or stance.
 * - The village's separate walking areas are joined by short links that the adapter checked against the actual
 *   geometry first (proposeVillageAmbientLinks); without them each villager stays in their own area.
 * - Walkers keep to the right of the path (0.2–0.35 m, inside the routes' 0.85 m capsule clearance), so people going
 *   opposite ways pass instead of walking through each other; people stopping to talk stand 0.9 m apart.
 * - Only villagers the population cannot show are taken: anyone visibly working, waiting, patrolling or travelling
 *   keeps their real state. Nobody is taken at night (before 06:30 or after 20:30) or while sheltering.
 * - Each villager's day is a pure function of the world key, their id, the day and the source, so a return visit shows
 *   the same errands at the same hour, and a position can be read at any instant (smooth walking every frame).
 */
import { EALDHOLT_VILLAGE_POPULATION, getPopulationClip } from './village-population';
import type { VillageSiteLayout, VillageSitePoint } from './village-site';
import type { VillagePopulationResidentState, VillagePopulationSample } from './village-population-runtime';
import { resolvePopulationPresentation } from './village-activity-presentation';

export type VillageAmbientPhase = 'walking' | 'pausing' | 'chatting' | 'working';
export type VillageAmbientJob = 'timber' | 'gather' | 'water' | 'play' | 'goods';
/** The presentation-only errand state carried on a sampled resident (VillagePopulationResidentState.ambient). */
export interface VillageAmbientState {
  readonly phase: VillageAmbientPhase;
  readonly job?: VillageAmbientJob;
  /** The looping work or play clip while working. */
  readonly clip?: string;
  /** The carry walk on the way home from work (a bundle, basket or bucket). */
  readonly carry?: string;
}
export interface VillageAmbientPose {
  readonly phase: 'walking' | 'pausing' | 'working';
  readonly position: VillageSitePoint;
  readonly yawRadians: number;
}
interface WalkSegment { readonly kind: 'walk'; readonly start: number; readonly end: number; readonly path: Path; readonly carry?: string; readonly job?: VillageAmbientJob }
interface PauseSegment { readonly kind: 'pause'; readonly start: number; readonly end: number; readonly position: VillageSitePoint; readonly yawRadians: number }
interface WorkSegment { readonly kind: 'work'; readonly start: number; readonly end: number; readonly position: VillageSitePoint; readonly yawRadians: number; readonly clip: string; readonly job: VillageAmbientJob }
type Segment = WalkSegment | PauseSegment | WorkSegment;
interface Outing { readonly start: number; readonly end: number; readonly segments: readonly Segment[] }
interface Path { readonly points: readonly VillageSitePoint[]; readonly along: readonly number[]; readonly length: number }
interface Spot { readonly anchor: string; readonly position: VillageSitePoint; readonly yawRadians: number }

/** Day window for errands, in world minutes of the day. */
export const VILLAGE_AMBIENT_DAY = Object.freeze({ firstMinute: 390, lastMinute: 1230 });
/** Walkers keep this far to the right of the path's line. */
const KEEP_RIGHT = [0.2, 0.28, 0.35] as const;
const PAUSE_RADIUS = 0.45;
const CHAT_DISTANCE = 2.2, CHAT_SPACING = 0.9;
const WEIGHT: Readonly<Record<string, number>> = { well: 5, door: 2, grid: 1 };
/** Life intents that mean the villager is under cover for a reason; the layer never draws them outside. */
const SHELTERING = new Set(['shelter', 'protect']);
/** Work clips by job, best first; the carry walk home for each. */
const JOB_CLIPS: Readonly<Record<VillageAmbientJob, readonly string[]>> = {
  timber: ['work_chop_wood', 'work_saw', 'work_chop_block'],
  gather: ['work_gather_herbs', 'crouch_gather', 'work_prune', 'work_dig'],
  water: [],
  play: ['play_chase', 'play_tag', 'play_hop', 'play_skip', 'play_toss', 'play_chase_b'],
  goods: [],
};
const JOB_CARRY: Readonly<Record<VillageAmbientJob, readonly string[]>> = {
  timber: ['carry_bundle_walk', 'carry_sack_walk'], gather: ['carry_basket_walk', 'carry_sack_walk'], water: ['carry_bucket_walk', 'carry_yoke_walk'], play: [],
  goods: ['carry_basket_walk', 'carry_sack_walk', 'carry_bundle_walk'],
};
export { VILLAGE_AMBIENT_JOB_WORDS } from './village-ambient-words';

const residents = new Map(EALDHOLT_VILLAGE_POPULATION.residents.map(r => [r.id, r] as const));
const libraries = new Map(EALDHOLT_VILLAGE_POPULATION.clipLibraries.map(l => [l.archetype, new Set(l.clips)] as const));
/** A crowd villager's own published clips (household figures keep their own presenters and are not given work here). */
function ownClips(residentId: string): ReadonlySet<string> {
  const r = residents.get(residentId);
  if (!r || r.appearance.kind !== 'crowd') return new Set();
  const library = libraries.get(r.appearance.archetype);
  return new Set(r.appearance.motion.roleClips.filter(c => library?.has(c)));
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function random(seed: number): () => number {
  let a = seed || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const kindOf = (anchorId: string) => /-(well|door|grid)-/.exec(anchorId)?.[1] ?? 'grid';
const distance = (a: VillageSitePoint, b: VillageSitePoint) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const flat = (a: VillageSitePoint, b: VillageSitePoint) => Math.hypot(b[0] - a[0], b[2] - a[2]);

function makePath(points: readonly VillageSitePoint[]): Path {
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + distance(points[i - 1], points[i]));
  return { points, along, length: along[along.length - 1] };
}
function sample(path: Path, at: number): VillageSitePoint {
  const { points, along } = path;
  let i = 1;
  while (i < points.length - 1 && along[i] < at) i++;
  const a = points[i - 1], b = points[i], span = along[i] - along[i - 1];
  const t = span > 1e-6 ? Math.max(0, Math.min(1, (at - along[i - 1]) / span)) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** Point and heading at `at` metres along the path, moved `right` metres to the walker's right. */
function pointOnPath(path: Path, at: number, right: number): { position: VillageSitePoint; yawRadians: number } {
  if (path.points.length === 1) return { position: path.points[0], yawRadians: 0 };
  const here = sample(path, at);
  // Heading over about a metre either side, so short grid steps do not make the body twitch.
  const back = sample(path, Math.max(0, at - 0.8)), ahead = sample(path, Math.min(path.length, at + 0.8));
  let dx = ahead[0] - back[0], dz = ahead[2] - back[2];
  if (Math.hypot(dx, dz) < 1e-6) { const last = path.points[path.points.length - 1], first = path.points[0]; dx = last[0] - first[0]; dz = last[2] - first[2]; }
  const m = Math.hypot(dx, dz) || 1, rx = -dz / m, rz = dx / m; // facing +z, the right hand is -x
  return { position: [here[0] + rx * right, here[1], here[2] + rz * right], yawRadians: Math.atan2(dx, dz) };
}

interface Graph {
  readonly points: ReadonlyMap<string, VillageSitePoint>;
  readonly edges: ReadonlyMap<string, readonly { readonly to: string; readonly length: number; readonly line: readonly VillageSitePoint[] }[]>;
  readonly component: ReadonlyMap<string, number>;
  readonly members: ReadonlyMap<number, readonly string[]>;
}

/** A short straight walk between two separate walking areas, proposed here and kept only once the adapter has checked
 * it against the actual village geometry (fences, walls, posts). Never a certified route or a saved journey. */
export interface VillageAmbientLink {
  readonly from: string; readonly to: string; readonly a: VillageSitePoint; readonly b: VillageSitePoint;
  /** A bend between the ends (through a gate in a wall); the link is then two straight legs. */
  readonly via?: VillageSitePoint;
  /** Walking length in metres (both legs when there is a bend). */
  readonly gap: number;
}

function routeComponents(site: VillageSiteLayout): readonly string[][] {
  const adjacent = new Map<string, Set<string>>();
  for (const r of site.routes) for (const [a, b] of [[r.from, r.to], [r.to, r.from]]) (adjacent.get(a) ?? adjacent.set(a, new Set()).get(a)!).add(b);
  const component = new Map<string, number>(), members: string[][] = [];
  for (const id of [...adjacent.keys()].sort()) {
    if (component.has(id)) continue;
    const list: string[] = [], stack = [id]; component.set(id, members.length);
    while (stack.length) { const at = stack.pop()!; list.push(at); for (const to of adjacent.get(at)!) if (!component.has(to)) { component.set(to, members.length); stack.push(to); } }
    members.push(list.sort());
  }
  return members;
}

/** The fewest short, level links that join the site's separate walking areas: for every pair of areas its closest
 * anchor pairs, then the shortest links that join new areas (a spanning tree), each at most `maxGap` metres and
 * `maxRise` high. `rejected` lists pairs the adapter's geometry check refused, so the next-best link is tried instead. */
export function proposeVillageAmbientLinks(site: VillageSiteLayout, options: { readonly maxGap?: number; readonly maxRise?: number; readonly rejected?: ReadonlySet<string> } = {}): readonly VillageAmbientLink[] {
  const maxGap = options.maxGap ?? 14, maxRise = options.maxRise ?? 0.4, rejected = options.rejected ?? new Set<string>();
  const points = new Map(site.anchors.map(a => [a.id, a.sourceGroundPoint] as const));
  const members = routeComponents(site);
  const candidates: VillageAmbientLink[] = [];
  for (let i = 0; i < members.length; i++) for (let k = i + 1; k < members.length; k++) {
    const pairs: VillageAmbientLink[] = [];
    for (const from of members[i]) for (const to of members[k]) {
      const a = points.get(from), b = points.get(to); if (!a || !b) continue;
      const gap = flat(a, b);
      if (gap <= maxGap && Math.abs(b[1] - a[1]) <= maxRise && !rejected.has(from + '>' + to) && !rejected.has(to + '>' + from)) pairs.push({ from, to, a, b, gap });
    }
    // Many alternatives per pair of areas: a wall between the closest anchors leaves a gate further along.
    candidates.push(...pairs.sort((x, y) => x.gap - y.gap).slice(0, 40));
  }
  candidates.sort((x, y) => x.gap - y.gap || (x.from + x.to < y.from + y.to ? -1 : 1));
  const parent = members.map((_, i) => i), find = (i: number): number => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const area = new Map<string, number>(); members.forEach((list, i) => list.forEach(id => area.set(id, i)));
  const links: VillageAmbientLink[] = [];
  for (const link of candidates) {
    const x = find(area.get(link.from)!), y = find(area.get(link.to)!);
    if (x === y) continue;
    parent[x] = y; links.push(link);
  }
  return links;
}

function buildGraph(site: VillageSiteLayout, links: readonly VillageAmbientLink[]): Graph {
  const points = new Map(site.anchors.map(a => [a.id, a.sourceGroundPoint] as const));
  const edges = new Map<string, { to: string; length: number; line: readonly VillageSitePoint[] }[]>();
  const linkRoutes = links.map(l => ({ from: l.from, to: l.to, lengthMetres: l.gap, sourceGroundPolyline: (l.via ? [l.a, l.via, l.b] : [l.a, l.b]) as readonly VillageSitePoint[] }));
  for (const route of [...site.routes, ...linkRoutes]) {
    if (!points.has(route.from) || !points.has(route.to) || route.sourceGroundPolyline.length < 2 || !(route.lengthMetres >= 0)) continue;
    const forward = route.sourceGroundPolyline, reverse = [...forward].reverse();
    (edges.get(route.from) ?? edges.set(route.from, []).get(route.from)!).push({ to: route.to, length: route.lengthMetres, line: forward });
    (edges.get(route.to) ?? edges.set(route.to, []).get(route.to)!).push({ to: route.from, length: route.lengthMetres, line: reverse });
  }
  const component = new Map<string, number>(), members = new Map<number, string[]>();
  let next = 0;
  for (const id of [...edges.keys()].sort()) {
    if (component.has(id)) continue;
    const list: string[] = [], stack = [id]; component.set(id, next);
    while (stack.length) {
      const at = stack.pop()!; list.push(at);
      for (const edge of edges.get(at) ?? []) if (!component.has(edge.to)) { component.set(edge.to, next); stack.push(edge.to); }
    }
    members.set(next++, list.sort());
  }
  return { points, edges, component, members };
}

/** Shortest path between two anchors of one area (certified routes plus checked links), as one polyline. */
function shortestPath(graph: Graph, from: string, to: string): Path | null {
  if (from === to) return makePath([graph.points.get(from)!]);
  const best = new Map<string, number>([[from, 0]]), previous = new Map<string, { from: string; line: readonly VillageSitePoint[] }>();
  const open = new Set([from]);
  while (open.size) {
    let at = '', least = Infinity;
    for (const id of open) { const d = best.get(id)!; if (d < least) { least = d; at = id; } }
    open.delete(at);
    if (at === to) break;
    for (const edge of graph.edges.get(at) ?? []) {
      const d = least + edge.length;
      if (d < (best.get(edge.to) ?? Infinity)) { best.set(edge.to, d); previous.set(edge.to, { from: at, line: edge.line }); open.add(edge.to); }
    }
  }
  if (!previous.has(to)) return null;
  const lines: (readonly VillageSitePoint[])[] = [];
  for (let at = to; at !== from;) { const step = previous.get(at)!; lines.push(step.line); at = step.from; }
  const points: VillageSitePoint[] = [];
  for (const line of lines.reverse()) points.push(...(points.length ? line.slice(1) : line));
  return makePath(points);
}

export interface VillageAmbientOptions {
  /** Links between walking areas that the adapter checked against the actual geometry. */
  readonly links?: readonly VillageAmbientLink[];
  /** Tree trunks in the source frame, for woodcutting and gathering beside real trees. */
  readonly trees?: readonly VillageSitePoint[];
}
export interface VillageAmbientLife {
  /** Replaces the villagers the population cannot show with their errand at the sample's instant. */
  apply(sample: VillagePopulationSample, clock: { readonly simulatedElapsedMilliseconds: number; readonly millisecondsPerWorldMinute: number },
    walkingSpeedMetresPerSecond: number): VillagePopulationSample;
  /** Whether the last applied frame drew this villager on an errand. */
  isAmbient(residentId: string): boolean;
  /** The errand pose at an animation-clock instant between samples (seconds of simulated time), for smooth walking. */
  poseAt(residentId: string, clockSeconds: number): VillageAmbientPose | null;
  /** The same villager without talk, work or a carry (a plain stance or walk), for a body whose clip is not qualified. */
  plain(state: VillagePopulationResidentState): VillagePopulationResidentState;
  /** More checked links found later (the adapter searches gates in the background); errands re-plan with them. */
  addLinks(more: readonly VillageAmbientLink[]): void;
  /** Who demography keeps out of sight (the dead, infants) and at home (mourners); null for none. */
  setDemography(status: { readonly hidden: ReadonlySet<string>; readonly homebound: ReadonlySet<string> } | null): void;
  /** Older name of `plain`. */
  withoutChat(state: VillagePopulationResidentState): VillagePopulationResidentState;
  readonly stats: { readonly ambient: number; readonly walking: number; readonly chatting: number; readonly working: number; readonly planned: number;
    readonly areas: number; readonly links: number; readonly spots: Readonly<Record<VillageAmbientJob, number>>; readonly jobs: Readonly<Record<string, number>> };
}

export function createVillageAmbientLife(site: VillageSiteLayout, worldKey = 'ealdholt', options: VillageAmbientOptions = {}): VillageAmbientLife {
  const links: VillageAmbientLink[] = [...(options.links ?? [])];
  let graph = buildGraph(site, links);
  const homeAnchor = new Map<string, string>();
  for (const row of site.residentPlaceBindings) {
    const home = residents.get(row.residentId)?.homePlaceId;
    if (row.status === 'mapped-exterior' && row.anchorId && home === row.placeId && graph.edges.has(row.anchorId)) homeAnchor.set(row.residentId, row.anchorId);
  }
  // Work places: beside a real trunk for wood and gathering, the well's own anchors for water, open lanes for play.
  const spots: Record<VillageAmbientJob, Spot[]> = { timber: [], gather: [], water: [], play: [], goods: [] };
  const wells = [...graph.edges.keys()].filter(id => kindOf(id) === 'well');
  const wellCentre = wells.length ? wells.map(id => graph.points.get(id)!).reduce((s, p) => [s[0] + p[0] / wells.length, s[1], s[2] + p[2] / wells.length] as VillageSitePoint, [0, 0, 0] as VillageSitePoint) : null;
  for (const id of graph.edges.keys()) {
    const p = graph.points.get(id)!;
    let tree: VillageSitePoint | null = null, near = Infinity;
    for (const t of options.trees ?? []) { const d = flat(p, t); if (d < near) { near = d; tree = t; } }
    if (tree && near >= 0.9 && near <= 3.5) {
      const yaw = Math.atan2(tree[0] - p[0], tree[2] - p[2]), step = Math.min(0.3, near - 0.9);
      const spot = { anchor: id, position: [p[0] + Math.sin(yaw) * step, p[1], p[2] + Math.cos(yaw) * step] as VillageSitePoint, yawRadians: yaw };
      spots.timber.push(spot); spots.gather.push(spot);
    }
    if (kindOf(id) === 'well' && wellCentre) spots.water.push({ anchor: id, position: p, yawRadians: Math.atan2(wellCentre[0] - p[0], wellCentre[2] - p[2]) });
    if (kindOf(id) === 'grid') spots.play.push({ anchor: id, position: p, yawRadians: 0 });
  }
  const plans = new Map<string, readonly Outing[]>(), sides = new Map<string, number>();
  let demography: { readonly hidden: ReadonlySet<string>; readonly homebound: ReadonlySet<string> } | null = null;
  let ambient = new Set<string>(), tickMinute = 0, tickClock = 0, perMinute = 4000, speedKey = 0;
  const stats = { ambient: 0, walking: 0, chatting: 0, working: 0, planned: 0, areas: graph.members.size, links: options.links?.length ?? 0,
    spots: { timber: spots.timber.length, gather: spots.gather.length, water: spots.water.length, play: spots.play.length, goods: 0 }, jobs: {} as Record<string, number> };

  /** The jobs this villager can be shown doing, from their own clips. */
  function jobsFor(residentId: string): { job: VillageAmbientJob; clip: string | null; carry: string | null }[] {
    const own = ownClips(residentId), r = residents.get(residentId);
    const first = (list: readonly string[], loop: boolean) => list.find(c => own.has(c) && (!loop || getPopulationClip(c)?.loop === true)) ?? null;
    const out: { job: VillageAmbientJob; clip: string | null; carry: string | null }[] = [];
    const child = r?.ageBand === 'child' || (r?.ageYears ?? 99) < 13;
    if (child) { const play = first(JOB_CLIPS.play, true); if (play) out.push({ job: 'play', clip: play, carry: null }); return out; }
    for (const job of ['timber', 'gather'] as const) { const clip = first(JOB_CLIPS[job], true); if (clip) out.push({ job, clip, carry: first(JOB_CARRY[job], false) }); }
    const bucket = first(JOB_CARRY.water, false); if (bucket) out.push({ job: 'water', clip: null, carry: bucket });
    const goods = first(JOB_CARRY.goods, true); if (goods) out.push({ job: 'goods', clip: null, carry: goods });
    return out;
  }

  function planDay(residentId: string, day: number, metresPerMinute: number): readonly Outing[] {
    const key = `${residentId}:${day}`;
    const cached = plans.get(key);
    if (cached) return cached;
    const home = homeAnchor.get(residentId), outings: Outing[] = [];
    const area = home === undefined ? undefined : graph.component.get(home);
    const group = area === undefined ? undefined : graph.members.get(area);
    if (home !== undefined && group && group.length >= 3) {
      const rng = random(hash(`${worldKey}|${site.sourceSha256.slice(0, 16)}|${residentId}|${day}`));
      const stops = group.filter(id => id !== home), kinds = stops.map(id => WEIGHT[kindOf(id)] ?? 1);
      // Somewhere worth the walk: a stop is likelier the farther it is (up to 12 m).
      const pick = (from: string) => {
        const p = graph.points.get(from)!;
        const weights = stops.map((id, i) => id === from ? 0 : kinds[i] * Math.min(1, Math.max(.08, flat(p, graph.points.get(id)!) / 12)));
        const total = weights.reduce((sum, w) => sum + w, 0);
        let r = rng() * total, i = 0;
        while (i < stops.length - 1 && r >= weights[i]) { r -= weights[i]; i++; }
        return stops[i];
      };
      const right = KEEP_RIGHT[hash(residentId) % KEEP_RIGHT.length];
      const jobs = jobsFor(residentId).filter(j => j.job !== 'goods' && spots[j.job].some(s => graph.component.get(s.anchor) === area));
      const goodsCarry = jobsFor(residentId).find(j => j.job === 'goods')?.carry ?? null;
      const first = day * 1440 + VILLAGE_AMBIENT_DAY.firstMinute, last = day * 1440 + VILLAGE_AMBIENT_DAY.lastMinute;
      for (let cursor = first - rng() * 60; ;) {
        const start = cursor + 20 + rng() * 90, length = 30 + rng() * 60;
        if (start > last - 20) break;
        const segments: Segment[] = [];
        let at: string = home, t = start, heading = 0;
        const walk = (to: string, carry?: string, job?: VillageAmbientJob): boolean => {
          const path = shortestPath(graph, at, to);
          if (!path || path.length < 0.5) return false;
          const minutes = path.length / metresPerMinute;
          segments.push({ kind: 'walk', start: t, end: t + minutes, path, ...(carry ? { carry, job } : {}) });
          heading = pointOnPath(path, path.length, 0).yawRadians;
          t += minutes; at = to; return true;
        };
        // Most outings of a villager with work are that work; the rest are errands, some carrying goods.
        const work = jobs.length && rng() < 0.7 ? jobs[Math.floor(rng() * jobs.length)] : null;
        const goods = !work && rng() < 0.45 ? goodsCarry : null;
        if (work) {
          const candidates = spots[work.job].filter(s => graph.component.get(s.anchor) === area && s.anchor !== home);
          const spot = candidates[Math.floor(rng() * candidates.length)];
          if (spot && walk(spot.anchor)) {
            const minutes = work.job === 'water' ? 2 + rng() * 2 : work.job === 'play' ? 15 + rng() * 20 : 18 + rng() * 22;
            segments.push(work.clip ? { kind: 'work', start: t, end: t + minutes, position: spot.position, yawRadians: spot.yawRadians, clip: work.clip, job: work.job }
              : { kind: 'pause', start: t, end: t + minutes, position: spot.position, yawRadians: spot.yawRadians });
            t += minutes;
            walk(home, work.carry ?? undefined, work.job);
          }
        } else {
          while (t - start < length) {
            if (!walk(pick(at), goods ?? undefined, goods ? 'goods' : undefined)) break;
            const a = rng() * Math.PI * 2, r = 0.15 + rng() * (PAUSE_RADIUS - 0.15), p = graph.points.get(at)!;
            const pause = 0.6 + rng() * 3.4;
            segments.push({ kind: 'pause', start: t, end: t + pause, position: [p[0] + Math.sin(a) * r, p[1], p[2] + Math.cos(a) * r], yawRadians: heading });
            t += pause;
          }
          if (at !== home) walk(home, goods ?? undefined, goods ? 'goods' : undefined);
        }
        if (segments.length && t <= last + 60) outings.push({ start, end: t, segments });
        cursor = Math.max(t, start + 1);
      }
      sides.set(residentId, right);
    }
    if (plans.size > 400) plans.clear();
    plans.set(key, outings);
    return outings;
  }

  function segmentAt(residentId: string, minute: number, metresPerMinute: number): Segment | null {
    const day = Math.floor(minute / 1440), dayMinute = minute - day * 1440;
    if (dayMinute < VILLAGE_AMBIENT_DAY.firstMinute || dayMinute > VILLAGE_AMBIENT_DAY.lastMinute + 60) return null;
    const outing = planDay(residentId, day, metresPerMinute).find(o => minute >= o.start && minute < o.end);
    return outing?.segments.find(s => minute >= s.start && minute < s.end) ?? null;
  }
  function poseOf(residentId: string, segment: Segment, minute: number, metresPerMinute: number): VillageAmbientPose {
    if (segment.kind !== 'walk') return { phase: segment.kind === 'work' ? 'working' : 'pausing', position: segment.position, yawRadians: segment.yawRadians };
    const at = Math.min(segment.path.length, (minute - segment.start) * metresPerMinute);
    // Ease onto the right-hand side over the first and last metre, so a walk starts and ends on the anchor itself.
    const ease = Math.max(0, Math.min(1, at, segment.path.length - at));
    const pose = pointOnPath(segment.path, at, (sides.get(residentId) ?? 0.25) * ease);
    return { phase: 'walking', position: pose.position, yawRadians: pose.yawRadians };
  }

  /** True when the population itself already shows (or deliberately shelters) this villager. */
  function shows(state: VillagePopulationResidentState): boolean {
    if (state.moving || state.patrol || state.waitingForResource || state.waitingForRoute) return true;
    if (state.lifeIntent && SHELTERING.has(state.lifeIntent.activityKey)) return true;
    return state.presentable && !!state.position && resolvePopulationPresentation(state).presentable;
  }

  function ambientState(state: VillagePopulationResidentState, pose: VillageAmbientPose, value: VillageAmbientState): VillagePopulationResidentState {
    const next: Record<string, unknown> = { ...state, presentable: true, status: pose.phase === 'walking' ? 'travelling' : 'at-place', reason: null,
      position: pose.position, yawRadians: pose.yawRadians, moving: pose.phase === 'walking', navigationReason: null,
      navigationStatus: pose.phase === 'walking' ? 'travelling' : 'at-threshold', ambient: Object.freeze({ ...value }) };
    for (const key of ['waitingForResource', 'waitingForRoute', 'patrol', 'patrolDwell', 'workPoseQualified'] as const) delete next[key];
    return Object.freeze(next) as unknown as VillagePopulationResidentState;
  }
  /** A villager demography keeps out of sight: not presentable anywhere this frame. */
  function unseen(state: VillagePopulationResidentState): VillagePopulationResidentState {
    const next: Record<string, unknown> = { ...state, presentable: false, position: null, moving: false, status: 'unmapped', reason: 'activity-indoors' };
    delete next.ambient;
    return Object.freeze(next) as unknown as VillagePopulationResidentState;
  }
  function plain(state: VillagePopulationResidentState): VillagePopulationResidentState {
    const current = state.ambient;
    if (!current || !state.position || current.phase === 'pausing' && !current.job || current.phase === 'walking' && !current.carry) return state;
    const pose: VillageAmbientPose = { phase: current.phase === 'walking' ? 'walking' : 'pausing', position: state.position, yawRadians: state.yawRadians };
    return ambientState(state, pose, { phase: pose.phase === 'walking' ? 'walking' : 'pausing' });
  }

  return {
    apply(sample, clock, walkingSpeed) {
      perMinute = clock.millisecondsPerWorldMinute > 0 ? clock.millisecondsPerWorldMinute : 4000;
      const metresPerMinute = Math.max(0.1, walkingSpeed) * perMinute / 1000;
      if (metresPerMinute !== speedKey) { plans.clear(); speedKey = metresPerMinute; }
      tickMinute = sample.time.absoluteWorldMinute + sample.time.fractionalMinute;
      tickClock = clock.simulatedElapsedMilliseconds / 1000;
      const nextAmbient = new Set<string>(), jobs: Record<string, number> = {};
      const residentsNow = sample.residents.map(state => {
        if (demography?.hidden.has(state.residentId)) return unseen(state);
        if (shows(state) || demography?.homebound.has(state.residentId)) return state;
        const segment = segmentAt(state.residentId, tickMinute, metresPerMinute);
        if (!segment) return state;
        nextAmbient.add(state.residentId);
        const pose = poseOf(state.residentId, segment, tickMinute, metresPerMinute);
        const value: VillageAmbientState = segment.kind === 'work' ? { phase: 'working', job: segment.job, clip: segment.clip }
          : segment.kind === 'walk' && segment.carry ? { phase: 'walking', job: segment.job, carry: segment.carry }
          : { phase: pose.phase === 'walking' ? 'walking' : 'pausing' };
        if (value.job) jobs[value.job] = (jobs[value.job] ?? 0) + 1;
        return ambientState(state, pose, value);
      });
      // Two villagers pausing within a couple of metres turn to each other and talk, a body-width apart.
      const pausing = residentsNow.filter(r => nextAmbient.has(r.residentId) && r.ambient?.phase === 'pausing' && !r.ambient.job);
      const paired = new Set<string>();
      for (let i = 0; i < pausing.length; i++) {
        const a = pausing[i]; if (paired.has(a.residentId)) continue;
        for (let j = i + 1; j < pausing.length; j++) {
          const b = pausing[j]; if (paired.has(b.residentId)) continue;
          const pa = a.position!, pb = b.position!, d = flat(pa, pb);
          if (d > CHAT_DISTANCE) continue;
          paired.add(a.residentId); paired.add(b.residentId);
          const yaw = d > 1e-6 ? Math.atan2(pb[0] - pa[0], pb[2] - pa[2]) : hash(a.residentId + b.residentId) / 4294967296 * Math.PI * 2;
          const mid: VillageSitePoint = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2], h = CHAT_SPACING / 2;
          const posA: VillageSitePoint = [mid[0] - Math.sin(yaw) * h, mid[1], mid[2] - Math.cos(yaw) * h], posB: VillageSitePoint = [mid[0] + Math.sin(yaw) * h, mid[1], mid[2] + Math.cos(yaw) * h];
          residentsNow[residentsNow.indexOf(a)] = ambientState(a, { phase: 'pausing', position: posA, yawRadians: yaw }, { phase: 'chatting' });
          residentsNow[residentsNow.indexOf(b)] = ambientState(b, { phase: 'pausing', position: posB, yawRadians: yaw + Math.PI }, { phase: 'chatting' });
          break;
        }
      }
      ambient = nextAmbient;
      stats.ambient = nextAmbient.size; stats.chatting = paired.size; stats.planned = homeAnchor.size; stats.jobs = jobs;
      stats.walking = residentsNow.filter(r => nextAmbient.has(r.residentId) && r.moving).length;
      stats.working = residentsNow.filter(r => nextAmbient.has(r.residentId) && r.ambient?.phase === 'working').length;
      if (!nextAmbient.size && !demography?.hidden.size) return sample;
      const moving = residentsNow.filter(r => r.moving).length;
      return Object.freeze({ ...sample, residents: Object.freeze(residentsNow), counts: Object.freeze({ ...sample.counts, moving }) });
    },
    isAmbient: id => ambient.has(id),
    poseAt(residentId, clockSeconds) {
      if (!ambient.has(residentId)) return null;
      const minute = tickMinute + (clockSeconds - tickClock) * 1000 / perMinute;
      const segment = segmentAt(residentId, minute, speedKey || 5);
      return segment ? poseOf(residentId, segment, minute, speedKey || 5) : null;
    },
    plain,
    setDemography(status) { demography = status; },
    addLinks(more) {
      if (!more.length) return;
      links.push(...more); graph = buildGraph(site, links); plans.clear();
      stats.areas = graph.members.size; stats.links = links.length;
    },
    withoutChat: plain,
    get stats() { return { ...stats, spots: { ...stats.spots }, jobs: { ...stats.jobs } }; },
  };
}
