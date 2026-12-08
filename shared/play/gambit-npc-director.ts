/**
 * One director over every voice on the board (NPC.md "The director"): who may speak, when, and how often, so the board
 * stays rare enough to chill.
 *
 * Priorities (a higher tier cuts a lower one that is sounding; a lower one waits for the floor):
 *
 * | Tier | What                                                                      | Ruled by                       |
 * |------|---------------------------------------------------------------------------|--------------------------------|
 * | 0    | a plea, a death cry, a king's line, a whisper of the fallen               | the mixer's floor (always win) |
 * | 1    | the barks; a lifted piece's mood; the hand's trust, dread and put-back;   | gambit-barks.ts, and here      |
 * |      | the inner voice of a carried piece                                        |                                |
 * | 2    | talk: comrade and enemy exchanges, a resume, a shade's words to its       | here and gambit-npc-talk.ts    |
 * |      | killer and the answer, gossip, a living piece hearing the dead            |                                |
 * | 3    | the ambient: a shade at its grave, a shade drifting through the hall      | here                           |
 *
 * The floor stays the barks' (gambit-barks.ts barkMaySound): nothing over another voice, six seconds (BARK_GAP)
 * between unrelated lines, TALK_GAP between the lines of one exchange. The budgets below are on top of it.
 *
 * What a quiet stretch holds (planQuiet): once the board has settled and someone is thinking (the player or the
 * computer), after QUIET_FIRST seconds and then every QUIET_AGAIN, the director tries, in this order, each with its
 * chance from the match seed and the move list: a shade's words to its killer (and the killer's answer), gossip about a
 * notable death or a check, a shade at its grave beside the living, a comrade exchange, an enemy exchange, a killer
 * hearing the dead unprompted. The first that is drawn, fits the budgets and can be said is held.
 *
 * Pure: the clock is passed in (seconds), the chances are passed in (seeded by the caller from the move list).
 */
import { VETERAN, type BattleMemory, type Rank, type Side } from "./battle-memory";
import { barkSeed, seededRandom, type BarkMemory } from "./gambit-barks";
import { gamePhase, nextNpcLine, shadeRest, voiceKey, type NpcLibrary, type NpcLine, type NpcMood } from "./gambit-npc";
import type { Mood } from "./gambit-npc-mood";
import type { Persona } from "./gambit-npc-persona";
import { chooseComrades, chooseEnemies, comradeExchanges, type Exchange, type TalkFigure, type TalkPlan } from "./gambit-npc-talk";
import { pawnSlot, voiceId, type GambitKingdom, type Random } from "./gambit-sound";

export type NpcTier = 1 | 2 | 3;

/** What the budgets count. */
export type NpcKind = "exchange" | "enemy" | "resume" | "haunting" | "grave" | "drift" | "haunted" | "gossip" | "trance" | "hand" | "putback" | "moodMoved" | "chorus";

export const NPC_TIER: Readonly<Record<NpcKind, NpcTier>> = {
  moodMoved: 1, hand: 1, putback: 1, trance: 1,
  exchange: 2, enemy: 2, resume: 2, haunting: 2, gossip: 2, haunted: 2,
  grave: 3, drift: 3, chorus: 3,
};

/** The most of each kind in one game. */
export const PER_GAME: Readonly<Record<NpcKind, number>> = {
  exchange: 6, enemy: 3, resume: 2, haunting: 3, grave: 4, drift: 6, haunted: 3, gossip: 3, trance: 4, hand: 3, putback: 3, moodMoved: 10, chorus: 1,
};

/**
 * At most this many moments start in any minute: of talk and the dead together (`all`: an exchange is one moment, its
 * resume none), of the dead, of talk; and of the hand's own lines (trust or dread, a put-back, the inner voice), which
 * answer the player's hand and are counted apart. A lifted piece's mood replaces a bark and is held to its game budget.
 */
export const PER_MINUTE = { all: 3, shades: 2, hand: 1, talk: 2 } as const;
const SHADES = new Set<NpcKind>(["haunting", "grave", "drift"]);
const HANDS = new Set<NpcKind>(["hand", "putback", "trance"]);
const TALK = new Set<NpcKind>(["exchange", "enemy", "resume", "gossip", "haunted"]);
/**
 * A voice that spoke this ply or the last does not open or join talk, a shade or gossip (the next line of its own
 * exchange excepted). Shorter than the barks' rest (VOICE_REST_PLIES, eight plies): a piece that cried out as it was
 * moved may still talk to its comrade in the quiet stretch two moves on, as a person would; the per-minute and per-game
 * budgets keep any one voice rare.
 */
