// The library's stone and oak, as plain arrays per surface (no Three): the portal (steps, facade, pilasters,
// the entablature with the library's name, the pediment), the reading room's eight sides (six sections of
// bookcases with a gallery above, the doors' side, the rose window's side), its piers and its ribbed dome.
// Built once in the room's frame and lit by the bake (static ambient and occlusion); the lamps are applied
// per vertex by the shader. Everything is merged per surface: one draw per surface.
import { DOOR_SIDE, FACADE_Z, LIBRARY, ROOM, SIDE_ANGLE, STEP_HEIGHT, WINDOW_SIDE, sideWidth } from './plan.js';
import { BOARD, CASES, DIVIDER, SECTION_SIDES, SECTIONS, sectionToRoom } from './room.js';
import { MeshWriter, type V3 } from './mesh.js';
import { TITLE_RECT, plaqueRect, rectUv } from './atlas.js';
import { devicePolylines } from './devices.js';

export type Surface = 'stone' | 'dressed' | 'carved' | 'basalt' | 'floor' | 'bronze' | 'oak' | 'emissive' | 'rug' | 'text' | 'rose';
export const SURFACES: readonly Surface[] = ['stone', 'dressed', 'carved', 'basalt', 'floor', 'bronze', 'oak', 'emissive', 'rug', 'text', 'rose'];
export type Writers = Record<Surface, MeshWriter>;
export const createWriters = (): Writers => Object.fromEntries(SURFACES.map((key) => [key, new MeshWriter()])) as Writers;

const DARK_OAK: V3 = [0.62, 0.5, 0.42];
const F = FACADE_Z;

/** The cornice's profile: out from the wall (+z) and up, from the frieze face round to the wall at the top. */
const CORNICE: readonly (readonly [number, number])[] = [[0, 0], [0.05, 0.03], [0.07, 0.06], [0.07, 0.1], [0.2, 0.18], [0.3, 0.22], [0.32, 0.3], [0.32, 0.36], [0.27, 0.4], [0, 0.4]];
const CASE_CORNICE: readonly (readonly [number, number])[] = [[0, 0], [0.025, 0.02], [0.03, 0.05], [0.07, 0.09], [0.075, 0.13], [0, 0.13]];

