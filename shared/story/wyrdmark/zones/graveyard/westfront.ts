// SPDX-License-Identifier: MIT
// The cathedral's west front as the burial grounds see it: a screen facade built west of the west wall plane.
// Central bay (portal with stepped orders and a crocketed gable, lancet gallery, rose with bar tracery,
// balustrade, main gable), two major buttress piers with statue niches and pinnacles, recessed side bays with
// side portals and superposed blind arches, outer bays with a large window and a turret, and the south-west wing.
// Proportions follow targets/ext_hero.png, not the interior: only the central door and the rose are shared openings.

import * as THREE from "three";
import { archRise, bevelBlock, block, clean, lathe, merge, moved, pointedArch, polyLathe, prism, shaft, smoothNormals, sweep, uvBox, v3, wallShape } from "../../geo";
import type { Geo, V2 } from "../../geo";
import { MOULD, archMoulding, archPath, colonnette, pinnacle, ring, stringCourse } from "../../gothic";
import type { Kit } from "../../kit";
import { FRONT } from "../../layout";
import { NIGHT, flag } from "./plan";

/** Flag `tq` (g5): the three-quarter read. The south half of the screen gives way to two spired towers and the receding
 *  south flank (aisle west end, slate roofs, a transept gable, lower flank pinnacles); the north stepped aisle is set back
 *  with roofs and flying buttresses; dark lancet tiers replace the wide lit groups; a deeper gabled portal with jamb
 *  statues and a larger petalled rose. The door, the rose centre and radius and the front plane stay where layout.ts has them. */
const TQ = flag("tq");

/** The screen's own face plane `x` stands SKIN west of the cathedral's west wall (`backX` = FRONT.x, the wall's
 *  outer face, which belongs to the cathedral zone). The door and the rose come from the layout contract. */
export interface FrontSpec { x: number; backX: number; doorW: number; doorH: number; roseY: number; roseR: number }
const SKIN = 0.35;
export const FRONT_DEFAULT: FrontSpec = { x: FRONT.x - SKIN, backX: FRONT.x, doorW: FRONT.doorHalfZ * 2, doorH: FRONT.doorH, roseY: FRONT.roseY, roseR: FRONT.roseR };

const UP = v3(0, 1, 0), WEST = v3(-1, 0, 0), ZAX = v3(0, 0, 1);
const STONE = "graveyard.ashlar", TRIM = "graveyard.trim", GLASS = "graveyard.glass", DARK = "graveyard.glassDark", IRON = "graveyard.iron", ROOF = "graveyard.roof";

/** Radius factor of a two-centred arch that rises `rise` over `span`. */
function sharpFor(span: number, rise: number): number { return (rise * rise + (span * span) / 4) / span / span; }

/** A draped standing figure (placeholder for the scanned statue): about `h` tall, facing -X, base at y = 0. */
export function figure(h: number): Geo {
  const body = lathe([[0.17 * h, 0], [0.16 * h, 0.05 * h], [0.13 * h, 0.3 * h], [0.135 * h, 0.55 * h], [0.15 * h, 0.72 * h], [0.11 * h, 0.8 * h], [0.05 * h, 0.83 * h]], 10);
  body.scale(1, 1, 1.25);
  const head = lathe([[0.001, 0.82 * h], [0.055 * h, 0.84 * h], [0.068 * h, 0.9 * h], [0.055 * h, 0.96 * h], [0.001, 0.985 * h]], 8);
  const arms = moved(lathe([[0.001, 0], [0.06 * h, 0.02 * h], [0.07 * h, 0.12 * h], [0.001, 0.2 * h]], 6), -0.12 * h, 0.5 * h, 0);
  return smoothNormals(merge([body, head, arms]), 70);
}

/** Crocket knobs along a straight rake from a to b (spacing in metres), leaning out along `out`. */
function crockets(a: THREE.Vector3, b: THREE.Vector3, size: number, spacing: number): Geo[] {
  const n = Math.max(1, Math.floor(a.distanceTo(b) / spacing)), list: Geo[] = [];
  const knob = lathe([[0.001, -size * 0.5], [size * 0.55, -size * 0.2], [size * 0.5, size * 0.3], [size * 0.2, size * 0.55], [0.001, size * 0.7]], 5);
  for (let i = 1; i <= n; i += 1) { const p = a.clone().lerp(b, (i - 0.5) / n); list.push(moved(knob, p.x, p.y + size * 0.4, p.z)); }
  return list;
}

/** A stone cross finial standing on (0, 0, 0), arms along Z. */
function crossFinial(h: number): Geo {
  const t = h * 0.09;
  return merge([bevelBlock(-t, t, 0, h, -t, t, 0.02), bevelBlock(-t, t, h * 0.58, h * 0.58 + t * 2, -h * 0.3, h * 0.3, 0.02), polyLathe([[t * 2.4, 0], [t * 2.4, h * 0.06], [t * 1.2, h * 0.16]], 4, Math.PI / 4)]);
}

/** Gable: a triangular wall between (z0, y0) and (z1, y0) with apex (zc, y1), `depth` thick, front face at x. */
function gableWall(x: number, z0: number, z1: number, y0: number, y1: number, depth: number, hole?: THREE.Path): Geo {
  const shape = new THREE.Shape([new THREE.Vector2(z0, y0), new THREE.Vector2(z1, y0), new THREE.Vector2((z0 + z1) / 2, y1)]);
  if (hole) shape.holes.push(hole);
  return wallShape(shape, depth, v3(x + depth, 0, 0), ZAX, 8);
}

/** Coping and crockets for the two rakes of a gable whose front face is at x. */
function gableTrim(x: number, z0: number, z1: number, y0: number, y1: number, size: number): Geo[] {
  const zc = (z0 + z1) / 2, out: Geo[] = [];
  for (const z of [z0, z1]) {
    const a = v3(x, y0, z), b = v3(x, y1, zc);
    out.push(stringCourse(MOULD.string.map(([p, q]) => [p * size * 2.2, q * size * 2.2] as V2), a, b, WEST));
    out.push(...crockets(v3(x - size * 0.5, y0, z), v3(x - size * 0.5, y1, zc), size, size * 3.2));
  }
  return out;
}

/** Dark leaded sheet filling a pointed opening (seen from outside), lying in the plane X = x, facing west. */
function darkLancet(x: number, zc: number, w: number, sill: number, spring: number, sharp: number, south = false): Geo {
  const pts: THREE.Vector2[] = [new THREE.Vector2(-w / 2, sill)];
  for (const [u, v] of pointedArch(w, sharp, 8)) pts.push(new THREE.Vector2(u, spring + v));
  pts.push(new THREE.Vector2(w / 2, sill));
  const g = clean(new THREE.ShapeGeometry(new THREE.Shape(pts), 1));
  // west-facing panel in the plane X = x centred on Z = zc; or (south) a south-facing one in the plane Z = zc centred on X = x
  g.applyMatrix4(south ? new THREE.Matrix4().makeBasis(v3(1, 0, 0), UP, ZAX).setPosition(v3(x, 0, zc)) : new THREE.Matrix4().makeBasis(ZAX, UP, WEST).setPosition(v3(x, 0, zc)));
  return uvBox(g);
}

