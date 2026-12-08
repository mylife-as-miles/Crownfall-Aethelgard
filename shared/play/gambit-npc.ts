/**
 * The minds behind the pieces' voices (web/sound-design/gambit/NPC.md): the line library every other npc module asks.
 *
 * The lines themselves are written by the sound thread in web/sound-design/gambit/plan.json (`"role": "npc"`) and
 * published by `make.py build` as ./gambit-npc-lines.ts (NPC_LINES). That table lists every line written, recorded or
 * not; a line is played only when its clip exists (`has`, the mixer's GAMBIT_CLIPS), so a line that is written but not
 * yet recorded is passed over and the game never breaks.
 *
 * The other modules:
 * - ./gambit-npc-persona.ts: each figure's traits, seeded from the match and its identity;
 * - ./gambit-npc-mood.ts: its mood, read from the battle memory and decaying over plies;
 * - ./gambit-npc-reputation.ts: the unseen hand's reputation, kept across games;
 * - ./gambit-npc-talk.ts: conversations, cut by a move and picked back up;
 * - ./gambit-npc-director.ts: one director over every voice: priorities, budgets, what the quiet stretches hold;
 * - ./gambit-npc-presence.ts: the body agreeing with the voice (who looks at whom, the hand, the graves).
 *
 * Pure: no audio, no three.js, no clocks. The chances come from the match seed and the move list, as the barks' do.
 */
import { peekBag, takeFromBag, type GambitKingdom, type Random } from "./gambit-sound";
import { LINE_REST_PLIES, type BarkMemory } from "./gambit-barks";

import type { NpcEvent, NpcLine, NpcMood, NpcTalk } from "./gambit-npc-lines";

export type { NpcEvent, NpcLine, NpcMood, NpcTalk };
export const NPC_MOODS = ["afraid", "resolute", "grieving", "angry", "broken"] as const satisfies readonly NpcMood[];
export type TalkWhen = NpcTalk["when"];

/** A voice as the barks name it ("empire_p1") from the plan's ("empire.p1"). */
export function voiceKey(voice: string): string {
  return voice.replace(".", "_");
}

/** The slot of a voice ("p1", "q"). */
export function voiceSlot(voice: string): string {
  const key = voiceKey(voice);
  return key.slice(key.indexOf("_") + 1);
}

export function voiceKingdom(voice: string): GambitKingdom {
  const key = voiceKey(voice);
  return key.slice(0, key.indexOf("_")) as GambitKingdom;
}

/** Where in a game it is: the opening (the first 16 plies), the end (from ply 60, or with 12 figures or fewer left besides the kings), or between. */
export function gamePhase(ply: number, figuresLeft = 30): Exclude<TalkWhen, "any"> {
  if (ply >= 60 || figuresLeft <= 12) return "late";
  return ply < 16 ? "early" : "mid";
}

/** A line fits the phase: its own, or any. */
export function fitsPhase(when: TalkWhen | undefined, phase: Exclude<TalkWhen, "any">): boolean {
  return !when || when === "any" || when === phase;
}

export interface NpcFilter {
  ctx?: string;
  mood?: NpcMood | null;
  about?: string;
}

/**
 * The lines, indexed by voice and event. `has` says whether a clip can be played (the mixer's manifest has it); the
 * library hands out only those, but knows every line written (`written`) for the reels and the docs.
 */
export class NpcLibrary {
  private readonly byVoice = new Map<string, NpcLine[]>();
  private readonly byId = new Map<string, NpcLine>();
  private readonly all: readonly NpcLine[];

  constructor(lines: readonly NpcLine[], private readonly has: (id: string) => boolean = () => true) {
    this.all = lines;
    for (const line of lines) {
      const key = `${voiceKey(line.voice)}|${line.event}`;
      let list = this.byVoice.get(key);
      if (!list) this.byVoice.set(key, (list = []));
      list.push(line);
      this.byId.set(line.id, line);
    }
  }

  /** Every line written, recorded or not. */
  get lines(): readonly NpcLine[] { return this.all; }

  line(id: string): NpcLine | null { return this.byId.get(id) ?? null; }

  playable(id: string): boolean { return this.byId.has(id) && this.has(id); }

  /**
   * A voice's playable lines for an event. A filter field narrows to lines that carry exactly that value; `mood: null`
   * asks for the lines without a mood.
   */
  find(voice: string, event: NpcEvent, filter: NpcFilter = {}): NpcLine[] {
    return this.written(voice, event, filter).filter((line) => this.has(line.id));
  }

  /** As find, recorded or not. */
  written(voice: string, event: NpcEvent, filter: NpcFilter = {}): NpcLine[] {
    const list = this.byVoice.get(`${voiceKey(voice)}|${event}`);
    if (!list) return [];
    return list.filter((line) => (filter.ctx === undefined || line.ctx === filter.ctx)
      && (filter.mood === undefined || (filter.mood === null ? !line.mood : line.mood === filter.mood))
      && (filter.about === undefined || line.about === filter.about));
  }
}

/**
 * The line a voice would say from `options` (one shuffle bag per `key`, kept across games so a rematch hears
 * something else), without taking it: null when there is none, when it was the last line heard, or when it was said
 * within LINE_REST_PLIES of `ply`. The same bags and rests as the barks (gambit-barks.ts nextBark).
 */
export function nextNpcLine(options: readonly NpcLine[], key: string, memory: BarkMemory, random: Random, ply?: number): NpcLine | null {
  if (options.length === 0) return null;
  const ids = options.map((line) => line.id);
  const state = (memory.bags[`npc:${key}`] ??= { bag: [] });
  // A line that left the playable set since the bag was filled (it cannot be: the manifest is fixed) is skipped all the same.
  while (state.bag.length && !ids.includes(state.bag[state.bag.length - 1])) state.bag.pop();
  const id = peekBag(ids, state, random);
  if (id === memory.last) return null;
  const said = memory.saidAt?.[id];
  if (ply !== undefined && said !== undefined && ply - said < LINE_REST_PLIES) return null;
  return options.find((line) => line.id === id) ?? null;
}

/** The line nextNpcLine gave has sounded: it leaves its bag, and its speaker rests from this ply (`rest`, its voice by default). */
export function takeNpcLine(key: string, memory: BarkMemory, ply: number, rest?: string): string | null {
  const state = memory.bags[`npc:${key}`];
  if (!state?.bag.length) return null;
  const id = takeFromBag(state);
  memory.last = id;
  (memory.saidAt ??= {})[id] = ply;
  if (rest) memory.spokeAt[rest] = ply;
  return id;
}

/** The shuffle bag a line is drawn from (nextNpcLine's `key`): one per voice, event and context, mood or subject. */
export function npcBagKey(line: Pick<NpcLine, "voice" | "event" | "ctx" | "mood" | "about">): string {
  const variant = line.ctx ?? line.mood ?? line.about;
  return `${voiceKey(line.voice)}:${line.event}${variant ? `:${variant}` : ""}`;
}

/** The key the shades rest under: a dead voice is not the living one who shares it. */
export function shadeRest(voice: string): string {
  return `${voiceKey(voice)}~shade`;
}

/** Whether a clip is a shade's (a fallen piece speaking): the subtitles name it as the dead. */
export function isShadeClip(clip: string): boolean {
  return /^(ivory|sun|empire|kwind)_(p[12]|[nbrqk])_shade_/.test(clip);
}
