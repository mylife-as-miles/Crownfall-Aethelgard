// The encyclopedia as books: reading passages and their runs, the reader's marks and progress,
// the shelf's looks, sorts and filters, the notebook, and the book reading mode.
import assert from "node:assert/strict";
import test from "node:test";
import {
  bookLook, bookState, BOOK_FILTERS, BOOK_SORTS, filingTitle, groupOf, notebookMarkdown, passesFilter, runsOf, SHELF_CLOTH, shelfMark, sortBooks,
} from "./encyclopedia/books";
import { getEncyclopedia, loadEncyclopediaArticle, loadEncyclopediaCorpus } from "./encyclopedia/catalogue";
import {
  addMark, DEFAULT_READER_SETTINGS, EMPTY_LIBRARY, ENCYCLOPEDIA_MARK_LIMIT, isFinished, markId, marksOf, parseLibrary, progressOf, removeMark,
  serializeLibrary, setProgress, setReaderSettings, toggleBookmark, updateMark, type EncyclopediaMark,
} from "./encyclopedia/library";
import { createEncyclopediaState, reduceEncyclopedia } from "./encyclopedia/navigation";
import { breakPoints, inlineRuns, markable, readingPassages, resolveAnchor, trimSelection } from "./encyclopedia/passages";
import { inlineText } from "./encyclopedia/text";

const ALL = Object.freeze({ showUnapproved: true });
const APPROVED = Object.freeze({ showUnapproved: false });
const shown = getEncyclopedia(ALL);
const corpus = await loadEncyclopediaCorpus(ALL);
const sample = (await loadEncyclopediaArticle("korv-carillon", ALL))!;

test("every article reads as numbered passages that keep all of its text", () => {
  for (const article of corpus) {
    const passages = readingPassages(article);
    assert.equal(readingPassages(article), passages, "computed once per article");
    const keys = passages.map((item) => item.key);
    assert.equal(new Set(keys).size, keys.length, `${article.id}: passage keys are unique`);
    const numbers = passages.filter((item) => item.n !== null).map((item) => item.n);
    assert.deepEqual(numbers, numbers.map((_, index) => index + 1), `${article.id}: ¶ numbers run 1, 2, 3…`);
    assert.equal(passages.filter((item) => item.kind === "heading").length, article.sections.length);
    for (const passage of passages) {
      if (passage.kind === "table") { assert.ok(passage.rows && passage.head); continue; }
      assert.equal(passage.text, inlineText(passage.inline));
      assert.match(passage.key, /^(o|s\d{1,3})(\.\d{1,4}){0,2}$/u);
    }
  }
});

test("runs cut a passage at emphasis, links and marks, and keep its words", () => {
  const passage = readingPassages(sample).find((item) => item.inline.some((piece) => typeof piece !== "string" && piece.k === "link"))!;
  assert.ok(passage, "the sample has a linked passage");
  const whole = inlineRuns(passage.inline);
  assert.equal(whole.map((run) => run.text).join(""), passage.text);
  assert.ok(whole.some((run) => run.link));
  const mark = { id: "m1", from: 3, to: 20 };
  const runs = inlineRuns(passage.inline, 0, Infinity, [mark]);
  assert.equal(runs.map((run) => run.text).join(""), passage.text);
  assert.equal(runs.filter((run) => run.marks.includes("m1")).map((run) => run.text).join(""), passage.text.slice(3, 20));
  // A slice, as a book leaf holds part of a paragraph.
  const part = inlineRuns(passage.inline, 10, 40, [mark]);
  assert.equal(part.map((run) => run.text).join(""), passage.text.slice(10, 40));
  assert.equal(part[0].from, 10);
  assert.deepEqual(breakPoints("one two  three"), [4, 9]);
});