/** Bar tracery of a pointed window without glass lights registered (blind / exterior-only windows). */
function blindTracery(kit: Kit, x: number, zc: number, w: number, sill: number, spring: number, sharp: number, lights: number, glass = true): void {
  const at = (z: number, y: number) => v3(x, y, zc + z), bars: Geo[] = [];
  const rise = archRise(w, sharp), lw = w / lights, subRise = archRise(lw, 1), subSpring = spring - subRise * 0.5;
  bars.push(sweep(MOULD.bar, archPath(at(0, spring), w - 0.1, sharp, WEST, 12, spring - sill), WEST));
  for (let i = 1; i < lights; i += 1) bars.push(sweep(MOULD.bar, [at(-w / 2 + i * lw, sill), at(-w / 2 + i * lw, subSpring + subRise * 0.25)], WEST));
  for (let i = 0; i < lights; i += 1) bars.push(sweep(MOULD.barThin, archPath(at(-w / 2 + (i + 0.5) * lw, subSpring), lw - 0.12, 1, WEST, 6), WEST));
  const r = Math.min(w * 0.24, rise * 0.36), cy = spring + rise * 0.36;
  bars.push(ring(MOULD.barThin, at(0, cy), r, WEST, 20));
  for (let k = 0; k < 4; k += 1) { const a = (k * Math.PI) / 2 + Math.PI / 4; bars.push(ring(MOULD.barThin, at(Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42), r * 0.4, WEST, 10)); }
  if (lights >= 4) for (const s of [-1, 1]) bars.push(ring(MOULD.barThin, at(s * w * 0.27, spring + rise * 0.08), r * 0.55, WEST, 12));
  kit.add(TRIM, bars, { uv: "keep", tess: 0 });
  if (glass) kit.add(GLASS, darkLancet(x + 0.2, zc, w, sill, spring, sharp), { uv: "keep", tess: 0 });
}

/** A statue niche on a pier face at X = x: recessed dark panel, colonnettes, gablet with crockets, corbel and figure. */
function niche(kit: Kit, x: number, zc: number, y: number, w: number, h: number, withFigure = true): void {
  const trim: Geo[] = [], spring = y + h * 0.62, rise = archRise(w, 1.1);
  kit.add("void", darkLancet(x - 0.02, zc, w, y, spring, 1.1), { uv: "keep", tess: 0 });
  trim.push(archMoulding(MOULD.roll.map(([a, b]) => [a * 0.7, b * 0.7] as V2), v3(x, spring, zc), w, 1.1, WEST, 8));
  for (const s of [-1, 1]) trim.push(moved(colonnette(0.09, y, spring, 8), x - 0.16, 0, zc + s * (w / 2 + 0.06)));
  // gablet over the niche
  const g0 = spring + rise * 0.55, g1 = spring + rise + w * 0.95, gw = w / 2 + 0.34;
  trim.push(gableWall(x - 0.34, zc - gw, zc + gw, g0, g1, 0.3));
  trim.push(...gableTrim(x - 0.34, zc - gw, zc + gw, g0, g1, 0.09));
  trim.push(moved(pinnacle(0.22, w * 0.7), x - 0.2, g1 - 0.05, zc));
  // corbel
  trim.push(moved(polyLathe([[0.05, -0.55], [0.2, -0.3], [0.34, -0.08], [0.36, 0], [0, 0]], 8), x - 0.3, y + 0.02, zc));
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
  if (withFigure) kit.add("graveyard.statue", moved(figure(Math.min(3.0, h * 0.74)), x - 0.32, y + 0.02, zc), { uv: "keep", tess: 0 });
}

/** A stepped buttress pier: stages [y0, y1, projection]; front niches at the given heights; pinnacle on top. */
function pier(kit: Kit, f: FrontSpec, zc: number, w: number, stages: readonly (readonly [number, number, number])[], niches: readonly (readonly [number, number])[], pin: readonly [number, number]): void {
  const stone: Geo[] = [], trim: Geo[] = [];
  stages.forEach(([y0, y1, out], i) => {
    const ww = w - i * 0.3;
    stone.push(bevelBlock(f.x - out, f.backX, y0, y1, zc - ww / 2, zc + ww / 2, 0.05));
    // moulded plinth or set-off at the foot of each stage, gablet at its head
    trim.push(stringCourse(MOULD.string, v3(f.x - out, y0 + (i === 0 ? 1.4 : 0.2), zc - ww / 2 - 0.02), v3(f.x - out, y0 + (i === 0 ? 1.4 : 0.2), zc + ww / 2 + 0.02), WEST));
    for (const s of [-1, 1]) trim.push(stringCourse(MOULD.string, v3(f.x - out, y0 + (i === 0 ? 1.4 : 0.2), zc + s * ww / 2), v3(f.x, y0 + (i === 0 ? 1.4 : 0.2), zc + s * ww / 2), v3(0, 0, s)));
    const next = stages[i + 1];
    if (next) {
      const gw = ww / 2;
      trim.push(gableWall(f.x - out, zc - gw, zc + gw, y1 - 0.1, y1 + ww * 0.75, out - next[2] + 0.2));
      trim.push(...gableTrim(f.x - out, zc - gw, zc + gw, y1 - 0.1, y1 + ww * 0.75, 0.12));
    }
    for (const [ny, nh] of niches) if (ny >= y0 && ny + nh <= y1 + 0.5) niche(kit, f.x - out, zc, ny, ww * 0.42, nh);
  });
  const last = stages[stages.length - 1];
  trim.push(moved(pinnacle(pin[0], pin[1]), f.x - last[2] / 2 - 0.4, last[1], zc));
  for (const s of [-1, 1]) trim.push(moved(pinnacle(pin[0] * 0.45, pin[1] * 0.5), f.x - last[2] + 0.3, last[1], zc + s * (w / 2 - 0.5)));
  kit.add(STONE, stone, { tess: 1.7 });
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
}

