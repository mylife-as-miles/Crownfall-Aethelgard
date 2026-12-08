// SPDX-License-Identifier: MIT
// The cathedral's shell: piers, arcades, triforium, clerestory, vaults, aisles, the flat east wall with its
// rose, the west wall with the door and the west rose, the floors with the sunken west landing, the drop and
// the stair well, and the under-cathedral below.

import * as THREE from "three";
import { ALTAR, BOARD_HALF, CRYPT_STEPS, DAIS_X, FRONT, NAMED, NAVE, UNDER, WEST } from "../../layout";
import { bevelBlock, block, floorGrid, flipWinding, lathe, moved, piercedWall, sweep, v3, wallShape } from "../../geo";
import type { Geo, V2 } from "../../geo";
import { MOULD, SOFFIT, archMoulding, archPath, archedWallShape, colonnette, ribVaultBay, ring, slenderPier, stringCourse, traceryWindow } from "../../gothic";
import type { Kit } from "../../kit";

/** East rose: centre height and glazed radius (raised and enlarged for the fitted int_hero camera). */
/** The under-cathedral, the drop and the steps in dark coursed limestone (stone_block_wall read as red brick). */
export const DARK = "cathedral.stoneDeep";

export const EAST_ROSE = { y: ALTAR.roseY, r: ALTAR.roseR };

const X = v3(1, 0, 0), Z = v3(0, 0, 1), UP = v3(0, 1, 0);
const neg = (v: THREE.Vector3) => v.clone().multiplyScalar(-1);

/** Bay boundaries from the west wall to the east wall. */
export const BAY_X: readonly number[] = [NAVE.westIn, ...NAVE.pierX, NAVE.eastIn];
/** F1: the pier Cael is pinned against: south side, level with the east edge of the board. */
export const PIN_PIER = { x: 10, z: NAVE.pierZ } as const;

/** Radius of the pier at `x` to the outside of its shafts: slender piers under arch, the two west pairs (the hero camera's
 *  foreground piers) heavier. */
export const pierRadius = (x: number): number => (x === NAVE.pierX[1] ? 1.7 : 1.35);
/** Where a sconce plate sits on a pier's face, from its centre. */
export const pierFace = (x: number): number => pierRadius(x) + 0.03;
/** arch: front face of the screen that holds the east rose in its stepped recess, and the recess orders. */
/** arch: one turned baluster of the triforium rails (a cheap five-sided lathe: there are 320 of them). */
const TRIFORIUM_BALUSTER = lathe([[0.07, NAVE.stringY], [0.05, NAVE.stringY + 0.12], [0.075, NAVE.stringY + 0.36], [0.04, NAVE.stringY + 0.62], [0.045, NAVE.stringY + 0.9], [0.07, NAVE.stringY + 1.02]], 5);
/** front: the hero camera's foreground rebuilt to the target. The drop widens south to DROP_Z1 and east past the board's
 *  south-west corner (the hole the target shows at the near right, onto the lit arcade that carries the board); a stair of
 *  seven deep worn steps between heavy newels, narrower than the landing; a sunken pit with a balustrade north of the
 *  board's west end (PIT). */
export const DROP_Z1 = 12.9;
/** front: the hole's extension east of the board's west edge, south of the board. */
export const DROP_EAST = { x0: -(BOARD_HALF + 0.3), x1: -5.4, z0: BOARD_HALF + 0.3, z1: DROP_Z1 } as const;
/** front: the stair to the board: narrower than the landing, seven steps. */
export const STAIR = { z0: -7.2, z1: 0.4, steps: 7 } as const;
/** front: the sunken pit north of the board's west end, and its floor level. */
export const PIT = { x0: -9.2, x1: -3.4, z0: -17.2, z1: -10.8, y: -2.6 } as const;
interface Rect { x0: number; x1: number; z0: number; z1: number }
/** front: true where (x, z) lies over an opening of the nave floor the foreground rebuild cut (the pit, the widened drop). */
export function overHole(x: number, z: number, margin = 0.3): boolean {
  const holes: Rect[] = [PIT, DROP_EAST, { x0: WEST.landingX1, x1: -BOARD_HALF, z0: WEST.dropZ0, z1: DROP_Z1 }];
  return holes.some((h) => x > h.x0 - margin && x < h.x1 + margin && z > h.z0 - margin && z < h.z1 + margin);
}
/** The rectangle less the holes, as rectangles (cut along every hole edge). */
function cutRects(r: Rect, holes: readonly Rect[]): Rect[] {
  const xs = [...new Set([r.x0, r.x1, ...holes.flatMap((h) => [h.x0, h.x1])].filter((x) => x >= r.x0 && x <= r.x1))].sort((a, b) => a - b);
  const zs = [...new Set([r.z0, r.z1, ...holes.flatMap((h) => [h.z0, h.z1])].filter((z) => z >= r.z0 && z <= r.z1))].sort((a, b) => a - b), out: Rect[] = [];
  for (let i = 0; i < xs.length - 1; i += 1) for (let j = 0; j < zs.length - 1; j += 1) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    if (!holes.some((h) => cx > h.x0 && cx < h.x1 && cz > h.z0 && cz < h.z1)) out.push({ x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1] });
  }
  return out;
}
/** Unnamed parts lying wholly west of this merge into their own "west" meshes. */
const WEST_CHUNK_X = -18;
export const RECESS = { x: 51, sill: 15, spring: 22, spans: [17.6, 16.4, 15.2] } as const;

