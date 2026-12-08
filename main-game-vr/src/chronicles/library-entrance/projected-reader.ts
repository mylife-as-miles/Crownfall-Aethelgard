// In XR the Chronicles reader is the desktop app projected on a world-space screen (desktop-screen-panel.ts).
// The library needs to know when that reader opens (to play the entrance), on which shelf, and when it closes
// (to put the taken book back). This reads it from the desktop app's own markup, without changing it: the
// Chronicles screen carries `data-reading` while the encyclopedia is open, and the reader's room
// (`.enc-room`) carries `data-shelf` and `data-page`.
import { ENCYCLOPEDIA_SHELVES } from '../../../../shared/chronicles/encyclopedia/catalogue';
import type { EncyclopediaShelf } from '../../../../shared/chronicles/encyclopedia/types';

export interface ProjectedReaderState {
  /** The encyclopedia is open in the projected app. */
  reading: boolean;
  /** The shelf it shows, when it shows one. */
  shelf: EncyclopediaShelf | null;
  /** The kind of page (portal, category, article, search...). */
  page: string | null;
}

const isShelf = (value: string | undefined): value is EncyclopediaShelf => !!value && (ENCYCLOPEDIA_SHELVES as readonly string[]).includes(value);

/** The projected reader's state as its markup shows it now. */
export function readProjectedReader(root: ParentNode): ProjectedReaderState {
  const screen = root.querySelector<HTMLElement>('[data-reading]');
  const room = root.querySelector<HTMLElement>('.enc-room');
  const shelf = room?.dataset.shelf;
  return { reading: !!screen || !!room, shelf: isShelf(shelf) ? shelf : null, page: room?.dataset.page ?? null };
}

/** Calls `change` whenever the projected reader opens, closes or changes shelf or page. Returns the stop. */
export function watchProjectedReader(root: HTMLElement, change: (state: ProjectedReaderState) => void): () => void {
  let last = '';
  const check = () => {
    const state = readProjectedReader(root);
    const key = `${state.reading}|${state.shelf}|${state.page}`;
    if (key === last) return;
    last = key;
    change(state);
  };
  const observer = new MutationObserver(check);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-reading', 'data-shelf', 'data-page', 'class'] });
  check();
  return () => observer.disconnect();
}
