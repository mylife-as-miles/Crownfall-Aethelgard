// SPDX-License-Identifier: MIT
// Rule-based gothic elements: clustered piers, moulded pointed arches, traceried windows, rib vaults,
// pinnacles, balustrades and iron railings. All in metres, all deterministic.

import * as THREE from "three";
import { archRise, bevelBlock, block, clean, flipWinding, lathe, merge, moved, pointedArch, polyLathe, ruled, shaft, smoothNormals, sweep, uvBox, v3 } from "./geo";
import type { Geo, V2 } from "./geo";
import type { Kit, MatKey } from "./kit";

const UP = new THREE.Vector3(0, 1, 0);

/** Roll-and-fillet moulding profiles in (a, b): a = out of the wall face, b = away from the opening. */
export const MOULD = {
  roll: [[0, -0.02], [0.1, -0.02], [0.2, 0.04], [0.24, 0.14], [0.2, 0.24], [0.1, 0.3], [0, 0.3]] as V2[],
  order: [[0, -0.01], [0.16, -0.01], [0.22, 0.05], [0.22, 0.2], [0.12, 0.2], [0.12, 0.36], [0, 0.36]] as V2[],
  string: [[0, -0.12], [0.1, -0.12], [0.2, -0.04], [0.2, 0.05], [0.08, 0.12], [0, 0.12]] as V2[],
  rib: [[-0.17, -0.06], [0.17, -0.06], [0.17, 0.12], [0.1, 0.3], [0, 0.37], [-0.1, 0.3], [-0.17, 0.12]] as V2[],
  ribBig: [[-0.3, -0.08], [0.3, -0.08], [0.3, 0.16], [0.17, 0.34], [0.17, 0.48], [0, 0.58], [-0.17, 0.48], [-0.17, 0.34], [-0.3, 0.16]] as V2[],
  bar: [[-0.08, -0.07], [0.08, -0.07], [0.11, 0], [0.08, 0.07], [-0.08, 0.07], [-0.11, 0]] as V2[],
  barThin: [[-0.05, -0.04], [0.05, -0.04], [0.07, 0], [0.05, 0.04], [-0.05, 0.04], [-0.07, 0]] as V2[],
};

/** Path of a pointed arch standing in the vertical plane whose normal is `normal`, centred on `mid` at the springing. */
export function archPath(mid: THREE.Vector3, span: number, sharp: number, normal: THREE.Vector3, segments = 10, leg = 0): THREE.Vector3[] {
  const u = new THREE.Vector3().crossVectors(UP, normal).normalize();
  const pts = pointedArch(span, sharp, segments).map(([x, y]) => mid.clone().addScaledVector(u, x).addScaledVector(UP, y));
  if (leg > 0) { pts.unshift(mid.clone().addScaledVector(u, -span / 2).addScaledVector(UP, -leg)); pts.push(mid.clone().addScaledVector(u, span / 2).addScaledVector(UP, -leg)); }
  return pts;
}
export function archMoulding(profile: readonly V2[], mid: THREE.Vector3, span: number, sharp: number, normal: THREE.Vector3, segments = 10, leg = 0): Geo {
  return sweep(profile, archPath(mid, span, sharp, normal, segments, leg), normal);
}
export function ringPath(centre: THREE.Vector3, radius: number, normal: THREE.Vector3, segments = 32): THREE.Vector3[] {
  const u = new THREE.Vector3().crossVectors(UP, normal).normalize(), pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i += 1) { const a = (-i / segments) * Math.PI * 2 + Math.PI; pts.push(centre.clone().addScaledVector(u, Math.cos(a) * radius).addScaledVector(UP, Math.sin(a) * radius)); }
  return pts;
}
export function ring(profile: readonly V2[], centre: THREE.Vector3, radius: number, normal: THREE.Vector3, segments = 32): Geo {
  return sweep(profile, ringPath(centre, radius, normal, segments), normal, { closedPath: true });
}
/** Horizontal moulding along a straight run; `normal` is the face normal it projects from. */
export function stringCourse(profile: readonly V2[], a: THREE.Vector3, b: THREE.Vector3, normal: THREE.Vector3): Geo {
  // Sweep plane normal must be perpendicular to the path: use the face normal, so profile a = out of the face, b = up or down.
  return sweep(profile, [a, b], normal);
}

