// SPDX-License-Identifier: MIT
// What stands in the nave: the 8x8 board, pews (some broken by the board's rising), fallen masonry, the black
// altar and its reredos, statues, wall tombs, candles and chandeliers, and the balustrades of the west end.
// The pieces the script needs are named (see NAMED in layout.ts).

import * as THREE from "three";
import { ALTAR, BOARD_HALF, BOARD_TOP, DAIS_X, NAMED, NAVE, SLAB_THICK, SQ, UNDER, WEST, squareCentre, squareIsDark, squareName } from "../../layout";
import { bevelBlock, block, lathe, merge, moved, piercedWall, pointedArch, prism, sweep, v3, wallShape } from "../../geo";
import type { Geo } from "../../geo";
import { MOULD, archMoulding, balustrade, pinnacle, sconce } from "../../gothic";
import type { Kit } from "../../kit";
import { Rng } from "../../rng";
import { tombChest } from "../../monuments";
import { BAY_X, DARK, DROP_EAST, DROP_Z1, PIN_PIER, PIT, STAIR, overHole, pierFace } from "./nave";
import { ct } from "./flags";

/** props: brown oak pews with carved ends at a third of the triangles (broken and shoved ones in the south block, a
 *  fallen one in the south aisle, more rubble), small wrought-iron crowns on long chains where the target hangs them
 *  instead of the ring chandeliers, iron sconces with scrolled arms, statues on tall plinths, a gabled wall tomb in the
 *  near north bay. Geometry: its own bake (gi.props.bin). */
const PROPS = ct("props");

const X = v3(1, 0, 0), Z = v3(0, 0, 1), UP = v3(0, 1, 0);

/** G: sixty-four separate slabs in their risen state. h1, the white corner slab over the drop, is cracked. */
function board(kit: Kit): void {
  const gap = 0.012, h = SQ / 2 - gap;
  for (let rank = 0; rank < 8; rank += 1) for (let file = 0; file < 8; file += 1) {
    const c = squareCentre(file, rank), dark = squareIsDark(file, rank), name = squareName(file, rank), cracked = name === "h1";
    let geo: Geo = bevelBlock(c.x - h, c.x + h, BOARD_TOP - SLAB_THICK, BOARD_TOP, c.z - h, c.z + h, 0.012);
    if (cracked) {
      // two pieces along a diagonal break; the southern one sags towards the drop
      const north = prism([[-h, -h], [h, -h], [h, -0.1 * h], [-h, 0.55 * h]], -SLAB_THICK, 0, 0.012), south = prism([[-h, 0.63 * h], [h, -0.02 * h], [h, h], [-h, h]], -SLAB_THICK, 0, 0.012);
      south.rotateZ(0.045).translate(-0.02, -0.05, 0.03);
      geo = merge([north, south]);
      // its bed has fallen into the drop; the slab has slid west and hangs cantilevered over the hole, dipping
      geo.translate(-h, 0, 0).rotateZ(0.075).translate(h - 0.78, -0.02, 0.05);
      geo = moved(geo, c.x, BOARD_TOP, c.z);
    }
    kit.add(dark ? "cathedral.marbleBlack" : "cathedral.marbleIvory", geo, {
      name: `${NAMED.board}.${name}`, tess: 0.8, userData: { square: name, file, rank, dark, altarStone: name === "e5", cracked, restY: BOARD_TOP },
    });
  }
}

/** One oak pew, facing +X, lying along Z, centred on the origin: seat, raked back, shaped ends, book ledge, kneeler. */
export function pewGeometry(length: number): Geo {
  const l = length / 2, end = new THREE.Shape([[-0.22, 0], [0.5, 0], [0.5, 0.44], [0.44, 0.56], [0.2, 0.6], [0.06, 0.72], [0.02, 1.02], [-0.03, 1.14], [-0.1, 1.3], [-0.17, 1.14], [-0.22, 1.02]].map(([x, y]) => new THREE.Vector2(x, y)));
  return merge([
    bevelBlock(-0.06, 0.44, 0.4, 0.455, -l, l, 0.008),                // seat
    bevelBlock(0.36, 0.4, 0.08, 0.4, -l, l, 0.006),                   // front apron
    moved(bevelBlock(-0.022, 0.022, 0, 0.72, -l, l, 0.006).rotateZ(0.12), -0.11, 0.3, 0),   // raked back
    bevelBlock(-0.24, -0.1, 0.99, 1.045, -l, l, 0.01),                // top rail
    bevelBlock(-0.2, -0.16, 0.06, 0.34, -l, l, 0.006),                // back apron
    bevelBlock(-0.44, -0.2, 0.62, 0.66, -l, l, 0.006),                // book ledge for the row behind
    bevelBlock(-0.62, -0.42, 0.13, 0.17, -l + 0.1, l - 0.1, 0.006),   // kneeler for the row behind
    wallShape(end, 0.07, v3(0, 0, -l - 0.07), X, 2), wallShape(end, 0.07, v3(0, 0, l), X, 2),
    wallShape(end, 0.05, v3(0, 0, -0.025), X, 2),
  ]);
}

/** props: one oak pew in about 230 triangles, facing +X along Z, centred on the origin: seat, raked back with a top
 *  rail, book ledge and kneeler for the row behind, and two carved ends (a poppyhead outline with a scroll notch and a
 *  blind pointed arch on the outer face). */
export function oakPew(length: number, carvedEnds: readonly number[] = [-1, 1]): Geo {
  const l = length / 2;
  const end = new THREE.Shape([[-0.24, 0], [0.5, 0], [0.5, 0.42], [0.42, 0.5], [0.44, 0.58], [0.3, 0.6], [0.06, 0.74], [0.02, 1.02], [-0.02, 1.1], [0.02, 1.2], [-0.08, 1.36], [-0.2, 1.2], [-0.16, 1.1], [-0.24, 1.0]].map(([x, y]) => new THREE.Vector2(x, y)));
  const parts: Geo[] = [
    bevelBlock(-0.06, 0.44, 0.4, 0.46, -l, l, 0.012),
    block(0.38, 0.41, 0.1, 0.4, -l, l),
    moved(block(-0.025, 0.025, 0, 0.7, -l, l).rotateZ(0.12), -0.1, 0.32, 0),
    bevelBlock(-0.25, -0.1, 0.98, 1.04, -l, l, 0.012),
    block(-0.44, -0.2, 0.62, 0.655, -l, l),
    block(-0.62, -0.42, 0.12, 0.17, -l + 0.1, l - 0.1),
  ];
  for (const s of [-1, 1]) {
    parts.push(wallShape(end, 0.075, v3(0, 0, s < 0 ? -l - 0.075 : l), X, 1));
    if (carvedEnds.includes(s)) {
      // blind arch panel standing proud of the outer face
      const arch = new THREE.Shape(pointedArch(0.42, 0.9, 3).map(([u, v]) => new THREE.Vector2(u + 0.13, v + 0.62)));
      arch.lineTo(0.34, 0.12); arch.lineTo(-0.08, 0.12);
      parts.push(wallShape(arch, 0.018, v3(0, 0, s < 0 ? -l - 0.093 : l + 0.075), X, 1));
    }
  }
  return merge(parts);
}

