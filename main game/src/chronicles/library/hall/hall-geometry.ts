// The hall's geometry, in metres, built on the CPU once and kept for the session (its GPU copies are released
// after every entrance). Every surface carries UVs in metres, so the archive's materials repeat once per their
// tile; oak is laid with its grain along each member's length, and each piece takes its own offset into the
// texture so no two boards repeat. Pieces of one material are merged, and repeated assemblies are instanced.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { hashOf, seeded } from "../../../../../shared/chronicles/encyclopedia/books";
import type { EncyclopediaShelf } from "../../../../../shared/chronicles/encyclopedia/types";
import { devicePath } from "../art";

export type Axis = "x" | "y" | "z";

let pieceSeed = seeded(hashOf("library-hall"));
/** Restarts the texture offsets, so the hall is the same on every build. */
export const resetPieces = (seed = "library-hall") => { pieceSeed = seeded(hashOf(seed)); };

/** Keeps position, normal and uv only, non-indexed, so any pieces can be merged. */
function clean(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(out.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") out.deleteAttribute(name);
  out.clearGroups();
  return out;
}

/** Pieces of one material as one geometry. */
export function merge(pieces: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(pieces.map(clean), false);
  if (!merged) throw new Error("hall geometry could not be merged");
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/** Moves (and turns) a piece in place. */
export function at(geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  geometry.applyMatrix4(matrix);
  return geometry;
}

/** A mirrored copy across x = 0, with its triangles turned back to face outward. */
export function mirrorX(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = clean(geometry.clone());
  const position = out.getAttribute("position") as THREE.BufferAttribute, normal = out.getAttribute("normal") as THREE.BufferAttribute, uv = out.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) { position.setX(i, -position.getX(i)); normal.setX(i, -normal.getX(i)); }
  for (let i = 0; i < position.count; i += 3) for (const attribute of [position, normal, uv]) {
    const size = attribute.itemSize;
    for (let k = 0; k < size; k++) {
      const a = attribute.array[(i + 1) * size + k];
      attribute.array[(i + 1) * size + k] = attribute.array[(i + 2) * size + k];
      attribute.array[(i + 2) * size + k] = a;
    }
  }
  return out;
}

/**
 * A box `w` by `h` by `d` centred on its origin, with UVs in metres. `grain` is the axis the texture's v
 * (the oak's grain, the ashlar's courses) runs along on the faces that show it.
 */
export function box(w: number, h: number, d: number, grain: Axis = "y"): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const ou = pieceSeed() * 7, ov = pieceSeed() * 7;
  // Faces in order +x, -x, +y, -y, +z, -z; four vertices each. Each face's u and v axes, as BoxGeometry lays them.
  const axes: [Axis, Axis][] = [["z", "y"], ["z", "y"], ["x", "z"], ["x", "z"], ["x", "y"], ["x", "y"]];
  const size: Record<Axis, number> = { x: w, y: h, z: d };
  for (let face = 0; face < 6; face++) {
    const [ua, va] = axes[face];
    const swap = ua === grain;
    for (let k = 0; k < 4; k++) {
      const i = face * 4 + k;
      const u = uv.getX(i) * size[ua], v = uv.getY(i) * size[va];
      uv.setXY(i, (swap ? v : u) + ou, (swap ? u : v) + ov);
    }
  }
  return geometry;
}

/** A box placed by its minimum and maximum corners. */
export function span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, grain: Axis = "y"): THREE.BufferGeometry {
  return at(box(x1 - x0, y1 - y0, z1 - z0, grain), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Scales a piece's UVs so a primitive whose UVs run 0..1 covers `u` by `v` metres. */
export function metres(geometry: THREE.BufferGeometry, u: number, v: number): THREE.BufferGeometry {
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const ou = pieceSeed() * 5, ov = pieceSeed() * 5;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u + ou, uv.getY(i) * v + ov);
  return geometry;
}

/** A cylinder along y with UVs in metres. */
export const rod = (radius: number, length: number, segments = 10) =>
  metres(new THREE.CylinderGeometry(radius, radius, length, segments, 1), Math.PI * 2 * radius, length);

/** A sphere with UVs in metres. */
export const ball = (radius: number, segments = 10) => metres(new THREE.SphereGeometry(radius, segments, Math.max(4, segments >> 1)), Math.PI * 2 * radius, Math.PI * radius);

/** A ring in the xy plane (facing +z) with UVs in metres. */
export const ring = (radius: number, tube: number, segments = 48) => metres(new THREE.TorusGeometry(radius, tube, 8, segments), Math.PI * 2 * radius, Math.PI * 2 * tube);

/** An extruded outline (in the xy plane, metres) of `depth` along +z, with an optional bevel. */
export function extrude(shape: THREE.Shape, depth: number, bevel = 0, bevelSize = bevel): THREE.BufferGeometry {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize, bevelSegments: bevel > 0 ? 2 : 0, curveSegments: 10 });
}

