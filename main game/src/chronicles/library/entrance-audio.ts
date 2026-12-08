// The Chronicles Library's sound on the desktop (and in the reader the Quest projects in a headset): the shared
// cues (shared/chronicles/encyclopedia/entrance-cues.ts) played by the shared runner (entrance-sound.ts) into the
// menu's sound-effects bus (useMenuAudio's `effectsOutput`). The bus carries the visitor's Master and Effects volume
// and the Sound Effects switch, and is silent while the page is hidden or the menu's audio is blocked; the runner
// also starts nothing while the page is hidden, and never creates or resumes an AudioContext itself.
//
// The entrance: `start(style, mode)` where a run starts (entering or leaving), `skip()` where a press skips it.
// The library: `ambience(true)` while the visitor is inside, `walk(speed)` as they move (0..1, 0 standing),
// `book("take" | "open" | "return" | "hover")` as they handle books. `dispose()` on unmount, or use
// `useEntranceAudio`, which does that.
import { useEffect, useMemo, useRef } from "react";
import { createLibrarySoundRunner, type EntranceSoundOutput, type LibrarySoundRunner, type LibrarySoundState } from "../../../../shared/chronicles/encyclopedia/entrance-sound";

/** The menu's borrowed effects bus (shared/menu/audio.ts `MenuEffectsOutput`), or null while audio is locked. */
export type EntranceAudioOutput = () => EntranceSoundOutput | null;
/** The entrance and the library's sound: see LibrarySoundRunner (shared/chronicles/encyclopedia/entrance-sound.ts). */
export type EntranceAudio = LibrarySoundRunner;

const publicBase = () => new URL(import.meta.env.BASE_URL, document.baseURI);

/** A runner for the library's sound, playing into `output` (pass `useMenuAudio().effectsOutput`). */
export function createEntranceAudio(output: EntranceAudioOutput): EntranceAudio {
  return createLibrarySoundRunner({ output, base: publicBase(), quiet: () => document.hidden });
}

const IDLE: LibrarySoundState = Object.freeze({ mode: null, style: null, voices: 0, dropped: 0, ambience: false, walking: 0, steps: 0, books: 0 });

/**
 * The same, for a component: a runner while it is mounted (remade if React remounts it, as StrictMode does),
 * always asking the latest `output`. Without an output (none passed down) it stays silent.
 */
export function useEntranceAudio(output: EntranceAudioOutput | undefined): EntranceAudio {
  const latest = useRef(output);
  latest.current = output;
  const runner = useRef<EntranceAudio | null>(null);
  useEffect(() => {
    const made = createEntranceAudio(() => latest.current?.() ?? null);
    runner.current = made;
    return () => { made.dispose(); if (runner.current === made) runner.current = null; };
  }, []);
  return useMemo<EntranceAudio>(() => ({
    start: (style, mode, run) => runner.current?.start(style, mode, run),
    skip: () => runner.current?.skip(),
    walk: (speed) => runner.current?.walk(speed),
    book: (action, place) => runner.current?.book(action, place),
    ambience: (on) => runner.current?.ambience(on),
    preload: () => runner.current?.preload(),
    dispose: () => runner.current?.dispose(),
    get state() { return runner.current?.state ?? IDLE; },
  }), []);
}
