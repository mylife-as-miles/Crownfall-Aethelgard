// Pure logic of the Quest app's full-size walk mode (no IWSDK, no three, no DOM, no storage): the world
// transform between the table-top miniature and standing 1:1 at a member's eyes, the fade-led enter, teleport and
// leave sequence, allocation-free head-relative stick input, teleport aiming from a thumbstick or a held pinch, the
// walk area limited to the land the table-top actually shows, and the walk panel's model. The IWSDK adapter is
// ./environment/walk-view.ts; the walker itself is the shared one (shared/legacy/exploration/walk.ts).
//
// Walk mode moves and scales the WORLD (the environment's miniature group under the Legacy anchor), never the
// player rig: the anchor's origin is the viewer's eyes at recentre, so standing 1:1 means the member's feet sit one
// eye height below that origin, and every turn or teleport is a change of the world's pose around it.

import type { ExplorationPoint, LegacyExplorationSnapshot } from '../../../shared/legacy/exploration/contract';
import { LEGACY_EXPLORATION_COPY } from '../../../shared/legacy/exploration/copy';
import type { MiniatureFrame } from '../../../shared/legacy/environment/vr/frame';
import { frameU, frameV, presence } from '../../../shared/legacy/environment/vr/frame';
import type { WalkArea, WalkCharacterOptions, WalkIntent, WalkVec3, WalkWorld } from '../../../shared/legacy/exploration/walk';
import { teleportTarget } from '../../../shared/legacy/exploration/walk-xr';

// ------------------------------------------------------------------------------------------------- world pose

/** The environment's miniature group transform under the Legacy anchor: position, rotation.y and uniform scale. */
export interface WorldPose { x: number; y: number; z: number; yaw: number; scale: number }
/** The content's fixed offset inside the miniature group: minus the display centre and the datum (blueprint metres). */
export type ContentOffset = Readonly<WalkVec3>;

export const createWorldPose = (): WorldPose => ({ x: 0, y: 0, z: 0, yaw: 0, scale: 1 });

/** The table-top pose (the same transform `applyFrame` sets): `blueprintToAnchor` in shared/legacy/environment/vr/frame.ts. */
export function miniatureWorldPose(frame: MiniatureFrame, out: WorldPose = createWorldPose()): WorldPose {
  out.x = 0; out.y = frame.surfaceY; out.z = -frame.distance; out.yaw = frame.yaw; out.scale = frame.scale;
  return out;
}

/**
 * Standing 1:1 at a member: their feet one eye height below the anchor origin (the viewer's eyes at recentre), the
 * world turned by `yaw` about that point. Allocation-free.
 */
export function walkWorldPose(feet: Readonly<WalkVec3>, yaw: number, eyeHeight: number, offset: ContentOffset, out: WorldPose = createWorldPose()): WorldPose {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const px = feet.x + offset.x, py = feet.y + offset.y, pz = feet.z + offset.z;
  // anchor = P + Ry(yaw)·(p + offset), solved so the feet land at (0, -eyeHeight, 0).
  out.x = -(px * c + pz * s);
  out.y = -eyeHeight - py;
  out.z = -(-px * s + pz * c);
  out.yaw = yaw; out.scale = 1;
  return out;
}

/** A content (blueprint) point in anchor space under a pose. */
export function poseToAnchor(pose: Readonly<WorldPose>, offset: ContentOffset, point: Readonly<WalkVec3>, out: WalkVec3 = { x: 0, y: 0, z: 0 }): WalkVec3 {
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
  const x = (point.x + offset.x) * pose.scale, y = (point.y + offset.y) * pose.scale, z = (point.z + offset.z) * pose.scale;
  out.x = pose.x + x * c + z * s; out.y = pose.y + y; out.z = pose.z - x * s + z * c;
  return out;
}

