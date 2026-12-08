/**
 * The lessons as Settings > General lists them (desktop, and the desktop Settings page the Quest app embeds): every
 * lesson this build and device offer, with what this device remembers of it. Settings shows a Tutorials row that opens
 * the codex (lessons/codex), and the First Lesson's own row (SettingsDetail.tsx); the codex asks here which lessons its
 * Show me can play (`lessonReplayable`).
 */
import type { Locale } from "../../../shared/menu/localization";
import { LESSONS, type LessonCapability, type LessonId, type LessonPlatform } from "../../../shared/lessons/registry";
import { lessonSummary, lessonTitle, lessonsUi } from "../../../shared/lessons/lines";
import { SessionLessonMemory } from "../../../shared/lessons/memory";
import { listedLessons, placeOf, QUEST_NATIVE_LESSONS } from "../../../shared/lessons/plan";
import { findHandMenu } from "../../../shared/play/tutorial/support";
import { reportedLessonCapabilities } from "../../../shared/lessons/signals";

export interface LessonsListRow { id: LessonId; title: string; summary: string; status: string }

const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

/** What this build and device offer the lessons (registry.ts capabilities). */
export function lessonsPlace(platform: LessonPlatform, ealdholt: boolean, hands: boolean): LessonCapability[] {
  return [
    ...(ealdholt ? ["ealdholt" as const] : []),
    ...(hands ? ["hands" as const] : []),
    ...(findHandMenu() ? ["hand-menu" as const] : []),
    ...reportedLessonCapabilities(),
  ];
}

/** The Quest app plays its own screens' lessons (its menu, the village): inside it, the desktop Settings page lists only
 * the lessons of the desktop screens it embeds. */
const EMBEDDED_IN_QUEST: ReadonlySet<LessonId> = new Set(["first", "play-setup", "chapters", "chronicles", "settings"]);

/** Whether a lesson can be replayed from here: on desktop, all; inside the Quest app, the embedded screens' lessons, and
 * its own screens' when it plays them when asked (`questNative`, EmbeddedVrMenu.lesson). */
export function lessonReplayable(platform: LessonPlatform, id: LessonId, questNative = false): boolean {
  return platform === "desktop" || EMBEDDED_IN_QUEST.has(id) || questNative && QUEST_NATIVE_LESSONS.includes(id);
}

/** `questNative`: inside the Quest app, whether it plays its own screens' lessons when asked (EmbeddedVrMenu.lesson). */
export function lessonsListRows(platform: LessonPlatform, capabilities: readonly LessonCapability[], locale: Locale, questNative = false): LessonsListRow[] {
  const memory = new SessionLessonMemory(storage);
  return listedLessons(placeOf(platform, capabilities))
    .filter(lesson => lessonReplayable(platform, lesson.id, questNative))
    .map(lesson => {
      const status = memory.record(lesson.id)?.status;
      return {
        id: lesson.id, title: lessonTitle(lesson.id, locale), summary: lessonSummary(lesson.id, locale),
        status: lessonsUi(status === "completed" ? "statusCompleted" : status === "skipped" ? "statusSkipped" : status === "started" ? "statusStarted" : "statusNew", locale),
      };
    });
}

export const LESSON_IDS_LISTABLE: readonly LessonId[] = LESSONS.map(lesson => lesson.id);
