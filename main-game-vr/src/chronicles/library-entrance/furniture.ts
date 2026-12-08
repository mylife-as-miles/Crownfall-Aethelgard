// The library's fittings, as plain arrays (no Three): lanterns, the chandelier, the lectern under the rose
// window with its candelabra, a globe, the two door leaves (in their hinges' frames, so they can only turn
// about them), the reading desk beside the visitor, and the book taken down to read. Every flame is a small
// glowing mesh (its lamp's index and a flicker seed in its UVs) with a soft halo listed for the glow layer.
import { CANDLE, DESK, DESK_CONTROLS, DIAL, LANTERN_RADIUS, PLATES, SECTIONS, cornerAngle, deskControlPlace, platePlace } from './room.js';
import { controlRect, plaqueRect, rectUv } from './atlas.js';
import { FACADE_Z, LIBRARY, ROOM } from './plan.js';
import { MeshWriter, type V3 } from './mesh.js';
import { DOOR_DEVICES, devicePolylines } from './devices.js';
import type { Writers } from './architecture.js';

/** A halo: a soft additive disc that always faces the eyes. `lamp` -1 follows the portal's lanterns; -2 the desk. */
export interface Halo { position: V3; size: number; color: V3; lamp: number; seed: number }
/** A flame: its root, its height scale (1 is Astra's 0.22-unit flame), its lamp and flicker seed. Each is also a candle light. */
export interface Flame { base: V3; scale: number; lamp: number; seed: number; /** Its share of light: a lantern's glass gathers it, a cluster of tapers shares it. */ power: number }
/** What the fittings give the glow layers: halos and flames. */
export interface Glows { halos: Halo[]; flames: Flame[] }
export const createGlows = (): Glows => ({ halos: [], flames: [] });

const WAX: V3 = [0.95, 0.86, 0.7];
const PAPER: V3 = [1.0, 0.93, 0.78];

/** A flame (drawn by the flame layer, and a candle light) and its halo. `scale` 1 is a 7 cm candle flame. */
export function flame(glows: Glows, at: V3, scale: number, lamp: number, seed: number, halo = 0.2, power = 1): void {
  glows.flames.push({ base: at, scale: scale * 0.32, lamp, seed, power });
  glows.halos.push({ position: [at[0], at[1] + 0.03 * scale, at[2]], size: halo, color: [1.0, 0.43, 0.11], lamp, seed });
}

/** Rewrites the UVs of the vertices written since `from` to carry a lamp index and seed for the flame shader. */
function tagFrom(writer: MeshWriter, from: number, lamp: number, seed: number): void {
  for (let i = from; i < writer.vertexCount; i++) { writer.uvs[i * 2] = lamp + 2; writer.uvs[i * 2 + 1] = seed; }
}

/** A candle: wax column (dimly glowing, as wax does round a flame) and its flame. */
function candle(emissive: MeshWriter, glows: Glows, x: number, y: number, z: number, height: number, lamp: number, seed: number, halo = 0.2): void {
  const from = emissive.vertexCount;
  emissive.with([WAX[0] * 0.35, WAX[1] * 0.3, WAX[2] * 0.24], 1, () => emissive.cylinder(x, y, y + height, z, 0.011, 6, true));
  tagFrom(emissive, from, lamp, seed);
  flame(glows, [x, y + height + 0.004, z], 1, lamp, seed, halo, lamp === -2 ? 0.8 : 0.4);
}

/**
 * A lantern hung on a bracket from a wall behind it: cast frame, glowing panes, its flame. `out` points from the
 * lantern back to the wall it hangs from.
 */