export const NPC_VOICE_REST = 2;

/** Seconds of quiet after a move settles before the director tries, then between tries. */
export const QUIET_FIRST = [5, 9] as const;
export const QUIET_AGAIN = [12, 20] as const;
/** At most this many tries in one quiet stretch (one move's wait). */
export const QUIET_TRIES = 4;
/** Seconds a piece must be carried before its inner voice may speak, and how often it does. */
export const TRANCE_AFTER = 2.2;
export const TRANCE_CHANCE = .45;
/** How often a set-down piece says so, once the budgets allow. */
export const PUTBACK_CHANCE = .5;
/** How often a lifted piece's line is said in its mood rather than the plain one, when it has one. */
export const MOOD_MOVED_CHANCE = .65;
/** How often a whisper of the fallen is one of the dead the board has made, in its own voice. */
export const DRIFT_CHANCE = .6;

/** The chances of what a quiet stretch holds, before persona tilts them. */
export const QUIET_CHANCE = { haunting: .5, gossip: .6, grave: .4, exchange: .5, enemy: .35, haunted: .25 } as const;
/** Plies after a death in which each of its moments may come. */
export const WINDOW = { haunting: [2, 18], gossip: [1, 3], grave: [1, 14], haunted: [1, 12] } as const;

/** A rolling count of what has been said: per game, per minute. */
export class NpcBudget {
  private readonly game = new Map<NpcKind, number>();
  /** The last starts (seconds, kind), newest last; at most 16 are kept, which covers any minute the limits allow. */
  private readonly starts: { at: number; kind: NpcKind }[] = [];

  newGame(): void {
    this.game.clear();
    this.starts.length = 0;
  }

  count(kind: NpcKind): number { return this.game.get(kind) ?? 0; }

  /**
   * Whether a moment of `kind` may start at `now`. A resume continues a moment already counted: only its own per-game
   * limit applies to it, not the minute's.
   */
  allows(kind: NpcKind, now: number): boolean {
    if (this.count(kind) >= PER_GAME[kind]) return false;
    if (kind === "resume") return true;
    let all = 0, shades = 0, hand = 0, talk = 0;
    for (const start of this.starts) {
      if (now - start.at >= 60) continue;
      if (NPC_TIER[start.kind] > 1) all += 1;
      if (SHADES.has(start.kind)) shades += 1;
      if (HANDS.has(start.kind)) hand += 1;
      if (TALK.has(start.kind)) talk += 1;
    }
    if (NPC_TIER[kind] > 1 && all >= PER_MINUTE.all) return false;
    if (SHADES.has(kind) && shades >= PER_MINUTE.shades) return false;
    if (HANDS.has(kind) && hand >= PER_MINUTE.hand) return false;
    return !(TALK.has(kind) && talk >= PER_MINUTE.talk);
  }

  spend(kind: NpcKind, now: number): void {
    this.game.set(kind, this.count(kind) + 1);
    if (kind === "resume") return;
    this.starts.push({ at: now, kind });
    if (this.starts.length > 16) this.starts.shift();
  }
}

/** A figure standing on the board, as the director knows it. */
export interface NpcFigure extends TalkFigure {
  readonly rank: Rank;
}

/** What the director reads to decide (built by the adapter when it asks, never per frame). */
export interface NpcWorld {
  readonly ply: number;
  readonly memory: BattleMemory;
  readonly kingdoms: Readonly<Record<Side, GambitKingdom>>;
  /** The figures standing, with their voices. */
  readonly figures: readonly NpcFigure[];
  readonly library: NpcLibrary;
  readonly barks: BarkMemory;
  mood(id: string): Mood;
  persona(id: string): Persona;
  /** Moments already held this game (a death haunts its killer once, a grave speaks once): keys from planQuiet. */
  readonly done: ReadonlySet<string>;
  /** Comrade exchanges held lately (by name), so the next is another. */
  readonly recentExchanges?: ReadonlySet<string>;
}