/** A clustered pier standing on y = 0 at the origin: plinth, base, core with eight shafts, annulets, capital. */
export function clusteredPier(r: number, capY: number, capTop: number): { trim: Geo[]; stone: Geo[] } {
  const trim: Geo[] = [], stone: Geo[] = [];
  stone.push(polyLathe([[r * 1.46, 0], [r * 1.46, 0.85], [r * 1.38, 0.95], [r * 1.38, 1.5], [r * 1.26, 1.62], [0, 1.62]], 8));
  trim.push(lathe([[r * 1.24, 1.62], [r * 1.26, 1.74], [r * 1.18, 1.82], [r * 1.12, 1.86], [r * 1.15, 1.97], [r * 1.06, 2.05], [r * 0.98, 2.14]], 24));
  stone.push(shaft(r * 0.74, 2.1, capY, 16));
  for (let k = 0; k < 8; k += 1) {
    const major = k % 2 === 0, a = (k * Math.PI) / 4, d = r * (major ? 0.76 : 0.74), rr = r * (major ? 0.27 : 0.165);
    trim.push(moved(shaft(rr, 2.1, capY, major ? 12 : 8), Math.cos(a) * d, 0, Math.sin(a) * d));
    for (const y of [capY * 0.36, capY * 0.68]) trim.push(moved(lathe([[rr, y - 0.11], [rr * 1.3, y - 0.07], [rr * 1.34, y], [rr * 1.3, y + 0.07], [rr, y + 0.11]], major ? 12 : 8), Math.cos(a) * d, 0, Math.sin(a) * d));
  }
  trim.push(lathe([[r * 1.0, capY - 0.3], [r * 1.07, capY - 0.24], [r * 1.0, capY - 0.14], [r * 1.0, capY], [r * 1.06, capY + 0.3], [r * 1.2, capY + 0.62], [r * 1.3, capY + 0.76]], 24));
  trim.push(polyLathe([[r * 1.3, capY + 0.76], [r * 1.38, capY + 0.8], [r * 1.38, capTop - 0.1], [r * 1.32, capTop], [0, capTop]], 8));
  return { trim, stone };
}

/** A slender compound pier standing on y = 0 at the origin: a modest octagonal plinth and moulded base, a core with
 *  twelve shafts (four major on the axes, eight minor between) rising unbroken to their own moulded capitals under one
 *  octagonal abacus. `r` is the radius to the outside of the major shafts; the abacus reaches about 1.12 r. */
export function slenderPier(r: number, capY: number, capTop: number): { trim: Geo[]; stone: Geo[] } {
  const trim: Geo[] = [], stone: Geo[] = [], baseTop = 1.05, bellY = capY - 0.05;
  stone.push(polyLathe([[r * 1.1, 0], [r * 1.1, 0.5], [r * 1.04, 0.56], [0, 0.56]], 8));
  trim.push(lathe([[r * 1.02, 0.56], [r * 1.03, 0.66], [r * 0.95, 0.74], [r * 0.9, 0.78], [r * 0.93, 0.88], [r * 0.86, 0.96], [r * 0.8, baseTop]], 20));
  stone.push(shaft(r * 0.6, baseTop - 0.02, capY, 16));
  for (let k = 0; k < 12; k += 1) {
    const major = k % 3 === 0, a = (k * Math.PI) / 6, rr = r * (major ? 0.22 : 0.12), d = major ? r - rr : r * 0.74;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, seg = major ? 10 : 6;
    trim.push(moved(merge([
      lathe([[rr * 1.45, baseTop - 0.02], [rr * 1.45, baseTop + 0.12], [rr * 1.2, baseTop + 0.2], [rr * 1.3, baseTop + 0.3], [rr, baseTop + 0.42]], seg),
      shaft(rr, baseTop + 0.42, bellY - 0.12, seg),
      // necking, bell and the small abacus of each shaft's own capital
      lathe([[rr, bellY - 0.12], [rr * 1.25, bellY - 0.08], [rr * 1.05, bellY], [rr * 1.15, bellY + 0.3], [rr * 1.55, bellY + 0.6], [rr * 1.6, bellY + 0.7]], seg),
    ]), x, 0, z));
  }
  // common bell and the octagonal abacus the arches spring from
  trim.push(lathe([[r * 0.6, bellY], [r * 0.66, bellY + 0.25], [r * 0.82, bellY + 0.55], [r * 0.95, bellY + 0.72]], 16));
  trim.push(polyLathe([[r * 1.04, bellY + 0.7], [r * 1.12, bellY + 0.76], [r * 1.12, capTop - 0.12], [r * 1.06, capTop], [0, capTop]], 8));
  return { trim, stone };
}