function piers(kit: Kit): void {
  const xs = [...NAVE.pierX, NAVE.eastIn];
  for (const side of [-1, 1]) for (const x of xs) {
    const pier = slenderPier(pierRadius(x), NAVE.capY, NAVE.capTop), z = side * NAVE.pierZ;
    const pin = x === PIN_PIER.x && side === 1;
    kit.add("stoneTrim", pier.trim.map((g) => moved(g, x, 0, z)), { uv: "keep", tess: 0, name: pin ? NAMED.pinPier : undefined });
    kit.add("stone", pier.stone.map((g) => moved(g, x, 0, z)), { uv: "keep", tess: 0, name: pin ? NAMED.pinPier : undefined });
    // vaulting shafts up the nave face
    const zf = side * (NAVE.pierZ - 1.0 - 0.14);
    kit.add("stoneTrim", [-0.34, 0, 0.34].map((o) => moved(colonnette(o === 0 ? 0.2 : 0.14, NAVE.capTop, NAVE.triforiumTop), x + o, 0, zf - side * (o === 0 ? 0.12 : 0))), { uv: "keep", tess: 0 });
  }
}

function arcades(kit: Kit): void {
  for (const side of [-1, 1]) {
    const zIn = side * (NAVE.pierZ - 1), zOut = side * (NAVE.pierZ + 1), zMin = Math.min(zIn, zOut);
    const inward = side < 0 ? Z : neg(Z);            // normal of the nave face
    for (let b = 0; b < BAY_X.length - 1; b += 1) {
      const x0 = BAY_X[b], x1 = BAY_X[b + 1], w = x1 - x0, mid = (x0 + x1) / 2, span = w - 3.1;
      kit.add("stone", wallShape(archedWallShape(0, w, NAVE.capTop, NAVE.stringY, { u: w / 2, w: span, spring: NAVE.capTop, sharp: 1 }), NAVE.wallT, v3(x0, 0, zMin), X));
      kit.add("stoneTrim", [
        archMoulding(MOULD.order, v3(mid, NAVE.capTop, zIn), span, 1, inward),
        archMoulding(MOULD.roll, v3(mid, NAVE.capTop, zIn), span + 0.8, 1, inward),
        archMoulding(MOULD.order, v3(mid, NAVE.capTop, zOut), span, 1, neg(inward)),
        // a soffit roll under the arch, a second roll order and a hood mould on the nave face, a roll on the aisle face
        sweep(SOFFIT, archPath(v3(mid, NAVE.capTop, side * NAVE.pierZ), span, 1, inward, 12), inward),
        archMoulding(MOULD.roll, v3(mid, NAVE.capTop, zIn), span + 1.5, 1, inward, 12),
        archMoulding(MOULD.string, v3(mid, NAVE.capTop, zIn), span + 2.3, 1, inward, 12),
        archMoulding(MOULD.roll, v3(mid, NAVE.capTop, zOut), span + 0.8, 1, neg(inward)),
      ], { uv: "keep", tess: 0 });
      // triforium: an arcaded gallery with a balustrade on the nave face, a dark passage and a solid back wall
      const n = 4, ow = (w - 1.6) / n - 0.5, openings = Array.from({ length: n }, (_, i) => ({ u: 0.8 + ((i + 0.5) * (w - 1.6)) / n, w: ow, sill: NAVE.stringY + 0.05, spring: NAVE.stringY + 2.2, sharp: 1 }));
      kit.add("stone", wallShape(piercedWall(0, w, NAVE.stringY, NAVE.triforiumTop, openings, 6), 0.5, v3(x0, 0, side < 0 ? zIn - 0.5 : zIn), X));
      kit.add(DARK, [block(x0, x1, NAVE.stringY, NAVE.triforiumTop, zOut - side * 0.5, zOut), block(x0, x1, NAVE.stringY - 0.02, NAVE.stringY, Math.min(zIn, zOut), Math.max(zIn, zOut))]);
      const trim: Geo[] = [];
      for (const o of openings) {
        const zf = zIn + (side < 0 ? 0.1 : -0.1), zb = zIn + (side < 0 ? -0.25 : 0.25), xo = x0 + o.u;
        trim.push(archMoulding(MOULD.barThin, v3(xo, o.spring, zIn), o.w, 1, inward, 6, o.spring - o.sill), moved(colonnette(0.09, o.sill, o.spring), xo - o.w / 2 - 0.12, 0, zf), moved(colonnette(0.09, o.sill, o.spring), xo + o.w / 2 + 0.12, 0, zf));
        // balustrade in each opening: rail and small balusters
        trim.push(bevelBlock(xo - o.w / 2, xo + o.w / 2, NAVE.stringY + 1.02, NAVE.stringY + 1.12, zb - 0.09, zb + 0.09, 0.015));
        for (let k = 0; k < 5; k += 1) trim.push(moved(TRIFORIUM_BALUSTER, xo - o.w / 2 + ((k + 0.5) * o.w) / 5, 0, zb));
        for (const f of [-0.28, 0.3]) kit.candle(xo + f * o.w, NAVE.stringY + 1.12, zb, f < 0 ? 0.18 : 0.13, 0.02, 0.55);   // a row of candles on every rail
      }
      kit.add("stoneTrim", trim, { uv: "keep", tess: 0 });
      // clerestory wall with a traceried window
      // arch: the east bay's clerestory window stands west of the rose screen
      const lastBay = x1 === NAVE.eastIn, cw = lastBay ? { u: (RECESS.x + x0) / 2 - x0, w: 4.6, sill: NAVE.clerestorySill, spring: 35.6, sharp: 1.05 } : { u: w / 2, w: 6.2, sill: NAVE.clerestorySill, spring: 35.2, sharp: 0.95 };
      const cmid = x0 + cw.u;
      kit.add("stone", wallShape(piercedWall(0, w, NAVE.triforiumTop, NAVE.eavesY, [cw]), 1.6, v3(x0, 0, side < 0 ? zIn - 1.6 : zIn), X));
      traceryWindow(kit, { centre: v3(cmid, 0, zIn + (side < 0 ? -0.8 : 0.8)), normal: inward, w: cw.w, sill: cw.sill, spring: cw.spring, sharp: cw.sharp, lights: lastBay ? 2 : 3, glass: "cathedral.glassCler" });
      kit.add("stoneTrim", archMoulding(MOULD.roll, v3(cmid, cw.spring, zIn), cw.w, cw.sharp, inward, 10, cw.spring - cw.sill), { uv: "keep", tess: 0 });
    }
    for (const y of [NAVE.stringY, NAVE.triforiumTop]) kit.add("stoneTrim", stringCourse(MOULD.string, v3(NAVE.westIn, y, zIn), v3(NAVE.eastIn, y, zIn), inward), { uv: "keep", tess: 2 });
  }
}

