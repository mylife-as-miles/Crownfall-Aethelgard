/**
 * Walk mode comfort pieces for a headset (Quest), on the same shared walker as desktop: smooth thumbstick
 * locomotion relative to where the head looks, snap turning, an optional comfort vignette, and teleporting to a
 * pointed spot only when that spot is walkable ground in the authored area. Pure: no three, no IWSDK.
 *
 * The Quest scene adapter is main-game-vr/src/legacy/environment/walk-view.ts (see the walk-mode notes in SOURCE.md).
 */
import { createWalkCharacter, probeWalkGround, stickVector, walkIntentFromInput, WALK_CHARACTER_DEFAULTS } from "./walk";
import type { WalkArea, WalkCharacterOptions, WalkIntent, WalkVec3, WalkWorld } from "./walk";

/** Head-relative smooth locomotion: pushing the stick forward walks where the viewer looks. */
export function headsetWalkIntent(stickX: number, stickY: number, headYaw: number, run: boolean): WalkIntent {
  // A camera's rotation.y looks along (-sin, -cos): the same convention as the desktop follow camera's yaw.
  return walkIntentFromInput({ keyX: 0, keyY: 0, stickX, stickY, run }, headYaw);
}

export interface SnapTurn {
  /** Radians to turn this frame (0, or ± one step) for the turning stick's x axis. */
  update(stickX: number): number;
}
/** One step per flick: the stick must return toward centre before it turns again. */
export function createSnapTurn(stepDegrees = 30, trigger = 0.7, rearm = 0.3): SnapTurn {
  let armed = true;
  const step = stepDegrees * Math.PI / 180;
  return {
    update(stickX) {
      const x = Number.isFinite(stickX) ? stickX : 0;
      if (Math.abs(x) < rearm) { armed = true; return 0; }
      if (!armed || Math.abs(x) < trigger) return 0;
      armed = false;
      return x > 0 ? -step : step;
    },
  };
}

/**
 * Strength (0..1) of an optional comfort vignette: none while still, rising with smooth speed and while turning
 * smoothly. Off entirely when the player has not asked for it.
 */
export function comfortVignette(speed: number, turnRate: number, enabled: boolean, runSpeed = WALK_CHARACTER_DEFAULTS.runSpeed): number {
  if (!enabled) return 0;
  const s = Number.isFinite(speed) ? Math.max(0, speed) : 0, t = Number.isFinite(turnRate) ? Math.abs(turnRate) : 0;
  return Math.min(1, Math.max(Math.min(1, s / runSpeed) * 0.75, Math.min(1, t / 1.5)));
}

/**
 * Where a teleport arc may land: the pointed spot snapped onto the ground beneath it, only if a member could stand
 * there (walkable slope, clear capsule, inside the authored area). Null otherwise: the arc shows it cannot land.
 */
export function teleportTarget(world: WalkWorld, area: WalkArea, point: WalkVec3, overrides: Partial<WalkCharacterOptions> = {}): WalkVec3 | null {
  const options = { ...WALK_CHARACTER_DEFAULTS, ...overrides };
  if (![point.x, point.y, point.z].every(Number.isFinite)) return null;
  const ground = probeWalkGround(world, options, point.x, point.y, point.z);
  if (!ground) return null;
  const standing = createWalkCharacter(world, area, { x: point.x, y: ground.y, z: point.z }, 0, overrides);
  return standing ? { ...standing.getState().position } : null;
}

/** The thumbstick dead zone used for headset locomotion. */
export const headsetStick = (x: number, y: number) => stickVector(x, y, 0.2);

export interface TeleportArcOptions {
  /** Launch speed along the pointing direction, metres per second. */
  speed: number;
  gravity: number;
  /** Time between arc samples, seconds. */
  step: number;
  /** Most horizontal metres the arc may carry from its origin. */
  range: number;
}
export const TELEPORT_ARC_DEFAULTS: Readonly<TeleportArcOptions> = Object.freeze({ speed: 8, gravity: 9.8, step: 0.05, range: 12 });
export interface TeleportArcHit { x: number; y: number; z: number; hit: boolean }
const arcFrom: WalkVec3 = { x: 0, y: 0, z: 0 }, arcDirection: WalkVec3 = { x: 0, y: 0, z: 0 };
/**
 * Traces a ballistic pointing arc through the walk world from `origin` along `direction` (world metres). Writes the
 * visited points as xyz triples into `points` (as many as fit) and returns how many it wrote; past `range` metres it
 * falls straight down. `out` receives the
 * first surface the arc meets (`hit` false when it meets none within range or before `points` runs out). Allocation
 * free, so a headset can trace it every frame while the player aims.
 */
export function traceTeleportArc(world: WalkWorld, origin: WalkVec3, direction: WalkVec3, points: Float32Array, out: TeleportArcHit, options: Readonly<TeleportArcOptions> = TELEPORT_ARC_DEFAULTS): number {
  out.hit = false;
  const length = Math.hypot(direction.x, direction.y, direction.z), max = Math.floor(points.length / 3);
  if (!(length > 1e-9) || ![origin.x, origin.y, origin.z].every(Number.isFinite) || max < 1) return 0;
  const vx = direction.x / length * options.speed, vy = direction.y / length * options.speed, vz = direction.z / length * options.speed;
  let px = origin.x, py = origin.y, pz = origin.z, count = 1;
  points[0] = px; points[1] = py; points[2] = pz;
  for (let i = 1; i < max; i++) {
    const t = i * options.step;
    let nx = origin.x + vx * t, ny = origin.y + vy * t - 0.5 * options.gravity * t * t, nz = origin.z + vz * t;
    // Beyond the range the arc drops straight down, so aiming far lands at the range rather than nowhere.
    const range = Math.hypot(nx - origin.x, nz - origin.z);
    if (range > options.range) { const k = options.range / range; nx = origin.x + (nx - origin.x) * k; nz = origin.z + (nz - origin.z) * k; }
    const dx = nx - px, dy = ny - py, dz = nz - pz, segment = Math.hypot(dx, dy, dz);
    if (segment > 1e-9) {
      arcFrom.x = px; arcFrom.y = py; arcFrom.z = pz;
      arcDirection.x = dx / segment; arcDirection.y = dy / segment; arcDirection.z = dz / segment;
      let distance: number | null = null;
      try { distance = world.rayDistance(arcFrom, arcDirection, segment); } catch { distance = null; }
      if (distance !== null && Number.isFinite(distance) && distance <= segment) {
        out.x = px + arcDirection.x * distance; out.y = py + arcDirection.y * distance; out.z = pz + arcDirection.z * distance; out.hit = true;
        points[count * 3] = out.x; points[count * 3 + 1] = out.y; points[count * 3 + 2] = out.z;
        return count + 1;
      }
    }
    px = nx; py = ny; pz = nz;
    points[count * 3] = px; points[count * 3 + 1] = py; points[count * 3 + 2] = pz; count++;
  }
  return count;
}
