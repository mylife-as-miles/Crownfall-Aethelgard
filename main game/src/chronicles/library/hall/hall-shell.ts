// The hall itself: its flagstone floor with the runner down the aisle and a rug in the reading bay, the
// sandstone walls, the barrel vault, the end wall with its cases and the rose window; the reading bay (a table
// with the creator's candlestick, an hourglass, an inkwell and quill and an open illuminated book; two chairs; a
// lectern with another open book; a globe); the rolling ladder on the first bay's left cases; and the stair that
// rises along the last bay to a landing level with the right gallery. Built once on the CPU; furniture that
// stands in the visitor's way is returned as boxes on the floor plan.
import * as THREE from "three";
import { at, box, candelabrum, endZ, globeStand, HALL, hourglass, lectern, merge, metres, rod, span, stair, vault } from "./hall-geometry";
import { bayCentre, box2, FLOOR, LADDER, ROSE_Y, STAIR, type Box2 } from "./hall-layout";
import { bookMatrix, fillVolumes, type BookPlacement } from "./hall-shelves";
import type { SpineAtlas } from "./hall-art";

export interface ShellParts {
  readonly geometry: Record<string, THREE.BufferGeometry>;
  readonly oak: THREE.BufferGeometry[];
  readonly oakDark: THREE.BufferGeometry[];
  readonly bronze: THREE.BufferGeometry[];
  readonly pages: THREE.BufferGeometry[];
  readonly sand: THREE.BufferGeometry[];
  readonly ink: THREE.BufferGeometry[];
  readonly wax: THREE.BufferGeometry[];
  /** Flames of the table's light, when the procedural candelabrum stands in for the candlestick. */
  readonly flames: THREE.Vector3[];
  /** Furniture on the floor plan. */
  readonly blocks: Box2[];
  /** Where the creator's candlestick stands on the reading table, and its flame. */
  readonly candlestick: { readonly at: THREE.Vector3; readonly scale: number; readonly flame: THREE.Vector3 };
}

/** The reading table's place. */
export const TABLE = { x: 2.5, z: bayCentre(4), top: FLOOR + 0.76 } as const;

/** Page UVs on an illuminated sheet of four pages (manuscript-pages-2048x768.webp). */
function onPage(geometry: THREE.BufferGeometry, page: number): THREE.BufferGeometry {
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (page + uv.getX(i)) / 4, uv.getY(i));
  return geometry;
}

/** An open book lying on a surface: two leaves a little raised at the gutter, each an illuminated page. */
function openBook(left: number, right: number, w = 0.2, h = 0.29): THREE.BufferGeometry[] {
  return [-1, 1].map((s) => {
    const leaf = new THREE.PlaneGeometry(w, h, 4, 1);
    onPage(leaf, s < 0 ? left : right);
    const position = leaf.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), t = s < 0 ? (x + w / 2) / w : 1 - (x + w / 2) / w;
      position.setZ(i, Math.sin(t * Math.PI * 0.5) * 0.018 * (1 - t * 0.3));
    }
    leaf.computeVertexNormals();
    leaf.rotateX(-Math.PI / 2);
    leaf.translate(s * (w / 2 + 0.004), 0, 0);
    return leaf;
  });
}