interface PewRecord { id: string; x: number; z: number; length: number; state: "intact" | "tilted" | "toppled" | "broken" }

/** Pew rows both sides of the board and the paving, all facing the altar. The board's rising has broken and
 *  shoved some of them. Leaves the floor round the pin pier clear (F1) and a rim walkway round the board (G3). */
function pews(kit: Kit): void {
  const list: PewRecord[] = [], geos: Geo[] = [], rubble: Geo[] = [], rng = new Rng(4107), len = 3.5;
  const zc = BOARD_HALF + 1.35 + len / 2;           // 1.35 m walkway between the board and the pew ends
  for (const side of [-1, 1]) for (let x = -BOARD_HALF + 0.7; x < ALTAR.stepsX0 - 1.6; x += 1.24) {
    if (side === 1 && Math.abs(x - PIN_PIER.x) < 2.2) continue;                      // F1: clear floor at the pin pier
    const roll = rng.next(), nearBoard = x < BOARD_HALF + 1;
    let state: PewRecord["state"] = roll < (nearBoard ? 0.1 : 0.04) ? "toppled" : roll < (nearBoard ? 0.24 : 0.1) ? "tilted" : roll < (nearBoard ? 0.32 : 0.13) ? "broken" : "intact";
    if (roll > 0.97) continue;                                                        // a gap where one was carried off
    if ((side > 0 ? x < DROP_EAST.x1 + 0.7 : x < PIT.x1 + 0.9)) continue;   // front: the hole and the pit take the first rows
    if (PROPS) {
      // the target: the north block stands in order; the south block's front rows are broken and shoved by the rising board
      const row = Math.round((x - DROP_EAST.x1) / 1.24);
      state = side < 0 ? (roll < 0.06 ? "tilted" : "intact") : row < 4 ? (["tilted", "broken", "tilted", "broken"] as const)[row] ?? "intact" : roll < 0.07 ? "tilted" : roll < 0.11 ? "broken" : "intact";
    }
    const z = side * (zc + (state === "intact" ? rng.range(-0.04, 0.04) : rng.range(0.1, 0.7)));
    const pew = (l: number) => (PROPS ? oakPew(l, [side]) : pewGeometry(l));
    let g = pew(len);
    if (state === "tilted") g.rotateZ(rng.range(-0.2, -0.08)).rotateY(rng.range(-0.25, 0.25));
    else if (state === "toppled") g.rotateZ(-Math.PI / 2 + rng.range(-0.1, 0.1)).translate(0, 0.24, 0).rotateY(rng.range(-0.4, 0.4));
    else if (state === "broken") { g = pew(len * 0.56); g.rotateX(side * rng.range(0.12, 0.3)).rotateY(rng.range(-0.3, 0.3)).translate(0, 0.25, -side * 0.6); }
    else g.rotateY(rng.range(-0.012, 0.012));
    geos.push(moved(g, x + rng.range(-0.02, 0.02), 0, z));
    // a votive candle on the bench end beside the board, on every other standing pew
    if (!PROPS && state === "intact" && list.length % 2 === 0) kit.candle(x - 0.1, 1.3, z - side * (len / 2 + 0.035), 0.12, 0.02, 0.8);
    list.push({ id: `pew${list.length}`, x, z, length: len, state });
    if (state !== "intact") for (let i = 0; i < 3; i += 1) rubble.push(fallenBlock(rng, x + rng.range(-1.2, 1.2), z + rng.range(-2, 2), rng.range(0.25, 0.7)));
  }
  if (PROPS) {
    // a pew thrown into the south aisle beside the second pier, a fallen block lying across it, and the rubble round it
    const g = oakPew(len, [1]).rotateZ(-Math.PI / 2 + 0.08).translate(0, 0.24, 0).rotateY(0.55);
    geos.push(moved(g, 2.3, 0, 20.4));
    list.push({ id: `pew${list.length}`, x: 2.3, z: 20.4, length: len, state: "toppled" });
    rubble.push(moved(bevelBlock(-0.9, 0.9, 0, 0.75, -0.5, 0.5, 0.05).rotateZ(0.32).rotateY(0.4), 2.0, 0.55, 20.1));
    const heap = (cx: number, cz: number, n: number, r: number, big: number) => { for (let i = 0; i < n; i += 1) { const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * r; rubble.push(fallenBlock(rng, cx + Math.cos(a) * d, cz + Math.sin(a) * d, rng.range(0.22, big))); } };
    heap(0.5, 19.5, 14, 3.2, 0.8); heap(-4.5, 15.0, 10, 2.0, 0.6); heap(-6.5, 21.0, 8, 2.5, 0.7); heap(5.5, 14.4, 7, 1.6, 0.5);
    heap(3.5, -20.5, 12, 3.0, 0.8); heap(-2.0, -22.0, 7, 2.0, 0.6); heap(25.0, -21.0, 8, 2.2, 0.7); heap(-7.5, -19.5, 6, 1.6, 0.5);
  }
  kit.add("wood", geos, { name: NAMED.pews, tess: PROPS ? 0 : 1.4, userData: { pews: list } });
  // fallen masonry: at the feet of the piers, along the aisles and round the drop
  for (const side of [-1, 1]) for (const px of NAVE.pierX) {
    if (side === 1 && px === PIN_PIER.x) continue;
    const n = rng.int(1, 5);
    for (let i = 0; i < n; i += 1) { const a = rng.range(0, 6.28), d = rng.range(2.5, 4.6); rubble.push(fallenBlock(rng, px + Math.cos(a) * d, side * NAVE.pierZ + Math.sin(a) * d, rng.range(0.3, 1.1))); }
  }
  for (let i = 0; i < 26; i += 1) rubble.push(fallenBlock(rng, rng.range(-26, 50), rng.sign() * rng.range(19, 26), rng.range(0.25, 0.9)));
  for (let i = 0; i < 12; i += 1) rubble.push(fallenBlock(rng, rng.range(-12.5, -9.6), rng.range(10.2, 13.5), rng.range(0.2, 0.7)));
  kit.add("stoneTrim", rubble.filter((g) => { g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); return c.y > -0.5 && !overHole(c.x, c.z, 0.4); }), { name: "wyrdmark.nave.rubble", tess: 0 });
}

/** A dressed block or a shard of one, lying on the floor at (x, z). */
function fallenBlock(rng: Rng, x: number, z: number, size: number): Geo {
  const g = bevelBlock(-size / 2, size / 2, 0, size * rng.range(0.35, 0.7), -size * rng.range(0.3, 0.5), size * rng.range(0.3, 0.5), 0.02 + size * 0.03);
  if (rng.next() < 0.5) g.rotateZ(rng.range(0.15, 0.5)).translate(0, size * 0.06, 0);
  g.rotateY(rng.range(0, 6.28));
  return moved(g, x, 0, z);
}

/** Statues are instances of one scanned model (Poly Haven "gothic_statue", CC0), placed by the furnishing code and
 *  added as a single instanced mesh at the end. The model is 1.72 m tall and faces +Z. */
