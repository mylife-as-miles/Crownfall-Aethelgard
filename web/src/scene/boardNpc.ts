/**
 * The minds behind the pieces' voices, on the board: the scene's side of shared/play/gambit-npc*.ts (NPC.md).
 *
 * BoardVoices (./boardVoices.ts) hands it each move as it is played and settles, each piece the hand takes up; the
 * engine hands it the pointer's square (the pinch point in a headset), a piece set back down, the end of a game and its
 * frame. It holds:
 *
 * - the quiet stretches: once the board has settled and someone thinks, the director (gambit-npc-director.ts
 *   planQuiet) is asked what they hold: the dead speaking to their killers, gossip, a shade at its grave, comrades and
 *   enemies talking. A move cuts a conversation; the next quiet stretch picks it back up ("As I was saying...") or lets
 *   it go;
 * - the hand: its reputation across games (gambit-npc-reputation.ts, local storage behind try/catch), the pieces' trust
 *   or dread as it takes one up, a put-back, a carried piece's inner voice, and the hand's presence: the piece under it
 *   and its neighbours look up at it (and flinch from a feared hand), through BoardReactionDirector's budget;
 * - the dead: shades at their graves (the living beside them look down), a shade's words to its killer (the killer
 *   looks to where it fell), the board's own dead drifting through the whispers of the fallen, and after the beaten
 *   king's last words, his army's dead whispering together;
 * - the moods: each figure's (gambit-npc-mood.ts), picked up by its lines and its carriage.
 *
 * Every chance comes from the match seed and the move list; timing uses the existing quiet clock. The menu's board says
 * nothing; a replay says what its record kept (BoardVoices), an exhibition talks as the barks do. Nothing runs per frame
 * but two comparisons (the hand's dwell, a carried piece's trance) and, in a headset, the pinch square; nothing is
 * allocated there.
 */
import * as THREE from "three";
import { Chess, type Square } from "chess.js";
import { audio, type Heard } from "../audio/audioManager";
import { GAMBIT_CLIPS } from "../audio/gambit-assets";
import type { Faction, GameSnapshot, SquareId } from "../core/types";
import type { PieceView } from "./pieces";
import { BOARD_TOP, squareToWorld } from "./board";
import type { BattleMemory, Side } from "../../../shared/play/battle-memory";
import { barkSeed, BARK_GAP, inDanger, seededRandom, type BarkMemory } from "../../../shared/play/gambit-barks";
import { NPC_LINES } from "../../../shared/play/gambit-npc-lines";
import { isShadeClip, nextNpcLine, NpcLibrary, npcBagKey, type NpcLine } from "../../../shared/play/gambit-npc";
import { matchKey, PersonaBook, type Persona } from "../../../shared/play/gambit-npc-persona";
import { blendCarriage, moodCarriage, moodOf, NO_MOOD, type Mood } from "../../../shared/play/gambit-npc-mood";
import {
  DREAD_AT, handFeeling, handHonour, handSides, liveHonour, loadReputation, nextReputation, saveReputation, type HandReputation, type ReputationStore,
} from "../../../shared/play/gambit-npc-reputation";
import { Conversation, TALK_GAP, type TalkPlan } from "../../../shared/play/gambit-npc-talk";
import {
  liftedMood, mateChorus, MOOD_MOVED_CHANCE, NpcBudget, NPC_TIER, pickDrift, planQuiet, PUTBACK_CHANCE, QUIET_AGAIN, QUIET_FIRST, QUIET_TRIES, restKey,
  TRANCE_AFTER, TRANCE_CHANCE, type NpcFigure, type NpcKind, type NpcWorld, type QuietPlan,
} from "../../../shared/play/gambit-npc-director";
import { graveCue, graveWitnesses, handCue, handWitnesses, hauntCue, HAND_DWELL, talkCue, type PresenceCue } from "../../../shared/play/gambit-npc-presence";
import type { GambitKingdom } from "../../../shared/play/gambit-sound";
import type { RecordedVoiceLine } from "../../../shared/play/replay-show";

/** The looks the minds ask for, each under its own tag in BoardReactionDirector, and their priority there. */
export type NpcLookTag = "hand" | "talk" | "shade";
export const LOOK_PRIORITY: Readonly<Record<NpcLookTag, number>> = { hand: .5, talk: .8, shade: .9 };

