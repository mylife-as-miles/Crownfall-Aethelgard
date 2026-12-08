// Encyclopedia suites: catalogue and canon, spoiler exposure, links and reachability, search,
// browsing history, the reader's library and paged reading.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { CHRONICLE_RECORDS } from "./content";
import { CHRONICLE_REGISTRY } from "./registry";
import { isCreatorApproved } from "./status";
import {
  APPROVED_CHUNK, ENCYCLOPEDIA_LOCKED, ENCYCLOPEDIA_SHELVES, createEncyclopediaCatalogue, getApprovedArticles, getEncyclopedia, linkTargets,
  loadEncyclopediaArticle, loadEncyclopediaCorpus, unlockEncyclopedia,
} from "./encyclopedia/catalogue";
import { ENCYCLOPEDIA_BUILD, ENCYCLOPEDIA_SUMMARIES } from "./encyclopedia/generated/catalogue";
import { ENCYCLOPEDIA_LINKS } from "./encyclopedia/generated/links";
import { categoryTitle, ENCYCLOPEDIA_COPY, SHELF_TITLES } from "./encyclopedia/interface";
import {
  createLibrarySession, EMPTY_LIBRARY, ENCYCLOPEDIA_LIBRARY_KEY, ENCYCLOPEDIA_RECENT_LIMIT, isBookmarked, loadLibrary, markRead, parseLibrary, saveLibrary, serializeLibrary, setProgress, toggleBookmark,
} from "./encyclopedia/library";
import { canGoBack, createEncyclopediaState, ENCYCLOPEDIA_HISTORY_LIMIT, reduceEncyclopedia } from "./encyclopedia/navigation";
import type { EncyclopediaEvent, EncyclopediaPage, EncyclopediaState } from "./encyclopedia/navigation";
import { createSearchIndex, searchTerms } from "./encyclopedia/search";
import { articleText, asciiFold, formatSpan, paginateArticle, screenPage } from "./encyclopedia/text";
import type { EncyclopediaArticle } from "./encyclopedia/types";

const ALL = Object.freeze({ showUnapproved: true });
const APPROVED = Object.freeze({ showUnapproved: false });
const shown = getEncyclopedia(ALL);
const approvedOnly = getEncyclopedia(APPROVED);
const corpus = await loadEncyclopediaCorpus(ALL);
const GENERATED = new URL("./encyclopedia/generated/", import.meta.url);

/** Ids the source manifest classes spoiler-adjacent: read from the drafts, never from the bundle. */
function withheldIds(): string[] {
  const manifest = readFileSync(new URL("../../docs/chronicles/encyclopedia-drafts/_meta/manifest.psv", import.meta.url), "utf8");
  return manifest.split("\n").filter((line) => line && !line.startsWith("#")).map((line) => line.split("|")).filter((f) => f[7] === "adjacent").map((f) => f[0]);
}

test("the encyclopedia holds the approved records with their own strings, always shown", () => {
  const approved = getApprovedArticles();
  assert.equal(approved.length, CHRONICLE_RECORDS.length);
  for (const record of CHRONICLE_RECORDS) {
    const article = approved.find((item) => item.id === record.id)!;
    const entry = CHRONICLE_REGISTRY.all.find((item) => item.id === record.id)!;
    assert.equal(article.canonStatus, "approved");
    assert.equal(article.title, record.title);
    assert.equal(article.summary, record.body);
    assert.equal(article.lead[0].t === "p" && article.lead[0].c[0], entry.body, "the record body is the registry's string");
    assert.equal(article.chunk, APPROVED_CHUNK);
    assert.ok(approvedOnly.visible(record.id) && shown.visible(record.id));
  }
  assert.deepEqual(approvedOnly.articles.map((item) => item.id), CHRONICLE_RECORDS.map((record) => record.id), "with the switch off only approved records show");
});

test("every bundled proposal is agent-written and none shadows an approved id", () => {
  const registryIds = new Set(CHRONICLE_REGISTRY.all.map((entry) => entry.id));
  assert.equal(ENCYCLOPEDIA_SUMMARIES.length, ENCYCLOPEDIA_BUILD.articles);
  assert.ok(ENCYCLOPEDIA_SUMMARIES.length >= 200, "the corpus is bundled");
  for (const item of ENCYCLOPEDIA_SUMMARIES) {
    assert.ok(!isCreatorApproved(item.canonStatus), `${item.id} carries a creator-granted status`);
    assert.ok(!registryIds.has(item.id), `${item.id} shadows an approved record`);
    assert.equal(item.spoiler, "public");
    assert.ok(!approvedOnly.visible(item.id), `${item.id} shows with the switch off`);
    assert.ok(shown.visible(item.id));
  }
  assert.throws(() => createEncyclopediaCatalogue(getApprovedArticles(), [getApprovedArticles()[0]], {}), /appears twice/);
});