/** The inverse of poseToAnchor: an anchor-space point in content (blueprint) metres. */
export function anchorToContent(pose: Readonly<WorldPose>, offset: ContentOffset, point: Readonly<WalkVec3>, out: WalkVec3 = { x: 0, y: 0, z: 0 }): WalkVec3 {
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw), k = 1 / pose.scale;
  const x = point.x - pose.x, y = point.y - pose.y, z = point.z - pose.z;
  out.x = (x * c - z * s) * k - offset.x; out.y = y * k - offset.y; out.z = (x * s + z * c) * k - offset.z;
  return out;
}

/** A view direction's yaw (three.js camera convention: it looks along (-sin, -cos)), from a direction vector. */
export function viewYaw(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

// ------------------------------------------------------------------------------------------------- walk area

/**
 * Where the table-top shows solid land: inside the near cut (geometry nearer the viewer is cut away, so walking
 * there would cross into nothing) and where the presence fade is still whole (the rim beyond dissolves into mist).
 * `margin` keeps the walker this many metres inside both.
 */
export function tabletopWalkArea(frame: MiniatureFrame, margin = 2): WalkArea {
  return {
    contains(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
      const u = frameU(frame, x, z), v = frameV(frame, x, z);
      if (v > frame.nearCut - margin) return false;
      const side = u < 0 ? u - margin : u + margin;
      return presence(frame, side, v) >= 0.999;
    },
  };
}

// ------------------------------------------------------------------------------------------------- sequence

export type QuestWalkPhase = 'table' | 'enter-out' | 'enter-in' | 'walking' | 'teleport-out' | 'teleport-in' | 'leave-out' | 'leave-in';
/** The exploration controller as walk mode drives it (SceneExplorationController). */
export interface QuestWalkHost {
  enterWalk(): boolean;
  leaveWalk(): boolean;
  teleportWalk(point: ExplorationPoint): boolean;
  readonly walking: boolean;
}
/** What the view swaps while the screen is dark. */
export interface QuestWalkStage { showWalk(): void; showTable(): void }
export interface QuestWalkTiming { fadeOut: number; fadeIn: number; teleportOut: number; teleportIn: number }
export const QUEST_WALK_TIMING: Readonly<QuestWalkTiming> = Object.freeze({ fadeOut: 0.22, fadeIn: 0.28, teleportOut: 0.12, teleportIn: 0.18 });

/**
 * Enter, teleport and leave as short fades with the swap made while the view is dark, so the viewer never sees the
 * world fly, scale or turn. Entering validates at once (the controller places the walker or says why not); leaving
 * puts the member back on the nearest safe authored node (the controller's leaveWalk). Nothing here saves anything.
 * `showingWalk` changes before the stage is told, so the stage can rely on it.
 */
export class QuestWalkSequence {
  phase: QuestWalkPhase = 'table';
  /** Darkness of the view, 0..1. */
  fade = 0;
  /** Whether the stage currently shows the full-size world. */
  showingWalk = false;
  private target: ExplorationPoint = { x: 0, y: 0, z: 0 };
  constructor(private readonly host: QuestWalkHost, private readonly stage: QuestWalkStage, private readonly timing: Readonly<QuestWalkTiming> = QUEST_WALK_TIMING) {}

  get active(): boolean { return this.phase !== 'table'; }
  /** Locomotion, turning and aiming are live only here. */
  get steering(): boolean { return this.phase === 'walking'; }

  requestEnter(): boolean {
    if (this.phase !== 'table') return this.phase !== 'leave-out' && this.phase !== 'leave-in';
    if (!this.host.walking && !this.host.enterWalk()) return false;
    this.phase = 'enter-out';
    return true;
  }

  requestLeave(): boolean {
    if (this.phase === 'table' || this.phase === 'leave-out' || this.phase === 'leave-in') return false;
    if (!this.showingWalk) {
      // Still fading out of the table: end walking and fade straight back.
      this.host.leaveWalk();
      this.phase = 'leave-in';
      return true;
    }
    this.phase = 'leave-out';
    return true;
  }

  /** A validated teleport target (content metres). Only while walking. */
  requestTeleport(point: Readonly<ExplorationPoint>): boolean {
    if (this.phase !== 'walking') return false;
    this.target.x = point.x; this.target.y = point.y; this.target.z = point.z;
    this.phase = 'teleport-out';
    return true;
  }

  /** Advances the sequence; returns the fade. */
  update(delta: number): number {
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(0.1, delta)) : 0;
    // The controller can end walking on its own (another member, travel, leaving exploration, a rebuild): go dark
    // at once, show the table and fade back in, so the world never jumps in view.
    if (this.showingWalk && !this.host.walking && this.phase !== 'leave-out') {
      this.showingWalk = false; this.stage.showTable(); this.fade = 1; this.phase = 'leave-in';
    }
    switch (this.phase) {
      case 'table': this.fade = 0; break;
      case 'enter-out':
        this.fade = Math.min(1, this.fade + dt / this.timing.fadeOut);
        if (this.fade >= 1) {
          if (this.host.walking) { this.showingWalk = true; this.stage.showWalk(); this.phase = 'enter-in'; }
          else this.phase = 'leave-in';
        }
        break;
      case 'teleport-out':
        this.fade = Math.min(1, this.fade + dt / this.timing.teleportOut);
        if (this.fade >= 1) { this.host.teleportWalk(this.target); this.phase = 'teleport-in'; }
        break;
      case 'leave-out':
        this.fade = Math.min(1, this.fade + dt / this.timing.fadeOut);
        if (this.fade >= 1) { this.host.leaveWalk(); this.showingWalk = false; this.stage.showTable(); this.phase = 'leave-in'; }
        break;
      case 'enter-in': case 'teleport-in':
        this.fade = Math.max(0, this.fade - dt / (this.phase === 'enter-in' ? this.timing.fadeIn : this.timing.teleportIn));
        if (this.fade <= 0) this.phase = 'walking';
        break;
      case 'leave-in':
        this.fade = Math.max(0, this.fade - dt / this.timing.fadeIn);
        if (this.fade <= 0) this.phase = 'table';
        break;
      case 'walking': this.fade = 0; break;
    }
    return this.fade;
  }

  /** Completes any transition at once (pause, hide): no fade is left over the view. */
  finish(): void {
    for (let guard = 0; guard < 4 && this.phase !== 'table' && this.phase !== 'walking'; guard++) {
      this.fade = this.phase.endsWith('-out') ? 1 : 0;
      this.update(1e-6);
    }
    this.fade = 0;
  }

  /** Back to the table at once without a fade (disposal, environment change). */
  reset(): void {
    if (this.host.walking) this.host.leaveWalk();
    const showing = this.showingWalk;
    this.showingWalk = false; this.phase = 'table'; this.fade = 0;
    if (showing) this.stage.showTable();
  }
}