/** Soffit roll hanging from the underside of an arch: (a, b) with a across the wall, b < 0 down into the opening. */
export const SOFFIT: V2[] = [[-0.42, 0.02], [0.42, 0.02], [0.4, -0.08], [0.24, -0.12], [0.2, -0.24], [0.1, -0.34], [0, -0.37], [-0.1, -0.34], [-0.2, -0.24], [-0.24, -0.12], [-0.4, -0.08]];

/** A slim attached shaft with base and capital (vaulting shafts, wall responds, canopy columns). */
export function colonnette(radius: number, y0: number, y1: number, segments = 10): Geo {
  const r = radius;
  return merge([
    lathe([[r * 1.7, y0], [r * 1.7, y0 + r * 1.2], [r * 1.35, y0 + r * 1.8], [r * 1.5, y0 + r * 2.6], [r, y0 + r * 3.4]], segments),
    shaft(r, y0 + r * 3.4, y1 - r * 3.2, segments),
    lathe([[r, y1 - r * 3.2], [r * 1.15, y1 - r * 2.9], [r, y1 - r * 2.5], [r * 1.25, y1 - r * 1.2], [r * 1.75, y1 - r * 0.5], [r * 1.8, y1], [0, y1]], segments),
  ]);
}

/** Wall with one arch cut up from its bottom edge (arcades, portals, the breach is a variant of this). */
export function archedWallShape(u0: number, u1: number, v0: number, v1: number, arch: { u: number; w: number; spring: number; sharp?: number }, segments = 12): THREE.Shape {
  const raw: THREE.Vector2[] = [new THREE.Vector2(u0, v0), new THREE.Vector2(arch.u - arch.w / 2, v0)];
  for (const [x, y] of pointedArch(arch.w, arch.sharp ?? 1, segments)) raw.push(new THREE.Vector2(arch.u + x, arch.spring + y));
  raw.push(new THREE.Vector2(arch.u + arch.w / 2, v0), new THREE.Vector2(u1, v0), new THREE.Vector2(u1, v1), new THREE.Vector2(u0, v1));
  const pts = raw.filter((p, i) => i === 0 || p.distanceTo(raw[i - 1]) > 1e-5);
  return new THREE.Shape(pts);
}

export interface WindowSpec { centre: THREE.Vector3; normal: THREE.Vector3; w: number; sill: number; spring: number; sharp: number; lights: number; glass: MatKey; outerDark?: boolean }
/** Stone tracery, leaded glass (inner face lit, outer face dark) for a pointed window. `centre` is on the wall axis at y = 0;
 *  `normal` points into the building. */
