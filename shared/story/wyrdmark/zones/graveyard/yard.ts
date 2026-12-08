// SPDX-License-Identifier: MIT
// The burial grounds: terrain, the procession road, the terrace and its retaining wall with the breach, tombs,
// markers, monuments, the mausoleum, the free-standing arch, boundary walls, bare trees and the distant towers.
// Positions come from plan.ts (the ext_hero fit). The west front itself is westfront.ts.

import * as THREE from "three";
import { FLANK_Z, NAVE, UNDER, YARD } from "../../layout";
import { bevelBlock, block, clean, floorGrid, lathe, merge, moved, polyLathe, smoothNormals, sweep, uvBox, v3, wallShape } from "../../geo";
import type { Geo, V2 } from "../../geo";
import { MOULD, archMoulding, archedWallShape, ironRail, pinnacle } from "../../gothic";
import type { Kit } from "../../kit";
import { Rng, fbm2 } from "../../rng";
import { tombChest } from "../../monuments";
import { BREACH_Z, G3, HERO, MOON_DIR, NIGHT, NIGHT_LIGHT, PLACE, PUDDLES, ROAD_HALF, ROAD_TORN_X, X0, Z0, Z1, at, flag, heroDS, puddleY, roadZ, yardHeight } from "./plan";

const X = v3(1, 0, 0), Z = v3(0, 0, 1), UP = v3(0, 1, 0);
const HALF = FLANK_Z;
const ASHLAR = "graveyard.ashlar", TRIM = "graveyard.trim", TOMB = "graveyard.tomb", WALL = "graveyard.wall";
/** Names of the graveyard objects the script needs. */
export const GRAVEYARD_NAMED = { graveMound: "graveyard.graveMound", road: "graveyard.road", markerRow: "graveyard.markerRow", nearestTomb: "graveyard.nearestTomb", arch: "graveyard.arch", breachWall: "graveyard.breachWall" } as const;
const NAMED = GRAVEYARD_NAMED;
/** Solid footprints [x, z, radius] of the tombs, markers and monuments, filled by the build: the ground fog's wind
 *  sheds eddies round them. */
export const FOOTPRINTS: [number, number, number][] = [];

/** Roofs, buttresses and flying buttresses along the flanks, and the apse cap. */
function flanks(kit: Kit): void {
  kit.sector = "facade";
  const zc = NAVE.pierZ + 0.6, x0 = NAVE.westOut + 0.2, x1 = NAVE.apseX;
  for (const side of [-1, 1]) {
    // nave roof: one pitch per side, hipped at the west end so no open gable shows above the screen facade
    const e = zc + 0.6, hipX = x0 + 9, tri = (p: THREE.Vector3[]) => { const g = new THREE.BufferGeometry().setFromPoints(side > 0 ? p : [p[0], p[2], p[1]]); g.computeVertexNormals(); return uvBox(clean(g)); };
    const A = v3(x0, 46, side * e), B = v3(x1, 46, side * e), R0 = v3(hipX, NAVE.roofRidgeY, 0), R1 = v3(x1, NAVE.roofRidgeY, 0);
    kit.add("graveyard.roof", [tri([A, R0, B]), tri([B, R0, R1])], { tess: 6 });
    if (side > 0) kit.add("graveyard.roof", tri([v3(x0, 46, -e), R0, v3(x0, 46, e)]), { tess: 6 });
    const lean = new THREE.Shape([new THREE.Vector2(zc, 24.2), new THREE.Vector2(HALF + 0.5, 24.2), new THREE.Vector2(HALF + 0.5, 24.9), new THREE.Vector2(zc, 28.3)]);
    kit.add("graveyard.roof", wallShape(lean, x1 - (NAVE.westOut + 1.0) + 1.8, v3(side > 0 ? x1 + 1.8 : (NAVE.westOut + 1.0), 0, 0), side > 0 ? Z : v3(0, 0, -1), 1), { tess: 6 });
    const parts: Geo[] = [], trim: Geo[] = [], shellGlass: Geo[] = [];
    for (const x of [...NAVE.pierX, NAVE.apseX]) {
      parts.push(bevelBlock(x - 1.1, x + 1.1, UNDER.floorY, 20, side * HALF, side * (HALF + 3.4), 0.06), bevelBlock(x - 0.9, x + 0.9, 20, 33, side * (HALF + 0.4), side * (HALF + 2.8), 0.06));
      trim.push(flag("tq") ? moved(pinnacle(1.7, 7.5), x, 33, side * (HALF + 1.6)) : moved(pinnacle(2.6, 17), x, 33, side * (HALF + 1.6)));
      // window dressing on the stand-in shell: aisle and clerestory windows of this bay (dark from outside)
      if (x < NAVE.apseX) { for (const [w, sill, spring, zz] of [[4.6, 6.2, 13.6, HALF + 0.12], [6.2, 29.8, 35.2, zc + 0.12]] as const) { trim.push(archMoulding(MOULD.order, v3(x + 5.5, spring, side * zz), w, 1, v3(0, 0, side), 10, spring - sill)); if (!(flag("tq") && side > 0 && sill > 20)) shellGlass.push(block(x + 5.5 - w / 2 + 0.2, x + 5.5 + w / 2 - 0.2, sill, spring + w * 0.62, side * zz, side * (zz + 0.03))); } }
      trim.push(sweep(MOULD.ribBig.map(([a, b]) => [a * 1.6, b * 1.6] as V2), Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2) * 0.9; return v3(x, 30 + Math.sin(a) * 11.5, side * (HALF + 0.6 - (1 - Math.cos(a)) * (HALF - zc) * 1.1)); }), X));
    }
    if (flag("tq") && side > 0) {
      // tq: the south clerestory now shows above the aisle roof: buttress strips with pinnacles at every bay boundary, a
      // corbelled parapet at the eaves, and each clerestory window as dark leaded glass with two mullions and a transom
      const cz = side * (zc + 0.06), dark: Geo[] = [];
      for (const x of [NAVE.westIn, ...NAVE.pierX, NAVE.apseX]) { parts.push(bevelBlock(x - 0.75, x + 0.75, 26, 46.6, cz, cz + 1.3, 0.05)); trim.push(moved(pinnacle(1.3, 7.5), x, 46.6, cz + 0.65)); }
      trim.push(bevelBlock(NAVE.westOut + 1, NAVE.apseX + 1, 45.7, 46.4, cz, cz + 0.55, 0.04));
      for (let x = NAVE.westOut + 1.4; x < NAVE.apseX; x += 0.9) trim.push(bevelBlock(x - 0.16, x + 0.16, 45.2, 45.7, cz, cz + 0.4, 0.02));
      for (const x of NAVE.pierX) {
        const xc = x + 5.5, w = 6.2 - 0.5;
        dark.push(block(xc - w / 2, xc + w / 2, 29.8, 35.2, cz + 0.07, cz + 0.1), block(xc - w * 0.36, xc + w * 0.36, 35.2, 35.2 + w * 0.42, cz + 0.07, cz + 0.1), block(xc - w * 0.18, xc + w * 0.18, 35.2, 35.2 + w * 0.68, cz + 0.07, cz + 0.1));
        for (const q of [-1, 1]) trim.push(block(xc + q * w / 6 - 0.09, xc + q * w / 6 + 0.09, 29.8, 36.4, cz + 0.08, cz + 0.22));
        trim.push(block(xc - w / 2, xc + w / 2, 33.2, 33.4, cz + 0.08, cz + 0.22));
      }
      kit.add("graveyard.glassDark", dark, { tess: 0 });
    }
    kit.add(ASHLAR, parts); kit.add(TRIM, trim, { uv: "keep", tess: 0 }); kit.add("graveyard.glass", shellGlass, { tess: 0 });
  }
  kit.add("graveyard.roof", moved(polyLathe([[zc + 0.9, 46], [0.001, NAVE.roofRidgeY]], 14, Math.PI / 14), NAVE.apseX, 0, 0), { tess: 6 });
  // stand-in shell: the flank walls belong to the cathedral zone (sector "nave", not drawn from outside), so the
  // exterior cameras get plain wall faces just outside them. Ignored by the bake so they never shade its windows.
  for (const side of [-1, 1]) kit.add("graveyard.shell", [block(NAVE.westOut, NAVE.apseX, UNDER.floorY, 25, side * (HALF + 0.06), side * (HALF + 0.12)), block(NAVE.westOut, NAVE.apseX, 25, 46, side * (zc + 0.06), side * (zc + 0.12))], { tess: 0 });
  // ground around the cathedral at nave floor level
  kit.add("graveyard.ground", [floorGrid(NAVE.westOut, 75, -164, -HALF - 1.5, 0, 6), floorGrid(NAVE.westOut, 75, HALF + 1.5, 135, 0, 6), floorGrid(NAVE.apseX + 17, 75, -HALF - 1.5, HALF + 1.5, 0, 6)], { uv: "keep", tess: 0 });
}

