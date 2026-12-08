// The Quest encyclopedia reader as data: what each generated element shows and what each
// target does, from the shared browsing state. Pure, so Node tests check the same view the
// panel draws. The menu system writes these texts (folded to the panel's ASCII atlas) and
// routes each pinch to the action of the target under it.
import { CHRONICLE_LABELS } from '../../../shared/chronicles/content';
import type { EncyclopediaCatalogue } from '../../../shared/chronicles/encyclopedia/catalogue';
import { categoryTitle, ENCYCLOPEDIA_COPY as COPY, ENCYCLOPEDIA_ERAS, SHELF_DESCRIPTIONS, SHELF_TITLES } from '../../../shared/chronicles/encyclopedia/interface';
import { isBookmarked, isFinished, marksOf, progressOf } from '../../../shared/chronicles/encyclopedia/library';
import type { EncyclopediaReplayId } from '../../../shared/chronicles/encyclopedia/replays';
import type { EncyclopediaLibrary, EncyclopediaMark } from '../../../shared/chronicles/encyclopedia/library';
import type { EncyclopediaEvent, EncyclopediaPage, EncyclopediaState } from '../../../shared/chronicles/encyclopedia/navigation';
import type { SearchHit } from '../../../shared/chronicles/encyclopedia/search';
import { formatSpan, type ReadingPage } from '../../../shared/chronicles/encyclopedia/text';
import type { EncyclopediaShelf, EncyclopediaSummary } from '../../../shared/chronicles/encyclopedia/types';
import { getCanonMarker } from '../../../shared/chronicles/status';
import type { ContentPolicy } from '../../../shared/chronicles/status';
import { QUEST_ENCYCLOPEDIA_LAYOUT, type QuestEncyclopediaMode } from '../ui-contract.js';

export type EncyclopediaAction =
  | { readonly kind: 'event'; readonly event: EncyclopediaEvent }
  | { readonly kind: 'mode'; readonly mode: QuestEncyclopediaMode }
  | { readonly kind: 'bookmark'; readonly id: string }
  /** "Show on the shelf" for this article: the immersive room shows it, or the reader opens its shelf with it marked. */
  | { readonly kind: 'shelf'; readonly id: string };

/**
 * The panel's wording for "Show on the shelf". Its rows are fixed (one press each opens an article), so the title row's
 * control arms the next row pressed to show its book on the shelf instead: "Pick a book" while armed. Quest only
 * (the desktop has a "Show on the shelf" chip on each row); proposed 22 November 2026, awaiting approval.
 */
export const QUEST_SHELF_COPY = Object.freeze({ pick: 'Pick a book' });

export interface EncyclopediaSlot {
  readonly title: string;
  readonly detail: string;
  readonly action: EncyclopediaAction | null;
  readonly selected: boolean;
}

export interface EncyclopediaContext {
  readonly catalogue: EncyclopediaCatalogue;
  readonly policy: ContentPolicy;
  readonly state: EncyclopediaState;
  readonly library: EncyclopediaLibrary;
  /** The open article's pages once its text has loaded; null while loading or off an article. */
  readonly pages: readonly ReadingPage[] | null;
  readonly failed: boolean;
  readonly hits: readonly SearchHit[];
  /** A book "Show on the shelf" found on its shelf's list: its row is marked as where you are. */
  readonly sought?: string | null;
}

export interface EncyclopediaPresentation {
  readonly mode: QuestEncyclopediaMode;
  /** Which screenful of the list is shown, from 0. */
  readonly listPage: number;
  /** "Show on the shelf" is armed: the next book row pressed is shown on its shelf instead of opened. */
  readonly shelfPick?: boolean;
}