export function lantern(w: Writers, glows: Glows, at: V3, out: V3, reach: number, lamp: number, seed: number): void {
  const [x, y, z] = at, b = w.bronze, e = w.emissive;
  const across: V3 = [out[2], 0, -out[0]];
  b.orientedBox([x + out[0] * reach / 2, y + 0.33, z + out[2] * reach / 2], across, [0, 1, 0], out, 0.035, 0.035, reach);
  b.cylinder(x, y + 0.3, y + 0.36, z, 0.012, 6, false);
  b.lathe(x, z, [[0.02, y - 0.3], [0.08, y - 0.25], [0.12, y - 0.22], [0.12, y - 0.19], [0.0001, y - 0.19]], 8);
  b.lathe(x, z, [[0.14, y + 0.17], [0.15, y + 0.19], [0.04, y + 0.3], [0.0001, y + 0.31]], 8);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box(x + sx * 0.095 - 0.011, y - 0.19, z + sz * 0.095 - 0.011, x + sx * 0.095 + 0.011, y + 0.18, z + sz * 0.095 + 0.011, 'ny py');
  const from = e.vertexCount;
  e.with([CANDLE[0] * 0.7, CANDLE[1] * 0.75, CANDLE[2] * 1.1], 1, () => e.box(x - 0.085, y - 0.18, z - 0.085, x + 0.085, y + 0.17, z + 0.085, 'ny py'));
  tagFrom(e, from, lamp, seed);
  flame(glows, [x, y - 0.06, z], 1.4, lamp, seed, 0.55, 1.5);
}

/** The chandelier over the centre: a turned stem, two rings of candles and its chain to the dome. */
function chandelier(w: Writers, glows: Glows): void {
  const y = LIBRARY.chandelier.height, b = w.bronze, lamp = 7;
  b.cylinder(0, y + 0.42, ROOM.drumTop + ROOM.domeRise - 0.05, 0, 0.012, 5, false);
  b.lathe(0, 0, [[0.0001, y - 0.32], [0.05, y - 0.26], [0.035, y - 0.18], [0.07, y - 0.12], [0.03, y - 0.02], [0.03, y + 0.18], [0.06, y + 0.24], [0.025, y + 0.32], [0.04, y + 0.38], [0.0001, y + 0.44]], 10);
  for (const [radius, height, count, size] of [[0.62, y - 0.1, 8, 1], [0.34, y + 0.2, 5, 0.85]] as const) {
    b.torus(0, height, 0, radius, 0.018, 28, 4);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (count === 5 ? 0.3 : 0), cx = Math.sin(a) * radius, cz = Math.cos(a) * radius;
      b.orientedBox([cx / 2, height - 0.04, cz / 2], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)], 0.018, 0.018, radius);
      b.lathe(cx, cz, [[0.0001, height - 0.02], [0.035, height], [0.04, height + 0.025], [0.018, height + 0.03]], 8);
      candle(w.emissive, glows, cx, height + 0.03, cz, 0.12 * size, lamp, i * 0.37 + radius, 0.2);
    }
  }
  glows.halos.push({ position: [0, y + 0.05, 0], size: 2.2, color: [CANDLE[0] * 0.5, CANDLE[1] * 0.55, CANDLE[2] * 0.7], lamp, seed: 0.5 });
}