/** Terrace in front of the west front and the retaining wall the breach is torn through. */
function terrace(kit: Kit): void {
  kit.sector = "facade";
  const x0 = YARD.wallInX, wt = YARD.wallInX - YARD.wallOutX, rng = new Rng(8821), zA = -164, zB = 97;
  kit.add("graveyard.floor", [floorGrid(YARD.wallOutX, NAVE.westOut, zA, zB, 0, 2.5)], { tess: 0 });
  const wall = (z0: number, z1: number, name?: string, breach = false) => {
    let shape: THREE.Shape;
    if (breach) {
      const pts: THREE.Vector2[] = [new THREE.Vector2(z0, -14), new THREE.Vector2(YARD.breachZ0 - 0.5, -14)];
      const hw = (YARD.breachZ1 - YARD.breachZ0) / 2, n = 26;
      for (let i = 0; i <= n; i += 1) { const a = Math.PI - (i / n) * Math.PI, jag = 1 + rng.range(-0.12, 0.12) + (i % 3 === 0 ? 0.07 : 0); pts.push(new THREE.Vector2(BREACH_Z + Math.cos(a) * hw * jag * (1 + 0.1 * Math.sin(a * 3)), UNDER.floorY + Math.pow(Math.sin(a), 0.7) * YARD.breachH * jag)); }
      // the crest above the breach has collapsed
      pts.push(new THREE.Vector2(YARD.breachZ1 + 0.5, -14), new THREE.Vector2(z1, -14), new THREE.Vector2(z1, YARD.wallTopY));
      for (let z = z1 - 1.5; z > z0 + 1; z -= 1.5) { const k = Math.max(0, 1 - Math.abs(z - BREACH_Z) / 9); pts.push(new THREE.Vector2(z, YARD.wallTopY - k * (1.6 + rng.range(0, 0.9)))); }
      pts.push(new THREE.Vector2(z0, YARD.wallTopY));
      shape = new THREE.Shape(pts);
    } else shape = new THREE.Shape([new THREE.Vector2(z0, -14), new THREE.Vector2(z1, -14), new THREE.Vector2(z1, YARD.wallTopY), new THREE.Vector2(z0, YARD.wallTopY)]);
    kit.add("graveyard.retain", wallShape(shape, wt, v3(x0, 0, 0), Z, 1), { name, tess: 3 });
  };
  wall(zA, -14); wall(-14, 10, NAMED.breachWall, true); wall(10, zB);
  // coping, buttress piers with gabled caps, blind niches between them
  const trim: Geo[] = [bevelBlock(x0 - wt - 0.22, x0 + 0.22, YARD.wallTopY, YARD.wallTopY + 0.28, zA, -14, 0.05), bevelBlock(x0 - wt - 0.22, x0 + 0.22, YARD.wallTopY, YARD.wallTopY + 0.28, 10, zB, 0.05)];
  const voids: Geo[] = [];
  for (let z = -160; z <= 92; z += 9) {
    if (z > YARD.breachZ0 - 7 && z < YARD.breachZ1 + 7) continue;
    trim.push(bevelBlock(x0 - wt - 1.2, x0 - wt, -14, 1.3, z - 1.1, z + 1.1, 0.06), moved(polyLathe([[1.65, 0], [1.65, 0.2], [0.5, 1.3], [0.001, 1.45]], 4, Math.PI / 4), x0 - wt - 0.6, 1.3, z));
    trim.push(sweep(MOULD.string, [v3(x0 - wt - 1.2, -6.2, z - 1.12), v3(x0 - wt - 1.2, -6.2, z + 1.12)], v3(-1, 0, 0)));
    const zn = z + 4.5;
    if (zn < YARD.breachZ0 - 5 || zn > YARD.breachZ1 + 5) { trim.push(archMoulding(MOULD.roll, v3(x0 - wt, -8.2, zn), 1.7, 1.1, v3(-1, 0, 0), 8, 2.3)); voids.push(moved(block(-0.02, 0.04, -10.5, -6.6, -0.8, 0.8), x0 - wt, 0, zn)); }
  }
  trim.push(sweep(MOULD.string.map(([a, b]) => [a * 1.6, b * 1.6] as V2), [v3(x0 - wt, -0.6, zA), v3(x0 - wt, -0.6, -15)], v3(-1, 0, 0)), sweep(MOULD.string.map(([a, b]) => [a * 1.6, b * 1.6] as V2), [v3(x0 - wt, -0.6, 11), v3(x0 - wt, -0.6, zB)], v3(-1, 0, 0)));
  kit.add(TRIM, trim);
  kit.add("graveyard.shadow", voids, { tess: 0 });
  // steps from the terrace up to the west door are not needed (the sill is level); a low plinth course along the front
  // fallen masonry at the foot of the breach
  const rubble: Geo[] = [];
  for (let i = 0; i < 110; i += 1) { const d = rng.range(0.3, 11), a = rng.range(-1.25, 1.25), s = rng.range(0.22, 1.0) * (1 - d / 16); const rx = x0 - wt - d * Math.cos(a) * 0.9, rz = BREACH_Z + Math.sin(a) * d * 1.1; rubble.push(rock(rng, s, rx, yardHeight(rx, rz) + s * 0.25 + Math.max(0, 1.8 - d * 0.32) * rng.next(), rz)); }
  for (let i = 0; i < 40; i += 1) { const s = rng.range(0.35, 0.9), bx = x0 - wt - rng.range(0.4, 8), bz = BREACH_Z + rng.range(-8.5, 8.5); const b = bevelBlock(-s, s, 0, s * 0.8, -s * 0.6, s * 0.6, 0.04); b.rotateZ(rng.range(-0.5, 0.5)); b.rotateX(rng.range(-0.4, 0.4)); rubble.push(moved(b, bx, yardHeight(bx, bz) + rng.range(-0.1, 0.5), bz, rng.range(0, 3))); }
  kit.add("graveyard.retain", rubble, { name: "graveyard.breachRubble", tess: 0, sector: "yard" });
  // a dark backing just outside the hand-off plane, shown only while the under-cathedral is not drawn (see the desktop zone)
  kit.add("void", block(x0 - 0.12, x0 - 0.04, UNDER.floorY - 0.5, -0.6, YARD.breachZ0 - 3, YARD.breachZ1 + 3), { name: "graveyard.breachBacking", tess: 0 });
  if (!NIGHT) kit.fog.push({ centre: [x0 - wt - 3, UNDER.floorY + 2.2, BREACH_Z], radii: [13, 2.6, 16], density: 0.05, color: [0.42, 0.45, 0.5], family: "exterior" });
}

/** A rough stone: a subdivided icosahedron pushed about by seeded noise. */
export function rock(rng: Rng, size: number, x: number, y: number, z: number, angular = false): Geo {
  const g = clean(new THREE.IcosahedronGeometry(1, 1)), p = g.attributes.position as THREE.BufferAttribute, seed = rng.int(0, 9999);
  const sx = rng.range(0.7, 1.3), sy = rng.range(0.45, 0.85), sz = rng.range(0.7, 1.3);
  for (let i = 0; i < p.count; i += 1) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 0.72 + 0.56 * fbm2(vx * 1.7 + vz * 0.9 + seed, vy * 1.7 - vz * 0.6, 3, seed);
    p.setXYZ(i, vx * k * sx * size, vy * k * sy * size, vz * k * sz * size);
  }
  // angular (ground3): broken masonry and gravel keep their facets; smooth: weathered field stones
  if (angular) { const h = ((x * 12.9898 + z * 78.233) % 1 + 1) % 1; for (let i = 0; i < p.count; i += 1) { const vy = p.getY(i); if (vy > size * sy * 0.35) p.setY(i, size * sy * (0.35 + 0.25 * h)); } g.computeVertexNormals(); }
  else smoothNormals(g, 40);
  g.rotateY(rng.range(0, 6.28));
  g.translate(x, y, z);
  return uvBox(g);
}