// ------------------------------------------------------------------------------------------------- input

/** Same mapping as headsetWalkIntent (walk-xr.ts), written into `out` so a frame allocates nothing. */
export function headsetIntentInto(out: WalkIntent, stickX: number, stickY: number, headYaw: number, run: boolean, deadZone = 0.18): WalkIntent {
  let x = Number.isFinite(stickX) ? stickX : 0, y = Number.isFinite(stickY) ? stickY : 0;
  const m = Math.hypot(x, y);
  if (m <= deadZone) { x = 0; y = 0; }
  else { const scaled = Math.min(1, (m - deadZone) / (1 - deadZone)); x = x / m * scaled; y = y / m * scaled; }
  let right = x, forward = -y;
  const n = Math.hypot(right, forward);
  if (n > 1) { right /= n; forward /= n; }
  const yaw = Number.isFinite(headYaw) ? headYaw : 0;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  out.x = fx * forward + rx * right; out.z = fz * forward + rz * right; out.run = run;
  return out;
}

/** Radians per second of smooth turning at full tilt (only when the player chose smooth turning). */
export const SMOOTH_TURN_RATE = Math.PI / 2;
/** Smooth turn rate for the turning stick's x axis (right turns clockwise seen from above: negative yaw). */
export function smoothTurnRate(stickX: number, deadZone = 0.2): number {
  const x = Number.isFinite(stickX) ? stickX : 0;
  if (Math.abs(x) <= deadZone) return 0;
  return -Math.sign(x) * (Math.abs(x) - deadZone) / (1 - deadZone) * SMOOTH_TURN_RATE;
}