export interface EncyclopediaViewModel {
  readonly crumb: string;
  readonly title: string;
  readonly meta: string;
  readonly heading: string;
  readonly text: string;
  readonly pageLabel: string;
  readonly previousPage: EncyclopediaAction | null;
  readonly nextPage: EncyclopediaAction | null;
  readonly bookmark: { readonly id: string; readonly label: string; readonly on: boolean } | null;
  /** The article's game on the board (replays.ts), where it has one. */
  readonly watch: { readonly replay: EncyclopediaReplayId; readonly label: string } | null;
  /**
   * "Show on the shelf", in the title row (where Watch stands on an article): offered off an article while the list
   * holds books (search results, the chronology, the notebook, a category, the marked articles). `on`: armed.
   */
  readonly shelf: { readonly label: string; readonly on: boolean } | null;
  readonly mode: QuestEncyclopediaMode;
  readonly keypad: boolean;
  readonly query: string;
  readonly slots: readonly EncyclopediaSlot[];
  readonly listLabel: string;
  readonly listPage: number;
  readonly listPages: number;
}

const SLOTS = QUEST_ENCYCLOPEDIA_LAYOUT.slots;
const article = (id: string): EncyclopediaPage => ({ kind: 'article', id, section: -1, page: 0 });
const go = (page: EncyclopediaPage): EncyclopediaAction => ({ kind: 'event', event: { type: 'go', page } });
const replace = (page: EncyclopediaPage): EncyclopediaAction => ({ kind: 'event', event: { type: 'replace', page } });

/** The shelf a page belongs to, when it has one. */
export function shelfOf(page: EncyclopediaPage, catalogue: EncyclopediaCatalogue): EncyclopediaShelf | null {
  if (page.kind === 'portal' || page.kind === 'category') return page.shelf;
  if (page.kind === 'article') return catalogue.summary(page.id)?.shelf ?? null;
  return null;
}

/** The list a page opens on: the index, or an article's contents. */
export function defaultMode(page: EncyclopediaPage): QuestEncyclopediaMode {
  return page.kind === 'article' ? 'contents' : page.kind === 'search' ? 'search' : page.kind === 'bookmarks' ? 'bookmarks' : 'index';
}

/** How far the reader is through an article, as a list shows it: read through, a share, or nothing. */
export function readingDetail(library: EncyclopediaLibrary, id: string): string {
  if (isFinished(library, id)) return COPY.readThrough;
  const share = progressOf(library, id);
  return share > 0.02 ? COPY.percentRead(Math.round(share * 100)) : '';
}

/**
 * The page of an article that holds a mark's words. A mark is made on the desktop reader (by
 * selection, or by a paragraph's number in the headset); the panel finds its words on its own
 * pages. Words the article no longer holds give null: the mark is listed but not followed.
 */
export function pageOfMark(pages: readonly ReadingPage[], mark: Pick<EncyclopediaMark, 'quote'>): number | null {
  const probe = mark.quote.replace(/\s+/gu, ' ').trim();
  if (!probe) return null;
  let result: number | null = null;
  for (let start = 0; start < pages.length;) {
    const offsets: { start: number; page: number }[] = [];
    const section = pages[start].section;
    let text = '';
    for (; start < pages.length && pages[start].section === section; start++) {
      if (text) text += ' ';
      offsets.push({ start: text.length, page: start });
      text += pages[start].text.replace(/\s+/gu, ' ').trim();
    }
    const match = text.indexOf(probe);
    if (match < 0) continue;
    // A moved quotation must be unique to avoid jumping to someone else's words.
    if (result !== null || text.indexOf(probe, match + 1) >= 0) return null;
    for (const offset of offsets) {
      if (offset.start > match) break;
      result = offset.page;
    }
  }
  return result;
}

const excerpt = (text: string, length: number) => (text.length > length ? `${text.slice(0, Math.max(8, text.lastIndexOf(' ', length)))}...` : text);

const entry = (item: EncyclopediaSummary, selected = false, detail = ''): EncyclopediaSlot =>
  ({ title: item.title, detail, action: go(article(item.id)), selected });
