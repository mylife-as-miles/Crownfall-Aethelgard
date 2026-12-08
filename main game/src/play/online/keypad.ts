/**
 * The room-code keypad's size. The lobby is the desktop's own screen; in the headset the Quest menu shows that screen
 * on its panel (main-game-vr/src/play/desktop-screen-panel.ts), pressed by a hand ray and pinch or a fingertip. The
 * keypad is sized as a share of the screen's width, so it is the same size on the panel at every window size, and
 * keypad.test.ts holds it to the Quest panels' comfort gates (scripts/generate-quest-legacy-ui.ts): every key at least
 * 3 degrees at the farthest menu distance, and at least 3.5 cm across for a fingertip.
 */

/** The keypad's letters in rows (the code alphabet, shared/play/online/room-code.ts, in reading order). */
export const KEYPAD_ROWS = ["CFHJK", "MNPRT", "WXY"] as const;

/** A key's width as a share of the screen's width, and the gap between keys. */
export const KEY_SHARE = 0.068;
export const KEY_GAP_SHARE = 0.008;

/** The angle a key of width `metres` subtends at `distance` metres, in degrees. */
export function subtendedDegrees(metres: number, distance: number): number {
  return (2 * Math.atan(metres / (2 * distance)) * 180) / Math.PI;
}

/** A key's width in metres on a panel `panelWidth` metres wide. */
export const keyMetres = (panelWidth: number) => KEY_SHARE * panelWidth;
