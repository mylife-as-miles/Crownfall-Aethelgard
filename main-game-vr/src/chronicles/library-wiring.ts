// [chronicles] The rules by which the Quest menu (crownfall-system.ts) shows the immersive Chronicles Library
// (library-entrance/) beside the rest of the menu: what of the menu's backdrop stands down, how dark the menu's room
// goes, when the reader (the projected desktop screen, or the native panel) is in view, which way a sound goes, and
// what the List control does. Pure, so Node tests check exactly what the system applies each frame.
import type { LibraryConfiguration } from './library-entrance/plan.js';

/** The part of the library's state these rules read (immersive-library.ts `LibraryState`). */
export interface LibraryShown {
  readonly configuration: LibraryConfiguration;
  /** The reader would stand between the visitor and the doors: keep it out of the way. */
  readonly hideReader: boolean;
  readonly hideMenuBackdrop: boolean;
  readonly backdropDim: number;
}

/** The menu's sorcerer and atmosphere stand down while the library replaces them; the room dims to the library's dark. */
export function libraryBackdrop(library: LibraryShown | null, sceneDim: number): { hidden: boolean; dim: number } {
  if (!library) return { hidden: false, dim: sceneDim };
  return { hidden: library.hideMenuBackdrop, dim: Math.max(sceneDim, library.backdropDim) };
}

/** What the projected reader shows, as the Quest reads it from its markup (projected-reader.ts). */
export interface ReaderView {
  /** The kind of page (`article` while a book is being read), or null with the reader closed. */
  readonly page: string | null;
  /** The visitor asked the room's List control for a shelf's list, and has not put it away. */
  readonly listOpen: boolean;
  /**
   * The room is showing a book the reader asked for ("Show on the shelf"), and the visitor has not asked the reader
   * for anything since (List, a book taken, a page changed): the reader stands aside so the book is in view.
   */
  readonly showing?: boolean;
}

/**
 * Whether the reader's screen is in view. Without the library (or with it gone), always. While the doors stand where
 * the screen would be, never. In the room: while a book is read, or while the list is open; otherwise the visitor is
 * browsing the room, and the screen stands aside so the shelves are in view.
 */
export function libraryReaderShown(library: LibraryShown | null, reader: ReaderView): boolean {
  if (!library || library.configuration === 'hidden') return true;
  if (library.hideReader) return false;
  if (library.configuration !== 'inside') return true;
  if (reader.showing) return false;
  return reader.page === 'article' || reader.listOpen;
}

/**
 * The native panel (the browser preview's reader) stays in view in the room; it only stands aside for the doors, and
 * while the room shows a book the panel asked for (`showing`, as in libraryReaderShown).
 */
export function libraryPanelShown(library: LibraryShown | null, showing = false): boolean {
  if (!library || library.configuration === 'hidden') return true;
  return !library.hideReader && !(showing && library.configuration === 'inside');
}

/**
 * "Show on the shelf" from a reader (the projected desktop reader over the bridge, or the native panel): where it
 * goes. `room` when the immersive room is in view and can show it (it turns to the book's section and marks it; a
 * room still coming in shows it as soon as it has arrived); otherwise `reader`, which opens the book's shelf in its own
 * list with the book marked.
 */
export function showOnShelfTarget(library: Pick<LibraryShown, 'configuration'> & { readonly mode: string | null } | null, ready: boolean): 'room' | 'reader' {
  if (!library || !ready) return 'reader';
  if (library.mode === 'exit') return 'reader';
  return library.configuration === 'inside' || library.mode === 'enter' ? 'room' : 'reader';
}

/**
 * Where the library's sounds play. While the projected desktop screen is in use the Quest's own audio is suspended
 * (the desktop app's bus is the one sounding), so they go to it over the bridge; otherwise the Quest plays them.
 */
export const librarySoundOnDesktop = (desktopInUse: boolean, desktopListening: boolean): boolean => desktopInUse && desktopListening;

/** The room's List control: a list for this shelf, or (pressed again for the shelf whose list is open) the room again. */
export function listPress(open: string | null, shelf: string): { open: string | null; show: boolean } {
  return open === shelf ? { open: null, show: false } : { open: shelf, show: true };
}

/** The bridge's flag: the room is ready to stand in for the projected reader's doors (in a session, built). */
export const immersiveLibraryActive = (ready: boolean, entered: boolean): boolean => ready && entered;