function headstone(rng: Rng, h: number, w: number): Geo {
  const kind = rng.int(0, 2), pts: THREE.Vector2[] = [new THREE.Vector2(-w / 2, -0.4), new THREE.Vector2(w / 2, -0.4), new THREE.Vector2(w / 2, h * 0.8)];
  if (kind === 0) for (let i = 1; i < 8; i += 1) { const a = (i / 8) * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * w / 2, h * 0.8 + Math.sin(a) * w * 0.5)); }
  else if (kind === 1) pts.push(new THREE.Vector2(w * 0.3, h * 0.84), new THREE.Vector2(0, h), new THREE.Vector2(-w * 0.3, h * 0.84));
  else pts.push(new THREE.Vector2(w * 0.5, h * 0.9), new THREE.Vector2(w * 0.28, h * 0.9), new THREE.Vector2(w * 0.2, h), new THREE.Vector2(-w * 0.2, h), new THREE.Vector2(-w * 0.28, h * 0.9), new THREE.Vector2(-w * 0.5, h * 0.9));
  pts.push(new THREE.Vector2(-w / 2, h * 0.8));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -0.08);
  return clean(g);
}

function stoneCross(h: number, scale = 1): Geo {
  const s = scale, a = 0.16 * s;
  return merge([bevelBlock(-0.55 * s, 0.55 * s, 0, 0.25 * s, -0.55 * s, 0.55 * s, 0.03), bevelBlock(-0.4 * s, 0.4 * s, 0.25 * s, 0.5 * s, -0.4 * s, 0.4 * s, 0.03), bevelBlock(-a, a, 0.5 * s, h, -a * 0.8, a * 0.8, 0.02), bevelBlock(-a * 0.8, a * 0.8, h * 0.68, h * 0.68 + a * 2, -0.48 * s * (h / 2), 0.48 * s * (h / 2), 0.02)]);
}

/** Pedestal monument: stepped base, die with panels, cornice, and an urn or cross on top. */
function monument(h: number, w: number, cross: boolean): Geo {
  const parts: Geo[] = [bevelBlock(-w * 0.8, w * 0.8, 0, h * 0.08, -w * 0.8, w * 0.8, 0.04), bevelBlock(-w * 0.66, w * 0.66, h * 0.08, h * 0.17, -w * 0.66, w * 0.66, 0.04), bevelBlock(-w * 0.5, w * 0.5, h * 0.17, h * 0.56, -w * 0.5, w * 0.5, 0.03), bevelBlock(-w * 0.64, w * 0.64, h * 0.56, h * 0.62, -w * 0.64, w * 0.64, 0.03), bevelBlock(-w * 0.42, w * 0.42, h * 0.62, h * 0.7, -w * 0.42, w * 0.42, 0.03)];
  if (cross) parts.push(moved(stoneCross(h * 0.36, w * 0.75), 0, h * 0.68, 0, Math.PI / 2));
  else parts.push(moved(lathe([[0.001, 0], [w * 0.16, 0.02], [w * 0.1, h * 0.05], [w * 0.3, h * 0.12], [w * 0.32, h * 0.2], [w * 0.14, h * 0.26], [w * 0.2, h * 0.29], [0.001, h * 0.3]], 10), 0, h * 0.7, 0));
  return merge(parts);
}

/** Bare tree from a branching skeleton. Returns bark geometry rooted at the origin. */
function bareTree(rng: Rng, height: number, lean = 0): Geo {
  const parts: Geo[] = [];
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const segs = depth === 0 ? 5 : 3, pts: THREE.Vector3[] = [from.clone()], d = dir.clone();
    for (let i = 0; i < segs; i += 1) { d.add(v3(rng.range(-0.22, 0.22), rng.range(-0.05, 0.16), rng.range(-0.22, 0.22))).normalize(); pts.push(pts[pts.length - 1].clone().addScaledVector(d, len / segs)); }
    const sides = depth < 2 ? 7 : depth < 4 ? 5 : 3;
    for (let i = 0; i < segs; i += 1) {
      const r0 = r * (1 - (i / segs) * 0.42), r1 = r * (1 - ((i + 1) / segs) * 0.42), a = pts[i], b = pts[i + 1];
      const c = new THREE.CylinderGeometry(r1, r0 * (depth === 0 && i === 0 ? 1.5 : 1), a.distanceTo(b), sides, 1, true);
      c.translate(0, a.distanceTo(b) / 2, 0);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3().subVectors(b, a).normalize()));
      c.translate(a.x, a.y, a.z);
      parts.push(clean(c));
    }
    if (depth >= 5 || r < 0.012) return;
    const kids = depth === 0 ? rng.int(3, 4) : rng.int(2, 3);
    for (let k = 0; k < kids; k += 1) {
      const t = depth === 0 ? rng.range(0.45, 1) : rng.range(0.35, 1), idx = Math.min(segs - 1, Math.floor(t * segs)), base = pts[idx].clone().lerp(pts[idx + 1], t * segs - idx);
      const nd = d.clone().add(v3(rng.range(-1, 1), rng.range(-0.15, 0.7), rng.range(-1, 1)).multiplyScalar(0.95)).normalize();
      grow(base, nd, len * rng.range(0.55, 0.78), r * (1 - t * 0.42) * rng.range(0.5, 0.68), depth + 1);
    }
    if (depth > 0) grow(pts[segs], d, len * 0.6, r * 0.5, depth + 1);
  };
  grow(v3(0, -0.3, 0), v3(lean, 1, lean * 0.3).normalize(), height * 0.42, height * 0.035, 0);
  return merge(parts);
}

/** A slender pedestal monument with a Latin cross: stepped base, die with a recessed panel, cornice, tapering shaft. */
function crossMonument(h: number, w: number): Geo {
  const b = w / 2, parts: Geo[] = [bevelBlock(-b * 1.9, b * 1.9, 0, h * 0.045, -b * 1.9, b * 1.9, 0.03), bevelBlock(-b * 1.55, b * 1.55, h * 0.045, h * 0.1, -b * 1.55, b * 1.55, 0.03), bevelBlock(-b * 1.2, b * 1.2, h * 0.1, h * 0.14, -b * 1.2, b * 1.2, 0.025)];
  parts.push(bevelBlock(-b, b, h * 0.14, h * 0.42, -b, b, 0.02), bevelBlock(-b * 1.3, b * 1.3, h * 0.42, h * 0.45, -b * 1.3, b * 1.3, 0.02), bevelBlock(-b * 1.45, b * 1.45, h * 0.45, h * 0.475, -b * 1.45, b * 1.45, 0.02));
  for (const q of [-1, 1]) parts.push(block(-b * 0.72, b * 0.72, h * 0.18, h * 0.38, Math.min(q * b, q * (b + 0.012)), Math.max(q * b, q * (b + 0.012))), block(Math.min(q * b, q * (b + 0.012)), Math.max(q * b, q * (b + 0.012)), h * 0.18, h * 0.38, -b * 0.72, b * 0.72));
  parts.push(polyLathe([[b * 1.1, h * 0.475], [b * 0.62, h * 0.53], [b * 0.5, h * 0.7], [b * 0.62, h * 0.715], [b * 0.62, h * 0.73], [0.001, h * 0.73]], 4, Math.PI / 4));
  const a = b * 0.3, c0 = h * 0.73, ch = h - c0;
  parts.push(bevelBlock(-a, a, c0, h, -a * 0.75, a * 0.75, 0.02), bevelBlock(-ch * 0.34, ch * 0.34, c0 + ch * 0.56, c0 + ch * 0.56 + a * 2, -a * 0.75, a * 0.75, 0.02));
  return merge(parts);
}

/** A weathered square pedestal: stepped base, tapering die, wide moulded cap. */
function pedestal(h: number, w: number): Geo {
  const b = w / 2;
  return merge([bevelBlock(-b * 1.25, b * 1.25, 0, h * 0.1, -b * 1.25, b * 1.25, 0.04), polyLathe([[b * 1.5, h * 0.1], [b * 1.42, h * 0.16], [b * 1.12, h * 0.74], [b * 1.3, h * 0.78], [b * 1.62, h * 0.86], [b * 1.62, h * 0.94], [b * 1.4, h], [0.001, h]], 4, Math.PI / 4)]);
}

/** A chest tomb on a plinth slab with a coped (ridged) lid. */
function copedTomb(length: number, width: number, height: number): Geo {
  const l = length / 2, w = width / 2, ridge = new THREE.Shape([new THREE.Vector2(-w - 0.1, 0), new THREE.Vector2(w + 0.1, 0), new THREE.Vector2(w + 0.1, 0.07), new THREE.Vector2(0.07, 0.3), new THREE.Vector2(-0.07, 0.3), new THREE.Vector2(-w - 0.1, 0.07)]);
  const lid = wallShape(ridge, length + 0.24, v3(l + 0.12, height, 0), Z, 1);
  return merge([bevelBlock(-l - 0.42, l + 0.42, -0.02, 0.12, -w - 0.42, w + 0.42, 0.03), tombChest(length, width, height, false), lid]);
}

