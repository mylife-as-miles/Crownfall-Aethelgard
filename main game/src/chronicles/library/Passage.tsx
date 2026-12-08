// One passage of an article, as both reading modes draw it: the full page and the book's
// leaves. The same markup is written as HTML for the book's measuring probe, so a leaf holds
// exactly what fits. Marks are drawn as a wash under the words (no padding, so they never
// change where a line breaks); links are buttons, and a link to a hidden article is plain text.
import type { ReactNode } from "react";
import { CHRONICLE_LABELS } from "../../../../shared/chronicles/content";
import type { MarkColor } from "../../../../shared/chronicles/encyclopedia/library";
import { inlineRuns, type InlineRun, type ReadingPassage } from "../../../../shared/chronicles/encyclopedia/passages";
import type { EncyclopediaInline } from "../../../../shared/chronicles/encyclopedia/types";

/** A mark as drawn: where it is in its passage, its colour, and whether it has a note. */
export interface MarkPaint { readonly id: string; readonly from: number; readonly to: number; readonly color: MarkColor; readonly note: boolean }

/** The slice of a passage on a page: characters for text, rows for a table. */
export interface PassageSlice { readonly from: number; readonly to: number; readonly rowFrom?: number; readonly rowTo?: number }

export interface PassageProps {
  readonly passage: ReadingPassage;
  readonly slice?: PassageSlice;
  readonly marks?: readonly MarkPaint[];
  /** Whether an article id can be opened; others are drawn as plain text. */
  readonly visible: (id: string) => boolean;
  readonly titleOf: (id: string) => string | undefined;
  /** The first passage after a heading, or the article's first: no indent. */
  readonly flush?: boolean;
  /** The opening paragraph on the full page: a drop capital. */
  readonly initial?: boolean;
  /** The ¶ number in the margin, which marks the whole paragraph. */
  readonly gutter?: (passage: ReadingPassage) => ReactNode;
}

const escape = (value: string) => value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");

function runNode(run: InlineRun, index: number, paints: readonly MarkPaint[], props: PassageProps): ReactNode {
  let node: ReactNode = run.text;
  if (run.em) node = <em>{node}</em>;
  if (run.strong) node = <strong>{node}</strong>;
  if (run.link && props.visible(run.link)) node = <button type="button" className="pg-link" data-link={run.link} title={props.titleOf(run.link)}>{node}</button>;
  if (run.marks.length) {
    const top = paints.find((paint) => paint.id === run.marks[run.marks.length - 1])!;
    const noted = paints.find((paint) => paint.note && paint.to === run.from + run.text.length && run.marks.includes(paint.id));
    return <mark key={index} className="pg-mark" data-c={top.color} data-m={top.id}>{node}{noted && <span className="pg-note-dot" data-m={noted.id} aria-hidden="true" />}</mark>;
  }
  return <span key={index}>{node}</span>;
}

function runHtml(run: InlineRun, props: Pick<PassageProps, "visible">): string {
  let html = escape(run.text);
  if (run.em) html = `<em>${html}</em>`;
  if (run.strong) html = `<strong>${html}</strong>`;
  if (run.link && props.visible(run.link)) html = `<button type="button" class="pg-link">${html}</button>`;
  return `<span>${html}</span>`;
}

const cellText = (cell: readonly EncyclopediaInline[], props: PassageProps) =>
  inlineRuns(cell).map((run, index) => runNode(run, index, [], props));
const cellHtml = (cell: readonly EncyclopediaInline[], props: Pick<PassageProps, "visible">) =>
  inlineRuns(cell).map((run) => runHtml(run, props)).join("");

/** The class list a passage's outer element carries; the probe uses the same. */
function classes(passage: ReadingPassage, slice: PassageSlice | undefined, flush: boolean | undefined, initial: boolean | undefined): string {
  const out = [`pg pg--${passage.kind}`];
  if (flush) out.push("is-flush");
  if (slice && slice.from > 0) out.push("is-cont");
  if (slice && passage.kind !== "table" && slice.to < passage.text.length) out.push("is-split");
  if (initial && !(slice && slice.from > 0)) out.push("is-initial");
  return out.join(" ");
}

const bullet = (passage: ReadingPassage) => (passage.ordered ? `${(passage.item ?? 0) + 1}.` : "•");

