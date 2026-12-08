// The entrance's journey through the hall (docs/chronicles/ENCYCLOPEDIA.md, "The entrance"): where the view stands
// and looks at each moment of a full or short run, and how long the run's hall phase lasts. Pure arithmetic on
// three's maths types, no scene: LibraryHall draws what it says, and the same plan gives LibraryEntrance (and the
// sound) the run's own timing.
//
// Full: the view drifts in to the doors as the archive dims; after the latch's hold the doors swing, and the view
// gathers way from rest to a steady glide (HALL_WALK.speed, 4 m/s at most) through the doorway and down the hall,
// the hall phase lasting as long as its distance takes; it turns toward the section only once inside, over no less
// than 1.5 s (never quicker than 90 degrees a second), and slows to stand 2.4 m before the section's case, 18 degrees
// off its axis, the bay's plaque and its candles in view. Short: the doors open, the light in the doorway flares
// white-gold and the view cuts on it to the same place (no fly-through).
import * as THREE from "three";
import { ARRIVE_STOP, ENTRANCE_TIMING, entranceTiming, HALL_WALK, hallLength, SHORT_CUT, type EntrancePhase, type EntranceRunTiming } from "../../../../../shared/chronicles/encyclopedia/entrance";
import type { EncyclopediaShelf } from "../../../../../shared/chronicles/encyclopedia/types";
import { HALL } from "./hall-geometry";
import { bayCentre, clamp01, EYE, FLOOR, SECTIONS, seg, smooth } from "./hall-layout";
import type { WalkPose } from "./LibraryHall";

/** Where the visitor stands before a section: this far from its books, this far off its axis (toward the doors). */
export const ARRIVAL = { distance: 2.4, offAxis: THREE.MathUtils.degToRad(18), pitch: 0.035 } as const;
/** How long the arrival turn takes at the least, and the most (ms); it starts no earlier than halfway down the hall. */
export const TURN = { least: 1500, most: 2600 } as const;
/** The full style's arrive phase on the hall: the view slows to rest over ARRIVE_STOP of it, then stands. */
export const FULL_ARRIVE = 1400;
/** Where the view stands before the doors, and where the short style starts its drift. */
const DOORS_FROM = new THREE.Vector3(0, 1.62, 12.2), DOORS_TO = new THREE.Vector3(0, 1.62, 11.0);
const SHORT_FROM = new THREE.Vector3(0, 1.62, 11.3);
/** The short style's drift toward the doors while they open and the light flares. */
const SHORT_OPEN = new THREE.Vector3(0, 1.66, 10.25), SHORT_FLARE = new THREE.Vector3(0, 1.69, 9.95);
/** The view moves off once the latch has lifted and the leaves have started (this far into the open phase). */
const MOVE_FROM = 0.2;

export const smootherstep = (t: number) => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };
/** A drift that begins under way (hidden by the fade in) and comes gently to rest. */
const drift = (t: number) => Math.sin((clamp01(t) * Math.PI) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** Where the visitor stands before a section, looking at the bay's centre on its case. */
export function arrivalPose(shelf: EncyclopediaShelf): WalkPose {
  const { bay: k, side } = SECTIONS[shelf];
  const across = ARRIVAL.distance * Math.cos(ARRIVAL.offAxis), along = ARRIVAL.distance * Math.sin(ARRIVAL.offAxis);
  return { x: side * (HALL.caseFront - across), z: bayCentre(k) + along, yaw: -side * (Math.PI / 2 - ARRIVAL.offAxis), pitch: ARRIVAL.pitch, y: 0 };
}

export interface JourneyView {
  readonly position: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  /** Metres travelled since the run began. */
  travel: number;
  /** Metres a second, at this moment. */
  speed: number;
  /** 0..1, how far the view has turned toward the section. */
  turn: number;
  /** 0..1, the short style's flare of light. */
  flare: number;
  /** 0 outside, 1 inside the hall (by where the view stands). */
  inside: number;
}

export interface Journey {
  readonly style: "full" | "short";
  /** The run's own phase lengths, for the clock (entranceAt) and the sound. */
  readonly run: EntranceRunTiming;
  readonly timing: Readonly<Record<EntrancePhase, number>>;
  readonly final: WalkPose;
  /** The path's length from the doors, metres; the glide's steady speed, metres a second. */
  readonly length: number;
  readonly cruise: number;
  /** Where the turn toward the section begins and ends, ms into the run. */
  readonly turnFrom: number;
  readonly turnTo: number;
  /** The view `ms` into the run, with the doors `opening` (0..1, for the look up at them outside). */
  view(ms: number, opening: number, out?: JourneyView): JourneyView;
}

export const newView = (): JourneyView => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), travel: 0, speed: 0, turn: 0, flare: 0, inside: 0 });