/** A recessed portal: `orders` stepped arches from `spanIn` at the wall to `spanOut` at the porch front. */
function portal(kit: Kit, f: FrontSpec, zc: number, o: { spanIn: number; spanOut: number; depth: number; spring: number; apexOut: number; half: number; eave: number; gable: number; doorH: number; orders: number; main: boolean; statues?: boolean }): void {
  const stone: Geo[] = [], trim: Geo[] = [], sharp = sharpFor(o.spanOut, o.apexOut - o.spring), slab = o.depth / o.orders;
  for (let k = 0; k < o.orders; k += 1) {
    const t = o.orders === 1 ? 1 : k / (o.orders - 1), span = o.spanIn + (o.spanOut - o.spanIn) * t, xFront = f.x - slab * (k + 1);
    const pts: THREE.Vector2[] = [new THREE.Vector2(-o.half, 0), new THREE.Vector2(-span / 2, 0)];
    for (const [u, v] of pointedArch(span, sharp, 14)) pts.push(new THREE.Vector2(u, o.spring + v));
    pts.push(new THREE.Vector2(span / 2, 0), new THREE.Vector2(o.half, 0), new THREE.Vector2(o.half, o.eave), new THREE.Vector2(0, o.gable), new THREE.Vector2(-o.half, o.eave));
    const clean2 = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-5);
    stone.push(wallShape(new THREE.Shape(clean2), slab, v3(xFront + slab, 0, zc), ZAX, 1));
    trim.push(archMoulding(k % 2 ? MOULD.roll : MOULD.order, v3(xFront, o.spring, zc), span + 0.04, sharp, WEST, 14));
    const r = o.main ? 0.15 : 0.11;
    for (const s of [-1, 1]) trim.push(moved(colonnette(r, 0.9, o.spring, 8), xFront - r * 0.4, 0, zc + s * (span / 2 + r * 0.9)));
    // jamb statues on corbels under little canopies, on every other order (tq)
    if (o.statues && k % 2 === 1) for (const s of [-1, 1]) {
      const zz = zc + s * (span / 2 + 0.42), fx = xFront - 0.25;
      trim.push(moved(polyLathe([[0.05, -0.5], [0.22, -0.25], [0.3, 0], [0, 0]], 8), fx, 1.9, zz), moved(pinnacle(0.55, 1.6), fx, 4.55, zz), bevelBlock(fx - 0.32, fx + 0.3, 4.35, 4.55, zz - 0.32, zz + 0.32, 0.03));
      kit.add("graveyard.statue", moved(figure(2.3), fx - 0.02, 1.92, zz), { uv: "keep", tess: 0 });
    }
  }
  // plinth of the jambs
  for (const s of [-1, 1]) stone.push(bevelBlock(f.x - o.depth - 0.25, f.x, 0, 0.9, zc + s * o.spanIn / 2, zc + s * (o.half + 0.0), 0.06));
  // tympanum with blind tracery, lintel, centre post and door leaves
  const riseIn = (o.spanIn * Math.sqrt(Math.max(0.01, sharp - 0.25)));
  const tymp: THREE.Vector2[] = [new THREE.Vector2(-o.spanIn / 2, o.doorH)];
  for (const [u, v] of pointedArch(o.spanIn, sharp, 12)) if (o.spring + v > o.doorH) tymp.push(new THREE.Vector2(u, o.spring + v));
  tymp.push(new THREE.Vector2(o.spanIn / 2, o.doorH));
  stone.push(wallShape(new THREE.Shape(tymp), 0.4, v3(f.x + 0.3, 0, zc), ZAX, 1));
  const tx = f.x - 0.4, apexIn = o.spring + riseIn;
  trim.push(bevelBlock(f.x - 0.75, f.x + 0.1, o.doorH - 0.02, o.doorH + 0.5, zc - o.spanIn / 2, zc + o.spanIn / 2, 0.05));
  if (o.main) {
    for (const s of [-1, 1]) trim.push(archMoulding(MOULD.barThin, v3(tx, o.doorH + 0.9, zc + s * o.spanIn * 0.25), o.spanIn * 0.42, 1, WEST, 8, 0.35));
    trim.push(ring(MOULD.bar, v3(tx, o.doorH + (apexIn - o.doorH) * 0.62, zc), (apexIn - o.doorH) * 0.2, WEST, 24));
    for (let k = 0; k < 3; k += 1) { const a = (k * Math.PI * 2) / 3 + Math.PI / 2, rr = (apexIn - o.doorH) * 0.2; trim.push(ring(MOULD.barThin, v3(tx, o.doorH + (apexIn - o.doorH) * 0.62 + Math.sin(a) * rr * 0.45, zc + Math.cos(a) * rr * 0.45), rr * 0.42, WEST, 12)); }
    trim.push(moved(colonnette(0.24, 0, o.doorH, 10), f.x - 0.45, 0, zc));
  } else trim.push(ring(MOULD.barThin, v3(tx, o.doorH + (apexIn - o.doorH) * 0.5, zc), (apexIn - o.doorH) * 0.26, WEST, 16));
  const post = o.main ? 0.26 : 0, leafW = o.spanIn / 2 - post, iron: Geo[] = [];
  for (const s of [-1, 1]) {
    const z0 = zc + s * post, z1 = zc + s * (post + leafW);
    // at night the south leaf of the main door stands open on the candle-lit nave (a glow panel until the interior is drawn)
    const ajar = NIGHT && o.main && s > 0;
    kit.add(ajar ? "graveyard.doorGlow" : "graveyard.door", block(f.x + (ajar ? 0.5 : 0.16), f.x + (ajar ? 0.56 : 0.3), 0, o.doorH, Math.min(z0, z1), Math.max(z0, z1)), { tess: 0, name: o.main ? "wyrdmark.facade.standIn" : undefined });
    if (ajar) { kit.add("graveyard.door", block(f.x - 2.6, f.x + 0.2, 0, o.doorH, z1 - 0.14, z1), { tess: 0 }); kit.lights.push({ position: [f.x - 1.6, 2.6, zc + s * (post + leafW * 0.5)], color: [1.0, 0.56, 0.24], sector: "facade", radius: 22 }); continue; }
    // iron lattice over the leaf
    const n = Math.max(3, Math.round(leafW / 0.42));
    for (let i = 0; i <= n; i += 1) iron.push(block(f.x + 0.09, f.x + 0.16, 0.1, o.doorH - 0.1, zc + s * (post + (leafW * i) / n) - 0.025, zc + s * (post + (leafW * i) / n) + 0.025));
    for (let y = 0.5; y < o.doorH; y += 0.62) iron.push(block(f.x + 0.07, f.x + 0.16, y, y + 0.05, Math.min(z0, z1), Math.max(z0, z1)));
  }
  kit.add(IRON, iron, { tess: 0 });
  // gable trim, rosette and finial
  const xg = f.x - o.depth;
  trim.push(...gableTrim(xg, zc - o.half, zc + o.half, o.eave, o.gable, o.main ? 0.2 : 0.13));
  const ry = o.apexOut + (o.gable - o.apexOut) * 0.3, rr = Math.min((o.gable - o.apexOut) * 0.24, o.half * 0.26);
  trim.push(ring(MOULD.order.map(([a, b]) => [a * 0.6, b * 0.6] as V2), v3(xg, ry, zc), rr, WEST, 24));
  for (let k = 0; k < 4; k += 1) { const a = (k * Math.PI) / 2 + Math.PI / 4; trim.push(ring(MOULD.barThin, v3(xg + 0.05, ry + Math.sin(a) * rr * 0.42, zc + Math.cos(a) * rr * 0.42), rr * 0.4, WEST, 10)); }
  trim.push(moved(crossFinial(o.main ? 3.2 : 1.8), xg + 0.25, o.gable - 0.1, zc));
  kit.add(STONE, stone, { tess: 1.7 });
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
}