export function Passage(props: PassageProps) {
  const { passage, slice, marks = [], gutter } = props;
  const className = classes(passage, slice, props.flush, props.initial);
  if (passage.kind === "heading") return <h3 className={className} data-p={passage.key}>{passage.text}</h3>;
  if (passage.kind === "table") {
    const rows = (passage.rows ?? []).slice(slice?.rowFrom ?? 0, slice?.rowTo ?? undefined);
    return <div className={className} data-p={passage.key}><table className="pg-table">
      <thead><tr>{(passage.head ?? []).map((cell, i) => <th key={i} scope="col">{cellText(cell, props)}</th>)}</tr></thead>
      <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cellText(cell, props)}</th> : <td key={i}>{cellText(cell, props)}</td>))}</tr>)}</tbody>
    </table></div>;
  }
  const from = slice?.from ?? 0, to = slice?.to ?? passage.text.length;
  const visibleMarks = marks.filter((mark) => mark.to > from && mark.from < to);
  const text = <span className="pg-text" data-p={passage.key} data-from={from}>
    {inlineRuns(passage.inline, from, to, visibleMarks).map((run, index) => runNode(run, index, visibleMarks, props))}
  </span>;
  const number = gutter && !(slice && slice.from > 0) ? gutter(passage) : null;
  if (passage.kind === "claim") {
    const label = CHRONICLE_LABELS[passage.label!];
    const source = passage.source && props.visible(passage.source) ? passage.source : null;
    return <div className={className} data-label={passage.label} data-n={passage.n ?? undefined}>
      {number}
      {!(slice && slice.from > 0) && <span className="pg-claim-head"><span className="pg-claim-label" title={label.meaning}>{label.name}</span>
        {source && <button type="button" className="pg-link pg-claim-source" data-link={source}>{props.titleOf(source)}</button>}</span>}
      <p className="pg-claim-text">{text}</p>
    </div>;
  }
  if (passage.kind === "quote") return <blockquote className={className} data-n={passage.n ?? undefined}>{number}{text}</blockquote>;
  if (passage.kind === "li") return <p className={className} data-n={passage.n ?? undefined}>{number}{!(slice && slice.from > 0) && <span className="pg-bullet" aria-hidden="true">{bullet(passage)}</span>}{text}</p>;
  return <p className={className} data-n={passage.n ?? undefined}>{number}{text}</p>;
}

/** The same passage as HTML, for measuring. It must stay in step with `Passage` above. */
export function passageHtml(passage: ReadingPassage, slice: PassageSlice | undefined, props: Pick<PassageProps, "visible" | "titleOf" | "flush">): string {
  const className = classes(passage, slice, props.flush, false);
  if (passage.kind === "heading") return `<h3 class="${className}">${escape(passage.text)}</h3>`;
  if (passage.kind === "table") {
    const rows = (passage.rows ?? []).slice(slice?.rowFrom ?? 0, slice?.rowTo ?? undefined);
    const head = (passage.head ?? []).map((cell) => `<th>${cellHtml(cell, props)}</th>`).join("");
    const body = rows.map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<th>${cellHtml(cell, props)}</th>` : `<td>${cellHtml(cell, props)}</td>`)).join("")}</tr>`).join("");
    return `<div class="${className}"><table class="pg-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  const from = slice?.from ?? 0, to = slice?.to ?? passage.text.length;
  const text = `<span class="pg-text">${inlineRuns(passage.inline, from, to).map((run) => runHtml(run, props)).join("")}</span>`;
  const cont = slice && slice.from > 0;
  if (passage.kind === "claim") {
    const label = CHRONICLE_LABELS[passage.label!];
    const source = passage.source && props.visible(passage.source) ? `<button type="button" class="pg-link pg-claim-source">${escape(props.titleOf(passage.source) ?? "")}</button>` : "";
    return `<div class="${className}">${cont ? "" : `<span class="pg-claim-head"><span class="pg-claim-label">${escape(label.name)}</span>${source}</span>`}<p class="pg-claim-text">${text}</p></div>`;
  }
  if (passage.kind === "quote") return `<blockquote class="${className}">${text}</blockquote>`;
  if (passage.kind === "li") return `<p class="${className}">${cont ? "" : `<span class="pg-bullet">${escape(bullet(passage))}</span>`}${text}</p>`;
  return `<p class="${className}">${text}</p>`;
}

/**
 * The passage and character offset of a point in the text, from a DOM selection boundary.
 * Offsets count from the start of the passage, also on a book leaf that holds only part of it.
 */
export function textOffset(node: Node, offset: number): { key: string; at: number } | null {
  const element = (node.nodeType === Node.ELEMENT_NODE ? node as Element : node.parentElement)?.closest<HTMLElement>(".pg-text[data-p]");
  if (!element) return null;
  const range = document.createRange();
  range.selectNodeContents(element);
  try { range.setEnd(node, offset); } catch { return null; }
  // The note dots draw nothing and hold no text, so they never count.
  return { key: element.dataset.p!, at: Number(element.dataset.from ?? 0) + range.toString().length };
}
