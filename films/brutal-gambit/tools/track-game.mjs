import { Chess } from "chess.js";
import { readFileSync, writeFileSync } from "node:fs";
const boards = JSON.parse(readFileSync("boards.json", "utf8"));
const place = (g) => { let s = ""; for (const row of g.board()) for (const q of row) s += q ? (q.color === "w" ? q.type.toUpperCase() : q.type) : "."; return s; };
const cost = (want, have) => { let n = 0; for (let i = 0; i < 64; i++) if (want[i] !== "?" && want[i] !== have[i]) n += (want[i] === "." || have[i] === ".") ? 1 : 0.6; return n; };
const K = +(process.argv[2] ?? 150), PLY = +(process.argv[3] ?? 0.8), FIRST = 41, LAST = +(process.argv[4] ?? 470);
let beam = [{ fen: new Chess().fen(), moves: [], score: 0 }];
for (let i = FIRST; i <= LAST; i++) {
  const b = boards[i];
  const next = new Map();
  const add = (fen, moves, score) => { const key = fen.split(" ").slice(0, 2).join(" "); const old = next.get(key); if (!old || old.score > score) next.set(key, { fen, moves, score }); };
  for (const s of beam) {
    const g = new Chess(s.fen);
    add(s.fen, s.moves, s.score + Math.min(cost(b, place(g)), 8));
    for (const m of g.moves({ verbose: true })) {
      g.move(m);
      add(g.fen(), [...s.moves, { f: i, san: m.san, lan: m.lan }], s.score + Math.min(cost(b, place(g)), 8) + PLY);
      g.undo();
    }
  }
  beam = [...next.values()].sort((a, b) => a.score - b.score).slice(0, K);
  if (i % 60 === 0) console.error((i / 15).toFixed(2), beam[0].score.toFixed(1), beam[0].moves.length, beam[0].fen);
}
const best = beam[0];
const g = new Chess(); for (const m of best.moves) g.move(m.san);
writeFileSync("hmm.json", JSON.stringify(best.moves));
console.log("score", best.score.toFixed(1), "plies", best.moves.length, "mate", g.isCheckmate(), g.fen());
console.log(g.pgn().split("\n").pop());
