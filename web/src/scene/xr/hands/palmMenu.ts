import * as THREE from "three";
import { MENU_LAYOUT, menuRows, type MenuRow } from "./handMenuModel";
import { HAND_ORDER } from "./renderOrder";

/**
 * The palm menu as drawn: a small panel of the match HUD's look (its dark glass, bronze hairline, Barlow Condensed
 * caps, the active orange for a press) that blooms above the palm turned to the face. One canvas texture redrawn only
 * when what it shows changes, plus a small fingertip mark. Unlike the match's HUD panel it is drawn in the scene with
 * depth, before the hands: the poking fingertip in front of it shows over it, the palm behind it stays behind.
 * Lives in the VR rig: its sizes are the player's own metres.
 */

export interface PalmMenuRow {
  label: string;
  enabled: boolean;
  /** A destructive action waiting for its second press: shown as the question, in ember. */
  asking: boolean;
  /** A 24x24 line glyph (SVG path data), as the HUD's (MatchHudParts.tsx GLYPH). */
  icon?: string;
}

const PX_PER_M = 3400;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const COLOURS = {
  panel: "rgba(16, 13, 8, 0.9)", line: "rgba(191, 121, 26, 0.75)", text: "#e6dfd2", quiet: "#98958e", heading: "#b5b2ac",
  hover: "rgba(255, 255, 255, 0.09)", focus: "#df8a26", active: "#f87b00", activeText: "#19120a", ask: "#7a2414", askText: "#f6e3c8",
} as const;

