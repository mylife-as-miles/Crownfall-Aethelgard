/**
 * The timeline of a scripted game for the listening reel (tools/reel.py game): two acts played through the real
 * rules (shared/play/gambit-barks.ts and gambit-sound.ts) with the mixer's gains, the voices' floor and the moments of
 * each move as the scene has them, every chance forced to pass so each kind of moment is heard once.
 *
 *   node main-game-vr/node_modules/tsx/dist/cli.mjs web/sound-design/gambit/tools/reel-game.ts <timeline.json>
 *
 * Act one: Aethelgard against Solforiz from the start (murmurs, steps, a threat and its escape, kills with their pleas
 * and cries, a witness, an avenger, a castling, a piece in danger, a check). Act two: Korvenia against Kwind-09 in an
 * endgame (a promotion in two voices, a check and the king's escape, a long silence, checkmate and its downfall).
 * Act four: the minds behind the voices (shared/play/gambit-npc*.ts, web/sound-design/gambit/NPC.md): the dreaded hand,
 * enemies talking, comrades talking and cut by a move and picked back up, a lifted piece in its mood, gossip, a shade to
 * its killer and the killer's answer, a shade at its grave, a put-back, a carried piece's inner voice, a dead piece
 * drifting through the hall in its own voice. Lines written but not yet recorded are subtitled "[not yet recorded]"
 * and silent. `... <timeline.json> npc` writes act four alone.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Chess, type Move } from "chess.js";
import { GAMBIT_CLIPS } from "../../../src/audio/gambit-assets";
import {
  ANSWER_GAP, barkGap, barkMaySound, emptyBarkMemory, moveFacts, newGameBarkMemory, nextAmbientVoice, nextBark, planBarks, planEvents, seededRandom,
  takeAmbientVoice, takeBark, type BarkPlan, type MoveFacts, type PieceAt,
} from "../../../../shared/play/gambit-barks";
import {
  checkClips, emptyPleaMemory, fleshClips, fleshFamily, gearClips, gearOf, KINGDOM_NAMES, mateClips, pawnSlot, pickPlea, speakerFor, stepClips,
  STEP_TIMBRE, strikeClip, tranceClips, voiceId, dropClips, kneelClips, DROP_OF, type GambitKingdom, type GambitRank, type GambitSide,
} from "../../../../shared/play/gambit-sound";
import { BARK_GAP, inDanger } from "../../../../shared/play/gambit-barks";
import { readBattle } from "../../../../shared/play/battle-memory";
import { NPC_LINES } from "../../../../shared/play/gambit-npc-lines";
import { NpcLibrary, nextNpcLine, npcBagKey, voiceKey, type NpcLine } from "../../../../shared/play/gambit-npc";
import { matchKey, PersonaBook } from "../../../../shared/play/gambit-npc-persona";
import { moodOf } from "../../../../shared/play/gambit-npc-mood";
import { DREAD_AT, gameHonour, handFeeling, handLedger, nextReputation, STRANGER } from "../../../../shared/play/gambit-npc-reputation";
import { Conversation, TALK_GAP, type TalkPlan } from "../../../../shared/play/gambit-npc-talk";
import { liftedMood, NpcBudget, NPC_TIER, pickDrift, planQuiet, restKey, type NpcFigure, type NpcKind, type QuietPlan } from "../../../../shared/play/gambit-npc-director";

type Clip = { dur: number; hold?: number; text?: string };
const CLIPS = GAMBIT_CLIPS as Record<string, Clip>;
/** The mixer's family gains (web/src/audio/audioManager.ts GAIN). */
const G = { plea: 1, death: 0.85, check: 0.95, mate: 1.05, whisper: 0.5, start: 0.6, strike: 0.6, flesh: 0.7, gore: 0.45, toll: 0.8, fall: 0.7,
  soul: 1, step: 0.55, promote: 0.8, bark: 0.9, trance: 0.55, gear: 0.5, drop: 0.6 };
