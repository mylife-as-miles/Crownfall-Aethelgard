// The real-time library (LibraryHall.ts, loaded lazily in its own chunk with three's post-processing). It is
// built ahead of the click: while Chronicles is idle, or when the doorway is hovered or focused. A click only
// takes a hall that is already built, so it never waits. Without one (still building, WebGL refused or lost,
// the headset's projected reader) the library is the reader's bookcase behind the CSS doors, as before.
//
// One hall at a time. The entrance takes it and, arriving, hands it to the walk (LibraryWalk), which keeps it
// while the library is open; leaving, the entrance takes it back to close the doors, then releases every GPU
// resource. The next is built again on idle from the pictures, atlas and geometry the module keeps.
import { useSyncExternalStore } from "react";
import type { EncyclopediaCatalogue } from "../../../../../shared/chronicles/encyclopedia/catalogue";
import type { ThreeLevelQuality as Quality } from "../../../settings-types";
import type { LibraryHall, WalkPose } from "./LibraryHall";

export type { HallFrame, HallPick, HallPose, HallReport, HallRun, LibraryHall, WalkFrame, WalkPose } from "./LibraryHall";

export type HallStatus = "idle" | "preparing" | "ready" | "failed";

interface Wanted { readonly quality: Quality; readonly renderScale: number; readonly catalogue: EncyclopediaCatalogue; readonly reducedMotion: boolean }

let status: HallStatus = "idle";
let ready: LibraryHall | null = null;
let readyKey = "";
let building: { key: string; cancelled: boolean } | null = null;
const listeners = new Set<(status: HallStatus) => void>();
const keyOf = (wanted: Omit<Wanted, "reducedMotion">) => `${wanted.quality}:${wanted.renderScale}:${wanted.catalogue.articles.length}`;

function set(next: HallStatus) {
  status = next;
  for (const listener of listeners) listener(next);
}

export const hallStatus = (): HallStatus => status;

export function onHallStatus(listener: (status: HallStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Builds a hall for these settings unless one is built, building or walked; a failure is final for the session. */
export function prepareHall(wanted: Wanted): void {
  if (status === "failed" || walk.hall) return;
  const key = keyOf(wanted);
  if (ready && readyKey === key) return;
  if (building?.key === key) return;
  if (ready) { ready.end(); ready = null; }
  if (building) building.cancelled = true;
  const job = { key, cancelled: false };
  building = job;
  set("preparing");
  import("./LibraryHall")
    .then(({ buildHall }) => buildHall({ ...wanted, cancelled: () => job.cancelled }))
    .then((hall) => {
      if (job.cancelled) { hall.end(); return; }
      building = null;
      ready = hall;
      readyKey = key;
      set("ready");
    })
    .catch((error: unknown) => {
      if (job.cancelled) return;
      building = null;
      console.warn("The library's hall could not be built; the library stays the reader's bookcase.", error);
      set("failed");
    });
}

/** The built hall, for one run; null when none is ready. */
export function takeHall(quality: Quality, renderScale: number, catalogue: EncyclopediaCatalogue): LibraryHall | null {
  if (!ready || readyKey !== keyOf({ quality, renderScale, catalogue })) return null;
  const hall = ready;
  ready = null;
  readyKey = "";
  set("idle");
  return hall;
}

/** Whatever hall is built (the visitor asked to walk from the list): null when none is. */
export function takeAnyHall(): LibraryHall | null {
  if (!ready) return null;
  const hall = ready;
  ready = null;
  readyKey = "";
  set("idle");
  return hall;
}

/** The hall's state, as React state. */
export function useHallStatus(): HallStatus {
  return useSyncExternalStore((listener) => onHallStatus(() => listener()), () => status, () => "idle");
}

let wantedLast: Wanted | null = null;
/** The settings a hall is built for (the entrance keeps them current), so a hall can be asked for from the reader. */
export function rememberWanted(wanted: Wanted): void { wantedLast = wanted; }

/**
 * The visitor asked to walk (from the reader's own bookcase, as with reduced motion): the hall is taken if built,
 * or built now, and the walk begins at `pose` once it is ready. Returns false where no hall can be had.
 */
export function walkWhenReady(pose: (hall: LibraryHall) => WalkPose): boolean {
  if (status === "failed") return false;
  const adopt = () => {
    const hall = takeAnyHall();
    if (hall) adoptWalk(hall, pose(hall));
    return !!hall;
  };
  if (adopt()) return true;
  if (!wantedLast) return false;
  prepareHall(wantedLast);
  const stop = onHallStatus((next) => {
    if (next === "ready") { stop(); adopt(); }
    else if (next === "failed") stop();
  });
  return true;
}

/** The run is over: its hall's GPU resources go. A lost context ends the hall for the session. */
export function releaseHall(hall: LibraryHall, lost = false): void {
  hall.end();
  if (lost) set("failed");
}

/** Chronicles closed: nothing is kept on the GPU. */
export function disposeHalls(): void {
  if (building) building.cancelled = true;
  building = null;
  if (ready) ready.end();
  ready = null;
  readyKey = "";
  if (walk.hall) { walk.hall.end(); walk = { hall: null, pose: null, list: false }; emit(); }
  if (status !== "failed") set("idle");
}

// ---------------------------------------------------------------- the walk's hall

export interface WalkState {
  /** The hall the visitor is walking, while the library is open. */
  readonly hall: LibraryHall | null;
  /** Where the visitor stood (kept while the reader shows a page). */
  readonly pose: WalkPose | null;
  /** The visitor chose the list (the reader's own bookcase) over the hall. */
  readonly list: boolean;
}

let walk: WalkState = { hall: null, pose: null, list: false };
const walkListeners = new Set<() => void>();
const emit = () => { for (const listener of walkListeners) listener(); };
const subscribe = (listener: () => void) => { walkListeners.add(listener); return () => { walkListeners.delete(listener); }; };

export const walkState = (): WalkState => walk;
export const useWalk = (): WalkState => useSyncExternalStore(subscribe, walkState, walkState);

/** The entrance arrived: the visitor stands in the hall, at `pose`. */
export function adoptWalk(hall: LibraryHall, pose: WalkPose): void {
  if (walk.hall && walk.hall !== hall) walk.hall.end();
  walk = { hall, pose, list: false };
  emit();
}

/** The walk keeps where the visitor stands. */
export function rememberPose(pose: WalkPose): void {
  walk = { ...walk, pose };
}

export function showList(list: boolean): void {
  if (walk.list === list) return;
  walk = { ...walk, list };
  emit();
}

/** Leaving: the walk gives its hall back, for the doors to close on it. */
export function returnWalk(): LibraryHall | null {
  const hall = walk.hall;
  walk = { hall: null, pose: null, list: false };
  emit();
  return hall;
}