export function traceryWindow(kit: Kit, s: WindowSpec, depth = 0.5): void {
  const n = s.normal, u = new THREE.Vector3().crossVectors(UP, n).normalize();
  const at = (x: number, y: number, out = 0) => s.centre.clone().addScaledVector(u, x).addScaledVector(UP, y).addScaledVector(n, out);
  const rise = archRise(s.w, s.sharp), bars: Geo[] = [], lw = s.w / s.lights, subRise = archRise(lw, 1);
  const subSpring = s.spring - subRise * 0.45;
  bars.push(sweep(MOULD.bar, archPath(at(0, s.spring), s.w - 0.1, s.sharp, n, 12, s.spring - s.sill), n));
  for (let i = 1; i < s.lights; i += 1) bars.push(sweep(MOULD.bar, [at(-s.w / 2 + i * lw, s.sill), at(-s.w / 2 + i * lw, subSpring + (s.lights === 2 ? subRise * 0.2 : 0))], n));
  for (let i = 0; i < s.lights; i += 1) bars.push(sweep(MOULD.barThin, archPath(at(-s.w / 2 + (i + 0.5) * lw, subSpring), lw - 0.12, 1, n, 6), n));
  const oculusR = Math.min(s.w * 0.24, rise * 0.34), oculusY = s.spring + rise * 0.36;
  bars.push(ring(MOULD.barThin, at(0, oculusY), oculusR, n, 20));
  for (let k = 0; k < 4; k += 1) { const a = (k * Math.PI) / 2 + Math.PI / 4; bars.push(ring(MOULD.barThin, at(Math.cos(a) * oculusR * 0.42, oculusY + Math.sin(a) * oculusR * 0.42), oculusR * 0.4, n, 10)); }
  if (s.sill + 6 < s.spring) for (let y = s.sill + (s.spring - s.sill) * 0.5; y < s.spring - 1; y += 99) bars.push(sweep(MOULD.barThin, [at(-s.w / 2, y), at(s.w / 2, y)], n));
  kit.add("stoneTrim", bars, { uv: "keep", tess: 0 });
  // Glass: the opening outline as a flat sheet with uv 0..1 over its bounds.
  const outline: THREE.Vector2[] = [new THREE.Vector2(-s.w / 2, s.sill)];
  for (const [x, y] of pointedArch(s.w, s.sharp, 12)) outline.push(new THREE.Vector2(x, s.spring + y));
  outline.push(new THREE.Vector2(s.w / 2, s.sill));
  const sheet = (out: number, flip: boolean): Geo => {
    const g = clean(new THREE.ShapeGeometry(new THREE.Shape(outline), 1));
    const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute, top = s.spring + rise;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) + s.w / 2) / s.w, (p.getY(i) - s.sill) / (top - s.sill));
    g.applyMatrix4(new THREE.Matrix4().makeBasis(u, UP, n).setPosition(at(0, 0, out)));
    return flip ? flipWinding(g) : g;
  };
  // Basis (u, UP, n) is right handed when u = UP x n, so the sheet's front faces +n (into the building).
  kit.add(s.glass, sheet(depth * 0.1, false), { uv: "keep", tess: 0 });
  if (s.outerDark !== false) kit.add("glassDark", sheet(-depth * 0.1, true), { uv: "keep", tess: 0 });
  const top = s.spring + rise;
  kit.windows.push({ centre: [s.centre.x, (s.sill + top) / 2, s.centre.z], normal: [n.x, n.y, n.z], width: s.w, height: top - s.sill, kind: s.glass, sector: kit.sector });
}

/** Half of a rib from a springing point to a crown point: rises fast, arrives with a slight slope (pointed). */
export function ribHalf(from: THREE.Vector3, to: THREE.Vector3, segments = 10, pointed = 0.82): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [], max = (Math.PI / 2) * pointed, hx = 1 - Math.cos(max), hy = Math.sin(max);
  for (let i = 0; i <= segments; i += 1) {
    const a = (max * i) / segments, s = (1 - Math.cos(a)) / hx, t = Math.sin(a) / hy;
    pts.push(v3(from.x + (to.x - from.x) * s, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * s));
  }
  return pts;
}

/** One cell of a rib vault: the two webs between boundary arch P-M-Q and the ribs P-K and Q-K. */
export function vaultCell(p: THREE.Vector3, q: THREE.Vector3, k: THREE.Vector3, apexY: number, segments = 10, steps = 4): Geo {
  const m = v3((p.x + q.x) / 2, apexY, (p.z + q.z) / 2), out: Geo[] = [];
  for (const corner of [p, q]) {
    const g = smoothNormals(ruled(ribHalf(corner, m, segments), ribHalf(corner, k, segments), steps), 55);
    const nn = g.attributes.normal as THREE.BufferAttribute;
    let sum = 0; for (let i = 0; i < nn.count; i += 7) sum += nn.getY(i);
    out.push(sum > 0 ? flipWinding(g) : g);
  }
  return merge(out);
}
/** A rib swept along springing -> crown -> springing. The profile hangs below the path. */
export function rib(profile: readonly V2[], a: THREE.Vector3, crown: THREE.Vector3, b: THREE.Vector3, segments = 10): Geo {
  const path = [...ribHalf(a, crown, segments), ...ribHalf(b, crown, segments).reverse().slice(1)];
  const d = v3(b.x - a.x, 0, b.z - a.z).normalize();
  return sweep(profile, path, new THREE.Vector3().crossVectors(UP, d).normalize());
}
export function boss(k: THREE.Vector3, r = 0.55): Geo {
  return moved(lathe([[0.001, -r * 0.9], [r * 0.5, -r * 0.8], [r, -r * 0.3], [r, 0.1], [r * 0.6, 0.3]], 12), k.x, k.y - 0.25, k.z);
}

