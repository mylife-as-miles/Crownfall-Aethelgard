// Adapted from Proofline (github.com/mylife-as-miles/proofline), original work by Osita Miles, MIT (licenses/Proofline-Contributions-MIT.txt).
//
// Lays an article out into the book's leaves (Proofline's src/lib/flipPages.ts), measured in the real
// type: what is already on a leaf stays in a hidden probe the size of a page's text block, each passage
// is tried after it, and a paragraph that does not fit is split between words where it fills the leaf.
// Each leaf keeps the share of the text before it, so the book opens where the reader stopped and keeps
// the place when it is laid out again (another type size, one leaf or two). Crownfall's own rules on top:
// the probe inherits the reader's type and theme, a heading is never left alone at the foot of a leaf,
// and a long table continues on the next leaf with its heading row repeated.
import { breakPoints, type ReadingPassage } from "../../../../shared/chronicles/encyclopedia/passages";
import { passageHtml, type PassageSlice } from "./Passage";

export interface LeafItem extends PassageSlice { readonly key: string; readonly flush: boolean }

export interface Leaf {
  readonly items: readonly LeafItem[];
  /** The section the leaf opens in, for the running head: -1 for the opening. */
  readonly section: number;
  /** How much of the article comes before this leaf, from 0 to 1. */
  readonly share: number;
}

export interface PaginateOptions {
  readonly width: number;
  readonly height: number;
  /** Where the probe is mounted, so it inherits the reader's type and theme. */
  readonly host: HTMLElement;
  /** Class names on the probe: the same as a leaf's text block. */
  readonly className: string;
  readonly visible: (id: string) => boolean;
  readonly titleOf: (id: string) => string | undefined;
}

/** The room a heading needs below it: about two lines of the paragraph that follows. */
const KEEP_WITH = 14;

/** The leaf a share of the text falls on: the last leaf that starts before it. */
export function leafAt(leaves: readonly Leaf[], share: number): number {
  let index = 0;
  for (let i = 0; i < leaves.length; i++) if (leaves[i].share < share) index = i; else break;
  return index;
}

/** How far the reader has come with this leaf open: the share of the text up to its last word. */
export const readTo = (leaves: readonly Leaf[], index: number): number => leaves[index + 1]?.share ?? 1;

export function paginate(passages: readonly ReadingPassage[], options: PaginateOptions): Leaf[] {
  const { width, height } = options;
  if (width < 120 || height < 120 || !passages.length) return [];
  const probe = document.createElement("div");
  probe.className = options.className;
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = `position:absolute;left:-20000px;top:0;width:${width}px;height:auto;max-height:none;overflow:visible;visibility:hidden;pointer-events:none;`;
  options.host.appendChild(probe);
  const props = { visible: options.visible, titleOf: options.titleOf };
  const html = (passage: ReadingPassage, slice: PassageSlice | undefined, flush: boolean) => passageHtml(passage, slice, { ...props, flush });
  /** Whether `extra` fits after what is already on the leaf. */
  const fits = (extra: string) => {
    const kept = probe.childNodes.length;
    probe.insertAdjacentHTML("beforeend", extra);
    const ok = probe.scrollHeight <= height;
    // Remove what was just tried; what is already on the leaf stays in the probe.
    while (probe.childNodes.length > kept) probe.lastChild!.remove();
    return ok;
  };

  const weight = (passage: ReadingPassage) => (passage.kind === "table" ? 40 * (passage.rows?.length ?? 1) : passage.text.length);
  const total = passages.reduce((sum, item) => sum + weight(item), 0) || 1;
  const leaves: Leaf[] = [];
  let items: LeafItem[] = [];
  let start = { section: passages[0].section, share: 0 };
  let done = 0;
  const add = (item: LeafItem, markup: string, used: number, section: number) => {
    if (!items.length) start = { section, share: Math.min(0.999, done / total) };
    items.push(item);
    // Keep the leaf in the probe too, so the next test measures what is already on it.
    probe.insertAdjacentHTML("beforeend", markup);
    done += used;
  };
  const flush = () => {
    if (items.length) leaves.push(Object.freeze({ items: Object.freeze(items), ...start }));
    items = [];
    probe.innerHTML = "";
  };
  /** A piece that cannot be broken: on this leaf when it fits (with what must follow it), else on the next. */
  const place = (item: LeafItem, markup: string, needs: string, used: number, section: number) => {
    if (items.length && !fits(markup + needs)) flush();
    add(item, markup, used, section);
  };

  let afterHeading = true;
  for (let index = 0; index < passages.length; index++) {
    const passage = passages[index];
    const flushStart = afterHeading;
    afterHeading = false;

    if (passage.kind === "heading") {
      // A heading needs its own line and the start of what follows it.
      const next = passages[index + 1];
      const lead = next && next.kind !== "table" && next.kind !== "heading"
        ? html(next, { from: 0, to: breakPoints(next.text)[KEEP_WITH] ?? next.text.length }, true) : "";
      place({ key: passage.key, from: 0, to: passage.text.length, flush: false }, html(passage, undefined, false), lead, 0, passage.section);
      afterHeading = true;
      continue;
    }

    if (passage.kind === "table") {
      const rows = passage.rows?.length ?? 0;
      let row = 0;
      while (row < rows) {
        // As many rows as fit on this leaf, at least one.
        let lo = row + 1, hi = rows, best = row;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (fits(html(passage, { from: 0, to: 0, rowFrom: row, rowTo: mid }, false))) { best = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (best === row) {
          if (items.length) { flush(); continue; }
          best = row + 1;
        }
        const slice = { from: 0, to: 0, rowFrom: row, rowTo: best };
        add({ key: passage.key, ...slice, flush: false }, html(passage, slice, false), 40 * (best - row), passage.section);
        row = best;
        if (row < rows) flush();
      }
      continue;
    }

    let from = 0;
    const end = passage.text.length;
    const breaks = breakPoints(passage.text);
    while (from < end) {
      const whole = { from, to: end };
      const isFlush = flushStart && from === 0;
      if (fits(html(passage, whole, isFlush))) { add({ key: passage.key, ...whole, flush: isFlush }, html(passage, whole, isFlush), end - from, passage.section); break; }
      // How much of the rest of this paragraph fits in what is left of the leaf.
      const candidates = breaks.filter((at) => at > from);
      let lo = 0, hi = candidates.length - 1, best = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (fits(html(passage, { from, to: candidates[mid] }, isFlush))) { best = mid; lo = mid + 1; } else hi = mid - 1;
      }
      if (best < 0) {
        if (items.length) { flush(); continue; }
        // A single word wider than a page goes on its own leaf rather than being lost.
        best = 0;
        if (!candidates.length) { add({ key: passage.key, ...whole, flush: isFlush }, html(passage, whole, isFlush), end - from, passage.section); break; }
      }
      const slice = { from, to: candidates[best] };
      add({ key: passage.key, ...slice, flush: isFlush }, html(passage, slice, isFlush), slice.to - from, passage.section);
      from = slice.to;
      flush();
    }
  }
  flush();
  probe.remove();
  return leaves;
}