export const STATUE_MODEL = "cathedral/models/gothic_statue.wygm";
const statues: number[] = [];
/** Stand a statue of the given height at (x, y, z), turned to face `facing` (radians about Y; 0 faces +X). */
function figureAt(x: number, y: number, z: number, height: number, facing: number): void {
  const s = height / 1.72, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, facing + Math.PI / 2), new THREE.Vector3(s, s, s));
  statues.push(...m.elements);
}

function altar(kit: Kit): void {
  const y = ALTAR.daisY, x = ALTAR.altarX, hx = ALTAR.altarHalfX, hz = ALTAR.altarHalfZ, top = y + ALTAR.altarH;
  kit.add("cathedral.marbleBlack", [
    bevelBlock(x - hx - 0.7, x + hx + 0.7, y, y + 0.2, -hz - 0.7, hz + 0.7, 0.03), bevelBlock(x - hx - 0.35, x + hx + 0.35, y + 0.2, y + 0.4, -hz - 0.35, hz + 0.35, 0.03),
    bevelBlock(x - hx, x + hx, y + 0.4, top - 0.24, -hz, hz, 0.04), bevelBlock(x - hx - 0.16, x + hx + 0.16, top - 0.24, top, -hz - 0.16, hz + 0.16, 0.04),
  ], { name: NAMED.altar, tess: 0.9, userData: { x, y, topY: top } });
  // the mark cut into its west face: pale inlay lines
  const fx = x - hx - 0.004, mid = y + 0.4 + (top - y - 0.64) / 2, line = (z0: number, y0: number, z1: number, y1: number): Geo => sweep([[-0.006, -0.035], [0.006, -0.035], [0.006, 0.035], [-0.006, 0.035]], [v3(fx, y0, z0), v3(fx, y1, z1)], v3(-1, 0, 0));
  kit.add("cathedral.marbleIvory", [line(-3.4, mid + 1.0, -0.9, mid - 0.9), line(3.4, mid + 1.0, 0.9, mid - 0.9), line(-0.55, mid + 0.75, 0.55, mid + 0.75), line(0, mid + 0.95, 0, mid - 0.85), line(-0.45, mid + 0.2, 0.45, mid + 0.2), line(-0.45, mid - 0.4, 0.45, mid - 0.4), line(-0.45, mid + 0.2, -0.45, mid - 0.4), line(0.45, mid + 0.2, 0.45, mid - 0.4)], { uv: "keep", tess: 0, name: "wyrdmark.nave.altarMark" });
  for (const s of [-1, 1]) {
    kit.add("iron", moved(lathe([[0.16, 0], [0.17, 0.03], [0.05, 0.1], [0.03, 0.3], [0.06, 0.36], [0.03, 0.42], [0.025, 0.9], [0.1, 0.96], [0.11, 0.99], [0.03, 0.99]], 10), x, top, s * 2.9), { uv: "keep", tess: 0 });
    kit.candle(x, top + 0.99, s * 2.9, 0.5, 0.035, 2);
    // low balustrades left and right of the steps, statues on pedestals flanking the altar
    balustrade(kit, v3(DAIS_X + 0.2, y, s * ALTAR.stepsHalfZ), v3(DAIS_X + 0.2, y, s * ALTAR.daisHalfZ));
    sqNewel(kit, DAIS_X + 0.2, y, s * (ALTAR.stepsHalfZ - 0.3), 1.25, 0.5);
    statue(kit, x - 1.5, y, s * 8.4, 3.0, Math.PI + s * 0.35, `wyrdmark.nave.statue.altar${s < 0 ? "N" : "S"}`);
    candelabrum(kit, x - 3.2, y, s * 6.2, 5);
    candelabrum(kit, x + 4.5, y, s * 10.8, 3);
  }
}

/** A statue on a moulded pedestal. */
function statue(kit: Kit, x: number, y: number, z: number, height: number, rot: number, name: string): void {
  if (PROPS) {
    // props: a tall moulded plinth (base, panelled die, cornice), the figure standing on it
    const h = 2.3;
    kit.add("stoneTrim", moved(merge([bevelBlock(-0.8, 0.8, 0, 0.18, -0.8, 0.8, 0.03), bevelBlock(-0.7, 0.7, 0.18, 0.4, -0.7, 0.7, 0.05), bevelBlock(-0.56, 0.56, 0.4, h - 0.32, -0.56, 0.56, 0.03),
      block(-0.6, 0.6, 0.75, h - 0.65, -0.47, 0.47), block(-0.47, 0.47, 0.75, h - 0.65, -0.6, 0.6),
      bevelBlock(-0.68, 0.68, h - 0.32, h - 0.18, -0.68, 0.68, 0.04), bevelBlock(-0.62, 0.62, h - 0.18, h, -0.62, 0.62, 0.03)]), x, y, z, rot), { tess: 0, name });
    figureAt(x, y + h, z, height, rot);
    return;
  }
  kit.add("stoneTrim", moved(merge([bevelBlock(-0.75, 0.75, 0, 0.22, -0.75, 0.75, 0.03), bevelBlock(-0.58, 0.58, 0.22, 1.32, -0.58, 0.58, 0.03), bevelBlock(-0.7, 0.7, 1.32, 1.5, -0.7, 0.7, 0.04)]), x, y, z, rot), { tess: 0, name });
  figureAt(x, y + 1.5, z, height, rot);
}

/** Iron floor candelabrum with `n` candles. */
function candelabrum(kit: Kit, x: number, y: number, z: number, n: number): void {
  const parts: Geo[] = [lathe([[0.26, 0], [0.26, 0.03], [0.05, 0.16], [0.028, 1.35], [0.06, 1.4], [0.03, 1.46]], 8)], h = 1.46;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2, r = i === 0 && n % 2 === 1 ? 0 : 0.3, cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = h + (r === 0 ? 0.16 : 0);
    if (r > 0) parts.push(sweep([[-0.008, -0.008], [0.008, -0.008], [0.008, 0.008], [-0.008, 0.008]], [v3(0, h - 0.1, 0), v3(cx * 0.6, h - 0.14, cz * 0.6), v3(cx, cy - 0.02, cz)], v3(-Math.sin(a), 0, Math.cos(a))));
    parts.push(moved(lathe([[0.004, -0.03], [0.05, -0.01], [0.055, 0], [0.02, 0]], 7), cx, cy, cz));
    kit.candle(x + cx, y + cy, z + cz, 0.2 + ((i * 5) % 3) * 0.05, 0.022);
  }
  kit.add("iron", parts.map((g) => moved(g, x, y, z)), { uv: "keep", tess: 0 });
}

/** A cluster of votive candles standing on the floor or on a ledge. */
function candleCluster(kit: Kit, rng: Rng, x: number, y: number, z: number, n: number, spread = 0.35): void {
  for (let i = 0; i < n; i += 1) {
    const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * spread, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, h = rng.range(0.06, 0.3), r = rng.range(0.018, 0.032);
    if (y === 0 && overHole(cx, cz, 0.1)) continue;
    kit.candle(cx, y, cz, h, r, 0.7);
  }
}

