// The entrance to the Chronicles Library on the native panel, as data: where the doors, the lamps and the
// wall stand at a moment of the shared sequence (shared/chronicles/encyclopedia/entrance.ts). The shared
// module owns the clock, the phases and the easing; this maps a frame of it to the generated elements
// (ui-contract.ts, QUEST_ENCYCLOPEDIA_ENTRANCE). Pure, so Node tests check exactly what the panel draws.
//
// A flat, stationary adaptation: the leaves narrow toward their hinges (a door swung open, seen face on),
// the lamps under the lintel are lit one by one, then the wall fades to the reader. Nothing grows or comes
// toward the visitor. The menu system calls this every frame with a reused output, so it allocates nothing.
import {
  doorSwing, entranceAt, entranceStyle, ENTRANCE_TIMING, EXIT_TIMING, lampsLit, type EntranceStyle,
} from '../../../shared/chronicles/encyclopedia/entrance';
import { QUEST_ENCYCLOPEDIA_ENTRANCE } from '../ui-contract.js';

const ENTRANCE = QUEST_ENCYCLOPEDIA_ENTRANCE;
const LEAF_WIDTH = ENTRANCE.doorway.width / 2;

export interface EncyclopediaEntranceView {
  /** The overlay is displayed (and takes the reader's presses). False once it is over: display none. */
  shown: boolean;
  /** The whole overlay's opacity: the wall, the doors, the lintel and the lamps. */
  opacity: number;
  /** 0 closed .. 1 fully open, by the shared door easing. */
  openness: number;
  /** Each leaf's drawn width in panel units, and the same as a share of its closed width (its X scale). */
  doorWidth: number;
  doorScale: number;
  /** X offsets (panel units) that keep each leaf's hinge in place while it narrows about its centre. */
  leftOffset: number;
  rightOffset: number;
  /** Lamps lit, of `QUEST_ENCYCLOPEDIA_ENTRANCE.lamps.count`. */
  lit: number;
  /** Each lamp's opacity, in order from the left. */
  readonly lamps: number[];
  /** The lamplight in the doorway behind the leaves. */
  hallGlow: number;
  /** The sequence has ended: hide the overlay (entrance) or show the archive (exit). */
  done: boolean;
}

/** A view to reuse across frames. */
export function createEncyclopediaEntranceView(): EncyclopediaEntranceView {
  return {
    shown: false, opacity: 0, openness: 0, doorWidth: LEAF_WIDTH, doorScale: 1, leftOffset: 0, rightOffset: 0,
    lit: 0, lamps: Array.from({ length: ENTRANCE.lamps.count }, () => ENTRANCE.lampDim), hallGlow: ENTRANCE.hallDim, done: true,
  };
}

/** Which style the native panel plays: it is in a headset build, so never the walk through the hall. */
export const questEntranceStyle = (reducedMotion: boolean, enteredBefore: boolean): EntranceStyle =>
  entranceStyle({ reducedMotion, headset: true, enteredBefore });

// Three decimals: steady values repeat exactly, so the change-only writer sends nothing for them.
const round = (value: number): number => Math.round(value * 1000) / 1000;

function place(out: EncyclopediaEntranceView, shown: boolean, opacity: number, openness: number, lit: number, done: boolean): EncyclopediaEntranceView {
  const count = ENTRANCE.lamps.count;
  out.shown = shown; out.done = done;
  out.opacity = round(Math.min(1, Math.max(0, opacity)));
  out.openness = round(openness);
  out.doorScale = round(1 - ENTRANCE.openShare * out.openness);
  out.doorWidth = round(LEAF_WIDTH * out.doorScale);
  // A leaf scales about its centre; moving it by half what it lost keeps its outer edge (the hinge) still.
  const shift = round((LEAF_WIDTH - out.doorWidth) / 2);
  out.leftOffset = -shift + 0; out.rightOffset = shift;
  out.lit = lit;
  for (let index = 0; index < count; index++) out.lamps[index] = index < lit ? 1 : ENTRANCE.lampDim;
  out.hallGlow = round(ENTRANCE.hallDim + (1 - ENTRANCE.hallDim) * lit / count);
  return out;
}

/**
 * The entrance `elapsed` milliseconds after the reader opened. The doors stand closed under the lintel,
 * then part on the shared door easing while the lamps are lit (in the hall phase for a style that has one,
 * else as the doors open), then the overlay fades to the reader and is hidden at the end.
 */
export function encyclopediaEntranceView(style: EntranceStyle, elapsed: number, out = createEncyclopediaEntranceView()): EncyclopediaEntranceView {
  const frame = entranceAt(style, elapsed);
  const count = ENTRANCE.lamps.count;
  const opens = ENTRANCE_TIMING[style].open > 0;
  const lampPhase = ENTRANCE_TIMING[style].hall > 0 ? 'hall' : 'open';
  if (frame.done) return place(out, false, 0, opens ? 1 : 0, count, true);
  switch (frame.phase) {
    case 'doors': return place(out, true, 1, 0, 0, false);
    case 'open': return place(out, true, 1, doorSwing(frame.progress), lampPhase === 'open' ? lampsLit(count, frame.progress) : 0, false);
    case 'hall': return place(out, true, 1, 1, lampsLit(count, frame.progress), false);
    // Arriving: the wall fades and the reader shows through. Under reduced motion this is the whole entrance,
    // a cross-fade from the closed doors with every lamp lit, and nothing moves.
    case 'arrive': return place(out, true, 1 - frame.progress, opens ? 1 : 0, count, false);
  }
}

/**
 * Leaving the reader `elapsed` milliseconds after Back closed it: the wall returns over the reader and the
 * doors swing shut on the lamplit hall in `EXIT_TIMING`, then the archive shows. Under reduced motion the
 * closed doors fade in and nothing moves. The overlay stays shown at the end, over the outgoing view.
 */
export function encyclopediaExitView(style: EntranceStyle, elapsed: number, out = createEncyclopediaEntranceView()): EncyclopediaEntranceView {
  const length = EXIT_TIMING[style];
  const progress = length > 0 ? Math.min(1, Math.max(0, elapsed / length)) : 1;
  const count = ENTRANCE.lamps.count;
  if (ENTRANCE_TIMING[style].open === 0) return place(out, true, progress, 0, count, progress >= 1);
  // The wall is back within the first part of the swing, so the reader is never seen past the closing doors.
  return place(out, true, progress / 0.35, 1 - doorSwing(progress), count, progress >= 1);
}