const rect = (x0: number, y0: number, x1: number, y1: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(x0, y0); shape.lineTo(x1, y0); shape.lineTo(x1, y1); shape.lineTo(x0, y1); shape.closePath();
  return shape;
};

// ---------------------------------------------------------------- a shelf's device, cast in bronze relief

const deviceCache = new Map<EncyclopediaShelf, THREE.Vector2[][]>();

/** A device's strokes as polylines, in its 24-unit square (y down), parsed by three's SVGLoader. */
function deviceStrokes(shelf: EncyclopediaShelf): THREE.Vector2[][] {
  let strokes = deviceCache.get(shelf);
  if (strokes) return strokes;
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${devicePath(shelf)}"/></svg>`);
  strokes = [];
  for (const path of data.paths) for (const sub of path.subPaths) {
    const points = sub.getPoints(10).filter((point, index, list) => index === 0 || point.distanceTo(list[index - 1]) > 1e-3);
    if (points.length > 1) strokes.push(points);
  }
  deviceCache.set(shelf, strokes);
  return strokes;
}

/**
 * The device as raised bronze: each stroke swept with a half-round section of `radius`, standing on the
 * plane z = 0 and facing +z, `size` metres across, centred on the origin. Ends are rounded.
 */
export function deviceRelief(shelf: EncyclopediaShelf, size: number, radius: number): THREE.BufferGeometry {
  const scale = size / 24, segments = 6;
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [];
  const pieces: THREE.BufferGeometry[] = [];
  for (const stroke of deviceStrokes(shelf)) {
    const points = stroke.map((p) => new THREE.Vector2((p.x - 12) * scale, (12 - p.y) * scale));
    const closed = points.length > 2 && points[0].distanceTo(points[points.length - 1]) < 1e-3;
    if (closed) points.pop();
    const count = points.length;
    const rings: { offset: THREE.Vector2; miter: number }[] = [];
    for (let i = 0; i < count; i++) {
      const prev = points[closed ? (i - 1 + count) % count : Math.max(0, i - 1)], next = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
      const here = points[i];
      const a = new THREE.Vector2().subVectors(here, prev), b = new THREE.Vector2().subVectors(next, here);
      if (a.lengthSq() < 1e-12) a.copy(b);
      if (b.lengthSq() < 1e-12) b.copy(a);
      a.normalize(); b.normalize();
      const na = new THREE.Vector2(-a.y, a.x), nb = new THREE.Vector2(-b.y, b.x);
      const offset = na.clone().add(nb);
      if (offset.lengthSq() < 1e-8) offset.copy(na);
      offset.normalize();
      rings.push({ offset, miter: Math.min(1.8, 1 / Math.max(0.3, offset.dot(na))) });
    }
    const ringPoint = (i: number, k: number) => {
      const theta = (Math.PI * k) / segments, { offset, miter } = rings[i];
      const lateral = Math.cos(theta) * radius * miter;
      return {
        p: [points[i].x + offset.x * lateral, points[i].y + offset.y * lateral, Math.sin(theta) * radius],
        n: new THREE.Vector3(offset.x * Math.cos(theta), offset.y * Math.cos(theta), Math.sin(theta)).normalize(),
      };
    };
    const last = closed ? count : count - 1;
    let along = 0;
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % count, step = points[i].distanceTo(points[j]);
      for (let k = 0; k < segments; k++) {
        const quad = [ringPoint(i, k), ringPoint(j, k), ringPoint(j, k + 1), ringPoint(i, k + 1)];
        const quv = [[along, k / segments], [along + step, k / segments], [along + step, (k + 1) / segments], [along, (k + 1) / segments]];
        for (const index of [0, 1, 2, 0, 2, 3]) {
          positions.push(...quad[index].p);
          normals.push(quad[index].n.x, quad[index].n.y, quad[index].n.z);
          uvs.push(quv[index][0] * 4, quv[index][1] * radius * 4);
        }
      }
      along += step;
    }
    if (!closed) for (const end of [points[0], points[count - 1]]) pieces.push(at(ball(radius, 8), end.x, end.y, 0));
  }
  const relief = new THREE.BufferGeometry();
  relief.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  relief.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  relief.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return merge([relief, ...pieces]);
}

// ---------------------------------------------------------------- the doors

export const DOOR = { width: 1.265, height: 4.6, thickness: 0.12 } as const;

export interface LeafParts { oak: THREE.BufferGeometry; iron: THREE.BufferGeometry; bronze: THREE.BufferGeometry; /** The medallions' darkened fields. */ patina: THREE.BufferGeometry }

/**
 * One door leaf, in its own frame: x from the hinge (0) to the meeting edge, y up from the threshold, z from
 * its back (0, the hall side) to its face. Stiles and rails, three raised and bevelled panels each side,
 * sticking mouldings, four iron strap hinges with their rivets and knuckles, a bronze ring pull on a
 * rosette, and two bronze medallions carrying the given devices in relief.
 */