/** Quadripartite vault over a rectangular bay. Returns webs (stone) and ribs (trim). */
export function ribVaultBay(x0: number, x1: number, z0: number, z1: number, springY: number, crownY: number, opts: { wallApexDrop?: number; big?: boolean; ridge?: boolean } = {}): { webs: Geo; ribs: Geo[] } {
  const a = v3(x0, springY, z0), b = v3(x1, springY, z0), c = v3(x1, springY, z1), d = v3(x0, springY, z1), k = v3((x0 + x1) / 2, crownY, (z0 + z1) / 2);
  const drop = opts.wallApexDrop ?? 0.6;
  const webs = merge([vaultCell(a, b, k, crownY - drop), vaultCell(b, c, k, crownY), vaultCell(c, d, k, crownY - drop), vaultCell(d, a, k, crownY)]);
  const prof = opts.big ? MOULD.ribBig : MOULD.rib;
  const ribs = [rib(MOULD.rib, a, k, c), rib(MOULD.rib, b, k, d), rib(prof, a, v3(x0, crownY, (z0 + z1) / 2), d), boss(k, opts.big ? 0.7 : 0.45)];
  if (opts.ridge) {
    // ridge ribs along the crowns, and wall ribs (formerets) on the two long sides
    const zm = (z0 + z1) / 2, side = (z: number) => v3(x0, crownY - drop, z);
    ribs.push(sweep(MOULD.rib, [v3(x0, crownY - 0.02, zm), k, v3(x1, crownY - 0.02, zm)], v3(0, 0, -1)));
    for (const [p, q] of [[a, b], [d, c]]) ribs.push(rib(MOULD.rib, p, v3((x0 + x1) / 2, crownY - drop, p.z), q, 8));
    for (const [p, q] of [[side(z0), k], [k, side(z1)]]) ribs.push(sweep(MOULD.rib, [v3((x0 + x1) / 2, p.y, p.z), v3((x0 + x1) / 2, q.y, q.z)], v3(1, 0, 0)));
  }
  return { webs, ribs };
}

/** Square pinnacle with gablets and a crocketed spirelet, base centred on the origin at y = 0. */
export function pinnacle(width: number, height: number): Geo {
  const w = width / 2, shaftH = height * 0.42, parts: Geo[] = [bevelBlock(-w, w, 0, shaftH, -w, w, 0.03)];
  parts.push(polyLathe([[w * 1.5, shaftH], [w * 1.5, shaftH + 0.08], [w * 1.25, shaftH + 0.16], [w * 1.1, shaftH + 0.2], [w * 0.16, height * 0.93], [w * 0.34, height * 0.95], [w * 0.34, height * 0.97], [0.001, height]], 4, Math.PI / 4));
  // crockets: small knobs up the four arrises
  for (let i = 1; i <= 5; i += 1) {
    const t = i / 6, y = shaftH + 0.2 + (height * 0.93 - shaftH - 0.2) * t, r = (w * 1.1) * (1 - t) + w * 0.16 * t;
    for (let q = 0; q < 4; q += 1) { const ang = (q * Math.PI) / 2 + Math.PI / 4; parts.push(moved(lathe([[0.001, -w * 0.14], [w * 0.16, -w * 0.05], [w * 0.13, w * 0.1], [0.001, w * 0.16]], 5), Math.cos(ang) * r * 1.05, y, Math.sin(ang) * r * 1.05)); }
  }
  return merge(parts);
}

