// What the visitor does in the hall: where a step may go (on the floor, up the stair and along the right
// gallery, kept off the cases, the piers, the furniture and the drop), what is under the reticle (a book, the
// ladder, the floor), a book drawn a little out under it, a book taken down (it flies to the visitor, its cover
// swings open and a few leaves turn to an illuminated page, then it resolves with its box on screen for the
// reader's book to take over) and put back, and the rolling ladder that runs along its rail when used. A second
// press while a book comes down skips to its opening; after the third book of a session the movement is shorter.
// A book asked for from the reader ("Show on the shelf") stands a little out with a warm rim; the reticle's aim
// settles on the nearest row of the catalogue's books when the visitor aims by keys or a stick.
import * as THREE from "three";
import { endZ, HALL, ribZ } from "./hall-geometry";
import { box2, clamp01, easeInOut, FLOOR, LADDER, REACH, seg, STAIR, tmp, type Box2 } from "./hall-layout";
import type { BookPlacement } from "./hall-shelves";
import { LEAVES, type HeldBook, type HeldBookLook, type HeldBookText } from "./hall-held-book";

/** Where the visitor stands: on the floor, or up the stair and on the gallery (`y` metres above the floor). */
export interface Footing { x: number; z: number; y?: number }

export type Pick =
  | { readonly kind: "book"; readonly id: string; readonly distance: number }
  | { readonly kind: "ladder"; readonly distance: number }
  /** One of the archive's unlettered volumes: there to be seen, not taken down. */
  | { readonly kind: "volume"; readonly distance: number }
  | { readonly kind: "floor"; readonly x: number; readonly z: number; readonly distance: number }
  | { readonly kind: "none" };

const RADIUS = { floor: 0.3, upper: 0.22 } as const;
/** How far the side cases keep the visitor from their books. */
const CASE_STANDOFF = 0.45;

const inCorridor = (x: number, z: number) => x > STAIR.left && x < STAIR.right && z < STAIR.foot - 0.01 && z > STAIR.top - 0.01;
const onUpper = (at: Footing) => (at.y ?? 0) > 0.001 || inCorridor(at.x, at.z);
/** The floor's height under a place on the upper level: the stair's flight, then the landing and the gallery. */
const upperHeight = (x: number, z: number) => (x < STAIR.right + 0.02 && z > STAIR.top ? HALL.gallery * clamp01((STAIR.foot - z) / (STAIR.foot - STAIR.top)) : HALL.gallery);

export interface FloorPlan {
  readonly ground: Box2[];
  readonly upper: Box2[];
  /** The ladder's box, moved as it rolls. */
  readonly ladder: Box2;
}

/** The boxes that stop a step, on the floor (furniture and the fixed parts of the hall) and above it. */
export function floorPlan(furniture: readonly Box2[]): FloorPlan {
  const end = endZ(), { half, caseFront, wall, bays, galleryEdge } = HALL;
  const ground: Box2[] = [...furniture];
  // The side cases keep the visitor in the aisle; the piers; the doors behind.
  ground.push(box2(-half - 1, end - 1, -caseFront + CASE_STANDOFF, -wall), box2(caseFront - CASE_STANDOFF, end - 1, half + 1, -wall));
  for (let k = 0; k <= bays; k++) for (const side of [-1, 1]) ground.push(box2(side * (half - 0.75), ribZ(k) - 0.4, side * half, ribZ(k) + 0.4));
  ground.push(box2(-half, -wall - 0.35, half, 2));
  // The stair's strings, entered only from its foot; the landing's posts.
  ground.push(box2(STAIR.left - 0.05, STAIR.top, STAIR.left + 0.01, STAIR.foot), box2(STAIR.right - 0.01, STAIR.top, STAIR.right + 0.05, STAIR.foot));
  ground.push(box2(STAIR.left - 0.05, STAIR.landing, galleryEdge, STAIR.top));
  const ladder = box2(LADDER.foot - 0.1, LADDER.start - 0.35, -caseFront, LADDER.start + 0.35);
  ground.push(ladder);
  // Above: the stair's flight, its landing and the right gallery's walk between the balustrade and the upper cases.
  const upper: Box2[] = [
    box2(-50, -100, STAIR.left, 100),
    box2(STAIR.right, STAIR.top, galleryEdge + 0.06, 100),
    box2(-50, -100, 50, STAIR.landing),
    box2(caseFront, -100, 50, 100),
    box2(-50, -wall - 0.05, 50, 100),
  ];
  for (let k = 0; k <= bays; k++) upper.push(box2(half - 0.62, ribZ(k) - 0.32, 50, ribZ(k) + 0.32));
  return { ground, upper, ladder };
}

