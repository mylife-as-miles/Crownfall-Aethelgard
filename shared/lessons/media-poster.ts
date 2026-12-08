/**
 * A step's still only (the Quest plate shows posters, never video), from the posters' own list: a build that imports this
 * and not media.ts carries the posters and none of the clips.
 */
import { LESSON_MEDIA_POSTERS } from "../../web/src/assets/lessons-media/posters";
import { LESSON_MEDIA } from "./media-manifest";
import type { LessonId } from "./registry";

/** The still of a step, or null when the step has none (yet). */
export function lessonPoster(lessonId: LessonId, stepId: string): string | null {
  const entry = LESSON_MEDIA[`${lessonId}.${stepId}`];
  return entry ? LESSON_MEDIA_POSTERS[entry.file] ?? null : null;
}