/** Square stone newel with a stepped cap. */
function sqNewel(kit: Kit, x: number, y: number, z: number, height = 1.3, width = 0.5): void {
  const w = width / 2;
  kit.add("stoneTrim", moved(merge([bevelBlock(-w, w, 0, height, -w, w, 0.03), bevelBlock(-w * 1.22, w * 1.22, height, height + 0.1, -w * 1.22, w * 1.22, 0.02), bevelBlock(-w * 0.95, w * 0.95, height + 0.1, height + 0.2, -w * 0.95, w * 0.95, 0.03)]), x, y, z), { tess: 0 });
}

/** The carved screen behind the altar: a row of gabled niches with statues, a taller centre, cresting and pinnacles. */
function reredos(kit: Kit): void {
  const x = ALTAR.reredosX, y = ALTAR.daisY, h = ALTAR.reredosH, half = NAVE.pierZ - 1.2, bays = 9, bw = (half * 2) / bays, west = v3(-1, 0, 0);
  const niches = Array.from({ length: bays }, (_, i) => ({ u: -half + (i + 0.5) * bw, w: bw - 1.0, sill: y + 1.6, spring: y + (i === 4 ? 7.4 : 5.6), sharp: 1.05 }));
  kit.add("stone", wallShape(piercedWall(-half, half, y, y + h, niches, 8), 0.7, v3(x + 0.7, 0, 0), Z, 1), { name: "wyrdmark.nave.reredos" });
  kit.add(DARK, bevelBlock(x + 0.7, NAVE.eastIn, y, y + h, -half, half, 0.05), { name: "wyrdmark.nave.reredos" });
  const trim: Geo[] = [], gz = bw * 0.62;
  niches.forEach((n, i) => {
    trim.push(archMoulding(MOULD.order, v3(x, n.spring, n.u), n.w, n.sharp, west, 8, n.spring - n.sill));
    // gablet over each niche with a finial; the centre one rises into the rose
    const apex = n.spring + n.w * 1.2 + (i === 4 ? 4.6 : 1.5), base = n.spring + n.w * 0.55;
    trim.push(sweep(MOULD.barThin.map(([a, b]) => [a * 1.6, b * 1.6] as [number, number]), [v3(x - 0.05, base, n.u - gz), v3(x - 0.05, apex, n.u), v3(x - 0.05, base, n.u + gz)], west));
    trim.push(moved(pinnacle(0.34, i === 4 ? 2.4 : 1.2), x - 0.1, apex - 0.2, n.u));
    trim.push(moved(pinnacle(0.5, i === 4 || i === 3 ? 5.2 : 3.4), x - 0.12, y + h - 1.2, n.u + bw / 2));
    trim.push(bevelBlock(x - 0.35, x + 0.1, n.sill - 0.3, n.sill, n.u - n.w / 2 - 0.1, n.u + n.w / 2 + 0.1, 0.03));
    figureAt(x + 0.3, n.sill, n.u, i === 4 ? 3.3 : 2.4, Math.PI);
    if (i % 2 === 1) kit.candle(x - 0.2, n.sill, n.u + n.w / 2 - 0.1, 0.3, 0.03, 1.2);
  });
  trim.push(moved(pinnacle(0.5, 3.4), x - 0.12, y + h - 1.2, -half));
  // cresting: a pierced parapet along the top, and a plinth course along the foot
  kit.add("stoneTrim", wallShape(piercedWall(-half, half, y + h, y + h + 0.9, Array.from({ length: 40 }, (_, i) => ({ u: -half + (i + 0.5) * ((half * 2) / 40), w: 0.42, sill: y + h + 0.12, spring: y + h + 0.5, sharp: 1 })), 3), 0.25, v3(x + 0.5, 0, 0), Z, 1), { tess: 0, name: "wyrdmark.nave.reredos" });
  trim.push(bevelBlock(x - 0.3, x + 0.7, y, y + 1.3, -half, half, 0.04));
  kit.add("stoneTrim", trim, { uv: "keep", tess: 0, name: "wyrdmark.nave.reredos" });
}

/** Wall tomb in an aisle: a chest under a gabled, pinnacled canopy against the wall. `side` = -1 north, 1 south. */
function wallTomb(kit: Kit, x: number, side: number, effigy: boolean, name: string): void {
  const zw = side * NAVE.aisleWallZ, inward = v3(0, 0, -side), w = 4.4, spring = 2.6;
  const parts: Geo[] = [archMoulding(MOULD.order, v3(x, spring, zw), w - 0.8, 1, inward, 8, spring), archMoulding(MOULD.roll, v3(x, spring, zw), w, 1, inward, 8, spring)];
  const apex = spring + (w - 0.8) * 0.87 + 1.9;
  parts.push(sweep(MOULD.order, [v3(x - w / 2 - 0.1, spring + 1.2, zw - side * 0.05), v3(x, apex, zw - side * 0.05), v3(x + w / 2 + 0.1, spring + 1.2, zw - side * 0.05)], inward));
  for (const s of [-1, 1]) parts.push(moved(pinnacle(0.5, 6.4), x + s * (w / 2 + 0.3), 0, zw - side * 0.3));
  parts.push(moved(pinnacle(0.36, 1.6), x, apex - 0.2, zw - side * 0.12));
  kit.add("stoneTrim", parts, { uv: "keep", tess: 0, name });
  kit.add("stoneTrim", moved(tombChest(3.2, 1.3, 1.25, effigy), x, 0, zw - side * 0.95), { uv: "keep", tess: 0, name });
}

/** Small iron ring chandelier with a crown of spikes and a few candles, on a long chain. */
function ringChandelier(kit: Kit, x: number, y: number, z: number, topY: number, radius: number, candles: number): void {
  const iron: Geo[] = [], hoop: [number, number][] = [[-0.03, -0.07], [0.03, -0.07], [0.045, 0], [0.03, 0.07], [-0.03, 0.07], [-0.045, 0]], pts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i += 1) pts.push(v3(x + Math.cos((i / 24) * Math.PI * 2) * radius, y, z + Math.sin((i / 24) * Math.PI * 2) * radius));
  iron.push(sweep(hoop, pts, UP.clone(), { closedPath: true }));
  for (let i = 0; i < candles * 2; i += 1) {
    const a = (i / (candles * 2)) * Math.PI * 2, cx = x + Math.cos(a) * radius, cz = z + Math.sin(a) * radius;
    if (i % 2 === 0) { iron.push(moved(lathe([[0.004, -0.02], [0.03, 0.02], [0.08, 0.05], [0.085, 0.07], [0.025, 0.07]], 7), cx, y + 0.07, cz)); kit.candle(cx, y + 0.14, cz, 0.24, 0.024); }
    else iron.push(moved(lathe([[0.02, -0.3], [0.035, -0.22], [0.012, 0.07], [0.03, 0.12], [0.001, 0.26]], 5), cx, y, cz));       // spike and drop
  }
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * Math.PI * 2 + 0.5; iron.push(sweep([[-0.012, -0.012], [0.012, -0.012], [0.012, 0.012], [-0.012, 0.012]], [v3(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius), v3(x, y + radius * 1.5, z)], v3(-Math.sin(a), 0, Math.cos(a)))); }
  iron.push(moved(lathe([[0.02, -0.25], [0.1, -0.12], [0.04, 0.12], [0.02, 0.3]], 7), x, y - 0.1, z), moved(lathe([[0.022, 0], [0.022, topY - y - radius * 1.5]], 5), x, y + radius * 1.5, z));
  kit.add("iron", iron, { uv: "keep", tess: 0 });
}