export function doorLeaf(devices: readonly [EncyclopediaShelf, EncyclopediaShelf]): LeafParts {
  const { width: W, height: H, thickness: T } = DOOR;
  const oak: THREE.BufferGeometry[] = [], iron: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = [], patina: THREE.BufferGeometry[] = [];
  const hinge = 0.17, meet = 0.15;
  const rails: [number, number][] = [[0, 0.36], [1.36, 1.52], [2.98, 3.14], [4.4, H]];
  oak.push(span(0, 0, 0, hinge, H, T, "y"), span(W - meet, 0, 0, W, H, T, "y"));
  for (const [y0, y1] of rails) oak.push(span(hinge, y0, 0, W - meet, y1, T, "x"));
  const x0 = hinge, x1 = W - meet;
  const panels: [number, number][] = [[0.36, 1.36], [1.52, 2.98], [3.14, 4.4]];
  panels.forEach(([y0, y1], index) => {
    // The panel's thin field, then its raised centre on each face.
    oak.push(span(x0 - 0.01, y0 - 0.01, 0.035, x1 + 0.01, y1 + 0.01, 0.085, "y"));
    const inset = 0.105, depth = 0.02, bevel = 0.018, size = 0.07;
    for (const face of [1, -1]) {
      const raised = extrude(rect(x0 + inset, y0 + inset, x1 - inset, y1 - inset), depth, bevel, size);
      if (face === 1) at(raised, 0, 0, 0.06);
      else { raised.scale(1, 1, -1); at(raised, 0, 0, 0.06); }
      oak.push(face === 1 ? raised : flipWinding(raised));
    }
    // Sticking: a small moulding round the opening, front and back.
    const m = 0.026;
    for (const [z0, z1] of [[0.085, 0.104], [0.016, 0.035]]) {
      oak.push(span(x0, y0, z0, x1, y0 + m, z1, "x"), span(x0, y1 - m, z0, x1, y1, z1, "x"), span(x0, y0 + m, z0, x0 + m, y1 - m, z1, "y"), span(x1 - m, y0 + m, z0, x1, y1 - m, z1, "y"));
    }
    if (index > 0) {
      // A medallion: a cast disc with a rim, a ring of beads and the device standing proud.
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = 0.235, face = 0.098;
      patina.push(at(rod(r, 0.016, 40), cx, cy, face + 0.008, Math.PI / 2));
      bronze.push(at(ring(r, 0.013, 48), cx, cy, face + 0.016));
      bronze.push(at(ring(r - 0.05, 0.005, 40), cx, cy, face + 0.016));
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        bronze.push(at(ball(0.0075, 6), cx + Math.cos(a) * (r - 0.026), cy + Math.sin(a) * (r - 0.026), face + 0.016));
      }
      bronze.push(at(deviceRelief(devices[index - 1], 0.3, 0.014), cx, cy, face + 0.016));
    }
  });
  // Iron strap hinges across the rails from the hinge edge, each ending in a spear, studded with rivets.
  for (const y of [0.18, 1.44, 3.06, 4.5]) {
    const strap = new THREE.Shape();
    const length = 0.86, half = 0.036;
    strap.moveTo(-0.02, y - half);
    strap.lineTo(length - 0.1, y - half);
    strap.quadraticCurveTo(length - 0.06, y - half, length - 0.05, y - half - 0.022);
    strap.lineTo(length, y);
    strap.lineTo(length - 0.05, y + half + 0.022);
    strap.quadraticCurveTo(length - 0.06, y + half, length - 0.1, y + half);
    strap.lineTo(-0.02, y + half);
    strap.closePath();
    iron.push(at(extrude(strap, 0.006, 0.003, 0.003), 0, 0, T + 0.001));
    for (let x = 0.07; x < length - 0.12; x += 0.15) iron.push(at(ball(0.011, 8), x, y, T + 0.012));
    iron.push(at(ball(0.012, 8), length - 0.055, y, T + 0.012));
    iron.push(at(rod(0.034, 0.2, 12), -0.012, y, T - 0.03));
  }
  // The ring pull on its rosette, and a keyhole plate.
  const px = W - meet / 2, py = 2.2;
  bronze.push(at(rod(0.064, 0.018, 24), px, py, T + 0.009, Math.PI / 2));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    bronze.push(at(ball(0.018, 8), px + Math.cos(a) * 0.05, py + Math.sin(a) * 0.05, T + 0.016));
  }
  bronze.push(at(ball(0.026, 12), px, py, T + 0.024));
  const pull = ring(0.085, 0.012, 32);
  pull.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.22));
  bronze.push(at(pull, px, py - 0.09, T + 0.05));
  bronze.push(at(box(0.05, 0.12, 0.008), px, py - 0.36, T + 0.004));
  return { oak: merge(oak), iron: merge(iron), bronze: merge(bronze), patina: merge(patina) };
}

/** Reverses each triangle's winding (after a mirroring scale). */
export function flipWinding(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = clean(geometry);
  for (const name of ["position", "normal", "uv"] as const) {
    const attribute = out.getAttribute(name) as THREE.BufferAttribute, size = attribute.itemSize;
    for (let i = 0; i < attribute.count; i += 3) for (let k = 0; k < size; k++) {
      const a = attribute.array[(i + 1) * size + k];
      attribute.array[(i + 1) * size + k] = attribute.array[(i + 2) * size + k];
      attribute.array[(i + 2) * size + k] = a;
    }
  }
  return out;
}

