// What the projected reader does with a command from the Quest's immersive library (shared/play/embedded-vr-menu.ts,
// `EmbeddedEncyclopediaCommand`): a book taken down in the room opens its article, the room's List opens a shelf's
// own list, and Return to the Atlas closes the reader. The command crosses from one app to the other, so it is checked
// here before it becomes an event of the shared reducer (navigation.ts). The other way, the reader's "Show on the
// shelf" asks the room to show a book (`EmbeddedLibraryRequest`), checked here too before the room acts on it. Pure: no
// DOM, no clock.
import { ENCYCLOPEDIA_SHELVES } from "./catalogue";
import type { EncyclopediaEvent, EncyclopediaPage } from "./navigation";
import type { EncyclopediaShelf } from "./types";

/** A command as it may arrive: anything, until checked. */
export type EncyclopediaCommandInput = unknown;

export interface EncyclopediaCommandContext {
  /** The reader is open. */
  readonly open: boolean;
  /** The page it shows. */
  readonly page: EncyclopediaPage;
  /** Whether the visitor's catalogue shows this article (the Prologue gate holds across the bridge too). */
  visible(id: string): boolean;
}

const isShelf = (value: unknown): value is EncyclopediaShelf => typeof value === "string" && (ENCYCLOPEDIA_SHELVES as readonly string[]).includes(value);
const samePage = (a: EncyclopediaPage, b: EncyclopediaPage) =>
  a.kind === b.kind && (a.kind === "article" ? b.kind === "article" && a.id === b.id : a.kind === "portal" ? b.kind === "portal" && a.shelf === b.shelf : false);

/**
 * The reducer event a command asks for, or null when it asks for nothing that can be done (an unknown or hidden
 * article, an unknown shelf, closing a reader that is closed, the page already shown, or a malformed command).
 * An article opens at its start, as the archive opens one; a list is the shelf's portal.
 */
export function encyclopediaCommandEvent(command: EncyclopediaCommandInput, context: EncyclopediaCommandContext): EncyclopediaEvent | null {
  if (!command || typeof command !== "object") return null;
  const value = command as { open?: unknown; list?: unknown; close?: unknown };
  let page: EncyclopediaPage;
  if (value.close === true) return context.open ? { type: "close" } : null;
  if (typeof value.open === "string") {
    if (!context.visible(value.open)) return null;
    page = { kind: "article", id: value.open, section: 0, page: 0 };
  } else if (isShelf(value.list)) page = { kind: "portal", shelf: value.list };
  else return null;
  if (!context.open) return { type: "open", page };
  return samePage(context.page, page) ? null : { type: "go", page };
}

/** The longest article id the bridge carries (the catalogue's are far shorter): anything longer is not one. */
const ARTICLE_ID_MAX = 160;

/**
 * The article a request from the projected reader asks the immersive room to show (`{ show: articleId }`), or null when
 * it asks for nothing the room may do: a malformed request, or an article the visitor's catalogue does not show (an
 * unknown id, or one behind the Prologue gate). `visible` is the Quest's own catalogue's check.
 */
export function libraryRequestArticle(request: unknown, visible: (id: string) => boolean): string | null {
  if (!request || typeof request !== "object" || Array.isArray(request)) return null;
  const show = (request as { show?: unknown }).show;
  if (typeof show !== "string" || !show || show.length > ARTICLE_ID_MAX) return null;
  return visible(show) ? show : null;
}
