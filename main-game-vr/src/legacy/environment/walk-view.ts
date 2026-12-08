// Quest walk mode's view (IWSDK, super-three from @iwsdk/core): reads the headset's sticks, buttons and pinches,
// steers the shared walker through the exploration controller, turns and moves the WORLD (never the player rig),
// draws the fade and comfort vignette on one head-locked sphere and the teleport arc in the world (both from
// ../walk-comfort-view.ts, which House Ealdholt's village walk shares). The rules it follows are pure and tested in
// ../quest-walk.ts; the environment (./environment.ts) owns what changes between the table-top and full size.
// Allocation-free per frame: every vector, pose and intent is preallocated here.

import { Quaternion, Vector3 } from '@iwsdk/core';
import type { Object3D, World } from '@iwsdk/core';
import type { SceneExplorationController } from '../../../../shared/legacy/exploration/controller';
import type { WalkArea, WalkIntent, WalkObstacle, WalkWorld } from '../../../../shared/legacy/exploration/walk';
import { comfortVignette, createSnapTurn } from '../../../../shared/legacy/exploration/walk-xr';
import {
  QuestWalkSequence, TeleportAim, TeleportValidator, createWorldPose, easeVignette, effectiveWalkComfort, headsetIntentInto, smoothTurnRate,
  viewYaw, walkWorldPose, QUEST_WALK_COMFORT_DEFAULTS,
} from '../quest-walk';
import type { ContentOffset, QuestWalkComfort, QuestWalkStage, WorldPose } from '../quest-walk';
import { TeleportArcView, WalkComfortOverlay, readFreePinch } from '../walk-comfort-view';

/** What the environment lends walk mode. */
export interface QuestWalkViewHost {
  readonly world: World;
  readonly exploration: SceneExplorationController;
  /** The miniature's content (blueprint metres): the arc is drawn and traced in its frame. */
  content(): Object3D | null;
  /** Content offset inside the miniature group (minus the display centre and datum). */
  offset(): ContentOffset;
  /** Height of a standing member's eyes above their feet. */
  eyeHeight(): number;
  /** The table-top's yaw: the full-size world keeps the same compass orientation. */
  tableYaw(): number;
  /** The collision world and area (null until built). */
  walkSetup(): { world: WalkWorld; area: WalkArea } | null;
  /** Residents near the member this frame. */
  obstacles(): readonly WalkObstacle[];
  /** The stage swap made while the view is dark. */
  readonly stage: QuestWalkStage;
  /** Called with the world pose every walking frame. */
  applyWorldPose(pose: Readonly<WorldPose>): void;
}

export class QuestWalkView {
  readonly sequence: QuestWalkSequence;
  private comfort: QuestWalkComfort = { ...QUEST_WALK_COMFORT_DEFAULTS };
  private reduced = false;
  private worldYaw = 0;
  private running = false;
  private vignette = 0;
  private turnRate = 0;
  private readonly snap = createSnapTurn(30);
  private readonly aim = new TeleportAim();
  private readonly validator = new TeleportValidator();
  private aimHand: 'left' | 'right' = 'right';
  private readonly pose: WorldPose = createWorldPose();
  private readonly feet = { x: 0, y: 0, z: 0 };
  private readonly intent: WalkIntent = { x: 0, z: 0, run: false };
  private readonly still: WalkIntent = { x: 0, z: 0, run: false };
  private readonly direction = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly inverse = new Quaternion();
  private readonly pinch = { start: false, active: false, end: false, rayBusy: false };
  private readonly overlay = new WalkComfortOverlay();
  private readonly arc = new TeleportArcView();
  /** Development diagnostics: what the last frames did. */
  readonly debug = { snapTurns: 0, teleports: 0, rejectedTeleports: 0, steps: 0, headYaw: 0, lastBlocked: '' as string };

  constructor(private readonly host: QuestWalkViewHost) {
    this.sequence = new QuestWalkSequence({
      enterWalk: () => host.exploration.enterWalk(this.facingFromHead()),
      leaveWalk: () => host.exploration.leaveWalk(),
      teleportWalk: (point) => host.exploration.teleportWalk(point),
      get walking() { return host.exploration.walking; },
    }, {
      showWalk: () => { this.worldYaw = host.tableYaw(); this.running = false; this.snapToWalker(); host.stage.showWalk(); },
      showTable: () => { this.hideArc(); this.vignette = 0; host.stage.showTable(); },
    });
  }

  setComfort(comfort: Readonly<QuestWalkComfort>): void { this.comfort = { vignette: comfort.vignette, smoothTurn: comfort.smoothTurn }; }
  getComfort(): QuestWalkComfort { return { ...this.comfort }; }
  setReducedMotion(reduced: boolean): void { this.reduced = reduced; }
  get yaw(): number { return this.worldYaw; }
  get fade(): number { return this.sequence.fade; }
  get vignetteStrength(): number { return this.vignette; }
  get aiming(): boolean { return this.arc.visible; }
  get aimValid(): boolean { return this.arc.landable; }

  /** Where the member faces on entering: the way the viewer looks over the table. */
  private facingFromHead(): number {
    return this.headYaw() + Math.PI;
  }

