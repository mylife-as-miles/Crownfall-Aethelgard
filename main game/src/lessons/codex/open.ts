/**
 * How any screen opens the Tutorials codex: a window event, `crownfall:open-tutorials`, with the lesson (and step) to
 * open at, or none for the codex's first tab. The codex is mounted once in App (TutorialsMount) and listens for it, so
 * Settings, the match's pause menu and a lesson area's "?" help all open the same screen. While it is open it holds the
 * keys and the pad (`codexHoldsInput`): App's menu pad loop and the pause menu leave them to it.
 */
import type { LessonId } from "../../../../shared/lessons/registry";

export const OPEN_TUTORIALS_EVENT = "crownfall:open-tutorials";

export interface OpenTutorialsDetail {
  lesson?: LessonId;
  step?: string | null;
}

/** Opens the codex, at `detail`'s lesson (and step) when given. */
export function openTutorials(detail: OpenTutorialsDetail = {}): void {
  try { window.dispatchEvent(new CustomEvent<OpenTutorialsDetail>(OPEN_TUTORIALS_EVENT, { detail })); } catch { /* no window */ }
}

let holding = false;
/** Whether the codex is open and holds the keys and the pad. */
export function codexHoldsInput(): boolean { return holding; }
export function setCodexHoldsInput(value: boolean): void { holding = value; }
