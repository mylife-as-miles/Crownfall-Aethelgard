// Desktop input for My Legacy's walk mode: keyboard (WASD or arrows, Shift held or R toggled to run), mouse drag or
// pointer lock to look, and a standard gamepad (left stick moves, right stick looks, L3 or X toggles run). The pure
// mapping lives in shared/legacy/exploration/walk.ts; this file only reads the devices. Escape and B are App's Back,
// which leaves walk mode through the Legacy screen.

import type { WalkInputFrame } from "../../../../shared/legacy/exploration/walk";
import { stickVector } from "../../../../shared/legacy/exploration/walk";

const FORWARD = new Set(["KeyW", "ArrowUp"]), BACK = new Set(["KeyS", "ArrowDown"]);
const LEFT = new Set(["KeyA", "ArrowLeft"]), RIGHT = new Set(["KeyD", "ArrowRight"]);
const HANDLED = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT, "ShiftLeft", "ShiftRight", "KeyR"]);
/** Radians of camera turn per pixel of mouse travel. */
const DRAG_YAW = 0.0055, DRAG_PITCH = 0.0042;
/** Radians per second at full right-stick tilt. */
const STICK_YAW = 2.6, STICK_PITCH = 1.7;

export class DesktopWalkInput {
  private keys = new Set<string>();
  private runToggled = false;
  private lookYaw = 0;
  private lookPitch = 0;
  private zoom = 1;
  private padRunHeld = false;
  private attached = false;
  constructor(private readonly canvas: HTMLCanvasElement) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("mousemove", this.onLockedMove);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("mousemove", this.onLockedMove);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    this.keys.clear();
    this.lookYaw = this.lookPitch = 0;
    this.zoom = 1;
  }

  get pointerLocked(): boolean { return document.pointerLockElement === this.canvas; }
  get running(): boolean { return this.runToggled; }

  /** A drag on the canvas (pixels). */
  drag(dx: number, dy: number): void { this.lookYaw -= dx * DRAG_YAW; this.lookPitch += dy * DRAG_PITCH; }
  wheel(deltaY: number): void { this.zoom *= Math.exp(Math.max(-1, Math.min(1, deltaY * 0.0015))); }
  /** A click without a drag captures the pointer for mouse look; Escape releases it. */
  requestLock(): void {
    if (this.pointerLocked) return;
    try { const pending = this.canvas.requestPointerLock?.() as unknown; if (pending instanceof Promise) pending.catch(() => {}); } catch { /* Drag look still works. */ }
  }

  /** This frame's movement input, reading the gamepad. */
  frame(): WalkInputFrame {
    const key = (set: Set<string>) => [...set].some((code) => this.keys.has(code)) ? 1 : 0;
    const pad = this.gamepad();
    let stickX = 0, stickY = 0;
    if (pad) {
      stickX = pad.axes[0] ?? 0; stickY = pad.axes[1] ?? 0;
      const runPressed = !!(pad.buttons[10]?.pressed || pad.buttons[2]?.pressed);
      if (runPressed && !this.padRunHeld) this.runToggled = !this.runToggled;
      this.padRunHeld = runPressed;
    }
    const shift = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    return { keyX: key(RIGHT) - key(LEFT), keyY: key(FORWARD) - key(BACK), stickX, stickY, run: this.runToggled !== shift };
  }

  /** Look input gathered since the last call: yaw and pitch in radians, zoom as a factor. */
  look(deltaSeconds: number): { yaw: number; pitch: number; zoom: number } {
    const pad = this.gamepad();
    if (pad) {
      const stick = stickVector(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.16);
      this.lookYaw -= stick.x * STICK_YAW * deltaSeconds;
      this.lookPitch += stick.y * STICK_PITCH * deltaSeconds;
      const trigger = (pad.buttons[6]?.value ?? 0) - (pad.buttons[7]?.value ?? 0);
      if (Math.abs(trigger) > 0.08) this.zoom *= Math.exp(trigger * deltaSeconds);
    }
    const out = { yaw: this.lookYaw, pitch: this.lookPitch, zoom: this.zoom };
    this.lookYaw = this.lookPitch = 0;
    this.zoom = 1;
    return out;
  }

  private gamepad(): Gamepad | null {
    try {
      for (const pad of navigator.getGamepads?.() ?? []) if (pad?.connected) return pad;
    } catch { /* No gamepad access. */ }
    return null;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!HANDLED.has(event.code) || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.code === "KeyR" && !event.repeat) this.runToggled = !this.runToggled;
    this.keys.add(event.code);
  };
  private onKeyUp = (event: KeyboardEvent): void => { this.keys.delete(event.code); };
  /** A lost window focus would otherwise leave a key held down. */
  private onBlur = (): void => { this.keys.clear(); };
  private onLockedMove = (event: MouseEvent): void => {
    if (this.pointerLocked) { this.lookYaw -= event.movementX * DRAG_YAW; this.lookPitch += event.movementY * DRAG_PITCH; }
  };
}
