/**
 * Desync-safe replays of online duels. A finished online game is saved in the replay format the game already has
 * (shared/play/replay.ts, a PGN with Crownfall's headers and each capture's combat record in its comment). The moves
 * come from the online record, which both players agreed on, not from whatever this screen's board happens to hold:
 * where the board's game and the record are the same game (the usual case) the board's PGN is kept whole, comments and
 * all; where they differ (a repair that the board never caught up with), the record's moves are written out with the
 * board's headers, and the combat records of the moves the two share are kept.
 */
import { Chess } from "chess.js";
import { playUci, toUci } from "./position";

export interface ReplayRecordResult {
  pgn: string;
  /** Whether the board's own PGN was kept whole. */
  kept: boolean;
}

export function onlineReplayPgn(boardPgn: string, record: readonly string[]): ReplayRecordResult {
  const board = new Chess();
  board.loadPgn(boardPgn);
  const boardMoves = (board.history({ verbose: true }) as { from: string; to: string; promotion?: string }[]).map(toUci);
  if (boardMoves.length === record.length && boardMoves.every((move, i) => move === record[i])) return { pgn: boardPgn, kept: true };
  // The comments the board wrote, by the position after each of its moves.
  const comments = new Map<number, string>();
  for (const entry of board.getComments()) {
    const ply = plyOfFen(board, entry.fen);
    if (ply !== null) comments.set(ply, entry.comment);
  }
  const rebuilt = new Chess();
  for (const [key, value] of Object.entries(board.getHeaders())) if (value !== undefined && value !== null) rebuilt.setHeader(key, value);
  for (let i = 0; i < record.length; i++) {
    if (!playUci(rebuilt, record[i]!)) break;
    // A shared move keeps its combat record (its duel replays as it was performed).
    if (i < boardMoves.length && boardMoves.slice(0, i + 1).every((move, j) => move === record[j]) && comments.has(i)) rebuilt.setComment(comments.get(i)!);
  }
  return { pgn: rebuilt.pgn(), kept: false };
}

/** The ply (0-based move index) whose resulting position is `fen` in `game`'s history, or null. */
function plyOfFen(game: Chess, fen: string): number | null {
  const replay = new Chess();
  const moves = game.history({ verbose: true }) as { from: string; to: string; promotion?: string }[];
  for (let i = 0; i < moves.length; i++) {
    replay.move({ from: moves[i]!.from, to: moves[i]!.to, ...(moves[i]!.promotion ? { promotion: moves[i]!.promotion } : {}) });
    if (replay.fen() === fen) return i;
  }
  return null;
}