/** The lectern under the rose window, a candelabrum either side, and a globe. */
function windowBay(w: Writers, glows: Glows): void {
  const z = -(ROOM.doorWall - 0.55);
  w.oak.lathe(0, z, [[0.2, 0.12], [0.2, 0.2], [0.07, 0.26], [0.05, 0.4], [0.07, 0.6], [0.045, 0.75], [0.05, 1.0], [0.09, 1.06], [0.0001, 1.06]], 10);
  const tilt = 0.35, c = Math.cos(tilt), s = Math.sin(tilt);
  w.oak.orientedBox([0, 1.12, z], [1, 0, 0], [0, c, s], [0, -s, c], 0.62, 0.04, 0.44);
  w.dressed.with(PAPER, 1, () => {
    w.dressed.orientedBox([-0.135, 1.15, z + 0.01], [1, 0, 0], [0, c, s], [0, -s, c], 0.26, 0.02, 0.34);
    w.dressed.orientedBox([0.135, 1.15, z + 0.01], [1, 0, 0], [0, c, s], [0, -s, c], 0.26, 0.02, 0.34);
  });
  for (const x of [-0.72, 0.72]) {
    const b = w.bronze, cz = z + 0.1;
    b.lathe(x, cz, [[0.13, 0.12], [0.13, 0.15], [0.05, 0.2], [0.025, 0.3], [0.04, 0.34], [0.02, 0.38], [0.02, 1.3], [0.045, 1.34], [0.0001, 1.36]], 8);
    b.box(x - 0.26, 1.33, cz - 0.012, x + 0.26, 1.36, cz + 0.012);
    for (let i = 0; i < 5; i++) {
      const cx = x - 0.24 + i * 0.12, top = 1.36 + (i === 2 ? 0.08 : 0);
      if (i === 2) b.cylinder(cx, 1.36, top, cz, 0.012, 6, false);
      b.lathe(cx, cz, [[0.0001, top], [0.03, top + 0.01], [0.035, top + 0.03], [0.016, top + 0.035]], 8);
      candle(w.emissive, glows, cx, top + 0.035, cz, 0.16, 6, i * 0.53 + x, 0.22);
    }
  }
  // A globe on a bronze stand, near the window bay.
  const gx = 0.95, gz = -1.85;
  w.bronze.lathe(gx, gz, [[0.2, 0.0], [0.2, 0.03], [0.05, 0.08], [0.03, 0.3], [0.05, 0.55], [0.03, 0.62], [0.0001, 0.64]], 8);
  w.carved.with([1.0, 0.86, 0.62], 1, () => w.carved.sphere(gx, 0.92, gz, 0.26, 16, 10));
  w.bronze.at([gx, 0.92, gz], 0.6, () => w.bronze.ring(0, 0, 0, 0.29, 0.012, 32, 3));
  w.bronze.at([gx, 0.92, gz], 0.6 + Math.PI, () => w.bronze.ring(0, 0, 0, 0.29, 0.012, 32, 3));
  w.bronze.torus(gx, 0.92, gz, 0.3, 0.014, 24, 3);
}

/** Every fixed fitting in the room frame; returns its halos and flames. */
export function buildFittings(w: Writers): Glows {
  const glows = createGlows();
  for (const sign of [-1, 1]) lantern(w, glows, [sign * LIBRARY.lanterns.x, LIBRARY.lanterns.y, FACADE_Z + 0.36], [0, 0, -1], 0.36, -1, sign > 0 ? 0.7 : 0.2);
  // The corner lanterns, lit from the doors inward: the pair at the doors with the first.
  [[0, 0], [7, 0], [1, 0], [6, 1], [2, 2], [5, 3], [3, 4], [4, 5]].forEach(([corner, order]) => {
    const a = cornerAngle(corner);
    lantern(w, glows, [Math.sin(a) * LANTERN_RADIUS, 2.02, Math.cos(a) * LANTERN_RADIUS], [Math.sin(a), 0, Math.cos(a)], 0.3, order, corner * 0.41);
  });
  chandelier(w, glows);
  windowBay(w, glows);
  return glows;
}

// ---------------------------------------------------------------- the doors

/**
 * One leaf in its hinge's frame (the hinge at the origin): oak in `oak`, iron straps and bronze in `metal`. The
 * left leaf reaches +x from its hinge, the right -x. The outer face looks +z.
 */
