/**
 * Positions for online duels: moves as UCI (`e2e4`, `e7e8q`), a short hash of the position after each move (both
 * sides compute it and compare, so a desync is caught on the move it happens), and the rebuilding of a position from a
 * move list (how a desync is repaired and how a dropped player resumes).
 */
import { Chess, type Move } from "chess.js";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export type PromotionPiece = "q" | "r" | "b" | "n";
export interface UciMove { from: string; to: string; promotion?: PromotionPiece }

const UCI = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

export function parseUci(uci: unknown): UciMove | null {
  if (typeof uci !== "string") return null;
  const match = UCI.exec(uci);
  if (!match || match[1] === match[2]) return null;
  return { from: match[1]!, to: match[2]!, ...(match[3] ? { promotion: match[3] as PromotionPiece } : {}) };
}

export function toUci(move: { from: string; to: string; promotion?: string | null }): string {
  return `${move.from}${move.to}${move.promotion ?? ""}`;
}

/**
 * The position's identity: FNV-1a (32 bit) of the FEN's placement, side to move, castling rights and en-passant
 * square. The move counters are left out (they follow from the move list, and a position reached by the same moves
 * must hash the same). Eight hex digits.
 */
export function positionHash(fen: string): string {
  const key = fen.split(" ").slice(0, 4).join(" ");
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** One move played on `chess`, or null when it is not legal there (the board is left as it was). */
export function playUci(chess: Chess, uci: string): Move | null {
  const move = parseUci(uci);
  if (!move) return null;
  // A promotion must name its piece; a move that is not a promotion must not (chess.js would ignore it otherwise).
  try {
    const legal = (chess.moves({ square: move.from as never, verbose: true }) as Move[]).find(item => item.to === move.to && (item.promotion ?? undefined) === move.promotion);
    if (!legal) return null;
    return chess.move({ from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) });
  } catch { return null; }
}

export interface Replayed {
  /** The position after the moves that were legal, in order. */
  fen: string;
  /** Each move's position hash. */
  hashes: string[];
  /** The index of the first move that was not legal, or -1 when all were. */
  illegalAt: number;
  chess: Chess;
}

/** Plays `moves` from `fen` (the standard opening position by default), stopping at the first that is not legal. */
export function replayUci(moves: readonly string[], fen = START_FEN): Replayed {
  const chess = new Chess(fen);
  const hashes: string[] = [];
  for (let i = 0; i < moves.length; i++) {
    if (!playUci(chess, moves[i]!)) return { fen: chess.fen(), hashes, illegalAt: i, chess };
    hashes.push(positionHash(chess.fen()));
  }
  return { fen: chess.fen(), hashes, illegalAt: -1, chess };
}

/** The side to move after `plies` moves from the opening position. */
export const sideAfter = (plies: number): "w" | "b" => (plies % 2 === 0 ? "w" : "b");
