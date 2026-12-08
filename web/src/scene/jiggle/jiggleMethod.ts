/**
 * The jiggle's method, without three.js (jiggle.ts puts it on the figures; docs/MOTIONBRICKS_INTAKE.md, "Jiggle").
 * After JigglePhysics by Naelstrof (MIT, github.com/naelstrof/JigglePhysics): each moving part is a Verlet particle that
 * chases the pose the animation gives it, pulled back by an angle elasticity and held to its length by a length
 * elasticity, stepped at a fixed rate and drawn interpolated between the last two steps, so it looks the same at any
 * frame rate. A fresh version of that method; none of its code is used.
 */

/** The fixed step every particle is moved on (seconds). */
export const JIGGLE_STEP = 1 / 120;
/** The most steps one frame may take: a long frame (a tab come back) is let go rather than caught up. */
export const JIGGLE_MAX_STEPS = 8;

/** A point (a three.js Vector3 is one). */
export interface V3 { x: number; y: number; z: number }

/** The fixed-step clock: how many steps this frame takes, and how far the frame is drawn toward the next one. */
export class JiggleClock {
  private accumulator = 0;
  /** Steps taken by the last advance, and the share of a step left over (0..1). */
  steps = 0;
  alpha = 0;

  advance(delta: number): void {
    this.accumulator += Math.max(0, delta);
    const steps = Math.floor(this.accumulator / JIGGLE_STEP);
    if (steps >= JIGGLE_MAX_STEPS) { this.steps = JIGGLE_MAX_STEPS; this.accumulator = 0; }
    else { this.steps = steps; this.accumulator -= steps * JIGGLE_STEP; }
    this.alpha = this.accumulator / JIGGLE_STEP;
  }

  reset(): void { this.accumulator = 0; this.steps = 0; this.alpha = 0; }
}

export interface SquishTuning {
  /** Natural frequency of the spring (Hz). */
  frequency: number;
  /** Damping ratio (1 never overshoots; lower rebounds more). */
  damping: number;
  /** The most the squish ever compresses or stretches (in setSquash units, 1 = fully compressed). */
  limit: number;
}

/** Carved figures: a stiff spring with one small rebound past rest, gone within about a third of a second. */
export const SQUISH_TUNING: SquishTuning = { frequency: 5.5, damping: .4, limit: .8 };

/**
 * The impact squish: one particle on a line (0 is rest, positive compresses), moved by Verlet at JIGGLE_STEP.
 * `kick(a)` gives it the speed that brings it to about `a` at the bottom of its compression.
 */
export class JiggleSquish {
  private x = 0;
  private previous = 0;
  /** Where the particle was before the latest step: a frame is drawn between this and `x`. */
  private before = 0;
  private readonly omega: number;
  private readonly keep: number;
  /** The speed that reaches a compression of 1, the damping allowed for. */
  private readonly reach: number;

  constructor(private readonly tuning: SquishTuning = SQUISH_TUNING) {
    this.omega = 2 * Math.PI * tuning.frequency;
    // The damping as the share of speed kept per step: exp(-2 zeta omega dt), which makes the swing die as exp(-zeta omega t).
    this.keep = Math.exp(-2 * tuning.damping * this.omega * JIGGLE_STEP);
    // Measured rather than worked out, so the stepping's own losses are allowed for: how far a unit speed compresses.
    let x = 0, previous = -JIGGLE_STEP, peak = 0;
    for (let i = 0; i < 120; i++) {
      const next = x + (x - previous) * this.keep - this.omega * this.omega * x * JIGGLE_STEP * JIGGLE_STEP;
      previous = x; x = next; peak = Math.max(peak, x);
    }
    this.reach = 1 / peak;
  }

  /** A blow or a landing: `amount` is the compression it should reach (setSquash units). */
  kick(amount: number): void {
    if (!(amount > 0)) return;
    const speed = (this.x - this.previous) + amount * this.reach * JIGGLE_STEP;
    this.previous = this.x - speed;
  }

