/**
 * The lessons' small signal line: a screen that is not read through the page (the Quest menu, the village on Quest, the
 * milestone-2 screens on vr-mr, vr-hands and vr-online) says what the player did by emitting a gate's signal here, and
 * says what it offers by reporting a capability. The lesson host listens. Nothing here holds state beyond the listeners
 * and the reported capabilities; emitting with no lesson running costs a loop over an empty set.
 */
import type { LessonCapability } from "./registry";

type Listener = (signal: string) => void;
const listeners = new Set<Listener>();
const reported = new Map<LessonCapability, boolean>();
const capabilityListeners = new Set<() => void>();

/** Says that the player did something a lesson's gate may wait for (registry.ts gate signals). */
export function emitLessonSignal(signal: string): void {
  for (const listener of [...listeners]) { try { listener(signal); } catch (error) { console.error("[Lessons] A signal listener failed.", error); } }
}

export function onLessonSignal(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Reports what this build or device offers (e.g. vr-mr's `mr-table`, vr-online's `online`). */
export function reportLessonCapability(capability: LessonCapability, present: boolean): void {
  if (reported.get(capability) === present) return;
  reported.set(capability, present);
  for (const listener of [...capabilityListeners]) listener();
}

export function reportedLessonCapabilities(): LessonCapability[] {
  return [...reported].filter(([, present]) => present).map(([capability]) => capability);
}

export function onLessonCapabilities(listener: () => void): () => void {
  capabilityListeners.add(listener);
  return () => { capabilityListeners.delete(listener); };
}
