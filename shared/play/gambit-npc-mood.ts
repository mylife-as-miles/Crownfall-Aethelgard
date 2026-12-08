/**
 * A figure's mood: fear, grief, anger and resolve, read from the battle memory (shared/play/battle-memory.ts) and from
 * what the figure itself lived through, each fading over plies (NPC.md "Mood"). Nothing is kept between moves: the
 * same moves give the same moods, so an Undo or a replay feels what the game felt.
 *
 * | Term     | Comes from                                                                 | Half-life |
 * |----------|----------------------------------------------------------------------------|-----------|
 * | grief    | a comrade fallen, by its bond (x loyalty); the Queen's fall, to all         | 10 plies  |
 * | anger    | the same falls, by bond (x bitterness; a Knight or Rook more)              | 6 plies   |
 * | fear     | deaths seen (a great one more), standing in reach, a shaken army, a feared  | 4 plies   |
 * |          | hand (x (1 - courage))                                                     | (now)     |
 * | resolve  | its own kills, its vengeance, its renown, a proud army, a trusted hand      | 8 plies   |
 * |          | (x faith)                                                                  |           |
 *
 * The dominant mood is the strongest term over MOOD_FLOOR (afraid, grieving, angry, resolute), or `broken` when grief
 * and fear are both deep (or the army is breaking under them). It picks the lines a figure reaches for: an afraid
 * footsoldier and a resolute one say different things when the hand lifts them. The body shows it too
 * (moodCarriage, in the figure's carriage where battleEmotion's event poses do not already). Pure.
 */
import type { BattleMemory, Rank, Side } from "./battle-memory";
import type { NpcMood } from "./gambit-npc";
import type { Persona } from "./gambit-npc-persona";

export interface Mood {
  readonly fear: number;
  readonly grief: number;
  readonly anger: number;
  readonly resolve: number;
  readonly dominant: NpcMood | null;
}

export const NO_MOOD: Mood = { fear: 0, grief: 0, anger: 0, resolve: 0, dominant: null };

/** Plies for a term to halve. */
export const MOOD_HALF_LIFE = { grief: 10, anger: 6, fear: 4, resolve: 8 } as const;
/** A term under this is not a mood. */
export const MOOD_FLOOR = .35;
/** Grief and fear both over these: broken. */
export const BROKEN = { grief: .5, fear: .4 } as const;

export interface MoodContext {
  /** The figure stands where it can be taken now (gambit-barks.ts inDanger, read by the caller). */
  readonly danger?: boolean;
  /** The unseen hand's honour (-1..1, gambit-npc-reputation.ts), for the hand's own pieces; absent for the others. */
  readonly honour?: number;
  /** The mood as it was after this many plies (a piece lifted feels what it felt before the move); the memory's plies by default. */
  readonly ply?: number;
}

const unit = (value: number) => Math.min(1, Math.max(0, value));
const fade = (age: number, half: number) => Math.pow(.5, Math.max(0, age) / half);
const GREAT = new Set(["royal", "veteran", "last-guard"]);

/** A figure's mood after the plies the memory has read. `id` is the memory's identity ("w:e2"); a fallen figure has none. */
export function moodOf(memory: BattleMemory, id: string, persona: Persona, context: MoodContext = {}): Mood {
  const soldier = memory.soldier(id);
  const now = Math.min(memory.plies, Math.max(0, context.ply ?? memory.plies));
  if (!soldier || (soldier.fell !== null && soldier.fell < now)) return NO_MOOD;
  let fear = 0, grief = 0, anger = 0, resolve = 0;
  const warrior = soldier.kind === "n" || soldier.kind === "r";
  for (const fall of memory.falls) {
    if (fall.ply >= now) break;
    const age = now - 1 - fall.ply;
    if (fall.side === soldier.side) {
      const bond = unit(memory.bond(id, fall.victim) / 3);
      grief += fade(age, MOOD_HALF_LIFE.grief) * (bond * (.6 + .6 * persona.loyalty) + (fall.victimKind === "q" ? .3 : 0));
      anger += fade(age, MOOD_HALF_LIFE.anger) * bond * (.4 + .8 * persona.bitterness) * (warrior ? 1.25 : 1);
      fear += fade(age, MOOD_HALF_LIFE.fear) * (GREAT.has(fall.loss) ? .25 : .08) * (1 - persona.courage);
    }
    if (fall.killer === id) {
      resolve += fade(age, MOOD_HALF_LIFE.resolve) * .22 * (.5 + persona.courage);
      if (fall.avenges.length) { resolve += fade(age, MOOD_HALF_LIFE.resolve) * .35; anger -= fade(age, MOOD_HALF_LIFE.anger) * .35; }
    }
  }
  const army = memory.morale(now)[soldier.side as Side];
  if (context.danger) fear += .45 * (1 - .6 * persona.courage);
  fear += Math.max(0, .5 - army.value) * 1.3 * (1 - .6 * persona.courage);
  resolve += Math.max(0, army.value - .6) * 1.6 * (.5 + .5 * persona.faith) + Math.min(.3, soldier.renown * .06);
  if (context.honour !== undefined) {
    fear += Math.max(0, -context.honour) * .6 * (1 - .5 * persona.courage);
    resolve += Math.max(0, context.honour) * .2;
  }
  // Faith holds fear down a little; bitterness turns some of the grief to anger.
  fear *= 1 - .25 * persona.faith;
  anger += grief * .25 * persona.bitterness;
  const mood = { fear: unit(fear), grief: unit(grief), anger: unit(anger), resolve: unit(resolve) };
  return { ...mood, dominant: dominantMood(mood, army.mood === "breaking") };
}

/** The mood that speaks: broken, or the strongest term over MOOD_FLOOR. */
export function dominantMood(mood: Pick<Mood, "fear" | "grief" | "anger" | "resolve">, breaking = false): NpcMood | null {
  if ((mood.grief >= BROKEN.grief && mood.fear >= BROKEN.fear) || (breaking && mood.grief + mood.fear >= 1)) return "broken";
  const ranked: [NpcMood, number][] = [["afraid", mood.fear], ["grieving", mood.grief], ["angry", mood.anger], ["resolute", mood.resolve]];
  let best: [NpcMood, number] | null = null;
  for (const entry of ranked) if (entry[1] >= MOOD_FLOOR && (!best || entry[1] > best[1])) best = entry;
  return best?.[0] ?? null;
}

/**
 * The mood in the carriage, added to the army's (battleBonds.ts moods): fear tightens the guard, grief and a broken
 * spirit bow the head and slow the breath, resolve lifts the chin. Anger tightens, never slumps. 0..1 each.
 */
export function moodCarriage(mood: Mood, rank: Rank): { slump: number; tension: number; pride: number } {
  const royal = rank === "q" || rank === "k" ? .7 : 1;
  const broken = mood.dominant === "broken" ? .35 : 0;
  return {
    slump: unit((mood.grief * .6 + broken) * royal),
    tension: unit((mood.fear * .55 + mood.anger * .35) * royal),
    pride: unit(Math.max(0, mood.resolve - mood.fear) * .6),
  };
}

/** The carriage a figure shows: the army's, with its own mood over it (the stronger of each). */
export function blendCarriage(army: { slump: number; tension: number; pride: number }, own: { slump: number; tension: number; pride: number }) {
  return { slump: Math.max(army.slump, own.slump), tension: Math.max(army.tension, own.tension), pride: Math.max(army.pride, own.pride) * (1 - own.slump) };
}
