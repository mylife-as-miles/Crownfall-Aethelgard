// An encyclopedia article that plays its game on the board: the Knight's Harrow. The article's account of the
// contest must be the game the replay plays, move for move, and only known games may be named.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Chess } from "chess.js";
import { getEncyclopedia, loadEncyclopediaArticle } from "./encyclopedia/catalogue";
import { ENCYCLOPEDIA_REPLAYS, isEncyclopediaReplay } from "./encyclopedia/replays";
import { CHRONICLES_CONTENT_POLICY } from "./status";
import { KNIGHT_GAMBIT_MOVES } from "../play/tutorial/knights";

const catalogue = getEncyclopedia(CHRONICLES_CONTENT_POLICY);
const source = readFileSync(new URL("../../docs/chronicles/encyclopedia-drafts/shared/shared-knights-harrow.md", import.meta.url), "utf8");

test("the Knight's Harrow article carries its game, and only it does", () => {
  assert.equal(catalogue.summary("shared-knights-harrow")?.replay, "knights-harrow");
  const withGames = catalogue.articles.filter((item) => item.replay).map((item) => item.id);
  assert.deepEqual(withGames, ["shared-knights-harrow"]);
  assert.ok(isEncyclopediaReplay("knights-harrow"));
  assert.ok(!isEncyclopediaReplay("salt-road"), "an unknown game is refused");
  assert.equal(ENCYCLOPEDIA_REPLAYS["knights-harrow"].moves, Math.ceil(KNIGHT_GAMBIT_MOVES.length / 2));
});

test("the article tells the game the replay plays", async () => {
  const game = new Chess();
  const history = KNIGHT_GAMBIT_MOVES.map((lan) => game.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), ...(lan[4] ? { promotion: lan[4] } : {}) }));
  const moveOf = (ply: number) => Math.floor(ply / 2) + 1;
  // One Reaver (the queen's-side Knight) takes fifteen by the thirty-fifth move.
  let square = "b1";
  const takes: number[] = [];
  history.forEach((move, ply) => { if (move.color === "w" && move.from === square) { square = move.to; if (move.captured) takes.push(ply); } });
  assert.equal(takes.length, 15);
  assert.equal(moveOf(takes[0]), 4, "the first Page falls on the fourth move");
  assert.equal(moveOf(takes[14]), 35, "the fifteenth on the thirty-fifth");
  assert.equal(history.filter((m) => m.color === "w" && m.captured).length, 15, "and no other piece of Solforiz takes");
  // Eight Legionnaires raised, every one a Reaver: four by the sixty-third move, four from the eighty-seventh to the ninety-sixth.
  const raised = history.map((m, ply) => (m.promotion ? { ply, piece: m.promotion } : null)).filter((r): r is { ply: number; piece: string } => !!r);
  assert.deepEqual(raised.map((r) => r.piece), Array(8).fill("n"));
  assert.deepEqual(raised.map((r) => moveOf(r.ply)), [54, 58, 60, 63, 87, 88, 93, 96]);
  // The Mute King takes the Matriarch, both Oracles and both Bastions, between the seventy-fourth and eighty-sixth moves.
  const given = history.map((m, ply) => (m.color === "b" && m.captured ? { ply, piece: m.captured, by: m.piece } : null)).filter((g): g is { ply: number; piece: string; by: string } => !!g);
  assert.deepEqual(given.map((g) => g.piece).sort(), ["b", "b", "q", "r", "r"]);
  assert.ok(given.every((g) => g.by === "k" && moveOf(g.ply) >= 74 && moveOf(g.ply) <= 86));
  // The hundred and eighth move: a draw, the king not attacked and no square left, ten Reavers on the board.
  assert.equal(moveOf(history.length - 1), 108);
  assert.ok(game.isStalemate());
  assert.equal(game.board().flat().filter((s) => s?.color === "w" && s.type === "n").length, 10);
  // And the article says so.
  for (const words of ["fifteen of the duchy's sixteen in thirty-five moves", "hundred and eighth move", "raised eight", "| 108 |", "| 74–86 |", "| 87–96 |", "a draw"]) {
    assert.ok(source.includes(words), `the article says "${words}"`);
  }
  const article = await loadEncyclopediaArticle("shared-knights-harrow", CHRONICLES_CONTENT_POLICY);
  assert.ok(article && article.sections.some((s) => s.heading === "The contest"));
});
