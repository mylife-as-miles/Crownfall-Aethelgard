/**
 * Walk mode: direct third-person control of one selected house member.
 *
 * Original Crownfall TypeScript. The control model takes ideas (no code) from pmndrs/ecctrl (MIT): a capsule that
 * floats a step height above the ground on a downward probe, so it rides over steps and gentle slopes while its
 * body meets walls, and a follow camera that pulls in instead of passing through geometry. Unlike ecctrl there is no
 * physics engine, no gravity and no jump: the member is kinematic and only ever stands on probed, walkable ground, so
 * it cannot fall off an edge or out of the world. Collision queries come from a platform adapter (walk-bvh.ts uses
 * three-mesh-bvh), so this file stays pure: no three, DOM, clock, randomness or storage.
 *
 * Walking is ephemeral presentation like route travel (see SOURCE.md): positions never change or persist a house,
 * match outcome or member condition. Leaving walk mode returns the member to the authored route network.
 */
import type { ExplorationPoint } from "./contract";
import { nearestAuthoredNode, routePointSafe } from "./navigation";
import type { RouteNetwork } from "./navigation";

export interface WalkVec3 { x: number; y: number; z: number }
export interface WalkGroundHit {
  /** Height of the surface hit. */
  y: number;
  /** Up component of the surface normal (1 is level ground). */
  normalY: number;
}
/** Collision queries in world metres (y up). Every method is synchronous and side-effect free. */
export interface WalkWorld {
  /**
   * Horizontal correction that moves a vertical capsule out of solid geometry. The capsule's axis runs from
   * (x, bottomY + radius, z) to (x, topY - radius, z). Returns null when nothing is touched.
   */
  pushCapsule(x: number, z: number, bottomY: number, topY: number, radius: number): { x: number; z: number } | null;
  /** First surface straight down from (x, fromY, z) within `depth` metres, or null. */
  groundBelow(x: number, fromY: number, z: number, depth: number): WalkGroundHit | null;
  /** Distance along a normalised ray to the first surface within `far`, or null. Used by the follow camera. */
  rayDistance(origin: WalkVec3, direction: WalkVec3, far: number): number | null;
}
/** The authored area walk mode may cover. Outside it the member stops as at a wall. */
export interface WalkArea {
  contains(x: number, z: number): boolean;
}
/** A resident's footprint. Residents are not walked through: the member stops at or slides around them. */
export interface WalkObstacle { x: number; z: number; radius: number }

export interface WalkCharacterOptions {
  radius: number;
  height: number;
  /** The capsule floats this far above its feet: anything lower is stepped onto. */
  stepHeight: number;
  /** Largest drop stepped down. Anything deeper is an edge the member will not walk off. */
  stepDown: number;
  /** Steepest walkable ground, in degrees. */
  maxSlopeDegrees: number;
  walkSpeed: number;
  runSpeed: number;
  acceleration: number;
  deceleration: number;
  /** Turn rate toward the travel direction, radians per second. */
  turnRate: number;
  /** Fixed integration step; frames are split into steps no longer than this. */
  substep: number;
  /** Excess elapsed time on a stalled frame is discarded, never caught up. */
  maxDelta: number;
}
export const WALK_CHARACTER_DEFAULTS: Readonly<WalkCharacterOptions> = Object.freeze({
  radius: 0.32, height: 1.8, stepHeight: 0.42, stepDown: 0.55, maxSlopeDegrees: 40,
  walkSpeed: 1.6, runSpeed: 3.6, acceleration: 9, deceleration: 14, turnRate: 10,
  substep: 1 / 60, maxDelta: 0.1,
});

