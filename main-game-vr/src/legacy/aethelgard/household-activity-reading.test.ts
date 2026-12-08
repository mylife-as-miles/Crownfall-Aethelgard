import assert from 'node:assert/strict';
import test from 'node:test';
import { HOUSEHOLD_ACTIVITY_COPY as COPY, type HouseholdResidentActivity } from '../../../../shared/legacy/aethelgard/household-runtime-copy';
import { HOUSEHOLD_READING_COLUMNS, HOUSEHOLD_READING_LINES, householdActivityReadingHeading, householdActivityReadingPages, householdActivityResidentIndex } from './household-activity-reading';

const resident: HouseholdResidentActivity = Object.freeze({
  id: 'test-resident', label: 'Synthetic resident', role: 'Synthetic role', household: 'Synthetic household',
  family: Object.freeze(['Synthetic kin: described relationship.']), socialTies: Object.freeze(['Synthetic neighbour: described tie.']),
  recordedActivity: 'Recorded exterior service in progress.', plannedRoutine: 'Authored planned rest at home.',
  latestEvent: 'A separate actual event.',
});

test('spatial pages preserve the distinction between actual activity, intention and occurred events', () => {
  const pages = householdActivityReadingPages(resident);
  assert.equal(pages.find(page => page.label === COPY.recordedActivity)?.sourceText, resident.recordedActivity);
  assert.equal(pages.find(page => page.label === COPY.plannedRoutine)?.sourceText, resident.plannedRoutine);
  assert.equal(pages.find(page => page.label === COPY.latestEvent)?.sourceText, resident.latestEvent);
  assert.ok(pages.some(page => page.label === COPY.family && page.sourceText === resident.family[0]));
  assert.ok(pages.some(page => page.label === COPY.socialTies && page.sourceText === resident.socialTies[0]));
  assert.ok(pages.some(page => page.label === COPY.role && page.sourceText === resident.role));
  assert.ok(pages.some(page => page.label === COPY.household && page.sourceText === resident.household));
});

test('long authored fields remain entirely reachable through bounded Unicode-safe pages', () => {
  const text = 'Synthetic Unicode text 😀. '.repeat(80);
  const input = Object.freeze({ ...resident, label: text, family: Object.freeze([text]) });
  const before = JSON.stringify(input);
  const pages = householdActivityReadingPages(input);
  for (const page of pages) {
    const lines = page.text.split('\n');
    assert.ok(lines.length <= HOUSEHOLD_READING_LINES);
    for (const line of lines) assert.ok(Array.from(line).length <= HOUSEHOLD_READING_COLUMNS);
  }
  assert.equal(pages.filter(page => page.label === COPY.family).map(page => page.sourceText).join(''), text);
  assert.equal(pages.filter(page => page.label === COPY.resident).map(page => page.sourceText).join(''), text);
  assert.equal(JSON.stringify(input), before);
  assert.equal(Array.from(householdActivityReadingHeading(text)).length, 24);
  assert.equal(householdActivityReadingHeading('Short'), 'Short');
});

test('absence of a recorded event never manufactures an event reading page', () => {
  assert.equal(householdActivityReadingPages({ ...resident, latestEvent: null }).some(page => page.label === COPY.latestEvent), false);
});


test('wide unbroken text, line breaks and transliteration obey the final rendered glyph budget without dropping source text', () => {
  const text = 'W'.repeat(400) + '\n\n' + 'æß'.repeat(100) + '\t' + 'M'.repeat(400);
  const pages = householdActivityReadingPages({ ...resident, recordedActivity: text }).filter(page => page.label === COPY.recordedActivity);
  assert.equal(pages.map(page => page.sourceText).join(''), text);
  for (const page of pages) {
    const lines = page.text.split('\n');
    assert.ok(lines.length <= HOUSEHOLD_READING_LINES);
    for (const line of lines) assert.ok(line.length <= HOUSEHOLD_READING_COLUMNS);
  }
  assert.ok(householdActivityReadingHeading('Æ'.repeat(100)).length <= 24);
});

test('selected resident survives registry reordering; missing identity falls back to first resident', () => {
  const second = { ...resident, id: 'test-second' }, third = { ...resident, id: 'test-third' };
  const before = [resident, second, third], after = [third, resident, second];
  assert.equal(before[householdActivityResidentIndex(before, second.id)].id, second.id);
  assert.equal(after[householdActivityResidentIndex(after, second.id)].id, second.id);
  assert.equal(householdActivityResidentIndex(after, 'test-removed'), 0);
});

test('the first occurred event appends a page without shifting identity, role or household details', () => {
  const before = householdActivityReadingPages({ ...resident, latestEvent: null });
  const after = householdActivityReadingPages(resident);
  assert.deepEqual(after.slice(0, before.length), before);
});