  step(): void {
    const velocity = (this.x - this.previous) * this.keep, accel = -this.omega * this.omega * this.x, limit = this.tuning.limit;
    this.before = this.x;
    this.previous = this.x;
    this.x = Math.max(-limit, Math.min(limit, this.x + velocity + accel * JIGGLE_STEP * JIGGLE_STEP));
  }

  /** The squish to draw, `alpha` of the way from the last step to the next. */
  sample(alpha: number): number { return this.before + (this.x - this.before) * alpha; }

  get resting(): boolean { return Math.abs(this.x) < 1e-4 && Math.abs(this.x - this.previous) < 1e-5 && Math.abs(this.before) < 1e-4; }

  reset(): void { this.x = this.previous = this.before = 0; }
}

/** A capsule the cloth is kept out of: segment a-b, radius (world units). */
export interface JiggleCapsule { a: V3; b: V3; radius: number }

const near: V3 = { x: 0, y: 0, z: 0 };

/** Closest point to `p` on segment a-b, into `out`. */
export function closestOnSegment(p: V3, a: V3, b: V3, out: V3): V3 {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, lengthSq = abx * abx + aby * aby + abz * abz;
  const t = lengthSq > 1e-12 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / lengthSq)) : 0;
  out.x = a.x + abx * t; out.y = a.y + aby * t; out.z = a.z + abz * t;
  return out;
}

/** Pushes `p` out of every capsule (its radius grown by `radius`) and up off the floor. */
export function collide(p: V3, capsules: readonly JiggleCapsule[], radius: number, floorY: number): void {
  for (const capsule of capsules) {
    closestOnSegment(p, capsule.a, capsule.b, near);
    const reach = capsule.radius + radius;
    let dx = p.x - near.x, dy = p.y - near.y, dz = p.z - near.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance >= reach) continue;
    if (distance < 1e-6) { dx = 0; dy = 1; dz = 0; } else { dx /= distance; dy /= distance; dz /= distance; }
    p.x = near.x + dx * reach; p.y = near.y + dy * reach; p.z = near.z + dz * reach;
  }
  if (p.y < floorY + radius) p.y = floorY + radius;
}

export interface ChainTuning {
  /** Share of the way back to the animated pose per step (the angle elasticity). */
  angleElasticity: number;
  /** Share of the way back to the animated length per step (the length elasticity). */
  lengthElasticity: number;
  /** Share of speed lost per step to the air. */
  drag: number;
  /** Gravity on a particle (world units a second squared, down). */
  gravity: number;
  /** A particle's own radius against the capsules and the board (share of the figure's height). */
  radius: number;
}

/** Cloth and hair on a carved figure: stiff, so it trails a move and settles rather than flapping. */
export const CLOTH_TUNING: ChainTuning = { angleElasticity: .18, lengthElasticity: .9, drag: .08, gravity: 2.4, radius: .025 };

/**
 * A Verlet chain of points. Point 0 follows its target exactly; each point after it moves on, falls a little, is
 * pulled toward its animated offset from the simulated point above it (angle elasticity), back to its animated length
 * from it (length elasticity), and out of the body and the board.
 */
export class ClothSolver {
  readonly points: V3[];
  private readonly previous: V3[];
  private readonly before: V3[];
  private primed = false;