/** The gated modules: the only generated files that may name the Year 12 articles. */
const GATED = new Set(["restricted.ts", "chunk-restricted.ts"]);

test("gated articles leave no trace in the modules loaded by default: no id, title, link, related entry or backlink", () => {
  const withheld = withheldIds();
  assert.ok(withheld.length > 0, "the manifest classes some articles adjacent");
  assert.equal(ENCYCLOPEDIA_BUILD.withheld, withheld.length);
  const titles = readFileSync(new URL("../../docs/chronicles/encyclopedia-drafts/_meta/manifest.psv", import.meta.url), "utf8")
    .split("\n").map((line) => line.split("|")).filter((f) => withheld.includes(f[0])).map((f) => f[1]);
  const names = readdirSync(GENERATED);
  assert.deepEqual(names.filter((name) => GATED.has(name)).sort(), [...GATED].sort(), "the gated articles have modules of their own");
  for (const name of names.filter((item) => !GATED.has(item))) {
    const text = readFileSync(new URL(name, GENERATED), "utf8");
    for (const id of withheld) assert.ok(!text.includes(`\\"${id}\\"`) && !text.includes(`"${id}"`), `${name} names withheld article ${id}`);
    // A title may be named in running text (the films do), but never as a link or an entry title.
    for (const title of titles) assert.ok(!text.includes(`\\"title\\":\\"${title}\\"`), `${name} carries the withheld title ${title}`);
  }
  for (const id of withheld) {
    assert.equal(shown.summary(id), undefined);
    assert.equal(shown.backlinks(id).length, 0);
  }
  const search = createSearchIndex(corpus.map((a) => ({ id: a.id, title: a.title, headings: a.headings, summary: a.summary, text: articleText(a) })));
  for (const hit of search.search("Stanhyrst", { limit: 500 })) assert.ok(!withheld.includes(hit.id));
});

test("the catalogue also refuses accidentally supplied adjacent summaries", () => {
  const [source] = ENCYCLOPEDIA_SUMMARIES;
  const adjacent = { ...source, id: "hidden-test-record", spoiler: "adjacent" as const };
  const approved = getApprovedArticles();
  const visible = createEncyclopediaCatalogue(approved, [adjacent], { [adjacent.id]: [approved[0].id] })(ALL);
  assert.equal(visible.summary(adjacent.id), undefined);
  assert.equal(visible.articles.length, approved.length);
  assert.ok(visible.backlinks(approved[0].id).every((item) => item.id !== adjacent.id));
});

test("the public overview does not repeat the withheld account's opening paragraph", () => {
  const source = readFileSync(new URL("../../docs/chronicles/encyclopedia-drafts/aethelgard/aeth-fall-on-the-capital.md", import.meta.url), "utf8");
  const account = source.split("## The public record\n\n")[1].split("\n\n")[0];
  assert.ok(account.length > 100);
  const overview = corpus.find((article) => article.id === "aeth-overview")!;
  assert.ok(!articleText(overview).includes(account));
});

test("links, related reading and sources resolve to visible articles; backlinks agree with them", () => {
  const ids = new Set(shown.articles.map((item) => item.id));
  for (const article of corpus) {
    const targets = linkTargets([...article.lead, ...article.sections.flatMap((s) => s.blocks)]);
    for (const id of [...targets, ...article.related, ...article.sourceIds]) assert.ok(ids.has(id), `${article.id} points at ${id}`);
    for (const id of targets) if (id !== article.id) assert.ok(shown.backlinks(id).some((item) => item.id === article.id), `${id} lists ${article.id} as a backlink`);
    for (const id of article.sourceIds) assert.ok(id.startsWith("src-") && shown.summary(id)!.shelf === "sources", `${article.id} cites ${id} as a source`);
    assert.deepEqual([...new Set(targets)].filter((id) => !article.related.includes(id) && !article.sourceIds.includes(id) && id !== article.id).sort(),
      [...(ENCYCLOPEDIA_LINKS[article.id] ?? [])].filter((id) => id !== article.id).sort(), `${article.id}'s link table matches its text`);
  }
});