/** The rose: moulded frame, hub, twelve radial bars with rounded petal heads, an outer ring of circles, dark glass. */
function rose(kit: Kit, f: FrontSpec, zc: number): void {
  const fat = 1.9, BAR = MOULD.bar.map(([a, b]) => [a * fat, b * fat] as V2), THIN = MOULD.barThin.map(([a, b]) => [a * fat, b * fat] as V2);
  const c = v3(f.x - 0.05, f.roseY, zc), R = f.roseR, bars: Geo[] = [], xb = f.x + 0.18, cb = v3(xb, f.roseY, zc);
  bars.push(ring(MOULD.order, c, R + 0.1, WEST, 56), ring(MOULD.roll, v3(f.x - 0.1, f.roseY, zc), R + 0.62, WEST, 56));
  const N = 12, r0 = R * 0.17, r1 = R * 0.66, rp = (Math.PI * r1) / N;
  bars.push(ring(BAR, cb, r0, WEST, 20), ring(THIN, cb, r0 * 0.5, WEST, 12), ring(BAR, cb, R - 0.08, WEST, 56), ring(THIN, cb, R * 0.42, WEST, 40));
  for (let k = 0; k < N; k += 1) {
    const a = (k / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), am = a + Math.PI / N;
    bars.push(sweep(BAR, [v3(xb, f.roseY + sa * r0, zc + ca * r0), v3(xb, f.roseY + sa * r1, zc + ca * r1)], WEST));
    // petal head: a half circle joining this bar to the next, bulging outwards
    const pc = v3(xb, f.roseY + Math.sin(am) * r1 * Math.cos(Math.PI / N), zc + Math.cos(am) * r1 * Math.cos(Math.PI / N)), head: THREE.Vector3[] = [];
    const er = v3(0, Math.sin(am), Math.cos(am)), et = v3(0, Math.cos(am), -Math.sin(am));
    for (let i = 0; i <= 8; i += 1) { const t = (i / 8) * Math.PI; head.push(pc.clone().addScaledVector(et, -Math.cos(t) * rp * 0.985).addScaledVector(er, Math.sin(t) * rp)); }
    bars.push(sweep(THIN, head, WEST));
    // outer ring of circles between the petal heads, and small trefoil eyes in the heads
    const ro = (r1 * Math.cos(Math.PI / N) + rp + R) / 2;
    bars.push(ring(THIN, v3(xb, f.roseY + sa * (R * 0.87), zc + ca * (R * 0.87)), R * 0.105, WEST, 12));
    bars.push(ring(THIN, v3(xb, f.roseY + Math.sin(am) * ro * 0.985, zc + Math.cos(am) * ro * 0.985), R * 0.06, WEST, 8));
  }
  if (TQ) {
    // a larger petalled rose: an outer band of 24 cusped petals round the glazed circle, in a deep moulded frame
    const BIG = MOULD.order.map(([a, b]) => [a * 1.7, b * 1.7] as V2), Ro = R + 1.85, M = 24, rb = (R + 0.7 + Ro) / 2, pr = (Math.PI * rb) / M;
    bars.push(ring(BIG, v3(f.x - 0.35, f.roseY, zc), Ro, WEST, 72), ring(MOULD.roll, v3(f.x - 0.2, f.roseY, zc), R + 0.72, WEST, 64));
    for (let k = 0; k < M; k += 1) {
      const a = ((k + 0.5) / M) * Math.PI * 2, er = v3(0, Math.sin(a), Math.cos(a)), et = v3(0, Math.cos(a), -Math.sin(a)), pc = v3(f.x - 0.12, f.roseY, zc).addScaledVector(er, R + 0.72), pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i += 1) { const t = (i / 8) * Math.PI; pts.push(pc.clone().addScaledVector(et, -Math.cos(t) * pr * 0.96).addScaledVector(er, Math.sin(t) * (Ro - R - 0.85))); }
      bars.push(sweep(THIN, pts, WEST));
    }
    // the deep recess behind the petals reads as shadow
    const band = new THREE.RingGeometry(R + 0.7, Ro - 0.05, 72, 1);
    band.applyMatrix4(new THREE.Matrix4().makeBasis(ZAX, UP, WEST).setPosition(v3(f.x - 0.03, f.roseY, zc)));
    kit.add("void", uvBox(clean(band)), { uv: "keep", tess: 0 });
  }
  kit.add(TRIM, bars, { uv: "keep", tess: 0 });
  const g = clean(new THREE.CircleGeometry(R, 48));
  g.applyMatrix4(new THREE.Matrix4().makeBasis(ZAX, UP, WEST).setPosition(v3(xb + 0.12, f.roseY, zc)));
  kit.add(GLASS, uvBox(g), { uv: "keep", tess: 0, name: "wyrdmark.facade.standIn" });
}

/** Openwork parapet: plinth, pointed arcade of small openings, moulded rail. Runs along Z at X = x. */
function parapet(kit: Kit, x: number, z0: number, z1: number, y: number, h = 1.3): void {
  const trim: Geo[] = [bevelBlock(x - 0.22, x + 0.22, y, y + 0.16, z0, z1, 0.03), bevelBlock(x - 0.26, x + 0.26, y + h - 0.16, y + h, z0, z1, 0.04)];
  const n = Math.max(2, Math.round((z1 - z0) / 0.62)), step = (z1 - z0) / n;
  for (let i = 0; i <= n; i += 1) trim.push(block(x - 0.09, x + 0.09, y + 0.16, y + h - 0.16, z0 + i * step - 0.07, z0 + i * step + 0.07));
  for (let i = 0; i < n; i += 1) trim.push(archMoulding(MOULD.barThin, v3(x, y + h * 0.55, z0 + (i + 0.5) * step), step - 0.14, 1, WEST, 4));
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
}

/** Octagonal turret with lancet panels, gablets and a crocketed spirelet. */
function turret(kit: Kit, x: number, z: number, y0: number, bodyTop: number, apex: number, r: number): void {
  const trim: Geo[] = [], stone: Geo[] = [];
  stone.push(moved(polyLathe([[r, y0], [r, bodyTop], [r * 1.12, bodyTop + 0.25], [r * 1.12, bodyTop + 0.6]], 8), x, 0, z));
  const spire: V2[] = [[r * 1.02, bodyTop + 0.6], [r * 0.12, apex - 1.2], [r * 0.2, apex - 1.0], [r * 0.2, apex - 0.8], [0.001, apex]];
  stone.push(moved(polyLathe(spire, 8), x, 0, z));
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4, ca = Math.cos(a), sa = Math.sin(a), n = v3(ca, 0, sa), fx = x + ca * r * 0.925, fz = z + sa * r * 0.925;
    const w = r * 0.42, sill = y0 + (bodyTop - y0) * 0.3, spring = bodyTop - 2.2;
    trim.push(archMoulding(MOULD.barThin, v3(fx, spring, fz), w, 1.3, n, 6, spring - sill));
    // corner pinnacle and crockets up the spire arrises
    const b = a + Math.PI / 8, px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r;
    trim.push(moved(pinnacle(r * 0.22, r * 1.1), px, bodyTop + 0.5, pz));
    trim.push(...crockets(v3(x + Math.cos(b) * r * 1.02, bodyTop + 0.9, z + Math.sin(b) * r * 1.02), v3(x + Math.cos(b) * r * 0.14, apex - 1.3, z + Math.sin(b) * r * 0.14), r * 0.09, 1.5));
    // gablet over each face
    const g = gableWall(0, -w * 0.75, w * 0.75, 0, w * 1.5, 0.18);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(n.clone().negate(), UP, v3(sa, 0, -ca)).setPosition(v3(fx + ca * 0.12, bodyTop - 0.5, fz + sa * 0.12)));
    trim.push(g);
  }
  kit.add(STONE, stone);
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
}

