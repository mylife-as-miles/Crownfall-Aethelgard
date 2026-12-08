import assert from 'node:assert/strict';
import test from 'node:test';
import { observerPendingTime, observerShownTime } from './observer-pending-time';

const clock = { initialDayMinute: 9 * 60 + 30, millisecondsPerWorldMinute: 4000 };

test('the pending time is the population cursor formula applied to the requested milliseconds', () => {
  assert.deepEqual(observerPendingTime(clock, 0), { absoluteWorldMinute: 570, dayIndex: 0, dayMinute: 570 });
  assert.deepEqual(observerPendingTime(clock, 3999), { absoluteWorldMinute: 570, dayIndex: 0, dayMinute: 570 });
  assert.deepEqual(observerPendingTime(clock, 60_000), { absoluteWorldMinute: 585, dayIndex: 0, dayMinute: 585 });
  // Past midnight it is the next day.
  assert.deepEqual(observerPendingTime(clock, (1440 - 570 + 5) * 4000), { absoluteWorldMinute: 1445, dayIndex: 1, dayMinute: 5 });
});

test('an unusable clock or request shows no time rather than a wrong one', () => {
  assert.equal(observerPendingTime(clock, Number.NaN), null);
  assert.equal(observerPendingTime(clock, -1), null);
  assert.equal(observerPendingTime({ initialDayMinute: 0, millisecondsPerWorldMinute: 0 }, 1000), null);
});

test('while the village is not ready the running clock time is shown, whatever an older sample says', () => {
  const pending = { absoluteWorldMinute: 600, dayIndex: 0, dayMinute: 600 };
  const behind = { absoluteWorldMinute: 590, dayIndex: 0, dayMinute: 590, extra: 1 };
  const staleAhead = { absoluteWorldMinute: 900, dayIndex: 0, dayMinute: 900, extra: 2 };
  assert.equal(observerShownTime(null, null), null);
  assert.equal(observerShownTime(null, pending), pending);
  assert.equal(observerShownTime(behind, pending), pending);
  assert.equal(observerShownTime(staleAhead, pending), pending); // an earlier view than the save: the clock still runs
  // Ready (no pending time): the village's own time.
  assert.equal(observerShownTime(behind, null), behind);
});
