// The encyclopedia's catalogue: every article both platforms may show, with indexes for
// shelves, categories, links and backlinks (docs/chronicles/ENCYCLOPEDIA.md).
//
// One canon. The approved Chronicles records are articles here too, taken from the registry
// with the very same strings, and they always show. The generated proposals carry an
// agent-written status, so they show only while the content policy shows unapproved words,
// each beside its marker. With the switch off the encyclopedia holds the approved records alone.
// The proposals are not entered in the registry's own proposal list: that list feeds the
// exhibits' fixed controls on both platforms (ARCHITECTURE.md §4.1), and 227 long articles
// would swamp them. The build validates every proposal with the registry's own validator.
//
// Text loads on demand by chunk; the catalogue itself holds no article text beyond summaries.
//
// The articles that give the public record of Year 12 are gated on the story: they load, from
// modules of their own, only once the reader has watched the Prologue (EncyclopediaAccess). Until
// then nothing about them is in memory, and the public modules never name them.
import { CHRONICLE_EXHIBITS, CHRONICLE_RECORDS } from "../content";
import { CHRONICLE_REGISTRY } from "../registry";
import { isStatusVisible } from "../status";
import type { ContentPolicy } from "../status";
import type { ChronicleNationId, ChronicleRecord } from "../types";
import { ENCYCLOPEDIA_SUMMARIES } from "./generated/catalogue";
import { ENCYCLOPEDIA_LINKS } from "./generated/links";
import type {
  EncyclopediaArticle, EncyclopediaBlock, EncyclopediaChunk, EncyclopediaInline, EncyclopediaShelf, EncyclopediaSpan, EncyclopediaSummary,
} from "./types";

export const ENCYCLOPEDIA_SHELVES: readonly EncyclopediaShelf[] = Object.freeze(["aethelgard", "korvenia", "solforiz", "kwind-09", "shared", "sources"] as const);

/** The chunk that holds the approved records' text: always in memory. */
export const APPROVED_CHUNK = "approved";

// ---------------------------------------------------------------- approved records as articles
const APPROVED_RELATED: Readonly<Record<string, readonly string[]>> = Object.freeze({
  korvenia: ["korv-overview"], solforiz: ["solf-overview"], aethelgard: ["aeth-overview"], "kwind-09": ["kwind-overview"],
  "year-0": ["shared-crownfall", "shared-sovereign-crown", "shared-crown-shards"],
  "years-1-12": ["shared-scavenger-wars", "shared-the-gleaning", "shared-thin-year"],
  "year-19": ["shared-concord-of-cinders", "shared-articles-of-the-concord", "shared-vane"],
  "year-33": ["shared-failing-truce", "shared-unstable-shards", "shared-generation-without-the-old-order"],
  "why-representatives": ["shared-kings-gambit", "shared-claim-muster-judgment", "shared-what-the-board-is-owed"],
  "the-muster": ["shared-claim-muster-judgment", "aeth-national-muster", "shared-kings-gambit"],
  "law-of-the-pawn": ["shared-kings-gambit", "shared-origins-of-the-gambit"],
});
const APPROVED_SPANS: Readonly<Record<string, EncyclopediaSpan>> = Object.freeze({
  "year-0": { from: 0 }, "years-1-12": { from: 1, to: 12 }, "year-19": { from: 19 }, "year-33": { from: 33 },
});

function approvedArticle(record: ChronicleRecord): EncyclopediaArticle {
  // The registry's entry carries the record's own string objects.
  const entry = CHRONICLE_REGISTRY.all.find((item) => item.id === record.id);
  if (!entry) throw new Error(`Chronicles encyclopedia: approved record ${record.id} is not in the registry`);
  const exhibit = CHRONICLE_EXHIBITS.find((item) => item.id === record.exhibit);
  const span = APPROVED_SPANS[record.id];
  const nation = record.nation;
  return Object.freeze({
    id: entry.id, title: entry.title, scope: nation ?? "cross-kingdom", shelf: (nation ?? "shared") as EncyclopediaShelf,
    ...(nation ? { nation } : {}),
    collection: entry.collection, category: "records", subcategory: exhibit ? exhibit.id : record.exhibit,
    canonStatus: entry.canonStatus, label: record.label, spoiler: "public" as const,
    eventIds: span ? [record.id] : [], timeline: span ? [span] : [],
    related: APPROVED_RELATED[record.id] ?? [], sourceIds: [],
    summary: entry.body, headings: [], words: entry.body.split(/\s+/u).length, chunk: APPROVED_CHUNK,
    lead: [{ t: "p", c: [entry.body] } as EncyclopediaBlock], sections: [],
  });
}
const APPROVED_ARTICLES: readonly EncyclopediaArticle[] = Object.freeze(CHRONICLE_RECORDS.map(approvedArticle));