// ---------------------------------------------------------------- lanterns

export interface LanternParts { frame: THREE.BufferGeometry; glass: THREE.BufferGeometry }

/** A six-sided lantern, its glass centred on the origin: an iron frame, a capped crown, a finial and a ring. */
export function lantern(radius = 0.17, height = 0.46): LanternParts {
  const frame: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    frame.push(at(rod(0.011, height + 0.02, 6), Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  for (const y of [-height / 2, height / 2]) frame.push(at(metres(new THREE.CylinderGeometry(radius + 0.025, radius + 0.025, 0.03, 6), 1, 0.03), 0, y, 0));
  frame.push(at(metres(new THREE.ConeGeometry(radius + 0.06, 0.2, 6), 1, 0.2), 0, height / 2 + 0.115, 0));
  frame.push(at(ball(0.03, 8), 0, height / 2 + 0.24, 0));
  frame.push(at(ring(0.05, 0.009, 16), 0, height / 2 + 0.3, 0));
  frame.push(at(metres(new THREE.ConeGeometry(radius * 0.6, 0.12, 6), 1, 0.12), 0, -height / 2 - 0.07, 0, Math.PI));
  frame.push(at(ball(0.022, 8), 0, -height / 2 - 0.15, 0));
  const glass = metres(new THREE.CylinderGeometry(radius - 0.004, radius - 0.004, height, 6, 1, false, Math.PI / 6), 1, 1);
  return { frame: merge(frame), glass: clean(glass) };
}

// ---------------------------------------------------------------- the hall's bays

export const HALL = {
  /** Half the hall's width, to the wall faces. */
  half: 4.5,
  /** The hall floor, above the ground outside (three steps). */
  floor: 0.48,
  /** The facade's front face and the hall's first rib. */
  front: 0,
  wall: 1,
  bay: 4.4,
  bays: 6,
  springing: 6.2,
  /** Bookcases: the face of the books, rows and their pitch (a pixel of the reader's bookcase is 1.25 mm). */
  caseFront: 4.05,
  caseBack: 4.48,
  plinth: 0.2,
  rows: 7,
  pitch: 0.41,
  plank: 0.022,
  /** The gallery over the lower cases: its floor, its front edge (distance from the axis) and the upper cases above it. */
  gallery: 3.2,
  galleryEdge: 3.18,
  upperBase: 3.32,
  upperRows: 5,
} as const;

/** The heights the hall's shelves stand at, lower cases then the gallery's. */
export const shelfLevels = (): number[] => [
  ...Array.from({ length: HALL.rows }, (_, r) => HALL.plinth + r * HALL.pitch),
  ...Array.from({ length: HALL.upperRows }, (_, r) => HALL.upperBase + r * HALL.pitch),
];

/** The z of rib k (k = 0 at the inside of the front wall). */
export const ribZ = (k: number) => -HALL.wall - HALL.bay * k;
export const endZ = () => ribZ(HALL.bays);

export interface BayParts { oak: THREE.BufferGeometry; oakDark: THREE.BufferGeometry; bronze: THREE.BufferGeometry; dressed: THREE.BufferGeometry }

/**
 * One side of one bay, for the left wall (the aisle toward +x), centred on z = 0, on the floor at y = 0: oak
 * bookcases in three sections on a plinth, a gallery over them on carved brackets with a turned balustrade,
 * the upper cases along the gallery with their crown, a brass ladder rail, and the cornice of dressed stone
 * at the springing. Shelves are at the reader's pitch. `gap` (local z, from and to) leaves the balustrade open there,
 * where a stair's landing meets the gallery.
 */
export function bay(gap?: readonly [number, number]): BayParts {
  const { half, caseFront, caseBack, plinth, rows, pitch, plank, bay: length, gallery, galleryEdge, upperBase, upperRows } = HALL;
  const zHalf = length / 2 - 0.3, zFull = length / 2;
  const oak: THREE.BufferGeometry[] = [], oakDark: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = [], dressed: THREE.BufferGeometry[] = [];
  const posts = [-zHalf, -zHalf / 3, zHalf / 3, zHalf];
  const cases = (base: number, count: number, crown: boolean) => {
    const top = base + count * pitch;
    oakDark.push(span(-caseBack - 0.02, base, -zHalf, -caseBack, top, zHalf, "y"));
    for (const z of posts) oak.push(span(-caseBack, base, z - 0.035, -caseFront + 0.02, top, z + 0.035, "y"));
    for (let r = 0; r <= count; r++) {
      const y = base + r * pitch;
      oak.push(span(-caseBack, y - plank, -zHalf, -caseFront, y, zHalf, "z"));
      oak.push(span(-caseFront - 0.006, y - plank - 0.012, -zHalf, -caseFront + 0.012, y + 0.004, zHalf, "z"));
    }
    if (crown) {
      oak.push(span(-caseBack, top, -zHalf - 0.04, -caseFront + 0.03, top + 0.12, zHalf + 0.04, "z"));
      oak.push(span(-caseBack, top + 0.12, -zHalf - 0.07, -caseFront + 0.07, top + 0.19, zHalf + 0.07, "z"));
      oak.push(span(-caseBack, top + 0.19, -zHalf - 0.09, -caseFront + 0.1, top + 0.23, zHalf + 0.09, "z"));
    }
    return top;
  };
  oakDark.push(span(-half, 0, -zHalf, -caseFront + 0.03, plinth - 0.02, zHalf, "z"));
  oak.push(span(-caseFront - 0.01, plinth - 0.03, -zHalf, -caseFront + 0.035, plinth, zHalf, "z"));
  const lowerTop = cases(plinth, rows, false);
  // The gallery: its floor, a fascia along its edge, brackets under it at each post.
  oak.push(span(-half, lowerTop, -zFull, -galleryEdge, gallery, zFull, "z"));
  oak.push(span(-galleryEdge - 0.05, lowerTop - 0.1, -zFull, -galleryEdge + 0.03, gallery + 0.03, zFull, "z"));
  oak.push(span(-galleryEdge - 0.06, gallery + 0.03, -zFull, -galleryEdge + 0.05, gallery + 0.07, zFull, "z"));
  for (const z of posts) {
    const bracket = new THREE.Shape();
    const reach = caseFront - galleryEdge;
    bracket.moveTo(0, 0); bracket.lineTo(reach, 0); bracket.quadraticCurveTo(reach * 0.25, -0.05, 0, -0.62); bracket.closePath();
    const piece = extrude(bracket, 0.07, 0.008, 0.006);
    piece.translate(0, 0, -0.035);
    // Drawn in x (out from the cases) and y (down): turned so x runs toward the aisle.
    oak.push(at(piece, -caseFront + 0.01, lowerTop - 0.1, z));
  }
  // The balustrade: a moulded rail on turned balusters and a bottom rail, posts at the sections.
  const railTop = gallery + 0.98;
  const runs: [number, number][] = gap ? [[-zFull, gap[0]], [gap[1], zFull]] : [[-zFull, zFull]];
  for (const [z0, z1] of runs) {
    oak.push(span(-galleryEdge - 0.04, railTop - 0.07, z0, -galleryEdge + 0.05, railTop, z1, "z"));
    oak.push(span(-galleryEdge - 0.03, gallery + 0.07, z0, -galleryEdge + 0.04, gallery + 0.13, z1, "z"));
  }
  if (gap) for (const z of gap) oak.push(span(-galleryEdge - 0.05, gallery, z - 0.05, -galleryEdge + 0.06, railTop + 0.08, z + 0.05, "y"));
  const profile = [new THREE.Vector2(0.028, 0), new THREE.Vector2(0.03, 0.05), new THREE.Vector2(0.018, 0.1), new THREE.Vector2(0.034, 0.3), new THREE.Vector2(0.036, 0.4),
    new THREE.Vector2(0.02, 0.52), new THREE.Vector2(0.016, 0.66), new THREE.Vector2(0.028, 0.72), new THREE.Vector2(0.028, 0.78)];
  for (let z = -zFull + 0.1; z < zFull - 0.05; z += 0.16) {
    if (gap && z > gap[0] - 0.04 && z < gap[1] + 0.04) continue;
    oak.push(at(metres(new THREE.LatheGeometry(profile, 8), 0.2, 0.8), -galleryEdge + 0.005, gallery + 0.13, z));
  }
  for (const z of posts) oak.push(span(-galleryEdge - 0.05, gallery, z - 0.05, -galleryEdge + 0.06, railTop + 0.08, z + 0.05, "y"));
  const upperTop = cases(upperBase, upperRows, true);
  void upperTop;
  oakDark.push(span(-half, gallery, -zHalf, -caseFront + 0.03, upperBase - 0.02, zHalf, "z"));
  // Brass ladder rail under the gallery.
  const railY = plinth + 6.3 * pitch;
  bronze.push(at(rod(0.017, zHalf * 2 + 0.1, 12), -caseFront + 0.13, railY, 0, Math.PI / 2));
  for (const z of posts) bronze.push(at(rod(0.012, 0.16, 8), -caseFront + 0.06, railY, z, 0, 0, Math.PI / 2));
  // The cornice of dressed stone along the wall, at the springing.
  dressed.push(span(-half, HALL.springing - 0.34, -length / 2, -half + 0.16, HALL.springing - 0.18, length / 2, "z"));
  dressed.push(span(-half, HALL.springing - 0.18, -length / 2, -half + 0.26, HALL.springing, length / 2, "z"));
  return { oak: merge(oak), oakDark: merge(oakDark), bronze: merge(bronze), dressed: merge(dressed) };
}

export interface ChandelierParts { iron: THREE.BufferGeometry; candles: THREE.BufferGeometry; flames: THREE.Vector3[] }

/** An iron chandelier, its centre at the origin: two rings on spokes, a stem, a drip pan, and candles in bobeches. */
export function chandelier(candles = 8, radius = 0.62): ChandelierParts {
  const iron: THREE.BufferGeometry[] = [], wax: THREE.BufferGeometry[] = [], flames: THREE.Vector3[] = [];
  iron.push(at(ring(radius, 0.022, 48), 0, 0, 0, Math.PI / 2), at(ring(radius * 0.42, 0.016, 32), 0, 0.12, 0, Math.PI / 2));
  iron.push(at(rod(0.022, 0.9, 8), 0, 0.3, 0), at(ball(0.07, 12), 0, -0.04, 0), at(metres(new THREE.ConeGeometry(0.05, 0.16, 10), 0.3, 0.16), 0, -0.18, 0, Math.PI));
  iron.push(at(ring(0.06, 0.012, 12), 0, 0.78, 0));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const spoke = rod(0.012, radius, 6);
    spoke.rotateZ(Math.PI / 2);
    spoke.rotateY(-a);
    iron.push(at(spoke, Math.cos(a) * radius / 2, 0, Math.sin(a) * radius / 2));
  }
  for (let k = 0; k < candles; k++) {
    const a = (k / candles) * Math.PI * 2;
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    iron.push(at(metres(new THREE.CylinderGeometry(0.05, 0.035, 0.025, 12), 0.3, 0.03), x, 0.03, z));
    const height = 0.13 + ((k * 37) % 5) * 0.012;
    wax.push(at(metres(new THREE.CylinderGeometry(0.019, 0.021, height, 10), 0.13, height), x, 0.045 + height / 2, z));
    flames.push(new THREE.Vector3(x, 0.045 + height + 0.035, z));
  }
  return { iron: merge(iron), candles: merge(wax), flames };
}

/** A candle's flame, about 2 cm across and 6 cm tall, its base at the origin. */
export function flame(): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(0.5, 10, 8);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), taper = y > 0 ? 1 - y * 1.2 : 1;
    position.setXYZ(i, position.getX(i) * 0.02 * taper, (y + 0.5) * 0.06 - 0.012, position.getZ(i) * 0.02 * taper);
  }
  geometry.computeVertexNormals();
  return clean(geometry);
}