/** What one quiet try holds. */
export type QuietPlan =
  | { readonly kind: "haunting"; readonly key: string; readonly plan: TalkPlan; readonly grave: string }
  | { readonly kind: "gossip"; readonly key: string; readonly line: NpcLine; readonly speaker: string; readonly about: string }
  | { readonly kind: "grave"; readonly key: string; readonly line: NpcLine; readonly fallen: string; readonly grave: string }
  | { readonly kind: "exchange" | "enemy"; readonly key: string; readonly plan: TalkPlan }
  | { readonly kind: "haunted"; readonly key: string; readonly line: NpcLine; readonly speaker: string; readonly grave: string };

/** The voice a figure of the memory speaks in, living or dead: its kingdom's, by what it is (a crowned Pawn speaks as what it became). */
export function soldierVoice(kingdoms: Readonly<Record<Side, GambitKingdom>>, soldier: { side: Side; kind: Rank; origin: string }): string {
  return voiceId(kingdoms[soldier.side], soldier.kind, pawnSlot(soldier.origin));
}

const rested = (barks: BarkMemory, key: string, ply: number) => { const at = barks.spokeAt[key]; return at === undefined || ply - at >= NPC_VOICE_REST; };

/** The comrade exchanges of a kingdom, cached per library (the adapter's library is fixed for the session). */
const exchangeCache = new WeakMap<NpcLibrary, Map<GambitKingdom, Exchange[]>>();
function exchangesOf(library: NpcLibrary, kingdom: GambitKingdom): Exchange[] {
  let byKingdom = exchangeCache.get(library);
  if (!byKingdom) exchangeCache.set(library, (byKingdom = new Map()));
  let list = byKingdom.get(kingdom);
  if (!list) byKingdom.set(kingdom, (list = comradeExchanges(library, kingdom)));
  return list;
}

/** The seeded chance of one quiet try's candidate: the same game, the same try, the same answer. */
export function quietRandom(sanMoves: readonly string[], tries: number, what: string): Random {
  return seededRandom(barkSeed(sanMoves, `npc:quiet:${tries}:${what}`));
}

/**
 * What a quiet try holds, or null: the candidates in their order, each with its chance (`random(kind)` gives each its
 * own seeded draw), the budgets (`allows`) and the voices' rests. Nothing is spent here: the adapter spends when the
 * first line sounds.
 */
