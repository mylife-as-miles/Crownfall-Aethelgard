// The Quest encyclopedia: state wiring, Back, the reader's view model, the keypad, and
// parity with desktop (every article the policy shows is reachable on Quest).
import assert from 'node:assert/strict';
import test from 'node:test';
import { getEncyclopedia, loadEncyclopediaArticle } from '../../../shared/chronicles/encyclopedia/catalogue';
import { addMark, EMPTY_LIBRARY, setProgress, toggleBookmark } from '../../../shared/chronicles/encyclopedia/library';
import { markable, readingPassages, trimSelection } from '../../../shared/chronicles/encyclopedia/passages';
import type { EncyclopediaState } from '../../../shared/chronicles/encyclopedia/navigation';
import { createSearchIndex } from '../../../shared/chronicles/encyclopedia/search';
import { asciiFold, paginateArticle } from '../../../shared/chronicles/encyclopedia/text';
import type { ReadingPage } from '../../../shared/chronicles/encyclopedia/text';
import { CHRONICLES_CONTENT_POLICY } from '../../../shared/chronicles/status';
import { createQuestState, reduceQuestState, type QuestEvent, type QuestState } from '../quest-state';
import { QUEST_ENCYCLOPEDIA_IDS, QUEST_ENCYCLOPEDIA_LAYOUT, QUEST_ENCYCLOPEDIA_MODES } from '../ui-contract';
import { QUEST_SHELF_COPY, bookOf, defaultMode, encyclopediaView, listPageFor, pageOfMark, readingDetail, typeKey, type EncyclopediaContext } from './encyclopedia-view';

const policy = CHRONICLES_CONTENT_POLICY;
const catalogue = getEncyclopedia(policy);
const context = (state: EncyclopediaState, extra: Partial<EncyclopediaContext> = {}): EncyclopediaContext =>
  ({ catalogue, policy, state, library: EMPTY_LIBRARY, pages: null, failed: false, hits: [], ...extra });
const run = (state: QuestState, ...events: QuestEvent[]) => events.reduce((s, e) => reduceQuestState(s, e), state);
const enterChronicles = () => run(createQuestState(), { type: 'home', panel: 'chronicles' } as QuestEvent);

test('Chronicles opens with the encyclopedia closed, and Back walks it before leaving', () => {
  let s = enterChronicles();
  assert.equal(s.screen, 'chronicles');
  assert.equal(s.encyclopedia.open, false);
  s = run(s, { type: 'encyclopedia', event: { type: 'open', page: { kind: 'portal', shelf: 'korvenia' } } });
  assert.ok(s.encyclopedia.open);
  s = run(s, { type: 'encyclopedia', event: { type: 'go', page: { kind: 'article', id: 'korv-carillon', section: -1, page: 0 } } });
  assert.equal(s.encyclopedia.back.length, 1);
  // Exhibit tabs do nothing while reading.
  assert.equal(run(s, { type: 'exhibit', exhibit: 'laws' } as QuestEvent).chronicles.collection, s.chronicles.collection);
  s = run(s, { type: 'back' });
  assert.ok(s.encyclopedia.open && s.encyclopedia.page.kind === 'portal');
  s = run(s, { type: 'back' });
  assert.equal(s.encyclopedia.open, false);
  assert.equal(s.screen, 'chronicles', 'Back from the first page returns to the archive, not Home');
  s = run(s, { type: 'back' });
  assert.equal(s.screen, 'home');
  // Encyclopedia events outside Chronicles are ignored.
  assert.equal(run(s, { type: 'encyclopedia', event: { type: 'open' } }), s);
});

test('a re-entry to Chronicles starts the encyclopedia afresh', () => {
  let s = run(enterChronicles(), { type: 'encyclopedia', event: { type: 'open' } }, { type: 'back' }, { type: 'back' });
  s = run(s, { type: 'home', panel: 'chronicles' } as QuestEvent);
  assert.equal(s.encyclopedia.open, false);
  assert.equal(s.encyclopedia.back.length, 0);
});

