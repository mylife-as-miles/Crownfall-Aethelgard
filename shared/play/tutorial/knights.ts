/**
 * The Knight's Harrow: the most brutal Gambit on record, taught on the real match as the First Lesson is (script.ts,
 * machine.ts, main game/src/play/tutorial/). It is the game of the creator's reference film, move for move (read from
 * the film's own board, films/brutal-gambit/REFERENCE.md): Solforiz's Knight from b1 takes all fifteen of Korvenia's
 * pieces by move 35, forking King and Rook and then King and Queen on the way; Solforiz's eight Pawns are crowned
 * Knights; Solforiz gives its Queen, both Bishops and both Rooks to the lone King; and at move 108 ten Knights leave the
 * King in stalemate, not in check and with nowhere to go, not even allowed to lose. The player plays its turning
 * points from the Gambit's own positions, and the last step opens the whole game as an exact replay
 * (knightGambitPgn), every capture shown again with its duel.
 *
 * Its name and story are a working proposal awaiting the creator.
 */
import { registerLessonSteps, type LessonStep } from "./script";
import { encodeArmies, encodeShowSeed, SHOW_ARMIES_HEADER, SHOW_SEED_HEADER } from "../replay-show";
import type { MatchConfig } from "../match";

/** The whole Gambit, in long algebraic notation (from-to, and the piece a Pawn is crowned). */
export const KNIGHT_GAMBIT_MOVES: readonly string[] = Object.freeze([
  "b1c3", "e7e5", "c3e4", "d7d5", "e4c5", "c7c6", "c5b7", "c6c5", "b7c5", "f7f5", "c5e6", "g7g5", "e6g5", "f8d6", "g5e6", "g8f6",
  "e6c5", "e5e4", "c5e4", "f5f4", "e4f6", "e8e7", "f6d5", "e7e6", "d5f4", "e6e5", "f4g6", "e5e6", "g6h8", "e6e7", "h8g6", "e7d7",
  "g6e5", "d7c7", "e5f7", "c7c6", "f7g5", "c6c7", "g5h7", "c7c6", "h7f6", "c6c7", "f6d5", "c7c6", "d5b6", "c6c5", "b6c8", "c5d5",
  "c8d6", "d5c5", "d6b7", "c5c6", "b7d8", "c6c7", "d8c6", "c7d7", "c6b8", "d7c7", "b8a6", "c7c8", "a6c7", "c8d8", "c7a8", "d8d7",
  "a8c7", "d7e7", "c7b5", "e7d7", "b5a7", "d7d6", "d2d4", "d6e6", "e2e4", "e6f6", "f2f4", "f6g6", "g2g4", "g6h6", "h2h4", "h6g6",
  "c2c4", "g6f6", "b2b4", "f6e6", "a2a4", "e6d6", "c4c5", "d6e6", "d4d5", "e6f6", "e4e5", "f6g6", "f4f5", "g6f7", "g4g5", "f7e7",
  "h4h5", "e7d7", "b4b5", "d7c7", "a4a5", "c7d7", "c5c6", "d7e7", "c6c7", "e7d7", "c7c8n", "d7e8", "d5d6", "e8d7", "e5e6", "d7e8",
  "d6d7", "e8f8", "d7d8n", "f8g8", "e6e7", "g8g7", "e7e8n", "g7g8", "f5f6", "g8h7", "f6f7", "h7h8", "f7f8n", "h8g8", "f8e6", "g8h7",
  "e8d6", "h7g8", "d8c6", "g8h7", "e6f4", "h7g7", "d6b7", "g7f7", "g5g6", "f7f6", "h5h6", "f6f5", "g6g7", "f5f6", "h6h7", "f6f5",
  "c6e7", "f5e5", "d1e2", "e5d4", "e2e4", "d4e4", "c1e3", "e4e3", "f1e2", "e3e4", "a1a4", "e4e3", "a4a3", "e3e4", "a3e3", "e4e3",
  "g1h3", "e3e4", "e2d3", "e4d4", "d3c4", "d4c4", "e1g1", "c4c3", "f1d1", "c3c2", "d1c1", "c2c1", "g7g8n", "c1c2", "h7h8n", "c2c1",
  "b5b6", "c1c2", "b7c5", "c2c1", "a7c6", "c1d2", "b6b7", "d2c3", "b7b8n", "c3c4", "a5a6", "c4b5", "a6a7", "b5c4", "a7a8n", "c4b5",
  "c6d8", "b5c4", "c5d7", "c4b5", "d7f8", "b5c4", "e7c6", "c4c5", "f4e6", "c5d5", "h3f4", "d5e4", "e6g7", "e4f3", "g7e8", "f3e4",
  "c6e5", "e4f5", "f8e6", "f5e4", "g8f6", "e4f5", "d8c6",
]);

/** The match the Gambit was played in, and the lesson's: Solforiz against Korvenia on the eclipse arena, no clock. */
export const KNIGHT_LESSON_MATCH: Readonly<MatchConfig> = Object.freeze({
  mode: "classic", setting: "scene-01", difficulty: "easy", playerColor: "w", clockMinutes: null, lesson: "knights",
  armies: Object.freeze({ w: "sun", b: "empire" }),
});

/** The Gambit's own seed: its duels, spells and words are drawn from it, as any recorded match's are. */
export const KNIGHT_GAMBIT_SEED = 0x6b6e6967;

