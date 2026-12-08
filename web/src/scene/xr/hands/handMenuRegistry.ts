/**
 * The headset's palm menu, as other parts of the game see it: a small registry of actions it shows, events when it
 * opens, closes and runs one, and the player's choice of menu hand. Pure (handMenuRegistry.test.ts).
 *
 * The match in a headset may be the desktop app's bundle running inside the Quest app's page
 * (main-game-vr/src/play/embedded-original-play.ts), so module state would be duplicated per bundle. The registry
 * lives on `globalThis` under a well-known symbol instead: whichever bundle registers an action, the menu sees it.
 *
 * ```ts
 * import { registerXRHandMenuAction } from "web/src/scene/xr/hands/handMenuRegistry";
 * const unregister = registerXRHandMenuAction({ id: "move-board", label: "Move board", run: () => placeBoardAgain(),
 *   visible: () => isMixedReality(), order: 30 });
 * ```
 * A capability check needs no import at all: `globalThis[Symbol.for("crownfall.xr.handMenu")]` exists once the menu's
 * code has loaded ({@link hasXRHandMenu}).
 */
export interface XRHandMenuAction {
  /** Stable id; registering the same id again replaces the earlier entry. */
  id: string;
  /** Shown as written (English source text; the menu translates known labels). A function is read as the menu draws. */
  label: string | (() => string);
  run(): void;
  /** Left out of the menu while false. */
  visible?(): boolean;
  /** Shown dimmed and refusing while false (e.g. Undo when the match does not allow it now). */
  enabled?(): boolean;
  /** A first press shows this question in place of the label; a second press within a few seconds runs it. */
  confirm?: string | (() => string);
  /** Lower first. Built-ins: Reset view 10, Undo 20, Menu hand 80; Leave match 90. */
  order?: number;
  /** A 24x24 line glyph as SVG path data, drawn before the label (the HUD's glyphs: MatchHudParts.tsx GLYPH). */
  icon?: string;
}

export type XRHandMenuSide = "either" | "left" | "right";

export type XRHandMenuEvent =
  | { type: "open"; hand: "left" | "right" }
  | { type: "close" }
  | { type: "run"; id: string };

interface Store {
  readonly version: 1;
  readonly actions: Map<string, XRHandMenuAction>;
  readonly changes: Set<() => void>;
  readonly events: Set<(event: XRHandMenuEvent) => void>;
  open: boolean;
  /** Set by the menu itself (xrHands.ts) while it is live in a session. */
  live: boolean;
}

export const XR_HAND_MENU_KEY = Symbol.for("crownfall.xr.handMenu");
const SIDE_KEY = "crownfall.xr.handMenuSide";

function store(): Store {
  const host = globalThis as unknown as Record<symbol, Store | undefined>;
  let found = host[XR_HAND_MENU_KEY];
  if (!found) {
    found = { version: 1, actions: new Map(), changes: new Set(), events: new Set(), open: false, live: false };
    host[XR_HAND_MENU_KEY] = found;
  }
  return found;
}

function notify(listeners: Set<() => void>): void {
  for (const listener of [...listeners]) { try { listener(); } catch (error) { console.error("[xr-hands] menu listener failed", error); } }
}

/** Adds (or replaces) an action. Returns a function that removes exactly this registration. */
export function registerXRHandMenuAction(action: XRHandMenuAction): () => void {
  if (!action || typeof action.id !== "string" || !action.id || typeof action.run !== "function") throw new Error("A hand menu action needs an id and run()");
  const { actions, changes } = store();
  actions.set(action.id, action);
  notify(changes);
  return () => {
    if (actions.get(action.id) !== action) return;
    actions.delete(action.id);
    notify(changes);
  };
}

function safely(test: (() => boolean) | undefined, fallback: boolean): boolean {
  if (!test) return fallback;
  try { return !!test(); } catch { return false; }
}

/** The actions to show now: visible ones, by order then id. */
export function listXRHandMenuActions(): XRHandMenuAction[] {
  return [...store().actions.values()]
    .filter((action) => safely(action.visible, true))
    .sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.id.localeCompare(b.id));
}

export function isXRHandMenuActionEnabled(action: XRHandMenuAction): boolean { return safely(action.enabled, true); }

export function readLabel(label: string | (() => string) | undefined): string {
  if (typeof label === "function") { try { return String(label()); } catch { return ""; } }
  return label ?? "";
}

/** Whether the palm menu's code is loaded in this page (true from the first import), and whether it is live in VR. */
export function hasXRHandMenu(): boolean { return true; }
export function isXRHandMenuLive(): boolean { return store().live; }
export function isXRHandMenuOpen(): boolean { return store().open; }

/** Told whenever the list of actions changes. Returns an unsubscribe function. */
export function onXRHandMenuChange(listener: () => void): () => void {
  const { changes } = store();
  changes.add(listener);
  return () => changes.delete(listener);
}

/** Told when the menu opens, closes or runs an action (vr-tutorial gates a step on it). */
export function onXRHandMenuEvent(listener: (event: XRHandMenuEvent) => void): () => void {
  const { events } = store();
  events.add(listener);
  return () => events.delete(listener);
}

/** For the menu itself: report what happened. */
export function emitXRHandMenuEvent(event: XRHandMenuEvent): void {
  const state = store();
  if (event.type === "open") state.open = true;
  if (event.type === "close") state.open = false;
  for (const listener of [...state.events]) { try { listener(event); } catch (error) { console.error("[xr-hands] menu event listener failed", error); } }
}

export function setXRHandMenuLive(live: boolean): void {
  const state = store();
  state.live = live;
  if (!live) state.open = false;
  publishCompat(live); // [vr-edge]
}

/**
 * [vr-edge] The First Lesson's palm step and the lessons' capability check look for the palm menu as
 * `globalThis.__crownfallXRHandMenu` ({ open, subscribe }, shared/play/tutorial/support.ts). It is published only
 * while the menu is live in a hand-tracked session, so the step never asks for a menu the player cannot open.
 */
interface HandMenuCompat {
  readonly open: boolean;
  subscribe(listener: (open: boolean) => void): () => void;
  registerXRHandMenuAction(action: XRHandMenuAction): () => void;
}
function publishCompat(live: boolean): void {
  const host = globalThis as { __crownfallXRHandMenu?: HandMenuCompat };
  if (!live) { delete host.__crownfallXRHandMenu; return; }
  if (host.__crownfallXRHandMenu) return;
  host.__crownfallXRHandMenu = {
    get open() { return store().open; },
    subscribe(listener) {
      return onXRHandMenuEvent((event) => { if (event.type === "open" || event.type === "close") listener(event.type === "open"); });
    },
    registerXRHandMenuAction,
  };
}

/** Which hand blooms the menu: either (whichever palm turns to the face first), or only the left or the right. */
export function getXRHandMenuSide(storage: Pick<Storage, "getItem"> | null = defaultStorage()): XRHandMenuSide {
  try {
    const value = storage?.getItem(SIDE_KEY);
    return value === "left" || value === "right" || value === "either" ? value : "either";
  } catch { return "either"; }
}

export function setXRHandMenuSide(side: XRHandMenuSide, storage: Pick<Storage, "setItem"> | null = defaultStorage()): void {
  try { storage?.setItem(SIDE_KEY, side); } catch { /* this visit only */ }
}

export function nextXRHandMenuSide(side: XRHandMenuSide): XRHandMenuSide {
  return side === "either" ? "left" : side === "left" ? "right" : "either";
}

function defaultStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}