export type TeleportAimState = 'idle' | 'aiming' | 'release' | 'cancel';
/**
 * Teleport aiming from either source. A controller aims while its turning stick is pushed forward and teleports when
 * it springs back. A hand aims while a pinch begun away from any panel (its ray not on a control) is held past
 * `holdSeconds`, and teleports on release; a quick pinch never teleports, so pinching a button stays a press.
 */
export class TeleportAim {
  private source: 'none' | 'stick' | 'pinch' = 'none';
  private held = 0;
  private pinchFree = false;
  constructor(private readonly options = { aimStick: -0.6, releaseStick: -0.3, holdSeconds: 0.3 }) {}
  get aiming(): boolean { return this.source !== 'none' && (this.source === 'stick' || this.held >= this.options.holdSeconds); }
  /** One frame: the turning stick's y (forward is negative) and the free hand's pinch state. */
  update(delta: number, stickY: number, pinch: { start: boolean; active: boolean; end: boolean; rayBusy: boolean }): TeleportAimState {
    const y = Number.isFinite(stickY) ? stickY : 0;
    if (this.source === 'stick') {
      if (y > this.options.releaseStick) { this.source = 'none'; return 'release'; }
      return 'aiming';
    }
    if (this.source === 'pinch') {
      if (pinch.end || !pinch.active) {
        const was = this.held >= this.options.holdSeconds;
        this.source = 'none'; this.held = 0;
        return was ? 'release' : 'cancel';
      }
      this.held += Number.isFinite(delta) ? Math.max(0, delta) : 0;
      return this.held >= this.options.holdSeconds ? 'aiming' : 'idle';
    }
    if (y < this.options.aimStick) { this.source = 'stick'; return 'aiming'; }
    if (pinch.start) { this.pinchFree = !pinch.rayBusy; if (this.pinchFree) { this.source = 'pinch'; this.held = 0; } }
    return 'idle';
  }
  cancel(): void { this.source = 'none'; this.held = 0; }
}

/**
 * Teleport validation for an aimed arc, cached: the shared teleportTarget (walkable slope, clear capsule, inside the
 * area) runs only when the arc's landing point moves, so holding still while aiming allocates nothing.
 */
export class TeleportValidator {
  private lastX = NaN; private lastY = NaN; private lastZ = NaN;
  private valid = false;
  readonly target: WalkVec3 = { x: 0, y: 0, z: 0 };
  /**
   * `accept`, when given, is a further landing rule a world adds to the shared one (House Ealdholt's: no resident
   * stands there); it runs only on a point the shared rule already accepted.
   */
  constructor(private readonly tolerance = 0.05, private readonly overrides: Partial<WalkCharacterOptions> = {},
    private readonly accept: ((target: Readonly<WalkVec3>) => boolean) | null = null) {}
  /** Null when the point cannot be landed on. */
  validate(world: WalkWorld, area: WalkArea, x: number, y: number, z: number): WalkVec3 | null {
    // Negated so the first call (NaN last point) always validates.
    if (!(Math.abs(x - this.lastX) <= this.tolerance && Math.abs(y - this.lastY) <= this.tolerance && Math.abs(z - this.lastZ) <= this.tolerance)) {
      this.lastX = x; this.lastY = y; this.lastZ = z;
      const target = teleportTarget(world, area, { x, y: y + 0.05, z }, this.overrides);
      if (target) { this.target.x = target.x; this.target.y = target.y; this.target.z = target.z; }
      this.valid = target !== null && (!this.accept || this.accept(this.target));
    }
    return this.valid ? this.target : null;
  }
  /** The cached target checked again against `accept` (residents move while the arc holds still). */
  recheck(): boolean {
    if (this.valid && this.accept && !this.accept(this.target)) this.valid = false;
    return this.valid;
  }
  reset(): void { this.lastX = this.lastY = this.lastZ = NaN; this.valid = false; }
}