/** The article a row opens, when it is a book's row (a page of an article, a mode or a shelf is not). */
export function bookOf(slot: EncyclopediaSlot): string | null {
  const action = slot.action;
  return action?.kind === 'event' && action.event.type === 'go' && action.event.page.kind === 'article' ? action.event.page.id : null;
}
const note = (title: string): EncyclopediaSlot => ({ title, detail: '', action: null, selected: false });

function listFor(ctx: EncyclopediaContext, mode: QuestEncyclopediaMode): EncyclopediaSlot[] {
  const { catalogue, state, library } = ctx;
  const page = state.page;
  const current = page.kind === 'article' ? page.id : null;
  switch (mode) {
    case 'shelves':
      return [
        ...catalogue.shelves().map((shelf) => ({ title: SHELF_TITLES[shelf], detail: String(catalogue.shelf(shelf).length), action: go({ kind: 'portal', shelf }), selected: shelfOf(page, catalogue) === shelf })),
        { title: COPY.chronology, detail: '', action: go({ kind: 'chronology' }), selected: page.kind === 'chronology' },
      ];
    case 'contents': {
      if (!ctx.pages || page.kind !== 'article') return [note(COPY.loading)];
      const firsts = new Map<number, number>();
      ctx.pages.forEach((item, index) => { if (!firsts.has(item.section)) firsts.set(item.section, index); });
      return [...firsts].map(([section, index]) => ({
        title: ctx.pages![index].heading, detail: String(ctx.pages!.filter((item) => item.section === section).length),
        action: replace({ kind: 'article', id: page.id, section, page: index }), selected: ctx.pages![page.page]?.section === section,
      }));
    }
    case 'links': {
      if (!ctx.pages || page.kind !== 'article') return [note(COPY.loading)];
      const links = (ctx.pages[page.page]?.links ?? []).filter((link) => catalogue.visible(link.id));
      return links.length ? links.map((link) => entry(catalogue.summary(link.id)!)) : [note(COPY.links)];
    }
    case 'related': {
      if (!current) return [note(COPY.related)];
      const seen = new Set<string>();
      const out: EncyclopediaSlot[] = [];
      const add = (items: readonly EncyclopediaSummary[], detail: string) => { for (const item of items) if (!seen.has(item.id)) { seen.add(item.id); out.push(entry(item, false, detail)); } };
      add(catalogue.related(current), '');
      add(catalogue.sources(current), COPY.sources);
      add(catalogue.backlinks(current), 'Cited');
      return out.length ? out : [note(COPY.related)];
    }
    case 'marks': {
      if (page.kind === 'article') {
        const marks = marksOf(library, page.id);
        if (!marks.length) return [note(COPY.noMarks)];
        if (!ctx.pages) return [note(COPY.loading)];
        return marks.map((mark) => {
          const at = pageOfMark(ctx.pages!, mark);
          return {
            title: excerpt(mark.quote, 64), detail: at === null ? '-' : String(at + 1),
            action: at === null ? null : replace({ kind: 'article', id: page.id, section: ctx.pages![at].section, page: at }), selected: at === page.page,
          };
        });
      }
      // Off an article: every marked article, with its count.
      const marked = Object.keys(library.marks).map((id) => catalogue.summary(id)).filter((item): item is EncyclopediaSummary => !!item);
      return marked.length ? marked.map((item) => entry(item, false, String(marksOf(library, item.id).length))) : [note(COPY.notebookEmpty)];
    }
    case 'results':
    case 'search':
      return ctx.hits.length ? ctx.hits.map((hit) => entry(catalogue.summary(hit.id)!)) : [note(page.kind === 'search' && page.query.trim() ? COPY.searchEmpty : COPY.searchHint)];
    case 'bookmarks': {
      const marked = library.bookmarks.map((id) => catalogue.summary(id)).filter((item): item is EncyclopediaSummary => !!item);
      const recent = library.recent.filter((id) => !marked.some((item) => item.id === id)).map((id) => catalogue.summary(id)).filter((item): item is EncyclopediaSummary => !!item);
      const out = [...marked.map((item) => entry(item, item.id === current, COPY.bookmarked)), ...recent.map((item) => entry(item, item.id === current, readingDetail(library, item.id) || COPY.read))];
      return out.length ? out : [note(COPY.noBookmarks)];
    }
    case 'index':
    default: {
      if (page.kind === 'portal') return catalogue.categories(page.shelf).map((group) => ({ title: categoryTitle(group.category), detail: String(group.articles.length), action: go({ kind: 'category', shelf: page.shelf, category: group.category }), selected: false }));
      if (page.kind === 'category') return (catalogue.categories(page.shelf).find((group) => group.category === page.category)?.articles ?? []).map((item) => entry(item, item.id === ctx.sought));
      if (page.kind === 'article') {
        const summary = catalogue.summary(page.id);
        const group = summary ? catalogue.categories(summary.shelf).find((item) => item.category === summary.category) : undefined;
        return (group?.articles ?? []).map((item) => entry(item, item.id === page.id));
      }
      if (page.kind === 'chronology') {
        return catalogue.articles.filter((item) => item.timeline.length > 0)
          .map((item) => ({ item, from: Math.min(...item.timeline.map((span) => span.from)) }))
          .sort((a, b) => a.from - b.from || a.item.title.localeCompare(b.item.title))
          .map(({ item }) => entry(item, false, formatSpan(item.timeline[0])));
      }
      return listFor(ctx, page.kind === 'bookmarks' ? 'bookmarks' : 'results');
    }
  }
}