/** A hanging banner, `w` by `h`, hung from its top edge at the origin, facing +x, with a soft fold. */
export function banner(w: number, h: number): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(w, h, 10, 12);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    const down = (h / 2 - y) / h;
    position.setXYZ(i, x, y - h / 2, Math.sin((x / w) * Math.PI * 3) * 0.025 * (0.3 + down) + Math.sin(down * Math.PI) * 0.03);
  }
  geometry.computeVertexNormals();
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

/** A pier and the transverse rib it carries, across the hall at z = 0, on the floor at y = 0 (dressed stone). */
export function ribAndPiers(): THREE.BufferGeometry {
  const { half, springing } = HALL;
  const pieces: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -half : half - 0.62, x1 = side < 0 ? -half + 0.62 : half;
    pieces.push(span(x0, 0, -0.32, x1, springing - 0.3, 0.32, "y"));
    // Base and impost.
    pieces.push(span(side < 0 ? -half : half - 0.72, 0, -0.38, side < 0 ? -half + 0.72 : half, 0.32, 0.38, "y"));
    pieces.push(span(side < 0 ? -half : half - 0.74, springing - 0.3, -0.4, side < 0 ? -half + 0.74 : half, springing - 0.12, 0.4, "y"));
    pieces.push(span(side < 0 ? -half : half - 0.7, springing - 0.12, -0.36, side < 0 ? -half + 0.7 : half, springing, 0.36, "y"));
  }
  pieces.push(archBand(half - 0.02, 0.34, 0.56, springing));
  pieces.push(archBand(half - 0.34, 0.06, 0.62, springing));
  return merge(pieces);
}

