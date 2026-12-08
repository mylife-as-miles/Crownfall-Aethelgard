// The hall's plan and the small arithmetic its modules share: where the floor, the doorway, the sections, the
// stair and the ladder stand, and the easing curves the entrance and the walk move by. No three.js state.
import * as THREE from "three";
import type { EncyclopediaShelf } from "../../../../../shared/chronicles/encyclopedia/types";
import { DOOR, endZ, HALL, ribZ } from "./hall-geometry";

export const FLOOR = HALL.floor;
export const EYE = 1.6;
export const OPEN = { half: 1.4, top: FLOOR + DOOR.height + 0.12 } as const;
export const PIVOT = { x: OPEN.half - 0.13, z: -0.3 } as const;
/** A pixel of the reader's bookcase, in metres: the hall's books are drawn at this scale. */
export const PIXEL = 0.00125;
/** The doors open to 98 degrees: past square, folded back into the reveals behind their pivots, clear of the view in. */
export const MAX_OPEN = THREE.MathUtils.degToRad(98);
export const bayCentre = (k: number) => ribZ(k) - HALL.bay / 2;
export const CHANDELIER_Y = 4.7;
export const ROSE_Y = 8.9;
/** Where each section stands: its bay and its side (-1 the left wall, 1 the right). */
export const SECTIONS: Readonly<Record<EncyclopediaShelf, { readonly bay: number; readonly side: -1 | 1 }>> = {
  aethelgard: { bay: 1, side: -1 }, korvenia: { bay: 1, side: 1 },
  solforiz: { bay: 2, side: -1 }, "kwind-09": { bay: 2, side: 1 },
  shared: { bay: 3, side: -1 }, sources: { bay: 3, side: 1 },
};
/** The rows that hold the catalogue's books: at eye height first, then the row below, then the one above. */
export const BOOK_ROWS = [3, 2, 4];
/** How far a hand reaches for a book or the ladder. */
export const REACH = 4.2;
/** The posts of a bay's three cases, from its centre. */
export const CASE_HALF = HALL.bay / 2 - 0.3;
export const POSTS = [-CASE_HALF, -CASE_HALF / 3, CASE_HALF / 3, CASE_HALF] as const;

/**
 * The stair to the right gallery, in the last bay: it rises along -z from its foot beside the reading bay to a
 * landing level with the gallery, where the balustrade opens onto the gallery's walk.
 */
export const STAIR = (() => {
  const steps = 14, tread = 0.24, width = 0.9;
  const x = HALL.galleryEdge - 0.5, foot = ribZ(5) + 0.3;
  const top = foot - steps * tread;
  /** The landing runs from the stair's top to the end wall's cases. */
  const landing = endZ() + 0.46 + 0.05;
  return { steps, tread, width, rise: HALL.gallery / steps, x, foot, top, landing, left: x - width / 2, right: x + width / 2 } as const;
})();

/** The rolling ladder on the left cases of the first bay: it runs on the brass rail between the bay's end posts. */
export const LADDER = (() => {
  const centre = bayCentre(0), min = centre - CASE_HALF + 0.3, max = centre + CASE_HALF - 0.3;
  return { foot: -3.25, top: -HALL.caseFront + 0.16, rail: HALL.plinth + 6.3 * HALL.pitch, half: 0.24, min, max, start: centre - 0.7 } as const;
})();

export interface Box2 { x0: number; z0: number; x1: number; z1: number }
export const box2 = (x0: number, z0: number, x1: number, z1: number): Box2 => ({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) });

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Lets the page breathe between build steps (a plain task: the archive's own frames must not starve it). */
export const yieldToBrowser = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Monotone cubic through (t, d) keys with flat ends (Fritsch and Carlson), so travel never runs back. */
export function monotone(keys: readonly [number, number][]): (t: number) => number {
  const n = keys.length;
  const secant = keys.slice(0, -1).map(([t, d], i) => (keys[i + 1][1] - d) / (keys[i + 1][0] - t));
  const slope = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = secant[i - 1], b = secant[i];
    return a * b <= 0 ? 0 : (3 * a * b) / (2 * Math.max(a, b) + Math.min(a, b));
  });
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const [t0, d0] = keys[i], [t1, d1] = keys[i + 1], h = t1 - t0, s = (t - t0) / h;
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
    return h00 * d0 + h10 * h * slope[i] + h01 * d1 + h11 * h * slope[i + 1];
  };
}

/** Scratch objects for matrix work on one thread. */
export const tmp = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(), euler: new THREE.Euler() };
