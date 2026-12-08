/**
 * UIKit's `setProperties` merges into the element's inline properties and then rebuilds every one of its property
 * layers, so a redraw that re-sends unchanged values still costs a full restyle per element (Q-16). These helpers
 * send only what differs from what the element already holds.
 */
export interface PropertyTarget { setProperties(properties: Record<string, unknown>): void }
/** Counts for diagnostics and tests: calls sent to UIKit, and writes that changed nothing and were dropped. */
export interface UiWriteCounter { calls: number; skipped: number }

/**
 * The inline properties UIKit keeps for an element: the object `setProperties` spreads its argument into. It is
 * read, never written. Anything else (another UIKit version, a test double without it) reads as unknown, and every
 * write then goes through, so a missing field can cost time but never drop a change.
 */
export function inlineProperties(target: object): Readonly<Record<string, unknown>> | undefined {
  const value = (target as { inputProperties?: unknown }).inputProperties;
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : undefined;
}

/**
 * Sends `properties` to `target`, leaving out each key whose value the element already holds. Returns whether a
 * call was made. When every key changed, the caller's object is passed through as it is (no copy), so a caller
 * that reuses frozen tables allocates nothing.
 */
export function writeChanged(target: PropertyTarget, properties: Readonly<Record<string, unknown>>, counter?: UiWriteCounter): boolean {
  const current = inlineProperties(target);
  let changed: Record<string, unknown> | null = null, unchanged = 0, total = 0;
  for (const key in properties) {
    total++;
    const value = properties[key];
    if (current && key in current && Object.is(current[key], value)) { unchanged++; continue; }
    (changed ??= {})[key] = value;
  }
  if (!changed) { if (counter) counter.skipped++; return false; }
  if (counter) counter.calls++;
  target.setProperties(unchanged === 0 && total > 0 ? properties as Record<string, unknown> : changed);
  return true;
}
