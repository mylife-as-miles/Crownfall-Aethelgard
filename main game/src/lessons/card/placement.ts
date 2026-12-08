/**
 * Where the lesson card goes, which shape it takes, and where its gold arrow points: pure geometry over boxes, so the
 * rules are tested (lessons/card-placement.test.ts). The host reads the boxes from the page (LessonHost).
 *
 * - The card never covers the control taught: every candidate place is scored by how much of the target it covers
 *   (weighted a thousandfold) and then by the other controls it covers; the first with nothing under it wins.
 * - On a wide screen, with a demonstration picture, the card may open as a centred panel, picture on the right (the
 *   "wide" shape), when that covers the target not at all and the other controls less than the side card would.
 * - The arrow runs from the card's nearest edge toward the target, its tip stopping short of the spotlight; it is left
 *   out when the two are too close for an arrow to read, or when the card would sit on the target.
 */

export interface Box { x: number; y: number; width: number; height: number }
export interface Place { left?: number; right?: number; top?: number; bottom?: number; width?: number }
export interface Placed { style: Place; box: Box; score: number; shape: "side" | "wide" }

const right = (b: Box) => b.x + b.width, bottom = (b: Box) => b.y + b.height;
export const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));

export interface PlaceInput {
  host: { width: number; height: number };
  /** The side card's size as laid out now. */
  side: { width: number; height: number };
  /** The wide panel's size (measured, or estimated), when the step has a picture and the screen is wide; else null. */
  wide: { width: number; height: number } | null;
  target: Box | null;
  controls: readonly Box[];
}

/** Every place considered for the side card: both sides from below the tabs to the bottom, full width and a slimmer
 * taller card, and the centred top and bottom bands. */
function sideCandidates({ host, side }: PlaceInput): [Place, Box][] {
  const pad = Math.max(12, host.width * 0.012), top = Math.max(pad, host.height * 0.1);
  const out: [Place, Box][] = [];
  for (const [width, height] of [[side.width, side.height], [Math.min(side.width, 330), Math.round(side.height * 1.32)]] as const) {
    const low = host.height - pad - height;
    const narrow = width !== side.width ? { width } : {};
    for (const y of [low, ...[0.1, 0.22, 0.34, 0.46, 0.58].map(f => Math.min(low, Math.max(top, host.height * f)))]) {
      const at = (edge: "left" | "right"): Place => ({ ...(y === low ? { [edge]: pad, bottom: pad } : { [edge]: pad, top: y }), ...narrow });
      out.push([at("right"), { x: host.width - pad - width, y, width, height }]);
      out.push([at("left"), { x: pad, y, width, height }]);
    }
    const middle = (host.width - width) / 2;
    out.push([{ left: middle, top: 4, ...narrow }, { x: middle, y: 4, width, height }]);
    out.push([{ left: middle, bottom: pad, ...narrow }, { x: middle, y: low, width, height }]);
  }
  return out;
}

function wideCandidates({ host, wide }: PlaceInput): [Place, Box][] {
  if (!wide) return [];
  const middle = (host.width - wide.width) / 2, pad = Math.max(12, host.height * 0.03);
  const ys = [host.height - pad - wide.height, Math.max(pad, (host.height - wide.height) / 2), Math.max(pad, host.height * 0.14)];
  return ys.map(y => [{ left: middle, top: y, width: wide.width }, { x: middle, y, width: wide.width, height: wide.height }]);
}

const scoreOf = (box: Box, target: Box | null, controls: readonly Box[]): number =>
  (target ? overlap(box, target) * 1000 : 0) + controls.reduce((sum, r) => sum + overlap(box, r), 0);

/** The best place and shape for the card (see the file's notes). */
export function placeCard(input: PlaceInput): Placed & { scores: number[] } {
  const scores: number[] = [];
  let best: Placed | null = null;
  for (const [style, box] of sideCandidates(input)) {
    const score = scoreOf(box, input.target, input.controls);
    scores.push(Math.round(score));
    if (!best || score < best.score - 1) best = { style, box, score, shape: "side" };
  }
  for (const [style, box] of wideCandidates(input)) {
    if (input.target && overlap(box, input.target) > 0) continue;
    const score = scoreOf(box, input.target, input.controls);
    // The centred panel is chosen only when it is clearly the quieter place (it is the larger card).
    if (best && score < best.score * 0.8 - 1) best = { style, box, score, shape: "wide" };
  }
  return { ...best!, scores };
}

export interface ArrowPose { x: number; y: number; angle: number; length: number }

/** The point where the ray from `from` toward `to` (inside `box`) first enters `box`. */
function entry(from: { x: number; y: number }, to: { x: number; y: number }, box: Box): { x: number; y: number } {
  const dx = to.x - from.x, dy = to.y - from.y;
  let t = 0;
  for (const [edge, d, o] of [[box.x, dx, from.x], [right(box), dx, from.x], [box.y, dy, from.y], [bottom(box), dy, from.y]] as const) {
    if (d === 0) continue;
    const k = (edge - o) / d;
    if (k <= 0 || k >= 1) continue;
    const px = from.x + dx * k, py = from.y + dy * k;
    if (px >= box.x - 0.5 && px <= right(box) + 0.5 && py >= box.y - 0.5 && py <= bottom(box) + 0.5) t = Math.max(t, Math.min(k, 1));
  }
  // The largest edge crossing before the centre is where the ray enters (crossings of the far edges lie past it).
  const k = t || 1;
  return { x: from.x + dx * k, y: from.y + dy * k };
}

/** The arrow from the card toward the target: its tip (x, y), its heading in degrees, its length. Null when none fits. */
export function arrowBetween(card: Box, target: Box, options: { gap?: number; min?: number; max?: number } = {}): ArrowPose | null {
  const gap = options.gap ?? 14, min = options.min ?? 40, max = options.max ?? 150;
  if (overlap(card, target) > 0) return null;
  const centre = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
  const from = { x: Math.min(Math.max(centre.x, card.x), right(card)), y: Math.min(Math.max(centre.y, card.y), bottom(card)) };
  const to = entry(from, centre, target);
  const dx = to.x - from.x, dy = to.y - from.y, distance = Math.hypot(dx, dy);
  const length = Math.min(max, distance - gap * 2);
  if (length < min) return null;
  const ux = dx / distance, uy = dy / distance;
  // The arrow sits in the gap, nearer the target than the card.
  const tipAt = Math.max(gap + length, distance - gap);
  return { x: from.x + ux * tipAt, y: from.y + uy * tipAt, angle: Math.atan2(uy, ux) * 180 / Math.PI, length };
}
