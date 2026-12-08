/**
 * What a lesson can offer here: the steps played on this platform with what this build and device have, the lesson for
 * an area (My Legacy's is House Ealdholt's, only where the full village is installed), and the lessons the Lessons list
 * shows. A lesson whose steps are all missing here is not offered at all.
 */
import { LESSONS, type LessonArea, type LessonCapability, type LessonDef, type LessonId, type LessonPlatform, type LessonStepDef } from "./registry";

/** Where the lesson is played and what is offered there. `has` lists the capabilities present (registry.ts). */
export interface LessonPlace {
  platform: LessonPlatform;
  has: ReadonlySet<LessonCapability>;
}

export function placeOf(platform: LessonPlatform, has: Iterable<LessonCapability | false | null | undefined>): LessonPlace {
  return { platform, has: new Set([...has].filter((item): item is LessonCapability => !!item)) };
}

const offered = (needs: readonly LessonCapability[] | undefined, place: LessonPlace): boolean => !needs || needs.every(item => place.has.has(item));

export function stepPlayed(step: LessonStepDef, lesson: LessonDef, place: LessonPlace): boolean {
  return (step.platforms ?? lesson.platforms).includes(place.platform) && offered(step.needs, place);
}

/** The steps of `lesson` played here, in order (empty when the lesson is not offered here). */
export function lessonSteps(lesson: LessonDef, place: LessonPlace): LessonStepDef[] {
  if (!lessonOffered(lesson, place)) return [];
  return lesson.steps.filter(step => stepPlayed(step, lesson, place));
}

/** Whether `lesson` exists here: its platform, its requirements, and (for a lesson of steps) at least one step. */
export function lessonOffered(lesson: LessonDef, place: LessonPlace): boolean {
  if (!lesson.platforms.includes(place.platform) || !offered(lesson.requires, place)) return false;
  return lesson.runtime === "first-lesson" || lesson.steps.some(step => stepPlayed(step, lesson, place));
}

/** The lesson offered in `area` here, or null. */
export function lessonForArea(area: LessonArea, place: LessonPlace): LessonDef | null {
  return LESSONS.find(lesson => lesson.area === area && lessonOffered(lesson, place)) ?? null;
}

/**
 * The lessons the Lessons list shows here, in the registry's order. A lesson that needs a step-specific capability only
 * at play time (a Classic or a Local Duel setup) is listed when any of its steps could be played:
 * those capabilities are assumed for the list.
 */
export function listedLessons(place: LessonPlace): LessonDef[] {
  const listing: LessonPlace = { platform: place.platform, has: new Set([...place.has, ...LISTING_ASSUMED]) };
  return LESSONS.filter(lesson => lessonOffered(lesson, listing));
}

/** Capabilities that depend on the moment, not the build or device: assumed when listing. */
export const LISTING_ASSUMED: readonly LessonCapability[] = ["classic", "local-duel"];

/** The lessons the Quest app plays on its own screens (its menu, the village; the milestone-2 screens). The others are
 * played by the desktop screens it embeds (Play setup, Chapters, Chronicles, Settings, the match). */
export const QUEST_NATIVE_LESSONS: readonly LessonId[] = ["welcome", "ealdholt", "mixed-reality", "hand-menu", "online-duel"];

export function listedLessonIds(place: LessonPlace): LessonId[] { return listedLessons(place).map(lesson => lesson.id); }
