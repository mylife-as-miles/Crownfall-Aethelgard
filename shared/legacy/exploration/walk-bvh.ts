/**
 * Walk-mode collision world on three-mesh-bvh.
 *
 * The capsule push-out in pushCapsule is adapted from three-mesh-bvh's "characterMovement" example
 * (https://github.com/gkjohnson/three-mesh-bvh/blob/master/example/characterMovement.js),
 * Copyright (c) 2018 Garrett Johnson, MIT License: shapecast the capsule's bounds, and for every triangle closer
 * to the capsule axis than its radius, move the capsule out along the closest-point direction. Crownfall's version
 * returns only the horizontal correction and handles an axis that already crosses a triangle.
 *
 * The platform passes its own three namespace and MeshBVH class (desktop three or Quest's IWSDK super-three), so the
 * two runtimes are never mixed and this shared module imports neither.
 */
import type { WalkGeometry } from "./walk-geometry";
import type { WalkGroundHit, WalkVec3, WalkWorld } from "./walk";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Three = any;
type MeshBVHClass = new (geometry: any, options?: any) => any;

export interface BvhWalkWorld extends WalkWorld {
  readonly triangles: number;
  /** The collision geometry, for debugging views. Owned by the world. */
  readonly geometry: any;
  dispose(): void;
}

/** A world from a plain triangle soup (walk-geometry.ts). Null when there is nothing to stand on. */
export function createBvhWalkWorld(T: Three, MeshBVH: MeshBVHClass, soup: WalkGeometry): BvhWalkWorld | null {
  if (!soup.indices.length) return null;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(soup.positions, 3));
  geometry.setIndex(new T.BufferAttribute(soup.indices, 1));
  return worldFromGeometry(T, MeshBVH, geometry);
}

export interface WalkMeshFilter {
  /** Whether a mesh is solid for walking (ground, walls, floors, steps). Called with each visible mesh. */
  include(mesh: any, path: string): boolean;
  /** World-space box that bounds the walk area; triangles wholly outside it are dropped. */
  region?: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number };
  /** Most instances expanded per instanced mesh (vegetation sets can hold thousands). */
  maxInstances?: number;
  /** Build in this object's local frame instead of world space (the region is then in that frame too). */
  relativeTo?: any;
  /** Also take meshes hidden by a renderer optimisation (a source the scene keeps but does not draw). */
  includeHidden?: boolean;
  /** Most triangles taken; past it the build gives up (null) rather than return a world with holes. */
  maxTriangles?: number;
}
/**
 * A world from rendered meshes (for example a village GLB): every included mesh is baked to world space into one
 * geometry. Skinned meshes (characters) never collide. Null when no triangle qualifies.
 */
export function createBvhWalkWorldFromObjects(T: Three, MeshBVH: MeshBVHClass, roots: readonly any[], filter: WalkMeshFilter): BvhWalkWorld | null {
  const positions: number[] = [];
  const r = filter.region, v = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const matrix = new T.Matrix4(), instance = new T.Matrix4(), frame = new T.Matrix4(), placed = new T.Matrix4();
  const limit = (filter.maxTriangles ?? Infinity) * 9;
  let over = false;
  const addMesh = (mesh: any, world: any) => {
    const position = mesh.geometry?.getAttribute?.("position"), index = mesh.geometry?.index;
    if (!position || over) return;
    if (filter.relativeTo) world = placed.multiplyMatrices(frame, world);
    const count = index ? index.count : position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      if (positions.length >= limit) { over = true; return; }
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(world);
      if (r && (Math.max(v[0].x, v[1].x, v[2].x) < r.minX || Math.min(v[0].x, v[1].x, v[2].x) > r.maxX
        || Math.max(v[0].y, v[1].y, v[2].y) < r.minY || Math.min(v[0].y, v[1].y, v[2].y) > r.maxY
        || Math.max(v[0].z, v[1].z, v[2].z) < r.minZ || Math.min(v[0].z, v[1].z, v[2].z) > r.maxZ)) continue;
      positions.push(v[0].x, v[0].y, v[0].z, v[1].x, v[1].y, v[1].z, v[2].x, v[2].y, v[2].z);
    }
  };
  if (filter.relativeTo) { filter.relativeTo.updateMatrixWorld?.(true); frame.copy(filter.relativeTo.matrixWorld).invert(); }
  for (const root of roots) {
    root.updateMatrixWorld?.(true);
    root.traverse((mesh: any) => {
      if (!mesh.isMesh || mesh.isSkinnedMesh || !mesh.geometry) return;
      let path = "", visible = true;
      for (let node = mesh; node; node = node.parent) { path = `${node.name ?? ""}/${path}`; if (node.visible === false) visible = false; }
      if ((!visible && !filter.includeHidden) || !filter.include(mesh, path)) return;
      if (mesh.isInstancedMesh) {
        const limit = Math.min(mesh.count, filter.maxInstances ?? 4096);
        for (let i = 0; i < limit; i++) { mesh.getMatrixAt(i, instance); addMesh(mesh, matrix.multiplyMatrices(mesh.matrixWorld, instance)); }
      } else addMesh(mesh, mesh.matrixWorld);
    });
  }
  if (!positions.length || over) return null;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(positions), 3));
  return worldFromGeometry(T, MeshBVH, geometry);
}