export function buildLeaf(side: 'left' | 'right', oak: MeshWriter, metal: MeshWriter): void {
  const dir = side === 'left' ? 1 : -1, { width: W, height: H } = LIBRARY.leaf;
  const X = (a: number, b: number): [number, number] => dir > 0 ? [a, b] : [-b, -a];
  const box = (writer: MeshWriter, a: number, b: number, y0: number, y1: number, z0: number, z1: number, skip = '') => { const [x0, x1] = X(a, b); writer.box(x0, y0, z0, x1, y1, z1, skip, 0.8); };
  box(oak, 0.004, W - 0.004, 0.01, H - 0.01, -0.03, 0.03);
  const rails: [number, number][] = [[0, 0.26], [1.04, 1.24], [2.12, 2.28], [H - 0.14, H]];
  for (const face of [1, -1]) {
    const z0 = face > 0 ? 0.03 : -0.045, z1 = face > 0 ? 0.045 : -0.03;
    box(oak, 0, 0.14, 0, H, z0, z1); box(oak, W - 0.14, W, 0, H, z0, z1);
    for (const [y0, y1] of rails) box(oak, 0.14, W - 0.14, y0, y1, z0, z1);
  }
  const panels: [number, number][] = [[0.26, 1.04], [1.24, 2.12], [2.28, H - 0.14]];
  for (const [y0, y1] of panels) {
    oak.raisedPanel(dir * W / 2, (y0 + y1) / 2, 0.03, W - 0.28, y1 - y0, 0.06, 0.016);
    oak.at([0, 0, 0], Math.PI, () => oak.raisedPanel(-dir * W / 2, (y0 + y1) / 2, 0.03, W - 0.28, y1 - y0, 0.06, 0.016));
  }
  // Iron strap hinges with spear ends across the outer face, and their knuckles on the hinge line.
  metal.with([0.2, 0.19, 0.19], 1, () => {
    for (const y of [0.5, 1.62, 2.74]) {
      box(metal, 0, 0.6, y - 0.035, y + 0.035, 0.045, 0.057, 'nz');
      const tip = dir * 0.63;
      metal.orientedBox([tip, y, 0.051], [Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, Math.SQRT1_2, 0], [0, 0, 1], 0.075, 0.075, 0.012);
      metal.cylinder(0, y - 0.1, y + 0.1, 0, 0.028, 8, true);
    }
  });
  // The four powers in bronze roundels, two on each leaf, and a ring pull at the meeting stile.
  const devices = side === 'left' ? DOOR_DEVICES.slice(0, 2) : DOOR_DEVICES.slice(2);
  devices.forEach((shelf, index) => {
    const cy = index === 0 ? (2.28 + H - 0.14) / 2 : (1.24 + 2.12) / 2, cx = dir * W / 2;
    metal.ring(cx, cy, 0.046, 0.2, 0.016, 32, 4);
    metal.strokes(devicePolylines(shelf, 0.27).map((line) => line.map(([x, y]) => [x + cx, y + cy] as [number, number])), 0.046, 0.019, 0.012);
  });
  metal.stud(dir * (W - 0.1), 1.16, 0.045, 0.035, 0.02, 10);
  metal.ring(dir * (W - 0.1), 1.08, 0.06, 0.07, 0.011, 20, 3);
}

// ---------------------------------------------------------------- the desk

/** The reading desk in its own frame (x across, z toward the visitor, the floor at y = 0), `top` high. */
export function buildDesk(top: number, oak: MeshWriter, bronze: MeshWriter, emissive: MeshWriter, glows: Glows): void {
  const w = DESK.width, d = DESK.depth, tilt = DESK.tilt, c = Math.cos(tilt), s = Math.sin(tilt);
  oak.orientedBox([0, top, 0], [1, 0, 0], [0, c, s], [0, -s, c], w, 0.035, d);
  oak.box(-w / 2 + 0.03, top - 0.12, -d / 2 + 0.03, w / 2 - 0.03, top - 0.03, d / 2 - 0.05, 'ny');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lx = x * (w / 2 - 0.06), lz = z * (d / 2 - 0.07);
    oak.lathe(lx, lz, [[0.022, 0], [0.03, 0.04], [0.018, 0.12], [0.026, top * 0.45], [0.02, top * 0.6], [0.028, top - 0.12], [0.0001, top - 0.12]], 8);
  }
  // A candle in a brass stick at the back, and an hourglass.
  const cx = -w / 2 + 0.08, cz = -d / 2 + 0.07, base = top + 0.03;
  bronze.lathe(cx, cz, [[0.0001, base], [0.05, base], [0.05, base + 0.01], [0.014, base + 0.03], [0.012, base + 0.08], [0.025, base + 0.09], [0.0001, base + 0.095]], 10);
  candle(emissive, glows, cx, base + 0.095, cz, 0.1, -2, 0.9, 0.22);
  const hx = w / 2 - 0.08;
  oak.lathe(hx, cz, [[0.0001, base], [0.045, base], [0.045, base + 0.015], [0.0001, base + 0.015]], 8);
  oak.lathe(hx, cz, [[0.0001, base + 0.16], [0.045, base + 0.16], [0.045, base + 0.175], [0.0001, base + 0.175]], 8);
  bronze.with([0.9, 0.82, 0.62], 1, () => bronze.lathe(hx, cz, [[0.004, base + 0.015], [0.03, base + 0.04], [0.032, base + 0.065], [0.004, base + 0.088], [0.03, base + 0.11], [0.032, base + 0.135], [0.004, base + 0.16]], 8));
}