function aisles(kit: Kit): void {
  for (const side of [-1, 1]) {
    const zIn = side * NAVE.aisleWallZ, zOut = side * (NAVE.aisleWallZ + NAVE.aisleWallT), inward = side < 0 ? Z : neg(Z);
    for (let b = 0; b < BAY_X.length - 1; b += 1) {
      const x0 = BAY_X[b], x1 = BAY_X[b + 1], w = x1 - x0, mid = (x0 + x1) / 2;
      const win = { u: w / 2, w: 4.6, sill: 6.2, spring: 13.6, sharp: 1 };
      kit.add("stone", wallShape(piercedWall(0, w, UNDER.floorY, NAVE.aisleEavesY, [win]), NAVE.aisleWallT, v3(x0, 0, Math.min(zIn, zOut)), X));
      traceryWindow(kit, { centre: v3(mid, 0, (zIn + zOut) / 2), normal: inward, w: win.w, sill: win.sill, spring: win.spring, sharp: 1, lights: 3, glass: "cathedral.glassAisle" });
      kit.add("stoneTrim", [
        archMoulding(MOULD.order, v3(mid, win.spring, zIn), win.w, 1, inward, 10, win.spring - win.sill),
        moved(colonnette(0.2, 0, NAVE.capTop), x0, 0, zIn - side * 0.2),
      ], { uv: "keep", tess: 0 });
      const vault = ribVaultBay(x0, x1, Math.min(side * (NAVE.pierZ + 1), zIn), Math.max(side * (NAVE.pierZ + 1), zIn), NAVE.capTop, NAVE.aisleCrownY, { wallApexDrop: 0.3, ridge: true });
      kit.add("stone", vault.webs, { tess: 0 });
      kit.add("stoneTrim", vault.ribs, { uv: "keep", tess: 0 });
    }
    kit.add("stoneTrim", stringCourse(MOULD.string, v3(NAVE.westIn, 5.4, zIn), v3(NAVE.eastIn, 5.4, zIn), inward), { uv: "keep", tess: 2 });
  }
}

function naveVault(kit: Kit): void {
  const zw = NAVE.pierZ - 1;
  for (let b = 0; b < BAY_X.length - 1; b += 1) {
    const x1 = BAY_X[b + 1] === NAVE.eastIn ? RECESS.x : BAY_X[b + 1];     // arch: the east bay's vault ends on the rose screen
    const vault = ribVaultBay(BAY_X[b], x1, -zw, zw, NAVE.triforiumTop, NAVE.crownY, { wallApexDrop: 2.2, big: true, ridge: true });
    kit.add("stone", vault.webs, { tess: 0 });
    kit.add("stoneTrim", vault.ribs, { uv: "keep", tess: 0 });
  }
}

/** Petal tracery of a rose window in the plane x = const: `petals` pointed petals round a central ring, small
 *  circles between their tips. `normal` is the face normal the bars are modelled towards. */
