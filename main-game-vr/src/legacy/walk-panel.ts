// The hand-operable walk panel in My Legacy (Quest): one small world-space plate, right of the holding at the table
// and just above the touch tray while walking. It offers "Walk as <member>" while exploring, and while walking shows
// Leave walk, the comfort vignette and the turning choice, with the stick controls spelled out. The generated Legacy
// panels are UIKitML built from shared content, so this plate is drawn on a canvas instead (like the environment
// harness's controls): one textured plane, and an invisible box per button that takes hand rays and fingertip
// presses. Its content comes from walkPanelModel (./quest-walk.ts), and it redraws only when that model changes.

import { BoxGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PokeInteractable, RayInteractable, SRGBColorSpace } from '@iwsdk/core';
import type { Entity, World } from '@iwsdk/core';
import type { WalkPanelButton, WalkPanelModel } from './quest-walk.js';
import { LEGACY_UI_COLORS as C } from './legacy-ui-contract.js';

export type WalkPanelAction = 'enter' | 'leave' | 'vignette' | 'turn';
const ACTIONS: readonly WalkPanelAction[] = ['enter', 'leave', 'vignette', 'turn'];

/** Physical size of the plate, metres, and its canvas. */
export const WALK_PANEL_SIZE = { width: 0.4, height: 0.2, canvasWidth: 1024, canvasHeight: 512 } as const;
/** Button rectangles in canvas pixels. */
const RECTS: Readonly<Record<WalkPanelAction, readonly [number, number, number, number]>> = {
  enter: [40, 150, 944, 110],
  leave: [40, 150, 300, 110],
  vignette: [362, 150, 300, 110],
  turn: [684, 150, 300, 110],
};

export class WalkPanel {
  readonly root = new Group();
  private readonly entity: Entity;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: CanvasTexture;
  private readonly plane: PlaneGeometry;
  private readonly face: MeshBasicMaterial;
  private readonly hitGeometry: BoxGeometry;
  private readonly hidden = new MeshBasicMaterial({ visible: false });
  private readonly buttons = new Map<WalkPanelAction, { entity: Entity; mesh: Mesh; ray: boolean; poke: boolean }>();
  private model: WalkPanelModel | null = null;
  private drawnKey = '';
  private hovered: WalkPanelAction | null = null;
  private interactive = false;
  private touch = false;

