import { test } from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import {
  ELEMENT_RATES, FINISHER_HOLD, MOMENT_SPELL_IDS, blendPose, elementSpellsFor, finisherPoints, finisherPose, finisherWeight, framesAll, holdsEnding, VAULT_SLASH, vaultSlash, chooseElementMoment, guardian, planElementMoments, spotOf, squareDistance, startFenOf,
  type CastingArmy, type CastingMove, type ElementMovePlan,
} from "./elements-casting";
import { ELEMENT_SOUNDS, elementSoundCue, soundCueExists } from "./elements-casting-sound";
import { ELEMENT_PAGE_IDS } from "../../web/src/scene/vfx/spells/spellbook";
import { ELEMENT_SPELL_IDS } from "../../web/src/scene/vfx/elements/looks";
import { showRandom } from "./replay-show";
import { elementSpellInfo } from "./elements-runtime";

/** The game's ledger for a list of moves, as the controller writes it. */
function ledger(sans: readonly string[], fen?: string): CastingMove[] {
  const chess = fen ? new Chess(fen) : new Chess();
  return sans.map((san) => {
    const move = chess.move(san);
    return {
      color: move.color, kind: move.piece, san: move.san, from: move.from, to: move.to, capture: !!move.captured,
      ...(move.captured ? { captured: move.captured } : {}), castle: move.isKingsideCastle() || move.isQueensideCastle(),
      promotion: move.promotion ?? null, check: chess.isCheck(), mate: chess.isCheckmate(),
    };
  });
}

const plan = (sans: readonly string[], armies: { w: CastingArmy; b: CastingArmy }, seed = 7, fen?: string) =>
  planElementMoments({ seed, moves: ledger(sans, fen), armies, startFen: fen ?? null });

/** A long game full of captures: each side takes when it can, from a seeded dice. */
function brawl(seed: number, plies = 110): string[] {
  const chess = new Chess(), dice = showRandom(seed), sans: string[] = [];
  while (sans.length < plies && !chess.isGameOver()) {
    const moves = chess.moves({ verbose: true });
    const takes = moves.filter((move) => move.captured);
    const pool = takes.length > 0 && dice() < 0.8 ? takes : moves;
    const move = pool[Math.floor(dice() * pool.length)];
    sans.push(chess.move(move.san).san);
  }
  return sans;
}

test("all 39 element spells are cast by somebody: 29 from the casters' pages, 10 at the moments", () => {
  const cast = [...ELEMENT_PAGE_IDS, ...MOMENT_SPELL_IDS];
  assert.equal(cast.length, 39);
  assert.deepEqual([...new Set(cast)].sort(), [...ELEMENT_SPELL_IDS].sort());
  // Each page spell's shot is planned as a built spell's is (rites/spellShot.ts): the air over the piece it needs, or its
  // travel from the hand (the runtime's elementSpellEntry carries them, shared/play/elements-runtime.ts).
  for (const id of ELEMENT_PAGE_IDS) {
    const info = elementSpellInfo(id);
    assert.ok(info.travels === true || (info.air ?? 0) > 0, `${id} names its air or its travel`);
  }
});

test("what a match warms: each kingdom's own spells, and between the four of them all 39", () => {
  assert.deepEqual(elementSpellsFor("empire").sort(), ["aegis", "arcane-barrage", "aurora-veil", "black-flame", "dust-devils", "fissure", "meteor", "portal", "rift", "singularity", "starfall", "upheaval", "wind-slash"]);
  assert.ok(elementSpellsFor("sun").includes("supernova") && elementSpellsFor("sun").includes("phoenix") && !elementSpellsFor("sun").includes("blizzard"));
  assert.ok(elementSpellsFor("ivory").includes("blizzard") && elementSpellsFor("ivory").includes("ice-wall"));
  const all = new Set((["empire", "kwind", "sun", "ivory"] as const).flatMap(elementSpellsFor));
  assert.equal(all.size, 39);
});