// ---------------------------------------------------------------- story access
/** What the reader's story progress opens. The Prologue tells the public record of Year 12. */
export interface EncyclopediaAccess {
  readonly prologue: boolean;
}
export const ENCYCLOPEDIA_LOCKED: EncyclopediaAccess = Object.freeze({ prologue: false });
const PROLOGUE_WATCHED: EncyclopediaAccess = Object.freeze({ prologue: true });
/** The access a reader's story gives: the same object for the same answer, so callers can compare. */
export const encyclopediaAccess = (prologueWatched: boolean): EncyclopediaAccess => (prologueWatched === true ? PROLOGUE_WATCHED : ENCYCLOPEDIA_LOCKED);

/** The gated articles, as their module gives them. */
export interface EncyclopediaRestricted {
  readonly summaries: readonly EncyclopediaSummary[];
  readonly links: Readonly<Record<string, readonly string[]>>;
  /** For each gated article, the public articles that mention it. */
  readonly mentions: Readonly<Record<string, readonly string[]>>;
}

// ---------------------------------------------------------------- the catalogue
export interface EncyclopediaCatalogue {
  /** Every article the policy shows: approved records first, then proposals, in source order. */
  readonly articles: readonly EncyclopediaSummary[];
  summary(id: string): EncyclopediaSummary | undefined;
  /** True when the policy shows this article. */
  visible(id: string): boolean;
  shelf(shelf: EncyclopediaShelf): readonly EncyclopediaSummary[];
  /** The shelf's categories, in first-appearance order, each with its visible articles. */
  categories(shelf: EncyclopediaShelf): readonly { readonly category: string; readonly articles: readonly EncyclopediaSummary[] }[];
  /** The shelves with something to show. */
  shelves(): readonly EncyclopediaShelf[];
  /** Visible articles that link to, relate to or cite this one, title order. */
  backlinks(id: string): readonly EncyclopediaSummary[];
  /** Visible curated neighbours of an article, in its own order. */
  related(id: string): readonly EncyclopediaSummary[];
  /** The in-world sources an article cites, visible ones only. */
  sources(id: string): readonly EncyclopediaSummary[];
  /** Visible articles whose timeline touches a year, earliest first. */
  around(year: number): readonly EncyclopediaSummary[];
}

/** Every inline link target in a block list. */
export function linkTargets(blocks: readonly EncyclopediaBlock[]): string[] {
  const out: string[] = [];
  const walk = (pieces: readonly EncyclopediaInline[]) => { for (const piece of pieces) if (typeof piece !== "string" && piece.k === "link") out.push(piece.id); };
  for (const block of blocks) {
    if (block.t === "list") block.items.forEach(walk);
    else if (block.t === "table") { block.head.forEach(walk); block.rows.forEach((row) => row.forEach(walk)); }
    else walk(block.c);
  }
  return out;
}

const byTitle = (a: EncyclopediaSummary, b: EncyclopediaSummary) => a.title.localeCompare(b.title);

/**
 * Builds the catalogue over approved articles and proposal summaries. `links` gives each
 * article's outgoing body links (from the build; text need not be loaded to know backlinks).
 */