/** Stone balustrade between two points: plinth rail, turned balusters, top rail. */
export function balustrade(kit: Kit, a: THREE.Vector3, b: THREE.Vector3, height = 1.05, mat: MatKey = "stoneTrim"): void {
  const d = new THREE.Vector3().subVectors(b, a), len = Math.hypot(d.x, d.z), dir = v3(d.x / len, 0, d.z / len), ang = Math.atan2(-dir.z, dir.x);
  const along = (g: Geo) => moved(g, a.x, a.y, a.z, ang);
  const parts: Geo[] = [along(bevelBlock(0, len, 0, 0.14, -0.14, 0.14, 0.02)), along(bevelBlock(0, len, height - 0.14, height, -0.16, 0.16, 0.03))];
  const n = Math.max(1, Math.round(len / 0.34)), bal = lathe([[0.07, 0.14], [0.05, 0.2], [0.1, 0.36], [0.085, 0.5], [0.045, 0.64], [0.05, height - 0.26], [0.075, height - 0.2], [0.07, height - 0.14]], 8);
  for (let i = 0; i < n; i += 1) parts.push(along(moved(bal, ((i + 0.5) * len) / n, 0, 0)));
  kit.add(mat, parts, { uv: "keep", tess: 0 });
}

/** Stone newel post with a moulded cap and finial; optionally carries a candle. */
export function newel(kit: Kit, x: number, y: number, z: number, height = 1.45, width = 0.5, candle = false): void {
  const w = width / 2;
  kit.add("stoneTrim", [
    moved(bevelBlock(-w, w, 0, height, -w, w, 0.03), x, y, z),
    moved(polyLathe([[w * 1.25, 0], [w * 1.3, 0.06], [w * 1.3, 0.14], [w * 1.0, 0.24], [w * 0.5, 0.34], [w * 0.62, 0.42], [w * 0.7, 0.54], [w * 0.5, 0.68], [0.001, 0.74]], 8), x, y + height, z),
  ], { tess: 0 });
  if (candle) kit.candle(x, y + height + 0.74, z, 0.2, 0.03);
}

/** Wrought-iron railing along a polyline: verticals with pointed heads, two rails and a row of small arches. */
export function ironRail(kit: Kit, pts: readonly THREE.Vector3[], height = 1.05, spacing = 0.16): void {
  const parts: Geo[] = [];
  for (let s = 0; s < pts.length - 1; s += 1) {
    const a = pts[s], b = pts[s + 1], len = a.distanceTo(b), n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / spacing));
    const dir = new THREE.Vector3().subVectors(b, a).normalize(), side = new THREE.Vector3().crossVectors(UP, dir).normalize();
    for (const h of [0.1, height - 0.16, height - 0.02]) parts.push(sweep([[-0.012, -0.02], [0.012, -0.02], [0.012, 0.02], [-0.012, 0.02]], [a.clone().setY(a.y + h), b.clone().setY(b.y + h)], side));
    for (let i = 0; i <= n; i += 1) {
      const p = a.clone().lerp(b, i / n);
      parts.push(moved(block(-0.009, 0.009, 0.02, height + (i % 2 ? 0.02 : 0.1), -0.009, 0.009), p.x, p.y, p.z));
      if (i % 2 === 0 && i < n) { const q = a.clone().lerp(b, (i + 1) / n); parts.push(sweep([[-0.006, -0.008], [0.006, -0.008], [0.006, 0.008], [-0.006, 0.008]], archPath(v3(q.x, q.y + height - 0.4, q.z), (len / n) * 2 * 0.98, 1, side, 3), side)); }
    }
  }
  kit.add("iron", parts, { uv: "keep", tess: 0 });
}

/** Iron sconce on a face: a bracket with a drip pan and candles. `normal` points out of the face. */
export function sconce(kit: Kit, p: THREE.Vector3, normal: THREE.Vector3, candles = 3): void {
  const side = new THREE.Vector3().crossVectors(UP, normal).normalize(), parts: Geo[] = [];
  const tip = p.clone().addScaledVector(normal, 0.42);
  parts.push(sweep([[-0.012, -0.012], [0.012, -0.012], [0.012, 0.012], [-0.012, 0.012]], [p.clone().setY(p.y - 0.35), p.clone().addScaledVector(normal, 0.2).setY(p.y - 0.2), tip.clone().setY(p.y - 0.05)], side));
  parts.push(moved(block(-0.03, 0.03, -0.45, 0.1, -0.012, 0.012), p.x + normal.x * 0.012, p.y, p.z + normal.z * 0.012, Math.atan2(-normal.z, normal.x) + Math.PI / 2));
  for (let i = 0; i < candles; i += 1) {
    const o = (i - (candles - 1) / 2) * 0.2, c = tip.clone().addScaledVector(side, o), y = p.y - 0.05 + (i === (candles - 1) / 2 ? 0.08 : 0);
    parts.push(moved(lathe([[0.004, y - 0.06], [0.03, y - 0.03], [0.07, y - 0.012], [0.075, y], [0.02, y]], 8), c.x, 0, c.z));
    if (o !== 0) parts.push(sweep([[-0.008, -0.008], [0.008, -0.008], [0.008, 0.008], [-0.008, 0.008]], [tip.clone().setY(p.y - 0.06), c.clone().setY(y - 0.05)], normal));
    kit.candle(c.x, y, c.z, 0.2 + (i % 2) * 0.05, 0.022);
  }
  kit.add("iron", parts, { uv: "keep", tess: 0 });
}

