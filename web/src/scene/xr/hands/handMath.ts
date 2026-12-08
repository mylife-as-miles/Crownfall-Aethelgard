/**
 * The pure maths of hand play in the headset (xrHands.ts draws and wires it): how closed a pinch is, which way a palm
 * faces, which square a hand is over without flickering at the borders, the placement arc and where a carried figure
 * snaps. No three.js here, so it is tested on its own (handMath.test.ts); every function writes into an object it is
 * given, so the frame loop allocates nothing.
 */

export interface Vec3 { x: number; y: number; z: number }

export function vec3(x = 0, y = 0, z = 0): Vec3 { return { x, y, z }; }

/** Fingertip spacing (metres, the player's own) at which a pinch reads as fully closed and as fully open. */
export const PINCH_SPAN = { closed: 0.012, open: 0.075 } as const;

/**
 * How closed a pinch is, 0 (thumb and index well apart) to 1 (touching), from the distance between the two tips in the
 * player's own metres. Eased, so the ring that shows it closes quickly over the last centimetres, where the pinch lands.
 */
export function pinchStrength(distance: number, span: { closed: number; open: number } = PINCH_SPAN): number {
  if (!Number.isFinite(distance)) return 0;
  const t = 1 - (distance - span.closed) / (span.open - span.closed);
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

/**
 * A switch with hysteresis: on once the value reaches `on`, off again only once it falls to `off` (off < on). Used for
 * the pinch the ring shows as about to land, and for every other "near" in the hands.
 */
export class Latch {
  value = false;
  constructor(private readonly on: number, private readonly off: number) {
    if (!(off < on)) throw new Error("Latch needs off < on");
  }
  update(level: number): boolean {
    if (this.value) { if (level <= this.off) this.value = false; }
    else if (level >= this.on) this.value = true;
    return this.value;
  }
  reset(): void { this.value = false; }
}

/** Frame-rate independent approach of `current` to `target` (rate per second). */
export function damp(current: number, target: number, rate: number, dt: number): number {
  return target + (current - target) * Math.exp(-rate * Math.max(0, dt));
}

export function dampVec(out: Vec3, target: Vec3, rate: number, dt: number): Vec3 {
  const k = Math.exp(-rate * Math.max(0, dt));
  out.x = target.x + (out.x - target.x) * k;
  out.y = target.y + (out.y - target.y) * k;
  out.z = target.z + (out.z - target.z) * k;
  return out;
}

function normalize(out: Vec3): Vec3 {
  const length = Math.hypot(out.x, out.y, out.z);
  if (length > 1e-9) { out.x /= length; out.y /= length; out.z /= length; }
  else { out.x = 0; out.y = 0; out.z = 0; }
  return out;
}

/**
 * The way a palm faces (out of the palm, unit length), from the wrist and the index and little finger knuckles
 * (WebXR's phalanx-proximal joints; the metacarpal joints sit too close to the wrist), by position alone so it does not
 * depend on how a runtime orients its joints. On a left hand the index lies on the
 * right of the little finger when the palm faces down, on a right hand on its left: the cross product's sign follows.
 */
export function palmNormal(wrist: Vec3, indexBase: Vec3, littleBase: Vec3, handedness: "left" | "right", out: Vec3): Vec3 {
  const ax = indexBase.x - wrist.x, ay = indexBase.y - wrist.y, az = indexBase.z - wrist.z;
  const bx = littleBase.x - wrist.x, by = littleBase.y - wrist.y, bz = littleBase.z - wrist.z;
  // a x b points out of the back of a left hand and out of the palm of a right one.
  const sign = handedness === "left" ? -1 : 1;
  out.x = sign * (ay * bz - az * by);
  out.y = sign * (az * bx - ax * bz);
  out.z = sign * (ax * by - ay * bx);
  return normalize(out);
}

/** How squarely a palm at `centre` facing `normal` faces a head at `head`: the cosine of the angle, -1 to 1. */
export function facing(centre: Vec3, normal: Vec3, head: Vec3): number {
  const dx = head.x - centre.x, dy = head.y - centre.y, dz = head.z - centre.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-6) return 0;
  return (normal.x * dx + normal.y * dy + normal.z * dz) / length;
}

/**
 * When a palm turned to the face opens the hand menu: it has faced the head at least `open` (cosine) for `dwell`
 * seconds, and it closes once it has turned away below `close` for `grace` seconds (or at once when the hand is lost
 * or no longer eligible: too far away, pinching). Nothing flickers on a palm held at the edge.
 */
export const PALM_FACING = { open: 0.72, close: 0.55, dwell: 0.28, grace: 0.18, reach: 0.75 } as const;

export class PalmFacingGate {
  open = false;
  private held = 0;
  constructor(private readonly config: { open: number; close: number; dwell: number; grace: number } = PALM_FACING) {}
  /** `cosine` from {@link facing}; `eligible` false (hand lost, pinching, out of reach) shuts the menu at once. */
  update(cosine: number, eligible: boolean, dt: number): boolean {
    if (!eligible) { this.open = false; this.held = 0; return false; }
    if (!this.open) {
      this.held = cosine >= this.config.open ? this.held + dt : 0;
      if (this.held >= this.config.dwell) { this.open = true; this.held = 0; }
    } else {
      this.held = cosine <= this.config.close ? this.held + dt : 0;
      if (this.held >= this.config.grace) { this.open = false; this.held = 0; }
    }
    return this.open;
  }
  reset(): void { this.open = false; this.held = 0; }
}

const FILES = "abcdefgh";