export function createEncyclopediaCatalogue(
  approved: readonly EncyclopediaSummary[], proposals: readonly EncyclopediaSummary[],
  publicLinks: Readonly<Record<string, readonly string[]>>, restricted?: EncyclopediaRestricted,
): (policy: ContentPolicy) => EncyclopediaCatalogue {
  const all = approved.concat(
    proposals.filter((item) => item.spoiler === "public"),
    restricted ? restricted.summaries.filter((item) => item.spoiler === "adjacent") : [],
  );
  const links: Readonly<Record<string, readonly string[]>> = restricted ? { ...publicLinks, ...restricted.links } : publicLinks;
  const ids = new Set<string>();
  for (const item of all) {
    if (ids.has(item.id)) throw new Error(`Chronicles encyclopedia: article id "${item.id}" appears twice`);
    ids.add(item.id);
  }
  const build = (policy: ContentPolicy): EncyclopediaCatalogue => {
    const articles = Object.freeze(all.filter((item) => isStatusVisible(item.canonStatus, policy)));
    const byId = new Map(articles.map((item) => [item.id, item]));
    const visible = (id: string) => byId.has(id);
    const shelves = new Map<EncyclopediaShelf, EncyclopediaSummary[]>();
    for (const item of articles) {
      const list = shelves.get(item.shelf) ?? [];
      list.push(item);
      shelves.set(item.shelf, list);
    }
    const categories = new Map<EncyclopediaShelf, { category: string; articles: EncyclopediaSummary[] }[]>();
    for (const [shelf, list] of shelves) {
      const groups: { category: string; articles: EncyclopediaSummary[] }[] = [];
      for (const item of list) {
        let group = groups.find((g) => g.category === item.category);
        if (!group) { group = { category: item.category, articles: [] }; groups.push(group); }
        group.articles.push(item);
      }
      categories.set(shelf, groups);
    }
    const back = new Map<string, Set<string>>();
    const note = (from: string, to: string) => {
      if (from === to || !visible(to)) return;
      const set = back.get(to) ?? new Set<string>();
      set.add(from);
      back.set(to, set);
    };
    for (const item of articles) {
      for (const to of item.related) note(item.id, to);
      for (const to of item.sourceIds) note(item.id, to);
      for (const to of links[item.id] ?? []) note(item.id, to);
    }
    const unlockedRelated = new Map<string, string[]>();
    for (const [to, froms] of Object.entries(restricted?.mentions ?? {})) {
      if (!visible(to)) continue;
      for (const from of froms) {
        if (!visible(from) || from === to) continue;
        note(from, to);
        const list = unlockedRelated.get(from) ?? [];
        list.push(to);
        unlockedRelated.set(from, list);
      }
    }
    const pick = (list: readonly string[]) => Object.freeze(list.filter(visible).map((id) => byId.get(id)!));
    const EMPTY: readonly EncyclopediaSummary[] = Object.freeze([]);
    return Object.freeze({
      articles,
      summary: (id: string) => byId.get(id),
      visible,
      shelf: (shelf: EncyclopediaShelf) => shelves.get(shelf) ?? EMPTY,
      categories: (shelf: EncyclopediaShelf) => categories.get(shelf) ?? [],
      shelves: () => ENCYCLOPEDIA_SHELVES.filter((shelf) => (shelves.get(shelf) ?? []).length > 0),
      backlinks: (id: string) => Object.freeze([...(back.get(id) ?? [])].map((from) => byId.get(from)!).sort(byTitle)),
      related: (id: string) => pick([...new Set([...(byId.get(id)?.related ?? []), ...(unlockedRelated.get(id) ?? [])])]),
      sources: (id: string) => pick(byId.get(id)?.sourceIds ?? []),
      around: (year: number) => Object.freeze(articles.filter((item) => item.timeline.some((span) => span.from <= year && (span.to ?? span.from) >= year))
        .sort((a, b) => Math.min(...a.timeline.map((s) => s.from)) - Math.min(...b.timeline.map((s) => s.from)) || byTitle(a, b))),
    });
  };
  const shown = build(Object.freeze({ showUnapproved: true }));
  const approvedOnly = build(Object.freeze({ showUnapproved: false }));
  // A missing or malformed policy shows only creator-approved words, as the registry does.
  return (policy: ContentPolicy) => (policy && policy.showUnapproved === true ? shown : approvedOnly);
}

// ---------------------------------------------------------------- the shared catalogue and its text

const catalogueFor = createEncyclopediaCatalogue(APPROVED_ARTICLES, ENCYCLOPEDIA_SUMMARIES, ENCYCLOPEDIA_LINKS);
let unlockedFor: ((policy: ContentPolicy) => EncyclopediaCatalogue) | null = null;
let unlocking: Promise<void> | null = null;

/**
 * The catalogue both platforms read, under a content policy and the reader's story access. The
 * same object for the same policy and access. The gated articles join once the reader has watched
 * the Prologue and `unlockEncyclopedia` has loaded them; before that the catalogue is the public one.
 */
export function getEncyclopedia(policy: ContentPolicy, access: EncyclopediaAccess = ENCYCLOPEDIA_LOCKED): EncyclopediaCatalogue {
  return policy?.showUnapproved === true && access?.prologue === true && unlockedFor ? unlockedFor(policy) : catalogueFor(policy);
}

/**
 * Loads the gated articles when the reader's access opens them. Resolves true when they are
 * available to `getEncyclopedia`, false when the access does not open them. Safe to call often.
 */