/** How high over the board the unseen hand hovers on a desktop (world units: a figure stands about two). */
export const HAND_HEIGHT = 3.2;
/** Where a figure's eyes are, for the angle up to the pinch point. */
const EYES = 1.5;
/** How long a line waits for the floor before it is given up. */
const FLOOR_WAIT = 3;

export interface BoardNpcHost {
  /** The menu's background board: nothing is said, nothing looks. */
  silent(): boolean;
  snapshot(): GameSnapshot;
  /** The battle's memory of the game the snapshot is at (battleBonds.ts). */
  memory(): BattleMemory;
  pieceAt(square: SquareId): PieceView | undefined;
  pieces(): Iterable<[SquareId, PieceView]>;
  heard(position: THREE.Vector3): Heard;
  kingdom(side: Faction): GambitKingdom;
  /** The voice a figure speaks in (BoardVoices.voiceOf). */
  voiceOf(view: PieceView): string;
  /** The barks' memory (BoardVoices): the same bags, rests and last line. */
  barks(): BarkMemory;
  matchSeed(): number | null;
  /** Gives these looks through BoardReactionDirector's budget (attend), releasing this tag's others; nothing where motion is reduced. */
  attend(tag: NpcLookTag, looks: readonly { view: PieceView; square: SquareId; cue: PresenceCue }[], priority: number): void;
  release(tag: NpcLookTag): void;
  /** Nothing is on screen a voice must not talk over: no capture cinematic, duel close shot, promotion picker, opening or downfall. */
  calm(): boolean;
  /** A line has sounded: the record keeps it for the replay (said into the silence after a move). */
  spoke?(line: RecordedVoiceLine): void;
  /** Local storage, or null. */
  store(): ReputationStore | null;
}

const steps = (a: string, b: string) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(a.charCodeAt(1) - b.charCodeAt(1)));

export class BoardNpc {
  readonly library = new NpcLibrary(NPC_LINES, (id) => id in GAMBIT_CLIPS);
  private readonly personas = new PersonaBook();
  private readonly budget = new NpcBudget();
  private reputation: HandReputation;
  /** Moments held this game (planQuiet's keys), and the comrade exchanges heard lately. */
  private readonly done = new Set<string>();
  private readonly recent = new Set<string>();
  private moods: { key: string; game: Chess | null; byId: Map<string, Mood>; honour: number } = { key: "", game: null, byId: new Map(), honour: 0 };
  private talk: { conversation: Conversation; kind: NpcKind; key: string; grave: string | null } | null = null;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private generation = 0;
  private quietTries = 0;
  private settledAt: number | null = null;
  /** The unseen hand: the square it is over, where (a headset's pinch point), since when, and whether the pieces have noticed. */
  private readonly hand = { square: null as SquareId | null, point: new THREE.Vector3(), pointed: false, since: 0, shown: false };
  /** The piece the hand holds (selected or pinched up): since when, and whether its inner voice has spoken. */
  private held: { view: PieceView; square: SquareId; since: number; tranced: boolean } | null = null;
  private lifts = 0;
  private drifts = 0;
  /** The position before the move being played, for a lifted piece's mood. */
  private before: Chess | null = null;
  private readonly occupied: SquareId[] = [];
  /** What the mixer asks as a whisper of the fallen is due. */
  private readonly pick = () => this.drift();

  constructor(private readonly host: BoardNpcHost) {
    this.reputation = loadReputation(host.store());
  }

  /** The hand's honour as the pieces feel it now (-1..1). */
  get honour(): number { return this.moods.honour; }
  /** The stored reputation (for the docs' checks and the reels). */
  get stored(): HandReputation { return this.reputation; }
  /** What has been said this game, by kind (for the verification scripts). */
  spent(kind: NpcKind): number { return this.budget.count(kind); }

  // ------------------------------------------------------------- the game's beats (from BoardVoices and the engine)