export class PalmMenu {
  readonly group = new THREE.Group();
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private readonly panel: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cursor: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private signature = "";
  private readonly last: { title: string; rows: readonly PalmMenuRow[] | null; hover: number; flash: number } = { title: "", rows: null, hover: -2, flash: -2 };
  rows: MenuRow[] = [];
  height = 0;
  /** 0 closed, 1 fully bloomed. */
  private bloom = 0;
  private open = false;
  private placed = false;
  private readonly target = new THREE.Vector3();
  private readonly look = new THREE.Matrix4();
  private readonly targetQuaternion = new THREE.Quaternion();
  private readonly inverse = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.name = "Palm menu (vr-hands)";
    this.canvas = document.createElement("canvas");
    this.canvas.width = Math.round(MENU_LAYOUT.width * PX_PER_M);
    this.canvas.height = 256;
    this.context = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: true, alphaTest: 0.05, toneMapped: false, opacity: 0 });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    this.panel.renderOrder = HAND_ORDER.menu;
    this.panel.frustumCulled = false;
    const cursorMaterial = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 32), cursorMaterial);
    this.cursor.renderOrder = HAND_ORDER.menuCursor;
    this.cursor.frustumCulled = false;
    this.group.add(this.panel, this.cursor);
    this.group.visible = false;
  }

  get isOpen(): boolean { return this.open; }
  get shown(): boolean { return this.group.visible; }
  get triangles(): number { return 2 + 64; }

  setOpen(open: boolean): void {
    if (open && !this.open) this.placed = false;
    this.open = open;
  }

  /** Redraws the panel if what it shows has changed: the rows, the row under the fingertip and the one just pressed. */
  draw(title: string, rows: readonly PalmMenuRow[], hover: number, flash: number): void {
    // Most frames nothing has changed: no string is built for them.
    if (title === this.last.title && rows === this.last.rows && hover === this.last.hover && flash === this.last.flash) return;
    this.last.title = title; this.last.rows = rows; this.last.hover = hover; this.last.flash = flash;
    const signature = `${title}|${hover}|${flash}|${rows.map((row) => `${row.label}:${row.enabled ? 1 : 0}${row.asking ? 1 : 0}`).join(",")}`;
    if (signature === this.signature) return;
    this.signature = signature;
    const layout = menuRows(rows.length);
    this.rows = layout.rows;
    this.height = layout.height;
    const canvas = this.canvas, context = this.context;
    const width = canvas.width, height = Math.round(layout.height * PX_PER_M);
    if (canvas.height !== height) { canvas.height = height; this.texture.dispose(); }
    this.panel.scale.set(MENU_LAYOUT.width, layout.height, 1);
    const px = (metres: number) => metres * PX_PER_M;
    // y in metres from the panel's centre (up) to canvas pixels (down).
    const py = (metres: number) => height / 2 - metres * PX_PER_M;
    context.clearRect(0, 0, width, height);
    const radius = px(0.006);
    context.fillStyle = COLOURS.panel;
    roundRect(context, 1, 1, width - 2, height - 2, radius); context.fill();
    context.strokeStyle = COLOURS.line; context.lineWidth = 3;
    roundRect(context, 2, 2, width - 4, height - 4, radius); context.stroke();
    // The title: the game's name, quiet and spaced, as the HUD's section heads.
    context.fillStyle = COLOURS.heading;
    context.font = `600 ${Math.round(px(0.0105))}px ${FONT}`;
    context.textBaseline = "middle";
    context.textAlign = "left";
    setSpacing(context, "0.2em");
    context.fillText(title.toUpperCase(), px(MENU_LAYOUT.pad), px(MENU_LAYOUT.pad + MENU_LAYOUT.title / 2));
    setSpacing(context, "0.04em");
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], extent = layout.rows[i];
      const top = py(extent.top), bottom = py(extent.bottom), left = px(MENU_LAYOUT.pad * 0.6), right = width - px(MENU_LAYOUT.pad * 0.6);
      const pressed = flash === i, hovered = hover === i && row.enabled;
      let text: string = row.enabled ? COLOURS.text : COLOURS.quiet;
      if (row.asking) { context.fillStyle = COLOURS.ask; roundRect(context, left, top, right - left, bottom - top, radius * 0.6); context.fill(); text = COLOURS.askText; }
      else if (pressed && row.enabled) { context.fillStyle = COLOURS.active; roundRect(context, left, top, right - left, bottom - top, radius * 0.6); context.fill(); text = COLOURS.activeText; }
      else if (hovered) {
        context.fillStyle = COLOURS.hover; roundRect(context, left, top, right - left, bottom - top, radius * 0.6); context.fill();
        context.fillStyle = COLOURS.focus; context.fillRect(left, top + 6, 6, bottom - top - 12);
      }
      context.globalAlpha = row.enabled ? 1 : 0.55;
      const middle = (top + bottom) / 2, iconSize = px(0.016);
      let x = left + px(0.009);
      if (row.icon) {
        context.save();
        context.translate(x, middle - iconSize / 2);
        context.scale(iconSize / 24, iconSize / 24);
        context.strokeStyle = text; context.lineWidth = 1.8; context.lineCap = "round"; context.lineJoin = "round";
        context.stroke(new Path2D(row.icon));
        context.restore();
      }
      x += iconSize + px(0.008);
      context.fillStyle = text;
      const room = right - x - px(0.006), label = row.label.toUpperCase();
      // A long label (a translation) is set smaller, down to three quarters, before it is ever shortened.
      let size = px(0.0145);
      context.font = `${row.asking ? 600 : 500} ${Math.round(size)}px ${FONT}`;
      const natural = context.measureText(label).width;
      if (natural > room) { size = Math.max(size * 0.75, size * room / natural); context.font = `${row.asking ? 600 : 500} ${Math.floor(size)}px ${FONT}`; }
      context.fillText(fit(context, label, room), x, middle + 1);
      context.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }

  /**
   * Follows a point (rig space) above the palm, facing the head, eased so tracking jitter does not shake the type; and
   * blooms or folds. Returns whether it is drawn.
   */
  update(anchor: THREE.Vector3, head: THREE.Vector3, dt: number, reducedMotion: boolean): boolean {
    const target = this.open ? 1 : 0;
    this.bloom = reducedMotion ? target : Math.max(0, Math.min(1, this.bloom + (target ? dt / 0.18 : -dt / 0.12)));
    this.group.visible = this.bloom > 0.002;
    if (!this.group.visible) return false;
    this.target.copy(anchor);
    this.look.lookAt(head, this.target, this.up);
    this.targetQuaternion.setFromRotationMatrix(this.look);
    if (!this.placed) { this.group.position.copy(this.target); this.group.quaternion.copy(this.targetQuaternion); this.placed = true; }
    else {
      const k = 1 - Math.exp(-20 * dt);
      this.group.position.lerp(this.target, k);
      this.group.quaternion.slerp(this.targetQuaternion, k);
    }
    const eased = 1 - Math.pow(1 - this.bloom, 3);
    this.group.scale.setScalar(0.6 + 0.4 * eased);
    this.panel.material.opacity = eased;
    this.group.updateMatrix();
    return true;
  }

  /** A point in rig space as the panel sees it: x right, y up (metres from its centre), z in front (towards the head). */
  toPanel(point: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    this.inverse.copy(this.group.matrix).invert();
    return out.copy(point).applyMatrix4(this.inverse).multiplyScalar(1);
  }

  /** The fingertip's mark on the panel: where it would touch, smaller and hotter as it comes in. */
  showCursor(x: number, y: number, depth: number, pressed: boolean): void {
    const near = Math.max(0, Math.min(1, 1 - depth / 0.05));
    this.cursor.position.set(x, y, 0.001);
    this.cursor.scale.setScalar(0.0065 - 0.0035 * near);
    this.cursor.material.opacity = (0.35 + 0.65 * near) * this.panel.material.opacity;
    this.cursor.material.color.setHex(pressed ? 0xf87b00 : 0xffc46a);
  }

  hideCursor(): void { this.cursor.material.opacity = 0; }

  dispose(): void {
    this.group.removeFromParent();
    this.panel.geometry.dispose(); this.panel.material.dispose(); this.texture.dispose();
    this.cursor.geometry.dispose(); this.cursor.material.dispose();
  }
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  context.beginPath();
  if (typeof context.roundRect === "function") context.roundRect(x, y, width, height, radius);
  else context.rect(x, y, width, height);
}

function setSpacing(context: CanvasRenderingContext2D, spacing: string): void {
  (context as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = spacing;
}

/** The label as written, or shortened with an ellipsis only if it cannot fit (a long translation). */
function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && context.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut}…`;
}
