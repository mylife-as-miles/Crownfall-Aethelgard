import type * as THREE from "three";

/**
 * A panel the headset shows over the match (main game/src/play/dom-vr-panel.ts): it rides the viewer's VR rig, is
 * drawn on XR_HUD_LAYER after the arena's grade (battlefield-look.ts renderXR), and is offered each selection ray
 * before the board (SceneEngine.onXRSelect).
 */
export const XR_HUD_LAYER = 5;

export interface XrPanel {
  readonly object: THREE.Object3D;
  /** True when the ray lands on the panel; the board then does not take it. */
  select(ray: THREE.Ray): boolean;
  /** True when the ray would land on the panel (no button is pressed): a grab does not start there. */
  contains?(ray: THREE.Ray): boolean;
}

/**
 * The cinema screen the match opening plays on in a headset (SceneEngine.renderXRCinema), in the viewer's own metres:
 * the same screen the Quest menu plays its films on (main-game-vr crownfall-system.ts CINEMA), about 3.2 m wide at 3 m
 * with its centre near eye level. The player stands still while the opening's camera flies on the screen.
 */
export const XR_CINEMA = { width: 3.2, aspect: 16 / 9, distance: 3, centreY: 1.3 } as const;