export function roseTracery(c: THREE.Vector3, R: number, normal: THREE.Vector3, petals = 12): Geo[] {
  const bars: Geo[] = [ring(MOULD.bar, c, R * 0.17, normal, 20), ring(MOULD.bar, c, R - 0.12, normal, 48)], u = new THREE.Vector3().crossVectors(UP, normal).normalize();
  const at = (r: number, a: number) => c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(UP, Math.sin(a) * r);
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * Math.PI * 2, half = (Math.PI / petals) * 0.94, r0 = R * 0.17, r1 = R * 0.9, path: THREE.Vector3[] = [], n = 9;
    for (let k = 0; k <= n; k += 1) { const t = k / n; path.push(at(r0 + (r1 - r0) * t, a + half * Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 0.9 * (1 - t * 0.05) * (t < 1 ? 1 : 0))); }
    for (let k = n - 1; k >= 0; k -= 1) { const t = k / n; path.push(at(r0 + (r1 - r0) * t, a - half * Math.sin(Math.PI * Math.min(1, t * 1.12)) ** 0.9 * (1 - t * 0.05))); }
    bars.push(sweep(MOULD.barThin, path, normal));
    bars.push(ring(MOULD.barThin, at(R * 0.5, a), R * 0.085, normal, 10));
    bars.push(ring(MOULD.barThin, at(R * 0.86, a + Math.PI / petals), R * 0.075, normal, 10));
  }
  for (let k = 0; k < 4; k += 1) bars.push(ring(MOULD.barThin, at(R * 0.075, (k * Math.PI) / 2 + Math.PI / 4), R * 0.07, normal, 8));
  return bars;
}
function roseGlass(kit: Kit, c: THREE.Vector3, R: number, inward: THREE.Vector3, glass: string): void {
  const u = new THREE.Vector3().crossVectors(UP, inward).normalize();
  const disc = (out: number, flip: boolean): Geo => {
    const g = new THREE.CircleGeometry(R, 48).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(u, UP, inward).setPosition(c.clone().addScaledVector(inward, out)));
    return flip ? flipWinding(g) : g;
  };
  kit.add(glass, disc(0.05, false), { uv: "keep", tess: 0 });
  kit.add("glassDark", disc(-0.05, true), { uv: "keep", tess: 0 });
  kit.windows.push({ centre: [c.x, c.y, c.z], normal: [inward.x, inward.y, inward.z], width: R * 2, height: R * 2, kind: glass, sector: kit.sector });
}

/** The flat east wall across nave and aisles, with the east rose high on the axis and a window at each aisle end. */
function eastWall(kit: Kit): void {
  const half = UNDER.halfZ, t = NAVE.eastOut - NAVE.eastIn, R = EAST_ROSE.r, west = neg(X);
  const aisle = [-1, 1].map((s) => ({ u: s * (NAVE.pierZ + 1 + (NAVE.aisleWallZ - NAVE.pierZ - 1) / 2), w: 4.2, sill: 6.2, spring: 13, sharp: 1 }));
  const shape = piercedWall(-half, half, UNDER.ceilY, NAVE.eavesY, aisle, 10);
  const hole = new THREE.Path(); hole.absarc(0, EAST_ROSE.y, R, 0, Math.PI * 2, true); shape.holes.push(hole);
  kit.add("stone", wallShape(shape, t, v3(NAVE.eastOut, 0, 0), Z, 24));
  const c = v3((NAVE.eastIn + NAVE.eastOut) / 2, EAST_ROSE.y, 0);
  kit.add("stoneTrim", [
    ...roseTracery(c, R, west),
    ring(MOULD.order, v3(NAVE.eastIn, EAST_ROSE.y, 0), R, west, 48), ring(MOULD.roll, v3(NAVE.eastIn, EAST_ROSE.y, 0), R + 0.6, west, 48),
    // a string course under the rose (the recess screen stands in front of the rest of the wall)
    stringCourse(MOULD.string, v3(NAVE.eastIn, 14.6, -NAVE.pierZ + 1), v3(NAVE.eastIn, 14.6, NAVE.pierZ - 1), west),
  ], { uv: "keep", tess: 0 });
  roseGlass(kit, c, R, west, "cathedral.glassEast");
  for (const a of aisle) {
    traceryWindow(kit, { centre: v3(c.x, 0, a.u), normal: west, w: a.w, sill: a.sill, spring: a.spring, sharp: 1, lights: 2, glass: "cathedral.glassAisle" });
    kit.add("stoneTrim", archMoulding(MOULD.order, v3(NAVE.eastIn, a.spring, a.u), a.w, 1, west, 10, a.spring - a.sill), { uv: "keep", tess: 0 });
  }
}

/** arch: the east rose seen through a deep stepped recess. A screen wall X[RECESS.x, eastIn] above the reredos fills the
 *  vault's cross-section; a pointed opening is cut through it in three orders, each stepping in towards the rose, with a
 *  roll on every arris, a shaft in every step and a hood mould over the outer order; blind lancets on its face either
 *  side. The wall round the rose sits back in the recess, in its own shadow. */
function roseRecess(kit: Kit): void {
  const zw = NAVE.pierZ - 1, west = neg(X), top = NAVE.eavesY, { sill, spring, spans } = RECESS, trim: Geo[] = [];
  spans.forEach((span, k) => {
    const xf = RECESS.x + k, xb = xf + 1;
    kit.add("stone", wallShape(archedWallShape(-zw, zw, sill, top, { u: 0, w: span, spring, sharp: 1 }, 16), 1, v3(xb, 0, 0), Z, 16));
    trim.push(archMoulding(MOULD.roll, v3(xf, spring, 0), span + 0.05, 1, west, 16, spring - sill));
    for (const s of [-1, 1]) trim.push(moved(colonnette(0.16, sill, spring, 8), xf + 0.18, 0, s * (span / 2 + 0.2)));
  });
  trim.push(archMoulding(MOULD.order, v3(RECESS.x, spring, 0), spans[0] + 0.9, 1, west, 16, spring - sill));
  trim.push(archMoulding(MOULD.string, v3(RECESS.x, spring, 0), spans[0] + 1.9, 1, west, 16, 1.2));
  // blind tracery on the screen's face either side of the opening: a tall moulded lancet holding two lights
  for (const s of [-1, 1]) {
    const zc = s * (spans[0] / 2 + 1.0 + (zw - spans[0] / 2 - 1.0) / 2), bw = zw - spans[0] / 2 - 1.6;
    trim.push(archMoulding(MOULD.order, v3(RECESS.x, 30.5, zc), bw, 1.15, west, 10, 30.5 - (sill + 1.2)));
    for (const o of [-1, 1]) trim.push(archMoulding(MOULD.barThin, v3(RECESS.x, 28.5, zc + (o * bw) / 4), bw / 2 - 0.25, 1, west, 6, 28.5 - (sill + 1.2)));
    trim.push(ring(MOULD.barThin, v3(RECESS.x, 28.5 + bw * 0.62, zc), bw * 0.22, west, 14));
  }
  trim.push(stringCourse(MOULD.string, v3(RECESS.x, sill, -zw), v3(RECESS.x, sill, zw), west));
  kit.add("stoneTrim", trim, { uv: "keep", tess: 0 });
}