/** A circle of the visitor's width, pushed out of every box it would enter; twice, to settle corners. */
function resolve(boxes: readonly Box2[], from: Footing, x: number, z: number, radius: number): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass++) for (const c of boxes) {
    const nx = Math.max(c.x0, Math.min(x, c.x1)), nz = Math.max(c.z0, Math.min(z, c.z1));
    const dx = x - nx, dz = z - nz, d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); x = nx + (dx / d) * radius; z = nz + (dz / d) * radius; }
    else { x = from.x; z = from.z; }
  }
  return { x, z };
}

/** A step from one place toward another, on whichever level the visitor stands. */
export function stepOn(plan: FloorPlan, from: Footing, to: { x: number; z: number }): Required<Footing> {
  const upper = onUpper(from);
  const next = resolve(upper ? plan.upper : plan.ground, from, to.x, to.z, upper ? RADIUS.upper : RADIUS.floor);
  // Up the stair from its foot; off it again at the foot; otherwise the level stays.
  const nowUpper = upper ? !(next.z >= STAIR.foot - 0.01 && next.x < STAIR.right) : inCorridor(next.x, next.z);
  return { ...next, y: nowUpper ? upperHeight(next.x, next.z) : 0 };
}

export interface Hands {
  /** The book under the reticle, drawn out a little (index into the articles), or -1. */
  hover(index: number): void;
  /** Takes a book down; `text` is what its first pages carry (the reader's own bookplate and title page). */
  take(id: string, text?: HeldBookText): Promise<DOMRect | null>;
  /** A second press while the book comes down: it is at once open before the eyes. False when none is coming. */
  skip(): boolean;
  putBack(): void;
  readonly holding: string | null;
  readonly heldIndex: number;
  /** Reading the book in the hands: it comes nearer, its page as tall as most of the view; false lets it back. */
  near(on: boolean): void;
  /** A book asked for from the reader: drawn 3 cm out with a warm rim that pulses (or holds still), until cleared. */
  find(index: number, pulse: boolean): void;
  readonly found: number;
  /** Rolls the ladder to the far end of its rail; false while it is rolling. */
  useLadder(): boolean;
  readonly ladderMoving: boolean;
  /** Each frame: the book's flight and opening, the ladder's roll, the found book's rim. */
  update(now: number): void;
}

export interface HandsInputs {
  readonly camera: THREE.PerspectiveCamera;
  readonly size: () => { width: number; height: number };
  readonly articles: THREE.InstancedMesh;
  readonly books: readonly BookPlacement[];
  readonly ids: readonly string[];
  readonly held: HeldBook;
  readonly look: (book: BookPlacement, index: number) => HeldBookLook;
  readonly ladder: THREE.Object3D;
  readonly plan: FloorPlan;
  readonly reducedMotion: boolean;
}

const TIMES = { flight: 760, coverFrom: 640, coverTo: 1240, leafFrom: 900, leafStep: 125, leafLength: 520, ready: 1850, back: 1300 } as const;
/** After the third book of a session the same movement plays in about 1.1 s. */
const SHORT_AFTER = 3, SHORT = 1100 / TIMES.ready;
/** Books taken down this session (the page's life), across halls built again. */
let takenThisSession = 0;
/** The found book's rim: about 2700 K, a pulse of 1.2 s, twice, then a steady glow. */
const RIM = { color: new THREE.Color(1.2, 0.62, 0.24), period: 1200, pulses: 2, still: 0.7 } as const;