test("every article is reachable from a shelf portal, and none is orphaned", () => {
  const reached = new Set<string>();
  for (const shelf of shown.shelves()) for (const group of shown.categories(shelf)) for (const item of group.articles) {
    assert.equal(item.shelf, shelf, `${item.id} is filed on its own shelf`);
    assert.equal(item.category, group.category, `${item.id} is filed in its own category`);
    reached.add(item.id);
  }
  assert.equal(reached.size, shown.articles.length);
  assert.deepEqual(shown.shelves(), ENCYCLOPEDIA_SHELVES);
  for (const item of ENCYCLOPEDIA_SUMMARIES) assert.ok(shown.backlinks(item.id).length > 0, `${item.id} has no backlink`);
  for (const shelf of ENCYCLOPEDIA_SHELVES) assert.ok(SHELF_TITLES[shelf]);
  for (const item of shown.articles) assert.ok(categoryTitle(item.category).length > 1);
});

test("chronology spans are well formed and end by Year 33", () => {
  for (const item of shown.articles) for (const span of item.timeline) {
    assert.ok(Number.isInteger(span.from), item.id);
    if (span.to !== undefined) assert.ok(span.to >= span.from, `${item.id} span runs backwards`);
    assert.ok((span.to ?? span.from) <= 33, `${item.id} runs past Year 33`);
  }
  for (const item of shown.articles) for (const id of item.eventIds) assert.ok(["year-0", "years-1-12", "year-19", "year-33"].includes(id), `${item.id}: ${id}`);
  assert.ok(shown.around(19).some((item) => item.id === "year-19"));
  assert.equal(formatSpan({ from: -310, to: -296 }), "310–296 BF");
  assert.equal(formatSpan({ from: 13, to: 18 }), "Years 13–18");
  assert.equal(formatSpan({ from: 0 }), "Year 0");
});

test("articles load on demand, and hidden ones never load", async () => {
  const id = ENCYCLOPEDIA_SUMMARIES[0].id;
  const article = await loadEncyclopediaArticle(id, ALL);
  assert.ok(article && article.sections.length > 0 && article.title === ENCYCLOPEDIA_SUMMARIES[0].title);
  assert.equal(await loadEncyclopediaArticle(id, APPROVED), undefined);
  assert.equal(await loadEncyclopediaArticle("no-such-article", ALL), undefined);
  assert.equal((await loadEncyclopediaArticle("korvenia", APPROVED))?.summary, CHRONICLE_RECORDS[0].body);
  for (const item of corpus) assert.ok(item.lead.length + item.sections.length > 0, `${item.id} has text`);
});

test("search finds names, accented words, contents and prefixes, and respects its filter", () => {
  const docs = corpus.map((a) => ({ id: a.id, title: a.title, headings: a.headings, summary: a.summary, text: articleText(a) }));
  const index = createSearchIndex(docs);
  assert.equal(index.search("Vane")[0].id, "shared-vane");
  assert.equal(index.search("house ombreval")[0].id, "korv-house-ombreval");
  assert.ok(index.search("wael tafel").length > 0, "accents fold: Wæl-Tafel");
  assert.deepEqual(searchTerms("Wæl-Tafel Ikhuur"), ["wael", "tafel", "ikhuur"]);
  const prefix = index.search("Korv");
  assert.ok(prefix.length > 0 && prefix.slice(0, 4).every((hit) => hit.id.startsWith("korv")), "a prefix finds Korvenia as it is typed");
  const both = index.search("navigators mirage");
  assert.ok(both.length > 0);
  for (const hit of both) { const text = docs.find((d) => d.id === hit.id)!; assert.ok(/mirage/iu.test(`${text.title} ${text.summary} ${text.text} ${text.headings.join(" ")}`)); }
  assert.deepEqual(index.search(""), []);
  assert.deepEqual(index.search("zzqxv"), []);
  const kwind = index.search("board", { accept: (id) => id.startsWith("kwind-") });
  assert.ok(kwind.length > 0 && kwind.every((hit) => hit.id.startsWith("kwind-")));
  assert.ok(index.search("Vane", { limit: 3 }).length <= 3);
  for (const hit of index.search("ward-bells")) assert.ok(hit.excerpt.length > 0);
});

