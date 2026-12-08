/**
 * The board on a real table, as numbers (no three.js here, so it is tested under node).
 *
 * Two spaces meet in Mixed Reality. The match's world keeps the board where it always is (its centre at the origin, its
 * top at `boardTop`, about ten world units across with its frame). The player's room is the session's `local-floor`
 * space, in real metres. The headset rig (SceneEngine's `xrRig`) holds the player's whole tracked space (head, hands,
 * rays) and maps a room point L to the world point `rig.position + R_y(rig.yaw) * (rig.scale * L)`.
 *
 * Placing the board is choosing its pose in the room (`BoardPose`: where its centre stands on the table, which way it
 * faces, how wide it is) and turning that into the rig transform that puts the world's board there (`rigForBoard`);
 * `boardFromRig` reads the pose back from a rig something else has moved (the HUD's flip turns the rig about the board).
 */

export interface Vec3Like { x: number; y: number; z: number }

/**
 * Where the board stands in the room, in the session's local-floor metres. (x, z) is its centre, y the height of the
 * real surface its base rests on; `yaw` is the direction its near side (White's, rank 1) faces, as an angle about +Y
 * measured like `atan2(x, z)` (0 faces +z); `width` is its width across, frame included, in metres.
 */
export interface BoardPose { x: number; y: number; z: number; yaw: number; width: number }

/** The rig's transform (SceneEngine.placeXRRig's terms). */
export interface RigTransform { x: number; y: number; z: number; yaw: number; scale: number }

/** The board model, in world units: its width across (frame included), its top's height and how far below it its base reaches. */
export interface BoardFrame { footprint: number; top: number; thickness: number }

/** The tabletop range: about a large chessboard at the smallest, about a dining table's width at the largest. */
export const TABLE_BOARD = { min: 0.4, max: 1.4, initial: 0.8 } as const;

export function clampBoardWidth(width: number): number {
  if (!Number.isFinite(width)) return TABLE_BOARD.initial;
  return Math.min(TABLE_BOARD.max, Math.max(TABLE_BOARD.min, width));
}

/** Rotates (x, z) about +Y by `angle` (three.js's sense: positive turns +z toward +x). */
function turn(x: number, z: number, angle: number): { x: number; z: number } {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x * c + z * s, z: -x * s + z * c };
}

/** Wraps an angle to (-PI, PI]. */
export function wrapAngle(angle: number): number {
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
  return wrapped === -Math.PI ? Math.PI : wrapped;
}

/**
 * The rig that stands the world's board on the table as `pose` says: scaled so it is `pose.width` across, turned so
 * its near side faces `pose.yaw`, and raised so its base (not its top) rests on the surface.
 */
export function rigForBoard(pose: BoardPose, frame: BoardFrame): RigTransform {
  const width = clampBoardWidth(pose.width);
  const scale = frame.footprint / width;
  const yaw = wrapAngle(-pose.yaw);
  // The room point that lands on the board's centre-top: the surface, plus the board's own height above it.
  const lx = pose.x, ly = pose.y + frame.thickness / scale, lz = pose.z;
  const turned = turn(lx * scale, lz * scale, yaw);
  return { x: 0 - turned.x, y: frame.top - ly * scale, z: 0 - turned.z, yaw, scale };
}

/** Reads the board's pose in the room back from a rig (the inverse of `rigForBoard`). */
export function boardFromRig(rig: RigTransform, frame: BoardFrame): BoardPose {
  const scale = rig.scale > 1e-6 ? rig.scale : 1e-6;
  // The room point under the board's centre-top: R(-yaw) * (centre - position) / scale.
  const back = turn(0 - rig.x, 0 - rig.z, -rig.yaw);
  const ly = (frame.top - rig.y) / scale;
  return { x: back.x / scale, y: ly - frame.thickness / scale, z: back.z / scale, yaw: wrapAngle(-rig.yaw), width: frame.footprint / scale };
}

/** The yaw that turns the board's near side toward `viewer` from `centre` (and its far side, for a player on Black). */
export function facingYaw(centre: Vec3Like, viewer: Vec3Like, flipped = false, fallback = 0): number {
  const dx = viewer.x - centre.x, dz = viewer.z - centre.z;
  const yaw = dx * dx + dz * dz < 1e-6 ? fallback : Math.atan2(dx, dz);
  return wrapAngle(flipped ? yaw + Math.PI : yaw);
}

/** True for a surface whose normal is within `toleranceDegrees` of straight up: a table top or a floor, not a wall. */
export function isHorizontalSurface(normalY: number, toleranceDegrees = 15): boolean {
  return normalY >= Math.cos(toleranceDegrees * Math.PI / 180);
}