/** Wheel chandelier hanging from `top`: two iron rings, candles, chains and crystal drops. Ring bottom at y. */
export function chandelier(kit: Kit, x: number, y: number, z: number, topY: number, radius: number, seed: number, crystalKey: MatKey = "stoneTrim"): void {
  const iron: Geo[] = [], crystal: Geo[] = [], hoop: V2[] = [[-0.035, -0.06], [0.035, -0.06], [0.05, 0], [0.035, 0.06], [-0.035, 0.06], [-0.05, 0]];
  const tiers = [{ r: radius, y, n: 14 }, { r: radius * 0.62, y: y + radius * 0.42, n: 8 }];
  for (const t of tiers) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 28; i += 1) pts.push(v3(x + Math.cos((i / 28) * Math.PI * 2) * t.r, t.y, z + Math.sin((i / 28) * Math.PI * 2) * t.r));
    iron.push(sweep(hoop, pts, UP.clone(), { closedPath: true }));
    for (let i = 0; i < t.n; i += 1) {
      const a = ((i + (t === tiers[1] ? 0.5 : 0)) / t.n) * Math.PI * 2, cx = x + Math.cos(a) * (t.r + 0.16), cz = z + Math.sin(a) * (t.r + 0.16);
      iron.push(moved(lathe([[0.004, -0.02], [0.03, 0.02], [0.085, 0.05], [0.09, 0.07], [0.025, 0.07]], 8), cx, t.y + 0.02, cz));
      iron.push(sweep([[-0.01, -0.01], [0.01, -0.01], [0.01, 0.01], [-0.01, 0.01]], [v3(x + Math.cos(a) * t.r, t.y, z + Math.sin(a) * t.r), v3(cx, t.y + 0.03, cz)], UP.clone()));
      kit.candle(cx, t.y + 0.09, cz, 0.26 + ((i * 7 + seed) % 3) * 0.04, 0.024);
      const drops = 2 + ((i + seed) % 2);
      for (let dI = 0; dI < drops; dI += 1) {
        const g = new THREE.OctahedronGeometry(0.035, 0); g.scale(1, 2.4, 1);
        crystal.push(moved(clean(g), x + Math.cos(a + dI * 0.07) * (t.r + 0.02), t.y - 0.14 - dI * 0.16 - ((i + seed) % 3) * 0.05, z + Math.sin(a + dI * 0.07) * (t.r + 0.02)));
      }
    }
    for (let i = 0; i < 4; i += 1) { const a = (i / 4) * Math.PI * 2 + 0.4; iron.push(sweep([[-0.012, -0.012], [0.012, -0.012], [0.012, 0.012], [-0.012, 0.012]], [v3(x + Math.cos(a) * t.r, t.y, z + Math.sin(a) * t.r), v3(x, t.y + radius * 1.5, z)], v3(-Math.sin(a), 0, Math.cos(a)))); }
  }
  iron.push(moved(lathe([[0.02, 0], [0.12, 0.1], [0.05, 0.3], [0.02, 0.5]], 8), x, y + radius * 1.5 - 0.1, z));
  iron.push(moved(shaft(0.02, 0, topY - (y + radius * 1.5), 5, 1), x, y + radius * 1.5, z));
  kit.add("iron", iron, { uv: "keep", tess: 0 });
  kit.add(crystalKey, crystal.map((g) => uvBox(g)), { uv: "keep", tess: 0 });
}