test("browsing history: go, back, forward, in-place moves and close", () => {
  const step = (state: EncyclopediaState, ...events: EncyclopediaEvent[]) => events.reduce((s, e) => reduceEncyclopedia(s, e, shown), state);
  const portal: EncyclopediaPage = { kind: "portal", shelf: "korvenia" };
  const article = (id: string): EncyclopediaPage => ({ kind: "article", id, section: -1, page: 0 });
  let s = step(createEncyclopediaState(), { type: "open", page: portal });
  assert.ok(s.open && s.page.kind === "portal" && !canGoBack(s));
  const before = s;
  assert.equal(step(s, { type: "go", page: portal }), before, "going where you are changes nothing");
  assert.equal(step(s, { type: "go", page: article("no-such") }), before, "unknown articles are refused");
  s = step(s, { type: "go", page: article("korv-carillon") }, { type: "go", page: article("korv-house-ombreval") });
  assert.equal(s.back.length, 2);
  s = step(s, { type: "replace", page: { kind: "article", id: "korv-house-ombreval", section: 2, page: 3 } });
  assert.equal(s.back.length, 2, "moving within an article adds no history");
  assert.equal(step(s, { type: "replace", page: article("korv-carillon") }), s, "replace cannot switch articles");
  s = step(s, { type: "back" });
  assert.ok(s.page.kind === "article" && s.page.id === "korv-carillon" && s.forward.length === 1);
  s = step(s, { type: "forward" });
  assert.ok(s.page.kind === "article" && s.page.id === "korv-house-ombreval" && s.page.section === 2, "forward returns to the same place");
  s = step(s, { type: "back" }, { type: "back" }, { type: "back" });
  assert.equal(s.open, false, "Back from the first page closes the encyclopedia");
  assert.equal(step(createEncyclopediaState(), { type: "back" }).open, false);
  let long = step(createEncyclopediaState(), { type: "open" });
  for (const item of shown.articles.slice(0, ENCYCLOPEDIA_HISTORY_LIMIT + 10)) long = step(long, { type: "go", page: article(item.id) });
  assert.equal(long.back.length, ENCYCLOPEDIA_HISTORY_LIMIT);
  // A proposal opened in a draft build is refused under the approved-only policy.
  assert.equal(reduceEncyclopedia(createEncyclopediaState(), { type: "open", page: article("korv-carillon") }, approvedOnly).page.kind, "portal");
  let search = step(createEncyclopediaState(), { type: "open" }, { type: "go", page: { kind: "search", query: "" } });
  search = step(search, { type: "replace", page: { kind: "search", query: "vane" } });
  assert.ok(search.page.kind === "search" && search.page.query === "vane" && search.back.length === 1);
});

test("the library keeps bookmarks, reads and recent articles, and survives bad storage", () => {
  let library = toggleBookmark(EMPTY_LIBRARY, "shared-vane");
  assert.ok(isBookmarked(library, "shared-vane"));
  assert.ok(!isBookmarked(toggleBookmark(library, "shared-vane"), "shared-vane"));
  assert.equal(toggleBookmark(library, "Not An Id"), library);
  for (let i = 0; i < ENCYCLOPEDIA_RECENT_LIMIT + 4; i++) library = markRead(library, `article-${i}`, 1000 + i);
  assert.equal(library.recent.length, ENCYCLOPEDIA_RECENT_LIMIT);
  assert.equal(library.recent[0], `article-${ENCYCLOPEDIA_RECENT_LIMIT + 3}`);
  library = markRead(library, "article-5", 5000);
  assert.equal(library.recent[0], "article-5");
  assert.equal(library.read["article-5"], 5000);
  assert.deepEqual(parseLibrary(serializeLibrary(library)), library);
  for (const bad of ["", "nope", "[]", "null", '{"bookmarks":[1,"Bad Id","ok-id"],"read":{"x":-1,"y":"z","ok-id":3}}']) {
    const parsed = parseLibrary(bad);
    assert.ok(parsed.bookmarks.every((id) => id === "ok-id") && Object.keys(parsed.read).every((id) => id === "ok-id"), bad);
  }
  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
  assert.ok(saveLibrary(storage, library));
  assert.ok(store.has(ENCYCLOPEDIA_LIBRARY_KEY));
  assert.deepEqual(loadLibrary(storage), library);
  const refusing = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.equal(saveLibrary(refusing, library), false);
  assert.equal(loadLibrary(refusing), EMPTY_LIBRARY);
  assert.equal(loadLibrary(null), EMPTY_LIBRARY);
});

