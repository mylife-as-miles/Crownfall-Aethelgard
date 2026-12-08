/**
 * What this device remembers of the lessons: one storage key, `crownfall.lessons`, holding each lesson's status (begun,
 * taken to the end, skipped, or its offer turned down) and when. The First Lesson keeps its own key,
 * `crownfall.firstLesson`, with the meaning it has always had (shared/play/tutorial/support.ts): its status is read and
 * written there. Every read and write is wrapped, and everything works without storage: the host then remembers for
 * this visit only (`SessionLessonMemory`).
 */
import { readLessonMemory, writeLessonMemory, type LessonMemory, type LessonMemoryStatus } from "../play/tutorial/support";
import { LESSONS, type LessonId } from "./registry";

export const LESSONS_MEMORY_KEY = "crownfall.lessons";
export type LessonsStatus = LessonMemoryStatus;
export type LessonsRecord = LessonMemory;
type LessonsStorage = Pick<Storage, "getItem" | "setItem">;

const STATUSES: readonly LessonsStatus[] = ["started", "completed", "skipped", "dismissed"];
const KNOWN = new Set<string>(LESSONS.map(lesson => lesson.id));

function readAll(storage: LessonsStorage | null): Partial<Record<LessonId, LessonsRecord>> {
  try {
    const value = JSON.parse(storage?.getItem(LESSONS_MEMORY_KEY) ?? "null") as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Partial<Record<LessonId, LessonsRecord>> = {};
    for (const [id, record] of Object.entries(value as Record<string, Partial<LessonsRecord>>)) {
      if (KNOWN.has(id) && id !== "first" && record && STATUSES.includes(record.status as LessonsStatus) && typeof record.at === "string") out[id as LessonId] = { status: record.status!, at: record.at };
    }
    return out;
  } catch { return {}; }
}

/** A lesson's record on this device, or null. */
export function readLessonsRecord(storage: LessonsStorage | null, id: LessonId): LessonsRecord | null {
  if (id === "first") return readLessonMemory(storage);
  return readAll(storage)[id] ?? null;
}

/** Every lesson's record on this device. */
export function readLessonsMemory(storage: LessonsStorage | null): Partial<Record<LessonId, LessonsRecord>> {
  const all = readAll(storage);
  const first = readLessonMemory(storage);
  return first ? { ...all, first } : all;
}

/** Records `status` for `id`; a completed lesson is never downgraded. False when it could not be stored. */
export function writeLessonsRecord(storage: LessonsStorage | null, id: LessonId, status: LessonsStatus, now = new Date()): boolean {
  if (id === "first") return writeLessonMemory(storage, status, now);
  if (!storage) return false;
  const all = readAll(storage);
  if (all[id]?.status === "completed" && status !== "completed") return true;
  all[id] = { status, at: now.toISOString() };
  // [lessons-ui] Fields that are not a lesson's record (the Tutorials codex's `codex`, shared/lessons/codex.ts) are kept.
  let kept: Record<string, unknown> = {};
  try {
    const raw = JSON.parse(storage.getItem(LESSONS_MEMORY_KEY) ?? "null") as unknown;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) kept = Object.fromEntries(Object.entries(raw).filter(([key]) => !KNOWN.has(key)));
  } catch { kept = {}; }
  try { storage.setItem(LESSONS_MEMORY_KEY, JSON.stringify({ ...kept, ...all })); return true; } catch { return false; }
}

/** A lesson is offered by itself once: until it has been taken, skipped or turned down on this device. */
export function shouldOfferLessons(record: LessonsRecord | null): boolean { return record === null; }

/**
 * The device's memory with a fallback for this visit: when storage is missing or refuses a write, what happened is still
 * remembered until the page closes, so a lesson is never offered twice in one visit.
 */
export class SessionLessonMemory {
  private readonly visit = new Map<LessonId, LessonsRecord>();
  constructor(private readonly storage: () => LessonsStorage | null) {}

  record(id: LessonId): LessonsRecord | null {
    let stored: LessonsRecord | null = null;
    try { stored = readLessonsRecord(this.storage(), id); } catch { stored = null; }
    const visit = this.visit.get(id) ?? null;
    if (stored?.status === "completed" || !visit) return stored ?? visit;
    return visit;
  }

  write(id: LessonId, status: LessonsStatus, now = new Date()): void {
    const previous = this.visit.get(id);
    if (previous?.status !== "completed" || status === "completed") this.visit.set(id, { status, at: now.toISOString() });
    try { writeLessonsRecord(this.storage(), id, status, now); } catch { /* remembered for this visit */ }
  }

  shouldOffer(id: LessonId): boolean { return shouldOfferLessons(this.record(id)); }
}
