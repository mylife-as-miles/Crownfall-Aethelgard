import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { onlineReplayPgn } from "./replay-record";

const pgnOf = (moves: string[], comments: Record<number, string> = {}) => {
  const game = new Chess();
  game.setHeader("CFSeed", "00c0ffee"); game.setHeader("Event", "Online Duel");
  moves.forEach((uci, i) => { game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) }); if (comments[i]) game.setComment(comments[i]!); });
  return game.pgn();
};

test("a board that agrees with the record keeps its own PGN whole", () => {
  const pgn = pgnOf(["e2e4", "d7d5", "e4d5"], { 2: "[%cfcombat 1 p-p-a]" });
  const result = onlineReplayPgn(pgn, ["e2e4", "d7d5", "e4d5"]);
  assert.equal(result.kept, true);
  assert.equal(result.pgn, pgn);
});

test("a board that drifted is replaced by the record, keeping headers and the shared moves' combat records", () => {
  const board = pgnOf(["e2e4", "d7d5", "e4d5", "g8f6"], { 2: "[%cfcombat 1 p-p-a]", 3: "[%cfvoice x]" });
  const result = onlineReplayPgn(board, ["e2e4", "d7d5", "e4d5", "d8d5"]);
  assert.equal(result.kept, false);
  const game = new Chess(); game.loadPgn(result.pgn);
  assert.deepEqual(game.history(), ["e4", "d5", "exd5", "Qxd5"]);
  assert.equal(game.getHeaders().CFSeed, "00c0ffee", "the seed the duels are drawn from survives");
  const comments = game.getComments().map(c => c.comment);
  assert.deepEqual(comments, ["[%cfcombat 1 p-p-a]"], "only the shared capture keeps its record; the drifted move's comment is gone");
});
