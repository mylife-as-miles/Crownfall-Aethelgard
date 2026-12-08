// The brutal game, built in stages. Korvenia (Black) never takes a piece.
//  A. Korvenia's pieces walk into Solforiz's reach and are taken, until only the King stands.
//  B. Solforiz's eight Pawns march home and are crowned Knights, the King always left a quiet move.
//  C. A cooperative search for a Knight's mate.
import { Chess } from "chess.js";
let seed = +(process.argv[2] ?? 1);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (list) => list[Math.floor(rnd() * list.length)];
const blackCount = (g) => g.board().flat().filter((s) => s && s.color === "b" && s.type !== "k").length;
const key = (g) => g.fen().split(" ").slice(0, 4).join(" ");
const quiet = (g) => g.moves({ verbose: true }).filter((m) => !m.captured);
const PREF = { n: 6, r: 5, q: 4, b: 4, p: 2, k: 0 }; // who should take: Knights first, for their flourishes

function attacked(g, square) { return g.isAttacked(square, "w"); }
/** A square one of Solforiz's Knights (or Rooks) can reach: Korvenia's pieces are fed to them. */
function knightReach(g, square) {
  for (const row of g.board()) for (const q of row) if (q && q.color === "w" && (q.type === "n" || q.type === "r")) {
    const fx = q.square.charCodeAt(0) - square.charCodeAt(0), fy = +q.square[1] - +square[1];
    if (q.type === "n" && ((Math.abs(fx) === 1 && Math.abs(fy) === 2) || (Math.abs(fx) === 2 && Math.abs(fy) === 1))) return true;
  }
  return false;
}
let others = 0.15;
const takeOthers = () => rnd() < others;

function stageA(g, seen) {
  for (let ply = 0; ply < 200 && blackCount(g) > 0; ply++) {
    if (g.turn() === "w") {
      const moves = g.moves({ verbose: true }).filter((m) => !m.promotion);
      const takes = moves.filter((m) => m.captured && m.piece !== "k" && (m.piece === "n" || m.piece === "r" || takeOthers()));
      let move;
      if (takes.length) {
        const best = Math.max(...takes.map((m) => PREF[m.piece] + rnd() * 3));
        move = takes.find((m) => PREF[m.piece] + rnd() * 3 >= best - 1) ?? takes[0];
      } else {
        // Develop: a move that reaches the most Korvenian squares, never the King's walk.
        let bestScore = -Infinity;
        for (const m of moves) {
          if (m.piece === "k") continue;
          g.move(m);
          const s = g.moves({ verbose: true }).length + (m.piece === "n" ? 14 : 0) + rnd() * 6 - (seen.has(key(g)) ? 50 : 0);
          g.undo();
          if (s > bestScore) { bestScore = s; move = m; }
        }
      }
      if (!move) return false;
      g.move(move);
    } else {
      const moves = quiet(g);
      if (!moves.length) return false;
      // Walk a piece into reach; failing that, open lines for it.
      const toKnights = moves.filter((m) => m.piece !== "k" && knightReach(g, m.to));
      const into = toKnights.length ? toKnights : moves.filter((m) => m.piece !== "k" && attacked(g, m.to) && rnd() < 0.3);
      let move = into.length ? pick(into) : null;
      if (!move) {
        let bestScore = -Infinity;
        for (const m of moves) {
          if (m.piece === "k") continue;
          g.move(m);
          const s = g.moves({ verbose: true }).filter((r) => r.captured).length * 10 + rnd() * 5 - (seen.has(key(g)) ? 50 : 0) - (g.inCheck() ? 40 : 0);
          g.undo();
          if (s > bestScore) { bestScore = s; move = m; }
        }
      }
      if (!move) move = pick(moves);
      g.move(move);
    }
    seen.add(key(g));
    if (g.isGameOver()) return false;
  }
  return blackCount(g) === 0;
}

