import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { readBattle, type MemoryMove } from "./battle-memory";
import { emptyBarkMemory } from "./gambit-barks";
import { NPC_LINES } from "./gambit-npc-lines";
import { gamePhase, isShadeClip, nextNpcLine, NpcLibrary, takeNpcLine, voiceKey, voiceSlot, type NpcLine } from "./gambit-npc";
import { KINGDOM_LEAN, matchKey, PERSONA_JITTER, PersonaBook, personaOf, RANK_PERSONA, TRAITS } from "./gambit-npc-persona";
import { blendCarriage, dominantMood, moodCarriage, moodOf, NO_MOOD } from "./gambit-npc-mood";
import {
  gameHonour, handFeeling, handHonour, handLedger, handSides, HAND_STORE_KEY, liveHonour, loadReputation, nextReputation, saveReputation, STRANGER,
} from "./gambit-npc-reputation";
import { castExchange, chooseComrades, chooseEnemies, comradeExchanges, comradePlan, Conversation, RESUME_PLIES, type TalkFigure } from "./gambit-npc-talk";
import {
  liftedMood, mateChorus, NpcBudget, NPC_TIER, PER_GAME, PER_MINUTE, pickDrift, planQuiet, quietRandom, soldierVoice, type NpcFigure, type NpcWorld,
} from "./gambit-npc-director";
import { graveCue, graveWitnesses, handCue, handWitnesses, HAND_LOOK_UP, talkCue } from "./gambit-npc-presence";
import { pawnSlot, speakerFor, voiceId, clipKingdom, warmRank, isBarkClip, type GambitKingdom } from "./gambit-sound";

/** The moves of a game (SAN from the start) as the memory reads them. */
function movesOf(...san: string[]): MemoryMove[] {
  const game = new Chess();
  return san.map((move) => { const played = game.move(move); return { color: played.color, from: played.from, to: played.to, promotion: (played.promotion ?? null) as MemoryMove["promotion"] }; });
}

const all = new NpcLibrary(NPC_LINES);
const persona = { courage: .5, faith: .5, bitterness: .5, loyalty: .5 };

test("the line table: every line has a voice, an event and words; the library finds them by voice, event and context", () => {
  assert.ok(NPC_LINES.length >= 500, `${NPC_LINES.length} lines`);
  const ids = new Set<string>();
  for (const line of NPC_LINES) {
    assert.ok(!ids.has(line.id), `${line.id} is unique`);
    ids.add(line.id);
    assert.match(voiceKey(line.voice), /^(ivory|sun|empire|kwind)_(p[12]|[nbrqk])$/, line.id);
    assert.ok(line.text.length > 3, line.id);
    if (line.event === "talk") assert.ok(line.talk, `${line.id} has its exchange`);
  }
  assert.equal(voiceKey("empire.p1"), "empire_p1");
  assert.equal(voiceSlot("empire.p1"), "p1");
  assert.deepEqual(all.find("ivory_p1", "shade", { ctx: "grave" }).map((line) => line.id), ["ivory_p1_shade_grave_1"]);
  assert.equal(all.find("ivory.p1", "moved", { mood: "afraid" })[0]?.id, "ivory_p1_moved_afraid_1");
  assert.equal(all.find("ivory_p1", "gossip", { about: "p" }).length, 1, "the footsoldier gossips about footsoldiers");
  // Nothing is playable until it is recorded: the game never breaks on a line still to be made.
  const none = new NpcLibrary(NPC_LINES, () => false);
  assert.equal(none.find("ivory_p1", "shade").length, 0);
  assert.equal(none.written("ivory_p1", "shade").length, 3, "but every line written is known");
  assert.equal(isShadeClip("ivory_p1_shade_grave_1"), true);
  assert.equal(isShadeClip("ivory_p1_haunted_1"), false);
});

test("subtitles: a shade is the dead, a comrade exchange names its speaker from the table; npc clips are no barks", () => {
  assert.deepEqual(speakerFor("ivory_p1_shade_grave_1"), { side: null, name: "Fallen Aethelgard Pawn" });
  assert.deepEqual(speakerFor("kwind_q_shade_killer_1"), { side: null, name: "Fallen Kwind-09 Queen" });
  const talk = NPC_LINES.find((line) => line.id === "ivory_talk_brother_2")!;
  assert.equal(voiceKey(talk.voice), "ivory_q");
  assert.equal(speakerFor("ivory_talk_brother_2", undefined, "w")?.name, "Aethelgard Queen");
  assert.equal(speakerFor("ivory_p1_haunted_1", undefined, "w")?.name, "Aethelgard Pawn");
  assert.equal(clipKingdom("empire_talk_drum_2"), "empire", "a kingdom's talk is fetched only when it is on the board");
  for (const line of NPC_LINES) assert.equal(isBarkClip(line.id), false, `${line.id} is not a bark`);
  assert.ok(warmRank("ivory_p1_hand_trust_1") <= warmRank("ivory_talk_brother_1"));
  assert.ok(warmRank("trance_pull_1") < warmRank("ivory_p1_shade_grave_1"), "the dead are not needed early");
});

