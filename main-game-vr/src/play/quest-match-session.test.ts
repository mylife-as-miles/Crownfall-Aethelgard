import assert from 'node:assert/strict';
import test from 'node:test';
import { QuestMatchSession } from './quest-match-session';

const config = { mode: 'local-duel', setting: 'scene-01', difficulty: 'medium', playerColor: 'w', clockMinutes: 5 } as const;

test('hand square selection makes legal moves and rebuilds the visible frame', () => {
  const match = new QuestMatchSession(config);
  assert.equal(match.select('e2'), true);
  assert.deepEqual([...match.snapshot().legalTargets].sort(), ['e3', 'e4']);
  assert.equal(match.select('e5'), true);
  assert.equal(match.snapshot().ply, 0);
  match.select('e2'); match.select('e4');
  const frame = match.snapshot();
  assert.equal(frame.ply, 1); assert.equal(frame.turn, 'b');
  assert.equal(frame.frame.pieces.find(piece => piece.id === 'w-p-e2')?.square, 'e4');
  assert.equal(match.move('e7', 'e4'), false);
});

test('undo restores the board and the exact time before the last move', () => {
  const match = new QuestMatchSession(config);
  match.tick(8);
  match.select('e2'); match.select('e4');
  match.tick(12);
  match.select('e7'); match.select('e5');
  assert.equal(match.undo(), true);
  assert.equal(match.snapshot().ply, 1);
  assert.equal(match.snapshot().clocks?.w, 292);
  assert.equal(match.snapshot().clocks?.b, 288);
});

test('classic waits for the computer, then undo removes the pair', () => {
  const match = new QuestMatchSession({ ...config, mode: 'classic' });
  match.select('e2'); match.select('e4');
  assert.equal(match.canHumanMove, false);
  assert.equal(match.select('e7'), false);
  assert.equal(match.move('e7', 'e5'), true);
  assert.equal(match.canHumanMove, true);
  assert.equal(match.undo(), true);
  assert.equal(match.snapshot().ply, 0);
});

test('promotion, checkmate, resignation and time are resolved by chess rules', () => {
  const promotion = new QuestMatchSession({ ...config, clockMinutes: null });
  promotion.game.load('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  promotion.select('a7'); promotion.select('a8');
  assert.deepEqual(promotion.snapshot().promotion, { from: 'a7', to: 'a8' });
  assert.equal(promotion.promote('n'), true);
  assert.equal(promotion.game.get('a8')?.type, 'n');
  assert.equal(promotion.snapshot().frame.pieces.find(piece => piece.square === 'a8')?.type, 'n');
  const match = new QuestMatchSession({ ...config, clockMinutes: null });
  for (const [from, to] of [['f2','f3'], ['e7','e5'], ['g2','g4'], ['d8','h4']]) assert.equal(match.move(from, to), true);
  assert.match(match.snapshot().outcome, /Black wins by checkmate/);
  assert.equal(match.select('e2'), false);
  const timed = new QuestMatchSession({ ...config, clockMinutes: 1 });
  timed.tick(60);
  assert.match(timed.snapshot().outcome, /Black wins on time/);
  const resign = new QuestMatchSession(config);
  resign.resign(); assert.match(resign.snapshot().outcome, /Black wins by resignation/);
});

test('captures, en passant and castling keep the visible board in sync', () => {
  const match = new QuestMatchSession(config);
  for (const [from, to] of [
    ['e2','e4'], ['a7','a6'], ['e4','e5'], ['d7','d5'], ['e5','d6'],
    ['e7','d6'], ['g1','f3'], ['g8','f6'], ['f1','e2'], ['f8','e7'], ['e1','g1'],
  ]) assert.equal(match.move(from, to), true, `${from}-${to}`);
  const snapshot = match.snapshot();
  assert.equal(snapshot.frame.pieces.find(piece => piece.id === 'w-k-e1')?.square, 'g1');
  assert.equal(snapshot.frame.pieces.find(piece => piece.id === 'w-r-h1')?.square, 'f1');
  assert.equal(snapshot.frame.pieces.some(piece => piece.id === 'b-p-d7'), false);
  assert.equal(snapshot.frame.fen, snapshot.fen);
  assert.equal(snapshot.frame.pieces.length, match.game.board().flat().filter(Boolean).length);
  assert.equal(match.undo(), true);
  assert.equal(match.snapshot().frame.pieces.find(piece => piece.id === 'w-r-h1')?.square, 'h1');
});
