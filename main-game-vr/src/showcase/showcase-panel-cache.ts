/**
 * What the Quest Showcase panel draws for values that do not change between snapshots (Q-18): a replay row's
 * labels, formatted once per stored entry, and the four looks of a control, shared and frozen. A snapshot that
 * changes nothing on screen then allocates none of them.
 */
import type { ReplayEntry } from '../../../shared/showcase/types';
import { fitShowcaseTitle } from './text-layout.js';

export interface ReplayRowText { readonly title: string; readonly detail: string }

/** Library entries are frozen and kept across snapshots, so the entry itself is the key. */
const rows = new WeakMap<ReplayEntry, ReplayRowText>();

/** The day a replay was stored, as the archive shows it (day/month/year). */
export function replayDate(createdAt: string): string {
  return new Date(createdAt).toLocaleDateString('en-GB');
}

export function replayRowText(entry: ReplayEntry): ReplayRowText {
  let row = rows.get(entry);
  if (!row) {
    row = Object.freeze({
      title: fitShowcaseTitle(entry.title),
      detail: `${entry.match ? `${entry.match.mode} / ${entry.result} / ` : ''}${replayDate(entry.createdAt)} / ${entry.plies} plies`,
    });
    rows.set(entry, row);
  }
  return row;
}

const ENABLED = 1, SELECTED = 2;
const LOOKS = Object.freeze([0, 1, 2, 3].map(look => {
  const enabled = (look & ENABLED) !== 0, selected = (look & SELECTED) !== 0;
  return Object.freeze({ opacity: enabled ? 1 : .35, pointerEvents: (enabled ? 'auto' : 'none') as 'auto' | 'none', borderColor: selected ? '#e6a32b' : '#6d5834', borderWidth: selected ? 2 : 1 });
}));

/** A small number naming a control's look, for cheap comparison. */
export function controlLook(enabled: boolean, selected: boolean): number {
  return (enabled ? ENABLED : 0) | (selected ? SELECTED : 0);
}
/** The shared, frozen properties for a look. */
export function controlProperties(look: number): (typeof LOOKS)[number] {
  return LOOKS[look & 3];
}
