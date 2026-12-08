/**
 * Conversations, as Red Dead's ambient dialogue has them (NPC.md "Conversations"): two to four lines between bonded
 * comrades of one kingdom standing near each other in a quiet stretch, or an opener and a reply between adjacent
 * enemies; a shade's words to its killer and the killer's answer are an exchange of the same kind.
 *
 * - An exchange is cast from the figures standing now: each slot it names (the speakers, and those they speak to) is
 *   given a living figure of that voice, all within TALK_REACH squares of each other, and the first speaker bonded to
 *   whoever it opens to (the battle memory's bond, from old comrades up). The closest bonds are cast first.
 * - `when` (early, mid, late) and the opener's mood pick among the exchanges that can be cast.
 * - A move or a louder line cuts it at the line it was on. When the board settles it may be picked back up (a `resume`
 *   line from whoever was cut, then that line again) if the moment has not passed: within RESUME_PLIES plies, every
 *   one of them still standing and still within reach. Otherwise it lets go.
 *
 * Pure: the adapter (web/src/scene/boardNpc.ts) times the lines and asks the mixer.
 */
import { COMRADE, type Side } from "./battle-memory";
import { fitsPhase, voiceKingdom, voiceSlot, type NpcLibrary, type NpcLine, type NpcMood, type TalkWhen } from "./gambit-npc";
import type { GambitKingdom, Random } from "./gambit-sound";

/** Squares (a king's step) within which figures talk to each other. */
export const TALK_REACH = 2;
/** Enemies talk only when they stand this close. */
export const ENEMY_REACH = 1;
/** A conversation cut this many plies ago or fewer may still be picked back up. */
export const RESUME_PLIES = 2;
/** Seconds between one line of an exchange and the next: an answer, not a new remark. */
export const TALK_GAP = .45;

/** A figure standing on the board, as the talk knows it. */
export interface TalkFigure {
  /** The battle memory's identity ("w:e2"). */
  readonly id: string;
  readonly side: Side;
  /** "ivory_p1". */
  readonly voice: string;
  readonly square: string;
}

export interface Exchange {
  readonly name: string;
  readonly kingdom: GambitKingdom;
  readonly when: TalkWhen;
  /** The opener's mood, if it has one. */
  readonly mood: NpcMood | null;
  /** The lines in order. */
  readonly steps: readonly NpcLine[];
  /** Every slot it names: speakers and those spoken to. */
  readonly slots: readonly string[];
}

/** One line of a conversation: who says it and to whom (figure ids; a shade speaks as the fallen's id). */
export interface TalkLine {
  readonly line: NpcLine;
  readonly speaker: string;
  readonly listener: string;
  /** The speaker is dead: a shade, heard far off from where it fell. */
  readonly shade?: boolean;
}

export interface TalkPlan {
  /** "remark": a single line (gossip, a shade at its grave, a killer hearing the dead), held as a conversation of one. */
  readonly kind: "comrades" | "enemies" | "haunting" | "remark";
  readonly name: string;
  readonly lines: readonly TalkLine[];
}

const distance = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)));

/**
 * A kingdom's comrade exchanges whose every line can be played, in a stable order. An exchange with a line not yet
 * recorded is not offered: it would break off in the middle.
 */
export function comradeExchanges(library: NpcLibrary, kingdom: GambitKingdom): Exchange[] {
  const groups = new Map<string, NpcLine[]>();
  for (const line of library.lines) {
    if (line.event !== "talk" || line.talk?.kind !== "comrades" || voiceKingdom(line.voice) !== kingdom) continue;
    let list = groups.get(line.talk.exchange);
    if (!list) groups.set(line.talk.exchange, (list = []));
    list.push(line);
  }
  const out: Exchange[] = [];
  for (const [name, lines] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
    const steps = [...lines].sort((a, b) => (a.talk?.step ?? 0) - (b.talk?.step ?? 0));
    if (steps.length < 2 || !steps.every((line) => library.playable(line.id))) continue;
    const slots = new Set<string>();
    for (const line of steps) { slots.add(voiceSlot(line.voice)); if (line.talk && line.talk.with !== "enemy") slots.add(line.talk.with); }
    out.push({ name, kingdom, when: steps[0].talk?.when ?? "any", mood: steps[0].mood ?? null, steps, slots: [...slots] });
  }
  return out;
}