test("check: an Aegis round the King in check, in its own colours, held, and let go by the move that answers it", () => {
  const plans = plan(["e4", "f5", "Qh5+", "g6", "Qxg6+", "hxg6"], { w: "sun", b: "kwind" });
  assert.deepEqual(plans[2].check, { spell: "aegis", moment: "check", army: "kwind", side: "b", rank: "k", at: spotOf("e8"), square: "e8", held: true });
  assert.equal(plans[2].ends, null);
  assert.equal(plans[3].ends, "b", "...g6 answers the check: Kwind-09's King lets its Aegis go");
  assert.equal(plans[3].check, null);
  assert.ok(plans[4].check, "checked again");
  assert.equal(plans[5].ends, "b");
  assert.equal(plans[1].ends, null);
  // A King that steps out of check: the Aegis is still let go by that move (the scene lets it go as the King lifts).
  const walk = plan(["e4", "e5", "Qh5", "Nc6", "Qxf7+", "Kxf7"], { w: "ivory", b: "empire" });
  assert.equal(walk[4].check?.square, "e8"); assert.equal(walk[5].ends, "b");
});

test("checkmate: the mated King's Aegis shatters, and the winner's finisher: Solforiz's Supernova, Aethelgard's Blizzard", () => {
  const scholars = ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"];
  const sun = plan(scholars, { w: "sun", b: "ivory" })[6];
  assert.equal(sun.check, null, "the mate is not a held check");
  assert.deepEqual(sun.mate?.shatter, { spell: "aegis", moment: "mate", army: "ivory", side: "b", rank: "k", at: spotOf("e8"), square: "e8", held: true });
  assert.equal(sun.mate?.finisher?.spell, "supernova"); assert.equal(sun.mate?.finisher?.army, "sun"); assert.equal(sun.mate?.finisher?.square, "e8");
  assert.equal(plan(scholars, { w: "ivory", b: "sun" })[6].mate?.finisher?.spell, "blizzard");
  assert.equal(plan(scholars, { w: "empire", b: "sun" })[6].mate?.finisher, null, "Korvenia keeps its downfall");
  assert.equal(plan(scholars, { w: "kwind", b: "sun" })[6].mate?.finisher, null, "Kwind-09 keeps its downfall");
  assert.ok(plan(scholars, { w: "kwind", b: "sun" })[6].mate?.shatter, "every kingdom's King has the Aegis that breaks");
  // The Queen's mating capture is no flourish and no guard, even over a defended Korvenia piece.
  const guarded = plan(scholars, { w: "sun", b: "empire" })[6];
  assert.equal(guarded.guard, null); assert.equal(guarded.flourish, null);
});

test("castling: Aethelgard's Ice Wall rises in front of the castled King; no other kingdom raises one", () => {
  const sans = ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "d6", "d3", "Bg4", "Nc3", "Qd7", "Be3", "O-O-O"];
  const ivory = plan(sans, { w: "ivory", b: "ivory" });
  assert.deepEqual(ivory[6].castle, { spell: "ice-wall", moment: "castle", army: "ivory", side: "w", rank: "k", at: { file: 6, rank: 0.5 }, square: "g1", from: spotOf("g1") });
  assert.deepEqual(ivory[13].castle?.at, { file: 2, rank: 6.5 }, "Black's long castling: the wall between the King's rank and the next, over b, c and d");
  assert.equal(plan(sans, { w: "sun", b: "empire" })[6].castle, null);
  assert.equal(plan(sans, { w: "sun", b: "ivory" })[6].castle, null);
  assert.ok(plan(sans, { w: "sun", b: "ivory" })[13].castle);
});

test("promotion: an Aurora Veil over the square for every kingdom, in the crowned side's colours", () => {
  const fen = "8/P6k/8/8/8/8/6K1/8 w - - 0 1";
  for (const army of ["empire", "kwind", "sun", "ivory"] as const) {
    const veil = plan(["a8=Q"], { w: army, b: "sun" }, 3, fen)[0].promotion;
    assert.deepEqual(veil, { spell: "aurora-veil", moment: "promote", army, side: "w", rank: "q", at: spotOf("a8"), square: "a8" });
  }
  assert.equal(plan(["a8=N"], { w: "kwind", b: "sun" }, 3, fen)[0].promotion?.rank, "n");
  assert.equal(startFenOf(`[Event "x"]\n[FEN "${fen}"]\n\n1. a8=Q`), fen);
  assert.equal(startFenOf("1. e4"), null);
});