function worldFromGeometry(T: Three, MeshBVH: MeshBVHClass, geometry: any): BvhWalkWorld {
  const bvh = new MeshBVH(geometry, { targetLeafSize: 10 });
  const segment = new T.Line3(), box = new T.Box3(), triPoint = new T.Vector3(), capsulePoint = new T.Vector3();
  const direction = new T.Vector3(), normal = new T.Vector3(), centre = new T.Vector3();
  const ray = new T.Ray(), origin = new T.Vector3(), down = new T.Vector3(0, -1, 0);
  const triangles = (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;
  return {
    triangles,
    geometry,
    pushCapsule(x, z, bottomY, topY, radius) {
      const a = bottomY + radius, b = Math.max(a, topY - radius);
      segment.start.set(x, a, z); segment.end.set(x, b, z);
      let touched = false;
      for (let pass = 0; pass < 2; pass++) {
        box.makeEmpty(); box.expandByPoint(segment.start); box.expandByPoint(segment.end);
        box.min.addScalar(-radius); box.max.addScalar(radius);
        let moved = false;
        bvh.shapecast({
          intersectsBounds: (bounds: any) => bounds.intersectsBox(box),
          intersectsTriangle: (tri: any) => {
            const distance = tri.closestPointToSegment(segment, triPoint, capsulePoint);
            if (distance >= radius) return false;
            direction.subVectors(capsulePoint, triPoint);
            if (direction.lengthSq() < 1e-12) {
              // The axis crosses the triangle: leave along its face normal, toward the axis's centre side.
              tri.getNormal(normal);
              centre.addVectors(segment.start, segment.end).multiplyScalar(0.5);
              direction.copy(normal).multiplyScalar(normal.dot(centre.sub(triPoint)) < 0 ? -1 : 1);
            } else direction.normalize();
            const depth = radius - distance;
            segment.start.addScaledVector(direction, depth); segment.end.addScaledVector(direction, depth);
            touched = moved = true;
            return false;
          },
        });
        if (!moved) break;
      }
      if (!touched) return null;
      const dx = segment.start.x - x, dz = segment.start.z - z;
      return Math.abs(dx) < 1e-7 && Math.abs(dz) < 1e-7 ? null : { x: dx, z: dz };
    },
    groundBelow(x, fromY, z, depth): WalkGroundHit | null {
      ray.set(origin.set(x, fromY, z), down);
      const hit = bvh.raycastFirst(ray, T.DoubleSide, 0, depth);
      if (!hit || !hit.face) return null;
      return { y: hit.point.y, normalY: hit.face.normal.y };
    },
    rayDistance(from: WalkVec3, dir: WalkVec3, far: number) {
      ray.set(origin.set(from.x, from.y, from.z), direction.set(dir.x, dir.y, dir.z).normalize());
      const hit = bvh.raycastFirst(ray, T.DoubleSide, 0, far);
      return hit ? hit.distance : null;
    },
    dispose() { geometry.dispose(); },
  };
}