/** props: a small wrought-iron crown on a long chain: a boss and drop, scrolled arms out to a ring of drip pans and
 *  candles, an upper ring of fleur spikes on straps, three chains to a ring and one chain to the vault. Ring at y. */
function ironCrown(kit: Kit, x: number, y: number, z: number, topY: number, r: number, n: number): void {
  const iron: Geo[] = [], sq = (s: number): [number, number][] => [[-s, -s], [s, -s], [s, s], [-s, s]], ring: THREE.Vector3[] = [], up = r * 0.55, top = y + 0.55;
  for (let i = 0; i < 16; i += 1) ring.push(v3(x + Math.cos((i / 16) * Math.PI * 2) * r, y, z + Math.sin((i / 16) * Math.PI * 2) * r));
  iron.push(sweep(sq(0.018), ring, UP.clone(), { closedPath: true }));
  const ring2: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i += 1) ring2.push(v3(x + Math.cos((i / 12) * Math.PI * 2) * up, top, z + Math.sin((i / 12) * Math.PI * 2) * up));
  iron.push(sweep(sq(0.014), ring2, UP.clone(), { closedPath: true }));
  iron.push(moved(lathe([[0.004, -0.62], [0.05, -0.5], [0.03, -0.36], [0.1, -0.22], [0.13, -0.08], [0.06, 0.02], [0.035, 0.1], [0.035, top - y + 0.15], [0.06, top - y + 0.2], [0.004, top - y + 0.24]], 8), x, y, z));
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), side = v3(-s, 0, c);
    // S-scroll arm from the boss out under the ring, curling up to the pan
    iron.push(sweep(sq(0.012), [v3(x + c * 0.08, y - 0.16, z + s * 0.08), v3(x + c * r * 0.45, y - 0.3, z + s * r * 0.45), v3(x + c * r * 0.85, y - 0.18, z + s * r * 0.85), v3(x + c * r, y + 0.02, z + s * r)], side));
    iron.push(moved(lathe([[0.004, -0.03], [0.03, -0.01], [0.075, 0.015], [0.08, 0.035], [0.022, 0.035]], 7), x + c * r, y + 0.02, z + s * r));
    kit.candle(x + c * r, y + 0.055, z + s * r, 0.13 + (i % 3) * 0.035, 0.022);
    // strap up to the upper ring, a fleur spike on it
    const b = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / n, cb = Math.cos(b), sb = Math.sin(b);
    iron.push(sweep(sq(0.01), [v3(x + cb * r, y, z + sb * r), v3(x + cb * (r + up) * 0.52, y + 0.3, z + sb * (r + up) * 0.52), v3(x + cb * up, top, z + sb * up)], v3(-sb, 0, cb)));
    iron.push(moved(lathe([[0.025, 0], [0.012, 0.08], [0.03, 0.12], [0.001, 0.26]], 4), x + cb * up, top, z + sb * up));
  }
  // chains: three to a shackle ring, one to the vault (beaded rod: reads as links at this distance)
  const hook = top + r * 1.3;
  for (let i = 0; i < 3; i += 1) { const a = (i / 3) * Math.PI * 2 + 0.3; iron.push(sweep(sq(0.01), [v3(x + Math.cos(a) * up, top, z + Math.sin(a) * up), v3(x, hook, z)], v3(-Math.sin(a), 0, Math.cos(a)))); }
  const prof: [number, number][] = [];
  for (let h = 0; h <= topY - hook; h += 0.15) prof.push([prof.length % 2 ? 0.024 : 0.011, h]);
  iron.push(moved(lathe(prof, 4), x, hook, z));
  kit.add("iron", iron, { uv: "keep", tess: 0 });
}

/** props: wrought-iron sconce: a small quatrefoil plate, a scrolled arm, drip pans; `candles` on a cross-bar. */
function ironSconce(kit: Kit, p: THREE.Vector3, normal: THREE.Vector3, candles = 1): void {
  const side = new THREE.Vector3().crossVectors(UP, normal).normalize(), parts: Geo[] = [], sq: [number, number][] = [[-0.011, -0.011], [0.011, -0.011], [0.011, 0.011], [-0.011, 0.011]];
  const at = (d: number, dy: number, s = 0) => p.clone().addScaledVector(normal, d).addScaledVector(side, s).setY(p.y + dy);
  const plate = lathe([[0.001, 0], [0.07, 0], [0.085, 0.012], [0.06, 0.02], [0.001, 0.022]], 8).rotateX(Math.PI / 2);
  plate.lookAt(normal); parts.push(moved(plate, p.x, p.y - 0.2, p.z));
  parts.push(sweep(sq, [at(0.02, -0.2), at(0.16, -0.3), at(0.3, -0.24), at(0.36, -0.1), at(0.32, 0.0), at(0.26, -0.04)], side));   // scroll
  parts.push(sweep(sq, [at(0.02, -0.12), at(0.2, -0.1), at(0.4, -0.08)], side));
  const tip = at(0.42, -0.08);
  for (let i = 0; i < candles; i += 1) {
    const o = (i - (candles - 1) / 2) * 0.2, c = tip.clone().addScaledVector(side, o), y = p.y - 0.05 + (o === 0 && candles > 1 ? 0.07 : 0);
    parts.push(moved(lathe([[0.004, -0.06], [0.03, -0.03], [0.07, -0.012], [0.075, 0], [0.02, 0]], 7), c.x, y, c.z));
    if (o !== 0) parts.push(sweep(sq, [tip.clone(), c.clone().setY(y - 0.04)], normal));
    kit.candle(c.x, y, c.z, 0.16 + (i % 2) * 0.05, 0.022);
  }
  kit.add("iron", parts, { uv: "keep", tess: 0 });
}
const wallLight = (kit: Kit, p: THREE.Vector3, n: THREE.Vector3, c = 1) => (PROPS ? ironSconce(kit, p, n, c) : sconce(kit, p, n, c));