/**
 * Casts an exchange from the standing figures of its kingdom's side: each slot a figure of that voice, all within
 * `reach` of each other, the opener bonded (at least COMRADE) to whoever it opens to. The cast with the strongest bonds,
 * or null.
 */
export function castExchange(exchange: Exchange, figures: readonly TalkFigure[], bond: (a: string, b: string) => number, reach = TALK_REACH): { cast: ReadonlyMap<string, TalkFigure>; bond: number } | null {
  const slots = exchange.slots;
  const pools = slots.map((slot) => figures.filter((figure) => voiceSlot(figure.voice) === slot && voiceKingdom(figure.voice) === exchange.kingdom));
  if (pools.some((pool) => pool.length === 0)) return null;
  const opener = voiceSlot(exchange.steps[0].voice), to = exchange.steps[0].talk?.with ?? "";
  let best: { cast: Map<string, TalkFigure>; bond: number } | null = null;
  const pick: TalkFigure[] = [];
  const walk = (i: number) => {
    if (i === slots.length) {
      const cast = new Map(slots.map((slot, k) => [slot, pick[k]] as const));
      const a = cast.get(opener), b = cast.get(to);
      if (!a || !b || bond(a.id, b.id) < COMRADE) return;
      let total = 0;
      for (let x = 0; x < pick.length; x += 1) for (let y = x + 1; y < pick.length; y += 1) total += bond(pick[x].id, pick[y].id);
      if (!best || total > best.bond) best = { cast, bond: total };
      return;
    }
    for (const figure of pools[i]) {
      if (pick.includes(figure) || pick.some((other) => distance(other.square, figure.square) > reach)) continue;
      pick.push(figure);
      walk(i + 1);
      pick.pop();
    }
  };
  walk(0);
  return best;
}

/** An exchange as a plan of who says each line to whom. */
export function comradePlan(exchange: Exchange, cast: ReadonlyMap<string, TalkFigure>): TalkPlan {
  return {
    kind: "comrades", name: exchange.name,
    lines: exchange.steps.map((line) => ({ line, speaker: cast.get(voiceSlot(line.voice))!.id, listener: cast.get(line.talk?.with ?? "")?.id ?? cast.get(voiceSlot(exchange.steps[0].voice))!.id })),
  };
}

/**
 * The comrade exchange to hold now, of those that can be cast: the phase's own (or any), the opener's mood first, then
 * the strongest bonds; among equals, the seed chooses. Null when none can be cast.
 */
export function chooseComrades(
  exchanges: readonly Exchange[], figures: readonly TalkFigure[], bond: (a: string, b: string) => number,
  phase: Exclude<TalkWhen, "any">, moodOf: (id: string) => NpcMood | null, random: Random, recent: ReadonlySet<string> = new Set(),
): TalkPlan | null {
  const options: { plan: TalkPlan; score: number }[] = [];
  for (const exchange of exchanges) {
    if (!fitsPhase(exchange.when, phase) || recent.has(exchange.name)) continue;
    const cast = castExchange(exchange, figures, bond);
    if (!cast) continue;
    const plan = comradePlan(exchange, cast.cast);
    const mood = moodOf(plan.lines[0].speaker);
    // A mood the opener has picks its exchange; an exchange in a mood the opener does not have is passed over.
    if (exchange.mood && exchange.mood !== mood) continue;
    const score = (exchange.mood ? 3 : 0) + (exchange.when === phase ? 1 : 0) + Math.min(3, cast.bond / 3) + random() * .5;
    options.push({ plan, score });
  }
  options.sort((a, b) => b.score - a.score || a.plan.name.localeCompare(b.plan.name));
  return options[0]?.plan ?? null;
}

/**
 * An exchange between adjacent enemies: one figure's opener said to an enemy beside it, and that enemy's reply. Every
 * pair standing within ENEMY_REACH whose voices have both is a candidate; the seed chooses among them.
 */