const scratch = { m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0), look: new THREE.Vector3(), lookOut: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler() };
const poseQuaternion = (pose: WalkPose, out: THREE.Quaternion) => out.setFromEuler(scratch.e.set(pose.pitch, pose.yaw, 0, "YXZ"));

/** 0 outside, 1 a few metres inside the doors. */
export const insideAt = (z: number) => smooth(seg(-z, -2, 4));

/** How the view looks at a place: up at the doors from outside (lower as they open), level down the hall inside. */
function lookFrom(position: THREE.Vector3, opening: number, out: THREE.Quaternion): THREE.Quaternion {
  const outside = smooth(seg(position.z, 1.5, 6));
  scratch.look.set(position.x * 0.6, position.y + 0.26, position.z - 6);
  scratch.lookOut.set(0, 4.1 - 1.7 * opening, -4 * opening);
  scratch.look.lerp(scratch.lookOut, outside);
  scratch.m.lookAt(position, scratch.look, scratch.up);
  return out.setFromRotationMatrix(scratch.m);
}

/** The path from the doors to the section: in through the doorway, down the middle of the hall, then aside to stand. */
function pathTo(final: WalkPose, side: number): THREE.CatmullRomCurve3 {
  const eye = FLOOR + EYE;
  const near = Math.min(-3.2, final.z + 4.6);
  const points = [DOORS_TO.clone(), new THREE.Vector3(0, 1.75, 5.0), new THREE.Vector3(0, 2.0, 0.6), new THREE.Vector3(0, eye, -2.6)];
  if (near < -3.4) points.push(new THREE.Vector3(0, eye, near));
  points.push(new THREE.Vector3(side * 0.55, eye, final.z + 1.9), new THREE.Vector3(final.x, eye, final.z));
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.5);
  // A fine arc-length table, so an even glide along it is even on screen.
  curve.arcLengthDivisions = 2400;
  return curve;
}

