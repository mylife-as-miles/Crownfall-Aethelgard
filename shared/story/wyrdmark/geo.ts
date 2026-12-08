// SPDX-License-Identifier: MIT
// Geometry helpers for the Wyrdmark builders. Everything returns non-indexed BufferGeometry with
// position, normal and uv, where uv is measured in metres so one texture scale holds everywhere.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V2 = readonly [number, number];
export type Geo = THREE.BufferGeometry;

/** Non-indexed copy with exactly position, normal and uv, plus `color` when the geometry carries one: a free
 *  per-vertex vec3 for masks (wetness, moss, tint, authored occlusion) that survives merging and tessellation. */
export function clean(geo: Geo): Geo {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv" && name !== "color") g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  g.morphAttributes = {};
  g.clearGroups();
  return g;
}

/** Planar uv in metres from the dominant axis of each triangle (box mapping). */
export function uvBox(geo: Geo, offset = 0): Geo {
  const p = geo.attributes.position as THREE.BufferAttribute, uv = geo.attributes.uv as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(e.subVectors(c, a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k += 1) {
      const v = k === 0 ? a : k === 1 ? b : c;
      if (ay >= ax && ay >= az) uv.setXY(i + k, v.x + offset, v.z + offset);
      else if (ax >= az) uv.setXY(i + k, v.z + offset, v.y + offset);
      else uv.setXY(i + k, v.x + offset, v.y + offset);
    }
  }
  return geo;
}

/** Give a geometry a constant vertex colour (or keep the one it has). */
export function withColor(geo: Geo, r = 1, g = 1, b = 1): Geo {
  if (geo.attributes.color) return geo;
  const n = geo.attributes.position.count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) { data[i * 3] = r; data[i * 3 + 1] = g; data[i * 3 + 2] = b; }
  geo.setAttribute("color", new THREE.BufferAttribute(data, 3));
  return geo;
}

export function merge(list: readonly Geo[]): Geo {
  if (list.length === 1) return list[0];
  // geometries with and without a colour attribute can be merged: the plain ones become white
  if (list.some((g) => g.attributes.color) && !list.every((g) => g.attributes.color)) for (const g of list) withColor(g);
  const out = mergeGeometries(list as Geo[], false);
  if (!out) throw new Error("wyrdmark: geometry merge failed");
  return out;
}

export function moved(geo: Geo, x: number, y: number, z: number, rotY = 0, scale = 1): Geo {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(scale, scale, scale));
  return geo.clone().applyMatrix4(m);
}
export function applied(geo: Geo, m: THREE.Matrix4): Geo { return geo.clone().applyMatrix4(m); }

/** Axis-aligned block from its extents. */
export function block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Geo {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return clean(g);
}

/** Block with every edge chamfered by `bevel` (real geometry, so edges catch light). */
export function bevelBlock(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, bevel = 0.02): Geo {
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0), h = Math.abs(y1 - y0);
  const b = Math.min(bevel, w * 0.3, d * 0.3, h * 0.3);
  const pts: V2[] = [[-w / 2 + b, -d / 2], [w / 2 - b, -d / 2], [w / 2, -d / 2 + b], [w / 2, d / 2 - b], [w / 2 - b, d / 2], [-w / 2 + b, d / 2], [-w / 2, d / 2 - b], [-w / 2, -d / 2 + b]];
  return moved(prism(pts, Math.min(y0, y1), Math.max(y0, y1), b), (x0 + x1) / 2, 0, (z0 + z1) / 2);
}