/** The whole west wall, X from westOut to westIn: the door (two oak leaves) and the west rose are the only openings.
 *  The graveyard zone dresses its outer face. */
function westWall(kit: Kit): void {
  const half = UNDER.halfZ, t = NAVE.westIn - NAVE.westOut, dz = FRONT.doorHalfZ, dh = FRONT.doorH, R = FRONT.roseR, xm = (NAVE.westIn + NAVE.westOut) / 2;
  const upper = new THREE.Shape([[-half, 0], [-dz, 0], [-dz, dh], [dz, dh], [dz, 0], [half, 0], [half, NAVE.eavesY], [-half, NAVE.eavesY]].map(([u, v]) => new THREE.Vector2(u, v)));
  const hole = new THREE.Path(); hole.absarc(0, FRONT.roseY, R, 0, Math.PI * 2, true); upper.holes.push(hole);
  // below the nave floor the wall stands on round arches, so the under-cathedral runs through under it
  const sub = piercedWall(-half, half, UNDER.floorY, 0, [-22, -11.8, -2, 9, 21].map((u) => ({ u, w: 6.4, sill: UNDER.floorY + 0.04, spring: -5.4, sharp: 0.5 })), 8);
  kit.add("stone", [wallShape(upper, t, v3(NAVE.westIn, 0, 0), Z, 24), wallShape(sub, t, v3(NAVE.westIn, 0, 0), Z)]);
  kit.add("stoneTrim", [
    archMoulding(MOULD.order, v3(NAVE.westIn, dh, 0), dz * 2 + 0.5, 1, X, 12, dh), archMoulding(MOULD.roll, v3(NAVE.westIn, dh, 0), dz * 2 + 1.5, 1, X, 12, dh),
    block(NAVE.westIn - 0.05, NAVE.westIn + 0.18, dh - 0.25, dh + 0.25, -dz - 0.3, dz + 0.3),
    ring(MOULD.order, v3(NAVE.westIn, FRONT.roseY, 0), R, X, 48), ring(MOULD.roll, v3(NAVE.westIn, FRONT.roseY, 0), R + 0.55, X, 48),
    ...roseTracery(v3(xm, FRONT.roseY, 0), R, X),
  ], { uv: "keep", tess: 0 });
  const leaves: Geo[] = [], straps: Geo[] = [];
  for (const s of [-1, 1]) {
    leaves.push(bevelBlock(xm - 0.09, xm + 0.09, 0.02, dh, s * 0.02, s * dz, 0.02));
    for (let i = 0; i < 6; i += 1) leaves.push(bevelBlock(xm - 0.13, xm + 0.13, 0.02, dh, s * (0.06 + i * (dz / 6)), s * (0.06 + i * (dz / 6) + 0.08), 0.01));
    for (const y of [0.9, 3.2, 5.6]) for (const fx of [-0.14, 0.14]) straps.push(block(xm + fx - 0.012, xm + fx + 0.012, y, y + 0.14, s * 0.2, s * (dz - 0.25)));
  }
  kit.add("wood", leaves, { name: NAMED.doors });
  kit.add("iron", straps, { tess: 0 });
  roseGlass(kit, v3(xm, FRONT.roseY, 0), R, X, "cathedral.glassRose");
}

/** A straight flight as one solid: `n` steps going down from (topX, topY) in direction `dir` (+1 east, -1 west). */
function flight(topX: number, topY: number, dir: number, n: number, rise: number, run: number, z0: number, z1: number, soffit = 0.6): Geo {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
  for (let i = 0; i < n; i += 1) pts.push(new THREE.Vector2(i * run, -(i + 1) * rise), new THREE.Vector2((i + 1) * run, -(i + 1) * rise));
  pts.push(new THREE.Vector2(n * run, -n * rise - soffit), new THREE.Vector2(n * run - Math.min(2.4, n * run * 0.5), -n * rise - soffit), new THREE.Vector2(0, -rise - soffit - 0.3));
  // wallShape grows along dir x UP: +X -> +Z (start at z0), -X -> -Z (start at z1)
  return wallShape(new THREE.Shape(pts), z1 - z0, v3(topX, topY, dir > 0 ? z0 : z1), dir > 0 ? X : neg(X), 1);
}

/** A rectangle of nave floor at Y = 0 with the under-cathedral's ceiling beneath it. */
function floorSlab(kit: Kit, x0: number, x1: number, z0: number, z1: number): void {
  if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
  kit.add("cathedral.floor", floorGrid(x0, x1, z0, z1, 0, 1.4), { uv: "keep", tess: 0 });
  if (x0 < UNDER.x1) kit.add(DARK, flipWinding(floorGrid(x0, Math.min(x1, UNDER.x1), z0, z1, UNDER.ceilY, 2.4)), { uv: "keep", tess: 0, sector: "under" });
}

