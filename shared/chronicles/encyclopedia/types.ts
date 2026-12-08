// Chronicles encyclopedia contracts (docs/chronicles/ENCYCLOPEDIA.md). Pure data: no browser,
// renderer or framework types. Both platforms read articles through these shapes.
import type { CanonStatus } from "../status";
import type { ChronicleCollectionId, ChronicleLabel, ChronicleNationId } from "../types";
import type { EncyclopediaReplayId } from "./replays";

/** Where an article belongs: one of the four powers, or the history they share. */
export type EncyclopediaScope = ChronicleNationId | "cross-kingdom";

/** The browsing shelves: the four powers, the shared history, and the in-world sources. */
export type EncyclopediaShelf = ChronicleNationId | "shared" | "sources";

/**
 * Inline text. A plain string, emphasis, or a link to another article. A link's target is checked
 * at build time; at run time a link to an article the content policy hides is drawn as plain text.
 */
export type EncyclopediaInline =
  | string
  | { readonly k: "em"; readonly c: string }
  | { readonly k: "strong"; readonly c: string }
  | { readonly k: "link"; readonly id: string; readonly c: string };

export type EncyclopediaBlock =
  | { readonly t: "p"; readonly c: readonly EncyclopediaInline[] }
  /** A single claim with its in-world reliability, and the source that makes it when there is one. */
  | { readonly t: "claim"; readonly label: ChronicleLabel; readonly source?: string; readonly c: readonly EncyclopediaInline[] }
  /** A quoted passage, such as an approved record repeated inside an article. */
  | { readonly t: "quote"; readonly c: readonly EncyclopediaInline[] }
  | { readonly t: "list"; readonly ordered: boolean; readonly items: readonly (readonly EncyclopediaInline[])[] }
  | { readonly t: "table"; readonly head: readonly (readonly EncyclopediaInline[])[]; readonly rows: readonly (readonly (readonly EncyclopediaInline[])[])[] };

export interface EncyclopediaSection {
  /** Kebab-case, unique within the article. */
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly EncyclopediaBlock[];
}

/** A span of years: counted from the Crownfall, negative before it. */
export interface EncyclopediaSpan {
  readonly from: number;
  readonly to?: number;
  readonly note?: string;
}

/** Spoiler classes. Only "public" articles are bundled; "adjacent" ones are withheld at build time. */
export type EncyclopediaSpoiler = "public" | "adjacent";

/** Everything about an article except its text: small enough to keep in memory for the whole corpus. */
export interface EncyclopediaSummary {
  readonly id: string;
  readonly title: string;
  readonly scope: EncyclopediaScope;
  readonly shelf: EncyclopediaShelf;
  readonly nation?: ChronicleNationId;
  /** The proposed archive collection (the registry's vocabulary). */
  readonly collection: ChronicleCollectionId;
  readonly category: string;
  readonly subcategory: string;
  readonly canonStatus: CanonStatus;
  readonly label: ChronicleLabel;
  readonly spoiler: EncyclopediaSpoiler;
  readonly eventIds: readonly string[];
  readonly timeline: readonly EncyclopediaSpan[];
  /** Curated neighbours, in reading order. */
  readonly related: readonly string[];
  /** In-world sources the article draws on (ids of source articles). */
  readonly sourceIds: readonly string[];
  /** The first paragraph as plain text. */
  readonly summary: string;
  readonly headings: readonly string[];
  readonly words: number;
  /** The content chunk that holds the article's text. */
  readonly chunk: string;
  /** A game the article plays on the board, where it has one (replays.ts). */
  readonly replay?: EncyclopediaReplayId;
}

export interface EncyclopediaArticle extends EncyclopediaSummary {
  /** Paragraphs before the first heading. */
  readonly lead: readonly EncyclopediaBlock[];
  readonly sections: readonly EncyclopediaSection[];
}

/** One chunk of article text, loaded on demand. */
export interface EncyclopediaChunk {
  readonly chunk: string;
  readonly articles: readonly Pick<EncyclopediaArticle, "id" | "lead" | "sections">[];
}

/** One searchable article: everything the search index reads, as plain text. */
export interface EncyclopediaSearchDocument {
  readonly id: string;
  readonly title: string;
  readonly headings: readonly string[];
  readonly summary: string;
  readonly text: string;
}