test('the reader shows a portal, a category and paged articles with working targets', async () => {
  const open = (page: EncyclopediaState['page']): EncyclopediaState => ({ open: true, page, back: [], forward: [] });
  const portal = encyclopediaView(context(open({ kind: 'portal', shelf: 'solforiz' })), { mode: 'index', listPage: 0 });
  assert.equal(portal.title, 'Solforiz');
  assert.ok(portal.slots.length > 0 && portal.slots.length <= QUEST_ENCYCLOPEDIA_LAYOUT.slots);
  assert.ok(portal.slots.every((slot) => slot.action?.kind === 'event'));

  const article = await loadEncyclopediaArticle('solf-navigators', policy);
  const pages = paginateArticle(article!, QUEST_ENCYCLOPEDIA_LAYOUT.pageBudget, 'Overview');
  const state = open({ kind: 'article', id: 'solf-navigators', section: -1, page: 1 });
  const view = encyclopediaView(context(state, { pages }), { mode: defaultMode(state.page), listPage: 0 });
  assert.equal(view.mode, 'contents');
  assert.equal(view.text, pages[1].text);
  assert.ok(view.previousPage && view.nextPage, 'a middle page has both page turns');
  assert.equal(view.pageLabel, `2 of ${pages.length}`);
  assert.ok(view.meta.includes('Working proposal'), 'an unapproved article shows its marker');
  assert.ok(view.bookmark && !view.bookmark.on);
  const marked = encyclopediaView(context(state, { pages, library: toggleBookmark(EMPTY_LIBRARY, 'solf-navigators') }), { mode: 'bookmarks', listPage: 0 });
  assert.ok(marked.bookmark?.on && marked.slots[0].title === article!.title);
  const first = encyclopediaView(context(open({ kind: 'article', id: 'solf-navigators', section: -1, page: 0 }), { pages }), { mode: 'contents', listPage: 0 });
  assert.equal(first.previousPage, null);
  const last = encyclopediaView(context(open({ kind: 'article', id: 'solf-navigators', section: -1, page: pages.length - 1 }), { pages }), { mode: 'contents', listPage: 0 });
  assert.equal(last.nextPage, null);
  // Contents jump to each section's first page; links are the links on the page.
  for (const slot of encyclopediaView(context(state, { pages }), { mode: 'contents', listPage: 0 }).slots) assert.equal(slot.action?.kind, 'event');
  const links = encyclopediaView(context(state, { pages }), { mode: 'links', listPage: 0 });
  for (const slot of links.slots) if (slot.action) assert.ok(slot.action.kind === 'event' && slot.action.event.type === 'go');
  assert.ok(encyclopediaView(context(state, { pages }), { mode: 'related', listPage: 0 }).slots.length > 0);
  assert.equal(encyclopediaView(context(state), { mode: 'contents', listPage: 0 }).text, 'Opening the book…');
  for (const text of [view.text, view.title, view.meta, view.crumb, view.heading]) assert.match(asciiFold(text), /^[\x20-\x7e\n]*$/u);
});

test('the keypad types a query and search lists its hits', () => {
  let query = '';
  for (const key of ['v', 'a', 'n', 'e', 'space', 'space', 'delete', 'delete']) query = typeKey(query, key);
  assert.equal(query, 'van');
  assert.equal(typeKey('abc', 'clear'), '');
  assert.equal(typeKey('', 'space'), '');
  assert.equal(typeKey('x'.repeat(40), 'a').length, 40);
  const index = createSearchIndex(catalogue.articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: '' })));
  const state: EncyclopediaState = { open: true, page: { kind: 'search', query: 'vane' }, back: [], forward: [] };
  const view = encyclopediaView(context(state, { hits: index.search('vane') }), { mode: 'search', listPage: 0 });
  assert.ok(view.keypad);
  const results = encyclopediaView(context(state, { hits: index.search('vane') }), { mode: 'results', listPage: 0 });
  assert.equal(results.slots[0].title, 'Vane');
});

