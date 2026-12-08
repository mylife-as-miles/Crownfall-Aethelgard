// The reader's pen: a small bar over selected words that marks them in one of four colours,
// and a card over a mark that changes its colour, keeps a note, or removes it. In a headset
// there is no keyboard, so the card offers colours and removal but no note.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ENCYCLOPEDIA_COPY as COPY } from "../../../../shared/chronicles/encyclopedia/interface";
import { ENCYCLOPEDIA_NOTE_LIMIT, MARK_COLORS, type EncyclopediaMark, type MarkColor } from "../../../../shared/chronicles/encyclopedia/library";

export interface Anchor { readonly left: number; readonly top: number; readonly bottom: number }

/** A client rectangle in the room's coordinates. */
export function anchorIn(room: HTMLElement, rect: DOMRect): Anchor {
  const box = room.getBoundingClientRect();
  return { left: rect.left + rect.width / 2 - box.left, top: rect.top - box.top, bottom: rect.bottom - box.top };
}

function usePlace(anchor: Anchor, room: HTMLElement | null) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !room) return;
    const width = element.offsetWidth, height = element.offsetHeight;
    const below = anchor.top - height - 12 < 8;
    const left = Math.max(8, Math.min(room.clientWidth - width - 8, anchor.left - width / 2));
    setPlace({ left, top: below ? anchor.bottom + 10 : anchor.top - height - 10, below });
  }, [anchor.left, anchor.top, anchor.bottom, room]);
  return { ref, style: place ? { left: place.left, top: place.top } : { left: -9999, top: -9999 }, below: place?.below ?? false };
}

const Swatches = ({ current, onPick }: { current?: MarkColor; onPick: (color: MarkColor) => void }) => <span className="pen-swatches">
  {MARK_COLORS.map((color) => <button key={color} type="button" className={`pen-swatch${current === color ? " is-on" : ""}`} data-c={color}
    aria-label={COPY.color(COPY.colors[color])} aria-pressed={current === color} onMouseDown={(event) => event.preventDefault()} onClick={() => onPick(color)} />)}
</span>;

export function SelectionBar({ anchor, room, onMark, onNote, projected }: { anchor: Anchor; room: HTMLElement | null; onMark: (color: MarkColor) => void; onNote: () => void; projected: boolean }) {
  const { ref, style, below } = usePlace(anchor, room);
  return <div ref={ref} className={`pen-bar${below ? " is-below" : ""}`} style={style} role="toolbar" aria-label={COPY.mark}>
    <Swatches onPick={onMark} />
    {!projected && <button type="button" className="pen-act" onMouseDown={(event) => event.preventDefault()} onClick={onNote}>{COPY.addNote}</button>}
  </div>;
}

export interface MarkCardProps {
  readonly mark: EncyclopediaMark;
  readonly anchor: Anchor;
  readonly room: HTMLElement | null;
  readonly projected: boolean;
  readonly editing: boolean;
  readonly onColor: (color: MarkColor) => void;
  readonly onNote: (note: string) => void;
  readonly onRemove: () => void;
  readonly onClose: () => void;
}

export function MarkCard({ mark, anchor, room, projected, editing, onColor, onNote, onRemove, onClose }: MarkCardProps) {
  const { ref, style, below } = usePlace(anchor, room);
  const [note, setNote] = useState(mark.note);
  const [writing, setWriting] = useState(editing && !projected);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setNote(mark.note), [mark.id, mark.note]);
  useEffect(() => { if (writing) field.current?.focus({ preventScroll: true }); }, [writing]);
  useEffect(() => {
    const away = (event: PointerEvent) => { if (ref.current && !ref.current.contains(event.target as Node) && !(event.target as Element).closest?.(".pg-mark")) onClose(); };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [onClose, ref]);
  const keep = () => { onNote(note.trim()); setWriting(false); };
  return <div ref={ref} className={`pen-card${below ? " is-below" : ""}`} style={style} role="dialog" aria-label={COPY.mark} data-m={mark.id}>
    <div className="pen-card-row"><Swatches current={mark.color} onPick={onColor} />
      <button type="button" className="pen-act is-quiet" onClick={onRemove}>{COPY.removeMark}</button></div>
    {writing ? <div className="pen-note-edit">
      <textarea ref={field} value={note} maxLength={ENCYCLOPEDIA_NOTE_LIMIT} rows={3} placeholder={COPY.notePlaceholder} aria-label={COPY.addNote}
        onChange={(event) => setNote(event.target.value)}
        onKeyDown={(event) => { event.stopPropagation(); if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) keep(); if (event.key === "Escape") { setNote(mark.note); setWriting(false); } }} />
      <button type="button" className="pen-act" onClick={keep}>{COPY.saveNote}</button>
    </div> : <>
      {mark.note && <p className="pen-note">{mark.note}</p>}
      {!projected && <button type="button" className="pen-act is-quiet" onClick={() => setWriting(true)}>{mark.note ? COPY.editNote : COPY.addNote}</button>}
    </>}
  </div>;
}