// ------------------------------------------------------------------------------------------------- comfort

/** The teleport arc's colours: Crownfall's gold where it may land, its ember red where it may not. */
export const TELEPORT_ARC_COLOURS = Object.freeze({ valid: '#f0c060', invalid: '#c0503c' });

/** Eases the shown vignette toward its target, settling to exactly 0 (the walk's own easing, shared). */
export function easeVignette(current: number, target: number, dt: number): number {
  const next = current + (target - current) * (1 - Math.exp(-dt * 10));
  return next < 0.002 ? 0 : next;
}

/** How strongly a sudden view change shows the vignette, and how fast that fades (House Ealdholt's walk). */
export interface WalkVignettePulses { snapTurn: number; teleport: number; decayPerSecond: number }
/** What a walk does with the player's comfort choices: the effective toggles and the vignette's pulses. */
export interface WalkComfortProfile {
  /** The vignette shows at all. */
  vignette: boolean;
  smoothTurn: boolean;
  /** Snap turning's step, degrees. */
  snapDegrees: number;
  /** The vignette's pulse on a snap turn and on landing a teleport (zero with the vignette off). */
  pulses: Readonly<WalkVignettePulses>;
}
const PULSES: Readonly<WalkVignettePulses> = Object.freeze({ snapTurn: 0.6, teleport: 0.7, decayPerSecond: 3.5 });
const REDUCED_PULSES: Readonly<WalkVignettePulses> = Object.freeze({ snapTurn: 0.75, teleport: 0.85, decayPerSecond: 2.5 });
const NO_PULSES: Readonly<WalkVignettePulses> = Object.freeze({ snapTurn: 0, teleport: 0, decayPerSecond: 3.5 });
/**
 * The comfort mapping: the vignette as chosen (on by default), snap or smooth turning as chosen, and reduced motion
 * forcing the safe choice of each (the vignette on, a little stronger and slower to clear; snap turning).
 */
export function walkComfortProfile(comfort: Readonly<QuestWalkComfort>, reducedMotion: boolean): WalkComfortProfile {
  const effective = effectiveWalkComfort(comfort, reducedMotion);
  return { vignette: effective.vignette, smoothTurn: effective.smoothTurn, snapDegrees: 30,
    pulses: !effective.vignette ? NO_PULSES : reducedMotion ? REDUCED_PULSES : PULSES };
}

/**
 * The comfort vignette of a walk that also dims for sudden view changes: the shared motion vignette (smooth speed,
 * smooth turning) and a pulse that a snap turn or a teleport's landing sets and that fades on its own. Nothing here
 * moves anything; it only says how dark the edges are. Allocation-free.
 */
export class WalkVignette {
  /** The strength shown, 0..1. */
  value = 0;
  private pulse = 0;
  /** A sudden view change happened: `amount` is the profile's pulse for it. */
  kick(amount: number): void { if (Number.isFinite(amount)) this.pulse = Math.max(this.pulse, Math.min(1, amount)); }
  update(dt: number, motion: number, profile: Readonly<WalkComfortProfile>): number {
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.pulse = profile.vignette ? this.pulse * Math.exp(-step * profile.pulses.decayPerSecond) : 0;
    if (this.pulse < 0.002) this.pulse = 0;
    const target = profile.vignette ? Math.max(Number.isFinite(motion) ? motion : 0, this.pulse) : 0;
    // A pulse shows at once (the change it hides is instant); easing applies to the motion vignette.
    this.value = this.pulse > this.value ? this.pulse : easeVignette(this.value, target, step);
    return this.value;
  }
  reset(): void { this.value = 0; this.pulse = 0; }
}

