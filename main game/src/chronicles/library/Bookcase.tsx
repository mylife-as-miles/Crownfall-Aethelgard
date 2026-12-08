// A shelf of the encyclopedia as a bookcase: every article a cloth-bound book standing on a
// plank, in runs under a label (a subject, a letter, an era, a length), a bookend at the end
// of each plank. Books are placed absolutely, so a new sort moves them rather than redrawing.
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bookLook, bookState, type BookGroup, type BookLook } from "../../../../shared/chronicles/encyclopedia/books";
import { categoryTitle, ENCYCLOPEDIA_COPY as COPY } from "../../../../shared/chronicles/encyclopedia/interface";
import type { EncyclopediaLibrary } from "../../../../shared/chronicles/encyclopedia/library";
import { readingMinutes } from "../../../../shared/chronicles/encyclopedia/text";
import type { EncyclopediaSummary } from "../../../../shared/chronicles/encyclopedia/types";
import { CHRONICLES_CONTENT_POLICY, getCanonMarker } from "../../../../shared/chronicles/status";
import { deviceArt } from "./art";

const PAD = 26;
const GAP = 3;
const RUN_GAP = 34;
const LABEL_GAP = 18;
const AREA = 262;
const PLANK = 16;
const PITCH = AREA + PLANK + 50;

export interface BookRun { readonly group: BookGroup; readonly books: readonly EncyclopediaSummary[] }

const lastWord = (title: string) => title.replace(/^(the|a|an)\s+/iu, "");

/** A book seen end-on: cloth, its title down the spine, its shelf's device at the foot. */
export const Spine = memo(function Spine({ item, look = bookLook(item), progress, bookmarked }: { item: EncyclopediaSummary; look?: BookLook; progress: number; bookmarked: boolean }) {
  const { width, height, cloth, ink, style } = look;
  const title = lastWord(item.title);
  const room = height - (style === "label" ? 96 : style === "bands" ? 100 : 72);
  const base = Math.max(10.5, Math.min(15, width * 0.38));
  const wide = width >= 50;
  const size = Math.max(8.5, Math.min(base, (room * (wide ? 1.9 : 1)) / (title.length * 0.5)));
  return <span className="spine" data-style={style} data-light={look.light || undefined} style={{ width, height, background: cloth, color: ink }}>
    {progress > 0.02 && progress < 0.97 && <span className="spine-ribbon" aria-hidden="true" />}
    {style === "bands" && <><span className="spine-bands is-top" /><span className="spine-bands is-bottom" /></>}
    {style === "foil" && <span className="spine-orn" aria-hidden="true">{bookmarked ? "★" : "◆"}</span>}
    <span className={`spine-title-wrap${style === "label" ? " is-label" : ""}`}><span className={`spine-title${wide ? " is-wide" : ""}`} style={{ fontSize: size }}>{title}</span></span>
    <img className="spine-device" src={deviceArt(item.shelf)} alt="" width={Math.min(18, width - 10)} height={Math.min(18, width - 10)} draggable={false} />
  </span>;
});

/** Text widths in the label's face, measured once each. */
const WIDTHS = new Map<string, number>();
let context: CanvasRenderingContext2D | null = null;
function textWidth(text: string, weight: number): number {
  const key = `${weight}:${text}`;
  const known = WIDTHS.get(key);
  if (known !== undefined) return known;
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return text.length * 7.4;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--menu-font-primary").trim() || "Barlow";
  context.font = `${weight} 12.5px ${family}, Arial, sans-serif`;
  const width = context.measureText(text).width;
  WIDTHS.set(key, width);
  return width;
}

/** How wide a run's label is as drawn: its words, its count and its padding. */
const labelWidth = (label: string, count: number) => textWidth(label, 600) + 6 + textWidth(String(count), 400) + 20;

interface Placed { x: number; y: number; row: number }

