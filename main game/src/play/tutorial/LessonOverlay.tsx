/**
 * The First Lesson's caption card, in the lesson card's own language (lessons/card/LessonCard.tsx): the narrator's
 * medallion glowing while he speaks, the ribbon with the lesson's name, the step and its diamonds, the step's title in
 * gold display type, his words with keywords lit, the how-to line with its glyphs for the input in use, gold filigree,
 * and a prompt row (Hear it again, Skip step, Skip lesson; Begin the battle at the end) that answers the pad (Y, X, B;
 * A to begin) and the keys (H, N; Enter to begin) as well as the pointer.
 *
 * It lives inside the match's `.match-xr-overlay`, so in a headset the match's own XR HUD panel (dom-vr-panel.ts) draws
 * it ahead of the board and passes presses to these very buttons: one panel, no second one competing for the rays. The
 * panel draws this markup as a picture, so the card keeps its own solid glass backing there (in Mixed Reality too).
 */
import { useEffect, useState } from "react";
import { plainText } from "../../../../shared/lessons/rich-text";
import { lessonMedia } from "../../../../shared/lessons/media";
import { LESSON_HOW, LESSON_LINES } from "../../../../shared/play/tutorial/lines";
import { useMenuLocale } from "../../MenuLocale";
import { LessonCard, type CardPrompt } from "../../lessons/card/LessonCard";
import { cardWord } from "../../lessons/card/card-words";
import { usePrompts } from "../../lessons/card/usePrompts";
import type { LessonSnapshot } from "./LessonRuntime";
import "./lesson.css";

export interface LessonOverlayActions { skipStep(): void; skipLesson(): void; begin(): void; repeat(): void }

/** The rich text behind a plain caption or how-to line (the runtime hands the card plain words). */
const RICH = new Map<string, string>();
for (const row of [...Object.values(LESSON_LINES), ...Object.values(LESSON_HOW).flatMap(inputs => Object.values(inputs))]) for (const text of row) RICH.set(plainText(text), text);
const richOf = (plain: string): string => RICH.get(plain) ?? plain.replace(/[*{}\\]/g, ch => `\\${ch}`);

const reducedMotion = (): boolean => { try { return !!document.querySelector(".reduce-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

export default function LessonOverlay({ lesson, actions }: { lesson: LessonSnapshot; actions: LessonOverlayActions }) {
  const { locale } = useMenuLocale();
  // Skip lesson asks once more before it acts; the ask lapses after a few seconds or with the step.
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(false), [lesson.step]);
  useEffect(() => { if (!asking) return; const timer = window.setTimeout(() => setAsking(false), 4000); return () => window.clearTimeout(timer); }, [asking]);
  const leave = () => { if (!asking) { setAsking(true); return; } setAsking(false); actions.skipLesson(); };
  const skip = () => { setAsking(false); actions.skipStep(); };
  // The board's own keys and buttons (A, arrows, Enter) stay the board's while the player is doing the step.
  usePrompts("first-lesson", lesson.finale ? { next: actions.begin } : { hear: actions.repeat, skip, leave }, true);
  const prompts: CardPrompt[] = lesson.finale
    ? [{ action: "next", label: lesson.labels.begin, onPress: actions.begin, primary: true, data: "data-lesson-begin" }]
    : [
      { action: "hear", label: lesson.labels.repeat, onPress: actions.repeat, data: "data-lesson-repeat" },
      { action: "skip", label: lesson.labels.skipStep, onPress: skip, data: "data-lesson-skip-step" },
      { action: "leave", label: asking ? cardWord("confirmLeave", locale) : lesson.labels.skipLesson, onPress: leave, data: "data-lesson-skip-lesson", asking },
    ];
  return <LessonCard kind="step" shape="side" className="lesson-card" lesson={lesson.labels.lesson} count={lesson.labels.step}
    dots={{ total: lesson.total, index: lesson.index, passed: lesson.passed }} title={lesson.title} line={richOf(lesson.caption)} how={richOf(lesson.how)}
    passed={lesson.passed} note={lesson.englishVoice ? lesson.labels.voice : undefined} media={lessonMedia("first", lesson.step)}
    speaking={lesson.speaking} narratorLabel={cardWord("narrator", locale)} input={lesson.input} reducedMotion={reducedMotion()}
    stepKey={`first.${lesson.step}`} prompts={prompts} ariaLabel={lesson.labels.lesson}
    dataset={{ "data-step": lesson.step, "data-passed": lesson.passed, "data-speaking": lesson.speaking, "data-input": lesson.input }} />;
}