/** Polygon in plan (x, z), extruded from y0 to y1. `bevel` chamfers the top and bottom edges. */
export function prism(points: readonly V2[], y0: number, y1: number, bevel = 0, holes: readonly (readonly V2[])[] = []): Geo {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, z))));
  const h = y1 - y0;
  const g = new THREE.ExtrudeGeometry(shape, bevel > 0
    ? { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 }
    : { depth: h, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(Math.PI / 2);                 // shape y -> world z, extrusion -> world -y
  g.translate(0, bevel > 0 ? y1 - bevel : y1, 0);
  return clean(g);
}

/** A shape drawn in a vertical plane (u across, v up), extruded `depth` along the plane normal.
 *  `origin` is where (u, v) = (0, 0) sits; `dir` is the horizontal unit vector of +u. The solid grows to the left of dir. */
export function wallShape(shape: THREE.Shape, depth: number, origin: THREE.Vector3, dir: THREE.Vector3, curveSegments = 10): Geo {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3().crossVectors(dir, up).normalize();
  const m = new THREE.Matrix4().makeBasis(dir, up, nrm).setPosition(origin);
  g.applyMatrix4(m);
  return clean(g);
}

/** Points of a two-centred pointed arch from the left springing over the apex to the right springing.
 *  `sharp` = arc radius / span: 0.5 is a round arch, 1 is equilateral, more is a lancet. */
export function pointedArch(span: number, sharp = 1, segments = 10): V2[] {
  const r = Math.max(span / 2, span * sharp), cx = r - span / 2;      // right arc is centred at (-cx, 0), left arc at (+cx, 0)
  const top = Math.acos(cx / r), pts: V2[] = [];
  for (let i = 0; i <= segments; i += 1) { const a = Math.PI - (Math.PI - (Math.PI - top)) * (i / segments); pts.push([cx + r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = segments - 1; i >= 0; i -= 1) { const [x, y] = pts[i]; pts.push([-x, y]); }
  return pts;
}
export function archRise(span: number, sharp = 1): number { const r = Math.max(span / 2, span * sharp), cx = r - span / 2; return Math.sqrt(r * r - cx * cx); }

/** Rectangle with pointed-arch openings, as a Shape in (u, v). */
export interface Opening { u: number; w: number; sill: number; spring: number; sharp?: number }
export function openingPath(o: Opening, segments = 10, inset = 0): THREE.Vector2[] {
  const w = o.w - inset * 2, pts: THREE.Vector2[] = [new THREE.Vector2(o.u - w / 2, o.sill + inset)];
  const arch = pointedArch(w, o.sharp ?? 1, segments);
  for (const [x, y] of arch) pts.push(new THREE.Vector2(o.u + x, o.spring + y));
  pts.push(new THREE.Vector2(o.u + w / 2, o.sill + inset));
  return pts;
}
export function piercedWall(u0: number, u1: number, v0: number, v1: number, openings: readonly Opening[], segments = 10): THREE.Shape {
  const shape = new THREE.Shape([new THREE.Vector2(u0, v0), new THREE.Vector2(u1, v0), new THREE.Vector2(u1, v1), new THREE.Vector2(u0, v1)]);
  for (const o of openings) shape.holes.push(new THREE.Path(openingPath(o, segments).reverse()));
  return shape;
}

/** Sweep a closed or open profile along a planar path. Profile coordinates are (a, b): a along the plane
 *  normal, b along (normal x tangent). Normals are smooth along the path and faceted across the profile. */
export function sweep(profile: readonly V2[], path: readonly THREE.Vector3[], normal: THREE.Vector3, opts: { closedProfile?: boolean; closedPath?: boolean; caps?: boolean } = {}): Geo {
  const closedProfile = opts.closedProfile !== false, closedPath = opts.closedPath === true;
  const n = path.length, m = profile.length, segs = closedProfile ? m : m - 1;
  const tang = new THREE.Vector3(), rad: THREE.Vector3[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = path[closedPath ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closedPath ? (i + 1) % n : Math.min(n - 1, i + 1)];
    tang.subVectors(b, a).normalize();
    rad.push(new THREE.Vector3().crossVectors(normal, tang).normalize());
  }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const P = (i: number, j: number, out: THREE.Vector3) => out.copy(path[i]).addScaledVector(normal, profile[j][0]).addScaledVector(rad[i], profile[j][1]);
  const along: number[] = [0];
  for (let i = 1; i < n; i += 1) along.push(along[i - 1] + path[i].distanceTo(path[i - 1]));
  const around: number[] = [0];
  for (let j = 1; j <= m; j += 1) around.push(around[j - 1] + Math.hypot(profile[j % m][0] - profile[j - 1][0], profile[j % m][1] - profile[j - 1][1]));
  const p00 = new THREE.Vector3(), p01 = new THREE.Vector3(), p10 = new THREE.Vector3(), p11 = new THREE.Vector3(), n0 = new THREE.Vector3(), n1 = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let flip: boolean | null = null;
  const ringCount = closedPath ? n : n - 1;
  for (let i = 0; i < ringCount; i += 1) {
    const i2 = (i + 1) % n;
    for (let j = 0; j < segs; j += 1) {
      const j2 = (j + 1) % m, da = profile[j2][0] - profile[j][0], db = profile[j2][1] - profile[j][1], len = Math.hypot(da, db) || 1;
      const na = db / len, nb = -da / len;
      P(i, j, p00); P(i, j2, p01); P(i2, j, p10); P(i2, j2, p11);
      n0.copy(normal).multiplyScalar(na).addScaledVector(rad[i], nb); n1.copy(normal).multiplyScalar(na).addScaledVector(rad[i2], nb);
      if (flip === null) { e1.subVectors(p10, p00); e2.subVectors(p01, p00); flip = e1.cross(e2).dot(n0) < 0; }
      const u0 = along[i], u1 = closedPath && i2 === 0 ? along[n - 1] + path[0].distanceTo(path[n - 1]) : along[i2], v0 = around[j], v1 = around[j + 1];
      const quad = flip
        ? [[p00, n0, u0, v0], [p01, n0, u0, v1], [p10, n1, u1, v0], [p10, n1, u1, v0], [p01, n0, u0, v1], [p11, n1, u1, v1]] as const
        : [[p00, n0, u0, v0], [p10, n1, u1, v0], [p01, n0, u0, v1], [p01, n0, u0, v1], [p10, n1, u1, v0], [p11, n1, u1, v1]] as const;
      for (const [p, nn, u, v] of quad) { pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); uv.push(u, v); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (opts.caps && closedProfile && !closedPath) {
    const cap = (i: number, sign: number) => {
      const shape = new THREE.Shape(profile.map(([a, b]) => new THREE.Vector2(a, b)));
      const c = new THREE.ShapeGeometry(shape);
      const t = new THREE.Vector3().crossVectors(rad[i], normal).normalize();     // tangent direction
      c.applyMatrix4(new THREE.Matrix4().makeBasis(normal, rad[i], new THREE.Vector3().crossVectors(normal, rad[i])).setPosition(path[i]));
      const cc = clean(c);
      const nn = cc.attributes.normal as THREE.BufferAttribute;
      const want = t.multiplyScalar(sign);
      if (new THREE.Vector3().fromBufferAttribute(nn, 0).dot(want) < 0) flipWinding(cc);
      return uvBox(cc);
    };
    return merge([g, cap(0, 1), cap(n - 1, -1)]);
  }
  return g;
}

export function flipWinding(g: Geo): Geo {
  const p = g.attributes.position as THREE.BufferAttribute, nn = g.attributes.normal as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
  const swap = (attr: THREE.BufferAttribute, i: number, j: number) => { for (let k = 0; k < attr.itemSize; k += 1) { const t = attr.getComponent(i, k); attr.setComponent(i, k, attr.getComponent(j, k)); attr.setComponent(j, k, t); } };
  for (let i = 0; i < p.count; i += 3) { swap(p, i + 1, i + 2); swap(nn, i + 1, i + 2); swap(uv, i + 1, i + 2); }
  for (let i = 0; i < nn.count; i += 1) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
  return g;
}

/** Solid of revolution about the Y axis from a profile of (radius, y). uv in metres. */
export function lathe(profile: readonly V2[], segments = 16, phase = 0): Geo {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), segments, phase);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  let len = 0, rmax = 0;
  for (let i = 1; i < profile.length; i += 1) len += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
  for (const [r] of profile) rmax = Math.max(rmax, r);
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * Math.PI * 2 * rmax, uv.getY(i) * len);
  return clean(g);
}

/** Polygonal lathe: like `lathe` but with flat sides (octagonal plinths, spires). */
export function polyLathe(profile: readonly V2[], sides = 8, phase = Math.PI / 8): Geo {
  const g = lathe(profile, sides, phase);
  g.deleteAttribute("normal");
  g.computeVertexNormals();
  return uvBox(g);
}

/** Vertical shaft with rings for per-vertex lighting. */
export function shaft(radius: number, y0: number, y1: number, segments = 12, rings = 0): Geo {
  const n = rings > 0 ? rings : Math.max(1, Math.round((y1 - y0) / 1.5));
  const profile: V2[] = [];
  for (let i = 0; i <= n; i += 1) profile.push([radius, y0 + ((y1 - y0) * i) / n]);
  return lathe(profile, segments);
}

/** Flat grid in the XZ plane at height y (normal up), cells no larger than `cell`. */
export function floorGrid(x0: number, x1: number, z0: number, z1: number, y: number, cell = 1.5): Geo {
  const nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell));
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return uvBox(clean(g));
}