export function planQuiet(world: NpcWorld, allows: (kind: NpcKind) => boolean, random: (what: string) => Random): QuietPlan | null {
  const { memory, ply, library, barks, kingdoms } = world;
  const standing = new Map(world.figures.map((figure) => [figure.id, figure] as const));
  const phase = gamePhase(ply, world.figures.filter((figure) => figure.rank !== "k").length);
  const falls = [...memory.falls].reverse();
  const age = (fallPly: number) => ply - 1 - fallPly;
  const roll = (what: string, chance: number) => random(what)() < chance;

  // A shade's words to its killer, and the killer's answer.
  if (allows("haunting")) {
    for (const fall of falls) {
      const killer = standing.get(fall.killer), victim = memory.soldier(fall.victim);
      const key = `haunting:${fall.ply}`;
      if (!killer || !victim || world.done.has(key) || age(fall.ply) < WINDOW.haunting[0] || age(fall.ply) > WINDOW.haunting[1]) continue;
      const shadeVoice = soldierVoice(kingdoms, victim);
      if (!rested(barks, shadeRest(shadeVoice), ply)) continue;
      const words = nextNpcLine(library.find(shadeVoice, "shade", { ctx: "killer" }), `${shadeVoice}:shade:killer`, barks, random(`${key}:line`), ply);
      if (!words) continue;
      const persona = world.persona(killer.id);
      if (!roll(key, QUIET_CHANCE.haunting + .2 * (1 - persona.faith) - .1)) break;
      const answer = rested(barks, killer.voice, ply) ? nextNpcLine(library.find(killer.voice, "haunted"), `${killer.voice}:haunted`, barks, random(`${key}:answer`), ply) : null;
      const lines = [{ line: words, speaker: victim.id, listener: killer.id, shade: true }];
      if (answer) lines.push({ line: answer, speaker: killer.id, listener: victim.id, shade: false });
      return { kind: "haunting", key, plan: { kind: "haunting", name: key, lines }, grave: fall.square };
    }
  }

  // Gossip about a notable death a move or two ago, or a check: by a figure whose voice talks of it.
  if (allows("gossip")) {
    const topics: { about: string; key: string; side: Side | null }[] = [];
    for (const fall of falls) {
      if (age(fall.ply) < WINDOW.gossip[0] || age(fall.ply) > WINDOW.gossip[1]) continue;
      const about = fall.renown >= VETERAN ? "veteran" : fall.victimKind;
      topics.push({ about, key: `gossip:${fall.ply}`, side: fall.side });
      if (about === "veteran") topics.push({ about: fall.victimKind, key: `gossip:${fall.ply}`, side: fall.side });
    }
    const checked = lastCheck(memory, ply);
    if (checked) topics.push({ about: "check", key: `gossip:check:${checked.ply}`, side: checked.side });
    for (const topic of topics) {
      if (world.done.has(topic.key)) continue;
      const speakers = world.figures.filter((figure) => (topic.side === null || figure.side === topic.side) && rested(barks, figure.voice, ply)
        && library.find(figure.voice, "gossip", { about: topic.about }).length);
      if (speakers.length === 0) continue;
      if (!roll(topic.key, QUIET_CHANCE.gossip)) break;
      const pick = random(`${topic.key}:who`);
      const speaker = speakers[Math.min(speakers.length - 1, Math.floor(pick() * speakers.length))];
      const line = nextNpcLine(library.find(speaker.voice, "gossip", { about: topic.about }), `${speaker.voice}:gossip:${topic.about}`, barks, pick, ply);
      if (line) return { kind: "gossip", key: topic.key, line, speaker: speaker.id, about: topic.about };
    }
  }

  // A shade at its grave, with the living beside it.
  if (allows("grave")) {
    for (const fall of falls) {
      const key = `grave:${fall.ply}`;
      if (world.done.has(key) || age(fall.ply) < WINDOW.grave[0] || age(fall.ply) > WINDOW.grave[1]) continue;
      const near = world.figures.filter((figure) => steps(figure.square, fall.square) <= 1);
      if (near.length === 0) continue;
      const victim = memory.soldier(fall.victim)!;
      const voice = soldierVoice(kingdoms, victim);
      if (!rested(barks, shadeRest(voice), ply)) continue;
      const line = nextNpcLine(library.find(voice, "shade", { ctx: "grave" }), `${voice}:shade:grave`, barks, random(`${key}:line`), ply);
      if (!line) continue;
      const onIt = near.some((figure) => figure.square === fall.square);
      if (!roll(key, QUIET_CHANCE.grave + (onIt ? .2 : 0))) break;
      return { kind: "grave", key, line, fallen: victim.id, grave: fall.square };
    }
  }

  // Comrades, in a quiet stretch: the side to move's first, then the other's.
  if (allows("exchange")) {
    const order: Side[] = ply % 2 === 0 ? ["w", "b"] : ["b", "w"];
    for (const side of order) {
      const figures = world.figures.filter((figure) => figure.side === side && rested(barks, figure.voice, ply));
      const plan = chooseComrades(exchangesOf(library, kingdoms[side]), figures, (a, b) => memory.bond(a, b), phase,
        (id) => world.mood(id).dominant, random(`exchange:${side}`), world.recentExchanges);
      if (!plan) continue;
      const opener = world.persona(plan.lines[0].speaker);
      if (!roll(`exchange:${side}:go`, QUIET_CHANCE.exchange + .2 * (opener.loyalty - .5))) continue;
      return { kind: "exchange", key: `exchange:${plan.name}`, plan };
    }
  }

  // Enemies standing side by side.
  if (allows("enemy")) {
    const figures = world.figures.filter((figure) => rested(barks, figure.voice, ply));
    const plan = chooseEnemies(library, figures, phase, random("enemy:pick"));
    if (plan && !world.done.has(`enemy:${plan.name}`) && roll("enemy:go", QUIET_CHANCE.enemy + .15 * (world.persona(plan.lines[0].speaker).bitterness - .5))) {
      return { kind: "enemy", key: `enemy:${plan.name}`, plan };
    }
  }

  // A killer hears the dead, unprompted.
  if (allows("haunted")) {
    for (const fall of falls) {
      const killer = standing.get(fall.killer), key = `haunted:${fall.ply}`;
      if (!killer || world.done.has(key) || world.done.has(`haunting:${fall.ply}`) || age(fall.ply) < WINDOW.haunted[0] || age(fall.ply) > WINDOW.haunted[1]) continue;
      if (!rested(barks, killer.voice, ply)) continue;
      const line = nextNpcLine(library.find(killer.voice, "haunted"), `${killer.voice}:haunted`, barks, random(`${key}:line`), ply);
      if (!line) continue;
      if (!roll(key, QUIET_CHANCE.haunted + .2 * (1 - world.persona(killer.id).faith) - .1)) break;
      return { kind: "haunted", key, line, speaker: killer.id, grave: fall.square };
    }
  }
  return null;
}