test("a line is never the last one heard, rests LINE_REST_PLIES once said, and its voice rests", () => {
  const memory = emptyBarkMemory();
  const options = all.find("ivory_p1", "haunted");
  const first = nextNpcLine(options, "ivory_p1:haunted", memory, () => 0, 10);
  assert.ok(first);
  assert.equal(takeNpcLine("ivory_p1:haunted", memory, 10, "ivory_p1"), first.id);
  assert.equal(memory.spokeAt.ivory_p1, 10);
  assert.equal(memory.last, first.id);
  const second = nextNpcLine(options, "ivory_p1:haunted", memory, () => 0, 12);
  assert.ok(second && second.id !== first.id, "the other line next");
  takeNpcLine("ivory_p1:haunted", memory, 12);
  assert.equal(nextNpcLine(options, "ivory_p1:haunted", memory, () => 0, 20), null, "the first line still rests at ply 20");
  assert.equal(nextNpcLine([], "x", memory, () => 0, 20), null);
});

test("personas: seeded from the match and the figure, within bounds, leaning by rank and kingdom", () => {
  const match = matchKey({ w: "ivory", b: "sun" });
  assert.deepEqual(personaOf(match, "w:e2", "ivory", "p"), personaOf(match, "w:e2", "ivory", "p"), "the same match, the same person");
  assert.notDeepEqual(personaOf(match, "w:e2", "ivory", "p"), personaOf(match, "w:d2", "ivory", "p"), "two footsoldiers, two people");
  assert.notDeepEqual(personaOf(match, "w:e2", "ivory", "p"), personaOf(matchKey({ w: "ivory", b: "kwind" }), "w:e2", "ivory", "p"));
  for (const kingdom of ["ivory", "sun", "empire", "kwind"] as GambitKingdom[]) for (const rank of ["p", "n", "b", "r", "q", "k"] as const) {
    for (let i = 0; i < 8; i += 1) {
      const p = personaOf(match, `w:${String.fromCharCode(97 + i)}1`, kingdom, rank);
      for (const trait of TRAITS) {
        assert.ok(p[trait] >= .05 && p[trait] <= .95, `${trait} in bounds`);
        assert.ok(Math.abs(p[trait] - RANK_PERSONA[rank][trait] - (KINGDOM_LEAN[kingdom][trait] ?? 0)) <= PERSONA_JITTER + 1e-9, `${trait} within the jitter`);
      }
    }
  }
  // Over many figures, a knight is braver than a footsoldier on average.
  const mean = (rank: "p" | "n", trait: "courage") => { let sum = 0; for (let i = 0; i < 64; i += 1) sum += personaOf(match, `x:${i}`, "ivory", rank)[trait]; return sum / 64; };
  assert.ok(mean("n", "courage") > mean("p", "courage") + .15);
  const book = new PersonaBook(match);
  assert.equal(book.of("w:e2", "ivory", "p"), book.of("w:e2", "ivory", "p"), "cached");
});