function stageB(g, seen) {
  const crowned = () => g.history({ verbose: true }).filter((m) => m.promotion === "n").length;
  for (let ply = 0; ply < 260 && crowned() < 8; ply++) {
    if (g.turn() === "w") {
      const moves = g.moves({ verbose: true }).filter((m) => !m.promotion || m.promotion === "n");
      // The most advanced Pawn that can go, leaving the King a quiet move and no draw.
      const ranked = moves.map((m) => {
        let s = m.piece === "p" ? (m.promotion ? 100 : (+m.to[1]) * 5) : m.piece === "k" ? -10 : 1;
        s += rnd() * 4;
        if (m.captured) s -= 1000;
        g.move(m);
        if (g.isGameOver() || !quiet(g).length || seen.has(key(g))) s -= 1e6;
        g.undo();
        return { m, s };
      }).sort((a, b) => b.s - a.s);
      if (!ranked.length || ranked[0].s < -1e5) return false;
      g.move(ranked[0].m);
    } else {
      const moves = quiet(g);
      if (!moves.length) return false;
      // The King keeps clear of the files the Pawns still need.
      const ranked = moves.map((m) => {
        g.move(m);
        let s = rnd() * 3 - (seen.has(key(g)) ? 100 : 0);
        for (const row of g.board()) for (const q of row) if (q && q.color === "w" && q.type === "p" && q.square[0] === m.to[0] && +q.square[1] < +m.to[1]) s -= 20;
        g.undo();
        return { m, s };
      }).sort((a, b) => b.s - a.s);
      g.move(ranked[0].m);
    }
    seen.add(key(g));
    if (g.isGameOver()) return false;
  }
  return crowned() === 8;
}

/** Cooperative: Solforiz to move, a Knight's mate within `depth` of its moves, Korvenia answering quietly. */
function stageC(g, depth, seen) {
  if (g.turn() !== "w") return null;
  const white = g.moves({ verbose: true }).filter((m) => !m.captured && !m.promotion);
  for (const m of white) {
    g.move(m);
    if (g.isCheckmate() && m.piece === "n") { g.undo(); return [m]; }
    if (depth > 1 && !g.isGameOver() && !seen.has(key(g))) {
      for (const b of quiet(g)) {
        g.move(b);
        if (!g.isGameOver()) { const rest = stageC(g, depth - 1, seen); if (rest) { g.undo(); g.undo(); return [m, b, ...rest]; } }
        g.undo();
      }
    }
    g.undo();
  }
  return null;
}

let best = null;
const attempts = +(process.argv[3] ?? 200);
for (let attempt = 0; attempt < attempts; attempt++) {
  const g = new Chess(), seen = new Set([key(g)]);
  if (!stageA(g, seen)) continue;
  if (g.turn() === "b") { const q = quiet(g); if (!q.length) continue; g.move(pick(q)); seen.add(key(g)); }
  if (!stageB(g, seen)) continue;
  if (g.turn() === "b") { const q = quiet(g); if (!q.length) continue; g.move(pick(q)); seen.add(key(g)); }
  let tail = null;
  for (let d = 1; d <= 3 && !tail; d++) tail = stageC(g, d, seen);
  if (!tail) continue;
  for (const m of tail) g.move(m);
  if (!g.isCheckmate()) continue;
  const n = g.history().length;
  if (!best || n < best.history().length) { best = g; console.error(`attempt ${attempt}: ${n} plies`); }
}
if (!best) { console.log("none"); process.exit(1); }
const h = best.history({ verbose: true });
const takers = {}; for (const m of h) if (m.color === "w" && m.captured) takers[m.piece] = (takers[m.piece] ?? 0) + 1;
console.log(JSON.stringify({ plies: h.length, takers, moves: h.map((m) => m.lan), pgn: best.pgn({ maxWidth: 100 }), fen: best.fen(),
  whiteKnights: best.board().flat().filter((s) => s && s.color === "w" && s.type === "n").length }, null, 1));