/** Slate roof with a ridge along `axis` ("x" or "z"): eaves at y0, ridge at y1. */
function roof(kit: Kit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, axis: "x" | "z", gables = true): void {
  if (axis === "z") {
    const xc = (x0 + x1) / 2;
    const tri = new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(xc, y1)]);
    const g = new THREE.ExtrudeGeometry(tri, { depth: z1 - z0, bevelEnabled: false });
    g.translate(0, 0, z0); kit.add(ROOF, uvBox(clean(g)));
    const cres: Geo[] = [];
    for (let z = z0 + 0.3; z < z1; z += 0.55) cres.push(moved(lathe([[0.05, 0], [0.03, 0.3], [0.09, 0.42], [0.001, 0.62]], 4), xc, y1, z));
    kit.add(IRON, cres, { uv: "keep", tess: 0 });
  } else {
    const zc = (z0 + z1) / 2, tri = new THREE.Shape([new THREE.Vector2(-z1, y0), new THREE.Vector2(-z0, y0), new THREE.Vector2(-zc, y1)]);
    const g = new THREE.ExtrudeGeometry(tri, { depth: x1 - x0, bevelEnabled: false });
    g.rotateY(Math.PI / 2); g.translate(x0, 0, 0); kit.add(ROOF, uvBox(clean(g)));
  }
  void gables;
}

/** A square spired tower seen from the south-west: clasping buttresses stepping back on its west and south faces,
 *  string courses, a blind lancet per stage, paired belfry openings with louvres, a corbelled cornice with corner
 *  pinnacles, then an octagonal belfry lantern and a crocketed spire (turret). */
function squareTower(kit: Kit, x0: number, x1: number, z0: number, z1: number, y0: number, top: number, apex: number): void {
  const stone: Geo[] = [bevelBlock(x0, x1, y0, top, z0, z1, 0.06)], trim: Geo[] = [], dark: Geo[] = [], voids: Geo[] = [], iron: Geo[] = [];
  const SOUTH = v3(0, 0, 1), stages = 3, sh = (top - y0) / stages, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  for (let j = 0; j < stages; j += 1) {
    const a = y0 + j * sh, b = a + sh - (j === stages - 1 ? 0 : 0.6), p = 1.5 - 0.45 * j;
    // clasping buttresses at the two outer corners, on both faces, with a sloped set-off
    for (const zz of [z0 + 0.6, z1 - 0.6]) stone.push(bevelBlock(x0 - p, x0, a, b, zz - 0.6, zz + 0.6, 0.04));
    for (const xx of [x0 + 0.6, x1 - 0.6]) stone.push(bevelBlock(xx - 0.6, xx + 0.6, a, b, z1, z1 + p, 0.04));
    trim.push(stringCourse(MOULD.string, v3(x0, a + sh - 0.3, z0), v3(x0, a + sh - 0.3, z1), WEST), stringCourse(MOULD.string, v3(x0, a + sh - 0.3, z1), v3(x1, a + sh - 0.3, z1), SOUTH));
    if (j < stages - 1) {
      // one tall blind lancet per face
      const lw = Math.min(w, d) * 0.28, sill = a + sh * 0.25, spring = a + sh * 0.72;
      dark.push(darkLancet(x0 - 0.03, zc, lw, sill, spring, 1.2), darkLancet(xc, z1 + 0.03, lw, sill, spring, 1.2, true));
      trim.push(archMoulding(MOULD.order, v3(x0, spring, zc), lw + 0.3, 1.2, WEST, 8, spring - sill), archMoulding(MOULD.order, v3(xc, spring, z1), lw + 0.3, 1.2, SOUTH, 8, spring - sill));
    } else {
      // belfry: paired openings with louvres on each face
      const bw = Math.min(w, d) * 0.22, sill = a + sh * 0.18, spring = a + sh * 0.7;
      for (const q of [-1, 1]) {
        voids.push(darkLancet(x0 - 0.02, zc + q * bw * 0.75, bw, sill, spring, 1.15), darkLancet(xc + q * bw * 0.75, z1 + 0.02, bw, sill, spring, 1.15, true));
        trim.push(archMoulding(MOULD.roll, v3(x0, spring, zc + q * bw * 0.75), bw + 0.1, 1.15, WEST, 6, spring - sill), archMoulding(MOULD.roll, v3(xc + q * bw * 0.75, spring, z1), bw + 0.1, 1.15, SOUTH, 6, spring - sill));
        for (let y = sill + 0.5; y < spring; y += 0.55) iron.push(block(x0 - 0.12, x0 - 0.04, y, y + 0.08, zc + q * bw * 0.75 - bw / 2, zc + q * bw * 0.75 + bw / 2), block(xc + q * bw * 0.75 - bw / 2, xc + q * bw * 0.75 + bw / 2, y, y + 0.08, z1 + 0.04, z1 + 0.12));
      }
      trim.push(archMoulding(MOULD.order, v3(x0, spring, zc), bw * 2.5, 1.0, WEST, 10, spring - sill), archMoulding(MOULD.order, v3(xc, spring, z1), bw * 2.5, 1.0, SOUTH, 10, spring - sill));
    }
  }
  // corbelled cornice, corner pinnacles, belfry lantern and spire
  stone.push(bevelBlock(x0 - 0.45, x1 + 0.45, top - 0.2, top + 0.5, z0 - 0.45, z1 + 0.45, 0.05));
  for (let k = 0; k < 6; k += 1) { const t = (k + 0.5) / 6; trim.push(bevelBlock(x0 - 0.45, x0, top - 0.75, top - 0.2, z0 + t * d - 0.15, z0 + t * d + 0.15, 0.02), bevelBlock(x0 + t * w - 0.15, x0 + t * w + 0.15, top - 0.75, top - 0.2, z1, z1 + 0.45, 0.02)); }
  for (const [px, pz] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) trim.push(moved(pinnacle(1.0, 6.5), px, top + 0.5, pz));
  kit.add(STONE, stone, { tess: 1.7 });
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
  kit.add(DARK, dark, { uv: "keep", tess: 0 });
  kit.add("void", voids, { uv: "keep", tess: 0 });
  kit.add(IRON, iron, { tess: 0 });
  turret(kit, xc, zc, top + 0.5, top + 0.5 + Math.min(w, d) * 1.25, apex, Math.min(w, d) * 0.36);
}