function floors(kit: Kit): void {
  const W = NAVE.aisleWallZ, B = BOARD_HALF + 0.3, L = WEST.landingHalfZ;
  floorSlab(kit, NAVE.westIn, WEST.doorFloorX1, -W, W);                                 // inside the door, under the gallery
  floorSlab(kit, WEST.doorFloorX1, WEST.wellX0, -W, -L);                                // north of the sunken landing
  floorSlab(kit, WEST.wellX0, -B, -W, WEST.wellZ0);                                     // north of the stair well
  floorSlab(kit, WEST.wellX1, -B, WEST.wellZ0, WEST.wellZ1);                            // head of the stair well
  const slabs = (r: Rect, holes: readonly Rect[]) => { for (const c of cutRects(r, holes)) floorSlab(kit, c.x0, c.x1, c.z0, c.z1); };
  const southHole = { x0: WEST.landingX1, x1: -B, z0: L, z1: DROP_Z1 };
  slabs({ x0: WEST.doorFloorX1, x1: -B, z0: L, z1: W }, [southHole]);   // south of the landing and the drop
  slabs({ x0: -B, x1: B, z0: -W, z1: -B }, [PIT]);                     // either side of the board
  slabs({ x0: -B, x1: B, z0: B, z1: W }, [DROP_EAST]);
  floorSlab(kit, B, ALTAR.stepsX0, -W, W);                                              // from the board to the altar steps
  floorSlab(kit, ALTAR.stepsX0, NAVE.eastIn, -W, -ALTAR.daisHalfZ); floorSlab(kit, ALTAR.stepsX0, NAVE.eastIn, ALTAR.daisHalfZ, W);
  floorSlab(kit, ALTAR.stepsX0, DAIS_X, -ALTAR.daisHalfZ, -ALTAR.stepsHalfZ); floorSlab(kit, ALTAR.stepsX0, DAIS_X, ALTAR.stepsHalfZ, ALTAR.daisHalfZ);
  // the sunken west landing, its retaining walls, the steps down from the door and the stair up to the board
  const ly = WEST.landingY;
  kit.add("cathedral.floor", floorGrid(WEST.landingX0, WEST.landingX1, -L, L, ly, 1.4), { uv: "keep", tess: 0 });
  kit.add("stone", [block(WEST.landingX0, WEST.landingX1, UNDER.ceilY - 1.6, ly - 0.001, -L, L), block(WEST.doorFloorX1, -B, UNDER.ceilY, -0.001, -L - 0.45, -L), block(WEST.doorFloorX1, WEST.landingX1, UNDER.ceilY, -0.001, L, L + 0.45)]);
  kit.add("stoneTrim", flight(WEST.doorFloorX1, 0, 1, WEST.steps, WEST.stepRise, WEST.stepRun, -L, L), { name: "wyrdmark.nave.doorSteps", tess: 1.2 });
  frontFloors(kit);
  // rims: the thickness of the floor round the board pit, the drop and the well
  const rim = (x0: number, x1: number, z0: number, z1: number) => kit.add("stoneTrim", block(x0, x1, UNDER.ceilY, -0.001, z0, z1));
  rim(-B, B, -B - 0.4, -B); rim(B, B + 0.4, -B, B); rim(-B, B, B, B + 0.4);
  rim(WEST.wellX0, WEST.wellX1, WEST.wellZ0 - 0.4, WEST.wellZ0); rim(WEST.wellX0 - 0.4, WEST.wellX0, WEST.wellZ0, WEST.wellZ1); rim(WEST.wellX0, -B, WEST.wellZ1, -L - 0.45);
  // checker paving from the board to the altar steps: the same module as the board, set flush in the floor
  const ivory: Geo[] = [], black: Geo[] = [], sq = BOARD_HALF / 4;
  for (let r = 0; r < ALTAR.pavingRanks; r += 1) for (let f = 0; f < 8; f += 1) {
    const x0 = BOARD_HALF + 0.14 + r * sq, z0 = -BOARD_HALF + f * sq;
    ((r + f) % 2 ? ivory : black).push(bevelBlock(x0 + 0.008, x0 + sq - 0.008, -0.08, 0.02, z0 + 0.008, z0 + sq - 0.008, 0.008));
  }
  kit.add("cathedral.marbleIvory", ivory, { tess: 1.2, name: "wyrdmark.nave.paving" }); kit.add("cathedral.marbleBlack", black, { tess: 1.2, name: "wyrdmark.nave.paving" });
}

/** front: the stair as seven deep worn steps (each its own block, nosings rounded and a little out of true) on a solid
 *  bed, filled ground either side of the narrower flight, the walls of the widened hole, and the sunken pit. */
