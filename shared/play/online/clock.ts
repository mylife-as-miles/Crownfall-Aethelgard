/**
 * Clock arithmetic for online duels.
 *
 * Each side's time is measured by its owner's own game, which charges a player only while it is their move and their
 * board is free (a duel being played on screen charges nobody). A move carries the mover's clocks as they stood when
 * it was made, and the other side adopts the mover's own figure for the mover. So the time a move spends on the wire
 * is charged to neither player: the mover's clock stopped when it was sent, and the receiver's starts only once it has
 * arrived and been shown.
 *
 * While the opponent is thinking, this screen can only estimate their clock. It runs from when this side's own move
 * settled here, which is about one network trip before it settled there; the estimate is credited that one-way
 * latency (half the measured round trip) so it does not read low.
 */

/** A smoothed round trip from ping/pong samples (exponential moving average, an eighth per sample, like TCP). */
export function nextRoundTrip(previous: number | null, sample: number): number {
  const clean = Math.max(0, Math.min(10_000, sample));
  return previous === null ? clean : previous + (clean - previous) / 8;
}

/** Half the round trip: how long a message takes one way. Unknown counts as 80 ms. */
export const oneWay = (roundTrip: number | null) => (roundTrip === null ? 80 : roundTrip / 2);

/** The opponent's clock as this screen should show it when their turn starts here: their figure plus one way. */
export function creditedClock(reportedMs: number, roundTrip: number | null, initialMs: number): number {
  return Math.min(initialMs, reportedMs + oneWay(roundTrip));
}

/**
 * How much time the opponent has left by this screen's reckoning, `sinceMs` after this side's move went out:
 * their reported figure, less the time since, plus one way (their clock started only once the move reached them).
 * Used only to decide that a silent opponent's time has run out.
 */
export function estimatedRemaining(reportedMs: number, sinceMs: number, roundTrip: number | null): number {
  return reportedMs - sinceMs + oneWay(roundTrip);
}