test("Korvenia's guard: a defended piece taken gets its Bishop's or Queen's Aegis; an undefended one does not", () => {
  // 3.Nxe5: Nc6 can take back on e5. The first guarded capture of a match always gets its Aegis.
  const loose = plan(["e4", "e5", "Nf3", "Nc6", "Nxe5"], { w: "sun", b: "empire" });
  assert.equal(loose[4].guard?.square, "e5");
  assert.deepEqual(loose[4].guard?.from, spotOf("c8"), "only the Knight takes back: the nearest Bishop or Queen still standing raises it");
  assert.equal(loose[4].guard?.army, "empire"); assert.equal(loose[4].guard?.side, "b"); assert.equal(loose[4].guard?.held, true);
  assert.equal(loose[4].guard?.rank, "b");
  // 2...Qxd5 is legal after exd5: the Queen that could take back raises it.
  const queen = plan(["e4", "d5", "exd5"], { w: "sun", b: "empire" })[2].guard;
  assert.equal(queen?.square, "d5"); assert.deepEqual(queen?.from, spotOf("d8"));
  // Nothing takes back: no Aegis.
  assert.equal(plan(["e4", "d5", "Bb5+", "c6", "Bxc6+"], { w: "sun", b: "empire" })[4].guard?.square, "c6", "Nb8 and b7 take back on c6");
  assert.equal(plan(["e4", "f5", "exf5"], { w: "sun", b: "empire" })[2].guard, null, "nothing takes back on f5");
  // A Bishop that could take back is preferred over a Queen further off.
  const after = new Chess();
  for (const san of ["e4", "e5", "Nf3", "d6", "d4", "Bg4", "dxe5", "Bxf3", "Qxf3", "dxe5", "Bc4", "Nf6", "Qb3", "Qe7", "Bxf7+"]) after.move(san);
  assert.deepEqual(guardian(after, "b", "f7"), { square: "e7", kind: "q" }, "the Queen on e7 takes back on f7 (and the King)");
  const bishop = new Chess("q3k3/8/2b5/3p4/4P3/8/8/4K3 w - - 0 1");
  bishop.move("exd5");
  assert.deepEqual(guardian(bishop, "b", "d5"), { square: "c6", kind: "b" });
});

test("the guard needs Korvenia, a defender and its spacing; only a Bishop or Queen raises it", () => {
  const after = new Chess("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1");
  after.move("exd5");
  assert.equal(guardian(after, "b", "d5"), null, "nothing takes back, no Bishop or Queen: no guard");
  const defended = new Chess("4k3/2p5/8/3p4/4P3/8/8/4K3 w - - 0 1");
  defended.move("exd5");
  assert.equal(guardian(defended, "b", "d5"), null, "a Pawn takes back, but no Bishop or Queen stands to raise it");
  const queen = new Chess("q3k3/2p5/8/3p4/4P3/8/8/4K3 w - - 0 1");
  queen.move("exd5");
  assert.deepEqual(guardian(queen, "b", "d5"), { square: "a8", kind: "q" }, "the Queen raises it though the Pawn takes back");
  const plans = plan(["e4", "d5", "exd5", "Qxd5"], { w: "sun", b: "kwind" });
  assert.equal(plans[2].guard, null, "Kwind-09 has no guard");
});

test("the guard's rate: the first always, then at its chance and never within its gap", () => {
  let guarded = 0, eligible = 0;
  for (let seed = 1; seed <= 24; seed += 1) {
    const sans = brawl(seed);
    const plans = plan(sans, { w: "sun", b: "empire" }, seed);
    const at = plans.filter((p) => p.guard).map((p) => p.index);
    for (let i = 1; i < at.length; i += 1) assert.ok(at[i] - at[i - 1] >= ELEMENT_RATES.guard.gap, `seed ${seed}: guards at ${at[i - 1]} and ${at[i]}`);
    guarded += at.length;
    const black = plans.filter((p) => p.guard?.side === "b").length;
    assert.equal(black, at.length, "only Korvenia's pieces are guarded");
    const moves = ledger(sans);
    eligible += plans.filter((p) => moves[p.index].capture).length;
  }
  assert.ok(guarded > 24, `guards are seen (${guarded})`);
  assert.ok(guarded < eligible / 3, `but on a small share of captures (${guarded} of ${eligible})`);
});