/** The ground: one grid, fine around the hero foreground and coarse elsewhere, plus the puddles' water sheets. */
function terrain(kit: Kit): void {
  const P0 = PUDDLES[0], axis = (a: number, b: number, f0: number, f1: number, fine: number, coarse: number, pc: number): number[] => { const out: number[] = []; let v = a; while (v < b) { out.push(v); v += (flag("ground2") || G3) && Math.abs(v - pc) < 3.4 ? (G3 ? 0.21 : 0.13) : v >= f0 && v < f1 ? fine : coarse; } out.push(b); return out; };
  const xs = axis(X0, YARD.wallOutX, HERO.eye[0] - 12, HERO.eye[0] + 38, 0.42, 2.4, P0.x), zs = axis(Z0, Z1, HERO.eye[2] - 38, HERO.eye[2] + 14, 0.42, 2.6, P0.z), pos: number[] = [];
  const P = (i: number, j: number) => { const x = xs[i], z = zs[j]; pos.push(x, yardHeight(x, z), z); };
  for (let i = 0; i < xs.length - 1; i += 1) for (let j = 0; j < zs.length - 1; j += 1) { P(i, j); P(i, j + 1); P(i + 1, j); P(i + 1, j); P(i, j + 1); P(i + 1, j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const ng = smoothNormals(clean(g), 80), uv = ng.attributes.uv as THREE.BufferAttribute, pp = ng.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, pp.getX(i), pp.getZ(i));
  kit.add("graveyard.ground", ng, { uv: "keep", tess: 0, name: "graveyard.ground" });
  PUDDLES.forEach((pd, i) => kit.add("graveyard.water", floorGrid(pd.x - pd.rx * 1.45, pd.x + pd.rx * 1.45, pd.z - pd.rz * 1.45, pd.z + pd.rz * 1.45, puddleY(pd), 3), { uv: "keep", tess: 0, name: `graveyard.puddle.${i}` }));
}

/** B.02: the procession road. Individual flagstones laid across the road's direction, kerbs both sides; torn up near the camera. */
function road(kit: Kit): void {
  if (G3) { road3(kit); return; }
  const rng = new Rng(2207), slabs: Geo[] = [], kerb: Geo[] = [], info: { x: number; z: number; rot: number }[] = [];
  let x = YARD.wallOutX - 0.5;
  while (x > X0 + 4) {
    const dzdx = (roadZ(x + 0.05) - roadZ(x - 0.05)) / 0.1, len = Math.hypot(1, dzdx), tx = -1 / len, tz = -dzdx / len, rot = Math.atan2(-tz, tx);
    const small = flag("ground2"), row = small ? rng.range(0.34, 0.72) : rng.range(0.75, 1.5), cx = x + (tx * row) / 2, cz = roadZ(cx), torn = cx < ROAD_TORN_X ? (small ? 1 : Math.min(0.93, 0.55 + (ROAD_TORN_X - cx) * 0.06)) : cx < ROAD_TORN_X + 6 ? 0.2 : 0.035;
    let s = -ROAD_HALF + rng.range(-0.15, 0.15);
    while (s < ROAD_HALF - 0.35) {
      const w = Math.min(small ? rng.range(0.32, 0.82) : rng.range(0.6, 1.6), ROAD_HALF - s + 0.25), px = cx - tz * (s + w / 2), pz = cz + tx * (s + w / 2);
      if (rng.next() > torn && !PUDDLES.some((p) => ((px - p.x) / p.rx) ** 2 + ((pz - p.z) / p.rz) ** 2 < 1.1)) {
        const gap = small ? 0.008 : 0.025, slab = bevelBlock(-row / 2 + gap, row / 2 - gap, -0.15, small ? 0.02 : 0.04, -w / 2 + gap, w / 2 - gap, small ? 0.035 : 0.018);
        slab.rotateX(rng.range(-0.02, 0.02)); slab.rotateZ(rng.range(-0.02, 0.02));
        const r = rot + rng.range(-0.035, 0.035);
        slabs.push(moved(slab, px, yardHeight(px, pz) + rng.range(0.0, 0.035), pz, r)); info.push({ x: px, z: pz, rot: r });
      }
      s += w;
    }
    for (const side of [-1, 1]) if (rng.next() > (cx < ROAD_TORN_X ? 0.75 : 0.18)) { const kx = cx - tz * side * (ROAD_HALF + 0.22), kz = cz + tx * side * (ROAD_HALF + 0.22); const k = bevelBlock(-row / 2 + 0.02, row / 2 - 0.02, -0.22, 0.13, -0.15, 0.15, 0.03); k.rotateX(rng.range(-0.06, 0.06)); kerb.push(moved(k, kx, yardHeight(kx, kz), kz, rot + rng.range(-0.06, 0.06))); }
    x += tx * row;
  }
  // loose flagstones pulled out of the torn end, lying in the mud in front of the camera
  for (const [d, s, ry] of (flag("ground2") ? [[3.4, -2.6, 0.3], [3.7, -1.7, 0.4], [3.0, 1.9, -0.3]] : [[4.6, -1.6, 0.3], [4.9, -0.2, 0.35], [8.9, 1.9, -0.2], [10.2, 0.6, 0.1], [10.6, -1.3, 0.05]]) as readonly (readonly [number, number, number])[]) { const [px, pz] = at(d, s); const slab = bevelBlock(-0.62, 0.62, -0.1, 0.05, -0.36, 0.36, 0.018); slab.rotateX(rng.range(-0.04, 0.04)); slabs.push(moved(slab, px, yardHeight(px, pz) + 0.02, pz, Math.atan2(HERO.f[1] * -1, HERO.f[0]) + ry)); }
  kit.add("graveyard.road", slabs, { name: NAMED.road, tess: 0, userData: { slabs: info } });
  kit.add("graveyard.road", kerb, { tess: 0 });
}

function graves(kit: Kit): void {
  const rng = new Rng(6143), heading = Math.atan2(-HERO.f[1], HERO.f[0]);
  const put = (g: Geo, x: number, z: number, rot: number, sink = 0.05, tilt = 0) => { if (tilt) g.rotateZ(tilt); return moved(g, x, yardHeight(x, z) - sink, z, rot); };
  const stones: Geo[] = [], keep: [number, number, number][] = [];
  const claim = (p: readonly [number, number], r: number) => keep.push([p[0], p[1], r]);
  // K1: the nearest tomb, the chest tomb left of the road in the foreground (lid kept separate)
  const [kx, kz] = PLACE.nearestTomb;
  kit.add(TOMB, put(copedTomb(2.75, 1.3, 1.02), kx, kz, heading + Math.PI / 2 - 0.42), { name: NAMED.nearestTomb, uv: "box", tess: 0, userData: { x: kx, z: kz } });
  claim(PLACE.nearestTomb, 3.2);
  // B.01: the wet grave mound she climbs out of, beside the puddle
  const [mx, mz] = PLACE.graveMound;
  if (G3) {
    // the heap is part of the ground (plan.ts yardHeight); the named object is its loose clods of turned earth
    const cr = new Rng(77), clods: Geo[] = [];
    for (let i = 0; i < 16; i += 1) { const a = cr.range(0, 6.28), r = Math.sqrt(cr.next()), cx = mx + Math.cos(a) * r * 1.3, cz = mz + Math.sin(a) * r * 0.8, s = cr.range(0.05, 0.13); clods.push(rock(cr, s, cx, yardHeight(cx, cz) + s * 0.1, cz, true)); }
    kit.add("graveyard.ground", clods, { name: NAMED.graveMound, uv: "box", tess: 0, userData: { x: mx, z: mz } });
  } else {
  const mound = lathe([[0.001, 0.46], [0.4, 0.43], [0.8, 0.31], [1.1, 0.14], [1.35, -0.08]], 16);
  mound.scale(1.25, 1, 0.72);
  const mp = mound.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i += 1) mp.setY(i, mp.getY(i) + (fbm2(mp.getX(i) * 2.6, mp.getZ(i) * 2.6, 3, 7) - 0.5) * 0.14);
  kit.add("graveyard.ground", uvBox(moved(smoothNormals(mound, 80), mx, yardHeight(mx, mz), mz, heading + 0.9)), { name: NAMED.graveMound, uv: "keep", tess: 0, userData: { x: mx, z: mz } });
  }
  claim(PLACE.graveMound, 2.2);
  // C3: the row of grave markers along the north side of the road (each marker its own part of the named group)
  const markers: { x: number; z: number }[] = [], row: Geo[] = [];
  for (let i = 0; i < 7; i += 1) { const [x, z] = at(22 + i * 2.7, -4.6 + rng.range(-0.25, 0.25)); markers.push({ x, z }); claim([x, z], 1.6); row.push(put(i % 3 === 1 ? stoneCross(rng.range(1.5, 1.9), 0.75) : headstone(rng, rng.range(1.1, 1.6), rng.range(0.7, 0.95)), x, z, heading + Math.PI / 2 + rng.range(-0.12, 0.12), 0.05, rng.range(-0.07, 0.07))); }
  kit.add(TOMB, row, { name: NAMED.markerRow, tess: 0, userData: { markers } });
  // foreground monuments as in the target
  const ped = pedestal(1.55, 1.25); ped.rotateZ(0.05); ped.rotateX(-0.04);
  stones.push(moved(ped, PLACE.brokenPedestal[0], yardHeight(...PLACE.brokenPedestal) - 0.12, PLACE.brokenPedestal[1], heading + 0.25)); claim(PLACE.brokenPedestal, 2);
  stones.push(put(crossMonument(4.25, 1.0), PLACE.crossMonument[0], PLACE.crossMonument[1], heading + 0.08)); claim(PLACE.crossMonument, 2.4);
  stones.push(put(crossMonument(6.2, 0.82), PLACE.crossMonument2[0], PLACE.crossMonument2[1], heading - 0.1)); claim(PLACE.crossMonument2, 2.2);
  // the fallen carved roundel leaning on broken drums
  const [rx, rz] = PLACE.roundel, wheel = lathe([[0.001, 0.14], [0.2, 0.14], [0.26, 0.1], [0.42, 0.1], [0.46, 0.15], [0.56, 0.15], [0.58, 0.0], [0.56, -0.15], [0.001, -0.15]], 24);
  wheel.rotateX(Math.PI / 2 - 0.35);
  stones.push(moved(wheel, rx, yardHeight(rx, rz) + 0.42, rz, heading + 0.2), moved(lathe([[0.36, 0], [0.36, 0.55], [0.001, 0.55]], 12).rotateZ(1.45), rx + 0.9, yardHeight(rx, rz) + 0.3, rz + 0.7, 0.4)); claim(PLACE.roundel, 1.6);
  for (const [d, s, h, w, tilt] of [[9.2, -6.6, 1.15, 0.7, -0.1], [13.6, -8.4, 1.35, 0.8, 0.06], [15.5, -2.9, 0.9, 0.6, 0.12], [16.5, 3.4, 1.0, 0.62, -0.1], [18.5, 6.6, 1.3, 0.8, 0.05]] as const) { const [x, z] = at(d, s); stones.push(put(headstone(rng, h, w), x, z, heading + Math.PI / 2 + rng.range(-0.3, 0.3), 0.05, tilt)); claim([x, z], 1.2); }
  // the field of tombs along the road and across the yard
  claim(PLACE.mausoleum, 7.5); claim(PLACE.arch, 5.5); claim(PLACE.gate, 3);
  for (let i = 0; i < 420; i += 1) {
    const x = rng.range(-215, -56), side = rng.sign(), off = (G3 ? 2.5 : ROAD_HALF) + 1.9 + Math.abs(rng.gauss()) * 10 + rng.range(0, 3), z = roadZ(x) + side * off;
    const dHero = (x - HERO.eye[0]) * HERO.f[0] + (z - HERO.eye[2]) * HERO.f[1];
    if (z < Z0 + 6 || z > Z1 - 6 || (dHero < 11 && dHero > -4 && off < 9)) continue;
    if (keep.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r + 1.1)) continue;
    const k = rng.next(), rot = heading + Math.PI / 2 + rng.range(-0.25, 0.25);
    if (k < 0.2) { stones.push(put(tombChest(rng.range(2.1, 2.9), rng.range(1.0, 1.3), rng.range(0.75, 1.2), rng.next() < 0.22), x, z, heading + rng.range(-0.4, 0.4) + (rng.next() < 0.3 ? Math.PI / 2 : 0), 0.08)); claim([x, z], 2.4); }
    else if (k < 0.36) { stones.push(put(stoneCross(rng.range(1.6, 3.0), rng.range(0.7, 1.05)), x, z, rot, 0.05, rng.range(-0.06, 0.06))); claim([x, z], 1.2); }
    else if (k < 0.46) { stones.push(put(monument(rng.range(2.2, 4.4), rng.range(1.1, 1.6), rng.next() < 0.55), x, z, heading + rng.range(-0.3, 0.3))); claim([x, z], 1.8); }
    else { stones.push(put(headstone(rng, rng.range(0.8, 1.7), rng.range(0.55, 0.95)), x, z, rot, 0.05, rng.range(-0.16, 0.16))); claim([x, z], 1.0); }
  }
  kit.add(TOMB, stones, { tess: 0 });
  FOOTPRINTS.length = 0;
  for (const [cx, cz, r] of keep) if (r < 5) FOOTPRINTS.push([cx, cz, r * 0.42]);
  { const [ax, az] = PLACE.arch, rot = heading + Math.PI / 2 + 0.22; for (const u of [-2.4, 2.4]) FOOTPRINTS.push([ax + Math.cos(rot) * u, az - Math.sin(rot) * u, 0.9]); FOOTPRINTS.push([PLACE.mausoleum[0], PLACE.mausoleum[1], 2.6]); }
  // loose stones and rubble near the camera and along the road
  const rocks: Geo[] = [];
  for (let i = 0; i < 520; i += 1) { const near = i < 220, x = near ? HERO.eye[0] + rng.range(-2, 26) : rng.range(-200, -56), z = near ? roadZ(x) + rng.gauss() * 6 : roadZ(x) + rng.gauss() * 10, s = rng.next() < 0.06 ? rng.range(0.22, 0.5) : rng.range(0.04, 0.16); if (Math.abs(z - roadZ(x)) < ROAD_HALF && x > ROAD_TORN_X && rng.next() < 0.85) continue; if (G3 && PUDDLES.some((p) => ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 2.2)) continue; rocks.push(rock(rng, s, x, yardHeight(x, z) + s * (G3 ? 0.05 : 0.18), z, G3)); }
  kit.add("graveyard.rock", rocks, { uv: "keep", tess: 0, name: "graveyard.rocks" });
}