export function createHands(input: HandsInputs): Hands {
  const { camera, articles, books, held } = input;
  let hovered = -1;
  let found = -1, foundAt = 0, foundPulse = true;
  let holding: { id: string; index: number; start: number; pace: number; from: THREE.Matrix4; back: boolean; skipped?: boolean; resolve: ((rect: DOMRect | null) => void) | null; done: boolean } | null = null;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const outward = new THREE.Vector3(), out = new THREE.Matrix4();
  const ladder = { z: LADDER.start, from: LADDER.start, to: LADDER.start, start: 0, moving: false };
  // The rim: the far faces of a box a few millimetres larger than the book, added on top, so only its edge shows.
  const rimMaterial = new THREE.MeshBasicMaterial({ color: RIM.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), rimMaterial);
  rim.visible = false;
  rim.matrixAutoUpdate = false;
  rim.renderOrder = 6;
  rim.frustumCulled = false;
  articles.add(rim);

  /** A book's matrix where it stands: out a little under the reticle (4 cm) or when found (3 cm), hidden while held. */
  function standing(index: number): THREE.Matrix4 {
    const rest = books[index].matrix;
    if (index === holding?.index) return zero;
    const pull = index === hovered ? 0.04 : index === found ? 0.03 : 0;
    if (!pull) return rest;
    outward.set(1, 0, 0).applyQuaternion(tmp.quaternion.setFromRotationMatrix(rest)).multiplyScalar(pull);
    return out.copy(rest).premultiply(new THREE.Matrix4().makeTranslation(outward.x, outward.y, outward.z));
  }
  const restore = (index: number) => { if (index >= 0) { articles.setMatrixAt(index, standing(index)); articles.instanceMatrix.needsUpdate = true; } };

  function hover(index: number) {
    if (hovered === index) return;
    const was = hovered;
    hovered = index;
    restore(was);
    restore(index);
  }

  function placeRim() {
    if (found < 0 || found === holding?.index) { rim.visible = false; return; }
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    standing(found).decompose(p, q, s);
    rim.matrix.compose(p, q, s.addScalar(0.014));
    rim.matrixWorldNeedsUpdate = true;
    rim.visible = true;
  }

  const fp = new THREE.Vector3(), fq = new THREE.Quaternion(), fs = new THREE.Vector3();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.2);
  const X_AXIS = new THREE.Vector3(1, 0, 0), readTilt = new THREE.Quaternion();
  /** Reading: the book drawn nearer over 450 ms (at once with reduced motion), and let back as it is put away. */
  const reading = { on: false, from: 0, to: 0, start: 0 };
  const nearness = (now: number) => {
    const t = input.reducedMotion ? 1 : clamp01((now - reading.start) / 450);
    return reading.from + (reading.to - reading.from) * easeInOut(t);
  };
  /** Where the book rests before the eyes, its spread centred as it opens: about where the reader's book will stand;
   * read, near enough that a page fills about four fifths of the view's height. */
  function rest(open: number, position: THREE.Vector3, quaternion: THREE.Quaternion) {
    // Read, the book faces the eyes squarely (its tilt let go), so its pages stand flat to the screen.
    const near = nearness(performance.now());
    quaternion.copy(camera.quaternion).multiply(near > 0 ? readTilt.setFromAxisAngle(X_AXIS, -0.2 * (1 - near)) : tilt);
    const close = held.height / (1.6 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const distance = 0.68 + (Math.max(camera.near * 2, close) - 0.68) * near;
    position.set(held.width * 0.5 * open, -0.02 * (distance / 0.68), -distance).applyQuaternion(camera.quaternion).add(camera.position);
  }
  const at = { p: new THREE.Vector3(), q: new THREE.Quaternion(), tp: new THREE.Vector3(), tq: new THREE.Quaternion() };
  const leaves = new Array<number>(LEAVES).fill(0);

  /** The spread's box on screen, in CSS pixels of the host. */
  function spreadBox(): DOMRect {
    held.group.updateMatrixWorld(true);
    const { width, height } = input.size();
    const xs: number[] = [], ys: number[] = [];
    for (const corner of held.spread()) {
      const p = corner.applyMatrix4(held.group.matrixWorld).project(camera);
      xs.push((p.x * 0.5 + 0.5) * width); ys.push((0.5 - p.y * 0.5) * height);
    }
    return new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  }

  function animateBook(now: number) {
    if (!holding) return;
    // A capture can hold the book's opening at a moment (milliseconds), as data-hold holds the entrance.
    const heldAt = (globalThis as { __hallHoldTake?: number }).__hallHoldTake;
    // The movement's own clock: a shorter take runs the same keys faster.
    const ms = input.reducedMotion ? (holding.back ? TIMES.back : TIMES.ready) : holding.skipped && !holding.back ? TIMES.ready
      : !holding.back && typeof heldAt === "number" ? heldAt : (now - holding.start) / holding.pace;
    holding.from.decompose(fp, fq, fs);
    fq.multiply(turn);
    let flight: number, cover: number;
    if (!holding.back) {
      flight = easeInOut(seg(ms, 0, TIMES.flight));
      cover = easeInOut(seg(ms, TIMES.coverFrom, TIMES.coverTo));
      for (let i = 0; i < LEAVES; i++) leaves[i] = seg(ms, TIMES.leafFrom + i * TIMES.leafStep, TIMES.leafFrom + i * TIMES.leafStep + TIMES.leafLength);
    } else {
      for (let i = 0; i < LEAVES; i++) leaves[i] = 1 - seg(ms, (LEAVES - 1 - i) * 60, (LEAVES - 1 - i) * 60 + 320);
      cover = 1 - easeInOut(seg(ms, 260, 720));
      flight = 1 - easeInOut(seg(ms, 640, TIMES.back));
    }
    rest(cover, at.tp, at.tq);
    at.p.copy(fp).lerp(at.tp, flight);
    at.p.y += Math.sin(Math.PI * flight) * 0.05;
    at.q.copy(fq).slerp(at.tq, flight);
    held.group.position.copy(at.p);
    held.group.quaternion.copy(at.q);
    held.pose(cover, leaves);
    if (holding.done) return;
    if (!holding.back && ms >= TIMES.ready) {
      holding.done = true;
      holding.resolve?.(spreadBox());
      holding.resolve = null;
    } else if (holding.back && ms >= TIMES.back) {
      const index = holding.index;
      held.group.visible = false;
      holding = null;
      restore(index);
      placeRim();
    }
  }

  function rollLadder(now: number) {
    if (!ladder.moving) return;
    const distance = Math.abs(ladder.to - ladder.from);
    const t = input.reducedMotion ? 1 : clamp01((now - ladder.start) / (Math.max(0.4, distance / 1.1) * 1000));
    ladder.z = ladder.from + (ladder.to - ladder.from) * easeInOut(t);
    input.ladder.position.z = ladder.z;
    input.ladder.updateMatrixWorld(true);
    Object.assign(input.plan.ladder, box2(LADDER.foot - 0.1, ladder.z - 0.35, -HALL.caseFront, ladder.z + 0.35));
    if (t >= 1) ladder.moving = false;
  }

  function glowRim(now: number) {
    if (!rim.visible) return;
    const t = now - foundAt;
    // Two warm pulses, then a steady glow; with reduced motion only the steady glow.
    rimMaterial.opacity = !foundPulse || t > RIM.period * RIM.pulses ? RIM.still : 0.3 + 0.7 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / RIM.period));
  }

  return {
    hover,
    take(id, text) {
      const index = input.ids.indexOf(id);
      if (index < 0) return Promise.resolve(null);
      const was = holding?.index ?? -1;
      holding = null;
      restore(was);
      hover(-1);
      if (index === found) { found = -1; rim.visible = false; }
      const book = books[index];
      held.dress({ ...input.look(book, index), text });
      Object.assign(reading, { on: false, from: 0, to: 0, start: 0 });
      held.group.visible = true;
      takenThisSession++;
      const pace = takenThisSession > SHORT_AFTER ? SHORT : 1;
      return new Promise<DOMRect | null>((resolveRect) => {
        holding = { id, index, start: performance.now(), pace, from: book.matrix.clone(), back: false, resolve: resolveRect, done: false };
        restore(index);
        animateBook(performance.now());
      });
    },
    skip() {
      if (!holding || holding.back || holding.done) return false;
      holding.skipped = true;
      return true;
    },
    putBack() {
      if (!holding || holding.back) return;
      holding.resolve?.(null);
      // The pages close back to the title page as the book goes, and it is let back from near the eyes.
      held.read(null);
      this.near(false);
      holding = { ...holding, start: performance.now(), pace: 1, back: true, done: false, resolve: null };
    },
    get holding() { return holding && !holding.back ? holding.id : null; },
    get heldIndex() { return holding?.index ?? -1; },
    near(on) {
      if (reading.on === on) return;
      const now = performance.now();
      reading.from = nearness(now);
      reading.to = on ? 1 : 0;
      reading.start = now;
      reading.on = on;
    },
    find(index, pulse) {
      const was = found;
      found = index;
      foundAt = performance.now();
      foundPulse = pulse && !input.reducedMotion;
      restore(was);
      restore(index);
      placeRim();
      glowRim(foundAt);
    },
    get found() { return found; },
    useLadder() {
      if (ladder.moving) return false;
      ladder.from = ladder.z;
      ladder.to = Math.abs(ladder.z - LADDER.min) < Math.abs(ladder.z - LADDER.max) ? LADDER.max : LADDER.min;
      ladder.start = performance.now();
      ladder.moving = true;
      return true;
    },
    get ladderMoving() { return ladder.moving; },
    update(now) {
      held.tick(now);
      animateBook(now);
      rollLadder(now);
      if (found >= 0 && found === hovered) placeRim();
      glowRim(now);
    },
  };
}