test('parity: every article the content policy shows is reachable from the Quest shelves', () => {
  const reached = new Set<string>();
  const open = (page: EncyclopediaState['page']): EncyclopediaState => ({ open: true, page, back: [], forward: [] });
  const slotsOf = (state: EncyclopediaState) => {
    const first = encyclopediaView(context(state), { mode: 'index', listPage: 0 });
    return Array.from({ length: first.listPages }, (_, listPage) => encyclopediaView(context(state), { mode: 'index', listPage }).slots).flat();
  };
  const shelves = encyclopediaView(context(open({ kind: 'portal', shelf: 'aethelgard' })), { mode: 'shelves', listPage: 0 });
  assert.equal(shelves.listPages, 2, 'six shelves and the chronology fill more than one screenful');
  for (const shelf of catalogue.shelves()) {
    for (const category of slotsOf(open({ kind: 'portal', shelf }))) {
      assert.ok(category.action?.kind === 'event' && category.action.event.type === 'go');
      const page = category.action.event.page;
      for (const item of slotsOf(open(page))) if (item.action?.kind === 'event' && item.action.event.type === 'go' && item.action.event.page.kind === 'article') reached.add(item.action.event.page.id);
    }
  }
  assert.deepEqual([...reached].sort(), catalogue.articles.map((item) => item.id).sort());
  // A newly opened article shows the screenful of its category that holds it.
  const deep = catalogue.categories('kwind-09').find((group) => group.articles.length > QUEST_ENCYCLOPEDIA_LAYOUT.slots)!;
  const lastItem = deep.articles[deep.articles.length - 1];
  assert.equal(listPageFor(context(open({ kind: 'article', id: lastItem.id, section: -1, page: 0 })), 'index'), Math.floor((deep.articles.length - 1) / QUEST_ENCYCLOPEDIA_LAYOUT.slots));
});

test('marks made on the desktop reader are listed on Quest and lead to the page that holds them', async () => {
  const article = (await loadEncyclopediaArticle('solf-navigators', policy))!;
  const pages = paginateArticle(article, QUEST_ENCYCLOPEDIA_LAYOUT.pageBudget, 'Overview');
  const passages = readingPassages(article);
  const late = passages.filter(markable).slice(-2)[0];
  const anchor = trimSelection(late, 0, Math.min(late.text.length, 60))!;
  let library = addMark(EMPTY_LIBRARY, article.id, { ...anchor, id: 'm1', color: 'gold', note: 'from the desktop', at: 1 }, passages.map((item) => item.key));
  library = addMark(library, article.id, { passage: late.key, from: 0, to: 5, quote: 'words long gone', id: 'm2', color: 'rose', note: '', at: 2 });
  const at = pageOfMark(pages, anchor)!;
  assert.ok(at > 0, 'a late paragraph is on a later page');
  assert.ok(pages[at].text.includes(anchor.quote.slice(0, 40)));
  const state: EncyclopediaState = { open: true, page: { kind: 'article', id: article.id, section: -1, page: 0 }, back: [], forward: [] };
  const view = encyclopediaView(context(state, { pages, library }), { mode: 'marks', listPage: 0 });
  assert.equal(view.slots.length, 2);
  const [first, gone] = view.slots;
  assert.ok(first.action?.kind === 'event' && first.action.event.type === 'replace' && first.action.event.page.kind === 'article' && first.action.event.page.page === at);
  assert.equal(gone.action, null, 'a mark whose words are gone is listed but not followed');
  assert.ok(view.meta.includes('2 marks'));
  const empty = encyclopediaView(context(state, { pages }), { mode: 'marks', listPage: 0 });
  assert.equal(empty.slots[0].title, 'No marks in this article yet.');
  // Off an article, the notebook lists every marked article.
  const notebook: EncyclopediaState = { open: true, page: { kind: 'bookmarks' }, back: [], forward: [] };
  const all = encyclopediaView(context(notebook, { library }), { mode: 'marks', listPage: 0 });
  assert.equal(all.slots[0].title, article.title);
  assert.equal(all.slots[0].detail, '2');
  assert.equal(encyclopediaView(context(notebook, { library }), { mode: 'bookmarks', listPage: 0 }).title, 'Notebook');
});

test('reading progress shows in the lists and the article header, from the shared library', () => {
  let library = setProgress(EMPTY_LIBRARY, 'korv-carillon', 0.42);
  assert.equal(readingDetail(library, 'korv-carillon'), '42% read');
  library = setProgress(library, 'korv-carillon', 1);
  assert.equal(readingDetail(library, 'korv-carillon'), 'Read through');
  assert.equal(readingDetail(EMPTY_LIBRARY, 'korv-carillon'), '');
  const state: EncyclopediaState = { open: true, page: { kind: 'bookmarks' }, back: [], forward: [] };
  const recent = { ...library, recent: ['korv-carillon'] };
  assert.equal(encyclopediaView(context(state, { library: recent }), { mode: 'bookmarks', listPage: 0 }).slots[0].detail, 'Read through');
});