  constructor(world: World, parent: Entity, private readonly onPress: (action: WalkPanelAction) => void) {
    this.root.name = 'My Legacy walk panel';
    this.root.visible = false;
    this.entity = world.createTransformEntity(this.root, { parent });
    this.canvas = document.createElement('canvas');
    this.canvas.width = WALK_PANEL_SIZE.canvasWidth;
    this.canvas.height = WALK_PANEL_SIZE.canvasHeight;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.plane = new PlaneGeometry(WALK_PANEL_SIZE.width, WALK_PANEL_SIZE.height);
    this.face = new MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false, side: DoubleSide });
    const face = new Mesh(this.plane, this.face);
    face.name = 'My Legacy walk panel face';
    this.root.add(face);
    const k = WALK_PANEL_SIZE.width / WALK_PANEL_SIZE.canvasWidth;
    this.hitGeometry = new BoxGeometry(1, 1, 0.02);
    for (const action of ACTIONS) {
      const [x, y, w, h] = RECTS[action];
      const mesh = new Mesh(this.hitGeometry, this.hidden);
      mesh.name = `Legacy_Walk_${action}`;
      mesh.scale.set(w * k, h * k, 1);
      mesh.position.set((x + w / 2) * k - WALK_PANEL_SIZE.width / 2, WALK_PANEL_SIZE.height / 2 - (y + h / 2) * k, 0.004);
      const entity = world.createTransformEntity(mesh, { parent: this.entity });
      mesh.addEventListener('pointerenter', (() => { this.hovered = action; this.redraw(); }) as never);
      mesh.addEventListener('pointerleave', (() => { if (this.hovered === action) { this.hovered = null; this.redraw(); } }) as never);
      mesh.addEventListener('click', (() => this.press(action)) as never);
      this.buttons.set(action, { entity, mesh, ray: false, poke: false });
    }
  }

  /** Anchor-space placement facing the viewer's eye (the anchor origin). */
  place(x: number, y: number, z: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0, 'YXZ');
  }

  /** Rays while My Legacy is shown; fingertip presses only while the touch tray takes them too. */
  setInteractive(interactive: boolean, touch: boolean): void {
    if (this.interactive === interactive && this.touch === touch) return;
    this.interactive = interactive; this.touch = touch;
    this.syncInteractables();
  }

  update(model: WalkPanelModel): void {
    this.model = model;
    this.root.visible = model.visible;
    this.syncInteractables();
    this.redraw();
  }

  get visible(): boolean { return this.root.visible; }
  /** Development: the model the plate shows. */
  get shown(): WalkPanelModel | null { return this.model; }

  private button(action: WalkPanelAction): WalkPanelButton | null {
    const model = this.model;
    return model ? model[action] : null;
  }

  private press(action: WalkPanelAction): void {
    const button = this.button(action);
    if (!this.root.visible || !button?.visible || !button.enabled) return;
    this.onPress(action);
  }

  private syncInteractables(): void {
    for (const action of ACTIONS) {
      const entry = this.buttons.get(action)!;
      const visible = this.root.visible && this.button(action)?.visible === true;
      const ray = visible && this.interactive, poke = ray && this.touch;
      if (ray !== entry.ray) { if (ray) entry.entity.addComponent(RayInteractable); else entry.entity.removeComponent(RayInteractable); entry.ray = ray; }
      if (poke !== entry.poke) { if (poke) entry.entity.addComponent(PokeInteractable); else entry.entity.removeComponent(PokeInteractable); entry.poke = poke; }
      if (!visible && this.hovered === action) this.hovered = null;
    }
  }

  private redraw(): void {
    const model = this.model;
    if (!model || !model.visible) return;
    const key = JSON.stringify(model) + (this.hovered ?? '');
    if (key === this.drawnKey) return;
    this.drawnKey = key;
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(23, 26, 23, 0.94)';
    roundRect(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.lineWidth = 5; g.strokeStyle = C.surfaceBorder; g.stroke();
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = C.heading;
    g.font = '700 46px Barlow, Arial, sans-serif';
    g.fillText(model.title, 40, 62, W - 80);
    g.fillStyle = C.text;
    g.font = '500 34px Barlow, Arial, sans-serif';
    g.fillText(model.status, 40, 118, W - 80);
    for (const action of ACTIONS) {
      const button = model[action];
      if (!button.visible) continue;
      const [x, y, w, h] = RECTS[action], hover = this.hovered === action && button.enabled;
      g.globalAlpha = button.enabled ? 1 : 0.42;
      g.fillStyle = action === 'enter' || action === 'leave' ? (hover ? C.primaryHover : C.primary) : (hover ? C.buttonHover : C.button);
      roundRect(g, x, y, w, h, 18); g.fill();
      g.lineWidth = hover ? 6 : 4; g.strokeStyle = hover ? C.selectedBorder : action === 'enter' || action === 'leave' ? C.primaryBorder : C.buttonBorder; g.stroke();
      g.fillStyle = C.text; g.textAlign = 'center';
      g.font = '600 40px Barlow, Arial, sans-serif';
      g.fillText(button.label, x + w / 2, y + h / 2 + 2, w - 30);
      g.textAlign = 'left'; g.globalAlpha = 1;
    }
    g.fillStyle = C.secondary;
    g.font = '500 28px Barlow, Arial, sans-serif';
    model.hints.slice(0, 5).forEach((hint, index) => g.fillText(hint, 40, 300 + index * 40, W - 80));
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    for (const { entity } of this.buttons.values()) entity.dispose();
    this.buttons.clear();
    this.entity.dispose();
    this.texture.dispose();
    this.plane.dispose();
    this.face.dispose();
    this.hitGeometry.dispose();
    this.hidden.dispose();
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