/** tq: the south end of the screen. The front stops at the south side bay; a spired tower stands where the outer pier
 *  was, the south aisle's west end steps back beside it, a second spired tower rises from the flank behind, and a
 *  transept gable stands over the aisle further east. East of X = -37 nothing touches |Z| 29..31 below the aisle eaves. */
function southFlank(kit: Kit, f: FrontSpec, side1: number): void {
  // tower A on the front plane, where the outer pier stood
  squareTower(kit, f.x - 3.6, f.backX + 1.5, side1, side1 + 6.4, 0, 28, 53);
  // the aisle's west end between tower A and the flank, its lean-to gable, a blind window, the corner buttress
  const stone: Geo[] = [], trim: Geo[] = [], dark: Geo[] = [], z0 = side1 + 6.4, z1 = 29.05, zc = (z0 + z1) / 2;
  stone.push(block(f.x - 0.25, f.backX, 0, 24.6, z0, z1), wallShape(new THREE.Shape([new THREE.Vector2(z0, 24.5), new THREE.Vector2(z1, 24.5), new THREE.Vector2(z1, 25.4), new THREE.Vector2(z0, 28.2)]), 0.6, v3(f.x - 0.25, 0, 0), ZAX, 1));
  dark.push(darkLancet(f.x - 0.28, zc, 1.7, 6.5, 13.4, 1.2));
  trim.push(archMoulding(MOULD.order, v3(f.x - 0.25, 13.4, zc), 2.0, 1.2, WEST, 8, 6.9), stringCourse(MOULD.string, v3(f.x - 0.25, 4.4, z0), v3(f.x - 0.25, 4.4, z1), WEST), stringCourse(MOULD.string, v3(f.x - 0.25, 22.6, z0), v3(f.x - 0.25, 22.6, z1), WEST));
  stone.push(bevelBlock(f.x - 2.6, f.x - 0.2, 0, 14, z1 - 1.0, z1 + 1.6, 0.05), bevelBlock(f.x - 1.9, f.x - 0.2, 14, 23.5, z1 - 0.8, z1 + 1.2, 0.05));
  trim.push(moved(pinnacle(1.3, 7.5), f.x - 1.05, 23.5, z1 + 0.2));
  // tower B behind on the flank, rising from the aisle roof (its foot is hidden by the aisle wall and roof)
  squareTower(kit, -21.2, -14.2, 20.9, 27.4, 18, 35, 61);
  // the south transept: walls and gable over the aisle (above the aisle eaves), slate roof, a tall window, pinnacles
  const tx0 = -1, tx1 = 10, txc = (tx0 + tx1) / 2, eave = 45, ridge = 56.5;
  stone.push(wallShape(new THREE.Shape([new THREE.Vector2(tx0, 24.6), new THREE.Vector2(tx1, 24.6), new THREE.Vector2(tx1, eave), new THREE.Vector2(txc, ridge), new THREE.Vector2(tx0, eave)]), 29.0 - 17.4, v3(0, 0, 17.4), v3(1, 0, 0), 1));
  roof(kit, tx0 - 0.5, tx1 + 0.5, 6, 29.5, eave, ridge + 0.6, "z");
  dark.push(darkLancet(txc, 29.04, 4.4, 28.5, 38.5, 1.1, true));
  trim.push(archMoulding(MOULD.order, v3(txc, 38.5, 29.0), 4.9, 1.1, v3(0, 0, 1), 12, 10), archMoulding(MOULD.roll, v3(txc, 38.5, 29.1), 5.6, 1.1, v3(0, 0, 1), 12, 10));
  for (const [a, b] of [[tx0, txc], [tx1, txc]]) trim.push(stringCourse(MOULD.string.map(([p, q]) => [p * 2, q * 2] as V2), v3(a, eave, 29.05), v3(b, ridge, 29.05), v3(0, 0, 1)), ...crockets(v3(a, eave + 0.3, 29.3), v3(b, ridge + 0.3, 29.3), 0.24, 1.1));
  for (const x of [tx0, tx1]) { stone.push(bevelBlock(x - 0.8, x + 0.8, 24.6, eave + 1, 28.0, 29.0, 0.04)); trim.push(moved(pinnacle(1.6, 9), x, eave + 1, 28.6)); }
  trim.push(moved(crossFinial(2.4), txc, ridge - 0.1, 29.0, Math.PI / 2));
  kit.add(STONE, stone, { tess: 1.7 });
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
  kit.add(DARK, dark, { uv: "keep", tess: 0 });
}

