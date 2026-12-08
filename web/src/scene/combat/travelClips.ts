/**
 * Which clip carries a figure a pace in a given direction. Plain data and
 * arithmetic, apart from the stage so it runs in node tests.
 */

/** Which way a figure is being moved, against the way it faces. */
export function travelHeading(facing: { x: number; z: number }, delta: { x: number; z: number }): "forward" | "back" | "left" | "right" {
  const along = facing.x * delta.x + facing.z * delta.z;
  // The left of a figure facing along (x, z) is (z, -x).
  const left = facing.z * delta.x - facing.x * delta.z;
  return Math.abs(along) >= Math.abs(left) ? (along >= 0 ? "forward" : "back") : left >= 0 ? "left" : "right";
}

/**
 * The combat-v2 clip that carries a figure that way: guarded steps along the line, hops off it or back in a hurry.
 * A figure driven back a pace (a blow stopped on his guard, a bash that bounced) is carried on the low shuffle back
 * (`defend.dodge-back`, feet on the board, the weight taken in the knees): `ready.step-back` lifts a boot 13 to 14 cm
 * and the pelvis 5 to 6 cm, and played in the 0.3 s a recoil allows it read as a hop backwards.
 */
export const TRAVEL_CLIPS = {
  step: { forward: "ready.step-forward", back: "defend.dodge-back", left: "defend.dodge-left", right: "defend.dodge-right" },
  dodge: { forward: "ready.step-forward", back: "defend.dodge-back", left: "defend.dodge-left", right: "defend.dodge-right" },
} as const;