/** The portal: steps, the facade with its doorway, the architrave, pilasters, entablature and pediment. */
function buildPortal(w: Writers): void {
  const { steps, doorway } = LIBRARY;
  const half = doorway.width / 2, top = doorway.height;
  // Forecourt floor, out to where the night takes it.
  w.floor.grid([-7, -STEP_HEIGHT, F + 7.5], [1, 0, 0], [0, 0, -1], 14, 7.5 - steps.count * steps.tread, 14, 7);
  for (let i = 0; i < steps.count; i++) {
    const depth = (steps.count - i) * steps.tread;
    w.basalt.box(-steps.width / 2, -STEP_HEIGHT + i * steps.rise, F, steps.width / 2, -STEP_HEIGHT + (i + 1) * steps.rise, F + depth, 'nz', 0.8);
  }
  // The facade and its base course.
  w.stone.wall(F, 1, -7, 7, -STEP_HEIGHT, 9.5, 0, { x0: -half, x1: half, y0: -STEP_HEIGHT, y1: top }, 1.0);
  w.basalt.box(-7, -STEP_HEIGHT, F, -steps.width / 2, 0.05, F + 0.07, 'nz ny');
  w.basalt.box(steps.width / 2, -STEP_HEIGHT, F, 7, 0.05, F + 0.07, 'nz ny');
  w.dressed.moulding([[0, 0], [0.06, 0.04], [0.08, 0.1], [0, 0.16]], -7, 7, F, 6.05);
  // The doorway's reveal through the wall, and its threshold.
  w.dressed.grid([-half, 0, ROOM.doorWall], [0, 0, 1], [0, 1, 0], F - ROOM.doorWall, top, 1, 3);
  w.dressed.grid([half, 0, F], [0, 0, -1], [0, 1, 0], F - ROOM.doorWall, top, 1, 3);
  w.dressed.grid([-half, top, F], [1, 0, 0], [0, 0, -1], doorway.width, F - ROOM.doorWall, 2, 1);
  w.basalt.box(-half, -0.03, ROOM.doorWall, half, 0.002, F, 'nz ny');
  // Architrave: two stepped fasciae round the opening, and a carved keystone.
  for (const [inner, outer, proud, step] of [[half, half + 0.3, 0.07, 0.3], [half, half + 0.12, 0.12, 0.12]] as const) {
    w.dressed.box(-outer, 0, F, -inner, top + step, F + proud, 'nz ny');
    w.dressed.box(inner, 0, F, outer, top + step, F + proud, 'nz ny');
    w.dressed.box(-inner, top, F, inner, top + step, F + proud, 'nz');
  }
  w.carved.box(-0.17, top - 0.04, F + 0.12, 0.17, top + 0.42, F + 0.16, 'nz');
  w.dressed.box(-0.17, top - 0.04, F, 0.17, top + 0.42, F + 0.12, 'nz pz');
  // Pilasters either side: base, shaft with a carved sunk panel, capital and abacus.
  for (const x of [-1.72, 1.72]) {
    w.dressed.box(x - 0.32, 0, F, x + 0.32, 0.34, F + 0.26, 'nz ny');
    w.dressed.box(x - 0.26, 0.34, F, x + 0.26, 3.64, F + 0.2, 'nz ny py pz');
    w.dressed.box(x - 0.26, 0.34, F + 0.16, x - 0.18, 3.64, F + 0.2, 'nz ny py');
    w.dressed.box(x + 0.18, 0.34, F + 0.16, x + 0.26, 3.64, F + 0.2, 'nz ny py');
    w.dressed.box(x - 0.18, 0.34, F + 0.16, x + 0.18, 0.46, F + 0.2, 'nz ny');
    w.dressed.box(x - 0.18, 3.52, F + 0.16, x + 0.18, 3.64, F + 0.2, 'nz ny');
    w.carved.with([0.9, 0.86, 0.8], 0.8, () => w.carved.grid([x - 0.18, 0.46, F + 0.175], [1, 0, 0], [0, 1, 0], 0.36, 3.06, 1, 4));
    w.carved.box(x - 0.33, 3.64, F, x + 0.33, 3.96, F + 0.27, 'nz');
    w.dressed.box(x - 0.37, 3.96, F, x + 0.37, 4.06, F + 0.31, 'nz');
  }
  // Entablature: architrave in two fasciae, the frieze with the library's name, the cornice.
  // Finely cut (vertices every 0.25 m) so the lintel's grazing light, baked per vertex, rakes up the frieze.
  w.dressed.box(-2.2, 4.06, F, 2.2, 4.2, F + 0.24, 'nz', 0.25);
  w.dressed.box(-2.23, 4.2, F, 2.23, 4.36, F + 0.27, 'nz', 0.25);
  w.dressed.box(-2.15, 4.36, F, 2.15, 4.9, F + 0.22, 'nz', 0.25);
  w.dressed.moulding([...CORNICE.map(([d, h]) => [d + 0.22, h] as const), [0, 0.4] as const], -2.45, 2.45, F, 4.9);
  const [b0, b1, b2, b3] = rectUv(TITLE_RECT);
  w.text.quadUv([[-2.02, 4.42, F + 0.223], [2.02, 4.42, F + 0.223], [2.02, 4.84, F + 0.223], [-2.02, 4.84, F + 0.223]], [b0, b1, b2, b3]);
  // The pediment: a carved tympanum under raking cornices, a bronze roundel at its heart.
  const apex = 6.25, base = 5.3, span = 2.4;
  const rows = 4;
  for (let j = 0; j < rows; j++) {
    const y0 = base + ((apex - base) * j) / rows, y1 = base + ((apex - base) * (j + 1)) / rows;
    const h0 = span * (1 - j / rows) - 0.1, h1 = span * (1 - (j + 1) / rows) - 0.1;
    w.carved.quadUv([[-h0, y0, F + 0.12], [h0, y0, F + 0.12], [Math.max(0, h1), y1, F + 0.12], [-Math.max(0, h1), y1, F + 0.12]],
      [[-h0, y0], [h0, y0], [Math.max(0, h1), y1], [-Math.max(0, h1), y1]]);
  }
  const slope = Math.atan2(apex - base, span), length = Math.hypot(span, apex - base) + 0.3;
  for (const sign of [-1, 1]) {
    const ax: V3 = [-sign * Math.cos(slope), Math.sin(slope), 0];
    const ay: V3 = [sign * Math.sin(slope), Math.cos(slope), 0];
    w.dressed.orientedBox([sign * span / 2 + -sign * 0.02, (base + apex) / 2 + 0.12, F + 0.2], ax, ay, [0, 0, 1], length, 0.24, 0.4);
  }
  w.bronze.ring(0, 5.65, F + 0.12, 0.22, 0.025);
  w.bronze.strokes(devicePolylines('shared', 0.3), F + 0.12, 0.022, 0.014);
}