export type WalkBlock = "wall" | "slope" | "edge" | "bounds" | "resident" | null;
export interface WalkIntent {
  /** World-space desired travel direction; its length (0..1) scales speed. */
  x: number;
  z: number;
  run: boolean;
}
export interface WalkCharacterState {
  /** Feet position on walkable ground. */
  readonly position: Readonly<WalkVec3>;
  /** Feet height eased over step-ups for presentation; physics uses `position.y`. */
  readonly visualY: number;
  readonly velocity: { readonly x: number; readonly z: number };
  /** Facing, radians; 0 faces +z (three.js rotation.y convention). */
  readonly yaw: number;
  readonly speed: number;
  /** Horizontal metres walked since entering, for stride-matched gait cycles. */
  readonly distance: number;
  readonly running: boolean;
  /** What stopped the last attempted move, if anything. */
  readonly blocked: WalkBlock;
}
export interface WalkCharacter {
  readonly options: Readonly<WalkCharacterOptions>;
  getState(): WalkCharacterState;
  step(intent: WalkIntent, deltaSeconds: number, obstacles?: readonly WalkObstacle[]): WalkCharacterState;
}

const finite = (...values: number[]) => values.every(Number.isFinite);
/** Straight ahead first, then fanned directions (radians): see `step`. Shared, so a step allocates no array. */
const SLIDE_FAN: readonly number[] = [0, 0.5, -0.5, 1.0, -1.0, 1.4, -1.4];
const wrapAngle = (a: number) => { let r = (a + Math.PI) % (Math.PI * 2); if (r < 0) r += Math.PI * 2; return r - Math.PI; };

/** Probes the ground for a member standing at (x, y, z). Null when the spot is not walkable ground. */
export function probeWalkGround(world: WalkWorld, options: WalkCharacterOptions, x: number, y: number, z: number): WalkGroundHit | null {
  let hit: WalkGroundHit | null = null;
  try { hit = world.groundBelow(x, y + options.stepHeight + 0.02, z, options.stepHeight + 0.02 + options.stepDown); }
  catch { return null; }
  if (!hit || !finite(hit.y, hit.normalY)) return null;
  return hit;
}

/**
 * Places a member at a point for walking. The point must stand on walkable ground inside the area with a clear
 * capsule; otherwise walking is unavailable there (null), never a fall.
 */