/** The last check within two plies: the side that was checked, and when. */
function lastCheck(memory: BattleMemory, ply: number): { side: Side; ply: number } | null {
  const now = memory.morale(ply), before = memory.morale(Math.max(0, ply - 1));
  for (const side of ["w", "b"] as const) if (now[side].pressure > before[side].pressure + .02 && now[side].pressure >= .05) return { side, ply: ply - 1 };
  return null;
}

const steps = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)));

/** A lifted piece's mood picks its line: afraid (or broken) and resolute (or angry) have their own; grief keeps the plain. */
export function liftedMood(mood: NpcMood | null): "afraid" | "resolute" | null {
  if (mood === "afraid" || mood === "broken") return "afraid";
  if (mood === "resolute" || mood === "angry") return "resolute";
  return null;
}

/**
 * Which of the fallen drifts through the hall for this whisper, in its own voice: one of the dead whose voice has a
 * drift line, the latest dead half the time, otherwise any; null when none can (the plain whisper of the fallen plays).
 */
export function pickDrift(memory: BattleMemory, kingdoms: Readonly<Record<Side, GambitKingdom>>, library: NpcLibrary, barks: BarkMemory, random: Random, ply: number): { fallen: string; line: NpcLine; square: string } | null {
  if (random() >= DRIFT_CHANCE) return null;
  const options: { fallen: string; voice: string; square: string }[] = [];
  for (const fall of memory.falls) {
    const victim = memory.soldier(fall.victim);
    if (!victim) continue;
    const voice = soldierVoice(kingdoms, victim);
    if (library.find(voice, "shade", { ctx: "drift" }).length && rested(barks, shadeRest(voice), ply)) options.push({ fallen: victim.id, voice, square: fall.square });
  }
  if (options.length === 0) return null;
  const chosen = random() < .5 ? options[options.length - 1] : options[Math.min(options.length - 1, Math.floor(random() * options.length))];
  const line = nextNpcLine(library.find(chosen.voice, "shade", { ctx: "drift" }), `${chosen.voice}:shade:drift`, barks, random, ply);
  return line ? { fallen: chosen.fallen, line, square: chosen.square } : null;
}

/**
 * After the beaten king's last word: the beaten side's dead whisper together (their drift and grave lines), the most
 * renowned first, at most `max`. Their lines overlap, far off, as one chorus.
 */
export function mateChorus(memory: BattleMemory, kingdoms: Readonly<Record<Side, GambitKingdom>>, library: NpcLibrary, beaten: Side, max = 3): { fallen: string; line: NpcLine; square: string }[] {
  const out: { fallen: string; line: NpcLine; square: string }[] = [];
  const falls = memory.falls.filter((fall) => fall.side === beaten).sort((a, b) => b.renown - a.renown || b.ply - a.ply);
  const voices = new Set<string>();
  for (const fall of falls) {
    const victim = memory.soldier(fall.victim);
    if (!victim) continue;
    const voice = soldierVoice(kingdoms, victim);
    if (voices.has(voice)) continue;
    const line = library.find(voice, "shade", { ctx: "drift" })[0] ?? library.find(voice, "shade", { ctx: "grave" })[0];
    if (!line) continue;
    voices.add(voice);
    out.push({ fallen: victim.id, line, square: fall.square });
    if (out.length >= max) break;
  }
  return out;
}

/** The key a voice rests under for a line: a shade's own, or the living voice's. */
export function restKey(line: NpcLine): string {
  return line.event === "shade" ? shadeRest(line.voice) : voiceKey(line.voice);
}