function metaOf(item: EncyclopediaSummary, policy: ContentPolicy): string {
  const marker = getCanonMarker(item.canonStatus, policy);
  return [marker, CHRONICLE_LABELS[item.label].name, `${SHELF_TITLES[item.shelf]} / ${categoryTitle(item.category)}`].filter(Boolean).join('  ·  ');
}

/** The list screenful that holds the selected entry, so a newly opened page shows where you are. */
export function listPageFor(ctx: EncyclopediaContext, mode: QuestEncyclopediaMode): number {
  const index = listFor(ctx, mode).findIndex((slot) => slot.selected);
  return index < 0 ? 0 : Math.floor(index / SLOTS);
}

export function encyclopediaView(ctx: EncyclopediaContext, presentation: EncyclopediaPresentation): EncyclopediaViewModel {
  const { catalogue, state, library } = ctx;
  const page = state.page;
  const shelf = shelfOf(page, catalogue);
  const mode = presentation.mode;
  const listed = listFor(ctx, mode);
  // "Show on the shelf": offered off an article while the list holds books; armed, a book's row shows it on its shelf.
  const offerShelf = page.kind !== 'article' && listed.some((slot) => bookOf(slot) !== null);
  const pick = offerShelf && presentation.shelfPick === true;
  const all = pick ? listed.map((slot) => { const id = bookOf(slot); return id ? { ...slot, action: { kind: 'shelf', id } as const } : slot; }) : listed;
  const listPages = Math.max(1, Math.ceil(all.length / SLOTS));
  const listPage = Math.max(0, Math.min(listPages - 1, presentation.listPage));
  const slots = all.slice(listPage * SLOTS, listPage * SLOTS + SLOTS);
  const crumbParts = [COPY.title, shelf ? SHELF_TITLES[shelf] : null];
  let title: string = COPY.title, meta = '', heading = '', text = '', pageLabel = '';
  let previousPage: EncyclopediaAction | null = null, nextPage: EncyclopediaAction | null = null;
  let bookmark: EncyclopediaViewModel['bookmark'] = null;
  let watch: EncyclopediaViewModel['watch'] = null;
  switch (page.kind) {
    case 'portal': {
      const groups = catalogue.categories(page.shelf);
      title = SHELF_TITLES[page.shelf];
      meta = `${COPY.categories(catalogue.shelf(page.shelf).length)}  ·  ${groups.length} ${groups.length === 1 ? 'category' : 'categories'}`;
      heading = COPY.overview;
      text = `${SHELF_DESCRIPTIONS[page.shelf]}\n\n${groups.map((group) => `${categoryTitle(group.category)} (${group.articles.length})`).join('   ')}`;
      break;
    }
    case 'category': {
      const group = catalogue.categories(page.shelf).find((item) => item.category === page.category);
      title = categoryTitle(page.category);
      crumbParts.push(title);
      meta = COPY.categories(group?.articles.length ?? 0);
      text = (group?.articles ?? []).slice(0, 4).map((item) => `${item.title}. ${item.summary.length > 150 ? `${item.summary.slice(0, item.summary.lastIndexOf(' ', 150))}...` : item.summary}`).join('\n\n');
      break;
    }
    case 'article': {
      const summary = catalogue.summary(page.id);
      if (!summary) break;
      title = summary.title;
      crumbParts.push(categoryTitle(summary.category));
      meta = [metaOf(summary, ctx.policy), readingDetail(library, summary.id), marksOf(library, summary.id).length ? COPY.marksCount(marksOf(library, summary.id).length) : ''].filter(Boolean).join('  ·  ');
      bookmark = { id: summary.id, on: isBookmarked(library, summary.id), label: isBookmarked(library, summary.id) ? COPY.bookmarked : COPY.bookmark };
      if (summary.replay) watch = { replay: summary.replay, label: COPY.watch };
      if (ctx.failed) { text = COPY.failed; break; }
      if (!ctx.pages) { text = COPY.loading; break; }
      const pages = ctx.pages, index = Math.max(0, Math.min(pages.length - 1, page.page)), current = pages[index];
      heading = current.parts > 1 ? `${current.heading}  (${COPY.page(current.part, current.parts)})` : current.heading;
      text = current.text;
      pageLabel = COPY.page(index, pages.length);
      if (index > 0) previousPage = replace({ kind: 'article', id: page.id, section: pages[index - 1].section, page: index - 1 });
      if (index < pages.length - 1) nextPage = replace({ kind: 'article', id: page.id, section: pages[index + 1].section, page: index + 1 });
      break;
    }
    case 'search': {
      title = COPY.search;
      meta = page.query.trim() ? COPY.results(ctx.hits.length) : COPY.searchHint;
      text = ctx.hits.slice(0, 3).map((hit) => `${catalogue.summary(hit.id)?.title ?? ''}. ${hit.excerpt}`).join('\n\n');
      crumbParts.push(COPY.search);
      break;
    }
    case 'chronology': {
      title = COPY.chronology;
      crumbParts.push(COPY.chronology);
      text = ENCYCLOPEDIA_ERAS.map((era) => era.title).join('\n');
      break;
    }
    case 'bookmarks': {
      title = COPY.notebook;
      crumbParts.push(COPY.notebook);
      const marks = catalogue.articles.reduce((count, item) => count + marksOf(library, item.id).length, 0);
      const bookmarks = library.bookmarks.filter(catalogue.visible).length;
      meta = COPY.marksCount(marks) + '  ·  ' + bookmarks + ' ' + COPY.bookmarked.toLowerCase();
      text = bookmarks || marks ? '' : COPY.noBookmarks + '\n\n' + COPY.notebookEmpty;
      break;
    }
  }
  return {
    crumb: crumbParts.filter((part): part is string => !!part).join('  /  '),
    title, meta, heading, text, pageLabel, previousPage, nextPage, bookmark, watch,
    shelf: offerShelf ? { label: pick ? QUEST_SHELF_COPY.pick : COPY.showOnShelf, on: pick } : null,
    mode, keypad: mode === 'search', query: page.kind === 'search' ? page.query : '',
    slots, listLabel: `${listPage + 1} / ${listPages}`, listPage, listPages,
  };
}

/** The query after a key on the keypad (shared with the desktop's projected reader). */
export { typeKey } from '../../../shared/chronicles/encyclopedia/keypad';