test("mood: grief for a fallen companion fades over plies; fear in reach; a fallen figure has none", () => {
  // 1. e4 e5 2. Nf3 Qh4 3. Nxh4: Black's queen falls, and her army grieves.
  const base = ["e4", "e5", "Nf3", "Qh4", "Nxh4"];
  const memory = readBattle(movesOf(...base, "a6"));
  const blackPawn = moodOf(memory, "b:c7", persona);
  assert.ok(blackPawn.grief > .25, `the queen's fall grieves her army (${blackPawn.grief.toFixed(2)})`);
  const later = readBattle(movesOf(...base, "a6", "a3", "h6", "h3", "g6", "g3", "c6", "c3", "f6", "f3", "b6", "b3", "d6", "d3"));
  assert.ok(moodOf(later, "b:c7", persona).grief < blackPawn.grief * .5, "and it fades");
  assert.equal(moodOf(memory, "b:d8", persona), NO_MOOD, "the fallen queen has no mood");
  const calm = moodOf(memory, "w:h2", persona), scared = moodOf(memory, "w:h2", persona, { danger: true });
  assert.ok(scared.fear > calm.fear + .2, "standing in reach is frightening");
  assert.ok(moodOf(memory, "w:h2", { ...persona, courage: .95 }, { danger: true }).fear < scared.fear, "less so for the brave");
  assert.equal(dominantMood({ fear: .6, grief: .6, anger: 0, resolve: 0 }), "broken");
  assert.equal(dominantMood({ fear: .5, grief: .1, anger: 0, resolve: .2 }), "afraid");
  assert.equal(dominantMood({ fear: .1, grief: .1, anger: .1, resolve: .2 }), null, "under the floor, no mood");
  const carriage = moodCarriage({ fear: 0, grief: .8, anger: 0, resolve: 0, dominant: "grieving" }, "p");
  assert.ok(carriage.slump > .4 && carriage.tension === 0);
  assert.deepEqual(blendCarriage({ slump: .1, tension: .3, pride: 0 }, carriage).tension, .3, "the stronger of each");
});

test("the hand's reputation: careless losses fall, trades and vengeance do not; stored behind try/catch", () => {
  // White leaves its queen to a pawn for nothing.
  const careless = readBattle(movesOf("e4", "d5", "Qh5", "g6", "Qe5", "f6", "Qxd5", "e6", "Qf5", "exf5"));
  const ledger = handLedger(careless, "w", "b");
  assert.ok(ledger.careless >= 9, `the queen thrown away (${ledger.careless})`);
  assert.ok(gameHonour(ledger) < 0, `honour ${gameHonour(ledger).toFixed(2)}`);
  // A pawn traded for a pawn is no careless loss.
  const traded = readBattle(movesOf("e4", "d5", "exd5", "Qxd5"));
  const even = handLedger(traded, "w", null);
  assert.equal(even.careless, 0);
  assert.equal(even.traded, 1);
  assert.ok(gameHonour(even) > gameHonour(ledger));
  // A loss in the last plies of a game still going is not judged yet.
  assert.equal(handLedger(readBattle(movesOf("e4", "d5", "Nc3", "dxe4")), "w").careless, 0);
  // Across games: an exponential average; a game counts once.
  const after = nextReputation(STRANGER, -1, "g1");
  assert.ok(Math.abs(after.honour + .3) < 1e-9 && after.games === 1);
  assert.equal(nextReputation(after, -1, "g1"), after, "the same game twice counts once");
  assert.ok(liveHonour(.5, -1, 0) === .5 && liveHonour(.5, -1, 400) < .5, "the game in progress weighs more as it goes on");
  assert.equal(handFeeling(.1), null);
  assert.equal(handFeeling(.6)?.ctx, "trust");
  assert.equal(handFeeling(-.5)?.ctx, "dread");
  assert.ok((handFeeling(-.9)?.chance ?? 0) > (handFeeling(-.3)?.chance ?? 0));
  assert.deepEqual(handSides("ai", "b", false), ["b"]);
  assert.deepEqual(handSides("demo", "w", false), [], "an exhibition has no hand");
  assert.deepEqual(handSides("ai", "w", true), [], "nor a replay");
  assert.equal(handHonour(traded, []), 0);
  // Storage: works, and works without it.
  const box = new Map<string, string>();
  const store = { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => { box.set(key, value); } };
  assert.equal(saveReputation(store, after), true);
  assert.deepEqual(loadReputation(store), after);
  box.set(HAND_STORE_KEY, "{not json");
  assert.deepEqual(loadReputation(store), STRANGER);
  const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.deepEqual(loadReputation(broken), STRANGER);
  assert.equal(saveReputation(broken, after), false);
  assert.equal(saveReputation(null, after), false);
});