/**
 * The height of the table the board stands on when the headset finds no real surface: a standard table (0.75 m) for a
 * standing player, and about half a metre under the eyes for a seated one, never below 0.4 m.
 */
export function fallbackTableHeight(headY: number): number {
  if (!Number.isFinite(headY)) return 0.75;
  return headY >= 1.35 ? 0.75 : Math.max(0.4, Math.min(0.75, headY - 0.45));
}

/** How far in front of the eyes the fallback board stands (its centre), in metres. */
export const FALLBACK_REACH = 0.6;

/**
 * Where a ray (from a hand, a controller or the head) meets the horizontal plane at `planeY`, or null when it points
 * away from it or meets it closer than `near` or farther than `far` metres.
 */
export function rayToHorizontalPlane(origin: Vec3Like, direction: Vec3Like, planeY: number, near = 0.1, far = 4): Vec3Like | null {
  if (Math.abs(direction.y) < 1e-4) return null;
  const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
  const t = (planeY - origin.y) / (direction.y / length);
  if (!(t >= near && t <= far)) return null;
  return { x: origin.x + direction.x / length * t, y: planeY, z: origin.z + direction.z / length * t };
}

/**
 * The fallback placement: where the ray meets a virtual table at `tableY` (within comfortable reach), or else straight
 * ahead of the head at `FALLBACK_REACH`. Never under the player's own feet.
 */
export function fallbackPlacement(head: Vec3Like, forward: Vec3Like, tableY: number, ray?: { origin: Vec3Like; direction: Vec3Like }): Vec3Like {
  const hit = ray ? rayToHorizontalPlane(ray.origin, ray.direction, tableY, 0.1, 3) : null;
  if (hit) {
    const dx = hit.x - head.x, dz = hit.z - head.z, reach = Math.hypot(dx, dz);
    if (reach >= 0.35 && reach <= 2.5) return hit;
  }
  let fx = forward.x, fz = forward.z;
  const length = Math.hypot(fx, fz);
  if (length < 1e-4) { fx = 0; fz = -1; } else { fx /= length; fz /= length; }
  return { x: head.x + fx * FALLBACK_REACH, y: tableY, z: head.z + fz * FALLBACK_REACH };
}

/** Even-odd test of (x, z) against a polygon in the same plane coordinates. */
export function pointInPolygon(x: number, z: number, polygon: readonly { x: number; z: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** The sides of a polygon's bounding rectangle (its plane's own x and z), in metres. */
export function polygonExtent(polygon: readonly { x: number; z: number }[]): { width: number; depth: number } {
  if (!polygon.length) return { width: 0, depth: 0 };
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of polygon) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  return { width: maxX - minX, depth: maxZ - minZ };
}

/**
 * The board's first width on a found surface: it fits the table's narrower side with a hand's breadth to spare, within
 * the tabletop range; the remembered width (or 0.8 m) where the surface is unknown or large.
 */
export function fitWidthToSurface(extent: { width: number; depth: number } | null, preferred: number = TABLE_BOARD.initial): number {
  const wanted = clampBoardWidth(preferred);
  if (!extent || !(extent.width > 0) || !(extent.depth > 0)) return wanted;
  const room = Math.min(extent.width, extent.depth) - 0.1;
  return clampBoardWidth(Math.min(wanted, room));
}

/** A grab's starting point: the board's pose then, and where each hand was (room metres). */
export interface GripStart { pose: BoardPose; a: Vec3Like; b?: Vec3Like }

/** One hand moves the board along the table: its centre follows the hand's horizontal travel; height, turn and size stay. */
export function dragBoard(start: GripStart, a: Vec3Like): BoardPose {
  return { ...start.pose, x: start.pose.x + (a.x - start.a.x), z: start.pose.z + (a.z - start.a.z) };
}

/**
 * Two hands resize and turn the board about its centre: the width follows the hands' spread (clamped to the tabletop
 * range), the turn follows the line between them as seen from above. The centre and height stay.
 */