export function unlockEncyclopedia(access: EncyclopediaAccess): Promise<boolean> {
  if (!access || access.prologue !== true) return Promise.resolve(false);
  if (unlockedFor) return Promise.resolve(true);
  unlocking ??= import("./generated/restricted").then((module) => {
    unlockedFor = createEncyclopediaCatalogue(APPROVED_ARTICLES, ENCYCLOPEDIA_SUMMARIES, ENCYCLOPEDIA_LINKS, module.ENCYCLOPEDIA_RESTRICTED);
  });
  unlocking.catch(() => { unlocking = null; });
  return unlocking.then(() => true);
}

/** The approved records as articles, for tests and the sync check. */
export function getApprovedArticles(): readonly EncyclopediaArticle[] {
  return APPROVED_ARTICLES;
}

// Each chunk is its own module, so bundlers split it out and load it on first use.
const CHUNK_LOADERS: Readonly<Record<string, () => Promise<{ ENCYCLOPEDIA_CHUNK: EncyclopediaChunk }>>> = Object.freeze({
  aethelgard: () => import("./generated/chunk-aethelgard"),
  korvenia: () => import("./generated/chunk-korvenia"),
  solforiz: () => import("./generated/chunk-solforiz"),
  "kwind-09": () => import("./generated/chunk-kwind-09"),
  shared: () => import("./generated/chunk-shared"),
  sources: () => import("./generated/chunk-sources"),
  restricted: () => import("./generated/chunk-restricted"),
});
const loadedChunks = new Map<string, Promise<ReadonlyMap<string, Pick<EncyclopediaArticle, "lead" | "sections">>>>();

function loadChunk(chunk: string): Promise<ReadonlyMap<string, Pick<EncyclopediaArticle, "lead" | "sections">>> {
  let pending = loadedChunks.get(chunk);
  if (!pending) {
    const loader = CHUNK_LOADERS[chunk];
    pending = loader
      ? loader().then((module) => new Map(module.ENCYCLOPEDIA_CHUNK.articles.map((item) => [item.id, item] as const)))
      : Promise.reject(new Error(`Chronicles encyclopedia: unknown chunk ${chunk}`));
    // A failed load may be retried later.
    pending.catch(() => loadedChunks.delete(chunk));
    loadedChunks.set(chunk, pending);
  }
  return pending;
}

/** An article with its text, or undefined when the policy hides it. Approved records resolve at once. */
export async function loadEncyclopediaArticle(id: string, policy: ContentPolicy, access: EncyclopediaAccess = ENCYCLOPEDIA_LOCKED): Promise<EncyclopediaArticle | undefined> {
  let summary = getEncyclopedia(policy, access).summary(id);
  if (!summary && policy?.showUnapproved === true && await unlockEncyclopedia(access)) {
    summary = getEncyclopedia(policy, access).summary(id);
  }
  if (!summary) return undefined;
  if (summary.chunk === APPROVED_CHUNK) return APPROVED_ARTICLES.find((item) => item.id === id);
  const text = (await loadChunk(summary.chunk)).get(id);
  return text ? Object.freeze({ ...summary, lead: text.lead, sections: text.sections }) : undefined;
}

/** Loads every chunk the policy has visible articles in; resolves to the visible articles with text. */
export async function loadEncyclopediaCorpus(policy: ContentPolicy, access: EncyclopediaAccess = ENCYCLOPEDIA_LOCKED): Promise<readonly EncyclopediaArticle[]> {
  if (policy?.showUnapproved === true) await unlockEncyclopedia(access);
  const catalogue = getEncyclopedia(policy, access);
  const chunks = [...new Set(catalogue.articles.map((item) => item.chunk))].filter((chunk) => chunk !== APPROVED_CHUNK);
  const loaded = new Map(await Promise.all(chunks.map(async (chunk) => [chunk, await loadChunk(chunk)] as const)));
  return catalogue.articles.map((summary) => {
    if (summary.chunk === APPROVED_CHUNK) return APPROVED_ARTICLES.find((item) => item.id === summary.id)!;
    const text = loaded.get(summary.chunk)!.get(summary.id)!;
    return Object.freeze({ ...summary, lead: text.lead, sections: text.sections });
  });
}

/** The nation a shelf belongs to, when it is a nation's. */
export function shelfNation(shelf: EncyclopediaShelf): ChronicleNationId | undefined {
  return shelf === "shared" || shelf === "sources" ? undefined : shelf;
}