  private headObject(): Object3D {
    const world = this.host.world;
    return world.renderer.xr.isPresenting ? world.player.head : world.camera;
  }

  /** The viewer's look direction as a yaw in the content's (blueprint) frame, whatever the world's pose. */
  private headYaw(): number {
    const head = this.headObject(), content = this.host.content();
    head.getWorldQuaternion(this.quaternion);
    this.direction.set(0, 0, -1).applyQuaternion(this.quaternion);
    if (content) {
      content.getWorldQuaternion(this.inverse).invert();
      this.direction.applyQuaternion(this.inverse);
    }
    return viewYaw(this.direction.x, this.direction.z);
  }

  private snapToWalker(): void {
    const state = this.host.exploration.getWalkState();
    if (!state) return;
    this.feet.x = state.position.x; this.feet.y = state.visualY; this.feet.z = state.position.z;
    walkWorldPose(this.feet, this.worldYaw, this.host.eyeHeight(), this.host.offset(), this.pose);
    this.host.applyWorldPose(this.pose);
  }

  /** One frame. Runs only while the environment is shown and not paused. */
  update(delta: number): void {
    const sequence = this.sequence;
    if (!sequence.active) { this.setOverlay(0, 0); return; }
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(0.1, delta)) : 0;
    const comfort = effectiveWalkComfort(this.comfort, this.reduced);
    const input = this.host.world.input, gamepads = input.gamepads;
    const left = gamepads.left, right = gamepads.right;
    let speed = 0;
    this.turnRate = 0;
    if (sequence.steering) {
      // B on the right controller or Y on the left leaves, as the walk panel's button does.
      if ((right?.getButtonDown('b-button') ?? false) || (left?.getButtonDown('y-button') ?? false)) {
        this.aim.cancel(); this.hideArc(); sequence.requestLeave();
      } else {
        const move = left?.getAxesValues('xr-standard-thumbstick');
        const turn = right?.getAxesValues('xr-standard-thumbstick');
        if (left?.getButtonDown('xr-standard-thumbstick')) this.running = !this.running;
        const headYaw = this.headYaw();
        this.debug.headYaw = headYaw;
        const aiming = this.aim.aiming;
        headsetIntentInto(this.intent, move?.x ?? 0, move?.y ?? 0, headYaw, this.running);
        const state = this.host.exploration.stepWalk(aiming ? this.still : this.intent, dt, this.host.obstacles());
        this.debug.steps++;
        if (state) { speed = state.speed; this.debug.lastBlocked = state.blocked ?? ''; }
        if (!aiming) {
          if (comfort.smoothTurn) {
            this.turnRate = smoothTurnRate(turn?.x ?? 0);
            this.worldYaw -= this.turnRate * dt;
          } else {
            const step = this.snap.update(turn?.x ?? 0);
            // Turning the viewer by `step` turns the world the other way about them.
            if (step !== 0) { this.worldYaw -= step; this.debug.snapTurns++; }
          }
        }
        this.updateAim(dt, turn?.y ?? 0);
      }
    }
    sequence.update(dt);
    if (sequence.showingWalk) this.snapToWalker();
    const target = sequence.steering ? comfortVignette(speed, this.turnRate, comfort.vignette) : 0;
    this.vignette = easeVignette(this.vignette, target, dt);
    this.setOverlay(sequence.fade, this.vignette);
  }

  private updateAim(dt: number, stickY: number): void {
    // A free pinch (the ray on no control) from either hand aims too.
    const pinchHand = readFreePinch(this.host.world, this.pinch);
    const wasAiming = this.aim.aiming;
    const result = this.aim.update(dt, stickY, this.pinch);
    if (!wasAiming && this.aim.aiming) { this.aimHand = pinchHand ?? 'right'; this.validator.reset(); }
    if (result === 'aiming') this.traceArc();
    else if (result === 'release') {
      const ok = this.arc.landable;
      this.hideArc();
      if (ok && this.sequence.requestTeleport(this.validator.target)) this.debug.teleports++;
      else this.debug.rejectedTeleports++;
    } else if (this.arc.visible) this.hideArc();
  }

  /** Traces the arc from the aiming hand's ray, in content metres, and validates its landing point. */
  private traceArc(): void {
    const setup = this.host.walkSetup(), content = this.host.content();
    if (!setup || !content) { this.hideArc(); return; }
    this.arc.trace(this.host.world.player.raySpaces[this.aimHand], content, setup.world, setup.area, this.validator);
  }

  private hideArc(): void { this.arc.hide(); }

  private setOverlay(fade: number, vignette: number): void { this.overlay.set(this.headObject(), fade, vignette); }

  /** Pause or hide: no transition is left half done and no fade is left over the view. */
  finish(): void { this.aim.cancel(); this.hideArc(); this.sequence.finish(); this.setOverlay(0, 0); }

  /** Back to the table at once (leaving My Legacy, an environment change, disposal). */
  reset(): void { this.aim.cancel(); this.hideArc(); this.sequence.reset(); this.vignette = 0; this.setOverlay(0, 0); }

  dispose(): void {
    this.reset();
    this.overlay.dispose();
    this.arc.dispose();
  }
}
