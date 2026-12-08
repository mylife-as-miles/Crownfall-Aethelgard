/**
 * The lesson card, the teacher as a person (Hi-Fi Rush and Kena's grammar, in Crownfall's dress): the step's
 * demonstration at the top when it has one (lazy, muted, looping; a poster alone under reduced motion), the narrator's
 * medallion and a ribbon with the lesson's name and the step's diamonds, the step's title in gold display type with a
 * fine motif behind it, George's line in rich text (keywords lit, glyphs inline), the line saying how for the input in
 * use, gold filigree at the foot, and a prompt row whose glyphs are the very buttons that work (A Continue, Y Hear it
 * again, X Skip step, B Skip lesson; Enter, H and N on the keyboard; every one clickable).
 *
 * Two shapes: "side" (a tall card at the edge) and "wide" (a centred panel, picture on the right). A step change
 * cross-fades the words; the card slides in and its title catches the light once. Under reduced motion nothing moves.
 */
import { useEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import type { LessonMedia } from "../../../../shared/lessons/media";
import { resolveAction, type RichGlyph, type RichInput } from "../../../../shared/lessons/rich-text";
import { Glyph } from "../glyphs/Glyph";
import { RichText } from "../glyphs/RichText";
import { FootOrnament, NarratorMedallion, TitleMotif } from "./Ornaments";
import type { PromptAction } from "./usePrompts";
import "./card.css";

export interface CardPrompt {
  action: PromptAction;
  label: string;
  onPress(): void;
  primary?: boolean;
  /** Data attribute kept for checks and captures (e.g. `data-lessons-repeat`). */
  data: string;
  /** Asking again (Skip lesson's second press). */
  asking?: boolean;
}

export interface LessonCardProps {
  kind: "offer" | "step" | "done";
  shape: "side" | "wide";
  /** The lesson's name, on the ribbon. */
  lesson: string;
  /** "Step 1 of 5", beside it. */
  count?: string;
  dots?: { total: number; index: number; passed: boolean };
  /** The display title (the step's, or the lesson's on the offer). */
  title: string;
  /** George's line or the offer's summary, in rich text. */
  line: string;
  /** The how-to line, in rich text. */
  how?: string;
  passed?: boolean;
  note?: string;
  media?: LessonMedia | null;
  speaking: boolean;
  narratorLabel: string;
  input: RichInput;
  reducedMotion: boolean;
  /** Changes with the step: the words cross-fade when it does. */
  stepKey: string;
  prompts: readonly CardPrompt[];
  style?: CSSProperties;
  cardRef?: Ref<HTMLElement>;
  ariaLabel: string;
  className?: string;
  role?: string;
  dataset?: Record<string, string | number | boolean | undefined>;
}

const PROMPT_ACTION: Readonly<Record<PromptAction, "next" | "hear" | "skip" | "back">> = { next: "next", hear: "hear", skip: "skip", leave: "back" };

/** The glyph a prompt shows for the input in use (none for Skip lesson on the keyboard: Esc belongs to the screen). */
export function promptGlyph(action: PromptAction, input: RichInput): RichGlyph | null {
  if (action === "leave" && input === "mouse") return null;
  if ((input === "hands" || input === "controllers") && action !== "next") return null;
  return resolveAction(PROMPT_ACTION[action], input);
}

interface Words { key: string; title: string; line: string; how?: string; passed?: boolean }

function Body({ words, input }: { words: Words; input: RichInput }) {
  return <>
    <h2 className="lc-title"><TitleMotif /><span className="lc-title-text" key={words.key}>{words.title}</span></h2>
    <p className="lc-line" role="status" aria-live="polite"><RichText text={words.line} input={input} /></p>
    {words.how && <p className="lc-how"><span className="lc-how-mark" aria-hidden="true">{words.passed ? "✓" : "›"}</span><span><RichText text={words.how} input={input} /></span></p>}
  </>;
}

function Media({ media, reducedMotion }: { media: LessonMedia; reducedMotion: boolean }) {
  const [failed, setFailed] = useState(false);
  const position = media.focus ? `${(media.focus[0] * 100).toFixed(0)}% ${(media.focus[1] * 100).toFixed(0)}%` : undefined;
  return <figure className="lc-media">
    {media.video && !reducedMotion && !failed
      ? <video src={media.video} poster={media.poster} muted loop playsInline autoPlay preload="none" aria-label={media.alt} style={{ objectPosition: position }} onError={() => setFailed(true)} />
      : <img src={media.poster} alt={media.alt} loading="lazy" decoding="async" style={{ objectPosition: position }} />}
  </figure>;
}

export function LessonCard(props: LessonCardProps) {
  const { kind, shape, lesson, count, dots, media, speaking, narratorLabel, input, reducedMotion, prompts, style, cardRef, ariaLabel, dataset, note, className, role } = props;
  const words: Words = { key: props.stepKey, title: props.title, line: props.line, how: props.how, passed: props.passed };
  // The words of the step before stay a moment, fading out under the new ones.
  const [leaving, setLeaving] = useState<Words | null>(null);
  const last = useRef(words);
  useEffect(() => {
    const before = last.current;
    last.current = words;
    if (before.key === words.key || reducedMotion) return;
    setLeaving(before);
    const timer = window.setTimeout(() => setLeaving(null), 380);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words.key, reducedMotion]);
  const data = Object.fromEntries(Object.entries(dataset ?? {}).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  return <section ref={cardRef as Ref<HTMLElement>} className={`lc lc--${shape} lc--${kind}${media ? " has-media" : ""}${reducedMotion ? " is-still" : ""}${className ? ` ${className}` : ""}`} style={style}
    aria-label={ariaLabel} role={role} data-lessons-passed={props.passed ?? undefined} {...data}>
    {media && <Media media={media} reducedMotion={reducedMotion} key={media.poster} />}
    <div className="lc-main">
      <header className="lc-head">
        <NarratorMedallion speaking={speaking} label={narratorLabel} />
        <span className="lc-ribbon"><span className="lc-lesson">{lesson}</span>{count && <span className="lc-count">{count}</span>}</span>
        {dots && <span className="lc-dots" aria-hidden="true">{Array.from({ length: dots.total }, (_, i) => <i key={i} data-state={i < dots.index || (i === dots.index && dots.passed) ? "done" : i === dots.index ? "now" : "next"} />)}</span>}
      </header>
      <div className="lc-words">
        <div className="lc-layer lc-enter" key={words.key}><Body words={words} input={input} /></div>
        {leaving && <div className="lc-layer lc-leave" key={`leaving-${leaving.key}`} aria-hidden="true"><Body words={leaving} input={input} /></div>}
      </div>
      {note && <p className="lc-note">{note}</p>}
      <FootOrnament />
      {prompts.length > 0 && <div className="lc-prompts">
        {prompts.map(prompt => {
          const glyph = promptGlyph(prompt.action, input);
          return <button key={prompt.action} type="button" className={`lc-prompt${prompt.primary ? " is-primary" : ""}${prompt.asking ? " is-asking" : ""}`} onClick={prompt.onPress} {...{ [prompt.data]: "" }}>
            {glyph && <span aria-hidden="true" className="lc-prompt-glyph"><Glyph glyph={glyph} /></span>}<span>{prompt.label}</span>
          </button>;
        })}
      </div>}
    </div>
  </section>;
}