/** A small table standing in for the generated one in the talk tests (the real one is held in the tests above). */
const FIXTURE: NpcLine[] = [
  { id: "ivory_talk_x_1", voice: "ivory.p1", event: "talk", talk: { exchange: "ivory_x", step: 1, with: "p2", kind: "comrades", when: "any" }, text: "One." },
  { id: "ivory_talk_x_2", voice: "ivory.p2", event: "talk", talk: { exchange: "ivory_x", step: 2, with: "p1", kind: "comrades", when: "any" }, text: "Two." },
  { id: "ivory_talk_y_1", voice: "ivory.p1", event: "talk", mood: "afraid", talk: { exchange: "ivory_y", step: 1, with: "p2", kind: "comrades", when: "any" }, text: "Afraid." },
  { id: "ivory_talk_y_2", voice: "ivory.p2", event: "talk", talk: { exchange: "ivory_y", step: 2, with: "p1", kind: "comrades", when: "any" }, text: "Easy." },
  { id: "ivory_talk_z_1", voice: "ivory.p1", event: "talk", talk: { exchange: "ivory_z", step: 1, with: "p2", kind: "comrades", when: "late" }, text: "Late." },
  { id: "ivory_talk_z_2", voice: "ivory.p2", event: "talk", talk: { exchange: "ivory_z", step: 2, with: "p1", kind: "comrades", when: "late" }, text: "Yes." },
  { id: "ivory_p1_enemy_brother_1", voice: "ivory.p1", event: "talk", talk: { exchange: "enemy_brother", step: 1, with: "enemy", kind: "enemies", when: "any" }, text: "Brother?" },
  { id: "sun_p2_enemy_brother_2", voice: "sun.p2", event: "talk", talk: { exchange: "enemy_brother", step: 2, with: "enemy", kind: "enemies", when: "any" }, text: "No." },
];

test("conversations: cast from bonded comrades within reach, picked by phase and mood; cut by a move, picked back up or let go", () => {
  const library = new NpcLibrary(FIXTURE);
  const exchanges = comradeExchanges(library, "ivory");
  assert.deepEqual(exchanges.map((exchange) => exchange.name), ["ivory_x", "ivory_y", "ivory_z"]);
  assert.equal(comradeExchanges(new NpcLibrary(FIXTURE, (id) => id !== "ivory_talk_x_2"), "ivory").some((e) => e.name === "ivory_x"), false, "an exchange with an unrecorded line is not offered");
  const figures: TalkFigure[] = [
    { id: "w:e2", side: "w", voice: "ivory_p1", square: "e4" }, { id: "w:f2", side: "w", voice: "ivory_p2", square: "f3" },
    { id: "w:b2", side: "w", voice: "ivory_p2", square: "b3" },
  ];
  const bond = (a: string, b: string) => (a === "w:e2" && b === "w:f2") || (a === "w:f2" && b === "w:e2") ? 2.5 : (a === "w:e2" || b === "w:e2") ? .5 : 0;
  const cast = castExchange(exchanges[0], figures, bond);
  assert.equal(cast?.cast.get("p2")?.id, "w:f2", "the bonded neighbour, not the stranger far off");
  assert.equal(castExchange(exchanges[0], figures, () => .5), null, "no bond, no talk");
  const plan = chooseComrades(exchanges, figures, bond, "early", () => null, () => 0);
  assert.equal(plan?.name, "ivory_x", "the late exchange waits for the end of the game, the afraid one for an afraid opener");
  assert.equal(chooseComrades(exchanges, figures, bond, "early", () => "afraid", () => 0)?.name, "ivory_y", "an afraid opener says its afraid lines");
  assert.equal(chooseComrades(exchanges, figures, bond, "late", () => null, () => 0)?.name, "ivory_z");
  assert.deepEqual(comradePlan(exchanges[0], cast!.cast).lines.map((line) => [line.speaker, line.listener]), [["w:e2", "w:f2"], ["w:f2", "w:e2"]]);
  // Enemies: an opener and the matching reply, between figures side by side.
  const enemies = chooseEnemies(library, [...figures, { id: "b:d7", side: "b", voice: "sun_p2", square: "d5" }], "mid", () => 0);
  assert.deepEqual(enemies?.lines.map((line) => line.line.id), ["ivory_p1_enemy_brother_1", "sun_p2_enemy_brother_2"]);
  assert.equal(chooseEnemies(library, [...figures, { id: "b:d7", side: "b", voice: "sun_p2", square: "d7" }], "mid", () => 0), null, "too far apart");
  // Cut and resumed.
  const talk = new Conversation(plan!, 10);
  assert.equal(talk.current?.line.id, "ivory_talk_x_1");
  talk.advance();
  talk.cut(10);
  assert.equal(talk.state, "cut");
  const where = new Map([["w:e2", "e4"], ["w:f2", "f3"]]);
  assert.equal(talk.resumable(11, (id) => where.get(id) ?? null), true);
  assert.equal(talk.resumable(10 + RESUME_PLIES + 1, (id) => where.get(id) ?? null), false, "the moment has passed");
  assert.equal(talk.resumable(11, (id) => id === "w:f2" ? null : where.get(id) ?? null), false, "one of them fell");
  assert.equal(talk.resumable(11, (id) => id === "w:f2" ? "h6" : where.get(id) ?? null), false, "one of them was moved away");
  talk.resume();
  assert.equal(talk.current?.line.id, "ivory_talk_x_2", "the cut line is said again");
  talk.advance();
  assert.equal(talk.state, "done");
  const again = new Conversation(plan!, 10); again.cut(10); again.resume(); again.cut(11);
  assert.equal(again.resumable(11, (id) => where.get(id) ?? null), false, "picked back up once at most");
});