test("flourishes: about half the Knights' and Rooks' captures, never two within six plies, never on the mate", () => {
  let knights = 0, knightFlourish = 0, rooks = 0, rookFlourish = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    const sans = brawl(seed * 31), moves = ledger(sans);
    const plans = plan(sans, { w: "ivory", b: "kwind" }, seed);
    let last = -Infinity;
    for (const p of plans) {
      const move = moves[p.index];
      if (p.flourish) {
        assert.ok(p.index - last >= ELEMENT_RATES.flourish.gap, `seed ${seed}: flourishes at ${last} and ${p.index}`);
        last = p.index;
        assert.equal(p.flourish.piece, move.kind); assert.ok(move.capture); assert.ok(!move.mate);
        if (p.flourish.piece === "n") {
          assert.equal(p.flourish.blow?.spell, "wind-slash"); assert.equal(p.flourish.land?.spell, "dust-devils");
          assert.equal(p.flourish.land?.square, move.to); assert.deepEqual(p.flourish.blow?.from, spotOf(move.from));
        } else {
          const reach = squareDistance(move.from, move.to);
          const spell = p.flourish.blow!.spell;
          if (reach >= ELEMENT_RATES.longRange) assert.equal(spell, "meteor");
          else if (reach < ELEMENT_RATES.fissureFrom) assert.equal(spell, "upheaval");
          else assert.ok(spell === "upheaval" || spell === "fissure");
          assert.equal(p.flourish.land, null);
        }
        assert.equal(p.flourish.blow?.army, move.color === "w" ? "ivory" : "kwind", "in the capturing kingdom's colours");
      }
      if (move.capture && !move.mate && (move.kind === "n" || move.kind === "r")) {
        if (move.kind === "n") { knights += 1; if (p.flourish) knightFlourish += 1; } else { rooks += 1; if (p.flourish) rookFlourish += 1; }
      }
    }
  }
  const share = (knightFlourish + rookFlourish) / (knights + rooks);
  assert.ok(knights > 20 && rooks > 20, `enough captures (${knights} by Knights, ${rooks} by Rooks)`);
  assert.ok(share > 0.15 && share < 0.5, `a flourish on some of them, spaced (${share.toFixed(2)})`);
});

test("a Rook's long-range take is a Meteor", () => {
  const fen = "4k3/p7/8/8/8/8/8/R3K3 w - - 0 1";
  // Try seeds until the flourish's dice allow one: the spell is then the Meteor (six squares).
  const plans = Array.from({ length: 40 }, (_, seed) => plan(["Rxa7"], { w: "sun", b: "ivory" }, seed, fen)[0]);
  const played = plans.filter((p) => p.flourish);
  assert.ok(played.length > 5 && played.length < 35, `at its chance (${played.length} of 40)`);
  for (const p of played) assert.equal(p.flourish?.blow?.spell, "meteor");
  const near = Array.from({ length: 40 }, (_, seed) => plan(["Rxa2"], { w: "sun", b: "ivory" }, seed, "4k3/8/8/8/8/8/p7/R3K3 w - - 0 1")[0]);
  for (const p of near.filter((p) => p.flourish)) assert.equal(p.flourish?.blow?.spell, "upheaval", "one square: the stone heaves under the blow");
});