/** The board's own square layout (board.ts squareToWorld / worldToSquare), for a tile of `tile` metres. */
export function squareIndex(x: number, z: number, tile: number): { file: number; rank: number } | null {
  const file = Math.round(x / tile + 3.5);
  const rank = Math.round(3.5 - z / tile) + 1;
  if (file < 0 || file > 7 || rank < 1 || rank > 8) return null;
  return { file, rank };
}

export function squareName(file: number, rank: number): string { return `${FILES[file]}${rank}`; }

/** The centre of a square, x and z in board space. */
export function squareCentre(square: string, tile: number, out: Vec3, y = 0): Vec3 {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]);
  out.x = (file - 3.5) * tile;
  out.y = y;
  out.z = (3.5 - (rank - 1)) * tile;
  return out;
}

const centreScratch = vec3();

/**
 * The square under a hand, held at its borders: the square already lit stays lit until the hand is `margin` (a share
 * of a tile) past its edge, so a hand resting on a border never makes two squares and two figures blink in turn.
 * Off the board's edge the same margin holds the last square.
 */
export function stickySquare(current: string | null, x: number, z: number, tile: number, margin = 0.18): string | null {
  if (current) {
    squareCentre(current, tile, centreScratch);
    const reach = tile * (0.5 + margin);
    if (Math.abs(x - centreScratch.x) <= reach && Math.abs(z - centreScratch.z) <= reach) return current;
  }
  const index = squareIndex(x, z, tile);
  return index ? squareName(index.file, index.rank) : null;
}

/**
 * Whether a hand is near enough the board to reach a figure: within [low, high] of the board's top (board metres)
 * to come in, and only past `margin` beyond either bound to go out again.
 */
export class NearBand {
  near = false;
  constructor(private readonly low: number, private readonly high: number, private readonly margin: number) {}
  update(height: number): boolean {
    if (this.near) { if (height < this.low - this.margin || height > this.high + this.margin) this.near = false; }
    else if (height >= this.low && height <= this.high) this.near = true;
    return this.near;
  }
  reset(): void { this.near = false; }
}

/**
 * The placement arc: a quadratic curve from the square a figure leaves to where it would land, rising to `apex` above
 * the higher end. Returns the control point; the curve's highest point lies `apex` above its ends' mean height.
 */
export function arcControl(from: Vec3, to: Vec3, apex: number, out: Vec3): Vec3 {
  out.x = (from.x + to.x) * 0.5;
  out.z = (from.z + to.z) * 0.5;
  // A quadratic Bezier peaks at half its control point's height above the chord.
  out.y = (from.y + to.y) * 0.5 + 2 * apex;
  return out;
}

/** How high the arc rises for a jump of `distance` (board metres): a short step stays low, a long one bows. */
export function arcApex(distance: number, tile: number): number {
  const apex = 0.35 * tile + 0.32 * distance;
  return Math.min(Math.max(apex, 0.45 * tile), 3.2 * tile);
}

export function bezier(p0: Vec3, p1: Vec3, p2: Vec3, t: number, out: Vec3): Vec3 {
  const u = 1 - t;
  out.x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
  out.y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
  out.z = u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z;
  return out;
}

export function bezierTangent(p0: Vec3, p1: Vec3, p2: Vec3, t: number, out: Vec3): Vec3 {
  const u = 1 - t;
  out.x = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  out.y = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  out.z = 2 * u * (p1.z - p0.z) + 2 * t * (p2.z - p1.z);
  return out;
}

/** Where a carried figure would be set down, and what that is. */
export interface DropTarget {
  /** The square it lands on: the legal square snapped to, else the square under the hand; null off the board. */
  square: string | null;
  /** The move is legal there (or, while the board is busy, within the piece's reach). */
  legal: boolean;
  /** The landing was pulled to a legal square other than the one under the hand (magnetism). */
  snapped: boolean;
}

/**
 * Where a carried figure lands. The square under the hand wins when it is legal. Otherwise, with `magnet` above 0
 * (a share of a tile), the nearest legal square whose centre is within that reach of the hand is taken, so a shaky
 * hand on a border still lands where it meant to; failing that the square under the hand, not legal.
 */
export function resolveDrop(
  under: string | null, x: number, z: number, tile: number,
  legal: (square: string) => boolean, candidates: Iterable<string>, magnet: number, out: DropTarget,
): DropTarget {
  out.snapped = false;
  if (under && legal(under)) { out.square = under; out.legal = true; return out; }
  if (magnet > 0) {
    let best: string | null = null, bestDistance = magnet * tile;
    for (const square of candidates) {
      if (!legal(square)) continue;
      squareCentre(square, tile, centreScratch);
      const distance = Math.hypot(x - centreScratch.x, z - centreScratch.z);
      if (distance <= bestDistance) { best = square; bestDistance = distance; }
    }
    if (best) { out.square = best; out.legal = true; out.snapped = best !== under; return out; }
  }
  out.square = under; out.legal = false;
  return out;
}

/**
 * The held world's scale as read out while two hands resize it: the viewer is `scale` times life-size, so the world
 * reads as 1 : scale ("1 : 9" the god's-eye tabletop, "1 : 1" life-size). One decimal below 10, whole numbers above.
 */
export function scaleRatio(scale: number): string {
  if (!Number.isFinite(scale) || scale <= 0) return "1 : 1";
  const shown = scale >= 10 ? Math.round(scale).toFixed(0) : (Math.round(scale * 10) / 10).toFixed(1).replace(/\.0$/, "");
  return `1 : ${shown}`;
}
