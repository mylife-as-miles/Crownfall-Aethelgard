// House Ealdholt's walk on Quest, its view (IWSDK, super-three from @iwsdk/core): reads the sticks, buttons and
// pinches, steers the village walker, turns and moves the VILLAGE (never the player rig) by posing the miniature's
// pivot at life size, and draws the fade, the comfort vignette and the teleport arc with the Quest walk's shared
// pieces (../walk-comfort-view.ts). The rules are pure and tested: ./village-walk.ts (ground, landing, start, tray),
// ../quest-walk.ts (sequence, aiming, validation, comfort mapping, vignette). Controllers and hands both work: the
// left stick moves (click to run), the right stick turns and, pushed forward, aims; a held free pinch aims; B or Y
// leaves; the tray's Turn left and Turn right turn for hands. Allocation-free per frame: every vector, pose, intent and
// obstacle is preallocated here; the only allocation is the one-time ground build when Walk is first chosen.

import { Quaternion, Vector3 } from '@iwsdk/core';
import type { Object3D, World } from '@iwsdk/core';
import type { WalkIntent, WalkObstacle } from '../../../../shared/legacy/exploration/walk';
import { comfortVignette, createSnapTurn } from '../../../../shared/legacy/exploration/walk-xr';
import {
  QuestWalkSequence, TeleportAim, TeleportValidator, WalkVignette, createWorldPose, headsetIntentInto, smoothTurnRate, viewYaw,
  walkComfortProfile, walkWorldPose, QUEST_WALK_COMFORT_DEFAULTS,
} from '../quest-walk';
import type { QuestWalkComfort, WorldPose } from '../quest-walk';
import { TeleportArcView, WalkComfortOverlay, readFreePinch } from '../walk-comfort-view';
import { EALDHOLT_SOURCE_SCALE } from './preview-placement';
import { EALDHOLT_WALK_EYE_HEIGHT, VillageWalker, clearOfResidents } from './village-walk';
import type { VillageWalkGround } from './village-walk';

/** What the village lends its walk. */
export interface VillageWalkViewHost {
  readonly world: World;
  /** The village model's root (source metres), or null before it loads. */
  model(): Object3D | null;
  /** The miniature's pivot under the viewer's anchor: walking poses it at life size. */
  readonly pivot: Object3D;
  /** The walk ground, built on first use (null: unavailable, with the reason). */
  ground(): { ground: VillageWalkGround | null; reason: string | null };
  /** Fills `out` with residents near the village core this frame (source metres); returns how many. */
  residents(out: WalkObstacle[]): number;
  /** The stage swap made while the view is dark (the reading panel hides at life size). */
  showWalk(): void;
  showTable(): void;
  /** The player teleported (the lesson's gate). */
  teleported?(): void;
  /** The player turned or changed a comfort choice (the lesson's gate). */
  comforted?(): void;
}

const RESIDENTS = 128;

export class VillageWalkView {
  readonly walker = new VillageWalker();
  readonly sequence: QuestWalkSequence;
  private comfort: QuestWalkComfort = { ...QUEST_WALK_COMFORT_DEFAULTS };
  private reduced = false;
  private worldYaw = 0;
  private running = false;
  private turnRate = 0;
  private smoothTurning = false;
  private readonly vignette = new WalkVignette();
  private readonly snap = createSnapTurn(30);
  private readonly aim = new TeleportAim();
  private readonly residentPool: WalkObstacle[] = Array.from({ length: RESIDENTS }, () => ({ x: 0, z: 0, radius: 0.35 }));
  private readonly nearby: WalkObstacle[] = [];
  private residentCount = 0;
  private readonly validator = new TeleportValidator(0.05, {}, target => clearOfResidents(target, this.residentPool, this.residentCount));
  private aimHand: 'left' | 'right' = 'right';
  private readonly pose: WorldPose = createWorldPose();
  private readonly feet = { x: 0, y: 0, z: 0 };
  private readonly origin = { x: 0, y: 0, z: 0 };
  private readonly intent: WalkIntent = { x: 0, z: 0, run: false };
  private readonly still: WalkIntent = { x: 0, z: 0, run: false };
  private readonly direction = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly inverse = new Quaternion();
  private readonly pinch = { start: false, active: false, end: false, rayBusy: false };
  private readonly overlay = new WalkComfortOverlay('House Ealdholt walk fade and comfort vignette');
  private readonly arc = new TeleportArcView('House Ealdholt walk teleport arc');
  /** Development diagnostics: what the last frames did. */
  readonly debug = { snapTurns: 0, teleports: 0, rejectedTeleports: 0, steps: 0, lastBlocked: '' as string, frameMicroseconds: 0, worstFrameMicroseconds: 0 };