test("deterministic: the same seed and moves give the same plan, a move's plan does not change as the game goes on", () => {
  const sans = brawl(4242, 90), moves = ledger(sans), armies = { w: "empire", b: "sun" } as const;
  const whole = planElementMoments({ seed: 99, moves, armies });
  assert.deepEqual(planElementMoments({ seed: 99, moves, armies }), whole);
  for (const index of [10, 31, 57, moves.length - 1]) assert.deepEqual(chooseElementMoment({ seed: 99, moves: moves.slice(0, index + 1), armies }), whole[index]);
  assert.deepEqual(chooseElementMoment({ seed: 99, moves, armies }, 40), whole[40]);
  const other = planElementMoments({ seed: 100, moves, armies });
  const rolled = (plans: ElementMovePlan[]) => plans.map((p) => `${p.flourish?.blow?.spell ?? "-"}${p.guard ? "g" : ""}`).join(",");
  assert.notEqual(rolled(other), rolled(whole), "another match rolls other flourishes");
  assert.equal(chooseElementMoment({ seed: 1, moves: [], armies }), null);
  assert.deepEqual(planElementMoments({ seed: null, moves, armies }), planElementMoments({ seed: null, moves, armies }), "an older record without a seed is seeded from its moves");
  // A record the engine cannot replay stops planning where it breaks: nothing is cast past it.
  const broken = [...moves.slice(0, 5), { ...moves[5], san: "Qxz9" }, ...moves.slice(6)];
  assert.equal(planElementMoments({ seed: 1, moves: broken, armies }).length, 5);
});

test("sounds: every one of the 39 borrows the bank's existing sounds, a gathering only from a spell's own", () => {
  assert.deepEqual(Object.keys(ELEMENT_SOUNDS).sort(), [...ELEMENT_SPELL_IDS].sort());
  for (const [id, sound] of Object.entries(ELEMENT_SOUNDS)) {
    for (const moment of ["gather", "cast", "strike"] as const) {
      const cue = sound[moment];
      if (cue !== null) assert.ok(soundCueExists(cue, moment), `${id} ${moment}: ${cue} is in the bank`);
    }
    assert.ok(sound.volume > 0 && sound.volume <= 1, id);
  }
  // Every page spell is heard as it leaves the hand and as it lands.
  for (const id of ELEMENT_PAGE_IDS) { assert.ok(elementSoundCue(id, "cast"), id); assert.ok(elementSoundCue(id, "strike"), id); }
  // Solforiz's fire gathers with the generic charge, as its built spells do.
  for (const id of ["fireball", "inferno", "judgment", "phoenix", "fire-tornado"]) assert.equal(elementSoundCue(id, "gather"), null);
  assert.equal(elementSoundCue("aegis", "strike"), "spell.frost-line.strike", "the dome breaks as glass");
  assert.equal(elementSoundCue("nothing", "cast"), null);
  assert.equal(soundCueExists("rite.phoenix.cry", "gather"), false, "a summon's cue cannot be timed as a gathering");
});