/** The positions the lesson's steps are played from (the Gambit's own, before each of its turning points). */
export const KNIGHT_FENS = Object.freeze({
  start: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  bite: "rnbqkbnr/pp3ppp/2p5/2Npp3/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 4",
  fork: "rn1q4/p7/3N4/2k5/8/8/PPPPPPPP/R1BQKBNR w KQ - 1 26",
  queen: "rn1q4/pN6/2k5/8/8/8/PPPPPPPP/R1BQKBNR w KQ - 3 27",
  crown: "8/N1Pk4/8/PP1PPPPP/8/8/8/R1BQKBNR w KQ - 1 54",
  gift: "2N5/NN2N1PP/8/PP6/3k1N2/8/4Q3/R1B1KBNR w KQ - 5 75",
  stalemate: "NNNNN2N/8/4NN2/4Nk2/5N2/8/8/6K1 w - - 23 108",
});

const F = KNIGHT_FENS;
export const KNIGHT_STEPS: readonly LessonStep[] = Object.freeze([
  { id: "knightWelcome", line: "knightWelcome", title: "titleKnightWelcome", gate: { kind: "look" }, demo: { kind: "present" }, fen: F.start, reply: null, marks: [{ square: "b1", kind: "select" }], hint: false },
  {
    id: "knightLeap", line: "knightLeap", title: "titleKnightLeap", gate: { kind: "move", from: "b1", to: "c3", settle: false }, demo: { kind: "pinch-carry", from: "b1", to: "c3" },
    fen: F.start, reply: { from: "e7", to: "e5" }, marks: [{ square: "b1", kind: "select" }, { square: "c3", kind: "hint" }], hint: true, practice: true,
  },
  {
    id: "knightBite", line: "knightBite", title: "titleKnightBite", gate: { kind: "move", from: "c5", to: "b7", settle: true }, demo: { kind: "pinch-carry", from: "c5", to: "b7" },
    fen: F.bite, reply: { from: "c6", to: "c5" }, marks: [{ square: "c5", kind: "select" }, { square: "b7", kind: "hint" }], hint: true,
  },
  {
    id: "knightFork", line: "knightFork", title: "titleKnightFork", gate: { kind: "move", from: "d6", to: "b7", settle: true }, demo: { kind: "pinch-carry", from: "d6", to: "b7" },
    fen: F.fork, reply: { from: "c5", to: "c6" }, marks: [{ square: "d6", kind: "select" }, { square: "b7", kind: "hint" }], hint: true, practice: true,
  },
  {
    id: "knightQueen", line: "knightQueen", title: "titleKnightQueen", gate: { kind: "move", from: "b7", to: "d8", settle: true }, demo: { kind: "pinch-carry", from: "b7", to: "d8" },
    fen: F.queen, reply: null, marks: [{ square: "b7", kind: "select" }, { square: "d8", kind: "hint" }], hint: true,
  },
  {
    id: "knightCrown", line: "knightCrown", title: "titleKnightCrown", gate: { kind: "move", from: "c7", to: "c8", settle: true, promotion: "n" }, demo: { kind: "pinch-carry", from: "c7", to: "c8" },
    fen: F.crown, reply: null, marks: [{ square: "c7", kind: "select" }, { square: "c8", kind: "hint" }], hint: true, practice: true,
  },
  {
    id: "knightGift", line: "knightGift", title: "titleKnightGift", gate: { kind: "move", from: "e2", to: "e4", settle: true }, demo: { kind: "pinch-carry", from: "e2", to: "e4" },
    fen: F.gift, reply: { from: "d4", to: "e4" }, marks: [{ square: "e2", kind: "select" }, { square: "e4", kind: "hint" }], hint: true,
  },
  {
    id: "knightStalemate", line: "knightStalemate", title: "titleKnightStalemate", gate: { kind: "move", from: "d8", to: "c6", settle: true }, demo: { kind: "pinch-carry", from: "d8", to: "c6" },
    fen: F.stalemate, reply: null, marks: [{ square: "d8", kind: "select" }, { square: "c6", kind: "hint" }], hint: true, practice: true,
  },
  { id: "knightFinale", line: "knightFinale", title: "titleKnightFinale", gate: { kind: "begin" }, demo: { kind: "none" }, fen: null, reply: null, marks: [], hint: false },
] satisfies LessonStep[]);
registerLessonSteps(KNIGHT_STEPS);

/** San for a long-algebraic move list, by chess.js. */
function sanOf(moves: readonly string[], Chess: new () => { move(m: { from: string; to: string; promotion?: string }): { san: string } }): string[] {
  const game = new Chess();
  return moves.map((lan) => game.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), ...(lan[4] ? { promotion: lan[4] } : {}) }).san);
}

/**
 * The whole Gambit as a match record, for the lesson's last step: its seed and its two kingdoms make the replay exact
 * (shared/play/replay-show.ts), so every capture plays its duel again, with the spells and words of those kingdoms.
 */
export function knightGambitPgn(Chess: new () => { move(m: { from: string; to: string; promotion?: string }): { san: string } }): string {
  const sans = sanOf(KNIGHT_GAMBIT_MOVES, Chess);
  const headers: [string, string][] = [
    ["Event", "The Knight's Harrow"], ["Site", "Eclipse"], ["White", "Solforiz"], ["Black", "Korvenia"], ["Result", "1/2-1/2"],
    [SHOW_SEED_HEADER, encodeShowSeed(KNIGHT_GAMBIT_SEED)], [SHOW_ARMIES_HEADER, encodeArmies(KNIGHT_LESSON_MATCH.armies!)],
    ["CFMatchId", "knights-harrow"], ["CFMode", "classic"], ["CFSetting", "scene-01"], ["CFPieces", "crownfall-v1"], ["Termination", "stalemate"],
  ];
  const body = sans.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san)).join(" ");
  return `${headers.map(([k, v]) => `[${k} "${v}"]`).join("\n")}\n\n${body} 1/2-1/2\n`;
}
