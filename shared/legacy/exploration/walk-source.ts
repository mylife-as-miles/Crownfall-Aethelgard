/**
 * Walk-mode collision source and area from an environment's authored data: its route network, its own ground
 * sampler and water test, its collider boxes and its settlement bounds. Pure: the platform builds the BVH.
 *
 * The walkable area is the authored village: a corridor along the route network, the ground its walkways enclose
 * (their convex hull), the settlement's own bounds when the environment states trustworthy ones, and always only dry
 * ground the environment can sample. Without a route network or ground there is no source, and walk mode stays
 * unavailable.
 */
import type { Collider } from "../environment/kernel/mesh";
import type { SettlementPlacement } from "../settlement/contract";
import type { AuthoredRouteGraph } from "./contract";
import { combineWalkAreas, convexHullWalkArea, createRouteCorridor, rectangleWalkArea } from "./walk";
import type { WalkArea, WalkSegment } from "./walk";
import { buildWalkGeometry } from "./walk-geometry";
import type { WalkBox, WalkGeometry } from "./walk-geometry";

export interface RouteWalkSourceInput {
  graph: AuthoredRouteGraph;
  groundAt(x: number, z: number): number | null;
  /** False over water or anywhere else the environment does not let a member stand. */
  dryAt?(x: number, z: number): boolean;
  colliders?: readonly Collider[];
  /** Further solid boxes, e.g. buildings the player placed on the estate. */
  boxes?: readonly WalkBox[];
  /** The settlement's own extent, walkable as a whole (still only on dry, sampled ground). */
  bounds?: { minX: number; minZ: number; maxX: number; maxZ: number };
  /** Corridor half-width around every authored walkway, metres. */
  margin?: number;
  /** Whether the ground enclosed by the walkways (their convex hull, widened by 2 m) is walkable too. Default true. */
  enclosed?: boolean;
  cellSize?: number;
}
export interface RouteWalkSource { geometry: WalkGeometry; area: WalkArea; extent: { minX: number; minZ: number; maxX: number; maxZ: number } }

export function routeWalkSource(input: RouteWalkSourceInput): RouteWalkSource | null {
  const margin = input.margin ?? 8, cellSize = input.cellSize ?? 1;
  const points = new Map(input.graph.nodes.map(n => [n.id, n.position]));
  const segments: WalkSegment[] = [];
  for (const e of input.graph.edges) {
    const a = points.get(e.from), b = points.get(e.to);
    if (a && b) segments.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z });
  }
  if (!segments.length) return null;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const s of segments) {
    minX = Math.min(minX, s.ax, s.bx); maxX = Math.max(maxX, s.ax, s.bx);
    minZ = Math.min(minZ, s.az, s.bz); maxZ = Math.max(maxZ, s.az, s.bz);
  }
  minX -= margin; minZ -= margin; maxX += margin; maxZ += margin;
  const b = input.bounds;
  const bounded = b && [b.minX, b.minZ, b.maxX, b.maxZ].every(Number.isFinite) && b.maxX > b.minX && b.maxZ > b.minZ;
  if (bounded) { minX = Math.min(minX, b!.minX); minZ = Math.min(minZ, b!.minZ); maxX = Math.max(maxX, b!.maxX); maxZ = Math.max(maxZ, b!.maxZ); }
  const extent = { minX, minZ, maxX, maxZ };
  const ground = (x: number, z: number) => { const y = input.groundAt(x, z); return typeof y === "number" && Number.isFinite(y) ? y : null; };
  const geometry = buildWalkGeometry({
    heightfield: { ...extent, cellSize, heightAt: ground },
    boxes: [...(input.colliders ?? []), ...(input.boxes ?? [])],
  });
  if (!geometry.indices.length) return null;
  const dry: WalkArea = { contains: (x, z) => ground(x, z) !== null && (!input.dryAt || input.dryAt(x, z) === true) };
  // Half a cell inside the ground grid, so the member never reaches its last row.
  const grid = rectangleWalkArea(minX + cellSize / 2, minZ + cellSize / 2, maxX - cellSize / 2, maxZ - cellSize / 2);
  const include: WalkArea[] = [createRouteCorridor(segments, margin)];
  if (input.enclosed !== false) include.push(convexHullWalkArea(input.graph.nodes.map(n => n.position), 2));
  if (bounded) include.push(rectangleWalkArea(b!.minX, b!.minZ, b!.maxX, b!.maxZ));
  return { geometry, area: combineWalkAreas(include, [grid, dry]), extent };
}

/**
 * Solid volumes of the buildings the player placed on the estate, standing on `groundAt`. The arch is two piers and
 * the pavilion four posts, so both can be walked through as they look. Shared by the desktop and Quest walk worlds.
 */
export function placementWalkBoxes(placements: readonly SettlementPlacement[], groundAt: (x: number, z: number) => number): WalkBox[] {
  const boxes: WalkBox[] = [];
  for (const p of placements) {
    if (![p.x, p.z, p.width, p.depth].every(Number.isFinite)) continue;
    const yaw = p.rotation * Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw), y = groundAt(p.x, p.z);
    const at = (lx: number, lz: number, hx: number, hy: number, hz: number): WalkBox => ({ center: [p.x + lx * c + lz * s, y + hy, p.z - lx * s + lz * c], halfExtents: [hx, hy, hz], yaw });
    if (p.kind === "ruin-arch") for (const side of [-1, 1]) boxes.push(at(side * (p.width / 2 - .8), 0, .8, 2.6, p.depth / 2));
    else if (p.kind === "pavilion") { for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxes.push(at(sx * (p.width / 2 - .25), sz * (p.depth / 2 - .25), .18, 1.4, .18)); }
    else boxes.push(at(0, 0, p.width / 2, 3, p.depth / 2));
  }
  return boxes;
}
