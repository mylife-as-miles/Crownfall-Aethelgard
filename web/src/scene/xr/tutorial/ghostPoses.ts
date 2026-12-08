/**
 * The First Lesson's ghost hand, as joints: the 25 WebXR hand joints of a right hand placed by forward kinematics
 * from a few pose numbers (how far each finger curls, how far the fingers spread, how closed the pinch is), so every
 * gesture the lesson shows (pinch, carry, release, grab, spread, palm turn) is keyframes of these numbers. No art, no
 * captured data: the proportions are an adult hand's, written here.
 *
 * Hand space, in metres: the wrist at the origin, palm down (-y), fingers forward (-z), a right hand's thumb to the
 * left (-x). A left hand is the mirror (x negated, see {@link mirrorJoints}).
 */

export const HAND_JOINTS = [
  "wrist",
  "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip",
  "index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip",
  "middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip",
  "ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip",
  "pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip",
] as const;
export const JOINT_COUNT = HAND_JOINTS.length;
export const THUMB_TIP = 4, INDEX_TIP = 9;

/** A hand's shape. `curl` per finger (thumb, index, middle, ring, pinky), 0 straight to 1 closed; `spread` 0 to 1;
 * `pinch` 0 to 1 brings the thumb tip onto the index tip. */
export interface HandPose { curl: readonly [number, number, number, number, number]; spread: number; pinch: number }

export const HAND_POSES = {
  open: { curl: [0.05, 0.06, 0.05, 0.07, 0.1], spread: 0.7, pinch: 0 },
  relaxed: { curl: [0.2, 0.22, 0.28, 0.34, 0.4], spread: 0.35, pinch: 0 },
  /** Ready to pinch: index and thumb reaching for each other, the other fingers loosely curled. */
  reach: { curl: [0.3, 0.35, 0.4, 0.45, 0.5], spread: 0.3, pinch: 0.45 },
  pinch: { curl: [0.35, 0.48, 0.5, 0.55, 0.6], spread: 0.25, pinch: 1 },
  grab: { curl: [0.6, 0.85, 0.9, 0.9, 0.9], spread: 0.1, pinch: 0.3 },
} as const satisfies Record<string, HandPose>;
export type HandPoseName = keyof typeof HAND_POSES;

/** Each finger (index, middle, ring, pinky): its metacarpal joint, its knuckle, and its three phalanges' lengths. */
const FINGERS = [
  { base: [-0.022, 0, -0.02], knuckle: [-0.028, 0.004, -0.088], lengths: [0.04, 0.024, 0.02], fan: -8 },
  { base: [-0.004, 0, -0.022], knuckle: [-0.008, 0.005, -0.092], lengths: [0.045, 0.028, 0.021], fan: -2 },
  { base: [0.013, 0, -0.02], knuckle: [0.012, 0.004, -0.086], lengths: [0.042, 0.026, 0.02], fan: 4 },
  { base: [0.028, -0.002, -0.017], knuckle: [0.03, 0.001, -0.076], lengths: [0.033, 0.019, 0.018], fan: 10 },
] as const;
/** How far each finger joint bends at full curl (knuckle, middle, last), in radians. */
const FLEX = [70, 95, 65].map(degrees => degrees * Math.PI / 180);
const THUMB = { base: [-0.026, -0.012, -0.024], direction: [-0.58, -0.2, -0.79], lengths: [0.036, 0.032, 0.026], bend: [0.62, -0.5, -0.1], flex: [25, 45, 40] } as const;

/** A joint's radius in metres, for drawing (the wrist broad, the tips fine). */
export function jointRadius(index: number): number {
  if (index === 0) return 0.019;
  const within = index <= 4 ? index - 1 : (index - 5) % 5;
  const finger = index <= 4 ? 0 : Math.floor((index - 5) / 5) + 1;
  const thin = finger === 4 ? 0.85 : 1;
  return (index <= 4 ? [0.013, 0.011, 0.0095, 0.008][within]! : [0.012, 0.0105, 0.009, 0.008, 0.0072][within]!) * thin;
}

