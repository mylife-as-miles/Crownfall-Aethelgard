/**
 * The First Lesson's demonstrations as keyframes: where the ghost hands go and what shape they take, over a loop of a
 * few seconds, for each gesture the lesson teaches. Everything is in the viewer's own space (the VR rig's, in metres),
 * built from a {@link DemoStage} the runtime measures each frame, so a demonstration keeps to the board as the player
 * moves, grows or turns the world. Pure numbers (no three.js): demoTracks.test.ts walks them.
 */
import { HAND_POSES, blendPose, type HandPose, type HandPoseName } from "./ghostPoses";

export type Vec3 = readonly [number, number, number];
export type DemoKind = "present" | "pinch-carry" | "pinch-hold" | "grab-drag" | "spread" | "twist" | "palm-turn" | "none";

/** Where the demonstration is played, in the viewer's space. */
export interface DemoStage {
  head: Vec3;
  boardCentre: Vec3;
  /** Board-top point of the squares the demonstration uses (its `from` and `to`). */
  from: Vec3 | null;
  to: Vec3 | null;
  /** How high above the board top a figure is taken by its head, in the viewer's metres. */
  figure: number;
}

/** One hand at one moment: `at` is where its pinch point is; `yaw` the way its fingers point; `turn` 0 palm down, pi palm up. */
export interface HandFrame { visible: boolean; fade: number; at: [number, number, number]; yaw: number; turn: number; pose: HandPose }
export interface DemoFrame { right: HandFrame; left: HandFrame }

interface Key { t: number; at: Vec3; pose: HandPoseName; turn?: number }
interface Track { keys: readonly Key[]; yaw?: number }

/** The loop: a demonstration takes its length, then rests a moment unseen before it is shown again. */
export const DEMO_REST = 1.1;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const ease = (t: number) => t * t * (3 - 2 * t);

/** The two ways on the ground: toward the viewer from the board, and to the viewer's right. */
function axes(stage: DemoStage): { toward: Vec3; right: Vec3; yaw: number } {
  let x = stage.head[0] - stage.boardCentre[0], z = stage.head[2] - stage.boardCentre[2];
  const length = Math.hypot(x, z) || 1;
  x /= length; z /= length;
  // Fingers point away from the viewer (toward the board); a yaw of 0 points them down -z.
  return { toward: [x, 0, z], right: [-z, 0, x], yaw: Math.atan2(x, z) };
}

/** The keyframes of `kind` on `stage`, for each hand (null where that hand is not used). */
export function demoTracks(kind: DemoKind, stage: DemoStage): { right: Track | null; left: Track | null } {
  const { toward, right, yaw } = axes(stage);
  const up = (k: number): Vec3 => [0, k, 0];
  const centreHigh = add(stage.boardCentre, up(0.26));
  switch (kind) {
    case "pinch-carry": case "pinch-hold": {
      if (!stage.from) return { right: null, left: null };
      const top = (square: Vec3) => add(square, up(stage.figure));
      const from = top(stage.from), to = top(stage.to ?? stage.from);
      // Kept low over the figures (a few centimetres): seen from a seated head, a hand held high over a square reads as
      // standing over a farther one.
      const keys: Key[] = [
        { t: 0, at: add(add(from, up(0.07)), scale(toward, 0.06)), pose: "open" },
        { t: 0.7, at: add(from, up(0.015)), pose: "reach" },
        { t: 1.05, at: from, pose: "pinch" },
        { t: 1.45, at: add(from, up(0.035)), pose: "pinch" },
      ];
      if (kind === "pinch-carry" && stage.to) {
        const middle = scale(add(from, to), 0.5);
        keys.push({ t: 2.15, at: add(middle, up(0.05)), pose: "pinch" }, { t: 2.8, at: add(to, up(0.025)), pose: "pinch" }, { t: 3.15, at: to, pose: "pinch" }, { t: 3.5, at: to, pose: "open" }, { t: 4.1, at: add(to, up(0.07)), pose: "open" });
      } else keys.push({ t: 2.4, at: add(from, up(0.035)), pose: "pinch" }, { t: 2.8, at: add(from, up(0.015)), pose: "open" }, { t: 3.3, at: add(from, up(0.07)), pose: "open" });
      return { right: { keys, yaw }, left: null };
    }
    case "grab-drag": {
      const start = centreHigh, end = add(centreHigh, scale(toward, 0.17));
      return { right: { yaw, keys: [
        { t: 0, at: add(start, up(0.08)), pose: "open" }, { t: 0.6, at: start, pose: "reach" }, { t: 0.95, at: start, pose: "pinch" },
        { t: 2.2, at: end, pose: "pinch" }, { t: 2.6, at: end, pose: "open" }, { t: 3.1, at: add(end, up(0.08)), pose: "open" },
      ] }, left: null };
    }
    case "spread": {
      const side = (sign: number, k: number) => add(centreHigh, scale(right, sign * k));
      const hand = (sign: number): Track => ({ yaw, keys: [
        { t: 0, at: add(side(sign, 0.06), up(0.06)), pose: "open" }, { t: 0.6, at: side(sign, 0.05), pose: "reach" }, { t: 0.95, at: side(sign, 0.05), pose: "pinch" },
        { t: 2.3, at: side(sign, 0.21), pose: "pinch" }, { t: 2.7, at: side(sign, 0.21), pose: "open" }, { t: 3.2, at: add(side(sign, 0.23), up(0.06)), pose: "open" },
      ] });
      return { right: hand(1), left: hand(-1) };
    }
    case "twist": {
      const radius = 0.15, sweep = 0.75;
      const around = (sign: number, angle: number): Vec3 => {
        const c = Math.cos(angle), s = Math.sin(angle);
        return add(centreHigh, add(scale(right, sign * radius * c), scale(toward, -sign * radius * s)));
      };
      const hand = (sign: number): Track => ({ yaw, keys: [
        { t: 0, at: add(around(sign, 0), up(0.06)), pose: "open" }, { t: 0.6, at: around(sign, 0), pose: "reach" }, { t: 0.95, at: around(sign, 0), pose: "pinch" },
        { t: 1.75, at: around(sign, sweep * 0.5), pose: "pinch" }, { t: 2.5, at: around(sign, sweep), pose: "pinch" },
        { t: 2.85, at: around(sign, sweep), pose: "open" }, { t: 3.3, at: add(around(sign, sweep), up(0.06)), pose: "open" },
      ] });
      return { right: hand(1), left: hand(-1) };
    }
    case "palm-turn": {
      // In front of the viewer's chest, a little to the left: the left hand turns its palm up toward the face.
      const forward = scale(toward, -1);
      const at = add(add(add(stage.head, scale(forward, 0.3)), up(-0.24)), scale(right, -0.06));
      return { right: null, left: { yaw: yaw, keys: [
        { t: 0, at: add(at, up(-0.05)), pose: "relaxed", turn: 0 }, { t: 0.5, at, pose: "relaxed", turn: 0 },
        { t: 1.7, at: add(at, up(0.03)), pose: "open", turn: Math.PI * 0.92 }, { t: 3.0, at: add(at, up(0.03)), pose: "open", turn: Math.PI * 0.92 },
      ] } };
    }
    case "present": {
      const sweep = (k: number) => add(centreHigh, scale(right, k));
      return { right: { yaw, keys: [
        { t: 0, at: sweep(-0.2), pose: "relaxed", turn: Math.PI * 0.85 }, { t: 0.6, at: sweep(-0.16), pose: "open", turn: Math.PI * 0.85 },
        { t: 2.4, at: sweep(0.18), pose: "open", turn: Math.PI * 0.85 }, { t: 3.0, at: add(sweep(0.2), up(0.05)), pose: "relaxed", turn: Math.PI * 0.85 },
      ] }, left: null };
    }
    default:
      return { right: null, left: null };
  }
}