export function chooseEnemies(library: NpcLibrary, figures: readonly TalkFigure[], phase: Exclude<TalkWhen, "any">, random: Random): TalkPlan | null {
  const pairs: { a: TalkFigure; b: TalkFigure; opener: NpcLine; reply: NpcLine }[] = [];
  const lines = (voice: string, step: number) => library.find(voice, "talk").filter((line) => line.talk?.kind === "enemies" && line.talk.step === step && fitsPhase(line.talk.when, phase));
  for (const a of figures) {
    const openers = lines(a.voice, 1);
    if (openers.length === 0) continue;
    for (const b of figures) {
      if (a.side === b.side || distance(a.square, b.square) > ENEMY_REACH) continue;
      // The reply of the same exchange, from the enemy whose voice has it (the brother's p1 is answered by a p2).
      for (const opener of openers) {
        const reply = lines(b.voice, 2).find((line) => line.talk?.exchange === opener.talk?.exchange);
        if (reply) pairs.push({ a, b, opener, reply });
      }
    }
  }
  if (pairs.length === 0) return null;
  pairs.sort((x, y) => x.a.square.localeCompare(y.a.square) || x.b.square.localeCompare(y.b.square) || x.opener.id.localeCompare(y.opener.id));
  const pair = pairs[Math.min(pairs.length - 1, Math.floor(random() * pairs.length))];
  return { kind: "enemies", name: pair.opener.talk!.exchange, lines: [{ line: pair.opener, speaker: pair.a.id, listener: pair.b.id }, { line: pair.reply, speaker: pair.b.id, listener: pair.a.id }] };
}

/** A conversation under way: the line it is on, whether a move cut it, and whether it may pick back up. */
export class Conversation {
  index = 0;
  state: "talking" | "cut" | "done" = "talking";
  cutPly = -1;
  /** Times it has been picked back up. */
  resumed = 0;

  constructor(readonly plan: TalkPlan, readonly ply: number) {}

  get current(): TalkLine | null {
    return this.state === "done" ? null : this.plan.lines[this.index] ?? null;
  }

  /** Everyone it involves (figure ids). */
  get cast(): string[] {
    const ids = new Set<string>();
    for (const line of this.plan.lines) { ids.add(line.speaker); ids.add(line.listener); }
    return [...ids];
  }

  /** The current line has been said: on to the next, or done. */
  advance(): void {
    if (this.state !== "talking") return;
    this.index += 1;
    if (this.index >= this.plan.lines.length) this.state = "done";
  }

  /** A move or a louder line cut it at the current line (said in part, or not yet said). */
  cut(ply: number): void {
    if (this.state !== "talking") return;
    this.state = "cut";
    this.cutPly = ply;
  }

  /**
   * Whether it may be picked back up at `ply`: cut within RESUME_PLIES, its living figures all still standing (`squareOf`
   * is null for one that fell) and within reach of each other, picked up at most once, and never a haunting (the dead
   * do not pick up where they left off) or a single remark.
   */
  resumable(ply: number, squareOf: (id: string) => string | null, reach = this.plan.kind === "enemies" ? ENEMY_REACH : TALK_REACH): boolean {
    if (this.state !== "cut" || this.plan.kind === "haunting" || this.plan.kind === "remark" || this.resumed >= 1 || ply - this.cutPly > RESUME_PLIES) return false;
    const squares: string[] = [];
    for (const id of this.cast) {
      const square = squareOf(id);
      if (!square) return false;
      squares.push(square);
    }
    for (let i = 0; i < squares.length; i += 1) for (let j = i + 1; j < squares.length; j += 1) if (distance(squares[i], squares[j]) > reach) return false;
    return true;
  }

  /** Picked back up: the cut line is said again (after its speaker's `resume`). */
  resume(): void {
    if (this.state !== "cut") return;
    this.state = "talking";
    this.resumed += 1;
  }

  /** Let go: the moment has passed. */
  end(): void {
    this.state = "done";
  }
}
