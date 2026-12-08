/**
 * The palm menu's behaviour, without drawing it (palmMenu.ts draws, xrHands.ts wires): its layout in the player's own
 * metres, how a fingertip pokes a row, and the second press a destructive action asks for. Pure (handMenuModel.test.ts).
 */

/** The menu's size: rows a fingertip can hit (the Quest panels' own gate is 3.5 cm for a fingertip control). */
export const MENU_LAYOUT = { width: 0.15, row: 0.036, gap: 0.006, pad: 0.012, title: 0.022 } as const;

export interface MenuRow { top: number; bottom: number }

/** The rows' extents (metres, y up, panel centre at 0) and the panel's height, for `count` rows. */
export function menuRows(count: number, layout = MENU_LAYOUT): { height: number; rows: MenuRow[] } {
  const height = layout.pad * 2 + layout.title + count * layout.row + Math.max(0, count - 1) * layout.gap;
  const rows: MenuRow[] = [];
  let top = height / 2 - layout.pad - layout.title;
  for (let i = 0; i < count; i++) {
    rows.push({ top, bottom: top - layout.row });
    top -= layout.row + layout.gap;
  }
  return { height, rows };
}

/** The row under a point on the panel (x, y in metres from its centre), or -1. */
export function rowAt(x: number, y: number, rows: readonly MenuRow[], layout = MENU_LAYOUT): number {
  if (Math.abs(x) > layout.width / 2 - layout.pad * 0.5) return -1;
  for (let i = 0; i < rows.length; i++) if (y <= rows[i].top && y >= rows[i].bottom) return i;
  return -1;
}

/**
 * Depths (metres in front of the panel, towards the player) at which a fingertip hovers, presses and lets go. A press
 * counts only for a fingertip that came from in front: one that passes through from behind, or a hand swept across
 * the panel, does nothing.
 */
export const POKE = { hover: 0.05, press: 0.006, release: 0.016, behind: -0.035 } as const;

export type PokePhase = "away" | "armed" | "pressed";

/** One fingertip's poke on the menu: feed it every frame, read `pressed` for the row pressed this frame. */
export class Poke {
  phase: PokePhase = "away";
  /** The row the fingertip is over and in front of (hover highlight), or -1. */
  hover = -1;
  /** The row pressed this frame, or -1. */
  pressed = -1;
  private row = -1;
  constructor(private readonly depths = POKE) {}
  /** `row` under the fingertip (rowAt) and its `depth` in front of the panel; `tracked` false when the tip is lost. */
  update(row: number, depth: number, tracked: boolean): void {
    this.pressed = -1;
    if (!tracked || row < 0 || depth > this.depths.hover || depth < this.depths.behind) {
      // Off the rows: a press in progress lets go; a fingertip must come back from in front.
      this.phase = "away"; this.hover = -1; this.row = -1;
      return;
    }
    this.hover = row;
    if (this.phase === "away") {
      // Coming in: only from in front of the press depth does it arm.
      if (depth > this.depths.release) { this.phase = "armed"; this.row = row; }
      return;
    }
    if (this.phase === "armed") {
      this.row = row;
      if (depth <= this.depths.press) { this.phase = "pressed"; this.pressed = row; }
      return;
    }
    // Pressed: held until it backs out past the release depth (or leaves the rows).
    if (depth >= this.depths.release) { this.phase = "armed"; this.row = row; }
  }
  reset(): void { this.phase = "away"; this.hover = -1; this.pressed = -1; this.row = -1; }
}

/** How long a "press again to confirm" stays asked (seconds). */
export const CONFIRM_WINDOW = 4;

/** The second press a destructive action needs: the first asks, a second on the same action within the window runs. */
export class ConfirmGate {
  pending: string | null = null;
  private until = 0;
  constructor(private readonly window = CONFIRM_WINDOW) {}
  /** Returns "ask" for a first press, "run" for the confirming one. */
  press(id: string, now: number): "ask" | "run" {
    this.expire(now);
    if (this.pending === id) { this.pending = null; return "run"; }
    this.pending = id; this.until = now + this.window;
    return "ask";
  }
  /** Lets a question lapse once its window is over; true when it did this call. */
  expire(now: number): boolean {
    if (this.pending !== null && now >= this.until) { this.pending = null; return true; }
    return false;
  }
  clear(): void { this.pending = null; }
}
