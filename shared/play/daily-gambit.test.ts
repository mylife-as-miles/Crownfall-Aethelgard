import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess, type Move } from 'chess.js';
import { dailyGambit, dailyProgressPrefix, gambitProgress, utcDay } from './daily/gambit';
import positions from './daily/positions.json';

const firstMonday = utcDay(Date.UTC(2026, 11, 7));
const uci = (move: Move) => `${move.from}${move.to}${move.promotion ?? ''}`;

test('a UTC week assigns the same rising difficulty every time and rotates the positions', () => {
  assert.equal(utcDay(Date.UTC(2026, 11, 7, 23, 59, 59)), firstMonday);
  assert.equal(utcDay(Date.UTC(2026, 11, 8)), firstMonday + 1);
  assert.deepEqual(Array.from({ length: 7 }, (_, index) => dailyGambit(firstMonday + index).mateIn), [1, 1, 2, 2, 2, 3, 3]);
  const month = Array.from({ length: 28 }, (_, index) => dailyGambit(firstMonday + index).fen);
  assert.equal(new Set(month).size, 28);
  assert.ok(dailyGambit(firstMonday - 1).fen);
});

test('only solved dates extend a streak, with one streak day per unique date', () => {
  const p = dailyProgressPrefix;
  const attempts = new Map([
    [`${p}${firstMonday - 1}.first`, 'solved'],
    [`${p}${firstMonday}.first`, 'started'],
    [`${p}${firstMonday}.retry`, 'solved'],
    [`${p}${firstMonday}.replay`, 'solved'],
    [`${p}${firstMonday + 2}.first`, 'started'],
  ]);
  assert.deepEqual(gambitProgress(firstMonday, attempts), { attempts: 3, solved: true, streak: 2, total: 2 });
  assert.deepEqual(gambitProgress(firstMonday + 1, attempts), { attempts: 0, solved: false, streak: 2, total: 2 });
  assert.deepEqual(gambitProgress(firstMonday + 2, attempts), { attempts: 1, solved: false, streak: 0, total: 2 });
});

test('all 30 puzzles have the advertised forced mate and accept every winning line against optimal defense', () => {
  const cache = new Map<string, boolean>();
  function forcedMate(board: Chess, plies: number): boolean {
    if (board.isCheckmate()) return board.turn() === 'b';
    if (plies <= 0) return false;
    const key = `${plies} ${board.fen()}`;
    const known = cache.get(key);
    if (known !== undefined) return known;
    const moves = board.moves();
    const attacker = board.turn() === 'w';
    const forcesAfter = (san: string) => {
      board.move(san);
      const result = forcedMate(board, plies - 1);
      board.undo();
      return result;
    };
    const forced = plies === 1 ? attacker && moves.some(san => san.endsWith('#'))
      : moves.length > 0 && (attacker ? moves.some(forcesAfter) : moves.every(forcesAfter));
    cache.set(key, forced);
    return forced;
  }

  const seen = new Set<string>();
  positions.forEach((bank, tier) => {
    const plies = tier * 2 + 1;
    for (const { fen, branches } of bank) {
      assert.ok(!seen.has(fen), fen);
      seen.add(fen);
      const board = new Chess(fen);
      assert.equal(board.turn(), 'w', fen);
      assert.equal(forcedMate(board, plies - 2), false, fen);
      assert.equal(forcedMate(board, plies), true, fen);
      const expected: string[] = [];
      const replies: Readonly<Record<string, string | null | undefined>> = branches;
      function verifyLine(prior: string[], remaining: number) {
        for (const move of board.moves({ verbose: true })) {
          board.move(move);
          if (forcedMate(board, remaining - 1)) {
            const line = [...prior, uci(move)];
            const key = line.join(' ');
            expected.push(key);
            if (board.isCheckmate()) assert.equal(replies[key], null, key);
            else {
              const defenses = board.moves({ verbose: true }).map(defense => {
                board.move(defense);
                let distance = 1;
                while (distance < remaining && !forcedMate(board, distance)) distance += 2;
                board.undo();
                return { defense, distance };
              });
              const reply = defenses.find(({ defense }) => uci(defense) === replies[key]);
              assert.ok(reply, key);
              assert.equal(reply.distance, Math.max(...defenses.map(({ distance }) => distance)), key);
              assert.ok(reply.distance < remaining, key);
              board.move(reply.defense);
              verifyLine([...line, uci(reply.defense)], remaining - 2);
              board.undo();
            }
          }
          board.undo();
        }
      }
      verifyLine([], plies);
      assert.deepEqual(Object.keys(branches).sort(), expected.sort(), fen);
    }
  });
  assert.equal(seen.size, 30);
});