function structures(kit: Kit): void {
  const rng = new Rng(9917), heading = Math.atan2(-HERO.f[1], HERO.f[0]);
  // C3: the free-standing arch that will collapse: two piers and a broken round arch
  const [ax, az] = PLACE.arch, ay = yardHeight(ax, az) - 0.2, top: THREE.Vector2[] = [];
  const AW = 3.0, AH = 9.2, SP = 5.6, OW = 3.6;
  const arch = archedWallShape(-AW, AW, 0, AH, { u: 0, w: OW, spring: SP, sharp: 0.5 }, 12), pts = arch.getPoints();
  const base = pts.slice(0, pts.length - 2);
  for (let i = 0; i <= 14; i += 1) { const u = AW - (i / 14) * AW * 2; top.push(new THREE.Vector2(u, AH - Math.abs(u) * 0.1 - rng.range(0, 0.6) - (u < -1.2 ? 1.0 : 0))); }
  const rotA = heading + Math.PI / 2 + 0.22;
  kit.add(WALL, moved(wallShape(new THREE.Shape([...base, ...top]), 1.5, v3(0, 0, -0.75), X, 1), ax, ay, az, rotA), { name: NAMED.arch, tess: 2, userData: { x: ax, z: az } });
  kit.add(TRIM, moved(merge([archMoulding(MOULD.order, v3(0, SP, 0.75), OW, 0.5, v3(0, 0, 1), 12, SP), archMoulding(MOULD.order, v3(0, SP, -0.75), OW, 0.5, v3(0, 0, -1), 12, SP), bevelBlock(-AW - 0.2, -OW / 2 + 0.05, 0, 0.6, -0.95, 0.95, 0.05), bevelBlock(OW / 2 - 0.05, AW + 0.2, 0, 0.6, -0.95, 0.95, 0.05), bevelBlock(-AW - 0.15, -OW / 2 - 0.05, SP - 0.35, SP, -0.9, 0.9, 0.04), bevelBlock(OW / 2 + 0.05, AW + 0.15, SP - 0.35, SP, -0.9, 0.9, 0.04)]), ax, ay, az, rotA), { name: NAMED.arch, tess: 0 });
  // mausoleum with an iron fence, north of the road
  const [mx, mz] = PLACE.mausoleum, my = yardHeight(mx, mz) - 0.15, m: Geo[] = [], w = 1.7, d = 2.0, h = 3.1, rotM = heading - Math.PI / 2 + 0.5;
  m.push(bevelBlock(-w - 0.5, w + 0.5, 0, 0.45, -d - 0.5, d + 0.5, 0.05));
  m.push(wallShape(archedWallShape(-w, w, 0.45, h, { u: 0, w: 1.5, spring: 2.1, sharp: 0.9 }, 8), 0.4, v3(0, 0, d - 0.4), X, 1), block(-w, w, 0.45, h, -d, -d + 0.4), block(-w, -w + 0.4, 0.45, h, -d, d), block(w - 0.4, w, 0.45, h, -d, d));
  m.push(bevelBlock(-w - 0.3, w + 0.3, h, h + 0.35, -d - 0.3, d + 0.3, 0.05));
  for (const [cx, cz] of [[-w, -d], [w, -d], [-w, d], [w, d]] as const) m.push(bevelBlock(cx - 0.3, cx + 0.3, 0.45, h, cz - 0.3, cz + 0.3, 0.04));
  kit.add(ASHLAR, m.map((g) => moved(g, mx, my, mz, rotM)), { name: "graveyard.mausoleum", tess: 2 });
  const roofG = polyLathe([[Math.hypot(w, d) + 0.25, h + 0.35], [Math.hypot(w, d) * 0.55, h + 1.5], [0.4, h + 2.15], [0.001, h + 2.25]], 4, Math.PI / 4);
  roofG.scale((w / Math.hypot(w, d)) * 1.45, 1, (d / Math.hypot(w, d)) * 1.45);
  kit.add("graveyard.roof", moved(uvBox(roofG), mx, my, mz, rotM), { name: "graveyard.mausoleum", tess: 0 });
  kit.add("void", moved(block(-0.7, 0.7, 0.45, 2.9, d - 0.5, d - 0.42), mx, my, mz, rotM), { tess: 0 });
  const iron: Geo[] = [];
  for (const [cx, cz] of [[-w, -d], [w, -d], [-w, d], [w, d], [0, 0]] as const) iron.push(moved(lathe([[0.05, 0], [0.03, 0.5], [0.09, 0.62], [0.001, 0.95]], 5), cx * 0.9, h + (cx === 0 ? 2.2 : 0.35), cz * 0.9));
  kit.add("graveyard.iron", iron.map((g) => moved(g, mx, my, mz, rotM)), { uv: "keep", tess: 0 });
  const fence = [[-w - 2.4, d + 2.8], [w + 2.4, d + 2.8], [w + 2.4, -d - 1], [-w - 2.4, -d - 1], [-w - 2.4, d + 2.8]].map(([fx, fz]) => { const p = v3(fx, 0, fz).applyAxisAngle(UP, rotM).add(v3(mx, 0, mz)); p.y = yardHeight(p.x, p.z); return p; });
  ironRail(kit, fence, 1.7, 0.2);
  for (const p of fence.slice(0, 4)) kit.add(TRIM, [moved(bevelBlock(-0.28, 0.28, 0, 2.0, -0.28, 0.28, 0.03), p.x, p.y - 0.1, p.z, rotM), moved(polyLathe([[0.42, 0], [0.42, 0.1], [0.1, 0.42], [0.001, 0.5]], 4, Math.PI / 4), p.x, p.y + 1.9, p.z, rotM)], { tess: 0 });
  // boundary walls of rubble masonry: runs given in camera space (d ahead, s right), with ruined gaps
  const walls: Geo[] = [], cops: Geo[] = [];
  const run = (a: readonly [number, number], b: readonly [number, number], hh: number, gaps: number, seed: number) => {
    const A = at(a[0], a[1]), B = at(b[0], b[1]), L = Math.hypot(B[0] - A[0], B[1] - A[1]), rot = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), n = Math.ceil(L / 3);
    for (let i = 0; i < n; i += 1) {
      const t0 = i / n, x = A[0] + (B[0] - A[0]) * t0, z = A[1] + (B[1] - A[1]) * t0, len = L / n, y = yardHeight(x, z) - 0.6, v = fbm2(i * 0.37 + seed, seed * 0.7, 2, 3);
      if (v < gaps) { if (v > gaps - 0.08) walls.push(moved(bevelBlock(0, len, 0, hh * 0.35 + 0.6, -0.45, 0.45, 0.08), x, y, z, rot)); continue; }
      const ht = hh * (0.86 + 0.28 * fbm2(i * 0.21 + seed, 4.2, 2, 9));
      walls.push(moved(bevelBlock(0, len + 0.04, 0, ht + 0.6, -0.45, 0.45, 0.08), x, y, z, rot)); cops.push(moved(bevelBlock(0.05, len - 0.05, ht + 0.6, ht + 0.82, -0.56, 0.56, 0.06), x, y, z, rot));
    }
  };
  run([8.2, 6.3], [10.85, 6.86], 3.7, 0, 1); run([15.75, 7.9], [21, 9.0], 3.6, 0.2, 2); run([21, 9.0], [44, 15], 3.6, 0.36, 3); run([44, 15], [93, 29], 4.4, 0.3, 4);
  run([14, -31], [19.5, -14.5], 3.0, 0.22, 5); run([-6, -30], [14, -31], 3.0, 0.3, 6); run([19.5, -14.5], [40, -22], 2.6, 0.4, 7); run([40, -22], [112, -42], 2.8, 0.42, 8);
  kit.add(WALL, walls, { tess: 3 }); kit.add(TRIM, cops, { tess: 0 });
  // the gate in the south wall beside the camera: arched opening, pier with a cap, iron gate
  const [gx, gz] = at(13.3, 7.38), gA = at(10.85, 6.86), gB = at(15.75, 7.9), gy = yardHeight(gx, gz) - 0.4, rotG = Math.atan2(-(gB[1] - gA[1]), gB[0] - gA[0]);
  kit.add(WALL, [moved(wallShape(archedWallShape(-2.4, 2.4, 0, 5.4, { u: 0, w: 2.3, spring: 2.6, sharp: 0.8 }, 8), 0.9, v3(0, 0, 0.45), X, 1), gx, gy, gz, rotG)], { name: "graveyard.gate", tess: 3 });
  kit.add(TRIM, [moved(merge([bevelBlock(-2.75, -2.05, 0, 5.9, -0.6, 0.6, 0.05), polyLathe([[0.75, 5.9], [0.75, 6.05], [0.2, 6.75], [0.001, 6.9]], 4, Math.PI / 4).translate(-2.4, 0, 0), bevelBlock(2.05, 2.75, 0, 5.9, -0.6, 0.6, 0.05), polyLathe([[0.75, 5.9], [0.75, 6.05], [0.2, 6.75], [0.001, 6.9]], 4, Math.PI / 4).translate(2.4, 0, 0), archMoulding(MOULD.roll, v3(0, 2.6, -0.45), 2.3, 0.8, v3(0, 0, -1), 8, 2.6)]), gx, gy, gz, rotG)], { tess: 0 });
  const g0 = v3(-1.15, 0, 0).applyAxisAngle(UP, rotG).add(v3(gx, gy + 0.4, gz)), g1 = v3(1.15, 0, 0).applyAxisAngle(UP, rotG).add(v3(gx, gy + 0.4, gz));
  ironRail(kit, [g0, g1], 3.6, 0.16);
  // bare trees: [d ahead, s right, height, lean]
  const trees: Geo[] = [];
  for (const [d, s, hgt, lean] of [[9.5, -10.6, 17, 0.28], [21, -13.5, 12, 0.12], [3, -15, 15, 0.2], [3.5, 15.5, 17, -0.12], [24, 17.5, 15, -0.22], [44, -19, 12, 0.1], [63, -26, 14, 0.05], [72, -15, 11, -0.1], [66, 24, 15, -0.12], [84, 32, 14, 0.1], [96, 27, 12, 0], [36, 26, 13, -0.2], [105, -30, 14, 0.1], [118, -52, 15, 0], [122, 44, 16, 0], [140, 62, 15, 0], [150, 68, 13, 0], [132, -66, 15, 0]] as const) {
    const [x, z] = at(d, s); trees.push(moved(bareTree(new Rng(Math.round(d * 31 + s * 7 + 9000)), hgt, lean), x, yardHeight(x, z), z, heading));
  }
  if (!flag("trees")) kit.add("graveyard.bark", trees, { uv: "keep", tess: 0, name: "graveyard.trees" });   // gy=trees: trees.ts replaces them
  // distant towers in the fog to the north, as in the target's left background
  {
    const tw: Geo[] = [], dark: Geo[] = [];
    for (const [d, s, hh, ww, spire] of [[250, -124, 70, 8.5, false], [262, -88, 58, 8, true]] as const) {
      const [x, z] = at(d, s);
      tw.push(bevelBlock(x - ww, x + ww, -14, hh, z - ww, z + ww, 0.2), bevelBlock(x - ww - 0.5, x + ww + 0.5, hh - 1.2, hh, z - ww - 0.5, z + ww + 0.5, 0.15));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { tw.push(bevelBlock(x + sx * ww - 1.3, x + sx * ww + 1.3, -14, hh + 2.5, z + sz * ww - 1.3, z + sz * ww + 1.3, 0.15), moved(pinnacle(2.6, spire ? 9 : 13), x + sx * ww, hh + 2.5, z + sz * ww)); }
      if (spire) tw.push(moved(polyLathe([[ww * 1.05, hh], [ww * 0.2, hh + ww * 2.5], [0.001, hh + ww * 3.1]], 8), x, 0, z));
      else for (let k = -2; k <= 2; k += 1) for (const q of [-1, 1]) tw.push(block(x + k * 3 - 0.8, x + k * 3 + 0.8, hh, hh + 1.6, z + q * ww - 0.5, z + q * ww + 0.5), block(x + q * ww - 0.5, x + q * ww + 0.5, hh, hh + 1.6, z + k * 3 - 0.8, z + k * 3 + 0.8));
      for (const [y0, y1] of [[hh - 20, hh - 7], [hh - 42, hh - 30]] as const) for (const q of [-0.4, 0.4]) dark.push(block(x - ww - 0.06, x - ww + 0.1, y0, y1, z + q * ww - 1.1, z + q * ww + 1.1), block(x + q * ww - 1.1, x + q * ww + 1.1, y0, y1, z + ww - 0.1, z + ww + 0.06));
    }
    kit.add("graveyard.shell", tw, { tess: 0 }); kit.add("void", dark, { tess: 0 });
  }
  // low mist pooled in the hollows along the road (by day; at night the layered mist is in practicals())
  if (!NIGHT) for (const [d, s, r, dens] of [[30, -6, 14, 0.009], [62, 3, 20, 0.01], [24, 9, 10, 0.008], [95, -4, 22, 0.011]] as const) { const [x, z] = at(d, s); kit.fog.push({ centre: [x, yardHeight(x, z) + 0.8, z], radii: [r, 1.9, r], density: dens, color: [0.44, 0.48, 0.54], family: "exterior" }); }
}