function frontFloors(kit: Kit): void {
  const ly = WEST.landingY, B = BOARD_HALF + 0.3, n = STAIR.steps, rise = -ly / (n + 1), run = (WEST.landingX1 - -BOARD_HALF) / -n, steps: Geo[] = [];   // n treads, n + 1 risers
  for (let i = 0; i < n; i += 1) {
    // step i: its tread at y = -(i + 1) * rise, running west from x = -BOARD_HALF - i * run
    const xe = -BOARD_HALF - i * run, top = -(i + 1) * rise, sag = ((i * 37) % 7) / 7 - 0.5;
    const g = bevelBlock(xe - run - 0.05, xe + 0.02, top - rise - 0.25, top, STAIR.z0 + 0.03, STAIR.z1 - 0.03, 0.07);
    g.rotateX(sag * 0.006).rotateZ(sag * 0.008).translate(0, sag * 0.012, 0);
    steps.push(g);
  }
  kit.add(DARK, steps, { name: "wyrdmark.nave.boardStair", tess: 1.0, userData: { steps: n, rise, run } });
  kit.add("stone", block(WEST.landingX1, -BOARD_HALF, UNDER.ceilY - 1.6, ly - 0.4, STAIR.z0, STAIR.z1));            // the flight's bed
  // ground either side of the flight, up to the nave floor: north to the landing's edge, south as the cheek wall at the drop
  kit.add("stone", [block(WEST.landingX1, -B, ly - 0.4, -0.001, -WEST.landingHalfZ, STAIR.z0), block(WEST.landingX1, -B, UNDER.ceilY - 1.6, -0.001, STAIR.z1, WEST.dropZ0)]);
  kit.add("cathedral.floor", [floorGrid(WEST.landingX1, -B, -WEST.landingHalfZ, STAIR.z0, 0, 1.4), floorGrid(WEST.landingX1, -B, STAIR.z1, WEST.dropZ0, 0, 1.4)], { uv: "keep", tess: 0 });
  // walls of the widened hole: south face, the landing's floor end on the west, the east end past the board's corner
  kit.add(DARK, [block(WEST.landingX1 - 0.45, WEST.landingX1, UNDER.ceilY, -0.001, WEST.landingHalfZ, DROP_Z1 + 0.45), block(WEST.landingX1, DROP_EAST.x1 + 0.45, UNDER.ceilY, -0.001, DROP_Z1, DROP_Z1 + 0.45), block(DROP_EAST.x1, DROP_EAST.x1 + 0.45, UNDER.ceilY, -0.001, DROP_EAST.z0, DROP_Z1)]);
  // the pit: walls, floor, and its outer skin hanging into the under-cathedral
  const p = PIT;
  kit.add(DARK, [floorGrid(p.x0, p.x1, p.z0, p.z1, p.y, 1.6)], { uv: "keep", tess: 0 });
  kit.add(DARK, [block(p.x0 - 0.4, p.x0, p.y - 0.5, -0.001, p.z0 - 0.4, p.z1 + 0.4), block(p.x1, p.x1 + 0.4, p.y - 0.5, -0.001, p.z0 - 0.4, p.z1 + 0.4), block(p.x0, p.x1, p.y - 0.5, -0.001, p.z0 - 0.4, p.z0), block(p.x0, p.x1, p.y - 0.5, -0.001, p.z1, p.z1 + 0.4), block(p.x0, p.x1, p.y - 0.5, p.y - 0.001, p.z0, p.z1)]);
}

function dais(kit: Kit): void {
  const h = ALTAR.daisHalfZ, y = ALTAR.daisY;
  kit.add("cathedral.floor", [floorGrid(DAIS_X, NAVE.eastIn, -h, h, y, 1.4)], { uv: "keep", tess: 0, name: "wyrdmark.nave.dais" });
  kit.add("stone", [block(DAIS_X, DAIS_X + 0.4, 0, y - 0.001, -h, -ALTAR.stepsHalfZ), block(DAIS_X, DAIS_X + 0.4, 0, y - 0.001, ALTAR.stepsHalfZ, h), block(DAIS_X, NAVE.eastIn, 0, y - 0.001, -h - 0.4, -h), block(DAIS_X, NAVE.eastIn, 0, y - 0.001, h, h + 0.4)]);
  const steps: Geo[] = [];
  for (let i = 0; i < ALTAR.steps; i += 1) steps.push(bevelBlock(ALTAR.stepsX0 + i * ALTAR.stepRun, DAIS_X + 0.02, i * ALTAR.stepRise, (i + 1) * ALTAR.stepRise, -ALTAR.stepsHalfZ, ALTAR.stepsHalfZ, 0.012));
  kit.add(DARK, steps, { name: "wyrdmark.nave.altarSteps", tess: 1.2 });
}

/** West gallery over the door, on three low round arches. The hero camera looks down the nave from here. */
function tribune(kit: Kit): void {
  const zw = NAVE.pierZ - 1, y = WEST.tribuneY;
  kit.add("stone", block(NAVE.westIn, WEST.tribuneX1, y - 0.5, y, -zw, zw));
  const shape = new THREE.Shape([new THREE.Vector2(-zw, 0), new THREE.Vector2(zw, 0), new THREE.Vector2(zw, y - 0.5), new THREE.Vector2(-zw, y - 0.5)]);
  for (const u of [-10.4, 0, 10.4]) { const hole = new THREE.Path(), w = 8.6, pts: THREE.Vector2[] = [new THREE.Vector2(u - w / 2, 0.001)]; for (let i = 0; i <= 12; i += 1) { const a = Math.PI - (i / 12) * Math.PI; pts.push(new THREE.Vector2(u + (Math.cos(a) * w) / 2, 0.5 + Math.sin(a) * (y - 1.3))); } pts.push(new THREE.Vector2(u + w / 2, 0.001)); hole.setFromPoints(pts.reverse()); shape.holes.push(hole); }
  kit.add("stone", wallShape(shape, 1.2, v3(WEST.tribuneX1, 0, 0), Z, 1));
}