export function twoHandBoard(start: GripStart, a: Vec3Like, b: Vec3Like): BoardPose {
  const startB = start.b ?? start.a;
  const spread0 = Math.max(0.02, Math.hypot(startB.x - start.a.x, startB.y - start.a.y, startB.z - start.a.z));
  const spread = Math.max(0.02, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  const angle0 = Math.atan2(startB.x - start.a.x, startB.z - start.a.z);
  const angle = Math.atan2(b.x - a.x, b.z - a.z);
  return { ...start.pose, width: clampBoardWidth(start.pose.width * spread / spread0), yaw: wrapAngle(start.pose.yaw + (angle - angle0)) };
}

/** The right stick held forward (negative y) grows the board, back shrinks it; about 1.8x per second at full tilt. */
export function stickResize(width: number, axisY: number, seconds: number, deadzone = 0.15): number {
  if (Math.abs(axisY) <= deadzone) return clampBoardWidth(width);
  return clampBoardWidth(width * Math.exp(-axisY * 0.6 * Math.min(0.1, Math.max(0, seconds))));
}

/** A flick of the right stick turns the board an eighth of a turn about its centre, as a flick turns the view in VR. */
export const SNAP_TURN = Math.PI / 4;

/** The left stick slides the board along the table, relative to where the head faces, at up to 0.4 m/s. */
export function stickSlide(pose: BoardPose, axisX: number, axisY: number, headYaw: number, seconds: number, deadzone = 0.2): BoardPose {
  if (Math.hypot(axisX, axisY) <= deadzone) return pose;
  const step = 0.4 * Math.min(0.1, Math.max(0, seconds));
  // Stick right: the head's right; stick forward (negative y): away from the head. headYaw is atan2 of the gaze (x, z).
  const forwardX = Math.sin(headYaw), forwardZ = Math.cos(headYaw);
  const rightX = -forwardZ, rightZ = forwardX;
  return { ...pose, x: pose.x + (rightX * axisX - forwardX * axisY) * step, z: pose.z + (rightZ * axisX - forwardZ * axisY) * step };
}

/** True when two poses are close enough that redrawing the rig would show nothing (sub-millimetre, sub-0.01 degree). */
export function samePose(a: BoardPose, b: BoardPose): boolean {
  return Math.abs(a.x - b.x) < 5e-4 && Math.abs(a.y - b.y) < 5e-4 && Math.abs(a.z - b.z) < 5e-4
    && Math.abs(wrapAngle(a.yaw - b.yaw)) < 2e-4 && Math.abs(a.width - b.width) < 5e-4;
}

/**
 * A pose kept relative to an anchor (a point the headset tracks on the real table): the board's offset in the anchor's
 * own frame. When the player recentres, the anchor moves in the session's space and the board moves with it, so it
 * stays where it is in the room.
 */
export interface AnchorOffset { x: number; y: number; z: number; yaw: number }

export function offsetFromAnchor(pose: BoardPose, anchor: { x: number; y: number; z: number; yaw: number }): AnchorOffset {
  const local = turn(pose.x - anchor.x, pose.z - anchor.z, -anchor.yaw);
  return { x: local.x, y: pose.y - anchor.y, z: local.z, yaw: wrapAngle(pose.yaw - anchor.yaw) };
}

/** The board's pose from its anchor's pose this frame; `out`, when given, is filled instead of a new object. */
export function poseFromAnchor(offset: AnchorOffset, anchor: { x: number; y: number; z: number; yaw: number }, width: number, out?: BoardPose): BoardPose {
  const c = Math.cos(anchor.yaw), s = Math.sin(anchor.yaw);
  const pose = out ?? { x: 0, y: 0, z: 0, yaw: 0, width };
  pose.x = anchor.x + offset.x * c + offset.z * s;
  pose.y = anchor.y + offset.y;
  pose.z = anchor.z - offset.x * s + offset.z * c;
  pose.yaw = wrapAngle(anchor.yaw + offset.yaw);
  pose.width = width;
  return pose;
}

/** A detected table: its centre and turn in the room, and its bounding rectangle in its own frame. */
export interface TableSurface { x: number; z: number; yaw: number; extent: { width: number; depth: number } }

/**
 * The table's pull on the board: within `radius` of the table's centre the board's centre settles on it, and within an
 * eighth of a turn its sides line up with the table's edges (the edge direction nearest to facing the player). Two
 * players placing on one table this way land on the same spot (see NOTES for vr-online).
 */
export function snapToTable(point: { x: number; z: number }, faceYaw: number, table: TableSurface, radius = 0.12): { x: number; z: number; yaw: number; centred: boolean; aligned: boolean } {
  const centred = Math.hypot(point.x - table.x, point.z - table.z) <= radius;
  let yaw = faceYaw, aligned = false, nearest = Infinity;
  for (let k = 0; k < 4; k++) {
    const edge = wrapAngle(table.yaw + k * Math.PI / 2), off = Math.abs(wrapAngle(edge - faceYaw));
    if (off < nearest) { nearest = off; if (off <= Math.PI / 8) { yaw = edge; aligned = true; } }
  }
  return { x: centred ? table.x : point.x, z: centred ? table.z : point.z, yaw, centred, aligned };
}