// ---------------------------------------------------------------- the book taken down

/**
 * The taken book at unit size in its own frame: x across its thickness (the front cover at +x/2), y up, z from
 * the spine (0) to the fore-edge (-1). UVs carry the part: x 0 still (back cover, spine, pages), 1 the front
 * cover, 2.. the turning sheets; y how far across the leaf (0 at the spine). The shader turns them.
 */
export function buildHeroBook(writer: MeshWriter, sheets = 6): void {
  const part = (from: number, id: number, across = true) => {
    for (let i = from; i < writer.vertexCount; i++) {
      writer.uvs[i * 2] = id;
      writer.uvs[i * 2 + 1] = across ? Math.min(1, Math.max(0, -writer.positions[i * 3 + 2])) : 0;
    }
  };
  let from = writer.vertexCount;
  writer.with([1, 1, 1], 1, () => {
    writer.box(-0.5, 0, -1, -0.38, 1, 0, '', 0.25);
    writer.box(-0.5, 0, 0.0, 0.5, 1, 0.04, '', 0.25);
  });
  part(from, 0, false);
  from = writer.vertexCount;
  writer.with(PAPER, 1, () => writer.box(-0.38, 0.02, -0.97, 0.36, 0.98, -0.005, '', 0.25));
  part(from, 0.5, false);
  from = writer.vertexCount;
  writer.box(0.38, 0, -1, 0.5, 1, 0, '', 0.2);
  part(from, 1);
  for (let k = 0; k < sheets; k++) {
    from = writer.vertexCount;
    writer.with(PAPER, 1, () => writer.grid([0.37 - k * 0.004, 0.025, 0], [0, 0, -1], [0, 1, 0], 0.96, 0.95, 8, 1));
    // Both faces of a sheet.
    writer.with(PAPER, 1, () => writer.grid([0.37 - k * 0.004, 0.025, -0.96], [0, 0, 1], [0, 1, 0], 0.96, 0.95, 8, 1));
    part(from, 2 + k);
  }
}

/** The desk top's frame: x across, y up the slope away from the visitor, z out of the surface. */
export function deskTopFrame(top: number): { rotation: number[]; origin: V3 } {
  const c = Math.cos(DESK.tilt), s = Math.sin(DESK.tilt);
  return { rotation: [1, 0, 0, 0, s, c, 0, -c, s], origin: [0, top + DESK.thickness / 2 * c, 0] };
}

/** The lettering cell of a labelled plate's wording: the four plates in order, then the tray plate's "put back". */
export const plateCell = (kind: (typeof PLATES)[number], back = false): number => back ? PLATES.length : PLATES.indexOf(kind);
/** The atlas rectangle a plate's lettering is drawn in (its own shape). */
export function plateRect(kind: (typeof PLATES)[number], back = false) {
  const place = platePlace(kind);
  return controlRect(plateCell(kind, back), place.w / place.h);
}

/**
 * The desk's controls in its top's frame: bronze discs with the sections' devices and names (into `dials`, which
 * stand aside while the tray is out), the labelled brass plates, and the tray's page turners (into `turners`, one
 * writer each). The tray plate's two wordings go to `trayLabel`: "Bring this shelf to the desk" (its first six
 * indices) and "Put the books back" (the next six). The hit areas are separate (see the runtime); this is only what
 * is seen.
 */