const RANK = { p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen", k: "King" } as const;

interface Event { t: number; clip: string; gain: number; pan: number; send?: number; hall?: "wound" | "shade"; until?: number; lowpass?: number }
interface Caption { from: number; to: number; speaker: string; side: GambitSide | null; text: string }
interface Note { from: number; to: number; text: string }

const events: Event[] = [];
const captions: Caption[] = [];
const notes: Note[] = [];
const acts: Note[] = [];
let floor: { from: number; to: number }[] = [];
let barkUntil = -Infinity;
const memory = emptyBarkMemory();
const pleas = emptyPleaMemory();
const bags = new Map<string, number>();
const next = (clips: string[]) => { const k = clips[0]; const i = bags.get(k) ?? 0; bags.set(k, i + 1); return clips[i % clips.length]; };
const panOf = (square: string) => (square.charCodeAt(0) - 100.5) / 4;

function play(clip: string, t: number, gain: number, pan = 0, extra: Partial<Event> = {}): void {
  if (!CLIPS[clip]) throw new Error(`no clip ${clip}`);
  events.push({ t: +t.toFixed(3), clip, gain, pan: +pan.toFixed(2), ...extra });
}

/** A voice line with words: on the floor (unless it is a bark), with its subtitle as the game shows it. */
function speak(clip: string, t: number, gain: number, side: GambitSide | null, pan: number, extra: Partial<Event> = {}, bark = false): number {
  play(clip, t, gain, pan, { send: 0.14, ...extra });
  const info = CLIPS[clip];
  const end = t + (extra.until !== undefined ? Math.min(info.dur, extra.until - t) : info.dur);
  if (!bark) floor.push({ from: t, to: end });
  if (info.text) {
    const spoken = (info.hold ?? info.dur);
    const cut = extra.until !== undefined ? Math.min(t + spoken, extra.until) : t + spoken;
    const speaker = speakerFor(clip, undefined, side ?? undefined);
    captions.push({ from: +t.toFixed(2), to: +Math.max(cut + 0.6, t + Math.max(1.6, info.text.length / 17), cut + 0.5).toFixed(2),
      speaker: speaker?.name ?? "", side: speaker?.side ?? null, text: info.text });
  }
  return end;
}

class Act {
  game: Chess;
  slots = new Map<string, "p1" | "p2">();
  t: number;
  history: Move[] = [];
  constructor(readonly kingdoms: Record<GambitSide, GambitKingdom>, start: number, title: string, fen?: string) {
    this.game = fen ? new Chess(fen) : new Chess();
    for (const row of this.game.board()) for (const cell of row) if (cell?.type === "p") this.slots.set(cell.square, pawnSlot(cell.square));
    this.t = start;
    acts.push({ from: start, to: start, text: title });
    // Each act is a game of its own: the plies start again (the bags are kept, as they are across rematches).
    Object.assign(memory, newGameBarkMemory(memory));
    // As the game's new memory has it: no plain step remarked yet (Object.assign alone kept the last act's).
    delete memory.steppedAt;
  }

  voiceOf = (piece: PieceAt) => voiceId(this.kingdoms[piece.side], piece.rank, this.slots.get(piece.square) ?? pawnSlot(piece.square));

  /** A bark through the floor, as the mixer has it; with a wait it asks again every 0.1 s. */
  /** [npc-brain] A lifted piece's line in its mood, in place of the plain one (as boardNpc.ts liftedLine). */
  moodLine: ((plan: BarkPlan, facts: MoveFacts, at: number) => string | null) | null = null;

  bark(plan: BarkPlan, facts: MoveFacts, at: number, gap = barkGap(plan.event)): boolean {
    const voice = this.voiceOf(plan.speaker);
    const events_ = planEvents(plan, facts);
    const mood = plan.moment === "lift" && plan.event === "moved" ? this.moodLine?.(plan, facts, at) ?? null : null;
    if (mood) {
      if (!barkMaySound({ voices: floor, barkUntil }, at, CLIPS[mood]?.dur ?? npcDur(mood), gap)) return false;
      barkUntil = sayNpcClip(mood, at, { side: plan.speaker.side, pan: panOf(plan.speaker.square) * 0.7, gain: G.bark });
      return true;
    }
    for (let waited = 0; waited <= (plan.wait ?? 0) + 1e-9; waited += 0.1) {
      const clip = nextBark(voice, events_, memory, () => 0.31, this.history.length);
      if (!clip) return false;
      const t = at + waited;
      if (barkMaySound({ voices: floor, barkUntil }, t, CLIPS[clip].dur, gap)) {
        takeBark(voice, events_, memory, this.history.length);
        barkUntil = speak(clip, t, G.bark, plan.speaker.side, panOf(plan.speaker.square) * 0.7, {}, true);
        return true;
      }
    }
    return false;
  }

  walk(rank: GambitRank, side: GambitSide, from: string, to: string, start: number): number {
    const d = Math.hypot(to.charCodeAt(0) - from.charCodeAt(0), +to[1] - +from[1]);
    const length = 0.55 + 0.36 * d;
    const timbre = STEP_TIMBRE[this.kingdoms[side]][rank];
    const steps = Math.max(2, Math.round(d * 1.8));
    for (let i = 0; i < steps; i += 1) play(next(stepClips(timbre)), start + 0.2 + (i * (length - 0.25)) / steps, G.step * 0.8, panOf(from) * 0.6);
    return length;
  }

  /** One move, as the scene performs it; `note` says what it is. `prefer` picks the moment the reel wants heard. */
  move(san: string, note: string, options: { prefer?: string; think?: number; mate?: boolean } = {}): void {
    const before = this.game.fen();
    const played = this.game.move(san);
    const facts = moveFacts(before, { from: played.from, to: played.to, promotion: played.promotion }, this.history) as MoveFacts;
    this.history.push(played);
    let plans = planBarks(facts, () => 0, { ply: this.history.length, memory, voiceOf: this.voiceOf });
    if (options.prefer) {
      // The reel hears a particular moment of this move (the rules would have rolled for it): the witness, say.
      const want = facts.witnesses.find((w) => w.kind === options.prefer || options.prefer === "witness");
      if (want) plans = [{ event: want.kind, speaker: want, moment: "land", wait: 2.5 }];
    }
    const T = this.t;
    const side = facts.side;
    const kingdom = this.kingdoms[side];
    notes.push({ from: T, to: T + 3.4, text: `${KINGDOM_NAMES[kingdom]}: ${san} - ${note}` });
    play(next(tranceClips("pull")), T, G.trance, panOf(facts.from) * 0.6);
    play(next(gearClips(gearOf(kingdom, facts.rank))), T + 0.12, G.gear, panOf(facts.from) * 0.6);
    for (const plan of plans) if (plan.moment === "lift") this.bark(plan, facts, T + 0.22);
    let land = T + this.walk(facts.rank, side, facts.from, facts.to, T);
    if (facts.capture) {
      // The victim wakes and pleads as the killer comes; the blow waits for its last word, within the grace.
      const enemy = this.kingdoms[facts.capture.side];
      const voice = voiceId(enemy, facts.capture.rank, this.slots.get(facts.capture.square) ?? pawnSlot(facts.capture.square));
      const plea = pickPlea(enemy, facts.capture.rank, pleas, () => 0.4, voice);
      const wake = T + 0.3;
      let blow = land + 0.5;
      if (plea) blow = Math.max(blow, Math.min(wake + (CLIPS[plea.clip].hold ?? CLIPS[plea.clip].dur), land + 0.5 + 1.1));
      if (plea) speak(plea.clip, wake, G.plea, facts.capture.side, panOf(facts.capture.square) * 0.7, { until: blow });
      play(strikeClip(facts.rank), blow, G.strike, panOf(facts.capture.square) * 0.55);
      play(next(fleshClips(fleshFamily(facts.rank))), blow, G.flesh, panOf(facts.capture.square) * 0.55, { send: 1, hall: "wound" });
      speak(`${plea?.voice ?? voice}_death`, blow + 0.18, G.death, facts.capture.side, panOf(facts.capture.square) * 0.7, { send: 0.2 });
      play(facts.capture.rank === "r" || facts.capture.rank === "q" ? "fall_heavy" : "fall_light", blow + 0.6, G.fall);
      play(next(["gore_splat_1", "gore_splat_2", "gore_splat_3"]), blow + 1.05, G.gore, 0, { send: 0.6, hall: "wound" });
      play("soul_release", blow + 2.6, G.soul, panOf(facts.capture.square) * 0.6, { send: 0.45 });
      land = blow + 1.0;
      this.slots.delete(facts.capture.square);
    }
    const slot = this.slots.get(facts.from);
    this.slots.delete(facts.from);
    if (slot && !facts.promotion) this.slots.set(facts.to, slot);
    play(next(tranceClips("release")), land, G.trance, panOf(facts.to) * 0.6);
    play(next(stepClips(STEP_TIMBRE[kingdom][facts.rank])), land, G.step, panOf(facts.to) * 0.6);
    for (const plan of plans) if (plan.moment === "land") this.bark(plan, facts, land + 0.12);
    let end = land + 1.2;
    if (facts.castle) {
      const rookLand = land + 0.2 + this.walk("r", side, facts.castle.rookFrom, facts.castle.rookTo, land + 0.2);
      play(next(tranceClips("release")), rookLand, G.trance, panOf(facts.castle.rookTo) * 0.6);
      for (const plan of plans) if (plan.moment === "rook") this.bark(plan, facts, rookLand + 0.12, ANSWER_GAP);
      end = rookLand + 2.6;
    }
    if (facts.promotion) {
      play("promote", land, G.promote, panOf(facts.to) * 0.5, { send: 0.35 });
      for (const plan of plans) if (plan.moment === "promoted") this.bark(plan, facts, land + 0.3, ANSWER_GAP);
      end = land + 3.2;
    }
    if (facts.check) {
      const king = side === "w" ? "b" : "w";
      play(options.mate ? "mate_toll" : "check_toll", land + 0.05, G.toll * (options.mate ? 1.1 : 1), 0, { send: 0.3 });
      if (options.mate) {
        const defeat = next(mateClips(this.kingdoms[king]));
        const said = speak(defeat, land + 1.55, G.mate, king, 0, { send: 0.3 });
        end = said + 0.5;
      } else {
        const line = next(checkClips(this.kingdoms[king]));
        end = Math.max(end, speak(line, land + 0.95, G.check, king, 0.2, { send: 0.25 }) + 0.6);
      }
    }
    end = Math.max(end, barkUntil + 0.4);
    this.t = end + (options.think ?? 1.6);
  }

  /** A murmur or a line into a long silence, from one of a side's pieces that has one. */
  ambient(side: GambitSide, event: "murmur" | "idle", at: number, note?: string, gap = barkGap(event)): void {
    const kingdom = this.kingdoms[side];
    const present = new Set<string>();
    for (const row of this.game.board()) for (const cell of row) if (cell && cell.color === side) present.add(this.voiceOf({ square: cell.square, rank: cell.type as GambitRank, side }));
    const voice = nextAmbientVoice(kingdom, event, [...present], memory, seededRandom(at * 1000));
    if (!voice) return;
    const clip = `${voice}_${event}_1`;
    // As the scene does: a murmur waits a moment for the other side's to end.
    for (let waited = 0; !barkMaySound({ voices: floor, barkUntil }, at, CLIPS[clip].dur, gap); waited += 0.1, at += 0.1) {
      if (event !== "murmur" || waited >= 2.5) return;
    }
    takeAmbientVoice(kingdom, event, memory);
    barkUntil = speak(clip, at, G.bark, side, side === "w" ? -0.3 : 0.3, {}, true);
    if (note) notes.push({ from: at - 0.3, to: barkUntil + 0.5, text: note });
  }
}

// Act one: Aethelgard (white) against Solforiz (black), from the start.
const one = new Act({ w: "ivory", b: "sun" }, 0.4, "ACT ONE  -  Aethelgard against Solforiz");
play("start_toll", 0.4, G.toll, 0, { send: 0.3 });
speak("start_a", 2.6, G.start, null, 0.3, { send: 0.9 });
notes.push({ from: 0.4, to: 4.6, text: "a game begins: the bell, and the fallen remember" });
one.ambient("w", "murmur", 5.0, "before the first move, the pieces murmur");
one.ambient("b", "murmur", 9.0);
one.t = 19.5;
const pace = { think: 5 };
one.move("e4", "a footsoldier lifted by the unseen hand", pace);
one.move("d5", "its step puts the white pawn in reach", pace);
one.move("e5", "the threatened pawn steps out of reach", pace);
one.move("Nc6", "a knight leaps", pace);
one.move("Nf3", "a knight leaps", pace);
one.move("Qd6", "the queen is walked to where a pawn can take her", pace);
one.move("exd6", "the queen wakes and begs, and dies; a comrade beside her sees it", { prefer: "witness", think: 4.2 });
one.move("cxd6", "a pawn takes the one who killed its queen", pace);
one.move("Bb5", "a bishop moved", pace);
one.move("Bd7", "a bishop moved", pace);
one.move("O-O", "the king walks behind his rook, and the rook answers", pace);
one.move("e6", "a step", pace);
one.move("Be2", "the bishop is pulled back", pace);

// Act two: Korvenia (white) against Kwind-09 (black): a promotion, a piece beside the enemy king, a king's own kill.
const two = new Act({ w: "empire", b: "kwind" }, one.t + 3, "ACT TWO  -  Korvenia against Kwind-09", "8/P5k1/8/8/8/8/6PP/R5K1 w - - 0 1");
floor = []; barkUntil = -Infinity;
two.move("a8=Q", "a footsoldier's last step, and the same piece remade, in its new voice", pace);
two.move("Kh6", "the king steps aside", pace);
two.move("Ra5", "a rook moved", pace);
two.move("Kg6", "the king steps aside", pace);
two.move("Rf5", "the rook is set down beside the enemy king", pace);
two.move("Kxf5", "the king kills with his own hands", pace);

// Act three: the same kingdoms, the end: checks, the king's escape, a long silence, checkmate and the downfall.
const three = new Act({ w: "empire", b: "kwind" }, two.t + 3, "ACT THREE  -  the end of a game", "6k1/5pp1/7p/8/8/8/6PP/R2Q2K1 w - - 0 1");
floor = []; barkUntil = -Infinity;
three.move("Qd8+", "check: the bell, and the king under his breath (about half the time)", pace);
three.move("Kh7", "the king steps out of check", pace);
three.ambient("w", "idle", three.t + 0.4, "(after 25 seconds of silence) someone on the side to move speaks into it", 0);
three.t += 4.8;
three.move("Qd3+", "check again", pace);
three.move("Kg8", "the king steps back; his one escape line was said a moment ago, so he is silent", pace);
three.move("Ra8#", "checkmate: the funeral bell, and the beaten king yields (he is never taken)", { mate: true, think: 0 });
const two_ = three;
// The downfall's lines and effects, as its staging could call them (the beaten army lets go, its sovereign kneels).
let at = two_.t + 0.2;
for (const [i, kind] of (["pole", "pole", "blade"] as const).entries()) play(next(dropClips(kind)), at + i * 0.55, G.drop, -0.4 + i * 0.4, { send: 0.25 });
play(next(kneelClips()), at + 1.9, G.drop, 0.2, { send: 0.25 });
notes.push({ from: at, to: at + 3, text: "the downfall: weapons fall on the stone, an armoured knee comes down" });
at += 3.0;
for (const [side, event, note] of [["b", "despair", "the beaten army's despair"], ["w", "victory", "the victors' relief"]] as const) {
  const kingdom = two_.kingdoms[side];
  const clip = `${voiceId(kingdom, side === "b" ? "q" : "p", "p1")}_${event}_1`;
  const end = speak(clip, at, G.bark, side, side === "w" ? -0.3 : 0.3, {}, true);
  notes.push({ from: at - 0.2, to: end + 0.4, text: note });
  at = end + 0.8;
}
play("sting_win", at + 0.4, 2, 0);
let duration = at + 9;

// ---------------------------------------------------------------------------------------------- [npc-brain] act four

/** What the bundle has: a line is heard only once recorded (its take measured, its file bundled). */
const TAKES = JSON.parse(readFileSync(new URL("./takes.json", import.meta.url), "utf8")) as Record<string, { dur: number; hold?: number }>;
const recorded = (id: string) => !!TAKES[id] && existsSync(new URL(`../../../src/assets/audio/gambit/${id}.mp3`, import.meta.url));
const LINE = new Map(NPC_LINES.map((line) => [line.id, line]));
/** A line's length: its take's, or, not yet recorded, an estimate from its words. */
function npcDur(id: string): number {
  return TAKES[id]?.dur ?? Math.min(3.6, 0.5 + (LINE.get(id)?.text.length ?? 20) / 14);
}
const placeholders: string[] = [];
let npcUntil = -Infinity;

/**
 * An npc line in the mix (audioManager npcLine): a shade far off in the dead's hall (reel.py's SHADE_HALL replica,
 * low-passed), a carried piece's inner voice close and dry, talk as close as a bark. Unrecorded lines are subtitled and
 * silent. Returns when it ends.
 */
function sayNpcClip(id: string, t: number, options: { side?: GambitSide; pan: number; gain?: number; shade?: boolean; inner?: boolean; tier?: number }): number {
  const dur = npcDur(id), line = LINE.get(id);
  if (recorded(id)) {
    CLIPS[id] ??= { dur, hold: TAKES[id].hold, text: line?.text };
    // The mixer's numbers (audioManager GAIN.shade 0.42 low-passed at 1800 Hz, SHADE_SEND 1.1 into the dead's hall;
    // GAIN.inner 0.75, send 0.04; talk 0.9, send 0.14).
    const extra: Partial<Event> = options.shade ? { send: 1.1, hall: "shade", lowpass: 1800 } : { send: options.inner ? 0.04 : 0.14 };
    speak(id, t, options.shade ? 0.42 : options.inner ? 0.75 : options.gain ?? 0.9, options.shade ? null : options.side ?? null, options.shade ? options.pan * 0.8 : options.inner ? options.pan * 0.35 : options.pan, extra, true);
  } else {
    placeholders.push(id);
    const speaker = speakerFor(id, undefined, options.shade ? undefined : options.side);
    captions.push({ from: +t.toFixed(2), to: +(t + Math.max(1.8, dur + 0.6)).toFixed(2), speaker: speaker?.name ?? "", side: speaker?.side ?? null, text: `${line?.text ?? id}  [not yet recorded]` });
  }
  return t + dur;
}

class NpcAct extends Act {
  readonly library = new NpcLibrary(NPC_LINES);
  readonly budget = new NpcBudget();
  readonly personas: PersonaBook;
  readonly done = new Set<string>();
  readonly recent = new Set<string>();
  honour = 0;
  lifts = 0;

  constructor(kingdoms: Record<GambitSide, GambitKingdom>, start: number, title: string) {
    super(kingdoms, start, title);
    this.personas = new PersonaBook(matchKey(kingdoms));
    this.moodLine = (plan, facts, at) => {
      // The mood it had before the move (as boardNpc.ts liftedLine): in reach then, or not.
      const memory_ = this.memoryNow(), id = memory_.occupant(facts.to), ply = this.history.length;
      if (!id) return null;
      const soldier = memory_.soldier(id)!, before = new Chess(this.history[ply - 1].before);
      const felt = moodOf(memory_, id, this.personas.of(id, this.kingdoms[soldier.side], soldier.born), { ply: ply - 1, danger: inDanger(before, facts.from as never), ...(soldier.side === "w" ? { honour: this.honour } : {}) });
      const mood = liftedMood(felt.dominant);
      if (!mood || !this.budget.allows("moodMoved", at)) return null;
      const voice = this.voiceOf(plan.speaker);
      const line = nextNpcLine(this.library.find(voice, "moved", { mood }), `${voice}:moved:${mood}`, memory, () => 0, this.history.length);
      // Spent only if it can sound now: a lift's line does not wait (as BoardVoices.say).
      if (!line || !barkMaySound({ voices: floor, barkUntil }, at, npcDur(line.id), BARK_GAP)) return null;
      this.budget.spend("moodMoved", at);
      this.consume(line);
      notes.push({ from: at - 0.3, to: at + 3.2, text: `lifted in its mood (${felt.dominant}): its own line, not the plain one` });
      return line.id;
    };
  }

  memoryNow() {
    return readBattle(this.history.map((move) => ({ color: move.color, from: move.from, to: move.to, promotion: (move.promotion ?? null) as "q" | null })));
  }

  mood(id: string) {
    const memory_ = this.memoryNow(), soldier = memory_.soldier(id);
    if (!soldier?.square) return moodOf(memory_, id, this.personas.of(id, "ivory", "p"));
    return moodOf(memory_, id, this.personas.of(id, this.kingdoms[soldier.side], soldier.born), { danger: inDanger(this.game, soldier.square as never), ...(soldier.side === "w" ? { honour: this.honour } : {}) });
  }

  figures(): NpcFigure[] {
    const memory_ = this.memoryNow(), out: NpcFigure[] = [];
    for (const row of this.game.board()) for (const cell of row) {
      if (!cell) continue;
      const id = memory_.occupant(cell.square);
      if (id) out.push({ id, side: cell.color, rank: cell.type as GambitRank, square: cell.square, voice: this.voiceOf({ square: cell.square, rank: cell.type as GambitRank, side: cell.color }) });
    }
    return out;
  }

  consume(line: NpcLine): void {
    const state = memory.bags[`npc:${npcBagKey(line)}`];
    if (state?.bag.length && state.bag[state.bag.length - 1] === line.id) state.last = state.bag.pop();
    memory.last = line.id;
    (memory.saidAt ??= {})[line.id] = this.history.length;
    memory.spokeAt[restKey(line)] = this.history.length;
  }

  /** The first moment from `at` (within three seconds) the floor lets a line of `tier` and `gap` sound, as the mixer's canNpc. */
  floorFrom(id: string, at: number, tier: number, gap: number): number | null {
    for (let t = at; t <= at + 3 + 1e-9; t += 0.1) {
      if (!barkMaySound({ voices: floor, barkUntil }, t, npcDur(id), tier === 1 ? gap : Math.max(gap, 3))) continue;
      if (t < npcUntil + gap) continue;
      return t;
    }
    return null;
  }

  squareOf(id: string): string | null { return this.memoryNow().soldier(id)?.square ?? null; }

  /**
   * A conversation (or a remark) from `at`, line by line, through the floor and the budgets. `cutDuring`: the reel's move
   * comes while that line sounds (returned with when it began). Returns the conversation and when its last line ends.
   */
  talk(plan: TalkPlan, kind: NpcKind, key: string, at: number, options: { cutDuring?: number; grave?: string; conversation?: Conversation; resume?: NpcLine } = {}): { conversation: Conversation; end: number; started: number } {
    const conversation = options.conversation ?? new Conversation(plan, this.history.length);
    let t = at, end = at, started = at, resume = options.resume ?? null;
    while (conversation.current) {
      const current = conversation.current;
      const line = resume ?? current.line;
      const first = conversation.index === 0 && conversation.resumed === 0 && !resume;
      const tier = NPC_TIER[resume ? "resume" : kind];
      const go = this.floorFrom(line.id, t, tier, first ? BARK_GAP : TALK_GAP);
      if (go === null) break;
      if (first) { this.budget.spend(kind, go); this.done.add(key); if (kind === "exchange") this.recent.add(plan.name); }
      if (resume) this.budget.spend("resume", go);
      const square = current.shade ? options.grave ?? null : this.squareOf(current.speaker);
      const side = current.shade ? undefined : (current.speaker[0] as GambitSide);
      end = sayNpcClip(line.id, go, { side, pan: square ? panOf(square) * 0.7 : 0, shade: current.shade, tier });
      npcUntil = end;
      floor = floor.filter((voice) => voice.to > go - 30);
      this.consume(line);
      started = go;
      const listener = this.squareOf(current.listener);
      const look = current.shade ? (kind === "grave" ? `the living beside ${options.grave} look down at the grave` : `the killer looks to where its victim fell (${options.grave})`)
        : plan.kind === "comrades" || plan.kind === "enemies" ? `${square} turns to ${listener}, and ${listener} to it` : current.line.event === "haunted" ? `it looks to where its victim fell (${options.grave})` : "";
      if (look) notes.push({ from: go, to: end + 0.3, text: look });
      if (options.cutDuring === conversation.index && !resume) return { conversation, end, started };
      if (resume) { resume = null; t = end + TALK_GAP; continue; }
      conversation.advance();
      t = end + TALK_GAP;
    }
    return { conversation, end, started };
  }

  /** What a quiet stretch holds, as planQuiet decides it (every chance forced to pass); `only` the moment the reel wants heard. */
  quiet(at: number, note: string, only?: NpcKind): number {
    const memory_ = this.memoryNow();
    const world = {
      ply: this.history.length, memory: memory_, kingdoms: this.kingdoms, figures: this.figures(), library: this.library, barks: memory,
      mood: (id: string) => this.mood(id), persona: (id: string) => { const s = memory_.soldier(id)!; return this.personas.of(id, this.kingdoms[s.side], s.born); },
      done: this.done, recentExchanges: this.recent,
    };
    const plan = planQuiet(world, (kind) => (!only || kind === only) && this.budget.allows(kind, at), () => () => 0);
    if (!plan) { notes.push({ from: at, to: at + 3, text: `(${note}: the director holds nothing now)` }); return at; }
    notes.push({ from: at - 0.4, to: at + 2.6, text: note });
    return this.hold(plan, at).end;
  }

  hold(plan: QuietPlan, at: number, cutDuring?: number) {
    const remark = (line: NpcLine, speaker: string, shade = false): TalkPlan => ({ kind: "remark", name: plan.key, lines: [{ line, speaker, listener: speaker, shade }] });
    switch (plan.kind) {
      case "haunting": return this.talk(plan.plan, "haunting", plan.key, at, { grave: plan.grave });
      case "gossip": return this.talk(remark(plan.line, plan.speaker), "gossip", plan.key, at);
      case "grave": return this.talk(remark(plan.line, plan.fallen, true), "grave", plan.key, at, { grave: plan.grave });
      case "haunted": return this.talk(remark(plan.line, plan.speaker), "haunted", plan.key, at, { grave: plan.grave });
      default: return this.talk(plan.plan, plan.kind, plan.key, at, { cutDuring });
    }
  }

  /** The hand takes up a piece: trust or dread, as its reputation has it. */
  handLift(square: string, at: number): number {
    this.lifts += 1;
    const cell = this.game.get(square as never)!;
    const voice = this.voiceOf({ square, rank: cell.type as GambitRank, side: cell.color });
    const feeling = handFeeling(this.honour);
    notes.push({ from: at - 0.3, to: at + 3, text: `the hand takes up the ${RANK[cell.type as GambitRank].toLowerCase()} on ${square}; it and its neighbours look up at it${this.honour <= DREAD_AT ? ", and flinch" : ""}` });
    play(next(tranceClips("pull")), at, G.trance, panOf(square) * 0.6);
    if (!feeling || !this.budget.allows("hand", at)) return at + 1;
    const line = nextNpcLine(this.library.find(voice, "hand", { ctx: feeling.ctx }), `${voice}:hand:${feeling.ctx}`, memory, () => 0, this.history.length);
    if (!line) return at + 1;
    const go = this.floorFrom(line.id, at + 0.35, 1, BARK_GAP);
    if (go === null) return at + 1;
    this.budget.spend("hand", go);
    this.consume(line);
    barkUntil = sayNpcClip(line.id, go, { side: cell.color, pan: panOf(square) * 0.7, gain: G.bark });
    return barkUntil;
  }

  /** The hand sets it back down where it was. */
  putBack(square: string, at: number): number {
    const cell = this.game.get(square as never)!;
    const voice = this.voiceOf({ square, rank: cell.type as GambitRank, side: cell.color });
    play(next(tranceClips("release")), at, G.trance, panOf(square) * 0.6);
    notes.push({ from: at - 0.3, to: at + 3, text: `the hand sets the ${RANK[cell.type as GambitRank].toLowerCase()} on ${square} back down` });
    if (!this.budget.allows("putback", at)) return at + 1;
    const line = nextNpcLine(this.library.find(voice, "hand", { ctx: "putback" }), `${voice}:hand:putback`, memory, () => 0, this.history.length);
    const go = line ? this.floorFrom(line.id, at + 0.15, 1, BARK_GAP) : null;
    if (!line || go === null) return at + 1;
    this.budget.spend("putback", go);
    this.consume(line);
    barkUntil = sayNpcClip(line.id, go, { side: cell.color, pan: panOf(square) * 0.7, gain: G.bark });
    return barkUntil;
  }

  /** The hand holds a piece past TRANCE_AFTER: its inner voice. */
  trance(square: string, at: number): number {
    const cell = this.game.get(square as never)!;
    const voice = this.voiceOf({ square, rank: cell.type as GambitRank, side: cell.color });
    play(next(tranceClips("pull")), at, G.trance, panOf(square) * 0.6);
    notes.push({ from: at - 0.3, to: at + 5, text: `the hand holds the ${RANK[cell.type as GambitRank].toLowerCase()} on ${square}; after 2.2 s, its inner voice` });
    const line = nextNpcLine(this.library.find(voice, "trance"), `${voice}:trance`, memory, () => 0, this.history.length);
    const go = line ? this.floorFrom(line.id, at + 2.2, 1, BARK_GAP) : null;
    if (!line || go === null || !this.budget.allows("trance", go)) return at + 2.5;
    this.budget.spend("trance", go);
    this.consume(line);
    const end = sayNpcClip(line.id, go, { side: cell.color, pan: panOf(square), inner: true });
    npcUntil = end;
    return end;
  }

  /** A whisper of the fallen is due: one of the board's own dead takes it, in its own voice (pickDrift, forced). */
  drift(at: number): number {
    const memory_ = this.memoryNow();
    if (!this.budget.allows("drift", at)) return at;
    const pick = pickDrift(memory_, this.kingdoms, this.library, memory, () => 0, this.history.length);
    if (!pick) return at;
    const go = this.floorFrom(pick.line.id, at, 3, 0.5);
    if (go === null) return at;
    this.budget.spend("drift", go);
    this.consume(pick.line);
    notes.push({ from: go - 0.4, to: go + 4, text: `between moves, one of the dead drifts through the hall in its own voice (from ${pick.square})` });
    npcUntil = sayNpcClip(pick.line.id, go, { pan: panOf(pick.square), shade: true, tier: 3 });
    return npcUntil;
  }

  /** The reel's move comes while a line sounds: it cuts it, as a move does in the game. */
  cutLive(at: number, conversation: Conversation): void {
    const last = events[events.length - 1];
    if (last && /_talk_|_enemy_/.test(last.clip)) last.until = +(at + 0.25).toFixed(3);
    const caption = captions[captions.length - 1];
    if (caption) caption.to = Math.min(caption.to, +(at + 0.8).toFixed(2));
    npcUntil = Math.min(npcUntil, at + 0.33);
    conversation.cut(this.history.length);
    notes.push({ from: at, to: at + 3, text: "a move cuts the conversation" });
  }
}

const four = new NpcAct({ w: "ivory", b: "sun" }, duration + 3, "ACT FOUR  -  the minds behind the voices");
floor = []; barkUntil = -Infinity; npcUntil = -Infinity;
{
  // The hand's reputation: it threw its queen away in three games before this one (gambit-npc-reputation.ts, the real formula).
  const careless = readBattle(movesOf(["e4", "d5", "Qh5", "g6", "Qe5", "f6", "Qxd5", "e6", "Qf5", "exf5"]));
  const honour = gameHonour(handLedger(careless, "w", "b"));
  four.honour = nextReputation(nextReputation(nextReputation(STRANGER, honour, "past:1"), honour, "past:2"), honour, "past:3").honour;
  console.log(`act four: a careless past game's honour ${honour.toFixed(3)}, the hand's reputation ${four.honour.toFixed(3)}`);
  let t = four.t + 3.5;
  notes.push({ from: four.t, to: t + 2, text: `the hand has thrown its pieces away before: honour ${four.honour.toFixed(2)} (dread under ${DREAD_AT})` });
  t = four.handLift("e2", t) + 4;
  four.t = t;
  const pace = { think: 4 };
  four.move("e4", "the dreaded hand plays the footsoldier it took up", pace);
  four.move("d5", "an enemy footsoldier steps up beside it", pace);
  four.move("Nh3", "a knight", pace);
  four.move("Nc6", "a knight", { think: 6 });
  four.t = four.quiet(four.t, "a quiet stretch (the player thinks): enemies side by side talk", "enemy") + 5;
  // Comrades talk, and the player's move cuts them off.
  const comrades = planQuiet({
    ply: four.history.length, memory: four.memoryNow(), kingdoms: four.kingdoms, figures: four.figures(), library: four.library, barks: memory,
    mood: (id) => four.mood(id), persona: (id) => { const s = four.memoryNow().soldier(id)!; return four.personas.of(id, four.kingdoms[s.side], s.born); },
    done: four.done, recentExchanges: four.recent,
  }, (kind) => kind === "exchange" && four.budget.allows(kind, four.t), () => () => 0);
  notes.push({ from: four.t - 0.4, to: four.t + 2.6, text: "a quiet stretch: comrades who stood side by side talk" });
  const cut = comrades ? four.hold(comrades, four.t, 1) : null;
  if (cut) {
    four.t = cut.started + 0.9;
    four.cutLive(four.t, cut.conversation);
    four.move("g3", "the player's move cuts them off", pace);
    four.move("Bg4", "a bishop", { think: 18 });
    // The board settles; the next quiet stretch picks the conversation back up, if the moment holds.
    const where = (id: string) => four.squareOf(id);
    if (cut.conversation.resumable(four.history.length, where)) {
      const speaker = cut.conversation.current!.speaker;
      const cell = four.game.get(where(speaker) as never)!;
      const voice = four.voiceOf({ square: where(speaker)!, rank: cell.type as GambitRank, side: cell.color });
      const resume = nextNpcLine(four.library.find(voice, "resume"), `${voice}:resume`, memory, () => 0);
      if (resume && four.budget.allows("resume", four.t)) {
        notes.push({ from: four.t - 0.4, to: four.t + 2.6, text: "the board settles: the conversation picks back up where it was cut" });
        cut.conversation.resume();
        four.t = four.talk(cut.conversation.plan, "exchange", "resumed", four.t, { conversation: cut.conversation, resume }).end + 4;
      }
    }
  }
  // The hand holds the footsoldier a while before it plays it: its inner voice.
  const tranceAt = four.t;
  four.t = four.trance("e4", tranceAt) + 6;
  four.move("exd5", "the footsoldier who traded words with the enemy beside it takes him", { think: 3 });
  four.move("Qxd5", "the queen kills him", { think: 7 });
  four.move("f4", "his comrade is lifted next: angry, it says so in its own words", { think: 6 });
  four.t = four.quiet(four.t, "a quiet stretch (the computer thinks): gossip about the death") + 3;
  four.move("Bf5", "a bishop", { think: 6 });
  four.t = four.quiet(four.t, "a quiet stretch: the dead footsoldier speaks to the queen who killed it, and she answers") + 4;
  four.move("Nc3", "a knight threatens the queen", pace);
  four.move("Qa5", "she escapes", { think: 6 });
  four.t = four.quiet(four.t, "a quiet stretch: a shade whispers from its grave beside the living") + 4;
  // The hand's lines are one a minute (PER_MINUTE.hand): the player thinks a while before it takes up the next piece.
  const putAt = Math.max(four.handLift("a2", Math.max(four.t, tranceAt + 58)) + 2.5, tranceAt + 61);
  four.t = four.putBack("a2", putAt) + 3;
  four.move("Be2", "a bishop", pace);
  four.move("e6", "a step", { think: 6 });
  four.t = four.drift(four.t + 4) + 6;
  duration = four.t + 4;
}

/** A game's moves, as the memory reads them. */
function movesOf(san: string[]) {
  const game = new Chess();
  return san.map((move) => { const played = game.move(move); return { color: played.color, from: played.from, to: played.to, promotion: null }; });
}
// As the mixer does: a soul leaving the board while a piece speaks is drawn back under the words (SOUL_UNDER_WORDS).
const barkSpans = events.filter((e) => /^(ivory|sun|empire|kwind)_(p[12]|[nbrqk])_[a-z]+_\d+$/.test(e.clip)).map((e) => [e.t, e.t + CLIPS[e.clip].dur]);
for (const e of events) {
  if (e.clip === "soul_release" && barkSpans.some(([a, b]) => a < e.t + CLIPS.soul_release.dur && b > e.t)) e.gain = +(e.gain * 0.6).toFixed(3);
}
// The notes are drawn in one place: two at once would print over each other. One that starts within 1.5 s of another
// joins it; otherwise the earlier gives way as the next begins.
notes.sort((a, b) => a.from - b.from);
for (let i = 0; i + 1 < notes.length;) {
  const cur = notes[i], nextNote = notes[i + 1];
  if (nextNote.from >= cur.to) { i += 1; continue; }
  if (nextNote.from - cur.from < 1.5) { cur.text = `${cur.text}; ${nextNote.text}`; cur.to = Math.max(cur.to, nextNote.to); notes.splice(i + 1, 1); continue; }
  cur.to = +(nextNote.from - 0.05).toFixed(2);
  i += 1;
}
if (process.argv[3] === "npc") {
  // Act four alone, from its title.
  const from = acts[acts.length - 1].from - 0.5;
  const keep = <T extends { from?: number; t?: number }>(list: T[], shift: (item: T) => void) => list.filter((item) => (item.from ?? item.t ?? 0) >= from).map((item) => { shift(item); return item; });
  const shifted = { acts: keep(acts, (a) => { a.from -= from; a.to -= from; }), notes: keep(notes, (n) => { n.from -= from; n.to -= from; }),
    captions: keep(captions, (c) => { c.from = +(c.from - from).toFixed(2); c.to = +(c.to - from).toFixed(2); }), events: keep(events, (e) => { e.t = +(e.t - from).toFixed(3); if (e.until !== undefined) e.until = +(e.until - from).toFixed(3); }) };
  acts.length = 0; acts.push(...shifted.acts); notes.length = 0; notes.push(...shifted.notes);
  captions.length = 0; captions.push(...shifted.captions); events.length = 0; events.push(...shifted.events);
  duration -= from;
}
if (placeholders.length) console.log(`not yet recorded (subtitled, silent): ${[...new Set(placeholders)].join(" ")}`);
writeFileSync(process.argv[2], JSON.stringify({ duration, acts, notes, captions, events }, null, 1));
console.log(`${events.length} events, ${captions.length} subtitles, ${duration.toFixed(1)} s`);
for (const c of captions) console.log(c.from.toFixed(1).padStart(6), (c.speaker || "-").padEnd(18), c.text);