function shelve(runs: readonly BookRun[], width: number) {
  const pos = new Map<string, Placed>();
  const labels: { key: string; label: string; x: number; row: number; count: number }[] = [];
  const ends: number[] = [];
  const right = Math.max(220, width) - PAD;
  let row = 0, edge = PAD, labelEdge = -Infinity, used = false;
  const wrap = () => { ends[row] = edge; row++; edge = PAD; labelEdge = -Infinity; used = false; };
  for (const run of runs) {
    const widths = run.books.map((item) => bookLook(item).width);
    const runWidth = widths.reduce((sum, w) => sum + w, 0) + GAP * (widths.length - 1);
    const lw = labelWidth(run.group.label, run.books.length);
    let x = PAD;
    if (used) {
      x = Math.max(edge + RUN_GAP, labelEdge + LABEL_GAP + lw / 2 - Math.min(runWidth, right - edge) / 2);
      if (x + widths[0] > right) { wrap(); x = PAD; }
    }
    const segRow = row, segStart = x;
    let segEnd = -1;
    run.books.forEach((item, i) => {
      if (used && x + widths[i] > right) { if (segEnd < 0) segEnd = edge; wrap(); x = PAD; }
      pos.set(item.id, { x, y: row * PITCH + AREA - bookLook(item).height, row });
      edge = x + widths[i];
      x = edge + GAP;
      used = true;
    });
    if (segEnd < 0) segEnd = edge;
    const before = labels.length && labels[labels.length - 1].row === segRow ? labels[labels.length - 1] : null;
    let left = (segStart + segEnd) / 2 - lw / 2;
    if (before) left = Math.max(left, before.x + labelWidth(before.label, before.count) + LABEL_GAP);
    left = Math.max(2, Math.min(Math.max(220, width) - lw, left));
    labels.push({ key: run.group.key, label: run.group.label, x: left, row: segRow, count: run.books.length });
    if (row === segRow) labelEdge = left + lw;
  }
  ends[row] = edge;
  return { pos, labels, rows: row + 1, ends };
}

export interface BookcaseProps {
  readonly runs: readonly BookRun[];
  readonly library: EncyclopediaLibrary;
  /** The book in the reader's hands: it is off the shelf while open. */
  readonly openId: string | null;
  readonly onOpen: (item: EncyclopediaSummary, spine: HTMLElement) => void;
  readonly onLabel?: (key: string) => void;
  readonly reducedMotion: boolean;
}

export function Bookcase({ runs, library, openId, onOpen, onLabel, reducedMotion }: BookcaseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);
  const { pos, labels, rows, ends } = useMemo(() => shelve(runs, width), [runs, width]);
  const books = useMemo(() => runs.flatMap((run) => run.books), [runs]);
  if (!books.length) return <div ref={ref} className="bookcase is-empty"><p className="enc-status">{COPY.shelfEmpty}</p></div>;

  return <div ref={ref} className={`bookcase${reducedMotion ? " is-still" : ""}`} style={{ height: rows * PITCH - 18 }}>
    {Array.from({ length: rows }, (_, r) => <div key={`plank-${r}`} className="plank" style={{ transform: `translateY(${r * PITCH + AREA}px)` }} aria-hidden="true" />)}
    {labels.map((label, index) => {
      const style = { transform: `translate(${label.x}px, ${label.row * PITCH + AREA + PLANK + 8}px)` };
      const body = <>{label.label}<span className="plank-n">{label.count}</span></>;
      return onLabel ? <button key={`${index}:${label.key}`} type="button" className="plank-label" style={style} onClick={() => onLabel(label.key)}>{body}</button>
        : <div key={`${index}:${label.key}`} className="plank-label" style={style} aria-hidden="true">{body}</div>;
    })}
    {Array.from({ length: rows }, (_, r) => <div key={`end-${r}`} className="bookend" style={{ transform: `translate(${(ends[r] ?? PAD) + 3}px, ${r * PITCH + AREA - 62}px)` }} aria-hidden="true">
      <svg viewBox="0 0 30 62" width="30" height="62"><path d="M3 62V24C3 12 11 3 23 3h3v59z" fill="currentColor" /><path d="M3 62V24C3 12 11 3 23 3h3v59z" fill="url(#bookend-shade)" /></svg>
    </div>)}
    <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}><defs><linearGradient id="bookend-shade" x1="0" x2="1">
      <stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" />
    </linearGradient></defs></svg>
    {width > 0 && books.map((item, index) => {
      const at = pos.get(item.id);
      if (!at) return null;
      const state = bookState(library, item.id);
      const marker = getCanonMarker(item.canonStatus, CHRONICLES_CONTENT_POLICY);
      const detail = [categoryTitle(item.category), COPY.minutes(readingMinutes(item.words)),
        state.finished ? COPY.readThrough : state.progress > 0.02 ? COPY.percentRead(Math.round(state.progress * 100)) : null,
        state.marks ? COPY.marksCount(state.marks) : null, marker].filter(Boolean).join(" · ");
      return <div key={item.id} className="bk-place" style={{ transform: `translate(${at.x}px, ${at.y}px)`, ["--i" as string]: Math.min(index, 60) }}>
        <button type="button" className="bk" data-book={item.id} data-open={openId === item.id || undefined}
          aria-label={`${item.title}. ${detail}`} title={`${item.title}\n${detail}`}
          onClick={(event) => onOpen(item, event.currentTarget.querySelector(".spine") as HTMLElement)}>
          <Spine item={item} progress={state.progress} bookmarked={state.bookmarked} />
        </button>
      </div>;
    })}
  </div>;
}