/** The under-cathedral: one dark hall under the terrace, the nave and the altar, reached by the stair and the breach. */
function underCathedral(kit: Kit): void {
  kit.sector = "under";
  const x0 = UNDER.x0, x1 = UNDER.x1, zw = UNDER.halfZ, B = BOARD_HALF + 0.3;
  kit.add(DARK, floorGrid(x0, x1, -zw, zw, UNDER.floorY, 2.4), { uv: "keep", tess: 0 });
  kit.add(DARK, block(x1, x1 + 1.5, UNDER.floorY, 0, -zw, zw));
  for (const side of [-1, 1]) kit.add(DARK, block(x0, NAVE.westIn, UNDER.floorY, 0, side * zw, side * (zw + 1.5)));
  kit.add(DARK, flipWinding(floorGrid(x0, NAVE.westIn, -zw, zw, UNDER.ceilY, 2.4)), { uv: "keep", tess: 0 });   // ceiling under the terrace and the west wall
  // squat piers under the nave piers and under the terrace, joined by round arches along the nave
  const xs = [-44, ...NAVE.pierX], h = UNDER.ceilY - UNDER.floorY;
  for (const side of [-1, 1]) for (const x of xs) {
    const z = side * NAVE.pierZ;
    kit.add(DARK, [bevelBlock(x - 1.9, x + 1.9, UNDER.floorY, UNDER.floorY + 1.1, z - 1.9, z + 1.9, 0.06), bevelBlock(x - 1.5, x + 1.5, UNDER.floorY + 1.1, UNDER.ceilY - 0.9, z - 1.5, z + 1.5, 0.06), bevelBlock(x - 1.9, x + 1.9, UNDER.ceilY - 0.9, UNDER.ceilY, z - 1.9, z + 1.9, 0.06)]);
  }
  for (const side of [-1, 1]) for (let i = 0; i < xs.length - 1; i += 1) {
    const a = xs[i], b = xs[i + 1], w = b - a;
    kit.add(DARK, wallShape(archedWallShape(0, w, UNDER.floorY + h * 0.45, UNDER.ceilY, { u: w / 2, w: w - 3.4, spring: UNDER.floorY + h * 0.45, sharp: 0.52 }), 2.4, v3(a, 0, side * NAVE.pierZ - 1.2), X));
  }
  // under the board: arcades on round columns that carry it, seen from above through the drop
  const cols: Geo[] = [], arches: Geo[] = [], colZ = [-B, -B / 3, B / 3, B];
  // front: taller columns and arches springing at -4.2, so the arcade (not its spandrel) is what the hole shows
  const spring = -4.2, sharp = 0.6;
  for (const ax of [-BOARD_HALF - 0.1, -BOARD_HALF / 3, BOARD_HALF / 3, BOARD_HALF + 0.1]) {
    for (const z of colZ) cols.push(moved(colonnette(0.42, UNDER.floorY, spring, 12), ax, 0, z));
    for (let i = 0; i < colZ.length - 1; i += 1) {
      const w = colZ[i + 1] - colZ[i], span = w - 1.0;
      arches.push(wallShape(archedWallShape(0, w, spring, -0.18, { u: w / 2, w: span, spring, sharp }, 10), 0.9, v3(ax + 0.45, 0, colZ[i]), Z, 1));
      for (const s of [-1, 1]) cols.push(archMoulding(MOULD.roll, v3(ax + s * 0.45, spring, colZ[i] + w / 2), span, sharp, v3(s, 0, 0), 10));
    }
  }
  kit.add("stoneTrim", cols, { uv: "keep", tess: 0, name: "wyrdmark.under.boardArcade" });
  kit.add(DARK, arches, { name: "wyrdmark.under.boardArcade" });
  // C4.3: where she lands: a marker patch on the floor under the drop
  kit.add(DARK, floorGrid(WEST.landingX1, -BOARD_HALF, WEST.dropZ0, WEST.dropZ1, UNDER.floorY + 0.02, 1.6), { uv: "keep", tess: 0, name: NAMED.drop });
  // a few candles far below: the under-cathedral is not empty
  for (const [cx, cz] of [[-6, 4], [-3, -6], [5, 7], [12, -3], [-20, 6], [-30, -4], [26, 2], [40, -2]] as const) { kit.add("iron", moved(colonnette(0.04, UNDER.floorY, UNDER.floorY + 1.2, 6), cx, 0, cz), { uv: "keep", tess: 0 }); kit.candle(cx, UNDER.floorY + 1.2, cz, 0.22, 0.03, 1.2); }
  kit.sector = "nave";
}

/** E1: the long stair from the under-cathedral, in its well north of the board. */
function cryptStair(kit: Kit): void {
  kit.add("stoneTrim", flight(WEST.wellX1, 0, -1, CRYPT_STEPS, WEST.cryptRise, WEST.cryptRun, WEST.wellZ0, WEST.wellZ1, 0.9), {
    name: NAMED.stairs, tess: 1.2, userData: { steps: CRYPT_STEPS, rise: WEST.cryptRise, run: WEST.cryptRun, topX: WEST.wellX1, z0: WEST.wellZ0, z1: WEST.wellZ1, descends: "west" },
  });
}

export function buildNaveShell(kit: Kit): void {
  kit.sector = "nave";
  // the west end (the hero camera's foreground) merges apart from the rest, so the floor mirror can leave it out
  kit.chunker = (box) => (box.max.x < WEST_CHUNK_X ? "west" : "");
  piers(kit); arcades(kit); aisles(kit); naveVault(kit); eastWall(kit);
  roseRecess(kit);
  kit.sector = "front"; westWall(kit); kit.sector = "nave";
  floors(kit); dais(kit); cryptStair(kit); tribune(kit);
  underCathedral(kit);
}
export type { V2 };
