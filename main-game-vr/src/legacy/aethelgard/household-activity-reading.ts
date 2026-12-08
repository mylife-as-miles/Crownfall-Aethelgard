import { spatialText } from '../spatial-text';
import { HOUSEHOLD_ACTIVITY_COPY as COPY, type HouseholdResidentActivity } from '../../../../shared/legacy/aethelgard/household-runtime-copy';

export interface HouseholdActivityReadingPage { readonly label: string; readonly text: string; readonly sourceText: string }
export const HOUSEHOLD_READING_LINES = 4;
export const HOUSEHOLD_READING_COLUMNS = 26;

/** A bounded spatial reading page. The complete authored text remains reachable
 * through paging; shortening a heading never discards a resident's identity. */
export function householdActivityReadingPages(resident: HouseholdResidentActivity): readonly HouseholdActivityReadingPage[] {
  const fields: readonly (readonly [string, string])[] = [
    [COPY.recordedActivity, resident.recordedActivity],
    [COPY.plannedRoutine, resident.plannedRoutine],
    ...resident.family.map(text => [COPY.family, text] as const),
    ...resident.socialTies.map(text => [COPY.socialTies, text] as const),
    [COPY.resident, resident.label],
    [COPY.role, resident.role],
    [COPY.household, resident.household],
    ...(resident.latestEvent ? [[COPY.latestEvent, resident.latestEvent] as const] : []),
  ];
  const pages: HouseholdActivityReadingPage[] = [];
  for (const [label, text] of fields) {
    // Budget the final ASCII glyphs, including transliteration expansion. A
    // wide/unbroken authored word receives real line breaks, not hidden data.
    // sourceText preserves the original field exactly across all its pages.
    const glyphs: { glyph: string; source: string }[] = [];
    for (const point of text) {
      const display = spatialText(point).replace(/\t/g, ' ');
      for (let i = 0; i < display.length; i++) glyphs.push({ glyph: display[i], source: i === 0 ? point : '' });
    }
    const capacity = HOUSEHOLD_READING_LINES * HOUSEHOLD_READING_COLUMNS;
    for (let start = 0; start < glyphs.length; start += capacity) {
      const chunk = glyphs.slice(start, start + capacity), lines: string[] = [];
      for (let line = 0; line < chunk.length; line += HOUSEHOLD_READING_COLUMNS) {
        lines.push(chunk.slice(line, line + HOUSEHOLD_READING_COLUMNS).map(item => item.glyph).join(''));
      }
      pages.push(Object.freeze({ label, text: lines.join('\n'), sourceText: chunk.map(item => item.source).join('') }));
    }
  }
  return Object.freeze(pages);
}

export function householdActivityReadingHeading(text: string): string {
  const display = spatialText(text).replace(/\t/g, ' '), points = Array.from(display);
  return (points.length <= 24 ? display : points.slice(0, 21).join('') + '...').replace(/[\r\n]/g, ' ');
}

/** Presentation selection follows stable identity, never mutable array order. */
export function householdActivityResidentIndex(residents: readonly HouseholdResidentActivity[], selectedId: string | null): number {
  return Math.max(0, residents.findIndex(person => person.id === selectedId));
}