test("the director's budgets: per game, per minute, and the tiers", () => {
  const budget = new NpcBudget();
  for (let i = 0; i < PER_MINUTE.all; i += 1) { assert.ok(budget.allows("grave", i * 70) || budget.allows("exchange", i * 70)); budget.spend(i % 2 ? "grave" : "exchange", i); }
  assert.equal(budget.allows("gossip", 10), false, `no more than ${PER_MINUTE.all} moments a minute`);
  assert.equal(budget.allows("gossip", 70), true, "the minute passes");
  const game = new NpcBudget();
  for (let i = 0; i < PER_GAME.haunting; i += 1) game.spend("haunting", i * 100);
  assert.equal(game.allows("haunting", 10_000), false, "per game");
  game.newGame();
  assert.equal(game.allows("haunting", 10_000), true, "a new game");
  assert.ok(NPC_TIER.moodMoved < NPC_TIER.exchange && NPC_TIER.exchange < NPC_TIER.drift, "barks over talk over the ambient");
  assert.equal(liftedMood("broken"), "afraid");
  assert.equal(liftedMood("grieving"), null);
  assert.equal(gamePhase(4), "early");
  assert.equal(gamePhase(30), "mid");
  assert.equal(gamePhase(30, 10), "late");
});

/** A world for the director, from a game. */
function worldOf(san: string[], kingdoms: Record<"w" | "b", GambitKingdom>, library = all, done = new Set<string>()): NpcWorld {
  const memory = readBattle(movesOf(...san));
  const figures: NpcFigure[] = memory.soldiers.filter((s) => s.square).map((s) => ({ id: s.id, side: s.side, rank: s.kind, square: s.square!, voice: voiceId(kingdoms[s.side], s.kind, pawnSlot(s.origin)) }));
  return { ply: memory.plies, memory, kingdoms, figures, library, barks: emptyBarkMemory(), mood: (id) => moodOf(memory, id, persona), persona: () => persona, done };
}

test("a quiet stretch: the dead speak to their killers, gossip follows a death, deterministic by the move list", () => {
  const san = ["e4", "d5", "exd5", "Nf6", "Nc3", "Nxd5", "Nxd5", "Qxd5", "Nf3", "Bg4"];
  const world = worldOf(san, { w: "ivory", b: "sun" });
  const plan = planQuiet(world, () => true, (what) => quietRandom(san, 0, what));
  const again = planQuiet(worldOf(san, { w: "ivory", b: "sun" }), () => true, (what) => quietRandom(san, 0, what));
  assert.deepEqual(plan, again, "the same game, the same try, the same words");
  // With every chance forced through, the oldest candidate first: the shade to its killer.
  const forced = planQuiet(world, () => true, () => () => 0);
  assert.equal(forced?.kind, "haunting");
  if (forced?.kind === "haunting") {
    assert.equal(forced.plan.lines[0].shade, true);
    assert.equal(forced.plan.lines[0].line.ctx, "killer");
    assert.equal(forced.plan.lines[1]?.line.event, "haunted", "and the killer answers");
  }
  // Budgets close a kind; done moments are not held twice.
  const noHaunting = planQuiet(world, (kind) => kind !== "haunting", () => () => 0);
  assert.notEqual(noHaunting?.kind, "haunting");
  // Nothing recorded, nothing said.
  assert.equal(planQuiet(worldOf(san, { w: "ivory", b: "sun" }, new NpcLibrary(NPC_LINES, () => false)), () => true, () => () => 0), null);
  // Gossip about a fresh death: a figure of the fallen's army whose voice talks of it.
  const fresh = ["e4", "d5", "exd5", "Nf6"];
  const gossip = planQuiet(worldOf(fresh, { w: "ivory", b: "sun" }), (kind) => kind === "gossip", () => () => 0);
  assert.equal(gossip?.kind, "gossip");
  if (gossip?.kind === "gossip") { assert.equal(gossip.about, "p"); assert.match(gossip.line.id, /^sun_p1_gossip_p_/); }
});