/** The pairs of joints drawn as bones: each finger's chain from the wrist, and the knuckle line across the palm. */
export const HAND_BONES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  ...[5, 10, 15, 20].flatMap(start => [[0, start], [start, start + 1], [start + 1, start + 2], [start + 2, start + 3], [start + 3, start + 4]] as [number, number][]),
  [6, 11], [11, 16], [16, 21], [1, 5],
];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Writes the 25 joints of `pose` (x, y, z each, hand space, metres) into `out` (length 75 or more); returns it. */
export function handJoints(pose: HandPose, out: Float32Array = new Float32Array(JOINT_COUNT * 3)): Float32Array {
  const set = (joint: number, x: number, y: number, z: number) => { out[joint * 3] = x; out[joint * 3 + 1] = y; out[joint * 3 + 2] = z; };
  set(0, 0, 0, 0);
  const spread = clamp01(pose.spread);
  FINGERS.forEach((finger, f) => {
    const first = 5 + f * 5;
    set(first, finger.base[0], finger.base[1], finger.base[2]);
    set(first + 1, finger.knuckle[0], finger.knuckle[1], finger.knuckle[2]);
    // The finger's heading along the ground: from its base to its knuckle, fanned out by the spread.
    let fx = finger.knuckle[0] - finger.base[0], fz = finger.knuckle[2] - finger.base[2];
    const fan = (finger.fan * spread) * Math.PI / 180, length = Math.hypot(fx, fz);
    [fx, fz] = [(fx * Math.cos(fan) - fz * Math.sin(fan)) / length, (fx * Math.sin(fan) + fz * Math.cos(fan)) / length];
    const curl = clamp01(pose.curl[f + 1]!);
    let x = finger.knuckle[0], y = finger.knuckle[1], z = finger.knuckle[2], angle = 0;
    for (let segment = 0; segment < 3; segment++) {
      angle += FLEX[segment]! * curl;
      const along = Math.cos(angle) * finger.lengths[segment]!, down = Math.sin(angle) * finger.lengths[segment]!;
      x += fx * along; z += fz * along; y -= down;
      set(first + 2 + segment, x, y, z);
    }
  });
  // The thumb: from its metacarpal along its own heading, bending toward the palm as it curls.
  const [dx, dy, dz] = THUMB.direction, [bx, by, bz] = THUMB.bend;
  const thumbCurl = clamp01(pose.curl[0]);
  let x = THUMB.base[0], y = THUMB.base[1], z = THUMB.base[2], angle = 0;
  set(1, x, y, z);
  for (let segment = 0; segment < 3; segment++) {
    angle += THUMB.flex[segment]! * Math.PI / 180 * thumbCurl;
    const along = Math.cos(angle) * THUMB.lengths[segment]!, across = Math.sin(angle) * THUMB.lengths[segment]!;
    x += dx * along + bx * across; y += dy * along + by * across; z += dz * along + bz * across;
    set(2 + segment, x, y, z);
  }
  // The pinch: the thumb tip meets the index tip, which comes a little to meet it; the joints behind follow part way.
  const pinch = clamp01(pose.pinch);
  if (pinch > 0) {
    const tx = out[INDEX_TIP * 3]! - out[THUMB_TIP * 3]!, ty = out[INDEX_TIP * 3 + 1]! - out[THUMB_TIP * 3 + 1]!, tz = out[INDEX_TIP * 3 + 2]! - out[THUMB_TIP * 3 + 2]!;
    const meet = (joint: number, share: number) => { out[joint * 3] += tx * share; out[joint * 3 + 1] += ty * share; out[joint * 3 + 2] += tz * share; };
    meet(THUMB_TIP, pinch * 0.8); meet(3, pinch * 0.5); meet(2, pinch * 0.2);
    meet(INDEX_TIP, -pinch * 0.2); meet(8, -pinch * 0.12);
  }
  return out;
}

/** The pose between `a` and `b` at `t` (0 to 1), written into `out`. */
export function blendPose(a: HandPose, b: HandPose, t: number, out: { curl: number[]; spread: number; pinch: number } = { curl: [0, 0, 0, 0, 0], spread: 0, pinch: 0 }): HandPose {
  const k = clamp01(t);
  for (let i = 0; i < 5; i++) out.curl[i] = a.curl[i]! + (b.curl[i]! - a.curl[i]!) * k;
  out.spread = a.spread + (b.spread - a.spread) * k;
  out.pinch = a.pinch + (b.pinch - a.pinch) * k;
  return out as unknown as HandPose;
}

/** A left hand: the right hand's joints mirrored across the hand's middle (in place). */
export function mirrorJoints(joints: Float32Array): Float32Array {
  for (let i = 0; i < JOINT_COUNT; i++) joints[i * 3] = -joints[i * 3]!;
  return joints;
}

/** The point between the thumb tip and the index tip (where a pinch holds), in hand space. */
export function pinchPoint(joints: Float32Array): [number, number, number] {
  return [(joints[THUMB_TIP * 3]! + joints[INDEX_TIP * 3]!) / 2, (joints[THUMB_TIP * 3 + 1]! + joints[INDEX_TIP * 3 + 1]!) / 2, (joints[THUMB_TIP * 3 + 2]! + joints[INDEX_TIP * 3 + 2]!) / 2];
}