export function createWalkCharacter(world: WalkWorld, area: WalkArea, start: ExplorationPoint, yaw = 0, overrides: Partial<WalkCharacterOptions> = {}): WalkCharacter | null {
  const options: WalkCharacterOptions = { ...WALK_CHARACTER_DEFAULTS, ...overrides };
  const slopeLimit = Math.cos(options.maxSlopeDegrees * Math.PI / 180);
  if (!finite(start.x, start.y, start.z, yaw) || !safeContains(area, start.x, start.z)) return null;
  const ground = probeWalkGround(world, options, start.x, start.y, start.z);
  if (!ground || ground.normalY < slopeLimit) return null;
  const position = { x: start.x, y: ground.y, z: start.z };
  // A start inside geometry cannot be walked from: the member would be pushed somewhere unverified.
  const push = safePush(world, position.x, position.z, position.y + options.stepHeight, position.y + options.height, options.radius);
  if (push === FAILED || (push && Math.hypot(push.x, push.z) > 0.05)) return null;
  let velocityX = 0, velocityZ = 0, facing = wrapAngle(yaw), visualY = position.y, distance = 0, blocked: WalkBlock = null, running = false;
  let state = snapshot();
  // Scratch reused by every step (a headset frame budget has no room for per-step garbage): the candidate feet of
  // the last accepted attempt and the residents near the member.
  const candidate: WalkVec3 = { x: 0, y: 0, z: 0 };
  const nearbyScratch: WalkObstacle[] = [];
  function snapshot(): WalkCharacterState {
    return Object.freeze({ position: Object.freeze({ ...position }), visualY, velocity: Object.freeze({ x: velocityX, z: velocityZ }), yaw: facing,
      speed: Math.hypot(velocityX, velocityZ), distance, running, blocked });
  }
  /** One candidate horizontal move from the current feet. Returns the new feet (scratch, read at once), or why it was refused. */
  function attempt(dx: number, dz: number, obstacles: readonly WalkObstacle[]): WalkVec3 | WalkBlock {
    let x = position.x + dx, z = position.z + dz, y = position.y;
    let resident = false;
    for (let pass = 0; pass < 3; pass++) {
      for (const o of obstacles) {
        const ox = x - o.x, oz = z - o.z, reach = o.radius + options.radius, d = Math.hypot(ox, oz);
        if (d >= reach) continue;
        resident = true;
        // Exactly on top of a resident: step back the way the member came.
        const nx = d > 1e-6 ? ox / d : -dx / (Math.hypot(dx, dz) || 1), nz = d > 1e-6 ? oz / d : -dz / (Math.hypot(dx, dz) || 1);
        x = o.x + nx * reach; z = o.z + nz * reach;
      }
      const push = safePush(world, x, z, y + options.stepHeight, y + options.height, options.radius);
      if (push === FAILED) return "wall";
      if (!push) break;
      x += push.x; z += push.z;
    }
    // A push larger than the requested move means the capsule was squeezed through geometry: refuse it.
    const moved = Math.hypot(x - position.x, z - position.z), asked = Math.hypot(dx, dz);
    if (moved > asked + options.radius * 0.5) return "wall";
    if (!safeContains(area, x, z)) return "bounds";
    const ground = probeWalkGround(world, options, x, y, z);
    if (!ground) return "edge";
    if (ground.y - y > options.stepHeight + 1e-6) return "wall";
    if (ground.normalY < slopeLimit) return "slope";
    y = ground.y;
    // At the new height the body must still be clear (a low beam over a step, a doorway too short).
    const after = safePush(world, x, z, y + options.stepHeight, y + options.height, options.radius);
    if (after === FAILED || (after && Math.hypot(after.x, after.z) > 0.02)) return "wall";
    if (resident && moved < asked * 0.25) return "resident";
    candidate.x = x; candidate.y = y; candidate.z = z;
    return candidate;
  }
  return {
    options,
    getState: () => state,
    step(intent, deltaSeconds, obstacles = []) {
      if (!finite(deltaSeconds) || deltaSeconds <= 0) return state;
      const dt = Math.min(deltaSeconds, options.maxDelta);
      const steps = Math.max(1, Math.ceil(dt / options.substep - 1e-9)), h = dt / steps;
      let ix = finite(intent.x) ? intent.x : 0, iz = finite(intent.z) ? intent.z : 0;
      const magnitude = Math.min(1, Math.hypot(ix, iz));
      if (magnitude > 1e-4) { const n = Math.hypot(ix, iz); ix /= n; iz /= n; } else { ix = 0; iz = 0; }
      running = !!intent.run && magnitude > 1e-4;
      const targetSpeed = magnitude * (running ? options.runSpeed : options.walkSpeed);
      blocked = null;
      for (let s = 0; s < steps; s++) {
        const tx = ix * targetSpeed, tz = iz * targetSpeed;
        const ddx = tx - velocityX, ddz = tz - velocityZ, change = Math.hypot(ddx, ddz);
        const rate = (targetSpeed > Math.hypot(velocityX, velocityZ) ? options.acceleration : options.deceleration) * h;
        if (change <= rate) { velocityX = tx; velocityZ = tz; } else { velocityX += ddx / change * rate; velocityZ += ddz / change * rate; }
        const speed = Math.hypot(velocityX, velocityZ);
        let nearby: readonly WalkObstacle[] = obstacles;
        if (obstacles.length) {
          nearbyScratch.length = 0;
          for (const o of obstacles) if (Math.hypot(o.x - position.x, o.z - position.z) < o.radius + options.radius + speed * h + 0.5) nearbyScratch.push(o);
          nearby = nearbyScratch;
        }
        if (speed < 1e-5) {
          velocityX = velocityZ = 0;
          // Standing still, a resident walking into the member nudges them aside when the ground allows it.
          if (nearby.length) { const r = attempt(0, 0, nearby); if (typeof r === "object" && r) { position.x = r.x; position.y = r.y; position.z = r.z; } }
          continue;
        }
        const step = speed * h, ux = velocityX / speed, uz = velocityZ / speed;
        let accepted: WalkVec3 | null = null, firstBlock: WalkBlock = null, acceptedAngle = 0;
        // Straight ahead first, then fanned directions with shortened steps: the member slides along any wall,
        // edge or bound whatever its orientation instead of sticking to it.
        for (const angle of SLIDE_FAN) {
          const c = Math.cos(angle), sn = Math.sin(angle), len = step * c;
          const r = attempt((ux * c - uz * sn) * len, (ux * sn + uz * c) * len, nearby);
          if (r && typeof r === "object") { accepted = r; acceptedAngle = angle; break; }
          firstBlock ??= r;
        }
        if (!accepted) { velocityX = velocityZ = 0; blocked = firstBlock; break; }
        if (acceptedAngle !== 0) blocked = firstBlock;
        // Velocity is what the member actually travelled: pressed into a wall it falls to nothing (no walking on
        // the spot), and along a wall it keeps only the sliding part.
        const mx = accepted.x - position.x, mz = accepted.z - position.z, moved = Math.hypot(mx, mz);
        velocityX = mx / h; velocityZ = mz / h;
        if (moved < step * 0.3) blocked ??= "wall";
        distance += moved;
        position.x = accepted.x; position.y = accepted.y; position.z = accepted.z;
      }
      const speed = Math.hypot(velocityX, velocityZ);
      if (magnitude > 1e-4 || speed > 0.05) {
        const want = speed > 0.05 ? Math.atan2(velocityX, velocityZ) : Math.atan2(ix, iz);
        facing = wrapAngle(facing + wrapAngle(want - facing) * (1 - Math.exp(-dt * options.turnRate)));
      }
      // Step-ups ease over about a tenth of a second; step-downs follow quickly. Presentation only.
      const rise = position.y - visualY;
      visualY = Math.abs(rise) < 1e-4 ? position.y : visualY + rise * (1 - Math.exp(-dt * (rise > 0 ? 18 : 30)));
      state = snapshot();
      return state;
    },
  };
}