test("a mark keeps to its words when the text moves, and detaches when they are gone", () => {
  const passages = readingPassages(sample);
  const target = passages.find(markable)!;
  const anchor = trimSelection(target, 0, 24)!;
  assert.equal(anchor.quote, target.text.slice(0, 24).trim());
  assert.equal(trimSelection(target, 5, 5), null);
  assert.deepEqual(resolveAnchor(passages, anchor), anchor);
  const moved = { ...anchor, from: anchor.from + 2, to: anchor.to + 2 };
  assert.deepEqual(resolveAnchor(passages, moved), anchor, "found again in the same passage");
  const elsewhere = { ...anchor, passage: "s0.0" };
  assert.equal(resolveAnchor(passages, elsewhere)?.passage, anchor.passage, "found again anywhere in the article");
  assert.equal(resolveAnchor(passages, { ...anchor, quote: "words that were never written here" }), null);
});

test("the library keeps marks, notes, progress and the page settings, and survives bad storage", () => {
  const passages = readingPassages(sample);
  const keys = passages.map((item) => item.key);
  const target = passages.filter(markable)[2];
  const first: EncyclopediaMark = { ...trimSelection(target, 0, 30)!, id: markId(1000, 0), color: "gold", note: "", at: 1000 };
  const second: EncyclopediaMark = { ...trimSelection(passages.filter(markable)[0], 0, 12)!, id: markId(1000, 1), color: "rose", note: "first", at: 1001 };
  let library = addMark(EMPTY_LIBRARY, sample.id, first, keys);
  library = addMark(library, sample.id, second, keys);
  assert.deepEqual(marksOf(library, sample.id).map((mark) => mark.id), [second.id, first.id], "kept in reading order");
  library = updateMark(library, sample.id, first.id, { note: "why the bells", color: "sky" });
  assert.equal(marksOf(library, sample.id)[1].note, "why the bells");
  // The same words marked again replace the old mark and keep its note.
  library = addMark(library, sample.id, { ...first, id: markId(2000, 0), color: "sage", note: "" }, keys);
  assert.equal(marksOf(library, sample.id).length, 2);
  assert.equal(marksOf(library, sample.id)[1].note, "why the bells");
  assert.equal(addMark(library, sample.id, { ...first, id: "not a mark id" }), library, "a malformed mark is refused");
  library = setProgress(library, sample.id, 0.4);
  assert.equal(progressOf(library, sample.id), 0.4);
  assert.equal(isFinished(library, sample.id), false);
  library = setProgress(setProgress(library, sample.id, 1), sample.id, 0);
  assert.ok(isFinished(library, sample.id), "read through stays read through after Read again");
  library = setReaderSettings(toggleBookmark(library, sample.id), { theme: "night", size: 2, spread: false });
  const restored = parseLibrary(serializeLibrary(library));
  assert.deepEqual(restored, library);
  assert.deepEqual(parseLibrary('{"marks":{"korv-carillon":[{"id":"m1","passage":"o.0","from":4,"to":2,"quote":"x","color":"gold","at":1}]},"settings":{"theme":"neon","size":9}}').marks, {});
  assert.deepEqual(parseLibrary("{nonsense").settings, DEFAULT_READER_SETTINGS);
  // Version 1 libraries (bookmarks, reads and recents only) still load.
  assert.deepEqual(parseLibrary('{"bookmarks":["vane"],"read":{"vane":5},"recent":["vane"]}').bookmarks, ["vane"]);
  library = removeMark(library, sample.id, second.id);
  assert.equal(marksOf(library, sample.id).length, 1);
  let full = EMPTY_LIBRARY;
  for (let i = 0; i < ENCYCLOPEDIA_MARK_LIMIT + 5; i++) full = addMark(full, sample.id, { ...first, from: 0, to: 1 + (i % 20), quote: target.text.slice(0, 1 + (i % 20)), id: markId(i, i), passage: `o.${i}` });
  assert.equal(marksOf(full, sample.id).length, ENCYCLOPEDIA_MARK_LIMIT, "marks per article are capped");
});

test("every book has a stable look in its shelf's cloth, sized by its length", () => {
  for (const item of shown.articles) {
    const look = bookLook(item);
    assert.equal(bookLook(item), look);
    assert.ok(SHELF_CLOTH[item.shelf].includes(look.cloth));
    assert.ok(look.width >= 28 && look.width <= 64 && look.height >= 198 && look.height <= 250);
    assert.ok(shelfMark(item.id) >= 100 && shelfMark(item.id) <= 999);
  }
  const short = shown.articles.reduce((a, b) => (a.words < b.words ? a : b));
  const long = shown.articles.reduce((a, b) => (a.words > b.words ? a : b));
  assert.ok(bookLook(long).width > bookLook(short).width);
});