/** Ruled surface between two polylines with the same number of points. `steps` subdivides across. */
export function ruled(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[], steps = 4, flip = false): Geo {
  const pos: number[] = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const at = (i: number, s: number, out: THREE.Vector3) => out.copy(a[i]).lerp(b[i], s / steps);
  const push = (i: number, s: number) => { at(i, s, v); pos.push(v.x, v.y, v.z); };
  for (let i = 0; i < a.length - 1; i += 1) for (let s = 0; s < steps; s += 1) {
    at(i, s, v); at(i + 1, s + 1, w);
    if (flip) { push(i, s); push(i, s + 1); push(i + 1, s); push(i + 1, s); push(i, s + 1); push(i + 1, s + 1); }
    else { push(i, s); push(i + 1, s); push(i, s + 1); push(i, s + 1); push(i + 1, s); push(i + 1, s + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return uvBox(clean(g));
}

/** Recompute smooth normals by welding positions (keeps the geometry non-indexed). */
export function smoothNormals(g: Geo, angleDeg = 60): Geo {
  const p = g.attributes.position as THREE.BufferAttribute, face: THREE.Vector3[] = [], map = new Map<string, number[]>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    face.push(new THREE.Vector3().subVectors(b, a).cross(c.sub(a)));
    for (let k = 0; k < 3; k += 1) {
      const key = `${Math.round(p.getX(i + k) * 2000)},${Math.round(p.getY(i + k) * 2000)},${Math.round(p.getZ(i + k) * 2000)}`;
      const list = map.get(key); if (list) list.push(i / 3); else map.set(key, [i / 3]);
    }
  }
  const cosT = Math.cos((angleDeg * Math.PI) / 180), out = new Float32Array(p.count * 3), n = new THREE.Vector3(), fn = new THREE.Vector3(), other = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    const key = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    fn.copy(face[Math.floor(i / 3)]).normalize(); n.set(0, 0, 0);
    for (const f of map.get(key)!) { other.copy(face[f]); const len = other.length(); if (len > 0 && other.dot(fn) / len >= cosT) n.add(other); }
    n.normalize(); out[i * 3] = n.x; out[i * 3 + 1] = n.y; out[i * 3 + 2] = n.z;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return g;
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