  constructor(readonly count: number, private readonly tuning: ChainTuning = CLOTH_TUNING) {
    const make = () => Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0 }));
    this.points = make(); this.previous = make(); this.before = make();
  }

  /** Starts every point on its target (the first frame, or a figure put back on the board). */
  prime(targets: readonly V3[]): void {
    for (let i = 0; i < this.count; i++) for (const list of [this.points, this.previous, this.before]) { list[i].x = targets[i].x; list[i].y = targets[i].y; list[i].z = targets[i].z; }
    this.primed = true;
  }

  get isPrimed(): boolean { return this.primed; }
  forget(): void { this.primed = false; }

  step(targets: readonly V3[], capsules: readonly JiggleCapsule[], floorY: number, unit: number): void {
    if (!this.primed) this.prime(targets);
    const { angleElasticity, lengthElasticity, drag, gravity } = this.tuning, radius = this.tuning.radius * unit;
    const drop = gravity * JIGGLE_STEP * JIGGLE_STEP;
    for (let i = 0; i < this.count; i++) { this.before[i].x = this.points[i].x; this.before[i].y = this.points[i].y; this.before[i].z = this.points[i].z; }
    const root = this.points[0];
    root.x = targets[0].x; root.y = targets[0].y; root.z = targets[0].z;
    this.previous[0].x = root.x; this.previous[0].y = root.y; this.previous[0].z = root.z;
    for (let i = 1; i < this.count; i++) {
      const p = this.points[i], q = this.previous[i], up = this.points[i - 1], t = targets[i], tu = targets[i - 1];
      const vx = (p.x - q.x) * (1 - drag), vy = (p.y - q.y) * (1 - drag), vz = (p.z - q.z) * (1 - drag);
      q.x = p.x; q.y = p.y; q.z = p.z;
      p.x += vx; p.y += vy - drop; p.z += vz;
      // Angle elasticity: back toward the animated offset, hung from the simulated point above.
      p.x += (up.x + t.x - tu.x - p.x) * angleElasticity;
      p.y += (up.y + t.y - tu.y - p.y) * angleElasticity;
      p.z += (up.z + t.z - tu.z - p.z) * angleElasticity;
      // Length elasticity: back to the animated length from the point above.
      const length = Math.hypot(t.x - tu.x, t.y - tu.y, t.z - tu.z);
      const ax = p.x - up.x, ay = p.y - up.y, az = p.z - up.z, now = Math.hypot(ax, ay, az);
      if (now > 1e-8) {
        const k = length / now;
        p.x += (up.x + ax * k - p.x) * lengthElasticity;
        p.y += (up.y + ay * k - p.y) * lengthElasticity;
        p.z += (up.z + az * k - p.z) * lengthElasticity;
      }
      collide(p, capsules, radius, floorY);
    }
  }

  /** Point `i` as drawn, `alpha` of the way from the last step to the next, into `out`. */
  drawn(i: number, alpha: number, out: V3): V3 {
    const a = this.before[i], b = this.points[i];
    out.x = a.x + (b.x - a.x) * alpha; out.y = a.y + (b.y - a.y) * alpha; out.z = a.z + (b.z - a.z) * alpha;
    return out;
  }
}

/** A node of a skeleton, as far as finding cloth goes (a three.js Bone is one). */
export interface NamedNode { name: string; parent: NamedNode | null; children: NamedNode[] }

const BODY = /^(hips|pelvis|spine\d*|chest|upperchest|neck|head|head_?end|headfront|(left|right)(upleg|leg|foot|toebase|toe_?end|shoulder|arm|forearm|hand)|root|armature)$/;
/** Names a cloth-like bone goes by, in any of the rigs' naming. */
export const CLOTH_BONE = /(cape|cloak|tabard|plume|banner|flag|mane|tassel|tail|hair|ponytail|braid|skirt|robe|cloth|feather|ribbon|scarf|sash|veil)/i;

/** A bone's name without a rig's prefix ("mixamorig:", "Armature|"), spaces or dots, in lower case. */
export function bareBoneName(name: string): string { return name.replace(/^.*[:|]/, "").replace(/^mixamorig/i, "").replace(/[\s.]/g, "").toLowerCase(); }

/** Whether this bone is one of the body's own (never driven by the cloth). */
export function isBodyBone(name: string): boolean { return BODY.test(bareBoneName(name)); }

/**
 * The cloth chains in a skeleton: each starts at a cloth-named bone whose parent is not one and runs down through its
 * cloth-named children (the first, at a fork).
 */
export function findClothChains<T extends NamedNode>(bones: readonly T[]): T[][] {
  const cloth = new Set<NamedNode>(bones.filter(bone => CLOTH_BONE.test(bone.name) && !isBodyBone(bone.name)));
  const chains: T[][] = [];
  for (const bone of bones) {
    if (!cloth.has(bone) || (bone.parent && cloth.has(bone.parent))) continue;
    const chain: T[] = [bone];
    for (let next = bone.children.find(child => cloth.has(child)); next; next = next.children.find(child => cloth.has(child))) chain.push(next as T);
    chains.push(chain);
  }
  return chains;
}