/** Build the whole west front into the kit (sector "facade"). */
export function buildWestFront(kit: Kit, f: FrontSpec = FRONT_DEFAULT): void {
  kit.sector = "facade";
  const stone: Geo[] = [], trim: Geo[] = [];
  const HALF_C = 6.6, PIER_W = 3.2, PIER_Z = HALF_C + PIER_W / 2, SIDE0 = HALF_C + PIER_W, SIDE1 = 19.0, P2 = SIDE1 + PIER_W / 2, OUT0 = SIDE1 + PIER_W, OUT1 = 31.4, P3 = OUT1 + 1.6;
  const TOP = 48, GABLE = 57.5;

  // ---- central bay wall with the door, the lancet gallery and the rose cut through it
  const lancets = 6, lw = 1.25, lstep = (HALF_C * 2 - 0.9) / lancets, lSill = 28.6, lSpring = 31.6;
  const central = new THREE.Shape([new THREE.Vector2(-HALF_C, 0), new THREE.Vector2(HALF_C, 0), new THREE.Vector2(HALF_C, TOP), new THREE.Vector2(-HALF_C, TOP)]);
  const door = new THREE.Path([new THREE.Vector2(-f.doorW / 2, 0.001), new THREE.Vector2(-f.doorW / 2, f.doorH), new THREE.Vector2(f.doorW / 2, f.doorH), new THREE.Vector2(f.doorW / 2, 0.001)]);
  central.holes.push(door);
  const circle = new THREE.Path(); circle.absarc(0, f.roseY, f.roseR, 0, Math.PI * 2, true); central.holes.push(circle);
  for (let i = 0; i < lancets; i += 1) {
    const zc = -HALF_C + 0.45 + (i + 0.5) * lstep, pts: THREE.Vector2[] = [new THREE.Vector2(zc - lw / 2, lSill)];
    for (const [u, v] of pointedArch(lw, 1.15, 6)) pts.push(new THREE.Vector2(zc + u, lSpring + v));
    pts.push(new THREE.Vector2(zc + lw / 2, lSill));
    central.holes.push(new THREE.Path(pts.reverse()));
    trim.push(archMoulding(MOULD.barThin, v3(f.x, lSpring, zc), lw + 0.1, 1.15, WEST, 6, lSpring - lSill));
    trim.push(moved(colonnette(0.1, lSill, lSpring, 8), f.x - 0.14, 0, zc - lstep / 2), moved(colonnette(0.1, lSill, lSpring, 8), f.x - 0.14, 0, zc + lstep / 2));
    kit.add(TQ ? DARK : GLASS, darkLancet(f.x + 0.3, zc, lw + 0.2, lSill - 0.1, lSpring, 1.15), { uv: "keep", tess: 0 });
  }
  stone.push(wallShape(central, f.backX - f.x, v3(f.backX, 0, 0), ZAX, 24));
  trim.push(stringCourse(MOULD.string, v3(f.x, lSill - 0.5, -HALF_C), v3(f.x, lSill - 0.5, HALF_C), WEST));
  trim.push(stringCourse(MOULD.string, v3(f.x, lSpring + 1.9, -HALF_C), v3(f.x, lSpring + 1.9, HALF_C), WEST));
  rose(kit, f, 0);
  portal(kit, f, 0, TQ ? { spanIn: f.doorW, spanOut: 11.9, depth: 5.2, spring: 8.0, apexOut: 18.6, half: HALF_C, eave: 18.4, gable: 29.6, doorH: f.doorH, orders: 8, main: true, statues: true } : { spanIn: f.doorW, spanOut: 11.6, depth: 3.0, spring: 8.4, apexOut: 18, half: HALF_C, eave: 19.2, gable: 28.3, doorH: f.doorH, orders: 6, main: true });

  // ---- corbel table, balustrade and the main gable
  trim.push(stringCourse(MOULD.string.map(([a, b]) => [a * 2.4, b * 2.4] as V2), v3(f.x, TOP - 0.9, -HALF_C), v3(f.x, TOP - 0.9, HALF_C), WEST));
  for (let z = -HALF_C + 0.4; z < HALF_C; z += 0.8) trim.push(bevelBlock(f.x - 0.5, f.x, TOP - 1.5, TOP - 1.0, z - 0.14, z + 0.14, 0.03));
  parapet(kit, f.x - 0.25, -HALF_C, HALF_C, TOP - 0.6, 1.5);
  const gw: THREE.Path = (() => { const w = 3.0, sill = TOP + 1.7, spring = TOP + 3.9, pts: THREE.Vector2[] = [new THREE.Vector2(-w / 2, sill)]; for (const [u, v] of pointedArch(w, 1, 8)) pts.push(new THREE.Vector2(u, spring + v)); pts.push(new THREE.Vector2(w / 2, sill)); return new THREE.Path(pts.reverse()); })();
  stone.push(gableWall(f.x + 0.2, -HALF_C - 0.6, HALF_C + 0.6, TOP, GABLE, 1.4, gw));
  trim.push(...gableTrim(f.x + 0.2, -HALF_C - 0.6, HALF_C + 0.6, TOP, GABLE, 0.24));
  blindTracery(kit, f.x + 0.75, 0, 3.0, TOP + 1.7, TOP + 3.9, 1, 2);
  trim.push(moved(crossFinial(3.4), f.x + 0.9, GABLE - 0.2, 0));

  // ---- buttress piers
  for (const s of [-1, 1]) {
    pier(kit, f, s * PIER_Z, PIER_W, [[0, 21, 4.0], [21, 35, 3.2], [35, 49, 2.4]], [[10.4, 4.2], [16.4, 4.2], [37.2, 4.6]], [1.4, 8]);
    turret(kit, f.x - 1.5, s * PIER_Z, 48.6, 56, 73, 1.85);
    if (TQ && s > 0) { southFlank(kit, f, SIDE1); continue; }
    pier(kit, f, s * P2, PIER_W, [[0, 22, 3.0], [22, 34, 2.4], [34, 44, 1.8]], [[17.4, 4.2]], [3.0, 20]);
    pier(kit, f, s * P3, PIER_W, [[0, 20, 2.4], [20, 36, 1.8]], [[8, 4]], [2.7, 18]);
  }

  // ---- side bays: side portal, gallery, lancet arcade under a blind arch, second gallery, upper blind arch
  for (const s of [-1, 1]) {
    const zc = s * (SIDE0 + SIDE1) / 2, half = (SIDE1 - SIDE0) / 2, z0 = zc - half, z1 = zc + half;
    stone.push(block(f.x, f.backX, 0, 46, z0, z1));
    portal(kit, { ...f, doorW: 3.4, doorH: 5.6 }, zc, { spanIn: 3.4, spanOut: 5.8, depth: 1.6, spring: 5.4, apexOut: 10.2, half: half, eave: 11.4, gable: 17.2, doorH: 5.6, orders: 3, main: false });
    parapet(kit, f.x - 0.3, z0, z1, 22.2, 1.3);
    trim.push(stringCourse(MOULD.string.map(([a, b]) => [a * 1.8, b * 1.8] as V2), v3(f.x, 22.1, z0), v3(f.x, 22.1, z1), WEST));
    // lancet arcade
    const n = 5, st = (half * 2 - 1.0) / n;
    for (let i = 0; i < n; i += 1) {
      const z = z0 + 0.5 + (i + 0.5) * st;
      trim.push(archMoulding(MOULD.barThin, v3(f.x - 0.02, 29.2, z), st - 0.26, 1.2, WEST, 6, 4.5));
      if (i > 0) trim.push(moved(colonnette(0.11, 24.7, 29.2, 8), f.x - 0.18, 0, z - st / 2));
    }
    const sp1 = sharpFor(half * 2 - 0.6, 5.3);
    trim.push(archMoulding(MOULD.order, v3(f.x, 30.4, zc), half * 2 - 0.6, sp1, WEST, 14, 5.9), archMoulding(MOULD.roll, v3(f.x - 0.2, 30.4, zc), half * 2 - 0.1, sp1, WEST, 14, 5.9));
    trim.push(ring(MOULD.barThin, v3(f.x - 0.05, 33.2, zc), 1.25, WEST, 20));
    parapet(kit, f.x - 0.3, z0, z1, 36.4, 1.3);
    const sp2 = sharpFor(half * 2 - 0.6, 6.0);
    trim.push(archMoulding(MOULD.order, v3(f.x, 39.2, zc), half * 2 - 0.6, sp2, WEST, 14, 1.4));
    blindTracery(kit, f.x - 0.1, zc, half * 2 - 1.2, 37.8, 39.2, sp2, 3, false);
    for (const q of [0.33, 0.66]) trim.push(moved(pinnacle(1.5, 9), f.x - 0.3, 47.2 - 2.6 * q, s * (SIDE0 + (SIDE1 - SIDE0) * q)));
    // raking coping from the major pier down to the outer pier, with crockets
    const a = v3(f.x - 0.2, 47.2, s * SIDE0), b = v3(f.x - 0.2, 44.6, s * SIDE1);
    trim.push(stringCourse(MOULD.string.map(([p, q]) => [p * 2.6, q * 2.6] as V2), a, b, WEST), ...crockets(v3(a.x - 0.3, a.y, a.z), v3(b.x - 0.3, b.y, b.z), 0.2, 0.9));
    for (const [y0, rise] of [[30.5, 6.5], [38.5, 7.5]] as const) trim.push(sweep(MOULD.ribBig.map(([p, q]) => [p * 1.5, q * 1.5] as V2), Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * (Math.PI / 2); return v3(f.x - 1.9, y0 + Math.sin(t) * rise, s * (SIDE1 + 0.4 - (1 - Math.cos(t)) * (SIDE1 - SIDE0 + 0.8))); }), WEST));
    stone.push(prism([[f.x, s * SIDE0], [f.backX, s * SIDE0], [f.backX, s * SIDE1], [f.x, s * SIDE1]].map(([p, q]) => [p, q] as V2), 44.4, 46));
  }

  // ---- tiers of NARROW lit lancets left and right of the rose (kept after g4-ab-1-lancets won; the fuller massing had lost
  // the side bays' wide lit arcade groups). Per side: five slim lights in the arcade bays, a pair flanking the roundel
  // under the big blind arch, and two slits on the main buttress pier beside the rose. One separate mesh without baked
  // light (gi: false), so every baked mesh keeps its bake; it shows only by its own glow.
  {
    const lit: Geo[] = [], dark: Geo[] = [];
    for (const s of [-1, 1]) {
      const zc = s * (SIDE0 + SIDE1) / 2, half = (SIDE1 - SIDE0) / 2, n = 5, st = (half * 2 - 1.0) / n;
      // tq: the five-light arcade group reads as one wide lit window: dark glass, taller (a lancet tier)
      for (let i = 0; i < n; i += 1) (TQ ? dark : lit).push(TQ ? darkLancet(f.x - 0.05, zc - half + 0.5 + (i + 0.5) * st, 0.62, 24.8, 28.6, 1.3) : darkLancet(f.x - 0.05, zc - half + 0.5 + (i + 0.5) * st, 0.56, 25.0, 28.3, 1.3));
      for (const q of [-1, 1]) lit.push(darkLancet(f.x - 0.06, zc + q * 2.45, 0.5, 31.0, 34.0, 1.3));
      for (const q of [-1, 1]) lit.push(darkLancet(f.x - 3.24, s * PIER_Z + q * 0.6, 0.44, 24.2, 30.2, 1.3));
    }
    kit.add(GLASS, lit, { uv: "keep", tess: 0, name: "graveyard.litLancets", userData: { gi: false } });
    if (dark.length) kit.add(DARK, dark, { uv: "keep", tess: 0 });
  }

  // ---- outer bays: large window, blind paired lancets, parapet, turret behind
  for (const s of [-1, 1]) {
    if (TQ && s > 0) continue;
    const zc = s * (OUT0 + OUT1) / 2, half = (OUT1 - OUT0) / 2, z0 = zc - half, z1 = zc + half;
    stone.push(block(f.x, f.backX, 0, 36, z0, z1));
    blindTracery(kit, f.x - 0.05, zc, 5.2, 5.2, 15.6, 1, 4);
    trim.push(archMoulding(MOULD.order, v3(f.x, 15.6, zc), 5.5, 1, WEST, 12, 10.4));
    trim.push(stringCourse(MOULD.string.map(([a, b]) => [a * 1.8, b * 1.8] as V2), v3(f.x, 4.4, z0), v3(f.x, 4.4, z1), WEST), stringCourse(MOULD.string.map(([a, b]) => [a * 1.8, b * 1.8] as V2), v3(f.x, 22.6, z0), v3(f.x, 22.6, z1), WEST));
    for (const q of [-1, 1]) { blindTracery(kit, f.x - 0.05, zc + q * 2.2, 2.4, 24.4, 30.6, 1.2, 2); }
    parapet(kit, f.x - 0.3, z0, z1, 36, 1.3);
    turret(kit, f.x + 5.2, zc + s * 0.4, 30, 42, s > 0 ? 67 : 62, 3.3);
  }

  {   // fuller massing (kept after g3-ab-5-mass won)
    // lower stepped bays north of the front, descending away from it: gabled fronts, a window each, spired buttresses
    let z1 = -(P3 + 1.6), hPrev = 36;
    ([[10.5, 31, 49], [10, 23, 39], [8.5, 15.5, 29]] as const).forEach(([w, h, sp], i) => {
      const z0 = z1 - w, zc = (z0 + z1) / 2, set = TQ ? [1.2, 3.4, 5.6][i] : 0, fx = f.x + 0.4 + set, ff = { ...f, x: f.x + set };
      stone.push(block(fx, f.backX + (TQ ? 16 : 5.5), 0, h, z0, z1), gableWall(fx, z0, z1, h, h + w * 0.55, 0.9));
      trim.push(...gableTrim(fx, z0, z1, h, h + w * 0.55, 0.16), archMoulding(MOULD.order, v3(fx, h * 0.62, zc), w * 0.42 + 0.3, 1, WEST, 10, h * 0.4), moved(crossFinial(1.8), fx + 0.4, h + w * 0.55 - 0.1, zc));
      blindTracery(kit, fx - 0.05, zc, w * 0.42, h * 0.22, h * 0.62, 1, 2);
      pier(kit, ff, z0, 2.4, [[0, h * 0.62, 2.2], [h * 0.62, h + 1, 1.5]], [], [2.3, sp - h - 1]);
      if (TQ) {
        // its own pitched slate roof running back east, and flying buttresses from a pier on its roof to the taller bay south of it
        roof(kit, fx + 0.6, f.backX + 16, z0 - 0.3, z1 + 0.3, h, h + w * 0.55, "x");
        const fl: Geo[] = [];
        if (i > 0) for (const xq of [fx + 5.5, fx + 11.5]) {
          const pz = z1 - 2.6, top = hPrev - 2.5, y0 = h + 1.2;
          stone.push(bevelBlock(xq - 0.7, xq + 0.7, h - 2, h + w * 0.55 + 3.5, pz - 0.8, pz + 0.8, 0.05));
          fl.push(moved(pinnacle(1.5, 5.5), xq, h + w * 0.55 + 3.5, pz));
          fl.push(sweep(MOULD.ribBig.map(([p, q]) => [p * 1.3, q * 1.3] as V2), Array.from({ length: 9 }, (_, j) => { const t = (j / 8) * (Math.PI / 2); return v3(xq, y0 + Math.sin(t) * (top - y0), pz + 0.8 + (1 - Math.cos(t)) * (z1 - pz - 0.6)); }), v3(1, 0, 0)));
        }
        trim.push(...fl);
      }
      z1 = z0; hPrev = h;
    });
  }
  kit.add(STONE, stone, { tess: 1.7 });
  kit.add(TRIM, trim, { uv: "keep", tess: 0 });
}