/** Corners of a side at an apothem (its left and right ends seen from the centre) in the room frame. */
const sideCorner = (side: number, apothem: number, end: -1 | 1, y: number): V3 =>
  sectionToRoom(side, end * sideWidth(apothem) / 2, y, 0, apothem);

/** A slab between two apothems along a side (the gallery floors): top, underside and front fascia. */
function sideSlab(writer: MeshWriter, side: number, inner: number, outer: number, y0: number, y1: number): void {
  const quad = (a: V3, b: V3, c: V3, d: V3) => writer.quadUv([a, b, c, d], [[0, 0], [Math.hypot(b[0] - a[0], b[2] - a[2]), 0], [Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])], [0, Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])]]);
  const il = sideCorner(side, inner, -1, 0), ir = sideCorner(side, inner, 1, 0), ol = sideCorner(side, outer, -1, 0), or = sideCorner(side, outer, 1, 0);
  const at = (p: V3, y: number): V3 => [p[0], y, p[2]];
  quad(at(il, y1), at(ir, y1), at(or, y1), at(ol, y1));
  quad(at(ol, y0), at(or, y0), at(ir, y0), at(il, y0));
  quad(at(il, y0), at(ir, y0), at(ir, y1), at(il, y1));
}

/** One section: the lower case, the gallery with its balustrade and plaque, the upper case, the device. */
function buildSection(w: Writers, side: number, plaque: number, section: (typeof SECTIONS)[number]): void {
  const yaw = side * SIDE_ANGLE + Math.PI;
  const origin = sectionToRoom(side, 0, 0, 0);
  // Cases in the section's own frame: x to the right, z toward the centre, front at z = front.
  const bookcase = (level: 'lower' | 'upper', depth: number) => {
    const c = CASES[level], half = c.width / 2, z0 = c.front - depth, z1 = c.front;
    const pitch = (c.top - c.bottom) / c.shelves;
    w.oak.with(DARK_OAK, 0.55, () => w.oak.grid([-half, c.bottom, z0], [1, 0, 0], [0, 1, 0], c.width, c.top - c.bottom, 3, 6));
    w.oak.box(-half, c.bottom - (level === 'lower' ? c.bottom : BOARD), z0, half, c.bottom, z1 + 0.01, 'nz ny');
    for (let j = 1; j <= c.shelves; j++) {
      const y = c.bottom + j * pitch;
      w.oak.box(-half, y - BOARD, z0, half, y, z1, 'nz');
      w.oak.with(DARK_OAK, 0.5, () => w.oak.box(-half, y - BOARD - 0.02, z0, half, y - BOARD, z0 + 0.02, 'nz py'));
    }
    for (const x of [-half, half - 0.04]) w.oak.box(x, level === 'lower' ? 0 : c.bottom, z0, x + 0.04, c.top + (level === 'lower' ? 0.05 : 0), z1 + 0.015, 'nz');
    w.oak.box(-DIVIDER / 2, c.bottom, z0, DIVIDER / 2, c.top, z1 - 0.005, 'nz py ny');
    w.oak.moulding(CASE_CORNICE, -half - 0.02, half + 0.02, z1, c.top);
  };
  w.oak.at(origin, yaw, () => {
    bookcase('lower', ROOM.caseDepth);
    bookcase('upper', ROOM.upper.depth);
  });
  // The gallery floor over the lower case, its balustrade, and the plaque on its fascia.
  sideSlab(w.oak, side, ROOM.gallery.inner, ROOM.upper.front, ROOM.gallery.floor, ROOM.gallery.floor + ROOM.gallery.thickness);
  const g = ROOM.gallery, railTop = g.floor + g.thickness + g.rail;
  w.oak.at(origin, yaw, () => {
    const half = sideWidth(ROOM.apothem - 0.05) / 2;
    const z = ROOM.apothem - ROOM.gallery.inner - 0.06;
    w.oak.box(-half, railTop - 0.06, z - 0.04, half, railTop, z + 0.05, 'nz');
    w.oak.box(-half, g.floor + g.thickness, z - 0.03, half, g.floor + g.thickness + 0.07, z + 0.03, 'nz ny');
    const count = Math.floor((half * 2) / 0.16);
    for (let i = 0; i <= count; i++) {
      const x = -half + 0.05 + ((half * 2 - 0.1) * i) / count;
      w.oak.lathe(x, z, [[0.022, g.floor + g.thickness + 0.07], [0.032, g.floor + 0.3], [0.016, g.floor + 0.42], [0.028, g.floor + 0.62], [0.018, railTop - 0.18], [0.022, railTop - 0.06]], 6);
    }
    // A cartouche on the balustrade carries the section's device in a bronze ring.
    w.oak.box(-0.2, g.floor + 0.42, z + 0.03, 0.2, g.floor + 0.86, z + 0.07, 'nz');
  });
  w.bronze.at(origin, yaw, () => {
    const z = ROOM.apothem - ROOM.gallery.inner - 0.06 + 0.07;
    w.bronze.ring(0, ROOM.gallery.floor + 0.64, z, 0.17, 0.018);
    w.bronze.strokes(devicePolylines(section, 0.24), z, 0.016, 0.012);
    // The brass plaque on the gallery's fascia.
    const fz = ROOM.apothem - ROOM.gallery.inner;
    w.bronze.box(-0.48, ROOM.gallery.floor + 0.005, fz, 0.48, ROOM.gallery.floor + ROOM.gallery.thickness - 0.005, fz + 0.012, 'nz');
  });
  w.text.at(origin, yaw, () => {
    const fz = ROOM.apothem - ROOM.gallery.inner + 0.0125;
    const uv = rectUv(plaqueRect(plaque));
    w.text.quadUv([[-0.45, ROOM.gallery.floor + 0.012, fz], [0.45, ROOM.gallery.floor + 0.012, fz], [0.45, ROOM.gallery.floor + ROOM.gallery.thickness - 0.012, fz], [-0.45, ROOM.gallery.floor + ROOM.gallery.thickness - 0.012, fz]], uv);
  });
}