test("paged reading keeps every page short, printable on Quest, and its links on the page", () => {
  const budget = 760;
  let pages = 0;
  for (const article of corpus) {
    const reading = paginateArticle(article as EncyclopediaArticle, budget, ENCYCLOPEDIA_COPY.overview);
    assert.ok(reading.length > 0, `${article.id} has pages`);
    pages += reading.length;
    for (const page of reading) {
      assert.ok(page.text.length <= budget && asciiFold(page.text).length <= budget, `${article.id} page over budget`);
      assert.ok(page.part < page.parts);
      for (const link of page.links) assert.ok(page.text.includes(link.text) && shown.visible(link.id));
      assert.match(asciiFold(page.text), /^[\x20-\x7e\n]*$/u);
    }
    const sections = new Set(reading.map((page) => page.section));
    for (let i = 0; i < article.sections.length; i++) if (article.sections[i].blocks.length) assert.ok(sections.has(i), `${article.id} section ${i} has a page`);
  }
  assert.ok(pages > corpus.length * 4);
  assert.equal(asciiFold("Wæl-Tafel — þone “ban” · Échiquier"), 'Wael-Tafel - thone "ban" / Echiquier');
});

test("the Year 12 articles open only after the Prologue, and only as proposals with their marker", async () => {
  const gated = withheldIds();
  const OPEN = Object.freeze({ prologue: true });
  // Nothing outside the catalogue's gate imports the gated modules.
  const sources = [
    ...readdirSync(new URL("./encyclopedia/", import.meta.url)).filter((name) => name.endsWith(".ts")).map((name) => new URL(`./encyclopedia/${name}`, import.meta.url)),
    ...readdirSync(GENERATED).filter((name) => !GATED.has(name)).map((name) => new URL(name, GENERATED)),
  ];
  for (const url of sources) {
    const text = readFileSync(url, "utf8");
    const imports = [...text.matchAll(/(?:import|from)\s*\(?\s*["'][^"']*generated\/(?:chunk-)?restricted["']/gu)].map((m) => m[0]);
    if (url.pathname.endsWith("/encyclopedia/catalogue.ts")) assert.ok(imports.every((item) => item.startsWith("import(")), "catalogue.ts loads them only on demand");
    else assert.deepEqual(imports, [], `${url.pathname} imports a gated module`);
  }
  assert.equal(await unlockEncyclopedia(ENCYCLOPEDIA_LOCKED), false, "without the Prologue nothing loads");
  for (const id of gated) assert.equal(getEncyclopedia(ALL, OPEN).summary(id), undefined, "nothing shows before the gated module has loaded");
  assert.equal(await loadEncyclopediaArticle(gated[0], ALL), undefined, "the text is refused without the Prologue");
  const approvedCorpus = await loadEncyclopediaCorpus(APPROVED, OPEN);
  assert.deepEqual(approvedCorpus.map((item) => item.id), getApprovedArticles().map((item) => item.id));
  assert.ok(gated.every((id) => !getEncyclopedia(ALL, OPEN).visible(id)), "approved-only search never fetches the gated catalogue");
  assert.equal(await unlockEncyclopedia(OPEN), true);
  const open = getEncyclopedia(ALL, OPEN);
  assert.equal(getEncyclopedia(ALL, OPEN), open, "the same catalogue for the same policy and access");
  assert.equal(getEncyclopedia(ALL), shown, "a reader without the Prologue keeps the public catalogue");
  for (const id of gated) {
    const item = open.summary(id)!;
    assert.ok(item, `${id} opens after the Prologue`);
    assert.equal(item.spoiler, "adjacent");
    assert.equal(item.chunk, "restricted");
    assert.ok(!isCreatorApproved(item.canonStatus), `${id} stays a proposal`);
    assert.equal(getEncyclopedia(APPROVED, OPEN).summary(id), undefined, `${id} is hidden with the switch off`);
    assert.equal(shown.summary(id), undefined);
    const mentions = open.backlinks(id);
    assert.ok(mentions.length > 0, `${id} lists the articles that mention it`);
    assert.ok(mentions.some((from) => shown.visible(from.id) && open.related(from.id).some((related) => related.id === id)),
      `${id} has a forward connection from a public article after the Prologue`);
    assert.ok(mentions.every((from) => !shown.related(from.id).some((related) => related.id === id)),
      `${id} has no forward connection before the Prologue`);
    assert.ok(open.shelf(item.shelf).includes(item), `${id} stands on its shelf`);
  }
  assert.equal(open.articles.length, shown.articles.length + gated.length);
  const unlocked = await loadEncyclopediaCorpus(ALL, OPEN);
  assert.equal(unlocked.length, open.articles.length);
  for (const article of unlocked.filter((item) => gated.includes(item.id))) {
    for (const id of [...linkTargets([...article.lead, ...article.sections.flatMap((section) => section.blocks)]), ...article.related, ...article.sourceIds]) {
      assert.ok(open.visible(id), `${article.id} points at ${id}, which the unlocked catalogue shows`);
    }
  }
  const search = createSearchIndex(unlocked.map((a) => ({ id: a.id, title: a.title, headings: a.headings, summary: a.summary, text: articleText(a) })));
  assert.ok(search.search("Stanhyrst", { limit: 500 }).some((hit) => gated.includes(hit.id)), "search finds them once unlocked");
});

test("matching body words add to title weight without replacing it", () => {
  const doc = { id: "test-ledger", title: "Harbour Ledger", headings: [], summary: "A register.", text: "" };
  const quick = createSearchIndex([doc]).search("ledger ")[0];
  const full = createSearchIndex([{ ...doc, text: "ledger ".repeat(60) }]).search("ledger ")[0];
  assert.equal(full.field, "title");
  assert.equal(full.score - quick.score, 6);
});

test("a partial word finds titles past the old dictionary cutoff", () => {
  const doc = (id: string, title: string) => ({ id, title, headings: [], summary: "A register.", text: "" });
  const documents = Array.from({ length: 90 }, (_, index) => doc(String(index), "scar" + String(index).padStart(3, "0")));
  const index = createSearchIndex([...documents, doc("target", "Scarwood")]);
  const picks = index.search("scar", { accept: (id) => id === "target" });
  assert.equal(picks[0]?.field, "title");
  assert.deepEqual(index.search("scar "), []);
});

test("a search excerpt is centered on the original accented text", () => {
  const text = "æ ".repeat(100) + "an entry at Wæl-Tafel " + "more words ".repeat(20);
  const index = createSearchIndex([{ id: "entry", title: "An entry", headings: [], summary: "", text }]);
  assert.match(index.search("wael ")[0].excerpt, /Wæl-Tafel/u);
});

test("an earlier reader saves its progress without reverting a newer bookmark", () => {
  let raw: string | null = null;
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => { raw = value; },
  };
  const first = createLibrarySession(() => storage);
  const second = createLibrarySession(() => storage);
  first.refresh();
  second.update((library) => toggleBookmark(library, "shared-vane"));
  first.update((library) => setProgress(library, "korvenia", 0.5));
  assert.deepEqual(second.refresh().bookmarks, ["shared-vane"]);
  assert.equal(second.refresh().progress.korvenia, 0.5);
  first.update((library) => toggleBookmark(library, "shared-vane"));
  second.update((library) => markRead(library, "shared-vane", 42));
  assert.deepEqual(first.refresh().bookmarks, []);
  assert.equal(first.refresh().read["shared-vane"], 42);
});