/**
 * A round arch band seen from inside: outer radius `radius`, `depth` deep toward its centre, `width` along z,
 * springing at y = `spring`, from one side of the hall over to the other. UVs in metres along the arc.
 */
export function archBand(radius: number, depth: number, width: number, spring: number, segments = 40): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [];
  const inner = radius - depth;
  const push = (p: number[], n: number[], uv: number[]) => { positions.push(...p); normals.push(...n); uvs.push(...uv); };
  const quad = (a: number[][], n: number[][], uv: number[][]) => { for (const index of [0, 1, 2, 0, 2, 3]) push(a[index], n[index], uv[index]); };
  for (let i = 0; i < segments; i++) {
    const t0 = (Math.PI * i) / segments, t1 = (Math.PI * (i + 1)) / segments;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    const zf = width / 2, zb = -width / 2;
    // Soffit (facing the centre).
    quad([[inner * c0, spring + inner * s0, zf], [inner * c0, spring + inner * s0, zb], [inner * c1, spring + inner * s1, zb], [inner * c1, spring + inner * s1, zf]],
      [[-c0, -s0, 0], [-c0, -s0, 0], [-c1, -s1, 0], [-c1, -s1, 0]],
      [[inner * t0, zf], [inner * t0, zb], [inner * t1, zb], [inner * t1, zf]]);
    // Both faces.
    for (const [z, nz] of [[zf, 1], [zb, -1]] as const) {
      const corners = [[inner * c0, spring + inner * s0, z], [radius * c0, spring + radius * s0, z], [radius * c1, spring + radius * s1, z], [inner * c1, spring + inner * s1, z]];
      const uv = [[inner * c0, inner * s0], [radius * c0, radius * s0], [radius * c1, radius * s1], [inner * c1, inner * s1]];
      if (nz > 0) quad(corners, corners.map(() => [0, 0, 1]), uv);
      else quad([corners[0], corners[3], corners[2], corners[1]], corners.map(() => [0, 0, -1]), [uv[0], uv[3], uv[2], uv[1]]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

/** The barrel vault from z0 to z1 (z0 > z1), seen from inside; courses run along the hall. */
export function vault(radius: number, spring: number, z0: number, z1: number, segments = 48): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [];
  for (let i = 0; i < segments; i++) {
    const t0 = (Math.PI * i) / segments, t1 = (Math.PI * (i + 1)) / segments;
    const p = (t: number, z: number) => [radius * Math.cos(t), spring + radius * Math.sin(t), z];
    const n = (t: number) => [-Math.cos(t), -Math.sin(t), 0];
    const corners = [[t0, z0], [t0, z1], [t1, z1], [t1, z0]] as const;
    for (const index of [0, 1, 2, 0, 2, 3]) {
      const [t, z] = corners[index];
      positions.push(...p(t, z));
      normals.push(...n(t));
      uvs.push(z, radius * t);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

/** A fluted pilaster shaft: `width` across, `depth` proud of the wall (from z = 0), `height` tall from y = 0. */
export function flutedShaft(width: number, depth: number, height: number, flutes = 5): THREE.BufferGeometry {
  // Drawn with the face at y = -depth, so that standing it up (y to -z) brings the face out to +z.
  const shape = new THREE.Shape();
  const half = width / 2, margin = width * 0.1, pitch = (width - margin * 2) / flutes, radius = pitch * 0.38;
  shape.moveTo(-half, 0);
  shape.lineTo(-half, -depth);
  for (let k = 0; k < flutes; k++) {
    const cx = -half + margin + pitch * (k + 0.5);
    shape.lineTo(cx - radius, -depth);
    shape.absarc(cx, -depth, radius, Math.PI, 0, false);
  }
  shape.lineTo(half, -depth);
  shape.lineTo(half, 0);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 8 });
  geometry.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  return geometry;
}

// ---------------------------------------------------------------- furniture

/** A straight oak stair of `steps` steps rising along -z from the origin (its foot, centred), `width` wide. */
export function stair(steps: number, rise: number, tread: number, width: number): { oak: THREE.BufferGeometry; bronze: THREE.BufferGeometry } {
  const oak: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = [];
  for (let k = 0; k < steps; k++) {
    oak.push(span(-width / 2, k * rise + rise - 0.04, -(k + 1) * tread - 0.02, width / 2, (k + 1) * rise, -k * tread, "x"));
    oak.push(span(-width / 2 + 0.02, k * rise, -(k + 1) * tread + 0.01, width / 2 - 0.02, k * rise + rise - 0.04, -(k + 1) * tread + 0.03, "x"));
  }
  const length = Math.hypot(steps * rise, steps * tread), angle = Math.atan2(steps * rise, steps * tread);
  for (const side of [-1, 1]) {
    const string = box(0.06, 0.3, length, "z");
    string.rotateX(angle);
    oak.push(at(string, side * (width / 2 + 0.03), (steps * rise) / 2 - 0.05, -(steps * tread) / 2));
    const rail = box(0.06, 0.07, length, "z");
    rail.rotateX(angle);
    oak.push(at(rail, side * (width / 2 + 0.03), (steps * rise) / 2 + 0.92, -(steps * tread) / 2));
    for (let k = 0; k <= steps; k += 2) oak.push(at(rod(0.016, 0.9, 6), side * (width / 2 + 0.03), k * rise + 0.5, -k * tread));
    bronze.push(at(ball(0.05, 10), side * (width / 2 + 0.03), 1.0, 0));
  }
  return { oak: merge(oak), bronze: merge(bronze) };
}

/** A lectern: a turned post on a cross foot, a sloped desk with a lip, its desk centre at the origin's height. */
export function lectern(): { oak: THREE.BufferGeometry; deskY: number; tilt: number } {
  const pieces: THREE.BufferGeometry[] = [];
  const profile = [new THREE.Vector2(0.07, 0), new THREE.Vector2(0.05, 0.08), new THREE.Vector2(0.04, 0.3), new THREE.Vector2(0.06, 0.5), new THREE.Vector2(0.035, 0.75),
    new THREE.Vector2(0.04, 0.95), new THREE.Vector2(0.06, 1.0)];
  pieces.push(metres(new THREE.LatheGeometry(profile, 12), 0.4, 1));
  pieces.push(span(-0.3, 0, -0.05, 0.3, 0.06, 0.05, "x"), span(-0.05, 0, -0.3, 0.05, 0.06, 0.3, "z"));
  const desk = box(0.62, 0.035, 0.46, "x");
  desk.rotateX(0.42);
  pieces.push(at(desk, 0, 1.12, 0));
  const lip = box(0.62, 0.05, 0.03, "x");
  pieces.push(at(lip, 0, 1.02, 0.22));
  pieces.push(span(-0.18, 0.98, -0.12, 0.18, 1.06, 0.12, "x"));
  return { oak: merge(pieces), deskY: 1.14, tilt: 0.42 };
}

/** A terrestrial-style globe on an oak stand with a brass meridian; returns the ball separately. */
export function globeStand(): { oak: THREE.BufferGeometry; bronze: THREE.BufferGeometry; ball: THREE.BufferGeometry; centre: number } {
  const oak: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = [];
  const centre = 1.0;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = rod(0.025, 0.72, 8);
    leg.rotateZ(0.32);
    leg.rotateY(-a);
    oak.push(at(leg, Math.cos(a) * 0.2, 0.36, Math.sin(a) * 0.2));
  }
  oak.push(at(ring(0.36, 0.03, 40), 0, centre - 0.02, 0, Math.PI / 2));
  oak.push(at(rod(0.03, 0.3, 10), 0, 0.62, 0));
  const meridian = ring(0.31, 0.011, 48);
  meridian.rotateZ(0.41);
  bronze.push(at(meridian, 0, centre, 0));
  const sphere = metres(new THREE.SphereGeometry(0.29, 40, 24), 1, 1);
  sphere.rotateZ(0.41);
  return { oak: merge(oak), bronze: merge(bronze), ball: at(sphere, 0, centre, 0), centre };
}

/** A candelabrum of three candles on a cast foot; flames are returned as offsets from its foot. */
export function candelabrum(): { bronze: THREE.BufferGeometry; candles: THREE.BufferGeometry; flames: THREE.Vector3[] } {
  const bronze: THREE.BufferGeometry[] = [], wax: THREE.BufferGeometry[] = [], flames: THREE.Vector3[] = [];
  bronze.push(metres(new THREE.LatheGeometry([new THREE.Vector2(0.08, 0), new THREE.Vector2(0.075, 0.02), new THREE.Vector2(0.025, 0.05), new THREE.Vector2(0.015, 0.2),
    new THREE.Vector2(0.03, 0.22), new THREE.Vector2(0.012, 0.25)], 16), 0.3, 0.25));
  const arm = new THREE.TorusGeometry(0.1, 0.009, 6, 20, Math.PI);
  bronze.push(at(metres(arm, 0.4, 0.05), 0, 0.25, 0, 0, 0, Math.PI));
  for (const x of [-0.1, 0, 0.1]) {
    const y = x === 0 ? 0.3 : 0.25;
    bronze.push(at(metres(new THREE.CylinderGeometry(0.03, 0.018, 0.02, 12), 0.2, 0.02), x, y, 0));
    wax.push(at(metres(new THREE.CylinderGeometry(0.014, 0.015, 0.14, 10), 0.1, 0.14), x, y + 0.08, 0));
    flames.push(new THREE.Vector3(x, y + 0.165, 0));
  }
  return { bronze: merge(bronze), candles: merge(wax), flames };
}

/** An hourglass: two bronze plates on three turned posts, the sand as two cones. */
export function hourglass(): { bronze: THREE.BufferGeometry; sand: THREE.BufferGeometry } {
  const bronze: THREE.BufferGeometry[] = [at(rod(0.06, 0.016, 16), 0, 0.008, 0), at(rod(0.06, 0.016, 16), 0, 0.212, 0)];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; bronze.push(at(rod(0.006, 0.2, 6), Math.cos(a) * 0.05, 0.11, Math.sin(a) * 0.05)); }
  const sand = merge([at(metres(new THREE.ConeGeometry(0.035, 0.07, 12), 0.2, 0.07), 0, 0.052, 0), at(metres(new THREE.ConeGeometry(0.03, 0.05, 12), 0.2, 0.05), 0, 0.16, 0, Math.PI)]);
  return { bronze: merge(bronze), sand };
}

/** A small bracket lantern for the piers: an iron arm and a lantern hung from it, the glass centred at (0.3, 0, 0). */
export function bracketLantern(): { iron: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const small = lantern(0.1, 0.26);
  const frame = small.frame.clone();
  frame.translate(0.3, -0.05, 0);
  const glass = small.glass.clone();
  glass.translate(0.3, -0.05, 0);
  const arm = merge([span(0, 0.18, -0.02, 0.32, 0.21, 0.02, "x"), at(rod(0.008, 0.3, 6), 0.15, 0.06, 0, 0, 0, -0.8), span(-0.02, -0.08, -0.06, 0.02, 0.24, 0.06, "y")]);
  return { iron: merge([frame, arm]), glass };
}