function safeContains(area: WalkArea, x: number, z: number): boolean {
  try { return area.contains(x, z) === true; } catch { return false; }
}
/** A collision query that threw or answered nonsense: always treated as blocked. */
const FAILED = Object.freeze({ x: 0, z: 0 });
function safePush(world: WalkWorld, x: number, z: number, bottomY: number, topY: number, radius: number): { x: number; z: number } | null {
  try {
    const push = world.pushCapsule(x, z, bottomY, topY, radius);
    if (push === null || push === undefined) return null;
    return finite(push.x, push.z) ? push : FAILED;
  } catch { return FAILED; }
}

// ------------------------------------------------------------------------------------------------- walk area

export interface WalkSegment { ax: number; az: number; bx: number; bz: number }
/**
 * The authored route network widened by `margin` metres: a corridor along every walkway. Grid-bucketed so a query
 * tests only nearby segments.
 */
export function createRouteCorridor(segments: readonly WalkSegment[], margin: number, cellSize = 8): WalkArea {
  const cells = new Map<string, WalkSegment[]>();
  const valid = segments.filter(s => finite(s.ax, s.az, s.bx, s.bz));
  if (!valid.length || !(margin > 0)) return { contains: () => false };
  for (const s of valid) {
    const x0 = Math.floor((Math.min(s.ax, s.bx) - margin) / cellSize), x1 = Math.floor((Math.max(s.ax, s.bx) + margin) / cellSize);
    const z0 = Math.floor((Math.min(s.az, s.bz) - margin) / cellSize), z1 = Math.floor((Math.max(s.az, s.bz) + margin) / cellSize);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const key = `${ix}:${iz}`, list = cells.get(key);
      if (list) list.push(s); else cells.set(key, [s]);
    }
  }
  const m2 = margin * margin;
  return {
    contains(x, z) {
      if (!finite(x, z)) return false;
      const list = cells.get(`${Math.floor(x / cellSize)}:${Math.floor(z / cellSize)}`);
      if (!list) return false;
      for (const s of list) {
        const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2)) : 0;
        const px = s.ax + dx * t - x, pz = s.az + dz * t - z;
        if (px * px + pz * pz <= m2) return true;
      }
      return false;
    },
  };
}
/** Segments of a compiled route network, each edge once. */
export function routeNetworkSegments(network: RouteNetwork): WalkSegment[] {
  const out: WalkSegment[] = [];
  for (const [id, links] of network.links) {
    const a = network.points.get(id)!;
    for (const link of links) if (id < link.to) { const b = network.points.get(link.to)!; out.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z }); }
  }
  return out;
}
/** Inside any of `include`, and inside every one of `require` (e.g. dry ground, the terrain's extent). */
export function combineWalkAreas(include: readonly WalkArea[], require: readonly WalkArea[] = []): WalkArea {
  return { contains: (x, z) => include.some(a => safeContains(a, x, z)) && require.every(a => safeContains(a, x, z)) };
}
/**
 * The convex hull of a set of points widened by `margin`: for a village whose walkways ring it, the lawns and yards
 * between them.
 */