test("the shelf sorts, groups and filters books without losing any", () => {
  const books = shown.shelf("solforiz");
  for (const { key } of BOOK_SORTS) {
    const sorted = sortBooks(books, key);
    assert.deepEqual(sorted.map((item) => item.id).sort(), books.map((item) => item.id).sort());
    const runs = runsOf(sorted, key);
    assert.equal(runs.reduce((sum, run) => sum + run.books.length, 0), books.length);
    for (const run of runs) for (const item of run.books) assert.equal(groupOf(item, key).key, run.group.key);
  }
  const subjects = runsOf(sortBooks(books, "category"), "category");
  assert.equal(subjects.length, new Set(books.map((item) => item.category)).size, "by subject, each category stands together");
  for (const run of runsOf(sortBooks(books, "chronology"), "chronology")) assert.ok(run.books.length > 0);
  for (const key of BOOK_SORTS.map((option) => option.key)) {
    const labels = runsOf(sortBooks(books, key), key).map((run) => run.group.key);
    assert.equal(new Set(labels).size, labels.length, `${key}: each label appears once on the shelf`);
  }
  const titles = sortBooks(books, "title").map((item) => filingTitle(item.title));
  assert.deepEqual(titles, titles.slice().sort((a, b) => a.localeCompare(b, "en")), "titles are filed without a leading The");
  let library = setProgress(toggleBookmark(EMPTY_LIBRARY, books[0].id), books[1].id, 0.5);
  library = setProgress(library, books[2].id, 1);
  const count = (filter: (typeof BOOK_FILTERS)[number]["key"]) => books.filter((item) => passesFilter(bookState(library, item.id), filter)).length;
  assert.equal(count("all"), books.length);
  assert.equal(count("bookmarked"), 1);
  assert.equal(count("reading"), 1);
  assert.equal(count("finished"), 1);
});

test("the notebook exports marks as Markdown with ¶ numbers and the proposal marker", () => {
  const passages = readingPassages(sample);
  const target = passages.filter(markable)[1];
  const mark: EncyclopediaMark = { ...trimSelection(target, 0, 40)!, id: "m1", color: "gold", note: "Ask the bell-ringers.", at: 1 };
  const text = notebookMarkdown([{ summary: shown.summary(sample.id)!, marks: [mark], passages }], ALL);
  assert.match(text, /^# Notebook\n/u);
  assert.ok(text.includes(`## ${sample.title}`));
  assert.ok(text.includes(`> ${mark.quote}`));
  assert.ok(text.includes(`(¶${target.n})`));
  assert.ok(text.includes("Ask the bell-ringers."));
  assert.ok(text.includes("Working proposal"), "an unapproved article keeps its marker");
  assert.equal(notebookMarkdown([], APPROVED), "# Notebook\n");
});

test("an article opens as a book and switches between the book and the full page in place", () => {
  let state = reduceEncyclopedia(createEncyclopediaState(), { type: "open", page: { kind: "article", id: sample.id, section: -1, page: 0, mode: "book" } }, shown);
  assert.equal(state.page.kind === "article" && state.page.mode, "book");
  const full = reduceEncyclopedia(state, { type: "replace", page: { kind: "article", id: sample.id, section: -1, page: 0 } }, shown);
  assert.equal(full.page.kind === "article" && full.page.mode, undefined);
  assert.equal(full.back.length, 0, "changing how it reads is not a step in history");
  state = reduceEncyclopedia(state, { type: "replace", page: { kind: "article", id: sample.id, section: -1, page: 7, mode: "book" } }, shown);
  assert.equal(state.page.kind === "article" && state.page.page, 7);
  const hidden = reduceEncyclopedia(createEncyclopediaState(), { type: "open", page: { kind: "article", id: sample.id, section: -1, page: 0, mode: "book" } }, getEncyclopedia(APPROVED));
  assert.notEqual(hidden.page.kind, "article", "a book the policy hides does not open");
});

