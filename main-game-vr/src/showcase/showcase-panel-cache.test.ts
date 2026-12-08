import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReplayEntry } from '../../../shared/showcase/types';
import { controlLook, controlProperties, replayDate, replayRowText } from './showcase-panel-cache';

const entry = (overrides: Partial<ReplayEntry> = {}): ReplayEntry => Object.freeze({
  id: 'replay-1', title: 'A quiet opening', source: 'generated', arena: 0, createdAt: '2026-03-04T10:00:00.000Z',
  pgn: '1. e4 *', result: '*', plies: 12, ...overrides,
}) as ReplayEntry;

test('a replay row is formatted once per stored entry, with its day as day/month/year', () => {
  const stored = entry();
  const first = replayRowText(stored), again = replayRowText(stored);
  assert.equal(again, first, 'the same frozen row comes back: nothing is rebuilt per snapshot');
  assert.equal(first.title, 'A quiet opening');
  assert.equal(first.detail, `${replayDate(stored.createdAt)} / 12 plies`);
  assert.equal(replayDate('2026-03-04T10:00:00.000Z'), '04/03/2026');
  assert.ok(Object.isFrozen(first));
});

test('control looks are four shared frozen property sets', () => {
  assert.equal(controlProperties(controlLook(true, false)), controlProperties(controlLook(true, false)));
  assert.deepEqual(controlProperties(controlLook(false, false)), { opacity: .35, pointerEvents: 'none', borderColor: '#6d5834', borderWidth: 1 });
  assert.deepEqual(controlProperties(controlLook(true, true)), { opacity: 1, pointerEvents: 'auto', borderColor: '#e6a32b', borderWidth: 2 });
  assert.equal(new Set([0, 1, 2, 3].map(look => controlProperties(look))).size, 4);
  assert.ok(Object.isFrozen(controlProperties(3)));
});