export function convexHullWalkArea(points: readonly { x: number; z: number }[], margin = 0): WalkArea {
  const sorted = points.filter(p => finite(p.x, p.z)).map(p => ({ x: p.x, z: p.z })).sort((a, b) => a.x - b.x || a.z - b.z);
  if (sorted.length < 3) return { contains: () => false };
  const cross = (o: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower: { x: number; z: number }[] = [], upper: { x: number; z: number }[] = [];
  for (const p of sorted) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = sorted.length - 1; i >= 0; i--) { const p = sorted[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  if (hull.length < 3) return { contains: () => false };
  const m2 = margin * margin;
  return {
    contains(x, z) {
      if (!finite(x, z)) return false;
      let inside = true;
      for (let i = 0; i < hull.length; i++) if (cross(hull[i], hull[(i + 1) % hull.length], { x, z }) < 0) { inside = false; break; }
      if (inside) return true;
      if (!(margin > 0)) return false;
      for (let i = 0; i < hull.length; i++) {
        const a = hull[i], b = hull[(i + 1) % hull.length], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
        const px = a.x + dx * t - x, pz = a.z + dz * t - z;
        if (px * px + pz * pz <= m2) return true;
      }
      return false;
    },
  };
}
export function rectangleWalkArea(minX: number, minZ: number, maxX: number, maxZ: number): WalkArea {
  return { contains: (x, z) => x >= minX && x <= maxX && z >= minZ && z <= maxZ };
}

// ------------------------------------------------------------------------------------------------- return

/**
 * The authored node a walking member returns to: the nearest safe node within the usual click tolerance
 * (nearestAuthoredNode), otherwise the nearest safe node anywhere, preferring nodes in `preferred` (for example
 * those from which the landmarks are reachable). Null only for a network without a safe node.
 */
export function walkReturnNode(network: RouteNetwork, point: ExplorationPoint, preferred?: ReadonlySet<string>): string | null {
  if (finite(point.x, point.y, point.z)) {
    const near = nearestAuthoredNode(network, point, 3);
    if (near && (!preferred || preferred.has(near))) return near;
  }
  let best: string | null = null, bestScore = Infinity;
  for (const [id, p] of network.points) {
    if (!routePointSafe(network, p)) continue;
    const d = finite(point.x, point.y, point.z) ? Math.hypot(p.x - point.x, (p.y - point.y) * 2, p.z - point.z) : 0;
    const score = d + (preferred && !preferred.has(id) ? 1e6 : 0);
    if (score < bestScore || (score === bestScore && best !== null && id < best)) { best = id; bestScore = score; }
  }
  return best;
}

// ------------------------------------------------------------------------------------------------- camera

export interface FollowCameraOptions {
  /** Height of the orbit pivot above the feet. */
  pivotHeight: number;
  distance: number;
  minDistance: number;
  maxDistance: number;
  /** Elevation of the camera above the pivot, degrees. */
  minPitchDegrees: number;
  maxPitchDegrees: number;
  /** Gap kept between the camera and the first surface behind the member. */
  padding: number;
  /** Half-size of the camera's near cross-section, probed by extra rays. */
  probeRadius: number;
  /** Clearance kept above the ground under the camera. */
  groundClearance: number;
}
export const FOLLOW_CAMERA_DEFAULTS: Readonly<FollowCameraOptions> = Object.freeze({
  pivotHeight: 1.55, distance: 4.2, minDistance: 0.8, maxDistance: 7.5, minPitchDegrees: -12, maxPitchDegrees: 65,
  padding: 0.3, probeRadius: 0.22, groundClearance: 0.35,
});
export interface FollowCameraPose { position: WalkVec3; target: WalkVec3; yaw: number; pitch: number; distance: number }
export interface FollowCamera {
  readonly options: Readonly<FollowCameraOptions>;
  /** Look input in radians (and a relative zoom factor, 1 = none). */
  look(yawDelta: number, pitchDelta: number, zoom?: number): void;
  setYaw(yaw: number): void;
  /** Camera yaw: the camera sits behind the pivot along (sin yaw, cos yaw). */
  readonly yaw: number;
  update(feet: WalkVec3, world: WalkWorld | null, deltaSeconds: number): FollowCameraPose;
}
/**
 * A follow camera that never passes through geometry: it pulls in at once when something comes between it and the
 * member, and eases back out. It has no bob or sway, so reduced motion keeps it as it is.
 */
export function createFollowCamera(yaw: number, overrides: Partial<FollowCameraOptions> = {}): FollowCamera {
  const options: FollowCameraOptions = { ...FOLLOW_CAMERA_DEFAULTS, ...overrides };
  const minPitch = options.minPitchDegrees * Math.PI / 180, maxPitch = options.maxPitchDegrees * Math.PI / 180;
  let camYaw = finite(yaw) ? wrapAngle(yaw) : 0, pitch = 18 * Math.PI / 180, desired = options.distance, current = options.distance;
  return {
    options,
    get yaw() { return camYaw; },
    look(yawDelta, pitchDelta, zoom = 1) {
      if (finite(yawDelta)) camYaw = wrapAngle(camYaw + yawDelta);
      if (finite(pitchDelta)) pitch = Math.max(minPitch, Math.min(maxPitch, pitch + pitchDelta));
      if (finite(zoom) && zoom > 0) desired = Math.max(options.minDistance, Math.min(options.maxDistance, desired * zoom));
    },
    setYaw(value) { if (finite(value)) camYaw = wrapAngle(value); },
    update(feet, world, deltaSeconds) {
      const target = { x: feet.x, y: feet.y + options.pivotHeight, z: feet.z };
      const cp = Math.cos(pitch), dir = { x: Math.sin(camYaw) * cp, y: Math.sin(pitch), z: Math.cos(camYaw) * cp };
      let allowed = desired;
      if (world) {
        // Centre ray plus four rays offset across the camera's near cross-section, so a corner cannot slip past.
        const right = { x: Math.cos(camYaw), y: 0, z: -Math.sin(camYaw) };
        const up = { x: -Math.sin(pitch) * Math.sin(camYaw), y: cp, z: -Math.sin(pitch) * Math.cos(camYaw) };
        const r = options.probeRadius;
        for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
          const origin = { x: target.x + right.x * a + up.x * b, y: target.y + right.y * a + up.y * b, z: target.z + right.z * a + up.z * b };
          let hit: number | null = null;
          try { hit = world.rayDistance(origin, dir, desired + options.padding); } catch { hit = 0; }
          if (hit !== null && finite(hit)) allowed = Math.min(allowed, hit - options.padding);
        }
      }
      allowed = Math.max(Math.min(options.minDistance, desired), Math.min(desired, allowed));
      const dt = finite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
      current = allowed < current ? allowed : current + (allowed - current) * (1 - Math.exp(-dt * 3));
      const position = { x: target.x + dir.x * current, y: target.y + dir.y * current, z: target.z + dir.z * current };
      if (world) {
        let ground: WalkGroundHit | null = null;
        try { ground = world.groundBelow(position.x, position.y + 2, position.z, 6); } catch { ground = null; }
        if (ground && position.y < ground.y + options.groundClearance) position.y = ground.y + options.groundClearance;
      }
      return { position, target, yaw: camYaw, pitch, distance: current };
    },
  };
}

// ------------------------------------------------------------------------------------------------- input

export interface WalkInputFrame {
  /** Keyboard axes in screen terms: right is +x, forward is +y. Each -1..1. */
  keyX: number;
  keyY: number;
  /** Gamepad left stick, raw (x right, y down as the Gamepad API reports). */
  stickX: number;
  stickY: number;
  run: boolean;
}
/** Radial dead zone with rescaling, so small stick drift never walks and full tilt is full speed. */
export function stickVector(x: number, y: number, deadZone = 0.18): { x: number; y: number } {
  if (!finite(x, y)) return { x: 0, y: 0 };
  const m = Math.hypot(x, y);
  if (m <= deadZone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (m - deadZone) / (1 - deadZone));
  return { x: x / m * scaled, y: y / m * scaled };
}
/** Camera-relative travel: forward walks away from the camera. */
export function walkIntentFromInput(input: WalkInputFrame, cameraYaw: number): WalkIntent {
  const stick = stickVector(input.stickX, input.stickY);
  let right = (finite(input.keyX) ? input.keyX : 0) + stick.x, forward = (finite(input.keyY) ? input.keyY : 0) - stick.y;
  const m = Math.hypot(right, forward);
  if (m > 1) { right /= m; forward /= m; }
  const fx = -Math.sin(cameraYaw), fz = -Math.cos(cameraYaw), rx = Math.cos(cameraYaw), rz = -Math.sin(cameraYaw);
  return { x: fx * forward + rx * right, z: fz * forward + rz * right, run: input.run };
}

// ------------------------------------------------------------------------------------------------- gait

export interface LocomotionClips {
  /** Speed at which the walk clip's feet stay planted, metres per second. */
  walkSpeed: number;
  /** Speed at which a run clip's feet stay planted; omit when there is no run clip. */
  runSpeed?: number;
}
export interface LocomotionBlend { idle: number; walk: number; run: number; walkRate: number; runRate: number }
/**
 * Clip weights and playback rates for a ground speed, so the feet move with the ground: each clip plays at
 * speed / (the speed its feet were authored for). Weights sum to 1. Without a run clip the walk clip speeds up.
 */
export function locomotionBlend(speed: number, clips: LocomotionClips): LocomotionBlend {
  const s = finite(speed) ? Math.max(0, speed) : 0;
  const walk = Math.max(1e-3, clips.walkSpeed);
  const idleMix = Math.min(1, s / (walk * 0.35));
  if (!clips.runSpeed || clips.runSpeed <= walk) {
    return { idle: 1 - idleMix, walk: idleMix, run: 0, walkRate: idleMix > 0 ? Math.max(0.35, s / walk) : 1, runRate: 1 };
  }
  const run = clips.runSpeed, t = Math.max(0, Math.min(1, (s - walk) / (run - walk)));
  // While blending, both clips play at the same cycle rate so their footfalls stay in phase.
  const rate = idleMix > 0 ? Math.max(0.35, s / (walk + (run - walk) * t)) : 1;
  return { idle: 1 - idleMix, walk: idleMix * (1 - t), run: idleMix * t, walkRate: rate, runRate: rate };
}
