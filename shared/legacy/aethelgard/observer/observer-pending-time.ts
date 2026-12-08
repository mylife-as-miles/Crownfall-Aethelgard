/** The village time the observer has asked the population to reach, read before the population has got there.
 * While the building emergency sites are still being built the observer cannot advance the saved village, but its
 * clock already runs (startObserverClock): this is the time that clock has reached, computed exactly as
 * getVillagePopulationTime reads a population cursor (initialDayMinute + whole world minutes elapsed). It is shown,
 * never saved. */
export interface ObserverPendingTime { readonly absoluteWorldMinute: number; readonly dayIndex: number; readonly dayMinute: number }

export function observerPendingTime(clock: { readonly initialDayMinute: number; readonly millisecondsPerWorldMinute: number },
  requestedMilliseconds: number): ObserverPendingTime | null {
  if (!Number.isFinite(requestedMilliseconds) || requestedMilliseconds < 0 || !(clock.millisecondsPerWorldMinute >= 1)) return null;
  const absoluteWorldMinute = clock.initialDayMinute + Math.floor(requestedMilliseconds / clock.millisecondsPerWorldMinute);
  if (!Number.isSafeInteger(absoluteWorldMinute)) return null;
  return { absoluteWorldMinute, dayIndex: Math.floor(absoluteWorldMinute / 1440), dayMinute: absoluteWorldMinute % 1440 };
}

/** What the observer's clock face shows: while the village is not ready (waiting for its buildings, catching up, or on
 * a view earlier than its save) the time the observer clock has reached, which keeps running at the chosen speed and
 * which a stale sample must never freeze; once ready, the population's own time, which by then is that same time. */
export function observerShownTime<T extends ObserverPendingTime>(sampled: T | null, pending: ObserverPendingTime | null): T | ObserverPendingTime | null {
  return pending ?? sampled;
}