test("Supernova and Blizzard hold the ending's camera wide enough for them until they peak, and nothing else does", () => {
  assert.ok(holdsEnding("supernova") && holdsEnding("blizzard"));
  for (const id of ELEMENT_SPELL_IDS) if (id !== "supernova" && id !== "blizzard") assert.equal(holdsEnding(id), false, id);
  // The downfall's close shot on a King on e8 (z -3.57): in at a metre, looking down a little.
  const king = { x: 0.51, y: 0, z: -3.57 };
  const close = { position: { x: 0.9, y: 1.4, z: -2.4 }, target: { x: 0.51, y: 0.7, z: -3.57 }, fov: 38 };
  for (const [spell, size] of [["supernova", 0.9], ["blizzard", 0.75]] as const) {
    const hold = FINISHER_HOLD[spell], points = finisherPoints(king, { radius: hold.radius * size, top: 0.95 + hold.air * size });
    assert.equal(framesAll(close, points, 16 / 9), false, `${spell}: the close shot loses it (what look filmed)`);
    const wide = finisherPose(close, points, 16 / 9, 11);
    assert.ok(framesAll(wide, points, 16 / 9), `${spell}: held, all of it is in frame`);
    // Pulled back along the shot's own line, looking where it looked.
    assert.deepEqual(wide.target, close.target); assert.equal(wide.fov, close.fov);
    const along = (p: typeof king) => ({ x: p.x - close.target.x, y: p.y - close.target.y, z: p.z - close.target.z });
    const a = along(close.position), b = along(wide.position), cos = (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z));
    assert.ok(cos > 0.9999 && Math.hypot(b.x, b.y, b.z) > Math.hypot(a.x, a.y, a.z));
    // A shot that already frames it (the downfall's first, wide one) is left exactly as it is: nothing moves in.
    const opening = { position: { x: 0, y: 6.4, z: 8.6 }, target: { x: 0.3, y: 0.5, z: -1 }, fov: 46.6 };
    assert.ok(framesAll(opening, points, 16 / 9)); assert.equal(finisherPose(opening, points, 16 / 9, 11), opening);
  }
  // Against the hall's wall: the eye stops at the reach and the lens widens to keep it all.
  const big = finisherPoints(king, { radius: 2, top: 3.2 });
  const far = finisherPose(close, big, 16 / 9, 4.2);
  assert.ok(Math.hypot(far.position.x, far.position.z) <= 4.2 + 1e-6 && far.fov > close.fov && far.fov <= 75);
  if (far.fov < 75) assert.ok(framesAll(far, big, 16 / 9));
  // Held fully until the peak, then handed back smoothly.
  assert.equal(finisherWeight(1, 2, 1.2), 1); assert.equal(finisherWeight(2, 2, 1.2), 1);
  assert.ok(finisherWeight(2.6, 2, 1.2) > 0 && finisherWeight(2.6, 2, 1.2) < 1); assert.equal(finisherWeight(3.2, 2, 1.2), 0);
  const half = blendPose(close, { ...close, fov: 50, position: { x: 0.9, y: 3.4, z: 0 } }, 0.5);
  assert.equal(half.fov, 44); assert.equal(half.position.y, 2.4);
});

test("in a vault the Wind Slash lands 0.3 s before the whirl's crescent, across the piece from the side, never along the Knight", () => {
  const knight = { x: 0, y: 0.6, z: 0.5 }, victim = { x: 0, y: 0.62, z: -0.5 }, eye = { x: 3, y: 4, z: 6 };
  const lead = () => 0.42;
  const slash = vaultSlash({ knight, victim, eye, crescentIn: 1.33 + 0.0, blowLead: lead });
  assert.equal(VAULT_SLASH.ahead, 0.3);
  assert.ok(Math.abs(slash.landsIn - (1.33 - 0.3)) < 1e-9, `lands ${slash.landsIn}`);
  assert.ok(Math.abs(slash.delay - (1.33 - 0.3 - 0.42)) < 1e-9);
  assert.deepEqual(slash.at, victim, "through the piece");
  // Square to the Knight's line, a square out, on the side away from the eye.
  const out = { x: slash.from.x - victim.x, z: slash.from.z - victim.z }, line = { x: victim.x - knight.x, z: victim.z - knight.z };
  assert.ok(Math.abs(out.x * line.x + out.z * line.z) < 1e-9);
  assert.ok(Math.abs(Math.hypot(out.x, out.z) - VAULT_SLASH.side) < 1e-9);
  assert.ok(out.x * (eye.x - victim.x) + out.z * (eye.z - victim.z) < 0, "the far side from the eye");
  // Its path stays clear of the Knight's body (more than a third of a square from it).
  const seg = (p: typeof knight, a: typeof knight, b: typeof knight) => {
    const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
  };
  assert.ok(seg(knight, slash.from, slash.at) > 0.34 * 1.02 * 2, `clear of the Knight (${seg(knight, slash.from, slash.at).toFixed(2)})`);
  // The lead is asked for this very path.
  let asked: unknown = null;
  vaultSlash({ knight, victim, eye, crescentIn: 1, blowLead: (from, at) => { asked = { from, at }; return 0.4; } });
  assert.deepEqual((asked as { at: unknown }).at, victim);
  // A whirl too near for the full beat: cast at once, landing as early as it can.
  const late = vaultSlash({ knight, victim, eye, crescentIn: 0.5, blowLead: lead });
  assert.equal(late.delay, 0); assert.equal(late.landsIn, 0.42);
  // Either side of the board: always away from the eye.
  const other = vaultSlash({ knight, victim, eye: { x: -3, y: 4, z: 6 }, crescentIn: 1, blowLead: lead });
  assert.ok(other.from.x > victim.x && slash.from.x < victim.x);
});

