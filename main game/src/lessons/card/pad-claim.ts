/**
 * The lesson cards' gamepad buttons (A Next, Y Hear it again, X Skip step, B Skip lesson) are pressed on the same pad the
 * screen beneath reads. While a card claims a button, the screens' own pad loops (App's menu loop, the match setup and
 * the match, each marked `[lessons-ui]`) read it as released, so one press does one thing: B skips the lesson instead of
 * also going back, Y repeats George instead of also resetting a Settings page.
 *
 * A button pressed while claimed stays hidden from the screens until it is let go, even if the claim ends meanwhile (the
 * card closing on that very press must not hand the held button to the menu).
 */

/** Standard-mapping button indices. */
export const PAD_BUTTON = { A: 0, B: 1, X: 2, Y: 3 } as const;

const claims = new Map<string, ReadonlySet<number>>();
const held = new Set<number>();

/** `owner` claims exactly `buttons` (replacing what it claimed before); an empty list releases its claim. */
export function setPadClaims(owner: string, buttons: Iterable<number>): void {
  const set = new Set(buttons);
  if (set.size) claims.set(owner, set); else claims.delete(owner);
}

export function clearPadClaims(owner: string): void { claims.delete(owner); }

/** Whether a card claims button `index` now. */
export function lessonPadClaimed(index: number): boolean {
  for (const set of claims.values()) if (set.has(index)) return true;
  return false;
}

const RELEASED: GamepadButton = Object.freeze({ pressed: false, touched: false, value: 0 });

/**
 * The pad as the screens should read it: claimed buttons (and buttons pressed while claimed, until let go) released.
 * Returns the very same object when nothing is hidden, and null for null.
 */
export function withoutLessonClaims<T extends Gamepad | null | undefined>(pad: T): T {
  if (!pad) return pad;
  let hide: number[] | null = null;
  pad.buttons.forEach((button, index) => {
    const pressed = !!button?.pressed;
    if (!pressed) { held.delete(index); return; }
    if (lessonPadClaimed(index)) held.add(index);
    if (held.has(index)) (hide ??= []).push(index);
  });
  if (!hide) return pad;
  const hidden = new Set(hide);
  const buttons = pad.buttons.map((button, index) => hidden.has(index) ? RELEASED : button);
  // A plain view of the pad (Gamepad's own properties are getters on its prototype, so they are copied by name).
  return { id: pad.id, index: pad.index, connected: pad.connected, mapping: pad.mapping, timestamp: pad.timestamp, axes: pad.axes, buttons, vibrationActuator: pad.vibrationActuator, hapticActuators: (pad as unknown as { hapticActuators?: unknown }).hapticActuators } as unknown as T;
}

/** For tests: forget every claim and held button. */
export function resetPadClaims(): void { claims.clear(); held.clear(); }