  gameBegins(): void {
    this.interrupt();
    if (!this.host.silent()) audio.setWhisperPick(this.pick);
    this.budget.newGame();
    this.done.clear();
    this.lifts = 0;
    this.drifts = 0;
    this.moods.key = "";
    const snapshot = this.host.snapshot();
    this.personas.reset(matchKey({ w: this.host.kingdom("w"), b: this.host.kingdom("b") }, /\[FEN "([^"]+)"\]/.exec(snapshot.pgn)?.[1], this.host.matchSeed()));
  }

  /** A move is played: it cuts any conversation, the hand lets go, and the looks the minds held are let go. */
  moved(): void {
    // The board as it stood before this move (the last position the moods were read for): what a lifted piece felt.
    this.before = this.moods.game;
    this.generation += 1;
    this.clearTimers();
    const talk = this.talk;
    if (talk && talk.conversation.state === "talking") {
      talk.conversation.cut(this.host.snapshot().moves.length);
      audio.silenceNpc();
    }
    this.held = null;
    this.hand.square = null;
    this.host.release("talk");
    this.host.release("hand");
  }

  /** The move has settled and someone thinks: the quiet stretch begins. */
  settled(): void {
    this.settledAt = audio.now();
    this.quietTries = 0;
    if (this.host.silent()) return;
    this.refreshMoods();
    const random = this.random(`quiet:first`);
    this.later(QUIET_FIRST[0] + random() * (QUIET_FIRST[1] - QUIET_FIRST[0]), () => this.quiet());
  }

  /** Undo, a new game, leaving: whatever was waiting is dropped. */
  interrupt(): void {
    this.generation += 1;
    this.clearTimers();
    this.talk = null;
    this.held = null;
    this.hand.square = null;
    this.host.release("talk");
    this.host.release("shade");
    this.host.release("hand");
  }

  dispose(): void {
    this.interrupt();
    audio.setWhisperPick(null, this.pick);
  }

  /** The hand takes a piece up: it may say what it thinks of the hand (trust, dread), and its inner voice may follow. */
  lifted(view: PieceView, square: SquareId): void {
    this.held = { view, square, since: performance.now(), tranced: false };
    this.lifts += 1;
    this.showHand(square, null, true);
    if (!this.handAllowed()) return;
    const snapshot = this.host.snapshot();
    const sides = handSides(snapshot.mode, snapshot.playerColor, !!snapshot.replay);
    if (!sides.includes(view.color)) return;
    const feeling = handFeeling(this.honourNow());
    const random = this.random(`hand:${square}:${this.lifts}`);
    if (!feeling || random() >= feeling.chance || !this.allows("hand")) return;
    const voice = this.host.voiceOf(view);
    const line = nextNpcLine(this.library.find(voice, "hand", { ctx: feeling.ctx }), `${voice}:hand:${feeling.ctx}`, this.host.barks(), random, snapshot.moves.length);
    if (line) this.sayBark(line, view, "hand", .35);
  }

  /** The hand lets go of the piece it held (a move, a cancel, a new choice). */
  released(): void {
    this.held = null;
    this.host.release("hand");
    this.hand.square = null;
  }

  /** The hand set the piece it held back down where it was: sometimes it says so. */
  putBack(view: PieceView, square: SquareId): void {
    this.released();
    if (!this.handAllowed()) return;
    const random = this.random(`putback:${square}:${this.lifts}`);
    if (random() >= PUTBACK_CHANCE || !this.allows("putback")) return;
    const voice = this.host.voiceOf(view);
    const line = nextNpcLine(this.library.find(voice, "hand", { ctx: "putback" }), `${voice}:hand:putback`, this.host.barks(), random, this.host.snapshot().moves.length);
    if (line) this.sayBark(line, view, "putback", .15);
  }

  /** The pointer is over `square` (or off the board): after HAND_DWELL the pieces there notice the hand. */
  hover(square: SquareId | null): void {
    if (this.held) return;
    this.setHand(square, null);
  }

  /** In a headset: the pinch point over `square`, at `point` (world); null when no hand pinches near the board. */
  pinch(square: SquareId | null, point: THREE.Vector3 | null): void {
    if (this.held && square === this.held.square) return;
    this.setHand(square, point);
  }

  /** Each frame: the hand's dwell and a carried piece's inner voice. Two comparisons; nothing allocated. */
  frame(): void {
    const hand = this.hand;
    if (hand.square !== null && !hand.shown && performance.now() - hand.since >= HAND_DWELL * 1000) this.showHand(hand.square, hand.pointed ? hand.point : null, false);
    const held = this.held;
    if (held && !held.tranced && performance.now() - held.since >= TRANCE_AFTER * 1000) { held.tranced = true; this.trance(held); }
  }

  /**
   * A lifted piece's line in its mood, in place of the plain one (BoardVoices.say): the mood it had before the move (in
   * reach then, or not). Null keeps the plain line.
   */
  liftedLine(view: PieceView, square: SquareId, ply: number): NpcLine | null {
    const memory = this.host.memory();
    const id = memory.occupant(square, Math.max(0, ply - 1)) ?? memory.occupant(this.host.snapshot().moves[ply - 1]?.to ?? square);
    if (!id) return null;
    const snapshot = this.host.snapshot();
    const handed = handSides(snapshot.mode, snapshot.playerColor, !!snapshot.replay).includes(view.color);
    const danger = this.before ? inDanger(this.before, square as Square) : false;
    const mood = liftedMood(moodOf(memory, id, this.personaOf(id), { ply: ply - 1, danger, ...(handed ? { honour: this.moods.honour } : {}) }).dominant);
    if (!mood) return null;
    const random = this.random(`mood:${ply}`);
    if (random() >= MOOD_MOVED_CHANCE || !this.allows("moodMoved")) return null;
    const voice = this.host.voiceOf(view);
    return nextNpcLine(this.library.find(voice, "moved", { mood }), `${voice}:moved:${mood}`, this.host.barks(), random, ply);
  }

  /** A line chosen here (a mood's) has sounded through the barks: it is spent and remembered. */
  spokeLine(line: NpcLine, kind: NpcKind, ply: number): void {
    this.spend(kind);
    this.consume(line, ply);
  }

  /** The figures' own moods in their carriage, over the army's (battleBonds.ts moods): once the board has settled. */
  colourMoods(snapshot: GameSnapshot, pieces: ReadonlyMap<string, PieceView>, army: (square: string) => { slump: number; tension: number; pride: number }): void {
    if (this.host.silent() || snapshot.busy) return;
    const memory = this.host.memory();
    if (memory.plies !== snapshot.moves.length) return;
    this.refreshMoods();
    for (const [square, view] of pieces) {
      if (view.isSlain) continue;
      const id = memory.occupant(square);
      if (!id) continue;
      const own = moodCarriage(this.moodOf(id), view.kind);
      if (own.slump + own.tension + own.pride < .02) continue;
      const blend = blendCarriage(army(square), own);
      view.setBattleMood(blend.slump, blend.tension, blend.pride);
    }
  }

  /**
   * A whisper of the fallen is due (the mixer's clock): one of the board's own dead may take it, in its own voice, from
   * where it fell. True when it did.
   */
  drift(): boolean {
    if (this.host.silent() || !this.host.calm()) return false;
    const snapshot = this.host.snapshot();
    if (snapshot.status !== "playing" || snapshot.busy || !this.allows("drift")) return false;
    const memory = this.host.memory();
    const pick = pickDrift(memory, this.kingdoms(), this.library, this.host.barks(), this.random(`drift:${this.drifts++}`), snapshot.moves.length);
    if (!pick) return false;
    const said = audio.npcLine({ clip: pick.line.id, ...this.squareHeard(pick.square), tier: NPC_TIER.drift, shade: true, gap: 0 });
    if (!said) return false;
    this.spend("drift");
    this.consume(pick.line, snapshot.moves.length);
    return true;
  }

  /** The game is over: the hand is judged (once a game), and after a checkmate the beaten side's dead whisper together. */
  ended(): void {
    if (this.host.silent()) return;
    const snapshot = this.host.snapshot();
    const result = snapshot.result;
    if (!result) return;
    const memory = this.host.memory();
    const sides = handSides(snapshot.mode, snapshot.playerColor, !!snapshot.replay);
    if (sides.length && memory.plies >= 4) {
      const honour = handHonour(memory, sides, result.winner);
      const key = `${barkSeed(snapshot.sanList, "hand").toString(36)}:${memory.plies}`;
      const next = nextReputation(this.reputation, honour, key);
      if (next !== this.reputation) { this.reputation = next; saveReputation(this.host.store(), next); }
    }
    if (result.reason === "checkmate" && result.winner && this.allows("chorus")) {
      const beaten: Side = result.winner === "w" ? "b" : "w";
      const lines = mateChorus(memory, this.kingdoms(), this.library, beaten);
      if (lines.length && audio.chorus(lines.map((line) => ({ clip: line.line.id, ...this.squareHeard(line.square) }))) > 0) this.spend("chorus");
    }
  }

  // ------------------------------------------------------------- inside: the quiet stretches

  private quiet(): void {
    if (this.quietTries >= QUIET_TRIES) return;
    const again = () => {
      const random = this.random(`quiet:again:${this.quietTries}`);
      this.later(QUIET_AGAIN[0] + random() * (QUIET_AGAIN[1] - QUIET_AGAIN[0]), () => this.quiet());
    };
    if (!this.mayTalk()) { this.later(2, () => this.quiet()); return; }
    this.quietTries += 1;
    const snapshot = this.host.snapshot();
    const memory = this.host.memory();
    if (memory.plies !== snapshot.moves.length) { again(); return; }
    const ply = snapshot.moves.length;
    // A conversation a move cut: picked back up if the moment holds, else let go.
    const talk = this.talk;
    if (talk && talk.conversation.state === "cut") {
      const where = (id: string) => memory.soldier(id)?.square ?? null;
      if (talk.conversation.resumable(ply, where) && this.allows("resume")) {
        const speaker = this.viewOf(talk.conversation.current?.speaker ?? "");
        const voice = speaker ? this.host.voiceOf(speaker) : null;
        const resume = voice ? nextNpcLine(this.library.find(voice, "resume"), `${voice}:resume`, this.host.barks(), this.random(`resume:${ply}`)) : null;
        if (resume) {
          talk.conversation.resume();
          this.step(0, resume);
          again();
          return;
        }
      }
      talk.conversation.end();
      this.talk = null;
    }
    if (this.talk) { again(); return; }
    const plan = planQuiet(this.world(snapshot, memory), (kind) => this.allows(kind), (what) => this.random(`quiet:${this.quietTries}:${what}`));
    if (plan) this.hold(plan);
    again();
  }

  /** Starts what a quiet try holds. */
  private hold(plan: QuietPlan): void {
    const remark = (line: NpcLine, speaker: string, listener: string, shade = false): TalkPlan => ({ kind: "remark", name: plan.key, lines: [{ line, speaker, listener, shade }] });
    let talk: TalkPlan, grave: string | null = null;
    switch (plan.kind) {
      case "haunting": talk = plan.plan; grave = plan.grave; break;
      case "gossip": talk = remark(plan.line, plan.speaker, plan.speaker); break;
      case "grave": talk = remark(plan.line, plan.fallen, plan.fallen, true); grave = plan.grave; break;
      case "haunted": talk = remark(plan.line, plan.speaker, plan.speaker); grave = plan.grave; break;
      default: talk = plan.plan;
    }
    this.talk = { conversation: new Conversation(talk, this.host.snapshot().moves.length), kind: plan.kind, key: plan.key, grave };
    this.step(0);
  }

  /**
   * Says the conversation's current line (or `resume` before it): from its speaker, or for a shade from where it fell;
   * waits up to FLOOR_WAIT for the floor; then on to the next line, unless a louder line cut it.
   */
  private step(waited: number, resume?: NpcLine): void {
    const talk = this.talk;
    if (!talk || talk.conversation.state !== "talking") return;
    const conversation = talk.conversation, current = conversation.current;
    if (!current) { this.finish(); return; }
    const generation = this.generation;
    const ply = this.host.snapshot().moves.length;
    const first = conversation.index === 0 && conversation.resumed === 0 && !resume;
    const speaker = current.shade ? null : this.viewOf(current.speaker);
    if (!current.shade && !speaker) { conversation.end(); this.finish(); return; }
    if (!this.mayTalk()) {
      if (waited < FLOOR_WAIT) this.later(.25, () => { if (generation === this.generation) this.step(waited + .25, resume); });
      else if (first) this.drop(); else conversation.cut(ply);
      return;
    }
    const line = resume ?? current.line;
    const grave = talk.grave ?? (current.shade ? this.fallSquare(current.speaker) : null);
    const where: Heard = speaker ? this.host.heard(speaker.container.position) : grave ? this.squareHeard(grave) : { pan: 0 };
    const said = audio.npcLine({
      clip: line.id, side: speaker?.color, ...where, tier: NPC_TIER[resume ? "resume" : talk.kind], shade: current.shade, gap: first ? BARK_GAP : TALK_GAP,
    });
    if (!said) {
      if (waited < FLOOR_WAIT) this.later(.2, () => { if (generation === this.generation) this.step(waited + .2, resume); });
      else if (first) this.drop(); else conversation.cut(ply);
      return;
    }
    if (first) { this.spend(talk.kind); this.done.add(talk.key); if (talk.kind === "exchange") this.remember(conversation.plan.name); }
    if (resume) this.spend("resume");
    this.consume(line, ply);
    const square = speaker ? this.squareOfView(speaker) : grave;
    const now = audio.now(), since = this.settledAt;
    this.host.spoke?.({ clip: line.id, moment: "idle", square, offset: now !== null && since !== null ? now - since : 0 });
    this.look(talk.conversation.plan.kind, current, speaker, grave, said.length);
    this.later(said.length + TALK_GAP + .02, () => {
      if (generation !== this.generation || this.talk !== talk) return;
      if (audio.npcWasCut(said.token)) { conversation.cut(this.host.snapshot().moves.length); this.host.release("talk"); return; }
      if (!resume) conversation.advance();
      if (conversation.state === "done") this.finish(); else this.step(0);
    });
  }

  /** The looks a line asks for: speaker and listener at each other; the living at a grave; a killer to where its victim fell. */
  private look(kind: TalkPlan["kind"], current: { speaker: string; listener: string; shade?: boolean; line: NpcLine }, speaker: PieceView | null, grave: string | null, seconds: number): void {
    const listener = this.viewOf(current.listener);
    const graveAt = grave ? squareToWorld(grave, BOARD_TOP) : null;
    if ((kind === "comrades" || kind === "enemies") && speaker && listener) {
      const looks = [
        { view: speaker, square: this.squareOfView(speaker)!, cue: talkCue(speaker.kind, this.headOf(listener), true) },
        { view: listener, square: this.squareOfView(listener)!, cue: talkCue(listener.kind, this.headOf(speaker), false) },
      ];
      this.host.attend("talk", looks, LOOK_PRIORITY.talk);
      return;
    }
    if (current.shade && graveAt && kind === "remark") {
      // The living beside the grave look down at it as its shade whispers.
      const near = graveWitnesses(grave!, this.squares());
      this.host.attend("shade", near.map((square) => ({ view: this.host.pieceAt(square)!, square, cue: graveCue(this.host.pieceAt(square)!.kind, graveAt, steps(square, grave!), seconds) })), LOOK_PRIORITY.shade);
      return;
    }
    // A haunting, or a killer hearing the dead: the killer looks to where its victim fell.
    const killer = current.shade ? listener : speaker;
    if (killer && graveAt && (kind === "haunting" || current.line.event === "haunted")) {
      this.host.attend("shade", [{ view: killer, square: this.squareOfView(killer)!, cue: hauntCue(graveAt, seconds) }], LOOK_PRIORITY.shade);
    }
  }

  private finish(): void {
    this.talk = null;
    this.host.release("talk");
  }

  /** A conversation whose first line never found the floor: not spent, not held. */
  private drop(): void {
    this.talk = null;
    this.host.release("talk");
  }

  private remember(name: string): void {
    this.recent.add(name);
    if (this.recent.size > 4) this.recent.delete(this.recent.values().next().value!);
  }

  // ------------------------------------------------------------- inside: the hand

  private setHand(square: SquareId | null, point: THREE.Vector3 | null): void {
    const hand = this.hand;
    if (square === hand.square) { if (point) hand.point.copy(point); return; }
    hand.square = square;
    hand.since = performance.now();
    hand.shown = false;
    hand.pointed = !!point;
    if (point) hand.point.copy(point);
    if (!square) this.host.release("hand");
  }

  /** The piece under the hand and its neighbours look up at it (a feared hand: they flinch). `held`: the hand has it. */
  private showHand(square: SquareId, point: THREE.Vector3 | null, held: boolean): void {
    const hand = this.hand;
    hand.square = square;
    hand.shown = true;
    if (!this.handAllowed()) return;
    const target = point ? { x: point.x, y: point.y, z: point.z } : (() => { const at = squareToWorld(square, BOARD_TOP + HAND_HEIGHT * (held ? .85 : 1)); return { x: at.x, y: at.y, z: at.z }; })();
    const feared = this.honourNow() <= DREAD_AT;
    const looks: { view: PieceView; square: SquareId; cue: PresenceCue }[] = [];
    for (const at of handWitnesses(square, this.squares())) {
      const view = this.host.pieceAt(at);
      if (!view || view.isSlain) continue;
      const position = view.container.position;
      const elevation = point ? Math.atan2(point.y - (position.y + EYES), Math.max(.05, Math.hypot(point.x - position.x, point.z - position.z))) : undefined;
      looks.push({ view, square: at, cue: handCue(view.kind, target, { self: at === square, squares: steps(at, square), feared, ...(elevation !== undefined ? { elevation } : {}) }) });
    }
    this.host.attend("hand", looks, LOOK_PRIORITY.hand);
  }

  /** A carried piece's inner voice, once it has been held TRANCE_AFTER seconds. */
  private trance(held: { view: PieceView; square: SquareId }): void {
    if (!this.handAllowed() || this.host.pieceAt(held.square) !== held.view) return;
    const random = this.random(`trance:${held.square}:${this.lifts}`);
    if (random() >= TRANCE_CHANCE || !this.allows("trance")) return;
    const voice = this.host.voiceOf(held.view);
    const ply = this.host.snapshot().moves.length;
    const line = nextNpcLine(this.library.find(voice, "trance"), `${voice}:trance`, this.host.barks(), random, ply);
    if (!line) return;
    const said = audio.npcLine({ clip: line.id, side: held.view.color, ...this.host.heard(held.view.container.position), tier: NPC_TIER.trance, inner: true });
    if (!said) return;
    this.spend("trance");
    this.consume(line, ply);
  }

  /** A tier-one line (the hand's): through the barks' floor, as a bark. */
  private sayBark(line: NpcLine, view: PieceView, kind: NpcKind, delay: number): void {
    const length = audio.bark({ clip: line.id, side: view.color, ...this.host.heard(view.container.position), delay });
    if (length === null) return;
    this.spend(kind);
    this.consume(line, this.host.snapshot().moves.length);
  }

  private handAllowed(): boolean {
    if (this.host.silent() || !this.host.calm()) return false;
    const snapshot = this.host.snapshot();
    return snapshot.status === "playing" && !snapshot.busy && !snapshot.replay && snapshot.mode !== "demo" && snapshot.mode !== "attract";
  }

  // ------------------------------------------------------------- inside: memory, moods, budgets

  private mayTalk(): boolean {
    if (this.host.silent() || !this.host.calm() || audio.now() === null) return false;
    const snapshot = this.host.snapshot();
    return snapshot.status === "playing" && !snapshot.busy && !snapshot.paused && !snapshot.replay && !snapshot.result;
  }

  private allows(kind: NpcKind): boolean {
    const now = audio.now();
    return now !== null && this.budget.allows(kind, now);
  }

  private spend(kind: NpcKind): void {
    const now = audio.now();
    if (now !== null) this.budget.spend(kind, now);
  }

  /** A line has sounded: it leaves its bag, it is the last line heard, it rests, and its voice rests. */
  private consume(line: NpcLine, ply: number): void {
    const barks = this.host.barks();
    const state = barks.bags[`npc:${npcBagKey(line)}`];
    if (state?.bag.length && state.bag[state.bag.length - 1] === line.id) { state.last = state.bag.pop(); }
    barks.last = line.id;
    (barks.saidAt ??= {})[line.id] = ply;
    barks.spokeAt[restKey(line)] = ply;
  }

  /** The figures' moods for the board now, read once per position. */
  private refreshMoods(): void {
    const snapshot = this.host.snapshot();
    const memory = this.host.memory();
    const key = `${memory.plies}:${snapshot.fen}`;
    if (key === this.moods.key) return;
    const sides = handSides(snapshot.mode, snapshot.playerColor, !!snapshot.replay);
    const honour = sides.length ? liveHonour(this.reputation.honour, handHonour(memory, sides), memory.plies) : this.reputation.honour;
    let game: Chess | null = null;
    try { game = new Chess(snapshot.fen); } catch { game = null; }
    this.moods = { key, game, byId: new Map(), honour };
  }

  private honourNow(): number {
    this.refreshMoods();
    return this.moods.honour;
  }

  private moodOf(id: string): Mood {
    this.refreshMoods();
    const known = this.moods.byId.get(id);
    if (known) return known;
    const memory = this.host.memory(), soldier = memory.soldier(id);
    if (!soldier?.square) return NO_MOOD;
    const snapshot = this.host.snapshot();
    const handed = handSides(snapshot.mode, snapshot.playerColor, !!snapshot.replay).includes(soldier.side);
    const danger = this.moods.game ? inDanger(this.moods.game, soldier.square as Square) : false;
    const mood = moodOf(memory, id, this.personaOf(id), { danger, ...(handed ? { honour: this.moods.honour } : {}) });
    this.moods.byId.set(id, mood);
    return mood;
  }

  private personaOf(id: string): Persona {
    const soldier = this.host.memory().soldier(id);
    const side = (soldier?.side ?? "w") as Faction;
    return this.personas.of(id, this.host.kingdom(side), soldier?.born ?? "p");
  }

  private world(snapshot: GameSnapshot, memory: BattleMemory): NpcWorld {
    const figures: NpcFigure[] = [];
    for (const [square, view] of this.host.pieces()) {
      if (view.isSlain) continue;
      const id = memory.occupant(square);
      if (id) figures.push({ id, side: view.color, rank: view.kind, square, voice: this.host.voiceOf(view) });
    }
    return {
      ply: snapshot.moves.length, memory, kingdoms: this.kingdoms(), figures, library: this.library, barks: this.host.barks(),
      mood: (id) => this.moodOf(id), persona: (id) => this.personaOf(id), done: this.done, recentExchanges: this.recent,
    };
  }

  private kingdoms(): Record<Side, GambitKingdom> {
    return { w: this.host.kingdom("w"), b: this.host.kingdom("b") };
  }

  /** The figure a memory id names, standing now. */
  private viewOf(id: string): PieceView | null {
    const square = this.host.memory().soldier(id)?.square;
    const view = square ? this.host.pieceAt(square as SquareId) : undefined;
    return view && !view.isSlain ? view : null;
  }

  private squareOfView(view: PieceView): SquareId | null {
    for (const [square, other] of this.host.pieces()) if (other === view) return square;
    return null;
  }

  private fallSquare(id: string): string | null {
    for (const fall of this.host.memory().falls) if (fall.victim === id) return fall.square;
    return null;
  }

  private squares(): SquareId[] {
    this.occupied.length = 0;
    for (const [square, view] of this.host.pieces()) if (!view.isSlain) this.occupied.push(square);
    return this.occupied;
  }

  private squareHeard(square: string): Heard {
    return this.host.heard(squareToWorld(square as SquareId, BOARD_TOP));
  }

  private headOf(view: PieceView): { x: number; y: number; z: number } {
    const at = view.container.position;
    return { x: at.x, y: at.y + EYES, z: at.z };
  }

  /** This game's chance for one choice: the match seed and the move list, salted. */
  private random(what: string): () => number {
    const snapshot = this.host.snapshot();
    return seededRandom(barkSeed(snapshot.sanList, `npc:${this.host.matchSeed() ?? ""}:${what}`));
  }

  private later(seconds: number, run: () => void): void {
    const generation = this.generation;
    const timer = setTimeout(() => { this.timers.delete(timer); if (generation === this.generation) run(); }, seconds * 1000);
    this.timers.add(timer);
  }

  private clearTimers(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}

/** Whether a recorded line is one of the dead's (a replay says it in the dead's hall). */
export const recordedShade = isShadeClip;