/** The journey of one run to a section. */
export function planJourney(style: "full" | "short", shelf: EncyclopediaShelf): Journey {
  const final = arrivalPose(shelf);
  const side = SECTIONS[shelf].side;
  const qFinal = poseQuaternion(final, new THREE.Quaternion());
  if (style === "short") return shortJourney(final, qFinal);

  const curve = pathTo(final, side);
  const length = curve.getLength();
  const doors = ENTRANCE_TIMING.full.doors, open = ENTRANCE_TIMING.full.open;
  // Gathering way over the end of the open phase, a steady glide through the hall phase, slowing over ARRIVE_STOP of
  // arriving: the hall phase is as long as the glide's distance takes at the walk's speed.
  const accel = open * (1 - MOVE_FROM), slow = FULL_ARRIVE * ARRIVE_STOP;
  const ramps = (accel + slow) / 2000;
  const hall = hallLength(length - HALL_WALK.speed * ramps);
  const cruise = length / (ramps + hall / 1000);
  const v = cruise / 1000;
  const run: EntranceRunTiming = { hall, arrive: FULL_ARRIVE };
  const timing = entranceTiming("full", run);
  const a0 = doors + open * MOVE_FROM, a1 = doors + open, h1 = a1 + hall, stop = h1 + slow;
  const along = (ms: number): [number, number] => {
    if (ms <= a0) return [0, 0];
    if (ms < a1) { const u = (ms - a0) / accel; return [v * accel * (u ** 3 - u ** 4 / 2), v * (3 * u * u - 2 * u ** 3)]; }
    if (ms < h1) return [v * accel / 2 + v * (ms - a1), v];
    if (ms < stop) { const u = (ms - h1) / slow; return [v * accel / 2 + v * hall + v * slow * (u - u ** 3 + u ** 4 / 2), v * (1 - 3 * u * u + 2 * u ** 3)]; }
    return [length, 0];
  };
  // The turn: once the view is inside (past z = -2), no earlier than halfway down the hall, over 1.5 to 2.6 s, ending
  // as the view comes to rest.
  let inside = a1;
  for (let ms = a0; ms < stop; ms += 10) { if (curve.getPointAt(clamp01(along(ms)[0] / length)).z < -2) { inside = ms; break; } }
  const turnTo = stop;
  const turnFrom = Math.max(stop - TURN.most, Math.min(stop - TURN.least, Math.max(a1 + hall / 2, inside)));

  const pathQ = new THREE.Quaternion();
  return {
    style: "full", run, timing, final, length, cruise, turnFrom, turnTo,
    view(ms, opening, out = newView()) {
      if (ms < doors) {
        out.position.lerpVectors(DOORS_FROM, DOORS_TO, drift(ms / doors));
        lookFrom(out.position, 0, out.quaternion);
        out.travel = DOORS_FROM.distanceTo(out.position);
        out.speed = (DOORS_FROM.distanceTo(DOORS_TO) * (Math.PI / 2) * Math.cos((Math.PI / 2) * (ms / doors))) / (doors / 1000);
        out.turn = 0; out.flare = 0; out.inside = 0;
        return out;
      }
      const [d, speed] = along(ms);
      curve.getPointAt(clamp01(d / length), out.position);
      lookFrom(out.position, opening, pathQ);
      out.turn = smootherstep((ms - turnFrom) / (turnTo - turnFrom));
      out.quaternion.copy(pathQ).slerp(qFinal, out.turn);
      out.travel = DOORS_FROM.distanceTo(DOORS_TO) + d;
      out.speed = speed * 1000;
      out.flare = 0;
      out.inside = insideAt(out.position.z);
      return out;
    },
  };
}

/** Short: the doors open as the view drifts in, the doorway's light flares and the view cuts to stand at the section. */
function shortJourney(final: WalkPose, qFinal: THREE.Quaternion): Journey {
  const run: EntranceRunTiming = { hall: SHORT_CUT };
  const timing = entranceTiming("short", run);
  const { doors, open, hall, arrive } = timing;
  const settle = new THREE.Vector3(-Math.sin(final.yaw), 0, -Math.cos(final.yaw)).multiplyScalar(-0.07);
  const standAt = new THREE.Vector3(final.x, FLOOR + EYE, final.z);
  const pathQ = new THREE.Quaternion();
  return {
    style: "short", run, timing, final, length: 0, cruise: 0, turnFrom: doors + open + hall, turnTo: doors + open + hall,
    view(ms, opening, out = newView()) {
      out.turn = 0; out.inside = 0; out.flare = 0;
      if (ms < doors) {
        out.position.lerpVectors(SHORT_FROM, DOORS_TO, drift(ms / doors));
      } else if (ms < doors + open) {
        out.position.lerpVectors(DOORS_TO, SHORT_OPEN, smooth((ms - doors) / open));
      } else if (ms < doors + open + hall) {
        const p = (ms - doors - open) / hall;
        out.position.lerpVectors(SHORT_OPEN, SHORT_FLARE, p);
        out.flare = Math.pow(smooth(p), 1.5);
      } else {
        // Cut: standing at the section as the flare fades, settling a few centimetres forward.
        const p = clamp01((ms - doors - open - hall) / arrive);
        out.position.copy(standAt).addScaledVector(settle, 1 - easeOut(p));
        out.quaternion.copy(qFinal);
        out.flare = 1 - smooth(seg(p, 0, 0.55));
        out.turn = 1; out.inside = 1;
        out.travel = SHORT_FROM.distanceTo(SHORT_FLARE);
        out.speed = 0;
        return out;
      }
      out.quaternion.copy(lookFrom(out.position, opening, pathQ));
      out.travel = SHORT_FROM.distanceTo(out.position);
      out.speed = 0;
      return out;
    },
  };
}