function lights(kit: Kit): void {
  const rng = new Rng(5521);
  for (const side of [-1, 1]) {
    for (const x of [...NAVE.pierX, NAVE.eastIn]) {
      const z = side * NAVE.pierZ, r = pierFace(x);
      wallLight(kit, v3(x, 4.3, z - side * r), v3(0, 0, -side), 1);         // nave face
      wallLight(kit, v3(x, 4.1, z + side * r), v3(0, 0, side), 1);          // aisle face
      if (x < NAVE.eastIn) wallLight(kit, v3(x - r, 3.9, z), v3(-1, 0, 0), 1);
      if (!(side === 1 && x === PIN_PIER.x) && x < NAVE.eastIn) candleCluster(kit, rng, x + rng.range(-0.6, 0.6), 0, z - side * 2.75, rng.int(3, 7));
    }
    // aisle walls: a sconce between the windows, wall tombs and chest tombs, statues at some pier feet
    for (let b = 0; b < BAY_X.length - 1; b += 1) {
      const mid = (BAY_X[b] + BAY_X[b + 1]) / 2;
      wallLight(kit, v3(BAY_X[b] + 1.4, 4.6, side * (NAVE.aisleWallZ - 0.02)), v3(0, 0, -side), 1);
      if (b >= 1 && ((b + (side > 0 ? 1 : 0)) % 2 === 0 || (PROPS && side < 0 && b === 3))) { wallTomb(kit, mid, side, b % 4 === 0, `wyrdmark.nave.wallTomb.${side < 0 ? "n" : "s"}${b}`); candleCluster(kit, rng, mid + 2.6, 0, side * (NAVE.aisleWallZ - 1.4), 5); }
      else if (b >= 1) { kit.add("stoneTrim", moved(tombChest(3.1, 1.4, 1.3, true), mid, 0, side * (NAVE.aisleWallZ - 3.6), 0.05 * side), { uv: "keep", tess: 0, name: `wyrdmark.nave.tomb.${side < 0 ? "n" : "s"}${b}` }); candelabrum(kit, mid + 2.4, 0, side * (NAVE.aisleWallZ - 2.2), 3); }
      // small ring chandeliers hanging in the nave by the arcade
      if (!PROPS) ringChandelier(kit, mid, 10.4 + (b % 2) * 1.3, side * 11.2, NAVE.triforiumTop + 6, 1.45, 6);
    }
    for (const x of [-12, 21, 32]) {
      // the pair at the west piers stood in the hero camera's lower corners; the target has its two nave statues
      // further east instead: one in the north arcade beyond the second pier, one against the south pin-pier bay
      const moved = x === -12, px = moved ? (side < 0 ? 28.5 : 14.6) : x + 0.2, pz = moved ? (side < 0 ? -20.5 : 16.4) : side * (NAVE.pierZ - 3.4);
      statue(kit, px, 0, pz, 2.7, side > 0 ? Math.PI / 2 + 0.3 : -Math.PI / 2 - 0.3, `wyrdmark.nave.statue.${side < 0 ? "n" : "s"}${x}`);
    }
  }
  // props: the target's crowns, high in the nave on long chains (ring heights fitted to its frame), and two far ones
  if (PROPS) for (const [x, y, z, r] of [[-3, 15.2, -11.5, 0.95], [6, 13.4, -11, 0.9], [22, 13, -11, 0.85], [12.5, 12.6, 11, 0.9], [-10.5, 13.4, 11.5, 0.95], [33, 12, -9.5, 0.8], [33, 12, 9.5, 0.8]] as const) ironCrown(kit, x, y, z, NAVE.triforiumTop + 6, r, 8);
  // votive candles along the altar steps and at the foot of the reredos
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i += 1) candleCluster(kit, rng, DAIS_X + 1.2 + i * 2.4, ALTAR.daisY, s * (ALTAR.daisHalfZ - 1.2), 4); candleCluster(kit, rng, ALTAR.stepsX0 - 0.6, 0, s * (ALTAR.stepsHalfZ + 1.4), 7, 0.6); }
  for (let i = 0; i < 9; i += 1) candleCluster(kit, rng, ALTAR.reredosX - 0.9, ALTAR.daisY, -12 + i * 3, 3, 0.3);
  // hundreds of small flames: votive clusters along the aisle walls, round the tombs, on the altar steps and the landing
  for (const side of [-1, 1]) {
    for (let x = NAVE.westIn + 4; x < NAVE.eastIn - 2; x += 3.7) candleCluster(kit, rng, x + rng.range(-1, 1), 0, side * (NAVE.aisleWallZ - rng.range(0.5, 1.6)), rng.int(2, 6), 0.45);
    for (let x = -6; x < ALTAR.stepsX0 - 3; x += 7.4) candleCluster(kit, rng, x + rng.range(-1, 1), 0, side * (NAVE.pierZ - 2.3 + rng.range(-0.3, 0.3)), rng.int(3, 6), 0.4);
    for (let i = 0; i < ALTAR.steps; i += 2) candleCluster(kit, rng, ALTAR.stepsX0 + (i + 0.5) * ALTAR.stepRun, (i + 1) * ALTAR.stepRise, side * (ALTAR.stepsHalfZ - 0.5), 3, 0.25);
    candleCluster(kit, rng, WEST.landingX0 + 3 + rng.range(0, 3), WEST.landingY, side * (WEST.landingHalfZ - 0.7), 6, 0.5);
  }
}

/** Stone balustrades and square newels of the west end: round the stair well, along the sunken landing, at the
 *  edge of the drop, and along the west gallery. */
function westRails(kit: Kit): void {
  const L = WEST.landingHalfZ + 0.22, B = BOARD_HALF + 0.3, ly = WEST.landingY;
  const run = (a: THREE.Vector3, b: THREE.Vector3) => { balustrade(kit, a, b); sqNewel(kit, a.x, a.y, a.z); sqNewel(kit, b.x, b.y, b.z); };
  run(v3(WEST.wellX0 - 0.2, 0, WEST.wellZ0 - 0.2), v3(WEST.wellX1, 0, WEST.wellZ0 - 0.2));          // well, north
  run(v3(WEST.wellX0 - 0.2, 0, WEST.wellZ0 - 0.2), v3(WEST.wellX0 - 0.2, 0, -L));                    // well, west
  run(v3(WEST.doorFloorX1, 0, -L), v3(-B, 0, -L));                                                   // landing, north edge (also the well's south side)
  frontRails(kit);
  run(v3(WEST.tribuneX1 - 0.2, WEST.tribuneY, -(NAVE.pierZ - 1.3)), v3(WEST.tribuneX1 - 0.2, WEST.tribuneY, NAVE.pierZ - 1.3));
  candelabrum(kit, WEST.landingX0 + 1.2, ly, -WEST.landingHalfZ + 1.2, 5); candelabrum(kit, WEST.landingX0 + 1.2, ly, WEST.landingHalfZ - 1.2, 5);
  candelabrum(kit, WEST.doorFloorX1 - 1.5, 0, -12.5, 5); candelabrum(kit, WEST.doorFloorX1 - 1.5, 0, 12.5, 5);
}

/** Heavy square newel: a plinth, a panelled shaft and a moulded cap with a ball finial; no candle. */
function heavyNewel(kit: Kit, x: number, y: number, z: number, height = 1.55, width = 0.86): void {
  const w = width / 2;
  kit.add("stoneTrim", moved(merge([
    bevelBlock(-w * 1.12, w * 1.12, 0, 0.3, -w * 1.12, w * 1.12, 0.03), bevelBlock(-w, w, 0.3, height, -w, w, 0.035),
    bevelBlock(-w * 1.2, w * 1.2, height, height + 0.14, -w * 1.2, w * 1.2, 0.03), bevelBlock(-w * 1.05, w * 1.05, height + 0.14, height + 0.26, -w * 1.05, w * 1.05, 0.03),
    lathe([[w * 0.55, height + 0.26], [w * 0.6, height + 0.34], [w * 0.3, height + 0.42], [w * 0.5, height + 0.6], [w * 0.42, height + 0.78], [0.001, height + 0.86]], 10),
  ]), x, y, z), { tess: 0 });
}

