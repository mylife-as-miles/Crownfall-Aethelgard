/**
 * The First Lesson's ghost cursor on desktop: a translucent gold pointer that does each step's gesture over the real
 * board before the player does (click the pawn, carry it to the glowing square, drag the view, turn the wheel, turn
 * round), the desktop counterpart of the headset's ghost hands. Drawn in the page over the canvas, never in the
 * headset's HUD; the squares it goes to are projected through the match camera each frame.
 */
import * as THREE from "three";
import { BOARD_TOP, squareToWorld } from "../../../../web/src/scene/board";
import type { LessonDemoKind } from "../../../../shared/play/tutorial/script";

const REST = 1.0;
const LENGTH: Record<LessonDemoKind, number> = { present: 3.2, "pinch-carry": 2.8, "pinch-hold": 2.2, "grab-drag": 2.4, spread: 2.6, twist: 2.6, "palm-turn": 0, none: 0 };
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class GhostCursor {
  private readonly root: HTMLDivElement;
  private readonly ring: HTMLSpanElement;
  private readonly glyph: HTMLSpanElement;
  private kind: LessonDemoKind = "none";
  private from: string | null = null;
  private to: string | null = null;
  private clock = 0;
  private readonly v = new THREE.Vector3();
  private readonly at = { x: 0, y: 0 };

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.root = document.createElement("div");
    this.root.className = "lesson-ghost-cursor";
    this.root.setAttribute("aria-hidden", "true");
    this.root.innerHTML = `<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2 L4 19 L8.6 14.9 L11.6 21.6 L14.5 20.3 L11.5 13.7 L17.8 13.4 Z" /></svg>`;
    this.ring = document.createElement("span"); this.ring.className = "lesson-ghost-ring";
    this.glyph = document.createElement("span"); this.glyph.className = "lesson-ghost-glyph";
    this.root.append(this.ring, this.glyph);
    this.root.hidden = true;
    (canvas.parentElement ?? document.body).appendChild(this.root);
  }

  play(kind: LessonDemoKind, from: string | null, to: string | null): void {
    this.kind = LENGTH[kind] > 0 ? kind : "none"; this.from = from; this.to = to; this.clock = 0;
    this.glyph.textContent = kind === "spread" ? "+ / −" : kind === "twist" ? "Shift ← →" : "";
    this.root.dataset.kind = this.kind;
  }

  stop(): void { this.kind = "none"; this.root.hidden = true; }

  /** Where `square` (or the board centre) is on the page, relative to the cursor's container, into `this.at`. */
  private place(square: string | null, camera: THREE.Camera): boolean {
    if (square) this.v.copy(squareToWorld(square)); else this.v.set(0, BOARD_TOP, 0);
    this.v.y += square ? 0.7 : 0;
    this.v.project(camera);
    if (this.v.z > 1) return false;
    const canvas = this.canvas.getBoundingClientRect(), host = (this.canvas.parentElement ?? document.body).getBoundingClientRect();
    this.at.x = canvas.left - host.left + (this.v.x + 1) / 2 * canvas.width;
    this.at.y = canvas.top - host.top + (1 - this.v.y) / 2 * canvas.height;
    return true;
  }

  update(delta: number, camera: THREE.Camera): void {
    if (this.kind === "none") return;
    this.clock += delta;
    const length = LENGTH[this.kind], time = this.clock % (length + REST);
    if (time > length) { this.root.hidden = true; return; }
    if (!this.place(this.kind === "pinch-carry" || this.kind === "pinch-hold" ? this.from : null, camera)) { this.root.hidden = true; return; }
    let x = this.at.x, y = this.at.y, pressed = false, pulse = -1;
    const size = Math.min(this.canvas.clientWidth, this.canvas.clientHeight);
    switch (this.kind) {
      case "present": {
        const angle = time / length * Math.PI * 2;
        x += Math.cos(angle) * size * 0.16; y += Math.sin(angle) * size * 0.07;
        break;
      }
      case "pinch-carry": case "pinch-hold": {
        const startX = x + size * 0.12, startY = y + size * 0.14;
        if (time < 0.6) { const k = ease(time / 0.6); x = lerp(startX, x, k); y = lerp(startY, y, k); }
        else if (time < 0.8) { pressed = true; pulse = (time - 0.6) / 0.2; }
        else if (this.kind === "pinch-carry" && this.to) {
          const fromX = x, fromY = y;
          this.place(this.to, camera);
          const k = ease(Math.min(1, (time - 0.8) / 1.2));
          x = lerp(fromX, this.at.x, k); y = lerp(fromY, this.at.y, k);
          pressed = time < 2.0;
          if (time >= 2.0 && time < 2.25) pulse = (time - 2.0) / 0.25;
        } else pressed = time < 1.7;
        break;
      }
      case "grab-drag": {
        pressed = time > 0.5 && time < 1.8;
        const k = ease(Math.min(1, Math.max(0, (time - 0.5) / 1.2)));
        x += k * size * 0.06; y -= k * size * 0.14;
        if (time > 0.5 && time < 0.7) pulse = (time - 0.5) / 0.2;
        break;
      }
      case "twist": {
        pressed = time > 0.4 && time < 2.0;
        const k = ease(Math.min(1, Math.max(0, (time - 0.4) / 1.5)));
        x += lerp(-size * 0.14, size * 0.14, k);
        if (time > 0.4 && time < 0.6) pulse = (time - 0.4) / 0.2;
        break;
      }
      case "spread":
        // The wheel turning: the pointer rests over the board and the wheel glyph rolls.
        this.root.dataset.roll = String(Math.floor(time * 4) % 2);
        break;
      default: break;
    }
    this.root.hidden = false;
    this.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.root.style.opacity = String(Math.min(1, time / 0.25, (length - time) / 0.25));
    this.root.dataset.pressed = pressed ? "true" : "false";
    this.ring.style.opacity = pulse >= 0 ? String(1 - pulse) : "0";
    this.ring.style.transform = `translate(-50%, -50%) scale(${pulse >= 0 ? 0.4 + pulse * 1.2 : 0.4})`;
  }

  dispose(): void { this.root.remove(); }
}
