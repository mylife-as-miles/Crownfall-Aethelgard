// The four powers' devices for the library's bronze door roundels: the shelf devices drawn by the desktop
// library (main game/src/chronicles/library/art.ts, `devicePath`), copied here because each app keeps its own
// sources (AGENTS.md); immersive-library-entrance.test.ts fails if the copies drift. Pure: the SVG path is
// flattened to polylines in metres, which the geometry stage extrudes as raised bronze strokes.
import type { EncyclopediaShelf } from '../../../../shared/chronicles/encyclopedia/types';

/** One device per shelf on a 24-unit square, stroked 1.5 units wide with round joins (as art.ts draws them). */
export const DEVICE_PATHS: Readonly<Record<EncyclopediaShelf, string>> = Object.freeze({
  aethelgard: 'M4.6 17.4h14.8M5 17.4L4 8.2l4.4 3.6L12 5.6l3.6 6.2L20 8.2l-1 9.2M12 13.2c-1 1.4-1.4 2.2-1.4 2.8a1.4 1.4 0 002.8 0c0-.6-.4-1.4-1.4-2.8',
  korvenia: 'M12 3.8v1.8M7.3 16.4c0-6.2 1.6-9.4 4.7-9.4s4.7 3.2 4.7 9.4zM5.6 16.4h12.8M10.4 18.6a1.7 1.7 0 003.2 0',
  solforiz: 'M3.6 15.6h16.8M7.4 15.6a4.6 4.6 0 019.2 0M12 6.4v2M6.8 8.6l1.4 1.4M17.2 8.6l-1.4 1.4M4.8 12.6h1.8M17.4 12.6h1.8M6.4 18.4h11.2M9 20.6h6',
  'kwind-09': 'M12 3.8l7.1 4.1v8.2L12 20.2l-7.1-4.1V7.9zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6M12 3.8v5.4M12 14.8v5.4',
  shared: 'M10.6 4.2a8 8 0 00-.4 15.6M13.4 4.2a8 8 0 01.4 15.6M10.6 4.2l1.6 3.4-1.4 2.6 1.6 3.2-1.2 2.8 1 3.6',
  sources: 'M7 4.8h10.4a1.9 1.9 0 010 3.8H9M7 4.8a1.9 1.9 0 00-1.9 1.9v10.6a1.9 1.9 0 001.9 1.9h10M7 4.8a1.9 1.9 0 011.9 1.9v12.6M12.2 11.6h4.4M12.2 14.6h4.4',
});

/** The four powers, in the order their devices stand on the doors: left leaf top and bottom, then right. */
export const DOOR_DEVICES: readonly EncyclopediaShelf[] = ['aethelgard', 'solforiz', 'korvenia', 'kwind-09'];

/** The stroke width of a device, in its 24-unit square. */
export const DEVICE_STROKE = 1.5;

type Point = [number, number];

/** Splits an SVG path into commands and numbers; arc flags are single digits, as in `a1.4 1.4 0 002.8 0`. */
function tokens(path: string): (string | number)[] {
  const out: (string | number)[] = [];
  let index = 0, command = '', argument = 0;
  const arcFlag = () => command.toLowerCase() === 'a' && (argument % 7 === 3 || argument % 7 === 4);
  while (index < path.length) {
    const char = path[index];
    if (/[a-zA-Z]/u.test(char)) { out.push(char); command = char; argument = 0; index++; continue; }
    if (/[\s,]/u.test(char)) { index++; continue; }
    if (arcFlag()) { out.push(Number(char)); argument++; index++; continue; }
    const match = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iu.exec(path.slice(index));
    if (!match) throw new Error(`Unreadable path at ${index}: ${path}`);
    out.push(Number(match[0])); argument++; index += match[0].length;
  }
  return out;
}