export function buildDeskControls(bronze: MeshWriter, text: MeshWriter, dials: { bronze: MeshWriter; text: MeshWriter }, trayLabel: MeshWriter, turners: { previous: MeshWriter; next: MeshWriter }): void {
  DESK_CONTROLS.forEach((control, index) => {
    const place = deskControlPlace(index);
    if (control.kind === 'section') {
      dials.bronze.stud(place.x, place.y, -0.004, place.w / 2, 0.01, 20);
      const lines = devicePolylines(control.section, place.w * 0.62).map((line) => line.map(([x, y]) => [x + place.x, y + place.y] as [number, number]));
      dials.bronze.with([1.3, 1.2, 1.0], 1, () => dials.bronze.strokes(lines, 0.006, 0.006, 0.005));
      const label = rectUv(plaqueRect(SECTIONS.indexOf(control.section)));
      // The name under the disc, as wide as the row's pitch allows (a gap to the next name), in the plaque's 4:1 cell.
      const hw = Math.min(0.056, DIAL.pitch / 2 - 0.004), y1 = place.y - place.h / 2 - 0.006, y0 = y1 - hw / 2;
      dials.text.quadUv([[place.x - hw, y0, 0.002], [place.x + hw, y0, 0.002], [place.x + hw, y1, 0.002], [place.x - hw, y1, 0.002]], label);
    } else if (control.kind === 'tray-previous' || control.kind === 'tray-next') {
      const writer = control.kind === 'tray-next' ? turners.next : turners.previous, dir = control.kind === 'tray-next' ? 1 : -1;
      const x0 = place.x - place.w / 2, x1 = place.x + place.w / 2, y0 = place.y - place.h / 2, y1 = place.y + place.h / 2;
      writer.box(x0, y0, -0.004, x1, y1, 0.012, 'nz');
      // A bright chevron pointing the way the pages go.
      writer.with([1.6, 1.4, 1.05], 1, () => writer.strokes([[[place.x - dir * 0.011, place.y + 0.019], [place.x + dir * 0.011, place.y], [place.x - dir * 0.011, place.y - 0.019]]], 0.012, 0.008, 0.006));
    } else {
      const quad = (writer: MeshWriter, back: boolean) => {
        const uv = rectUv(plateRect(control.kind, back));
        writer.quadUv([[x0, y0, 0.0065], [x1, y0, 0.0065], [x1, y1, 0.0065], [x0, y1, 0.0065]], uv);
      };
      const x0 = place.x - place.w / 2, x1 = place.x + place.w / 2, y0 = place.y - place.h / 2, y1 = place.y + place.h / 2;
      bronze.box(x0 - 0.006, y0 - 0.006, -0.004, x1 + 0.006, y1 + 0.006, 0.006, 'nz');
      if (control.kind === 'tray') { quad(trayLabel, false); quad(trayLabel, true); } else quad(text, false);
    }
  });
}

// ---------------------------------------------------------------- the tray

/**
 * The tray's trough in the desk top's frame: a low oak floor across the front of the top with a lip before the
 * spines, cheeks at both ends, and a bronze rail along the lip that carries the page's caption (drawn at run time,
 * so its quad, the lip's face, is in `caption`, UVs 0..1).
 */
export function buildTrayTrough(oak: MeshWriter, bronze: MeshWriter, caption: MeshWriter): void {
  const left = -0.318, right = 0.318, front = -0.172, back = 0.11, floor = 0.012;
  oak.box(left, front, 0, right, back, floor, 'nz', 0.6);
  oak.box(left, front, floor, right, front + 0.014, floor + 0.034, 'nz', 0.6);
  for (const x of [left, right - 0.012]) oak.box(x, front, floor, x + 0.012, back, floor + 0.07, 'nz', 0.6);
  bronze.box(left + 0.012, front - 0.002, floor + 0.034, right - 0.012, front + 0.016, floor + 0.04, 'nz');
  // The caption on the lip's face, toward the visitor (-y), a hair proud of it.
  const y = front - 0.0008;
  caption.quadUv([[left + 0.02, y, floor + 0.003], [right - 0.02, y, floor + 0.003], [right - 0.02, y, floor + 0.031], [left + 0.02, y, floor + 0.031]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