test("the dead drift through the hall in their own voices, and the beaten side's dead whisper together at the end", () => {
  const world = worldOf(["e4", "d5", "exd5", "Qxd5"], { w: "ivory", b: "sun" });
  const drift = pickDrift(world.memory, world.kingdoms, all, world.barks, () => 0, world.ply);
  assert.ok(drift && drift.line.ctx === "drift");
  assert.equal(pickDrift(world.memory, world.kingdoms, all, world.barks, () => .99, world.ply), null, "not every whisper is one of the dead");
  assert.equal(soldierVoice({ w: "ivory", b: "sun" }, { side: "b", kind: "p", origin: "d7" }), "sun_p2");
  const chorus = mateChorus(world.memory, world.kingdoms, all, "w");
  assert.equal(chorus.length, 1);
  assert.match(chorus[0].line.id, /^ivory_p1_shade_/);
});

test("presence: the hand is looked up at by the piece under it and its neighbours; a feared hand is flinched from", () => {
  assert.deepEqual(handWitnesses("e4", ["e4", "d5", "f3", "e6", "a1", "e5"]), ["e4", "d5", "e5", "f3"]);
  assert.deepEqual(handWitnesses("e4", ["d5", "e6"]), ["d5"], "the hand over an empty square: its neighbours look");
  assert.equal(handWitnesses("e4", ["e4", "d5", "e5", "f3", "f4", "f5", "d3", "d4"], 3).length, 3, "within the budget given");
  const target = { x: 0, y: 3, z: 0 };
  const self = handCue("p", target, { self: true, squares: 0, feared: false });
  assert.equal(self.gaze, 0, "the piece under the hand lifts its chin without turning");
  assert.ok(self.bow <= -HAND_LOOK_UP + 1e-9 && self.sustained && self.flinch === 0);
  const feared = handCue("p", target, { self: false, squares: 1, feared: true });
  assert.ok(feared.flinch > 0 && feared.posture < 0 && feared.pose === "dread", "a feared hand: a flinch and the weight drawn back");
  assert.ok(handCue("q", target, { self: false, squares: 1, feared: true }).flinch < feared.flinch, "the Queen barely flinches");
  assert.ok(talkCue("p", target, true).gaze > .9 && talkCue("p", target, false).delay > 0, "the listener turns a beat after");
  assert.ok(graveCue("p", target, 1, 2).bow > .1, "the living look down at a grave");
  assert.deepEqual(graveWitnesses("e4", ["e4", "a1", "f5", "d3", "g7"]), ["e4", "d3", "f5"]);
});

test("the minds' looks go through BoardReactionDirector's budget: never over a stronger reaction, released by tag", async () => {
  const { BoardReactionDirector } = await import("../../web/src/scene/boardReactionDirector");
  const director = new BoardReactionDirector("low", 1);
  const target = { x: 0, y: 3, z: 0 };
  const looks = ["e4", "d4", "f4", "d5", "e5", "f5"].map((square, i) => ({ id: `id${i}`, square, cue: handCue("p", target, { self: i === 0, squares: i ? 1 : 0, feared: false }) }));
  const plan = director.attend("hand", looks, .5);
  assert.equal(plan.reactions.length, director.budget, `the hand gets no more looks than the budget (${director.budget} on Low)`);
  assert.equal(director.activeCount, director.budget);
  // A stronger reaction (a capture's) takes a figure over; the hand cannot take it back.
  const capture = director.plan({ id: "cap", type: "capture-impact", point: { x: 0, y: 0, z: 0 }, victimColor: "w" },
    [{ id: "id0", square: "e4", kind: "p", color: "w", point: { x: .5, y: 0, z: 0 } }]);
  assert.ok(capture.reactions.some((reaction) => reaction.id === "id0"));
  assert.equal(director.attend("hand", looks.slice(0, 1), .5).reactions.length, 0, "the capture's look stands");
  // The hand narrowed to the capture's figure let its other looks go: talk has room, and is let go by its tag alone.
  assert.equal(director.activeCount, 1, "only the capture's look is held");
  assert.equal(director.attend("talk", [{ id: "t1", square: "a2", cue: talkCue("p", target, true) }], .8).reactions.length, 1);
  assert.deepEqual(director.releaseTag("hand"), [], "the capture's look is not the hand's to release");
  assert.deepEqual(director.releaseTag("talk"), ["t1"]);
});
