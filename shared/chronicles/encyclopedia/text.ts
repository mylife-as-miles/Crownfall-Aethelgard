// Plain text, reading time and paged reading for the encyclopedia. Pure functions.
import { CHRONICLE_LABELS } from "../content";
import type { EncyclopediaArticle, EncyclopediaBlock, EncyclopediaInline } from "./types";

export function inlineText(pieces: readonly EncyclopediaInline[]): string {
  let out = "";
  for (const piece of pieces) out += typeof piece === "string" ? piece : piece.c;
  return out;
}

/** One block as plain text; a claim keeps its reliability label in front. */
export function blockText(block: EncyclopediaBlock): string {
  switch (block.t) {
    case "p": case "quote": return inlineText(block.c);
    case "claim": return `${CHRONICLE_LABELS[block.label].name}. ${inlineText(block.c)}`;
    case "list": return block.items.map((item, index) => `${block.ordered ? `${index + 1}.` : "-"} ${inlineText(item)}`).join("\n");
    case "table": {
      const head = block.head.map(inlineText);
      return block.rows.map((row) => row.map((cell, index) => (head[index] ? `${head[index]}: ${inlineText(cell)}` : inlineText(cell))).join("; ")).join("\n");
    }
  }
}

export function articleText(article: Pick<EncyclopediaArticle, "lead" | "sections">): string {
  return [...article.lead.map(blockText), ...article.sections.flatMap((section) => [section.heading, ...section.blocks.map(blockText)])].join("\n");
}

/** Whole minutes at about 220 words a minute, never less than one. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 220));
}

/** A year as the archive writes it: "Year 12", or "310 BF" before the Fall. */
export function formatYear(year: number): string {
  return year < 0 ? `${-year} BF` : `Year ${year}`;
}

export function formatSpan(span: { from: number; to?: number }): string {
  if (span.to === undefined || span.to === span.from) return formatYear(span.from);
  if (span.from < 0 && span.to < 0) return `${-span.from}–${-span.to} BF`;
  if (span.from >= 0) return `Years ${span.from}–${span.to}`;
  return `${formatYear(span.from)} – ${formatYear(span.to)}`;
}

// ---------------------------------------------------------------- paged reading (Quest)

/**
 * Folds text to the printable ASCII the Quest text atlases carry: letters lose their accents,
 * æ becomes ae, þ th, ð dh, œ oe, ß ss, and typographic punctuation takes its ASCII form.
 * The words stay the same words; only their letterforms change.
 */
export function asciiFold(value: string): string {
  return value
    .replace(/[‘’ʼ]/gu, "'").replace(/[“”«»]/gu, '"').replace(/[–—−]/gu, "-").replace(/·/gu, "/").replace(/…/gu, "...")
    .replace(/×/gu, "x").replace(/½/gu, " 1/2").replace(/¼/gu, " 1/4").replace(/¾/gu, " 3/4")
    .replace(/æ/gu, "ae").replace(/Æ/gu, "Ae").replace(/œ/gu, "oe").replace(/Œ/gu, "Oe")
    .replace(/þ/gu, "th").replace(/Þ/gu, "Th").replace(/ð/gu, "dh").replace(/Ð/gu, "Dh").replace(/ß/gu, "ss")
    .normalize("NFKD").replace(/[̀-ͯ]/gu, "")
    .replace(/[^\x20-\x7e\n]/gu, "");
}

export interface ReadingPage {
  /** The section this page belongs to: -1 for the article's opening. */
  readonly section: number;
  readonly heading: string;
  /** The page's text: paragraphs separated by blank lines. */
  readonly text: string;
  /** Article links that appear on this page, in reading order, without repeats. */
  readonly links: readonly { readonly id: string; readonly text: string }[];
  /** Page number within its section, from 0, and the section's page count. */
  readonly part: number;
  readonly parts: number;
}

/** Count the larger of the source and Quest text atlas forms. */
const displayLength = (text: string): number => Math.max(text.length, asciiFold(text).length);

function splitBlock(text: string, budget: number): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (displayLength(rest) > budget) {
    let lo = 1, hi = budget;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (displayLength(rest.slice(0, mid)) <= budget) lo = mid;
      else hi = mid - 1;
    }
    const prefix = rest.slice(0, lo);
    const sentenceEnds = [...prefix.matchAll(/[.!?]["')\]]*\s+/gu)];
    const lastSentence = sentenceEnds[sentenceEnds.length - 1];
    const sentence = lastSentence ? lastSentence.index! + lastSentence[0].length : 0;
    const word = prefix.search(/\s+\S*$/u);
    const at = sentence >= lo / 2 ? sentence : word > 0 ? word : lo;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * Splits an article into pages of at most `budget` characters, never across a section and,
 * where it can, never inside a paragraph. Long sentences break at word boundaries when possible.
 */
export function paginateArticle(article: Pick<EncyclopediaArticle, "title" | "lead" | "sections">, budget = 760, openingHeading = "Overview"): ReadingPage[] {
  budget = Number.isFinite(budget) ? Math.max(4, Math.floor(budget)) : 760;
  const pages: ReadingPage[] = [];
  const sections = [{ index: -1, heading: openingHeading, blocks: article.lead }, ...article.sections.map((section, index) => ({ index, heading: section.heading, blocks: section.blocks }))];
  for (const section of sections) {
    if (section.blocks.length === 0) continue;
    const chunks: { text: string; block: EncyclopediaBlock }[] = [];
    for (const block of section.blocks) {
      for (const text of splitBlock(blockText(block), budget)) chunks.push({ text, block });
    }
    const sectionPages: { text: string; blocks: EncyclopediaBlock[] }[] = [];
    let current = { text: "", blocks: [] as EncyclopediaBlock[] };
    for (const chunk of chunks) {
      const joined = current.text ? `${current.text}\n\n${chunk.text}` : chunk.text;
      if (current.text && displayLength(joined) > budget) { sectionPages.push(current); current = { text: chunk.text, blocks: [chunk.block] }; }
      else { current.text = joined; if (current.blocks[current.blocks.length - 1] !== chunk.block) current.blocks.push(chunk.block); }
    }
    if (current.text) sectionPages.push(current);
    sectionPages.forEach((page, part) => {
      const links: { id: string; text: string }[] = [];
      const seen = new Set<string>();
      const walk = (pieces: readonly EncyclopediaInline[]) => {
        for (const piece of pieces) if (typeof piece !== "string" && piece.k === "link" && !seen.has(piece.id) && page.text.includes(piece.c)) { seen.add(piece.id); links.push({ id: piece.id, text: piece.c }); }
      };
      for (const block of page.blocks) {
        if (block.t === "list") block.items.forEach(walk);
        else if (block.t === "table") { block.head.forEach(walk); block.rows.forEach((row) => row.forEach(walk)); }
        else walk(block.c);
      }
      pages.push(Object.freeze({ section: section.index, heading: section.heading, text: page.text, links: Object.freeze(links), part, parts: sectionPages.length }));
    });
  }
  return pages;
}


/** Position and count for reading one viewport at a time with a little overlap. */
export function screenPage(scrollTop: number, scrollHeight: number, clientHeight: number) {
  const step = Math.max(1, clientHeight * 0.88);
  const end = Math.max(0, scrollHeight - clientHeight);
  const last = Math.ceil(end / step);
  const page = scrollTop > 0 && scrollTop >= end - 1
    ? last : Math.min(Math.max(0, last - 1), Math.round(Math.max(0, scrollTop) / step));
  return { page, pages: last + 1, step, end };
}