export function shellGeometry(atlas: SpineAtlas, random: () => number, volumes: BookPlacement[], candlestickLoaded: boolean): ShellParts {
  const end = endZ();
  const g: Record<string, THREE.BufferGeometry> = {};
  const oak: THREE.BufferGeometry[] = [], oakDark: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = [], pages: THREE.BufferGeometry[] = [];
  const sand: THREE.BufferGeometry[] = [], ink: THREE.BufferGeometry[] = [], wax: THREE.BufferGeometry[] = [], illuminated: THREE.BufferGeometry[] = [];
  const flames: THREE.Vector3[] = [];
  const blocks: Box2[] = [];
  const block = (x0: number, z0: number, x1: number, z1: number) => blocks.push(box2(x0, z0, x1, z1));

  // ---- the floor, the runner and the rug
  const floor = metres(new THREE.PlaneGeometry(HALL.half * 2, -end - HALL.wall), HALL.half * 2, -end - HALL.wall);
  floor.rotateX(-Math.PI / 2);
  g.floor = floor.translate(0, FLOOR, (end - HALL.wall) / 2);
  {
    const length = -end - 0.9 - 0.95;
    const top = new THREE.PlaneGeometry(2, length);
    const uv = top.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * length);
    top.rotateX(-Math.PI / 2);
    top.translate(0, FLOOR + 0.012, -0.95 - length / 2);
    // A rug in the reading bay, laid across the runner's line.
    const rug = new THREE.PlaneGeometry(2, 2.6);
    const ruv = rug.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * 2, ruv.getY(i) * 2.6);
    rug.rotateX(-Math.PI / 2);
    rug.rotateY(Math.PI / 2);
    rug.translate(2.5, FLOOR + 0.008, bayCentre(4));
    g.rug = rug;
    g.carpet = merge([top, span(-1.004, FLOOR, -0.95 - length, -1.0, FLOOR + 0.012, -0.95, "z"), span(1.0, FLOOR, -0.95 - length, 1.004, FLOOR + 0.012, -0.95, "z"),
      span(-1.0, FLOOR, -0.954, 1.0, FLOOR + 0.012, -0.95, "x")]);
  }

  // ---- the walls, the vault, the end wall and its rose
  const spring = FLOOR + HALL.springing;
  g.walls = merge([span(-HALL.half - 0.2, FLOOR, end, -HALL.half, spring, -HALL.wall, "z"), span(HALL.half, FLOOR, end, HALL.half + 0.2, spring, -HALL.wall, "z")]);
  g.vault = vault(HALL.half, spring, -HALL.wall, end);
  const lunette = new THREE.CircleGeometry(HALL.half, 48, 0, Math.PI);
  { const uv = lunette.getAttribute("uv") as THREE.BufferAttribute, position = lunette.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i), position.getY(i)); }
  g.endWall = merge([span(-HALL.half, FLOOR, end - 0.2, HALL.half, spring, end, "x"), at(lunette, 0, spring, end)]);
  g.rose = at(new THREE.CircleGeometry(1.5, 64), 0, ROSE_Y, end + 0.03);
  g.roseFrame = at(metres(new THREE.TorusGeometry(1.58, 0.13, 10, 72), 10, 0.8), 0, ROSE_Y, end + 0.06);

  // ---- the end wall's cases
  {
    const rows = 11, top = FLOOR + HALL.plinth + rows * HALL.pitch;
    const xa = -HALL.caseFront + 0.02, xb = HALL.caseFront - 0.02, front = end + 0.46, back = end + 0.02;
    oakDark.push(span(xa, FLOOR + HALL.plinth, back - 0.02, xb, top, back, "y"), span(xa, FLOOR, back, xb, FLOOR + HALL.plinth - 0.02, front + 0.02, "x"));
    oak.push(span(xa - 0.04, top, back, xb + 0.04, top + 0.16, front + 0.05, "x"), span(xa - 0.07, top + 0.16, back, xb + 0.07, top + 0.24, front + 0.08, "x"));
    const sections = 7, stepX = (xb - xa) / sections;
    for (let p = 0; p <= sections; p++) oak.push(span(xa + p * stepX - 0.035, FLOOR + HALL.plinth, back, xa + p * stepX + 0.035, top, front + 0.02, "y"));
    for (let r = 0; r <= rows; r++) {
      const y = FLOOR + HALL.plinth + r * HALL.pitch;
      oak.push(span(xa, y - HALL.plank, back, xb, y, front, "x"), span(xa, y - HALL.plank - 0.012, front - 0.012, xb, y + 0.004, front + 0.006, "x"));
      if (r === rows) continue;
      for (let p = 0; p < sections; p++) fillVolumes(xa + p * stepX + 0.035, xa + (p + 1) * stepX - 0.035, y, random, atlas,
        (along, up, inward, roll, depth, height, w, turn = 0) => bookMatrix(along, up, front - 0.006 - inward, -Math.PI / 2 + turn, roll, depth, height, w), volumes, r < 7);
    }
    block(-HALL.half, end - 1, HALL.half, front + 0.05);
  }

  // ---- the reading bay: a table with the candlestick, an hourglass, an inkwell and quill and an open book; two chairs
  const { x: cx, z: cz, top: topY } = TABLE;
  oak.push(span(cx - 0.5, topY - 0.05, cz - 1.0, cx + 0.5, topY, cz + 1.0, "z"), span(cx - 0.44, topY - 0.16, cz - 0.92, cx + 0.44, topY - 0.05, cz + 0.92, "z"));
  for (const dx of [-0.4, 0.4]) for (const dz of [-0.86, 0.86]) {
    oak.push(at(metres(new THREE.LatheGeometry([new THREE.Vector2(0.03, 0), new THREE.Vector2(0.045, 0.06), new THREE.Vector2(0.028, 0.2), new THREE.Vector2(0.045, 0.45),
      new THREE.Vector2(0.03, 0.62), new THREE.Vector2(0.04, topY - FLOOR - 0.05)], 10), 0.3, 0.7), cx + dx, FLOOR, cz + dz));
  }
  block(cx - 0.55, cz - 1.05, cx + 0.55, cz + 1.05);
  for (const chz of [cz + 0.4, cz - 0.45]) {
    const chx = cx - 0.85;
    oak.push(span(chx - 0.22, FLOOR + 0.44, chz - 0.22, chx + 0.22, FLOOR + 0.48, chz + 0.22, "z"));
    for (const dx of [-0.19, 0.19]) for (const dz of [-0.19, 0.19]) oak.push(span(chx + dx - 0.022, FLOOR, chz + dz - 0.022, chx + dx + 0.022, FLOOR + 0.44, chz + dz + 0.022, "y"));
    for (const dz of [-0.19, 0.19]) oak.push(span(chx - 0.235, FLOOR + 0.44, chz + dz - 0.022, chx - 0.19, FLOOR + 1.02, chz + dz + 0.022, "y"));
    oak.push(span(chx - 0.235, FLOOR + 0.78, chz - 0.2, chx - 0.2, FLOOR + 0.98, chz + 0.2, "z"));
    block(chx - 0.25, chz - 0.25, chx + 0.25, chz + 0.25);
  }
  const standAt = new THREE.Vector3(cx + 0.15, topY, cz - 0.6);
  const candlestick = { at: standAt, scale: 0.6, flame: new THREE.Vector3(standAt.x, topY + 0.612 * 0.6 + 0.005, standAt.z) };
  if (!candlestickLoaded) {
    const stand = candelabrum();
    bronze.push(at(stand.bronze, standAt.x, standAt.y, standAt.z));
    wax.push(at(stand.candles, standAt.x, standAt.y, standAt.z));
    for (const f of stand.flames) flames.push(f.clone().add(standAt));
  }
  const glassOf = hourglass();
  bronze.push(at(glassOf.bronze, cx + 0.25, topY, cz + 0.55));
  sand.push(at(glassOf.sand, cx + 0.25, topY, cz + 0.55));
  ink.push(at(metres(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 12), 0.2, 0.05), cx + 0.3, topY + 0.025, cz - 0.15));
  const quill = rod(0.004, 0.28, 5);
  quill.rotateZ(0.5);
  pages.push(at(quill, cx + 0.25, topY + 0.15, cz - 0.15));
  // The open book on the table, its spine across the table so it reads from the chairs: botany and the bestiary.
  for (const leaf of openBook(0, 1)) { leaf.rotateY(-Math.PI / 2); illuminated.push(at(leaf, cx - 0.12, topY + 0.016, cz + 0.05)); }
  oakDark.push(span(cx - 0.29, topY, cz - 0.15, cx + 0.05, topY + 0.012, cz + 0.25, "x"));
  // A lectern across the aisle with an open book on it (the alchemist's page and the instruments), and a globe.
  const reading = cz;
  const desk = lectern();
  oak.push(at(desk.oak, -2.5, FLOOR, reading - 0.6, 0, Math.PI / 2));
  for (const leaf of openBook(2, 3, 0.19, 0.27)) {
    leaf.translate(0, 0.02, 0);
    leaf.rotateX(0.42);
    leaf.rotateY(Math.PI / 2);
    illuminated.push(at(leaf, -2.5, FLOOR + desk.deskY, reading - 0.6));
  }
  block(-2.85, reading - 0.95, -2.15, reading - 0.25);
  const globe = globeStand();
  oak.push(at(globe.oak, -2.6, FLOOR, reading + 0.9));
  bronze.push(at(globe.bronze, -2.6, FLOOR, reading + 0.9));
  g.globe = at(globe.ball, -2.6, FLOOR, reading + 0.9);
  block(-3.0, reading + 0.5, -2.2, reading + 1.3);
  g.illuminated = merge(illuminated);

  // ---- the rolling ladder, built at z = 0 to be moved along its rail
  {
    const rise = LADDER.rail, run = LADDER.top - LADDER.foot, length = Math.hypot(rise, run), angle = Math.atan2(run, rise);
    const ladderOak: THREE.BufferGeometry[] = [], ladderBronze: THREE.BufferGeometry[] = [];
    for (const dz of [-LADDER.half, LADDER.half]) {
      const rail = box(0.035, length, 0.07);
      rail.rotateZ(-angle);
      ladderOak.push(at(rail, (LADDER.foot + LADDER.top) / 2, FLOOR + rise / 2, dz));
      ladderBronze.push(at(metres(new THREE.TorusGeometry(0.03, 0.008, 6, 12, Math.PI), 0.2, 0.05), LADDER.top - 0.02, FLOOR + LADDER.rail + 0.01, dz, 0, Math.PI / 2, 0));
      // A brass wheel at each foot.
      ladderBronze.push(at(rod(0.03, 0.03, 10), LADDER.foot, FLOOR + 0.03, dz, Math.PI / 2));
    }
    for (let r = 0.3; r < length - 0.15; r += 0.3) {
      const t = r / length;
      ladderOak.push(at(rod(0.017, LADDER.half * 2, 8), LADDER.foot + run * t, FLOOR + rise * t, 0, Math.PI / 2));
    }
    // An unseen box round the whole ladder, so the reticle finds it between its rungs.
    g.ladderProxy = at(box(Math.abs(run) + 0.12, rise, LADDER.half * 2 + 0.1), (LADDER.foot + LADDER.top) / 2, FLOOR + rise / 2, 0);
    g.ladderOak = merge(ladderOak);
    g.ladderBronze = merge(ladderBronze);
  }

  // ---- the stair to the right gallery, and its landing
  {
    const { steps, rise, tread, width, x: sx, foot, top, landing } = STAIR;
    const flight = stair(steps, rise, tread, width);
    oak.push(at(flight.oak, sx, FLOOR, foot));
    bronze.push(at(flight.bronze, sx, FLOOR, foot));
    // The landing: a floor level with the gallery's, on two posts, its outer side railed.
    const level = FLOOR + HALL.gallery;
    oak.push(span(STAIR.left, level - 0.08, landing, HALL.galleryEdge + 0.02, level, top + 0.02, "x"));
    oak.push(span(STAIR.left - 0.02, level - 0.24, landing, STAIR.left + 0.04, level - 0.08, top, "z"));
    for (const z of [top + 0.02, landing + 0.05]) oak.push(span(STAIR.left - 0.03, FLOOR, z - 0.035, STAIR.left + 0.04, level - 0.08, z + 0.035, "y"));
    oak.push(span(STAIR.left - 0.06, level + 0.88, landing, STAIR.left, level + 0.95, top + 0.03, "z"));
    for (let z = landing + 0.12; z < top; z += 0.16) oak.push(at(rod(0.016, 0.88, 6), STAIR.left - 0.03, level + 0.44, z));
    oak.push(span(STAIR.left - 0.07, level, top - 0.04, STAIR.left + 0.01, level + 1.0, top + 0.04, "y"));
    void sx;
  }
  return {
    geometry: g, oak, oakDark, bronze, pages, sand, ink, wax, flames, blocks, candlestick,
  };
}