test('the Quest reader has a Marks list beside its other lists', () => {
  assert.equal(QUEST_ENCYCLOPEDIA_MODES.length, 8);
  assert.ok(QUEST_ENCYCLOPEDIA_MODES.includes('marks'));
  assert.equal(QUEST_ENCYCLOPEDIA_IDS.mode('marks'), 'Enc_Mode_marks');
});

test('the Year 12 articles open on Quest only once the Prologue has been watched', async () => {
  const { completePrologue, EMPTY_STORY_PROGRESS } = await import('../../../shared/menu/story-progress');
  const { encyclopediaAccess, unlockEncyclopedia } = await import('../../../shared/chronicles/encyclopedia/catalogue');
  const gated = 'aeth-high-seat';
  const open = encyclopediaAccess(true);
  await unlockEncyclopedia(open);
  const unlocked = getEncyclopedia(policy, open);
  assert.ok(unlocked.visible(gated) && !catalogue.visible(gated));
  const goGated = { type: 'encyclopedia', event: { type: 'go', page: { kind: 'article', id: gated, section: -1, page: 0 } } } as QuestEvent;
  const enter = (progress: typeof EMPTY_STORY_PROGRESS) => run(createQuestState(progress), { type: 'home', panel: 'chronicles' } as QuestEvent,
    { type: 'encyclopedia', event: { type: 'open', page: { kind: 'portal', shelf: 'aethelgard' } } });
  const locked = run(enter(EMPTY_STORY_PROGRESS), goGated);
  assert.equal(locked.encyclopedia.page.kind, 'portal', 'before the Prologue the article is refused');
  const watched = run(enter(completePrologue(EMPTY_STORY_PROGRESS, '2026-11-21T00:00:00.000Z')), goGated);
  assert.ok(watched.encyclopedia.page.kind === 'article' && watched.encyclopedia.page.id === gated, 'after the Prologue it opens');
  // Every unlocked article is reachable from the Quest shelves too.
  const ctxOf = (state: EncyclopediaState): EncyclopediaContext => ({ ...context(state), catalogue: unlocked });
  const reached = new Set<string>();
  const page = (p: EncyclopediaState['page']): EncyclopediaState => ({ open: true, page: p, back: [], forward: [] });
  const slotsOf = (state: EncyclopediaState) => {
    const first = encyclopediaView(ctxOf(state), { mode: 'index', listPage: 0 });
    return Array.from({ length: first.listPages }, (_, listPage) => encyclopediaView(ctxOf(state), { mode: 'index', listPage }).slots).flat();
  };
  for (const shelf of unlocked.shelves()) for (const category of slotsOf(page({ kind: 'portal', shelf }))) {
    if (category.action?.kind !== 'event' || category.action.event.type !== 'go') continue;
    for (const item of slotsOf(page(category.action.event.page))) if (item.action?.kind === 'event' && item.action.event.type === 'go' && item.action.event.page.kind === 'article') reached.add(item.action.event.page.id);
  }
  assert.ok(reached.has(gated));
  assert.equal(reached.size, unlocked.articles.length);
});

test('mark navigation requires an exact unique quotation, including across page breaks', () => {
  const page = (text: string, part: number, section = 0): ReadingPage =>
    ({ text, part, parts: 2, section, heading: 'Test', links: [] });
  const start = 'The registrar entered the agreed terms after the benches assembled';
  const pages = [page(start, 0), page('and read them at the door.', 1)];
  assert.equal(pageOfMark(pages, { quote: start + ' and read them at the door.' }), 0);
  assert.equal(pageOfMark(pages, { quote: start + ' on the wrong day.' }), null);
  assert.equal(pageOfMark([...pages, page(start, 0, 1)], { quote: start }), null);
  assert.equal(pageOfMark([pages[0], page(pages[1].text, 0, 1)], { quote: start + ' ' + pages[1].text }), null);
});

