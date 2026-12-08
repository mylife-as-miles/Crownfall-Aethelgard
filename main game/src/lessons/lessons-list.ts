import type { Locale } from "../../../shared/menu/localization";
import { LESSONS, type LessonCapability, type LessonId } from "../../../shared/lessons/registry";
import { lessonSummary, lessonTitle, lessonsUi } from "../../../shared/lessons/lines";
import { SessionLessonMemory } from "../../../shared/lessons/memory";
import { listedLessons, placeOf } from "../../../shared/lessons/plan";
import { reportedLessonCapabilities } from "../../../shared/lessons/signals";

export interface LessonsListRow { id: LessonId; title: string; summary: string; status: string }

const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

/** What this build and device offer the lessons (registry.ts capabilities). */
export function lessonsPlace(ealdholt: boolean): LessonCapability[] {
  return [
    ...(ealdholt ? ["ealdholt" as const] : []),
    ...reportedLessonCapabilities(),
  ];
}

export function lessonsListRows(capabilities: readonly LessonCapability[], locale: Locale): LessonsListRow[] {
  const memory = new SessionLessonMemory(storage);
  return listedLessons(placeOf("desktop", capabilities))
    .map(lesson => {
      const status = memory.record(lesson.id)?.status;
      return {
        id: lesson.id, title: lessonTitle(lesson.id, locale), summary: lessonSummary(lesson.id, locale),
        status: lessonsUi(status === "completed" ? "statusCompleted" : status === "skipped" ? "statusSkipped" : status === "started" ? "statusStarted" : "statusNew", locale),
      };
    });
}

export const LESSON_IDS_LISTABLE: readonly LessonId[] = LESSONS.map(lesson => lesson.id);