/** front: the rails of the rebuilt foreground: heavy newels at the head and foot of the stair with balustrades on the
 *  ground either side, a parapet and balustrade along the landing's edge at the hole (the target's bottom rail), the
 *  right-hand balustrade along the hole's south side and its return, and the pit's balustrade. */
function frontRails(kit: Kit): void {
  const B = BOARD_HALF + 0.3, ly = WEST.landingY, L = WEST.landingHalfZ + 0.22, hx = WEST.landingX1;
  const rail = (a: THREE.Vector3, b: THREE.Vector3) => { balustrade(kit, a, b, 1.1); heavyNewel(kit, a.x, a.y, a.z); heavyNewel(kit, b.x, b.y, b.z); };
  run2(kit, v3(WEST.doorFloorX1, 0, L), v3(hx - 0.45, 0, L));                                       // landing, south edge
  // the stair between heavy newels; its sides on the filled ground at floor level
  rail(v3(hx + 0.2, 0, STAIR.z0 - 0.45), v3(-B - 0.25, 0, STAIR.z0 - 0.45));
  rail(v3(hx + 0.2, 0, STAIR.z1 + 0.1), v3(-B - 0.25, 0, STAIR.z1 + 0.1));
  heavyNewel(kit, hx - 0.5, ly, STAIR.z0 + 0.1, 1.3, 0.8); heavyNewel(kit, hx - 0.5, ly, STAIR.z1 - 0.1, 1.3, 0.8);
  // the landing's edge at the hole: a low parapet with a balustrade on it, then at floor level on to the hole's south side
  kit.add("stone", bevelBlock(hx - 0.45, hx, ly, ly + 0.6, WEST.dropZ0 + 0.1, L - 0.22, 0.03));
  rail(v3(hx - 0.22, ly + 0.6, WEST.dropZ0 + 0.35), v3(hx - 0.22, ly + 0.6, L - 0.45));
  rail(v3(hx - 0.22, 0, L + 0.25), v3(hx - 0.22, 0, DROP_Z1 + 0.25));
  rail(v3(hx - 0.22, 0, DROP_Z1 + 0.25), v3(DROP_EAST.x1 + 0.25, 0, DROP_Z1 + 0.25));            // the right-hand balustrade
  balustrade(kit, v3(DROP_EAST.x1 + 0.25, 0, DROP_Z1 + 0.25), v3(DROP_EAST.x1 + 0.25, 0, B + 0.55), 1.1); heavyNewel(kit, DROP_EAST.x1 + 0.25, 0, B + 0.55);
  // the pit
  const p = PIT, e = 0.25;
  rail(v3(p.x0 - e, 0, p.z0 - e), v3(p.x1 + e, 0, p.z0 - e)); rail(v3(p.x0 - e, 0, p.z1 + e), v3(p.x1 + e, 0, p.z1 + e));
  balustrade(kit, v3(p.x0 - e, 0, p.z0 - e), v3(p.x0 - e, 0, p.z1 + e), 1.1); balustrade(kit, v3(p.x1 + e, 0, p.z0 - e), v3(p.x1 + e, 0, p.z1 + e), 1.1);
  const rng = new Rng(6603), rubble: Geo[] = [];
  for (let i = 0; i < 14; i += 1) rubble.push(fallenBlock(rng, rng.range(p.x0 + 0.6, p.x1 - 0.6), rng.range(p.z0 + 0.6, p.z1 - 0.6), rng.range(0.3, 1.0)).translate(0, p.y, 0));
  kit.add("cathedral.stoneDeep", rubble, { tess: 0, name: "wyrdmark.nave.pitRubble" });
  candleCluster(kit, rng, p.x0 + 1.4, p.y, p.z1 - 1.2, 7, 0.5); candleCluster(kit, rng, p.x1 - 1.6, p.y, p.z0 + 1.5, 5, 0.4);
  // practical light for the stair and rails now that newels and the board's edge carry no candles: iron candelabra at the
  // stair's foot, and a soft cool fill from the west gallery behind the camera (moonlit sky through the west windows)
  candelabrum(kit, hx - 1.0, ly, STAIR.z0 + 1.0, 5); candelabrum(kit, hx - 1.0, ly, STAIR.z1 - 1.0, 5);
  kit.lights.push({ position: [-24, 13, 2], color: [0.05, 0.058, 0.075], sector: "nave", radius: 22 });
}
function run2(kit: Kit, a: THREE.Vector3, b: THREE.Vector3): void { balustrade(kit, a, b); sqNewel(kit, a.x, a.y, a.z); sqNewel(kit, b.x, b.y, b.z); }

/** An irregular broken slab: a jagged outline round (0, 0) of about `size`, `thick` deep, top at y = 0. */
function shard(rng: Rng, size: number, thick: number): Geo {
  const n = rng.int(5, 8), pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2 + rng.range(-0.25, 0.25), r = size * rng.range(0.32, 0.62); pts.push([Math.cos(a) * r, Math.sin(a) * r * rng.range(0.6, 1)]); }
  return prism(pts, -thick, 0, Math.min(0.015, thick * 0.2));
}

/** The west end in the hero camera's foreground. Practical light where the target has it (sconces on the west
 *  piers, candles on every newel, candelabra on the landing and round the well), the torn edges of the drop with
 *  shards hanging into it and rubble below, and cool fills inside the windows: the bake traces them with shadow rays,
 *  so vault, triforium and aisles lift with shape instead of a flat ambient. */