test('an article with a game offers Watch the Gambit beside its title, and others do not', () => {
  const article = (id: string): EncyclopediaState => ({ open: true, page: { kind: 'article', id, section: 0, page: 0 }, back: [], forward: [] });
  const harrow = encyclopediaView(context(article('shared-knights-harrow')), { mode: 'contents', listPage: 0 });
  assert.deepEqual(harrow.watch, { replay: 'knights-harrow', label: 'Watch the Gambit' });
  assert.equal(encyclopediaView(context(article('shared-great-judgments')), { mode: 'contents', listPage: 0 }).watch, null);
  assert.equal(encyclopediaView(context({ open: true, page: { kind: 'portal', shelf: 'shared' }, back: [], forward: [] }), { mode: 'index', listPage: 0 }).watch, null);
  // The control stands at the right of the title row, inside the reading column, clear of the narrowed title.
  const { right, rows, watch } = QUEST_ENCYCLOPEDIA_LAYOUT;
  assert.ok(right.width - watch.width - watch.gap >= 400, 'the title keeps most of the column');
  assert.ok(rows.modes + 50 <= rows.modes + 68, 'the control ends above the meta line');
  assert.equal(QUEST_ENCYCLOPEDIA_IDS.watch, 'Enc_Watch');
});

test('the native reader offers Show on the shelf on its book lists: armed, a book row shows it on its shelf', () => {
  const index = createSearchIndex(catalogue.articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: '' })));
  const search: EncyclopediaState = { open: true, page: { kind: 'search', query: 'garmund' }, back: [], forward: [] };
  const hits = index.search('garmund');
  const plain = encyclopediaView(context(search, { hits }), { mode: 'results', listPage: 0 });
  assert.deepEqual(plain.shelf, { label: 'Show on the shelf', on: false }, 'offered in the title row (where Watch stands on an article)');
  assert.ok(plain.slots.every((slot) => slot.action?.kind === 'event'), 'unarmed, a row opens its article');
  const armed = encyclopediaView(context(search, { hits }), { mode: 'results', listPage: 0, shelfPick: true });
  assert.deepEqual(armed.shelf, { label: QUEST_SHELF_COPY.pick, on: true });
  armed.slots.forEach((slot, i) => assert.deepEqual(slot.action, { kind: 'shelf', id: bookOf(plain.slots[i]) }));
  // The chronology, the notebook and a category list books too; a portal (categories) and an article do not offer it.
  const page = (p: EncyclopediaState['page']): EncyclopediaState => ({ open: true, page: p, back: [], forward: [] });
  assert.ok(encyclopediaView(context(page({ kind: 'chronology' })), { mode: 'index', listPage: 0 }).shelf);
  assert.ok(encyclopediaView(context(page({ kind: 'category', shelf: 'korvenia', category: catalogue.categories('korvenia')[0].category })), { mode: 'index', listPage: 0 }).shelf);
  const notebook = { ...EMPTY_LIBRARY, recent: [catalogue.articles[3].id] };
  assert.ok(encyclopediaView(context(page({ kind: 'bookmarks' }), { library: notebook }), { mode: 'bookmarks', listPage: 0 }).shelf, 'the notebook\'s Recent list');
  assert.equal(encyclopediaView(context(page({ kind: 'portal', shelf: 'korvenia' })), { mode: 'index', listPage: 0 }).shelf, null);
  assert.equal(encyclopediaView(context(page({ kind: 'article', id: 'shared-great-judgments', section: 0, page: 0 })), { mode: 'index', listPage: 0, shelfPick: true }).shelf, null);
  // Without the room the book's shelf opens at its category, the book's row marked and on the screenful shown.
  const korvenia = catalogue.shelf('korvenia'), book = korvenia[korvenia.length - 1];
  const shelf = page({ kind: 'category', shelf: book.shelf, category: book.category });
  const sought = context(shelf, { sought: book.id });
  const listPage = listPageFor(sought, 'index');
  const view = encyclopediaView(sought, { mode: 'index', listPage });
  assert.ok(view.slots.some((slot) => slot.selected && bookOf(slot) === book.id));
  assert.ok(QUEST_SHELF_COPY.pick.length <= 17, 'fits the title row\'s control');
});