  constructor(private readonly host: VillageWalkViewHost) {
    const walker = this.walker;
    this.sequence = new QuestWalkSequence({
      enterWalk: () => {
        const built = host.ground();
        this.walker.configure(built.ground, built.reason, target => clearOfResidents(target, this.residentPool, this.residentCount));
        this.readResidents();
        return this.walker.enterWalk();
      },
      leaveWalk: () => this.walker.leaveWalk(),
      teleportWalk: point => this.walker.teleportWalk(point),
      get walking() { return walker.walking; },
    }, {
      showWalk: () => { this.worldYaw = this.walker.startYaw; this.running = false; this.vignette.reset(); host.showWalk(); this.snapToWalker(); },
      showTable: () => { this.aim.cancel(); this.arc.hide(); this.vignette.reset(); host.showTable(); },
    });
  }

  setComfort(comfort: Readonly<QuestWalkComfort>): void { this.comfort = { vignette: comfort.vignette, smoothTurn: comfort.smoothTurn }; }
  getComfort(): QuestWalkComfort { return { ...this.comfort }; }
  setReducedMotion(reduced: boolean): void { this.reduced = reduced; }
  get yaw(): number { return this.worldYaw; }
  get fade(): number { return this.sequence.fade; }
  get vignetteStrength(): number { return this.vignette.value; }
  get aiming(): boolean { return this.arc.visible; }
  get aimValid(): boolean { return this.arc.landable; }
  /** Walking at life size, with the village shown around the viewer. */
  get showing(): boolean { return this.sequence.showingWalk; }
  get reason(): string | null { return this.walker.reason; }

  /** The tray's Turn left (-1) or Turn right (1): one snap step, for hands (and anyone). */
  turnBy(direction: -1 | 1): void {
    if (!this.sequence.steering) return;
    const profile = walkComfortProfile(this.comfort, this.reduced);
    // Turning the viewer right turns the world the other way about them.
    this.worldYaw += direction * profile.snapDegrees * Math.PI / 180;
    this.vignette.kick(profile.pulses.snapTurn);
    this.debug.snapTurns++;
    this.snapToWalker();
    this.host.comforted?.();
  }

  private headObject(): Object3D {
    const world = this.host.world;
    return world.renderer.xr.isPresenting ? world.player.head : world.camera;
  }

  /** The viewer's look direction as a yaw in the village's (source) frame, whatever the village's pose. */
  private headYaw(): number {
    const head = this.headObject(), model = this.host.model();
    head.getWorldQuaternion(this.quaternion);
    this.direction.set(0, 0, -1).applyQuaternion(this.quaternion);
    if (model) { model.getWorldQuaternion(this.inverse).invert(); this.direction.applyQuaternion(this.inverse); }
    return viewYaw(this.direction.x, this.direction.z);
  }

  /** Poses the village so the walker's feet lie one eye height under the viewer's eyes, turned by the walk's yaw. */
  private snapToWalker(): void {
    const state = this.walker.state(), model = this.host.model();
    if (!state || !model) return;
    this.feet.x = state.position.x; this.feet.y = state.visualY; this.feet.z = state.position.z;
    walkWorldPose(this.feet, this.worldYaw, EALDHOLT_WALK_EYE_HEIGHT, this.origin, this.pose);
    const pivot = this.host.pivot;
    // The model keeps its miniature scale; the pivot undoes it, so a source metre is a metre.
    model.position.set(0, 0, 0);
    pivot.position.set(this.pose.x, this.pose.y, this.pose.z);
    pivot.rotation.set(0, this.pose.yaw, 0);
    pivot.scale.setScalar(1 / EALDHOLT_SOURCE_SCALE);
  }

  private readResidents(): void {
    this.residentCount = Math.min(RESIDENTS, Math.max(0, this.host.residents(this.residentPool) | 0));
    this.nearby.length = 0;
    const state = this.walker.state();
    if (!state) return;
    for (let i = 0; i < this.residentCount; i++) {
      const r = this.residentPool[i];
      if (Math.abs(r.x - state.position.x) < 6 && Math.abs(r.z - state.position.z) < 6) this.nearby.push(r);
    }
  }

