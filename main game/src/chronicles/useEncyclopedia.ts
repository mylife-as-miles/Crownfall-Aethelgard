// The encyclopedia on desktop: the shared browsing reducer, the reader's library in this
// browser's storage, article text loaded on demand, and the search index built once per
// catalogue. The catalogue follows the reader's story: the Year 12 articles join once the
// Prologue has been watched (shared/chronicles/encyclopedia/catalogue.ts, EncyclopediaAccess).
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  ENCYCLOPEDIA_LOCKED, getEncyclopedia, loadEncyclopediaArticle, loadEncyclopediaCorpus, unlockEncyclopedia,
} from "../../../shared/chronicles/encyclopedia/catalogue";
import type { EncyclopediaAccess, EncyclopediaCatalogue } from "../../../shared/chronicles/encyclopedia/catalogue";
import {
  addMark, createLibrarySession, ENCYCLOPEDIA_LIBRARY_KEY, markId, markRead, removeMark, setProgress, setReaderSettings, toggleBookmark, updateMark,
} from "../../../shared/chronicles/encyclopedia/library";
import type { EncyclopediaLibrary, EncyclopediaMark, EncyclopediaStorage, MarkColor, ReaderSettings } from "../../../shared/chronicles/encyclopedia/library";
import { readingPassages, type MarkAnchor } from "../../../shared/chronicles/encyclopedia/passages";
import { canGoBack, createEncyclopediaState, reduceEncyclopedia } from "../../../shared/chronicles/encyclopedia/navigation";
import type { EncyclopediaEvent, EncyclopediaState } from "../../../shared/chronicles/encyclopedia/navigation";
import { createSearchIndex } from "../../../shared/chronicles/encyclopedia/search";
import type { EncyclopediaSearchIndex } from "../../../shared/chronicles/encyclopedia/search";
import { articleText } from "../../../shared/chronicles/encyclopedia/text";
import type { EncyclopediaArticle } from "../../../shared/chronicles/encyclopedia/types";
import { CHRONICLES_CONTENT_POLICY } from "../../../shared/chronicles/status";

const POLICY = CHRONICLES_CONTENT_POLICY;

const storage = (): EncyclopediaStorage | null => {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
};

// Titles, headings and summaries are searchable at once; the full texts join when they load.
// Each catalogue (public, or with the Year 12 articles) has its own indexes.
const summaryIndexes = new WeakMap<EncyclopediaCatalogue, EncyclopediaSearchIndex>();
const fullIndexes = new WeakMap<EncyclopediaCatalogue, Promise<EncyclopediaSearchIndex>>();
function quickIndex(catalogue: EncyclopediaCatalogue): EncyclopediaSearchIndex {
  let index = summaryIndexes.get(catalogue);
  if (!index) {
    index = createSearchIndex(catalogue.articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: "" })));
    summaryIndexes.set(catalogue, index);
  }
  return index;
}
function loadFullIndex(catalogue: EncyclopediaCatalogue, access: EncyclopediaAccess): Promise<EncyclopediaSearchIndex> {
  let pending = fullIndexes.get(catalogue);
  if (!pending) {
    pending = loadEncyclopediaCorpus(POLICY, access).then((articles) =>
      createSearchIndex(articles.map((item) => ({ id: item.id, title: item.title, headings: item.headings, summary: item.summary, text: articleText(item) }))));
    pending.catch(() => fullIndexes.delete(catalogue));
    fullIndexes.set(catalogue, pending);
  }
  return pending;
}

export type ArticleLoad =
  | { readonly status: "idle" }
  | { readonly status: "loading"; readonly id: string }
  | { readonly status: "ready"; readonly article: EncyclopediaArticle }
  | { readonly status: "failed"; readonly id: string };

export interface EncyclopediaController {
  readonly catalogue: EncyclopediaCatalogue;
  /** What the reader's story opens; pass it with every text load. */
  readonly access: EncyclopediaAccess;
  readonly state: EncyclopediaState;
  readonly library: EncyclopediaLibrary;
  readonly article: ArticleLoad;
  /** The best index available now: the full text once loaded, titles and summaries before. */
  readonly search: EncyclopediaSearchIndex;
  readonly fullText: boolean;
  readonly fullTextFailed: boolean;
  send(event: EncyclopediaEvent): boolean;
  /** Back inside the encyclopedia: true when it went back or closed. */
  back(): boolean;
  toggleBookmark(id: string): void;
  retry(): void;
  /** Marks words in an article; returns the new mark. */
  addMark(article: EncyclopediaArticle, anchor: MarkAnchor, color: MarkColor): EncyclopediaMark | null;
  updateMark(id: string, markId: string, change: { readonly color?: MarkColor; readonly note?: string }): void;
  removeMark(id: string, markId: string): void;
  setProgress(id: string, share: number): void;
  setSettings(change: Partial<ReaderSettings>): void;
}