const trackLength = (track: Track | null) => track ? track.keys[track.keys.length - 1]!.t : 0;

/** How long one showing of `kind` lasts (not counting the rest). */
export function demoLength(kind: DemoKind, stage: DemoStage): number {
  const tracks = demoTracks(kind, stage);
  return Math.max(trackLength(tracks.right), trackLength(tracks.left));
}

export function emptyHandFrame(): HandFrame {
  return { visible: false, fade: 0, at: [0, 0, 0], yaw: 0, turn: 0, pose: { curl: [0, 0, 0, 0, 0], spread: 0, pinch: 0 } };
}

/** One hand of `track` at `time` (seconds into the showing), written into `out`. */
export function sampleTrack(track: Track | null, time: number, out: HandFrame): HandFrame {
  if (!track || time < 0 || time > trackLength(track)) { out.visible = false; out.fade = 0; return out; }
  const keys = track.keys;
  let index = 0;
  while (index < keys.length - 2 && time > keys[index + 1]!.t) index++;
  const a = keys[index]!, b = keys[Math.min(index + 1, keys.length - 1)]!;
  const k = b.t > a.t ? ease((time - a.t) / (b.t - a.t)) : 1;
  for (let i = 0; i < 3; i++) out.at[i] = a.at[i]! + (b.at[i]! - a.at[i]!) * k;
  out.turn = (a.turn ?? 0) + ((b.turn ?? 0) - (a.turn ?? 0)) * k;
  out.yaw = track.yaw ?? 0;
  blendPose(HAND_POSES[a.pose], HAND_POSES[b.pose], k, out.pose as unknown as { curl: number[]; spread: number; pinch: number });
  // It comes and goes softly: a quarter-second fade at each end of the showing.
  const end = trackLength(track);
  out.fade = Math.min(1, time / 0.25, (end - time) / 0.25);
  out.visible = out.fade > 0;
  return out;
}

export type DemoTracks = ReturnType<typeof demoTracks>;

/** Both hands of prepared `tracks` at `time` seconds into one showing (no allocation: the per-frame path). */
export function sampleTracks(tracks: DemoTracks, time: number, out: DemoFrame): DemoFrame {
  sampleTrack(tracks.right, time, out.right);
  sampleTrack(tracks.left, time, out.left);
  return out;
}

/** One showing plus its rest, in seconds, for prepared `tracks` (0 when there is nothing to show). */
export function tracksCycle(tracks: DemoTracks): number {
  const length = Math.max(trackLength(tracks.right), trackLength(tracks.left));
  return length > 0 ? length + DEMO_REST : 0;
}

/** Both hands of `kind` at `clock` seconds since the demonstration began (it loops, resting between showings). */
export function sampleDemo(kind: DemoKind, stage: DemoStage, clock: number, out: DemoFrame): DemoFrame {
  const tracks = demoTracks(kind, stage);
  const cycle = tracksCycle(tracks);
  if (cycle <= 0) { out.right.visible = out.left.visible = false; return out; }
  return sampleTracks(tracks, clock % cycle, out);
}