/** ground3: the procession road as small worn setts with soil in the joints, sunk flush with the mud (no floating slabs),
 *  a kerb on its north (left) edge, thinning out and ending about 8 m in front of the hero camera; a flat ledger slab
 *  sunk in the mud at the bottom of the frame. */
function road3(kit: Kit): void {
  const rng = new Rng(2207), setts: Geo[] = [], kerb: Geo[] = [], info: { x: number; z: number; rot: number }[] = [];
  const END = 8.3;
  let x = YARD.wallOutX - 0.4;
  while (x > X0 + 4) {
    const dzdx = (roadZ(x + 0.05) - roadZ(x - 0.05)) / 0.1, len = Math.hypot(1, dzdx), tx = -1 / len, tz = -dzdx / len, rot = Math.atan2(-tz, tx);
    const [dc] = heroDS(x, roadZ(x)), grow = 1 + Math.max(0, dc - 22) / 22, row = rng.range(0.3, 0.46) * grow, cx = x + (tx * row) / 2, cz = roadZ(cx);
    const [d] = heroDS(cx, cz);
    if (d < END - 1.2) break;
    // gaps: a few setts gone along the road, many near its torn end, all gone past a ragged edge
    let s = -ROAD_HALF + rng.range(0, 0.12);
    while (s < ROAD_HALF - 0.12) {
      const w = Math.min(rng.range(0.24, 0.44) * grow, ROAD_HALF - s + 0.05), px = cx - tz * (s + w / 2), pz = cz + tx * (s + w / 2), [pd] = heroDS(px, pz);
      const edge = END + 0.9 * fbm2(px * 0.8, pz * 0.8, 2, 3) - 0.3, miss = pd < edge ? 1 : pd < edge + 2.2 ? 0.55 - (pd - edge) * 0.2 : 0.04 + (Math.abs(s) > ROAD_HALF - 0.4 ? 0.06 : 0);
      if (rng.next() > miss && !PUDDLES.some((p) => ((px - p.x) / p.rx) ** 2 + ((pz - p.z) / p.rz) ** 2 < 2.4)) {
        const gap = 0.022 * grow, sett = bevelBlock(-row / 2 + gap, row / 2 - gap, -0.14, 0.012, -w / 2 + gap, w / 2 - gap, 0.045 * grow);
        sett.rotateX(rng.range(-0.035, 0.035)); sett.rotateZ(rng.range(-0.035, 0.035));
        const r = rot + rng.range(-0.06, 0.06);
        setts.push(moved(sett, px, yardHeight(px, pz) + rng.range(0.004, 0.026), pz, r)); info.push({ x: px, z: pz, rot: r });
      }
      s += w;
    }
    // kerb on the north (left) edge only, a few stones missing
    if (d > END + 0.4 && rng.next() > 0.1) { const kx = cx - tz * (ROAD_HALF + 0.14), kz = cz + tx * (ROAD_HALF + 0.14); const k = bevelBlock(-row / 2 + 0.015, row / 2 - 0.015, -0.24, 0.06, -0.12, 0.12, 0.035); k.rotateX(rng.range(-0.05, 0.05)); kerb.push(moved(k, kx, yardHeight(kx, kz), kz, rot + rng.range(-0.04, 0.04))); }
    x += tx * row;
  }
  // a flat ledger slab sunk in the mud at the bottom of the frame, left of the puddle
  for (const [d, s, ry, l, w] of [[4.75, -2.0, 0.12, 0.62, 0.3], [4.6, -1.15, 0.05, 0.4, 0.27]] as const) { const [px, pz] = at(d, s); const slab = bevelBlock(-l, l, -0.12, 0.02, -w, w, 0.03); slab.rotateX(0.02); setts.push(moved(slab, px, yardHeight(px, pz) - 0.01, pz, Math.atan2(-HERO.f[1], HERO.f[0]) + Math.PI / 2 + ry)); }
  kit.add("graveyard.road", setts, { name: NAMED.road, tess: 0, userData: { slabs: info } });
  kit.add("graveyard.road", kerb, { tess: 0 });
}

