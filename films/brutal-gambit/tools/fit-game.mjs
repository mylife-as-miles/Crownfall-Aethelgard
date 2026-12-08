import { Chess } from "chess.js";
import { readFileSync } from "node:fs";
const boards = JSON.parse(readFileSync("boards.json", "utf8"));
const moves = JSON.parse(readFileSync(process.argv[2] ?? "hmm.json", "utf8"));
const place = (g) => { let s = ""; for (const row of g.board()) for (const q of row) s += q ? (q.color === "w" ? q.type.toUpperCase() : q.type) : "."; return s; };
const cost = (want, have) => { let n = 0; for (let i = 0; i < 64; i++) if (want[i] !== "?" && want[i] !== have[i]) n++; return n; };
const g = new Chess(); let k = 0; const bad = [];
let total = 0;
for (let i = 41; i <= 470; i++) {
  while (k < moves.length && moves[k].f <= i) g.move(moves[k++].san);
  const c = cost(boards[i], place(g)); total += c;
  // A frame mid-animation differs in a square or two; flag frames that differ in three or more for a second running.
  if (c >= 3) bad.push([i, c]);
}
const runs = []; for (const [i, c] of bad) { const r = runs[runs.length - 1]; if (r && i - r.end <= 2) { r.end = i; r.max = Math.max(r.max, c); } else runs.push({ start: i, end: i, max: c }); }
console.log("mean squares off per frame", (total / 430).toFixed(2));
for (const r of runs.filter((r) => r.end - r.start >= 3)) console.log(`${(r.start / 15).toFixed(2)}-${(r.end / 15).toFixed(2)}s up to ${r.max} squares`);
console.log("final: stalemate", g.isStalemate(), "checkmate", g.isCheckmate(), g.fen());