/**
 * Where to stand to read a book: as far from its case as `stand` (the section's own standing place) and at the same
 * angle to it, moved along the case so the reticle falls on the book's spine; looking straight at it (the eye `eye`
 * metres above the ground).
 */
export function poseFor(spine: THREE.Vector3, stand: { x: number; z: number; yaw: number; pitch: number }, eye: number): { x: number; z: number; yaw: number; pitch: number; y: number } {
  const across = Math.max(0.3, Math.abs(spine.x - stand.x)), side = Math.sign(spine.x - stand.x) || 1;
  // The section's standing place may look at its case a little off square: keep that angle (within 25 degrees).
  const square = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  const off = Math.max(-0.44, Math.min(0.44, Math.atan2(Math.sin(stand.yaw - square), Math.cos(stand.yaw - square))));
  const z = spine.z + side * across * Math.tan(off);
  const dx = spine.x - stand.x, dz = spine.z - z;
  return { x: stand.x, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(spine.y - eye, Math.hypot(dx, dz)), y: 0 };
}

/** The aim assist's reach: a row of the catalogue's books within about 4 degrees of the reticle's pitch. */
const ROW_ASSIST = THREE.MathUtils.degToRad(4);
const ROW_SPREAD = THREE.MathUtils.degToRad(2.5);
const ROW_BEARING = THREE.MathUtils.degToRad(14);
const tmpRow = new THREE.Vector3();

