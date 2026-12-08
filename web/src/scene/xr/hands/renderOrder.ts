/**
 * Where hand play's transparent objects fall in the scene's draw order. three sorts transparent objects by render
 * order, then by distance from the object's origin; the hands' instanced meshes have their origin at the rig's (under
 * the player's feet), so by distance alone they sorted behind the board and the board's own marker layers
 * (board.ts: pools 2, lines and shade 4, light on figures 5, standing light 6) were drawn over them. These come after
 * those layers and a figure's ground light (3) and counter (12), and before its floating crest (pieces.ts, 40). The palm
 * menu writes depth and is drawn first of all, so a fingertip in front of it shows and a palm behind it does not.
 */
export const HAND_ORDER = { menu: 1, menuCursor: 2, grid: 7, arc: 26, ghost: 27, hands: 30, rings: 31 } as const;
