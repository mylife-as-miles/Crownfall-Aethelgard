// Client-side search over the encyclopedia. An inverted index is built once per set of
// documents; a query looks terms up in it rather than scanning the corpus. Every word of a
// query must match; the last word also matches as a prefix, so results follow typing.
import { asciiFold } from "./text";
import type { EncyclopediaSearchDocument } from "./types";

const STOP = new Set(["a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "is", "it", "its", "of", "on", "or", "that", "the", "their", "to", "was", "were", "with"]);
/** Field weights: a title word counts far more than a word in passing. */
const WEIGHT = { title: 12, heading: 5, summary: 3, body: 1 } as const;
const BODY_CAP = 6;

/** Lower-case ASCII words, accents folded (Wæl-Tafel → wael, tafel). */
export function searchTerms(text: string): string[] {
  return asciiFold(text).toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean);
}

export interface SearchHit {
  readonly id: string;
  readonly score: number;
  /** Where the first query word was found. */
  readonly field: "title" | "heading" | "summary" | "body";
  /** A short excerpt around the first match in the summary or body, when the title did not match. */
  readonly excerpt: string;
}

export interface SearchOptions {
  readonly limit?: number;
  /** Keeps only documents this accepts (a shelf, or the content policy). */
  readonly accept?: (id: string) => boolean;
}

export interface EncyclopediaSearchIndex {
  readonly size: number;
  search(query: string, options?: SearchOptions): SearchHit[];
}

interface Posting {
  readonly score: number;
  readonly field: SearchHit["field"];
}

export function createSearchIndex(documents: readonly EncyclopediaSearchDocument[]): EncyclopediaSearchIndex {
  const postings = new Map<string, Map<number, Posting>>();
  const add = (term: string, doc: number, weight: number, field: SearchHit["field"]) => {
    if (STOP.has(term) && field === "body") return;
    let list = postings.get(term);
    if (!list) { list = new Map(); postings.set(term, list); }
    const previous = list.get(doc);
    list.set(doc, { score: (previous?.score ?? 0) + weight, field: previous?.field ?? field });
  };
  documents.forEach((doc, index) => {
    for (const term of searchTerms(doc.title)) add(term, index, WEIGHT.title, "title");
    for (const heading of doc.headings) for (const term of searchTerms(heading)) add(term, index, WEIGHT.heading, "heading");
    for (const term of searchTerms(doc.summary)) add(term, index, WEIGHT.summary, "summary");
    const counts = new Map<string, number>();
    for (const term of searchTerms(doc.text)) counts.set(term, Math.min((counts.get(term) ?? 0) + 1, BODY_CAP));
    for (const [term, count] of counts) add(term, index, WEIGHT.body * count, "body");
  });
  const terms = [...postings.keys()].sort();
  const titleTerms = documents.map((doc) => searchTerms(doc.title).join(" "));
  const lowerBound = (prefix: string) => {
    let lo = 0, hi = terms.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (terms[mid] < prefix) lo = mid + 1; else hi = mid; }
    return lo;
  };
  function* expand(word: string, prefix: boolean): Iterable<string> {
    if (!prefix) {
      if (postings.has(word)) yield word;
      return;
    }
    for (let index = lowerBound(word); index < terms.length && terms[index].startsWith(word); index++) yield terms[index];
  }
  const excerpt = (doc: EncyclopediaSearchDocument, word: string, prefix: boolean) => {
    const matches = (term: string) => prefix ? term.startsWith(word) : term === word;
    for (const text of [doc.summary, doc.text]) {
      // Locate the match in the original string. Folding can change its length.
      for (const token of text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
        const raw = token[0];
        // Most words need only a case change. Preserve original offsets for folded names.
        const found = /^[a-z0-9]+$/iu.test(raw) ? matches(raw.toLowerCase()) : searchTerms(raw).some(matches);
        if (!found) continue;
        const at = token.index!;
        const start = at > 60 ? text.lastIndexOf(" ", at - 60) + 1 : 0;
        const end = text.indexOf(" ", at + 110);
        const piece = text.slice(start, end < 0 ? text.length : end).replace(/\s+/gu, " ").trim();
        return (start > 0 ? "…" : "") + piece + (end > 0 && end < text.length ? "…" : "");
      }
    }
    return doc.summary.slice(0, 160);
  };
  return Object.freeze({
    size: documents.length,
    search(query: string, options: SearchOptions = {}): SearchHit[] {
      const words = searchTerms(query);
      if (!words.length) return [];
      const prefix = /[a-z0-9]$/iu.test(asciiFold(query));
      let scores: Map<number, Posting> | undefined;
      for (const [index, word] of words.entries()) {
        const matched = new Map<number, Posting>();
        for (const term of expand(word, prefix && index === words.length - 1)) {
          for (const [doc, posting] of postings.get(term)!) {
            if (scores ? !scores.has(doc) : options.accept && !options.accept(documents[doc].id)) continue;
            const score = posting.score * (term === word ? 1 : 0.6);
            if (score > (matched.get(doc)?.score ?? 0)) matched.set(doc, { score, field: posting.field });
          }
        }
        if (!matched.size) return [];
        if (scores) for (const [doc, posting] of matched) {
          const previous = scores.get(doc)!;
          matched.set(doc, { score: previous.score + posting.score, field: previous.field });
        }
        scores = matched;
      }
      const phrase = words.join(" ");
      const hits = [...scores!].map(([doc, posting]) => {
        const title = titleTerms[doc];
        const boost = title === phrase ? 100 : title.startsWith(phrase) ? 40 : title.includes(phrase) ? 15 : 0;
        return { doc, score: posting.score + boost, field: posting.field };
      });
      hits.sort((a, b) => b.score - a.score || a.doc - b.doc);
      return hits.slice(0, options.limit ?? 50).map(({ doc, score, field }) => {
        const item = documents[doc];
        return { id: item.id, score, field, excerpt: field === "title" ? item.summary.slice(0, 160) : excerpt(item, words[0], prefix && words.length === 1) };
      });
    },
  });
}