/**
 * The pitch of the row of books nearest the reticle (from `eye`, looking along `yaw` at `pitch`), when one lies
 * within about 4 degrees of it and within reach: the mean of that row's spines, so it settles on the row rather
 * than on each book's height. Null when none does.
 */
export function rowPitch(eye: THREE.Vector3, yaw: number, pitch: number, spines: Iterable<THREE.Vector3>): number | null {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const angles: number[] = [];
  for (const spine of spines) {
    tmpRow.subVectors(spine, eye);
    const along = tmpRow.x * fx + tmpRow.z * fz;
    if (along < 0.3 || along > REACH) continue;
    const lateral = Math.abs(tmpRow.x * fz - tmpRow.z * fx);
    if (Math.atan2(lateral, along) > ROW_BEARING) continue;
    angles.push(Math.atan2(tmpRow.y, Math.hypot(tmpRow.x, tmpRow.z)));
  }
  if (!angles.length) return null;
  let nearest = angles[0];
  for (const angle of angles) if (Math.abs(angle - pitch) < Math.abs(nearest - pitch)) nearest = angle;
  const row = angles.filter((angle) => Math.abs(angle - nearest) < ROW_SPREAD);
  const mean = row.reduce((sum, angle) => sum + angle, 0) / row.length;
  return Math.abs(mean - pitch) <= ROW_ASSIST ? mean : null;
}

/** What is under a point of the view: a book within reach, the ladder, or the floor of the level the visitor is on. */
export function pickAt(raycaster: THREE.Raycaster, camera: THREE.Camera, ndc: THREE.Vector2, targets: { articles: THREE.InstancedMesh; volumes?: THREE.InstancedMesh; ids: readonly string[]; heldIndex: number; ladder: THREE.Object3D; level: number }): Pick {
  raycaster.setFromCamera(ndc, camera);
  raycaster.far = REACH;
  const hit = raycaster.intersectObject(targets.articles, false).find((h) => h.instanceId !== undefined && h.instanceId !== targets.heldIndex);
  const rung = raycaster.intersectObject(targets.ladder, true)[0];
  // The archive's volumes stand nearer only where the reticle is not on one of the catalogue's books.
  const volume = targets.volumes ? raycaster.intersectObject(targets.volumes, false)[0] : undefined;
  const nearest = Math.min(hit?.distance ?? Infinity, rung?.distance ?? Infinity);
  if (volume && volume.distance < nearest - 0.005) return { kind: "volume", distance: volume.distance };
  if (hit && hit.instanceId !== undefined && (!rung || hit.distance <= rung.distance)) return { kind: "book", id: targets.ids[hit.instanceId], distance: hit.distance };
  if (rung) return { kind: "ladder", distance: rung.distance };
  const ray = raycaster.ray;
  if (ray.direction.y < -0.02) {
    const d = (FLOOR + targets.level - ray.origin.y) / ray.direction.y;
    if (d > 0 && d < 16) {
      const point = ray.at(d, new THREE.Vector3());
      return { kind: "floor", x: point.x, z: point.z, distance: d };
    }
  }
  return { kind: "none" };
}