const ARGUMENTS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** The SVG arc from `from` to `to` (endpoint parameters), as points after `from`. */
function arcPoints(from: Point, rx: number, ry: number, angle: number, large: number, sweep: number, to: Point, steps: number): Point[] {
  if (rx === 0 || ry === 0) return [to];
  const phi = (angle * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (from[0] - to[0]) / 2, dy = (from[1] - to[1]) / 2;
  const x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (factor * rx * y1) / ry, cy1 = (-factor * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2, cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
  const angleOf = (ux: number, uy: number, vx: number, vy: number) => {
    const value = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return value;
  };
  const start = angleOf(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angleOf((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) delta -= Math.PI * 2;
  if (sweep && delta < 0) delta += Math.PI * 2;
  const count = Math.max(2, Math.ceil((steps * Math.abs(delta)) / Math.PI));
  const points: Point[] = [];
  for (let step = 1; step <= count; step++) {
    const theta = start + (delta * step) / count;
    const ex = rx * Math.cos(theta), ey = ry * Math.sin(theta);
    points.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
  points[points.length - 1] = [to[0], to[1]];
  return points;
}

/** An SVG path (M, L, H, V, C, S, A, Z, absolute or relative) as polylines in its own units. */
export function flattenPath(path: string, curveSteps = 6): Point[][] {
  const list = tokens(path), lines: Point[][] = [];
  let line: Point[] = [], current: Point = [0, 0], start: Point = [0, 0], control: Point | null = null;
  let index = 0, command = '';
  const next = () => list[index++] as number;
  const begin = (point: Point) => { if (line.length > 1) lines.push(line); line = [point]; start = point; };
  while (index < list.length) {
    if (typeof list[index] === 'string') command = list[index++] as string;
    const lower = command.toLowerCase(), relative = command !== command.toUpperCase();
    const base = (x: number, y: number): Point => relative ? [current[0] + x, current[1] + y] : [x, y];
    if (lower === 'z') { line.push([start[0], start[1]]); current = start; lines.push(line); line = []; control = null; continue; }
    if (index >= list.length || typeof list[index] === 'string') throw new Error(`Missing arguments for ${command}`);
    if (lower === 'm') { current = base(next(), next()); begin(current); command = relative ? 'l' : 'L'; control = null; continue; }
    if (lower === 'l') { current = base(next(), next()); line.push(current); control = null; continue; }
    if (lower === 'h') { const x = next(); current = [relative ? current[0] + x : x, current[1]]; line.push(current); control = null; continue; }
    if (lower === 'v') { const y = next(); current = [current[0], relative ? current[1] + y : y]; line.push(current); control = null; continue; }
    if (lower === 'c' || lower === 's') {
      const c1: Point = lower === 'c' ? base(next(), next()) : control ? [2 * current[0] - control[0], 2 * current[1] - control[1]] : current;
      const c2 = base(next(), next()), end = base(next(), next());
      for (let step = 1; step <= curveSteps; step++) {
        const t = step / curveSteps, u = 1 - t;
        line.push([
          u * u * u * current[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
          u * u * u * current[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
        ]);
      }
      control = c2; current = end; continue;
    }
    if (lower === 'a') {
      const rx = next(), ry = next(), angle = next(), large = next(), sweep = next(), end = base(next(), next());
      line.push(...arcPoints(current, rx, ry, angle, large, sweep, end, curveSteps));
      current = end; control = null; continue;
    }
    throw new Error(`Unsupported path command ${command} (${ARGUMENTS[lower] ?? '?'} arguments)`);
  }
  if (line.length > 1) lines.push(line);
  return lines;
}

/** A device's strokes as polylines in metres, centred on its square, x right and y up, `size` metres across. */
export function devicePolylines(shelf: EncyclopediaShelf, size: number): [number, number][][] {
  const scale = size / 24;
  return flattenPath(DEVICE_PATHS[shelf]).map((line) => line.map(([x, y]) => [(x - 12) * scale, (12 - y) * scale] as [number, number]));
}