test("readable storage with failed writes retains the session's edits", () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  const session = createLibrarySession(() => storage);
  session.update((library) => toggleBookmark(library, "solforiz"));
  session.update((library) => setProgress(library, "korvenia", 0.25));
  assert.deepEqual(session.refresh().bookmarks, ["solforiz"]);
  assert.equal(session.refresh().progress.korvenia, 0.25);
});

test("a long sentence fits the Quest budget after accents and ligatures fold", () => {
  const sentence = "Æthel Mark ".repeat(28).trim() + ".";
  const article = { title: "Setting", lead: [{ t: "p" as const, c: [sentence] }], sections: [] };
  const pages = paginateArticle(article, 60);
  assert.ok(pages.length > 4);
  assert.equal(pages.map((page) => page.text).join(" "), sentence);
  for (const page of pages) assert.ok(asciiFold(page.text).length <= 60);
});

test("a partial last screen is reachable and the next turn stops at its end", () => {
  const height = 500;
  const at = (top: number, total: number) => screenPage(top, total + height, height);
  assert.equal(at(440, 460).page, 1);
  assert.equal(at(460, 460).page, 2);
  assert.equal(at(830, 850).page, 1);
  assert.equal(at(850, 850).page, 2);
  assert.equal(at(0, 0).pages, 1);
});
