/**
 * Co-located Mixed Reality (milestone 2): two headsets in one room, each player standing on their own side of the same
 * real table, each headset placing the board on that table with the Mixed Reality placement (the vr-mr thread's
 * `web/src/scene/xr/mixed-reality/placement.ts`: a pose {x, y, z, yaw, width} in the session's local-floor metres).
 *
 * WebXR gives two headsets no shared coordinate frame (no shared spatial anchors), so each places the board itself,
 * on the same spot by eye. What the two must agree on is carried by the duel: the board's width (the host's placement
 * decides, so both boards are the same size on the table), and the seats (each player's own side faces them, so the
 * player on Black sees Black's ranks nearest, as across a real board). This module is the arithmetic; the scene applies
 * it where it places the board.
 */

/** The tabletop range the placement allows (kept equal to placement.ts TABLE_BOARD). */
export const COLOCATED_WIDTH = { min: 0.4, max: 1.4, initial: 0.8 } as const;

export interface Point { x: number; z: number }
export interface TablePose { x: number; y: number; z: number; yaw: number; width: number }

export function clampWidth(width: number): number {
  return Number.isFinite(width) ? Math.min(COLOCATED_WIDTH.max, Math.max(COLOCATED_WIDTH.min, width)) : COLOCATED_WIDTH.initial;
}

const wrap = (angle: number) => { const a = Math.atan2(Math.sin(angle), Math.cos(angle)); return a === -Math.PI ? Math.PI : a; };

/**
 * The yaw (placement.ts's sense: the direction White's near side faces, `atan2(x, z)`) that seats this player: their
 * own side toward where they stand. White's side faces White's player; for Black the board turns half round.
 */
export function seatYaw(centre: Point, viewer: Point, side: "w" | "b", fallback = 0): number {
  const dx = viewer.x - centre.x, dz = viewer.z - centre.z;
  const yaw = dx * dx + dz * dz < 1e-6 ? fallback : Math.atan2(dx, dz);
  return wrap(side === "b" ? yaw + Math.PI : yaw);
}

/** The width both boards use: the host's placement, once shared; until then this headset's own. */
export function agreedWidth(own: number, shared: number | null): number {
  return clampWidth(shared ?? own);
}

/** This headset's board pose for a co-located duel: its own placement, the agreed width, turned to seat its player. */
export function colocatedPose(placed: TablePose, viewer: Point, side: "w" | "b", sharedWidth: number | null): TablePose {
  return { ...placed, width: agreedWidth(placed.width, sharedWidth), yaw: seatYaw(placed, viewer, side, placed.yaw) };
}

/** What each player is told before placing: where to stand. */
export function seatAdvice(side: "w" | "b"): string {
  return side === "w"
    ? "Stand at your side of the table: you play First move, nearest you. Your opponent stands across from you."
    : "Stand at your side of the table: you play Second move, nearest you. Your opponent stands across from you.";
}
