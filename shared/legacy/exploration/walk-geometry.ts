/**
 * Walk-mode collision geometry from an environment's own data, as a plain triangle soup (world metres, y up).
 * Pure: no three. A platform turns it into a BVH (walk-bvh.ts).
 *
 * Ground is the environment's own height sampler, triangulated on a grid; a cell with any unknown corner is left
 * out, so missing ground is an edge the member stops at, never a plane to wander or fall through. Solid volumes are
 * the environment's oriented collider boxes (shared/legacy/environment/kernel/mesh.ts Collider).
 */
export interface WalkGeometry { positions: Float32Array; indices: Uint32Array }
export interface WalkHeightfield {
  minX: number; minZ: number; maxX: number; maxZ: number;
  cellSize: number;
  /** Ground height, or null/NaN where the environment has none. */
  heightAt(x: number, z: number): number | null;
}
export interface WalkBox {
  center: readonly [number, number, number];
  halfExtents: readonly [number, number, number];
  /** Radians, three.js rotation.y convention. */
  yaw: number;
}
export interface WalkGeometrySource {
  heightfield?: WalkHeightfield;
  boxes?: readonly WalkBox[];
  /** Boxes reach this far below their authored base so sloping ground never opens a gap beneath a wall. */
  boxSkirt?: number;
  extra?: readonly WalkGeometry[];
}
/** Hard cap on heightfield vertices: about 2 km² at one metre. */
const MAX_GRID_VERTICES = 2_100_000;

export function buildWalkGeometry(source: WalkGeometrySource): WalkGeometry {
  const positions: number[] = [], indices: number[] = [];
  const h = source.heightfield;
  if (h && [h.minX, h.minZ, h.maxX, h.maxZ, h.cellSize].every(Number.isFinite) && h.cellSize > 0 && h.maxX > h.minX && h.maxZ > h.minZ) {
    const columns = Math.ceil((h.maxX - h.minX) / h.cellSize) + 1, rows = Math.ceil((h.maxZ - h.minZ) / h.cellSize) + 1;
    if (columns * rows > MAX_GRID_VERTICES) throw new Error("The walk area is too large for a ground grid at this resolution.");
    const heights = new Float64Array(columns * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      let y: number | null = null;
      try { y = h.heightAt(h.minX + c * h.cellSize, h.minZ + r * h.cellSize); } catch { y = null; }
      heights[r * columns + c] = typeof y === "number" && Number.isFinite(y) ? y : NaN;
    }
    const vertex = new Int32Array(columns * rows).fill(-1);
    const use = (r: number, c: number) => {
      const k = r * columns + c;
      if (vertex[k] < 0) { vertex[k] = positions.length / 3; positions.push(h.minX + c * h.cellSize, heights[k], h.minZ + r * h.cellSize); }
      return vertex[k];
    };
    for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < columns; c++) {
      const k = r * columns + c;
      if (![heights[k], heights[k + 1], heights[k + columns], heights[k + columns + 1]].every(Number.isFinite)) continue;
      const a = use(r, c), b = use(r, c + 1), d = use(r + 1, c), e = use(r + 1, c + 1);
      // Counter-clockwise seen from above, so face normals point up.
      indices.push(a, d, b, b, d, e);
    }
  }
  const skirt = Math.max(0, source.boxSkirt ?? 1);
  for (const box of source.boxes ?? []) {
    const [cx, cy, cz] = box.center, [hx, hy, hz] = box.halfExtents;
    if (![cx, cy, cz, hx, hy, hz, box.yaw].every(Number.isFinite) || hx <= 0 || hy <= 0 || hz <= 0) continue;
    const co = Math.cos(box.yaw), si = Math.sin(box.yaw), base = positions.length / 3;
    const bottom = cy - hy - skirt, top = cy + hy;
    for (const y of [bottom, top]) for (const [lx, lz] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]) {
      // rotation.y: x' = x cos + z sin, z' = -x sin + z cos.
      positions.push(cx + lx * co + lz * si, y, cz - lx * si + lz * co);
    }
    // Outward-facing quads (bottom corners 0-3, top 4-7): face normals point out of the box.
    const quads = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    for (const [a, b, c, d] of quads) indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
  }
  for (const part of source.extra ?? []) {
    const base = positions.length / 3;
    for (let i = 0; i < part.positions.length; i++) positions.push(part.positions[i]);
    for (let i = 0; i < part.indices.length; i++) indices.push(base + part.indices[i]);
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}