/** The room: floor, sections, door and window sides, piers, the drum and the dome. */
function buildRoom(w: Writers): void {
  const r = ROOM;
  // Floor inside the walls (the threshold is the portal's).
  w.floor.grid([-r.drum, 0, r.doorWall], [1, 0, 0], [0, 0, -1], r.drum * 2, r.doorWall + r.drum, 8, 8);
  SECTIONS.forEach((section, index) => buildSection(w, SECTION_SIDES[section], index, section));
  // Door side, inside: the wall with its doorway and a plain architrave.
  const dw = sideWidth(r.doorWall) / 2, half = LIBRARY.doorway.width / 2, top = LIBRARY.doorway.height;
  w.stone.wall(r.doorWall, -1, -dw, dw, 0, r.upper.top, 0, { x0: -half, x1: half, y0: 0, y1: top });
  w.dressed.box(-half - 0.2, 0, r.doorWall - 0.06, -half, top + 0.2, r.doorWall, 'pz ny');
  w.dressed.box(half, 0, r.doorWall - 0.06, half + 0.2, top + 0.2, r.doorWall, 'pz ny');
  w.dressed.box(-half, top, r.doorWall - 0.06, half, top + 0.2, r.doorWall, 'pz');
  // Window side: full height to the drum, the rose window's stone ring, a dais for the lectern.
  const ww = sideWidth(r.doorWall) / 2;
  w.stone.wall(-r.doorWall, 1, -ww, ww, 0, r.drumTop, 0, null);
  w.dressed.ring(0, LIBRARY.rose.height, -r.doorWall, LIBRARY.rose.radius + 0.06, 0.1, 40, 4);
  w.dressed.ring(0, LIBRARY.rose.height, -r.doorWall, 0.36, 0.05, 24, 3);
  w.dressed.moulding([[0, 0], [0.12, 0.05], [0.14, 0.12], [0, 0.18]], -ww, ww, -r.doorWall, 2.7);
  w.basalt.box(-0.95, 0, -r.doorWall, 0.95, 0.12, -r.doorWall + 0.95, 'nz ny');
  // Ledges where the door and window sides meet the drum above the galleries.
  for (const side of [DOOR_SIDE, WINDOW_SIDE]) {
    const top = side === DOOR_SIDE ? r.upper.top : r.drumTop;
    sideSlab(w.stone, side, r.doorWall, r.drum, top, top + 0.12);
  }
  // The drum wall above the galleries, all round.
  for (let side = 0; side < r.sides; side++) {
    const yaw = side * SIDE_ANGLE + Math.PI, half = sideWidth(r.drum) / 2;
    const y0 = side === WINDOW_SIDE ? r.drumTop : side === DOOR_SIDE ? r.upper.top : r.upper.top - 0.02;
    if (side !== WINDOW_SIDE) w.stone.at(sectionToRoom(side, 0, 0, 0, r.drum), yaw, () => w.stone.grid([-half, y0, 0], [1, 0, 0], [0, 1, 0], half * 2, r.drumTop - y0, 2, 2));
    // Behind the upper cases, the drum continues down to the gallery for the door and window sides' neighbours.
    w.dressed.at(sectionToRoom(side, 0, 0, 0, r.drum), yaw, () => w.dressed.moulding([[0, 0], [0.08, 0.05], [0.1, 0.12], [0, 0.18]], -half, half, 0, r.drumTop - 0.18));
  }
  // Piers at the corners, from the floor to the dome's springing, with capitals.
  for (let corner = 0; corner < r.sides; corner++) {
    const a = (corner + 0.5) * SIDE_ANGLE, out: V3 = [Math.sin(a), 0, Math.cos(a)], across: V3 = [Math.cos(a), 0, -Math.sin(a)];
    const radius = r.apothem / Math.cos(SIDE_ANGLE / 2);
    const depth = r.drum / Math.cos(SIDE_ANGLE / 2) - radius + 0.1;
    const centre = radius + depth / 2 - 0.12;
    w.dressed.orientedBox([out[0] * centre, r.drumTop / 2, out[2] * centre], across, [0, 1, 0], out, r.pier, r.drumTop, depth);
    w.dressed.orientedBox([out[0] * (centre - 0.04), r.drumTop - 0.12, out[2] * (centre - 0.04)], across, [0, 1, 0], out, r.pier + 0.12, 0.24, depth + 0.08);
    w.basalt.orientedBox([out[0] * (centre - 0.03), 0.12, out[2] * (centre - 0.03)], across, [0, 1, 0], out, r.pier + 0.08, 0.24, depth + 0.06);
  }
  // The dome: eight curved panels closing to the crown, with ribs over the piers.
  const spring = r.drumTop, rise = r.domeRise, steps = 6;
  for (let side = 0; side < r.sides; side++) {
    for (let j = 0; j < steps; j++) {
      const t0 = (j / steps) * Math.PI / 2, t1 = ((j + 1) / steps) * Math.PI / 2;
      const s0 = Math.cos(t0), s1 = Math.cos(t1), y0 = spring + Math.sin(t0) * rise, y1 = spring + Math.sin(t1) * rise;
      const l0 = sideCorner(side, r.drum * s0, -1, y0), r0 = sideCorner(side, r.drum * s0, 1, y0);
      const l1 = sideCorner(side, r.drum * Math.max(s1, 0.04), -1, y1), r1 = sideCorner(side, r.drum * Math.max(s1, 0.04), 1, y1);
      w.stone.with([1, 1, 1], 0.75 - 0.08 * j, () => w.stone.quadUv([r0, l0, l1, r1], [[0, y0], [sideWidth(r.drum * s0), y0], [sideWidth(r.drum * s1), y1], [0, y1]]));
    }
  }
  for (let corner = 0; corner < r.sides; corner++) {
    const a = (corner + 0.5) * SIDE_ANGLE, R = r.drum / Math.cos(SIDE_ANGLE / 2) - 0.08;
    for (let j = 0; j < steps; j++) {
      const t0 = (j / steps) * Math.PI / 2, t1 = ((j + 1) / steps) * Math.PI / 2;
      const p0: V3 = [Math.sin(a) * R * Math.cos(t0), spring + Math.sin(t0) * rise - 0.05, Math.cos(a) * R * Math.cos(t0)];
      const p1: V3 = [Math.sin(a) * R * Math.cos(t1), spring + Math.sin(t1) * rise - 0.05, Math.cos(a) * R * Math.cos(t1)];
      const dir: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], length = Math.hypot(...dir);
      const along: V3 = [dir[0] / length, dir[1] / length, dir[2] / length];
      const across: V3 = [Math.cos(a), 0, -Math.sin(a)];
      const normal: V3 = [across[1] * along[2] - across[2] * along[1], across[2] * along[0] - across[0] * along[2], across[0] * along[1] - across[1] * along[0]];
      w.dressed.orientedBox([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], across, along, normal, 0.18, length + 0.04, 0.16);
    }
  }
  w.dressed.torus(0, spring + rise - 0.02, 0, 0.42, 0.07, 16, 4);
}

/** The whole fixed library in the room's frame, merged per surface. */
export function buildArchitecture(w: Writers = createWriters()): Writers {
  buildPortal(w);
  buildRoom(w);
  return w;
}