  /** One frame. Runs only while the village is shown and not paused. */
  update(delta: number): void {
    const sequence = this.sequence;
    if (!sequence.active) { this.overlay.set(this.headObject(), 0, 0); return; }
    const started = performance.now();
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(0.1, delta)) : 0;
    const profile = walkComfortProfile(this.comfort, this.reduced);
    let speed = 0;
    this.turnRate = 0;
    if (sequence.steering) {
      this.readResidents();
      const input = this.host.world.input, left = input.gamepads.left, right = input.gamepads.right;
      // B on the right controller or Y on the left leaves, as the tray's Leave walk does.
      if ((right?.getButtonDown('b-button') ?? false) || (left?.getButtonDown('y-button') ?? false)) {
        this.aim.cancel(); this.arc.hide(); sequence.requestLeave();
      } else {
        const move = left?.getAxesValues('xr-standard-thumbstick');
        const turn = right?.getAxesValues('xr-standard-thumbstick');
        if (left?.getButtonDown('xr-standard-thumbstick')) this.running = !this.running;
        const aiming = this.aim.aiming;
        headsetIntentInto(this.intent, move?.x ?? 0, move?.y ?? 0, this.headYaw(), this.running);
        const state = this.walker.step(aiming ? this.still : this.intent, dt, this.nearby);
        this.debug.steps++;
        if (state) { speed = state.speed; this.debug.lastBlocked = state.blocked ?? ''; }
        if (!aiming) {
          if (profile.smoothTurn) {
            this.turnRate = smoothTurnRate(turn?.x ?? 0);
            this.worldYaw -= this.turnRate * dt;
            const turning = this.turnRate !== 0;
            if (turning && !this.smoothTurning) this.host.comforted?.();
            this.smoothTurning = turning;
          } else {
            const step = this.snap.update(turn?.x ?? 0);
            if (step !== 0) { this.worldYaw -= step; this.debug.snapTurns++; this.vignette.kick(profile.pulses.snapTurn); this.host.comforted?.(); }
          }
        }
        this.updateAim(dt, turn?.y ?? 0);
      }
    }
    const before = sequence.phase;
    sequence.update(dt);
    if (before === 'teleport-out' && sequence.phase === 'teleport-in') {
      this.vignette.kick(profile.pulses.teleport); this.debug.teleports++; this.host.teleported?.();
    }
    if (sequence.showingWalk) this.snapToWalker();
    const motion = sequence.steering ? comfortVignette(speed, this.turnRate, profile.vignette) : 0;
    this.vignette.update(dt, motion, profile);
    this.overlay.set(this.headObject(), sequence.fade, sequence.showingWalk ? this.vignette.value : 0);
    const spent = (performance.now() - started) * 1000;
    this.debug.frameMicroseconds = Math.round(spent);
    if (spent > this.debug.worstFrameMicroseconds) this.debug.worstFrameMicroseconds = Math.round(spent);
  }

  private updateAim(dt: number, stickY: number): void {
    // A free pinch (the ray on no control) from either hand aims too.
    const pinchHand = readFreePinch(this.host.world, this.pinch);
    const wasAiming = this.aim.aiming;
    const result = this.aim.update(dt, stickY, this.pinch);
    if (!wasAiming && this.aim.aiming) { this.aimHand = pinchHand ?? 'right'; this.validator.reset(); }
    if (result === 'aiming') this.traceArc();
    else if (result === 'release') {
      const ok = this.arc.landable && this.validator.recheck();
      this.arc.hide();
      if (!(ok && this.sequence.requestTeleport(this.validator.target))) this.debug.rejectedTeleports++;
    } else if (this.arc.visible) this.arc.hide();
  }

  private traceArc(): void {
    const setup = this.walker.setup, model = this.host.model();
    if (!setup || !model) { this.arc.hide(); return; }
    this.arc.trace(this.host.world.player.raySpaces[this.aimHand], model, setup.world, setup.area, this.validator);
  }

  /** Pause or hide: no transition is left half done and no fade or vignette is left over the view. */
  finish(): void { this.aim.cancel(); this.arc.hide(); this.sequence.finish(); this.vignette.reset(); this.overlay.set(this.headObject(), 0, 0); }

  /** Back to the tabletop at once (leaving My Legacy, disposal). */
  reset(): void { this.aim.cancel(); this.arc.hide(); this.sequence.reset(); this.vignette.reset(); this.overlay.set(this.headObject(), 0, 0); }

  dispose(): void { this.reset(); this.overlay.dispose(); this.arc.dispose(); }
}