// ------------------------------------------------------------------------------------------------- panel

/** Session-only comfort choices for walking (never saved). */
export interface QuestWalkComfort { vignette: boolean; smoothTurn: boolean }
export const QUEST_WALK_COMFORT_DEFAULTS: Readonly<QuestWalkComfort> = Object.freeze({ vignette: true, smoothTurn: false });
/** Reduced motion keeps snap turning and the vignette, whatever was chosen. */
export function effectiveWalkComfort(comfort: Readonly<QuestWalkComfort>, reducedMotion: boolean): QuestWalkComfort {
  return reducedMotion ? { vignette: true, smoothTurn: false } : { vignette: comfort.vignette, smoothTurn: comfort.smoothTurn };
}

export interface WalkPanelButton { visible: boolean; enabled: boolean; label: string }
export interface WalkPanelModel {
  visible: boolean;
  walking: boolean;
  title: string;
  status: string;
  hints: readonly string[];
  enter: WalkPanelButton;
  leave: WalkPanelButton;
  vignette: WalkPanelButton;
  turn: WalkPanelButton;
}
export interface WalkPanelInput {
  /** The Legacy overview is in Explore. */
  exploring: boolean;
  snapshot: LegacyExplorationSnapshot | null;
  comfort: Readonly<QuestWalkComfort>;
  reducedMotion: boolean;
  paused: boolean;
  /** A walk transition is running (buttons wait for it). */
  transitioning: boolean;
}

const hidden: WalkPanelButton = Object.freeze({ visible: false, enabled: false, label: '' });
/** What the walk panel shows: the offer while exploring with a member, the controls and comfort toggles while walking. */
export function walkPanelModel(input: WalkPanelInput): WalkPanelModel {
  const WALK = LEGACY_EXPLORATION_COPY.walkMode, HEADSET = WALK.headset;
  const snapshot = input.snapshot, walk = snapshot?.walk;
  const member = snapshot?.members.find(entry => entry.id === snapshot.selectedMemberId) ?? null;
  const name = member?.name ?? LEGACY_EXPLORATION_COPY.party;
  const walking = walk?.active === true;
  const comfort = effectiveWalkComfort(input.comfort, input.reducedMotion);
  if (!walk || (!walking && (!input.exploring || !member))) {
    return { visible: false, walking: false, title: '', status: '', hints: [], enter: hidden, leave: hidden, vignette: hidden, turn: hidden };
  }
  const live = !input.paused && !input.transitioning;
  if (!walking) {
    return {
      visible: true, walking: false, title: HEADSET.title,
      status: walk.available ? HEADSET.offer(name) : walk.reason ?? WALK.unavailable,
      hints: [WALK.note],
      enter: { visible: true, enabled: walk.available && live, label: WALK.enterLabel(name) },
      leave: hidden, vignette: hidden, turn: hidden,
    };
  }
  const blocked = walk.blocked && walk.blocked !== 'wall' ? WALK.blocked[walk.blocked] : '';
  return {
    visible: true, walking: true, title: HEADSET.walkingAs(name),
    status: blocked || (walk.running ? WALK.running : WALK.walking),
    hints: [HEADSET.move, comfort.smoothTurn ? HEADSET.turnSmooth : HEADSET.turn, HEADSET.teleport, HEADSET.leave, ...(input.reducedMotion ? [HEADSET.reducedMotion] : [])],
    enter: hidden,
    leave: { visible: true, enabled: !input.paused, label: WALK.leave },
    vignette: { visible: true, enabled: live && !input.reducedMotion, label: comfort.vignette ? HEADSET.vignetteOn : HEADSET.vignetteOff },
    turn: { visible: true, enabled: live && !input.reducedMotion, label: comfort.smoothTurn ? HEADSET.smoothTurn : HEADSET.snapTurn },
  };
}