/** ground3: dry grass tufts (along the road's edges, round the stones and in the foreground) and fallen leaves over the
 *  mud, as instances (one baked light value per instance). Nothing on the water or the setts. */
function litter(kit: Kit): void {
  const rng = new Rng(5303), heading = Math.atan2(-HERO.f[1], HERO.f[0]);
  const blades: Geo[] = [];
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * 6.28 + rng.range(-0.3, 0.3), h = rng.range(0.14, 0.34), lean = rng.range(0.15, 0.55), w = rng.range(0.008, 0.014), r0 = rng.range(0, 0.035);
    const b0 = v3(Math.cos(a) * r0, 0, Math.sin(a) * r0), tip = v3(Math.cos(a) * (r0 + h * lean), h, Math.sin(a) * (r0 + h * lean)), side = v3(-Math.sin(a) * w, 0, Math.cos(a) * w);
    const g = new THREE.BufferGeometry().setFromPoints([b0.clone().sub(side), b0.clone().add(side), tip, b0.clone().add(side), b0.clone().sub(side), tip]);
    g.computeVertexNormals(); blades.push(g);
  }
  const tuft = merge(blades), leaf = (() => { const pts = [[0, 0.04], [0.022, 0.012], [0.016, -0.03], [0, -0.04], [-0.016, -0.03], [-0.022, 0.012]].map(([u, v]) => v3(u, Math.abs(u) * 0.25, v)); const tri: THREE.Vector3[] = []; for (let i = 0; i < 6; i += 1) tri.push(v3(0, 0.004, 0), pts[(i + 1) % 6], pts[i]); const g = new THREE.BufferGeometry().setFromPoints(tri); g.computeVertexNormals(); return g; })();
  const wet = (x: number, z: number) => PUDDLES.some((p) => ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 2.0);
  const onRoad = (x: number, z: number, d: number) => d > 7.2 && Math.abs(z - roadZ(x)) < ROAD_HALF + 0.1;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const tufts: number[] = [];
  const addTuft = (x: number, z: number, s: number) => { e.set(rng.range(-0.12, 0.12), rng.range(0, 6.28), rng.range(-0.12, 0.12)); q.setFromEuler(e); m.compose(pos.set(x, yardHeight(x, z) - 0.02, z), q, sc.set(s, s * rng.range(0.8, 1.3), s)); tufts.push(...m.elements); };
  // the target's tufts: path edges and the foreground (camera d, s), then a scatter that thickens at the road's edges
  for (const [d, s, n] of [[10.6, -2.8, 4], [10.4, 1.4, 4], [5.8, 1.5, 3], [6.2, 2.6, 3], [8.2, -2.3, 2], [7.0, 3.6, 3], [12.5, 2.2, 3]] as const) for (let i = 0; i < n; i += 1) { const [x, z] = at(d + rng.range(-0.5, 0.5), s + rng.range(-0.6, 0.6)); if (!wet(x, z)) addTuft(x, z, rng.range(0.6, 1.05)); }
  for (let i = 0; i < 520; i += 1) {
    const d = 3 + 45 * rng.next() ** 1.6, edge = rng.next() < 0.3, rs = edge ? (ROAD_HALF + rng.range(0.15, 1.2)) * rng.sign() : rng.range(-14, 14);
    const [x0, z0] = at(d, 0), rzc = roadZ(x0), [, sc0] = heroDS(x0, rzc), [x, z] = at(d, edge ? sc0 + rs : rs);
    if (wet(x, z) || onRoad(x, z, d)) continue;
    addTuft(x, z, rng.range(0.45, 0.95) * (1 + d / 60));
  }
  kit.instances("graveyard.grass", tuft, new Float32Array(tufts), { name: "graveyard.grassTufts", anchor: [0, 0.1, 0], normal: [0, 1, 0], castShadow: false });
  for (const [mat, n, seed] of [["graveyard.leaf", 2600, 11], ["graveyard.leaf2", 1600, 12]] as const) {
    const lr = new Rng(seed), list: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const d = 2.4 + 24 * lr.next() ** 1.5, s = lr.range(-1, 1) * (2.5 + d * 0.75), [x, z] = at(d, s);
      if (onRoad(x, z, d) && lr.next() < 0.7) continue;
      const wt = PUDDLES.some((p) => ((x - p.x) / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2 < 1.3);
      if (wt && lr.next() < 0.85) continue;
      e.set(lr.range(-0.25, 0.25), lr.range(0, 6.28), lr.range(-0.25, 0.25)); q.setFromEuler(e); const k = lr.range(0.7, 1.5);
      m.compose(pos.set(x, (wt ? puddleY(PUDDLES[0]) + 0.004 : yardHeight(x, z) + 0.006), z), q, sc.set(k, k, k * lr.range(0.8, 1.2))); list.push(...m.elements);
    }
    kit.instances(mat, leaf, new Float32Array(list), { name: `graveyard.${mat === "graveyard.leaf" ? "leaves" : "leaves2"}`, anchor: [0, 0.05, 0], normal: [0, 1, 0], castShadow: false });
  }
  void heading;
}