function foreground(kit: Kit): void {
  const rng = new Rng(8821), ly = WEST.landingY, L = WEST.landingHalfZ + 0.22, B = BOARD_HALF + 0.3;
  // three-candle sconces on the faces of the two west pier pairs that the hero camera sees
  for (const side of [-1, 1]) for (const x of [-12, -1]) {
    const z = side * NAVE.pierZ, r = pierFace(x);
    wallLight(kit, v3(x - r, 5.6, z - side * 0.5), v3(-1, 0, 0), 3);
    wallLight(kit, v3(x + 0.6, 5.4, z - side * r), v3(0, 0, -side), 3);
  }
  // arch: three-candle sconces under the capitals of the near piers, so the arcade spandrels and vault springers read
  for (const side of [-1, 1]) for (const x of [-12, -1, 10]) wallLight(kit, v3(x, 14.2, side * (NAVE.pierZ - pierFace(x))), v3(0, 0, -side), 3);
  // candles on the newels that had none, and candelabra round the well and on the landing at the stair foot
  candelabrum(kit, WEST.wellX0 + 0.6, 0, WEST.wellZ0 - 1.3, 5); candelabrum(kit, WEST.wellX1 + 0.9, 0, WEST.wellZ0 - 0.9, 5);
  candelabrum(kit, WEST.landingX1 - 1.1, ly, WEST.stairZ0 + 1.2, 5); candelabrum(kit, WEST.landingX1 - 1.1, ly, WEST.dropZ0 - 1.0, 3);
  candleCluster(kit, rng, WEST.landingX0 + 4.5, ly, -2.5, 7, 0.55); candleCluster(kit, rng, WEST.wellX1 + 1.2, 0, WEST.wellZ1 + 0.5, 5, 0.4);
  // the torn edges of the drop: broken paving shards overhanging the south and west lips, some tipped into the hole
  const shards: Geo[] = [], rubble: Geo[] = [];
  for (let i = 0; i < 16; i += 1) {   // south lip, floor at Y 0
    const x = WEST.landingX1 + 0.3 + i * 0.5 + rng.range(-0.1, 0.1), g = shard(rng, rng.range(0.5, 0.9), 0.22);
    g.rotateX(rng.range(-0.05, 0.25)).rotateY(rng.range(0, 6.28));
    shards.push(moved(g, x, 0.01, DROP_Z1 - rng.range(0.0, 0.35)));
  }
  for (let i = 0; i < 7; i += 1) {   // west lip, the landing at Y -2
    const z = WEST.dropZ0 + 0.6 + i * 1.25 + rng.range(-0.2, 0.2), g = shard(rng, rng.range(0.5, 0.85), 0.2);
    g.rotateZ(rng.range(-0.3, 0.05)).rotateY(rng.range(0, 6.28));
    shards.push(moved(g, WEST.landingX1 + rng.range(0.05, 0.35), ly + 0.01, z));
  }
  for (let i = 0; i < 6; i += 1) {   // bedding broken out under the board's west edge over the drop
    const z = WEST.dropZ0 + 0.4 + i * 1.5 + rng.range(-0.2, 0.2), g = shard(rng, rng.range(0.5, 0.8), 0.35);
    g.rotateZ(rng.range(0.05, 0.4)).rotateY(rng.range(-0.4, 0.4));
    shards.push(moved(g, -BOARD_HALF - 0.15, BOARD_TOP - SLAB_THICK - 0.02, z));
  }
  kit.add("cathedral.marbleBlack", shards.filter((_, i) => i % 3 === 0), { tess: 0, name: "wyrdmark.nave.dropShards" });
  kit.add("stoneTrim", shards.filter((_, i) => i % 3 !== 0), { tess: 0, name: "wyrdmark.nave.dropShards" });
  // what fell: a heap on the under-cathedral floor below the drop, slab pieces and blocks lying across the arcade
  for (let i = 0; i < 34; i += 1) { const g = fallenBlock(rng, rng.range(WEST.landingX1, -BOARD_HALF + 1.5), rng.range(WEST.dropZ0 + 0.5, DROP_Z1 - 0.3), rng.range(0.3, 1.2)); g.translate(0, UNDER.floorY + rng.range(0, 0.9), 0); rubble.push(g); }
  for (let i = 0; i < 6; i += 1) { const g = shard(rng, rng.range(0.9, 1.6), 0.4); g.rotateX(rng.range(-0.6, 0.6)).rotateZ(rng.range(-0.6, 0.6)); rubble.push(moved(g, rng.range(WEST.landingX1 + 0.5, -BOARD_HALF), UNDER.floorY + 1.0 + rng.range(0, 0.6), rng.range(WEST.dropZ0 + 1, WEST.dropZ1 - 1))); }
  kit.add("cathedral.stoneDeep", rubble, { tess: 0, name: "wyrdmark.under.dropRubble", sector: "under" });
  kit.sector = "under";
  candleCluster(kit, rng, -11.2, UNDER.floorY, 3.2, 6, 0.6); candleCluster(kit, rng, -10.0, UNDER.floorY, 7.4, 4, 0.5);
  kit.lights.push({ position: [-11, -7.5, 5], color: [0.05, 0.03, 0.014], sector: "under", radius: 16 });
  {
    // the arcade under the board, seen through the hole, lit by votive candles on its floor and a warm glow among its columns
    candleCluster(kit, rng, -6.4, UNDER.floorY, 5.2, 8, 0.7); candleCluster(kit, rng, -4.8, UNDER.floorY, 10.6, 6, 0.6);
    candleCluster(kit, rng, -1.5, UNDER.floorY, 2.6, 6, 0.6); candleCluster(kit, rng, 1.8, UNDER.floorY, 7.8, 7, 0.6); candleCluster(kit, rng, 5.5, UNDER.floorY, 4.2, 5, 0.5);
    kit.lights.push({ position: [-5.5, -6.5, 6], color: [0.13, 0.075, 0.032], sector: "under", radius: 14 });
    kit.lights.push({ position: [1, -7.5, 4.5], color: [0.08, 0.046, 0.02], sector: "under", radius: 12 });
    kit.lights.push({ position: [-8, -5, 10.8], color: [0.06, 0.035, 0.015], sector: "under", radius: 9 });
    // in the hole itself, so the arcade's face, the torn walls and the shards read from above
    kit.lights.push({ position: [-11.2, -5.5, 6.5], color: [0.1, 0.06, 0.026], sector: "under", radius: 12 });
  }
  kit.sector = "nave";
  // cool fills just inside the clerestory and aisle windows (moonlit sky through the glass), low saturation
  for (const side of [-1, 1]) for (let b = 0; b < BAY_X.length - 1; b += 1) {
    const mid = (BAY_X[b] + BAY_X[b + 1]) / 2;
    // arch: brighter, so the rebuilt vaults, triforium and clerestory read (moonlit sky through the clerestory glass)
    const k = 1.7;
    kit.lights.push({ position: [mid, 33.5, side * (NAVE.pierZ - 3.4)], color: [0.19 * k, 0.215 * k, 0.265 * k], sector: "nave", radius: 24 });
    kit.lights.push({ position: [mid, 11, side * (NAVE.aisleWallZ - 2.2)], color: [0.07, 0.083, 0.11], sector: "nave", radius: 15 });
  }
}

export function furnishNave(kit: Kit): void {
  kit.sector = "nave";
  statues.length = 0;
  board(kit); pews(kit); altar(kit); reredos(kit); lights(kit); westRails(kit);
  foreground(kit);
  {
    // layered haze: cool in front of the east rose, warm round the altar's candles and low over the board and pews
    kit.fog.push({ centre: [47, 17, 0], radii: [9, 15, 17], density: 0.016, color: [0.0042, 0.0049, 0.0064], family: "interior" });
    kit.fog.push({ centre: [38, 4, 0], radii: [10, 5, 15], density: 0.02, color: [0.0062, 0.0042, 0.0022], family: "interior" });
    kit.fog.push({ centre: [8, 1.5, 0], radii: [34, 3.2, 15], density: 0.012, color: [0.0034, 0.0025, 0.0015], family: "interior" });
    kit.fog.push({ centre: [-11, -6, 5], radii: [4, 6, 6], density: 0.03, color: [0.0035, 0.0028, 0.002], family: "interior" });
  }
  kit.instances("cathedral.statue", kit.model(STATUE_MODEL), new Float32Array(statues), { name: "wyrdmark.nave.statues", anchor: [0, 1.0, 0.45], normal: [0, 0.35, 0.94] });
}
