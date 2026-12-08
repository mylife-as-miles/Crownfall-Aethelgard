/**
 * The lessons on the desktop Play screen: the First Lesson's quiet button under the cards, and on a first visit the
 * offer beside it (New to Crownfall? ... Take the First Lesson / Not now). The offer is made once: taking the lesson,
 * finishing or skipping it, or Not now is remembered on this device (shared/play/tutorial/support.ts). Beside it, the
 * Knight's Harrow: the most brutal Gambit on record, taught (shared/play/tutorial/knights.ts); it is never offered by
 * itself.
 */
import { useState } from "react";
import { useMenuLocale } from "../../MenuLocale";
import { lessonUi } from "../../../../shared/play/tutorial/lines";
import { KNIGHT_LESSON_MEMORY_KEY, readLessonMemory, shouldOfferLesson, writeLessonMemory } from "../../../../shared/play/tutorial/support";
import "./lesson-entry.css";

const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

export default function LessonEntry({ onStart }: { onStart(lesson: "first" | "knights"): void }) {
  const { locale } = useMenuLocale();
  const [offered, setOffered] = useState(() => shouldOfferLesson(readLessonMemory(storage())));
  const start = () => { writeLessonMemory(storage(), "started"); onStart("first"); };
  const knights = () => { writeLessonMemory(storage(), "started", new Date(), KNIGHT_LESSON_MEMORY_KEY); onStart("knights"); };
  return <div className={`lesson-entry${offered ? " is-offered" : ""}`} data-lesson-offer={offered}>
    <button type="button" className="lesson-entry-button" onClick={start}>
      <span className="lesson-entry-mark" aria-hidden="true" />{offered ? lessonUi("offerTake", locale) : lessonUi("button", locale)}
    </button>
    <button type="button" className="lesson-entry-button lesson-entry-knights" onClick={knights} title={lessonUi("knightBody", locale)}>
      <span className="lesson-entry-mark" aria-hidden="true" />{lessonUi("knightButton", locale)}
    </button>
    {offered && <>
      <p className="lesson-entry-offer"><b>{lessonUi("offerTitle", locale)}</b> {lessonUi("offerBody", locale)}</p>
      <button type="button" className="lesson-entry-later" onClick={() => { writeLessonMemory(storage(), "dismissed"); setOffered(false); }}>{lessonUi("offerLater", locale)}</button>
    </>}
  </div>;
}
