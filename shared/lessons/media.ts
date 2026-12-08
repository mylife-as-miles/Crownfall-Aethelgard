/**
 * The demonstration media of the lessons: the clip or picture at the top of a lesson card and of a Tutorials codex entry
 * (the desktop card, the codex, and the Quest plate, which shows posters only). Every clip was recorded from Crownfall's
 * own screens on the desktop dev server; the steps with no screen on the recording machine (House Ealdholt, Mixed Reality,
 * the hand menu, Online Duel) have plates drawn in code instead (web/src/assets/lessons-media/PROVENANCE.md).
 *
 * `lessonMedia(lesson, step)` returns null for a step without media, and every card works without it. The files load
 * only when a card or an entry asks for them: these are URLs, nothing more.
 */
import { LESSON_MEDIA_FILES } from "../../web/src/assets/lessons-media/index";
import { LESSON_MEDIA } from "./media-manifest";
import type { LessonId } from "./registry";

export { LESSON_MEDIA, type LessonMediaEntry, type LessonMediaKind } from "./media-manifest";
export { lessonPoster } from "./media-poster";

export interface LessonMedia {
  /** A short, muted, looping WebM (VP9) clip of the action; absent for a drawn plate. */
  video?: string;
  /** A still: the clip's poster, or the drawn plate. WebP. */
  poster: string;
  /** What the picture shows, for screen readers (English). */
  alt: string;
  /** Where the action is in the frame, 0..1 from the top left (for a crop that keeps it in view). */
  focus?: [number, number];
}

/** The demonstration of a step, or null when the step has none (yet). */
export function lessonMedia(lessonId: LessonId, stepId: string): LessonMedia | null {
  const entry = LESSON_MEDIA[`${lessonId}.${stepId}`];
  if (!entry) return null;
  const files = LESSON_MEDIA_FILES[entry.file];
  if (!files) return null;
  return {
    ...(entry.kind === "clip" && files.video ? { video: files.video } : {}),
    poster: files.poster,
    alt: entry.alt,
    ...(entry.focus ? { focus: [entry.focus[0], entry.focus[1]] as [number, number] } : {}),
  };
}
