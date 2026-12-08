/**
 * The body agreeing with the voice (NPC.md "Presence"): the looks the minds ask of the figures, as cues of the same
 * shape BoardReactionDirector hands LivingPieceRig (web/src/scene/boardReactionDirector.ts BoardReactionCue): head and
 * chest turned toward a point, the chin lifted (`bow` < 0) or bowed (`bow` > 0), a flinch away, held while the moment
 * lasts. The director's budget decides who gets one (BoardReactionDirector.attend); these only say what each looks like.
 *
 * | Moment                         | Who                                           | Look                              |
 * |--------------------------------|-----------------------------------------------|-----------------------------------|
 * | the hand hovers or holds       | the piece under it, and up to HAND_REACH      | up at the hand: chin lifted, head |
 * |                                | squares round it                              | turned to it; a feared hand: a    |
 * |                                |                                               | flinch and the weight drawn back  |
 * | a conversation                 | the speaker, and whoever it addresses         | at each other                     |
 * | a shade whispers from its grave | the living within GRAVE_REACH of it          | down at the grave                 |
 * | a shade speaks to its killer   | the killer                                    | toward where its victim fell      |
 *
 * Pure: no three.js. Points are board-space world positions (x, y, z), passed in.
 */
import type { GambitRank } from "./gambit-sound";

export interface PresencePoint { readonly x: number; readonly y: number; readonly z: number; }

/** The same fields as BoardReactionCue (pose limited to those the rig already knows). */
export interface PresenceCue {
  readonly target: PresencePoint;
  readonly pose: "watch" | "dread" | "mourn";
  readonly gaze: number;
  readonly flinch: number;
  readonly grip: number;
  readonly posture: number;
  readonly bow: number;
  readonly duration: number;
  readonly delay: number;
  readonly sustained: boolean;
  readonly headOnly: boolean;
  readonly onset: number;
  readonly release: number;
}

/** Squares (a king's step) round the hand's square whose figures look up at it. */
export const HAND_REACH = 1;
/** At most this many neighbours look up, the nearest first (the director's budget may allow fewer). */
export const HAND_NEIGHBOURS = 4;
/** Seconds the pointer must rest on a square before the pieces notice the hand: a sweep across the board stirs nothing. */
export const HAND_DWELL = .35;
/** Squares round a grave whose living figures look down when its shade whispers. */
export const GRAVE_REACH = 1;

/** How far each rank lets the hand move it: a footsoldier looks up wide-eyed and flinches; a Queen barely lifts her chin. */
const HAND_TEMPER: Readonly<Record<GambitRank, { look: number; flinch: number }>> = {
  p: { look: 1, flinch: 1 }, n: { look: .9, flinch: .55 }, b: { look: .8, flinch: .4 }, r: { look: .85, flinch: .5 }, q: { look: .6, flinch: .1 }, k: { look: .7, flinch: .2 },
};

/** The most the chin lifts toward the hand (radians; LivingPieceRig allows it, see its [npc-brain] bound). */
export const HAND_LOOK_UP = .2;

/**
 * A figure's look up at the hand. `self` is the piece under it (it lifts its chin straight up: no turn); `squares` how
 * far a neighbour stands; `feared` when the pieces dread this hand (gambit-npc-reputation.ts): they flinch from it and
 * draw back. `elevation` (radians) is how high the hand is over the figure's eyes, when known (the headset's pinch).
 */
export function handCue(rank: GambitRank, target: PresencePoint, options: { self: boolean; squares: number; feared: boolean; elevation?: number }): PresenceCue {
  const temper = HAND_TEMPER[rank];
  const near = options.self ? 1 : Math.max(.45, 1 - options.squares * .35);
  const lift = options.elevation === undefined ? 1 : Math.min(1, Math.max(.25, options.elevation / .9));
  const feared = options.feared ? 1 : 0;
  return {
    target, pose: feared ? "dread" : "watch",
    gaze: options.self ? 0 : .9 * temper.look * near,
    flinch: feared * .12 * temper.flinch * near,
    grip: feared * .08 * temper.flinch,
    posture: -.03 * feared * near,
    bow: -HAND_LOOK_UP * temper.look * near * lift,
    duration: 60, delay: options.self ? 0 : .08 + options.squares * .07,
    sustained: true, headOnly: false, onset: feared ? .18 : .35, release: .45,
  };
}

/** The speaker's look at whoever it addresses, and the listener's back at it: held for the line. */
export function talkCue(rank: GambitRank, target: PresencePoint, speaking: boolean): PresenceCue {
  const temper = HAND_TEMPER[rank];
  return {
    target, pose: "watch", gaze: speaking ? .95 : .85 * temper.look + .1, flinch: 0, grip: 0, posture: speaking ? .012 : 0,
    bow: speaking ? 0 : -.02, duration: 60, delay: speaking ? 0 : .25, sustained: true, headOnly: false, onset: .4, release: .55,
  };
}

/** A living figure's look down at the grave its shade whispers from, for the whisper and a breath after. */
export function graveCue(rank: GambitRank, target: PresencePoint, squares: number, seconds: number): PresenceCue {
  const temper = HAND_TEMPER[rank];
  return {
    target, pose: "mourn", gaze: .8, flinch: .04 * temper.flinch, grip: -.03, posture: .02,
    bow: .14 * (squares <= .5 ? 1.2 : 1), duration: seconds + 1.2, delay: .15 + squares * .12,
    sustained: false, headOnly: false, onset: .45, release: .8,
  };
}

/** The killer's look toward where its victim fell as the shade speaks to it: wary, the guard up. */
export function hauntCue(target: PresencePoint, seconds: number): PresenceCue {
  return {
    target, pose: "dread", gaze: .9, flinch: .06, grip: .07, posture: -.02, bow: .06, duration: seconds + 1.5, delay: .2,
    sustained: false, headOnly: false, onset: .3, release: .7,
  };
}

const steps = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)));

/**
 * The squares whose figures look up at a hand over `square`: the figure there first, then its neighbours within
 * HAND_REACH, the nearest first (then by square), at most `max` in all. `occupied` lists the squares figures stand on.
 */
export function handWitnesses(square: string, occupied: Iterable<string>, max = 1 + HAND_NEIGHBOURS): string[] {
  const near: string[] = [];
  let self = false;
  for (const at of occupied) {
    if (at === square) self = true;
    else if (steps(at, square) <= HAND_REACH) near.push(at);
  }
  near.sort((a, b) => steps(a, square) - steps(b, square) || a.localeCompare(b));
  return (self ? [square, ...near] : near).slice(0, Math.max(0, max));
}

/** The squares whose living figures look down at a grave: within GRAVE_REACH of it, nearest first. */
export function graveWitnesses(grave: string, occupied: Iterable<string>, max = 4): string[] {
  const near: string[] = [];
  for (const at of occupied) if (steps(at, grave) <= GRAVE_REACH) near.push(at);
  near.sort((a, b) => steps(a, grave) - steps(b, grave) || a.localeCompare(b));
  return near.slice(0, max);
}