export function useEncyclopedia(story: EncyclopediaAccess = ENCYCLOPEDIA_LOCKED): EncyclopediaController {
  // The Year 12 articles load once the Prologue has been watched; until they have, the public catalogue.
  const prologue = POLICY.showUnapproved && story.prologue === true;
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    if (!prologue) { setUnlocked(false); return; }
    let current = true;
    unlockEncyclopedia({ prologue }).then((ok) => { if (current) setUnlocked(ok); }, () => { /* the public catalogue stays */ });
    return () => { current = false; };
  }, [prologue]);
  const access = useMemo<EncyclopediaAccess>(() => (prologue && unlocked ? Object.freeze({ prologue: true }) : ENCYCLOPEDIA_LOCKED), [prologue, unlocked]);
  const catalogue = getEncyclopedia(POLICY, access);
  const catalogueRef = useRef(catalogue);
  catalogueRef.current = catalogue;
  const reduce = useCallback((value: EncyclopediaState, event: EncyclopediaEvent) => reduceEncyclopedia(value, event, catalogueRef.current), []);
  const [state, dispatch] = useReducer(reduce, undefined, createEncyclopediaState);
  const latest = useRef(state);
  useLayoutEffect(() => { latest.current = state; }, [state]);
  const send = useCallback((event: EncyclopediaEvent) => {
    const next = reduce(latest.current, event);
    if (next === latest.current) return false;
    latest.current = next;
    dispatch(event);
    return true;
  }, [reduce]);
  const back = useCallback(() => latest.current.open && send({ type: "back" }), [send]);

  const [librarySession] = useState(() => createLibrarySession(storage));
  const [library, setLibrary] = useState(() => librarySession.refresh());
  const libraryRef = useRef(library);
  const saveTimer = useRef(0);
  const pendingProgress = useRef(new Map<string, number>());
  const publish = useCallback((next: EncyclopediaLibrary) => {
    libraryRef.current = next;
    setLibrary(next);
  }, []);
  const flushProgress = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    if (!pendingProgress.current.size) return librarySession.refresh();
    const changes = [...pendingProgress.current];
    pendingProgress.current.clear();
    return librarySession.update((value) => changes.reduce((record, [id, share]) => setProgress(record, id, share), value));
  }, [librarySession]);
  const update = useCallback((change: (value: EncyclopediaLibrary) => EncyclopediaLibrary) => {
    flushProgress();
    publish(librarySession.update(change));
  }, [flushProgress, librarySession, publish]);
  const updateProgress = useCallback((id: string, share: number) => {
    const next = setProgress(libraryRef.current, id, share);
    if (next === libraryRef.current) return;
    pendingProgress.current.set(id, share);
    publish(next);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => publish(flushProgress()), 600);
  }, [flushProgress, publish]);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key !== null && event.key !== ENCYCLOPEDIA_LIBRARY_KEY) return;
      let next = librarySession.refresh();
      for (const [id, share] of pendingProgress.current) next = setProgress(next, id, share);
      publish(next);
    };
    const flush = () => { flushProgress(); };
    window.addEventListener("storage", refresh);
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flushProgress, librarySession, publish]);
  useEffect(() => {
    if (state.open) publish(librarySession.refresh());
    else publish(flushProgress());
  }, [state.open, flushProgress, librarySession, publish]);
  const made = useRef(0);

  // The open article's text, loaded on demand; a stale load never replaces a newer one.
  const articleId = state.open && state.page.kind === "article" && catalogue.visible(state.page.id) ? state.page.id : null;
  const [article, setArticle] = useState<ArticleLoad>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!articleId) return;
    let current = true;
    setArticle((value) => (value.status === "ready" && value.article.id === articleId ? value : { status: "loading", id: articleId }));
    loadEncyclopediaArticle(articleId, POLICY, access).then((loaded) => {
      if (!current) return;
      if (!loaded) { setArticle({ status: "failed", id: articleId }); return; }
      setArticle((value) => (value.status === "ready" && value.article === loaded ? value : { status: "ready", article: loaded }));
      update((value) => markRead(value, articleId, Date.now()));
    }, () => { if (current) setArticle({ status: "failed", id: articleId }); });
    return () => { current = false; };
  }, [articleId, attempt, update, access]);

  // The full-text index loads the first time a search page opens.
  const [full, setFull] = useState<{ catalogue: EncyclopediaCatalogue; index: EncyclopediaSearchIndex } | null>(null);
  const [fullTextFailed, setFullTextFailed] = useState(false);
  const searching = state.open && state.page.kind === "search" && Boolean(state.page.query.trim());
  useEffect(() => {
    if (!searching || full?.catalogue === catalogue) return;
    let current = true;
    setFullTextFailed(false);
    loadFullIndex(catalogue, access).then((index) => { if (current) setFull({ catalogue, index }); }, () => { if (current) setFullTextFailed(true); });
    return () => { current = false; };
  }, [searching, full, catalogue, access]);
  const fullIndex = full?.catalogue === catalogue ? full.index : null;

  return useMemo(() => ({
    catalogue, access, state, library,
    article: article.status === "ready" && !catalogue.visible(article.article.id) ? { status: "idle" as const } : article,
    search: fullIndex ?? quickIndex(catalogue),
    fullText: fullIndex !== null, fullTextFailed,
    send, back,
    toggleBookmark: (id: string) => update((value) => toggleBookmark(value, id)),
    retry: () => setAttempt((value) => value + 1),
    addMark: (target: EncyclopediaArticle, anchor: MarkAnchor, color: MarkColor) => {
      const mark: EncyclopediaMark = { ...anchor, id: markId(Date.now(), made.current++), color, note: "", at: Date.now() };
      const keys = readingPassages(target).map((passage) => passage.key);
      update((value) => addMark(value, target.id, mark, keys));
      return libraryRef.current.marks[target.id]?.find((item) => item.passage === mark.passage && item.from === mark.from && item.to === mark.to) ?? null;
    },
    updateMark: (id: string, mark: string, change: { readonly color?: MarkColor; readonly note?: string }) => update((value) => updateMark(value, id, mark, change)),
    removeMark: (id: string, mark: string) => update((value) => removeMark(value, id, mark)),
    setProgress: updateProgress,
    setSettings: (change: Partial<ReaderSettings>) => update((value) => setReaderSettings(value, change)),
  }), [catalogue, access, state, library, article, fullIndex, fullTextFailed, send, back, update, updateProgress]);
}

export { canGoBack };
