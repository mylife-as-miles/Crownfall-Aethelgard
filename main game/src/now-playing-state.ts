interface ObservedTrack {
  readonly sequence: number;
  readonly playing: boolean;
}

/** React can first observe a new sequence after playback has already paused.
 * Consume that start now; becoming eligible later must not announce a resume. */
export function consumeNowPlayingSequence(seenSequence: number | null, observed: ObservedTrack | null | undefined, eligible: boolean): { seenSequence: number | null; show: boolean } {
  return {
    seenSequence: observed?.sequence ?? seenSequence,
    show: !!observed && observed.sequence !== seenSequence && observed.playing && eligible,
  };
}

// Places where a toast would land on a moment that wants the screen to itself (the Chronicles Library's entrance
// and its walked hall): while any holds it, a new track's announcement is spent without showing.
const quietReasons = new Set<string>();
const quietListeners = new Set<() => void>();

/** Holds (or lets go) the "Now playing" toast for `reason`. */
export function quietNowPlaying(reason: string, quiet: boolean): void {
  const had = quietReasons.has(reason);
  if (quiet === had) return;
  if (quiet) quietReasons.add(reason); else quietReasons.delete(reason);
  for (const listener of quietListeners) listener();
}

export const nowPlayingQuiet = (): boolean => quietReasons.size > 0;

export function onNowPlayingQuiet(listener: () => void): () => void {
  quietListeners.add(listener);
  return () => { quietListeners.delete(listener); };
}