test("water, ice, wind, acid and void never burn the piece: no burn death, no fire kill, under any setting", async () => {
  const { spellBurns } = await import("../../web/src/scene/vfx/spells/spell");
  const { deathStyle, isFireKill } = await import("../../web/src/scene/death/deathStyle");
  const { BOOK_IDS } = await import("../../web/src/scene/vfx/spells/spellbook");
  const { readFileSync } = await import("node:fs");
  const cold = ["Water", "Ice", "Wind", "Acid", "Void"];
  // What the match makes of a spell's death (castDrawnSpell): a fire kill only where the spell burns.
  const cause = (death: Parameters<typeof spellBurns>[0], by: "b" | "q") => ({ source: spellBurns(death) ? "spell" as const : "melee" as const, by });
  let checked = 0;
  for (const id of ELEMENT_SPELL_IDS) {
    const info = elementSpellInfo(id);
    if (!cold.includes(info.group) || ["aegis", "aurora-veil", "ice-wall"].includes(id)) continue;
    checked += 1;
    assert.notEqual(info.death, "burn", `${id} (${info.group}) does not burn`);
    for (const by of ["b", "q"] as const) {
      assert.equal(isFireKill(cause(info.death, by)), false, id);
      for (const intensity of ["minimal", "cinematic", "full"] as const) for (const reducedMotion of [false, true]) for (const physics of [false, true]) {
        const style = deathStyle(cause(info.death, by), { intensity, reducedMotion, physics, tactical: false, menuBoard: false });
        assert.ok(style === "clip" || style === "ragdoll", `${id} ${intensity} ${reducedMotion} ${physics}: ${style}`);
      }
    }
    if (info.group === "Water") assert.equal(info.mark, "none", `${id} leaves no burn on the stone`);
    if (info.group === "Ice") assert.notEqual(info.mark, "burn", `${id} leaves no burn on the stone`);
  }
  assert.equal(checked, 15);
  // The creator's table of deaths, exactly.
  const deaths: Record<string, string[]> = {
    burn: ["fireball", "inferno", "ember-swarm", "phoenix", "lava-geyser", "fire-tornado", "black-flame", "judgment", "radiant-lance", "solar-flare", "supernova", "starfall", "meteor", "thunderstrike", "chain-arc", "ball-lightning", "thunderstorm"],
    pierce: ["glacial-spike", "frozen-lightning", "arcane-barrage", "wind-slash"],
    fall: ["tidal-lance", "geyser", "tsunami", "absolute-zero", "blizzard", "cyclone", "dust-devils", "upheaval", "fissure", "rift", "portal", "singularity", "toxic-bloom", "corrosion-cloud", "plague-swarm"],
  };
  for (const [death, ids] of Object.entries(deaths)) for (const id of ids) assert.equal(elementSpellInfo(id as never).death, death, id);
  // The spells that never kill are cast only at moments, never by a capture: no death of theirs is ever read.
  for (const id of ["aegis", "aurora-veil", "ice-wall"]) assert.ok(!(BOOK_IDS as readonly string[]).includes(id), id);
  // The match reads it so: a spell that does not burn is no fire kill, falls at the blow where it pins nothing, and is
  // heard with its own blow and no fire.
  const scene = readFileSync(new URL("../../web/src/scene/sceneEngine.ts", import.meta.url), "utf8");
  assert.match(scene, /if \(!spellBurns\(entry\.death\)\) this\.killedBy\.set\(victim, \{ source: "melee", by: attacker\.kind \}\);/);
  assert.match(scene, /const pins = pierce && !entry\.id\.startsWith\("element:"\), struckDown = !pins && !spellBurns\(entry\.death\);/);
  assert.match(scene, /\} else if \(drawn\?\.death === "fall"\) \{\n[^]*?audio\.cue\(this\.spellBank\.spellCue\(drawn\.id, "strike"\)/);
  assert.equal(spellBurns(undefined), true, "a built spell with no death named is a fire kill, as before");
});
