/**
 * The First Lesson's small rules beside the script: which language the narrator is heard in, what the lesson
 * remembers on this device, and the match it is played in.
 */
import type { Locale } from "../../menu/localization";
import type { MatchConfig } from "../match";

/** The narrator is heard in the player's language where it was voiced and passed its check; otherwise in English, with
 * the subtitles still in the player's language. */
export function narrationLocale(locale: Locale, voiced: ReadonlySet<Locale>): Locale {
  return voiced.has(locale) ? locale : "en";
}

/** The match a lesson is played in: Classic, Aethelgard first, no clock, the eclipse arena. The rival is scripted. */
export const LESSON_MATCH: Readonly<MatchConfig> = Object.freeze({
  mode: "classic", setting: "scene-01", difficulty: "easy", playerColor: "w", clockMinutes: null, lesson: "first",
});

/** The real battle after the lesson: the same arena, a normal Classic game against the easy computer. */
export function battleAfterLesson(config: MatchConfig): MatchConfig {
  const { lesson: _lesson, armies: _armies, ...rest } = config;
  return { ...rest, mode: "classic", difficulty: "easy", playerColor: "w" };
}

/** What this device remembers of the lesson: begun, taken to the end, skipped, or its offer turned down. */
export const LESSON_MEMORY_KEY = "crownfall.firstLesson";
/** The Knight's Harrow keeps its own record beside the First Lesson's. */
export const KNIGHT_LESSON_MEMORY_KEY = "crownfall.knightLesson";
export const lessonMemoryKey = (lesson: "first" | "knights" = "first"): string => (lesson === "knights" ? KNIGHT_LESSON_MEMORY_KEY : LESSON_MEMORY_KEY);
export type LessonMemoryStatus = "started" | "completed" | "skipped" | "dismissed";
export interface LessonMemory { status: LessonMemoryStatus; at: string }
type LessonStorage = Pick<Storage, "getItem" | "setItem">;

export function readLessonMemory(storage: LessonStorage | null, key: string = LESSON_MEMORY_KEY): LessonMemory | null {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? "null") as Partial<LessonMemory> | null;
    return value && (value.status === "started" || value.status === "completed" || value.status === "skipped" || value.status === "dismissed") && typeof value.at === "string"
      ? { status: value.status, at: value.at } : null;
  } catch { return null; }
}

/** Records `status`; a completed lesson is never downgraded to skipped or dismissed. False when it could not be stored. */
export function writeLessonMemory(storage: LessonStorage | null, status: LessonMemoryStatus, now = new Date(), key: string = LESSON_MEMORY_KEY): boolean {
  if (!storage) return false;
  if (readLessonMemory(storage, key)?.status === "completed" && status !== "completed") return true;
  try { storage.setItem(key, JSON.stringify({ status, at: now.toISOString() })); return true; } catch { return false; }
}

/** The lesson is offered by itself once: until it has been taken, skipped or turned down on this device. */
export function shouldOfferLesson(memory: LessonMemory | null): boolean { return memory === null; }