/** An iron lantern: a caged warm core on a post (or set on the ground when `post` is 0), registered as a baked light. */
function lantern(kit: Kit, x: number, z: number, post: number, power: number, y0 = yardHeight(x, z), sector: "yard" | "facade" = "yard"): void {
  const y = y0 + post, iron: Geo[] = [], w = 0.11;
  if (post > 0) iron.push(moved(lathe([[0.05, -0.1], [0.028, 0.1], [0.022, post - 0.02], [0.06, post]], 6), x, y0, z));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) iron.push(block(x + sx * w - 0.008, x + sx * w + 0.008, y, y + 0.3, z + sz * w - 0.008, z + sz * w + 0.008));
  iron.push(block(x - w - 0.02, x + w + 0.02, y - 0.02, y + 0.012, z - w - 0.02, z + w + 0.02), moved(polyLathe([[w * 1.5, 0.3], [w * 0.5, 0.42], [0.02, 0.45], [0.02, 0.52]], 4, Math.PI / 4), x, y, z));
  kit.add("graveyard.iron", iron, { uv: "keep", tess: 0, sector });
  kit.add("graveyard.lamp", moved(lathe([[0.001, 0.03], [0.045, 0.06], [0.055, 0.13], [0.03, 0.2], [0.001, 0.24]], 8), x, y, z), { uv: "keep", tess: 0, sector, name: `graveyard.lamps.${sector}` });
  const k = NIGHT_LIGHT.candle * power, c = NIGHT_LIGHT.candleTint;
  kit.lights.push({ position: [x, y + 0.14, z], color: [c[0] * k, c[1] * k * 1.06, c[2] * k * 1.25], sector, radius: 18 });
}

/** The night's warm practicals (grave candles, lanterns) and the layered mist that catches the moon. */
function practicals(kit: Kit): void {
  const rng = new Rng(4471);
  const cluster = (d: number, s: number, n: number, spread: number) => { for (let i = 0; i < n; i += 1) { const [x, z] = at(d + rng.range(-spread, spread), s + rng.range(-spread, spread)); kit.candle(x, yardHeight(x, z) - 0.02, z, rng.range(0.1, 0.3), rng.range(0.028, 0.04), rng.range(0.7, 1.2)); } };
  // the nearest tomb (K1), the mound, the marker row (C3), the foreground monuments, then graves down the road
  cluster(10.9, -3.6, 5, 0.32); cluster(12.9, -3.9, 3, 0.22); cluster(7.4, -3.9, 3, 0.25); cluster(9.9, 4.2, 4, 0.3); cluster(15.4, 3.6, 3, 0.3); cluster(8.6, -5.0, 2, 0.2);
  for (let i = 0; i < 7; i += 1) cluster(22 + i * 2.7, -3.8, i % 2 ? 2 : 3, 0.24);
  for (const [d, s] of [[17, 3.9], [19, 7.2], [25.5, 9.6], [31, 5.2], [36, -6.4], [42, 4.6], [48, -5.2], [54, 5.8], [57, -4.2], [66, 4.4], [73, -5.6], [84, 4.8], [26.4, -9.6]] as const) cluster(d, s, 2 + (rng.next() > 0.5 ? 1 : 0), 0.26);
  // lanterns: one left on the ground at the nearest tomb, the gate, the mausoleum door, posts along the road, the west door
  { const [x, z] = at(10.2, -3.2); lantern(kit, x, z, 0, 2.2); }
  { const [x, z] = at(11.6, 5.9); lantern(kit, x, z, 2.3, 5); }
  { const [x, z] = at(24.2, -9.4); lantern(kit, x, z, 2.1, 4.5); }
  // no street-lamp posts: lanterns set down on the ground at the road's edge, and one at the foot of the right monument
  for (const [d, s, p] of [[40, 3.9, 3], [61, -4.1, 3], [86, 4.1, 3.5], [106, -4.9, 3.5]] as const) { const [x, z] = at(d, s); lantern(kit, x, z, 0, p); }
  { const [x, z] = at(9.0, 3.3); lantern(kit, x, z, 0, 2.6); }
  for (const s of [-1, 1]) lantern(kit, NAVE.westOut - 3.2, s * 5.6, 2.6, 7, 0, "facade");
  // layered mist: wide, thin sheets at three heights; the ones the moon reaches are brighter than those in the cathedral's shadow
  const lit = (x: number, z: number) => (Math.abs(z - (x + 37) * MOON_DIR[2] / MOON_DIR[0]) < 34 && x > -175 ? 0.55 : 1);
  for (const [d, s, up, rx, rz, dens] of [[34, -4, 0.7, 26, 16, 0.02], [66, 6, 1.0, 30, 22, 0.024], [100, -6, 1.6, 34, 30, 0.03], [52, -24, 1.2, 24, 20, 0.02], [44, 22, 1.1, 22, 18, 0.018], [150, 0, 4.0, 70, 80, 0.012]] as const) {
    const [x, z] = at(d, s), k = lit(x, z);
    kit.fog.push({ centre: [x, yardHeight(x, z) + up, z], radii: [rx, 1.5 + up * 0.8, rz], density: dens, color: [0.078 * k, 0.1 * k, 0.142 * k], family: "exterior" });
  }
}

/** Everything of the graveyard zone except the west front itself. */
export function buildYard(kit: Kit): void {
  flanks(kit); terrace(kit);
  kit.sector = "yard";
  terrain(kit); road(kit); graves(kit); structures(kit);
  if (G3) litter(kit);
  if (NIGHT) practicals(kit);
}
