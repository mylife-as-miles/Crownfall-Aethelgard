// The lessons' plate on the Quest app's own screens (quest-lessons.ts decides what it shows), in the language of the
// desktop lesson card: a world-space panel of dark glass with a parchment edge, the narrator's medallion and a ribbon
// nameplate with the lesson's title, the step's demonstration picture (a poster: never video on the Quest), George's words
// and the how-to line in rich text (keywords lit, input glyphs for hands or controllers drawn inline), the step diamonds,
// and the prompts as pressable buttons with their glyphs.
//
// Two shapes (quest-lesson-plate-layout.ts): wide, text left and picture right, below the menu panel; tall, the picture
// on top, beside the view in the village. In VR a soft dark halo sits behind the plate over the virtual scene; in Mixed
// Reality (`isMixedRealitySession`) there is no halo at all, never anything over the room, and the panel's own backing is
// denser with a light rim, so it reads against a bright room.
//
// It is drawn on a canvas, as My Legacy's walk panel is, so every language draws with the browser's own fonts. It redraws
// only when what it shows changes (and once when its picture arrives); the medallion's speaking glow is a separate
// additive sprite whose opacity alone moves. The plate keeps a comfortable distance (1 to 1.4 m) along the direction it
// is placed and scales with that distance, so its type stays at least about 1.2 degrees of view.

import { AdditiveBlending, BoxGeometry, CanvasTexture, DoubleSide, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, PokeInteractable, RayInteractable, SRGBColorSpace } from '@iwsdk/core';
import { QuestLessonHand } from './quest-lesson-gesture';
import type { Entity, World } from '@iwsdk/core';
import { isMixedRealitySession } from '../../../shared/play/xr-display-mode';
import type { QuestLessonButton, QuestLessonPlateModel } from './quest-lessons.js';
import { plateLayout, PLATE_M_PER_PX, PLATE_REFERENCE_DISTANCE, type PlateLayout, type PlateShape } from './quest-lesson-plate-layout.js';
import { drawPlate } from './quest-lesson-plate-draw.js';

/** The old plate's size, metres: callers place the plate where its centre was; the new plate hangs from that top edge. */
const LEGACY_HALF_HEIGHT = 0.105;
/** The comfortable distance range, metres. */
export const PLATE_DISTANCE = { min: 1.0, max: 1.4 } as const;
const MAX_BUTTONS = 3;

/** Where the plate goes for a requested point: the same direction from the eye, at a comfortable distance; and its scale
 * (1 at the reference distance). The point is where the old, smaller plate's centre was; the plate hangs from its top. */
export function platePlacement(x: number, y: number, z: number, heightPx: number): { position: [number, number, number]; scale: number } {
  const d0 = Math.hypot(x, y, z) || 1;
  const distance = Math.min(PLATE_DISTANCE.max, Math.max(PLATE_DISTANCE.min, d0));
  const k = distance / d0, scale = distance / PLATE_REFERENCE_DISTANCE;
  const top = (y + LEGACY_HALF_HEIGHT) * k;
  return { position: [x * k, top - (heightPx * PLATE_M_PER_PX * scale) / 2, z * k], scale };
}

export class QuestLessonPlate {
  readonly root = new Group();
  private readonly entity: Entity;
  private readonly canvas: HTMLCanvasElement;
  private texture: CanvasTexture;
  private readonly plane = new PlaneGeometry(1, 1);
  private readonly face: MeshBasicMaterial;
  private readonly faceMesh: Mesh;
  private readonly halo: Mesh;
  private readonly haloMaterial: MeshBasicMaterial;
  private readonly glow: Mesh;
  private readonly glowMaterial: MeshBasicMaterial;
  private readonly hitGeometry = new BoxGeometry(1, 1, 0.02);
  private readonly gestureCanvas = document.createElement('canvas');
  private readonly gestureTexture = new CanvasTexture(this.gestureCanvas);
  private readonly gesturePlane = new PlaneGeometry(0.082, 0.082);
  private readonly gestureFace = new MeshBasicMaterial({ map: this.gestureTexture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false });
  private readonly gestureMesh = new Mesh(this.gesturePlane, this.gestureFace);
  private readonly hand = new QuestLessonHand();
  private gestureElapsed = 0;
  private gestureLastDraw = -Infinity;
  private readonly hidden = new MeshBasicMaterial({ visible: false });
  private readonly slots: { entity: Entity; mesh: Mesh; ray: boolean; poke: boolean; id: QuestLessonButton | null; rect: readonly [number, number, number, number] }[] = [];
  private readonly posters = new Map<string, HTMLImageElement>();
  /** Posters that failed to load: the plate is then laid out without a picture. */
  private readonly missing = new Set<string>();
  private model: QuestLessonPlateModel | null = null;
  private layout: PlateLayout = plateLayout('wide', { poster: false, buttons: 0 });
  private shape: PlateShape | null = null;
  private drawnKey = '';
  private hovered = -1;
  private touch = true;
  private mixed = false;

  constructor(private readonly world: World, parent: Entity, private readonly onPress: (button: QuestLessonButton) => void) {
    this.root.name = 'Lesson caption plate';
    this.root.visible = false;
    this.gestureCanvas.width = this.gestureCanvas.height = 144;
    this.gestureTexture.colorSpace = SRGBColorSpace;
    this.gestureMesh.name = 'Ealdholt lesson ghost hand';
    this.gestureMesh.renderOrder = 1002;
    this.gestureMesh.visible = false;
    this.root.add(this.gestureMesh);
    this.entity = world.createTransformEntity(this.root, { parent });
    this.canvas = document.createElement('canvas');
    this.texture = this.makeTexture();
    // The VR halo: a soft dark ellipse behind the plate over the virtual scene (hidden in Mixed Reality).
    this.haloMaterial = new MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.62)'], [0.55, 'rgba(0,0,0,0.38)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.halo = new Mesh(this.plane, this.haloMaterial);
    this.halo.name = 'Lesson plate halo'; this.halo.renderOrder = 9; this.halo.position.z = -0.004;
    this.face = new MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false, side: DoubleSide, depthTest: false });
    this.faceMesh = new Mesh(this.plane, this.face);
    this.faceMesh.name = 'Lesson caption plate face'; this.faceMesh.renderOrder = 10;
    // The medallion's speaking glow: additive, its opacity alone animates.
    this.glowMaterial = new MeshBasicMaterial({ map: radialTexture([[0, 'rgba(224,169,72,0)'], [0.52, 'rgba(224,169,72,0)'], [0.62, 'rgba(255,200,110,0.95)'], [1, 'rgba(224,169,72,0)']]), transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0.35 });
    this.glow = new Mesh(this.plane, this.glowMaterial);
    this.glow.name = 'Lesson plate medallion glow'; this.glow.renderOrder = 11; this.glow.position.z = 0.002;
    this.root.add(this.halo, this.faceMesh, this.glow);
    for (let index = 0; index < MAX_BUTTONS; index++) {
      const mesh = new Mesh(this.hitGeometry, this.hidden);
      mesh.name = `Lesson_Button_${index}`;
      const entity = world.createTransformEntity(mesh, { parent: this.entity });
      mesh.addEventListener('pointerenter', (() => { this.hovered = index; this.redraw(); }) as never);
      mesh.addEventListener('pointerleave', (() => { if (this.hovered === index) { this.hovered = -1; this.redraw(); } }) as never);
      mesh.addEventListener('click', (() => { const slot = this.slots[index]; if (this.root.visible && slot?.id) this.onPress(slot.id); }) as never);
      this.slots.push({ entity, mesh, ray: false, poke: false, id: null, rect: [0, 0, 0, 0] });
    }
  }

  /** Places the plate along the direction of `x, y, z` in its parent's space (the old plate's centre), at a comfortable
   * distance, turned to face the parent's origin (the viewer's eye). Called each frame while shown: it also follows a
   * change between VR and Mixed Reality and moves the speaking glow (no canvas work). */
  place(x: number, y: number, z: number): void {
    const { position: [px, py, pz], scale } = platePlacement(x, y, z, this.layout.height);
    this.root.position.set(px, py, pz);
    this.root.scale.setScalar(scale);
    this.root.rotation.set(Math.atan2(py, Math.hypot(px, pz)), Math.atan2(-px, -pz), 0, 'YXZ');
    const mixed = isMixedRealitySession(this.world.renderer?.xr?.getSession?.() ?? null);
    if (mixed !== this.mixed) { this.mixed = mixed; this.halo.visible = !mixed; this.redraw(); }
    const model = this.model;
    this.glowMaterial.opacity = !model?.speaking ? 0.35 : model.reducedMotion ? 0.6 : 0.575 + 0.225 * Math.sin((performance.now() / 1000) * (Math.PI * 2 / 1.6));
  }

  setTouch(touch: boolean): void { if (touch !== this.touch) { this.touch = touch; this.sync(); } }

  update(model: QuestLessonPlateModel): void {
    if (model.gesture !== this.model?.gesture) { this.gestureElapsed = 0; this.gestureLastDraw = -Infinity; }
    this.model = model;
    this.root.visible = model.visible;
    this.gestureMesh.visible = model.visible && model.gesture !== undefined;
    this.relayout();
    this.sync();
    this.redraw();
  }

  get visible(): boolean { return this.root.visible; }
  get shown(): QuestLessonPlateModel | null { return this.model; }
  /** The canvas as drawn (for proofs and tests). */
  get surface(): HTMLCanvasElement { return this.canvas; }
  get mixedReality(): boolean { return this.mixed; }
  /** For a proof outside a headset: draw as Mixed Reality (true) or VR (false). */
  forceMixedReality(mixed: boolean): void { this.mixed = mixed; this.halo.visible = !mixed; this.drawnKey = ''; this.redraw(); }

  advanceGesture(delta: number): void {
    const gesture = this.model?.gesture;
    if (!gesture || !this.gestureMesh.visible) return;
    this.gestureElapsed += delta;
    if (this.gestureElapsed - this.gestureLastDraw < 1 / 12) return;
    const context = this.gestureCanvas.getContext('2d');
    if (!context) return;
    this.hand.draw(context, gesture, this.gestureElapsed);
    this.gestureTexture.needsUpdate = true;
    this.gestureLastDraw = this.gestureElapsed;
  }

  private makeTexture(): CanvasTexture {
    const texture = new CanvasTexture(this.canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    // No mipmaps: the plate is read up close, and they would add a third to its memory.
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    return texture;
  }

  private relayout(): void {
    const model = this.model;
    const shape: PlateShape = model?.shape ?? 'wide';
    const buttons = model?.buttons ?? [];
    this.layout = plateLayout(shape, { poster: !!model?.poster && !this.missing.has(model.poster), buttons: buttons.length });
    const { width, height } = this.layout;
    if (shape !== this.shape) {
      // A new shape is a new canvas size: the texture is re-made at that size (only when moving between menu and village).
      this.shape = shape;
      this.canvas.width = width; this.canvas.height = height;
      this.texture.dispose();
      this.texture = this.makeTexture();
      this.face.map = this.texture; this.face.needsUpdate = true;
      this.drawnKey = '';
    }
    const k = PLATE_M_PER_PX;
    this.faceMesh.scale.set(width * k, height * k, 1);
    // Keep the demonstration on the poster, clear of the caption and touch targets.
    const poster = this.layout.poster;
    this.gestureMesh.position.set(
      poster ? (poster[0] + poster[2] - 76 - width / 2) * k : width * k / 2 + 0.055,
      poster ? (height / 2 - poster[1] - 76) * k : height * k / 4,
      0.008,
    );
    this.halo.scale.set(width * k * 1.55, height * k * 1.9, 1);
    const [mx, my, mr] = this.layout.medallion;
    this.glow.scale.set(mr * 3.2 * k, mr * 3.2 * k, 1);
    this.glow.position.set(mx * k - (width * k) / 2, (height * k) / 2 - my * k, 0.002);
    this.slots.forEach((slot, index) => {
      const button = buttons[index], rect = this.layout.buttons[index];
      slot.id = button && rect ? button.id : null;
      slot.rect = rect ?? [0, 0, 0, 0];
      const [x, y, w, h] = slot.rect;
      slot.mesh.scale.set(Math.max(w, 1) * k, Math.max(h, 1) * k, 1);
      slot.mesh.position.set((x + w / 2) * k - (width * k) / 2, (height * k) / 2 - (y + h / 2) * k, 0.004);
    });
  }

  private sync(): void {
    for (const slot of this.slots) {
      const ray = this.root.visible && slot.id !== null, poke = ray && this.touch;
      if (ray !== slot.ray) { if (ray) slot.entity.addComponent(RayInteractable); else slot.entity.removeComponent(RayInteractable); slot.ray = ray; }
      if (poke !== slot.poke) { if (poke) slot.entity.addComponent(PokeInteractable); else slot.entity.removeComponent(PokeInteractable); slot.poke = poke; }
    }
  }

  /** The poster's image once loaded (null until then; it redraws when it arrives). A few are kept. */
  private poster(url: string | null | undefined): HTMLImageElement | null {
    if (!url) return null;
    let image = this.posters.get(url);
    if (!image) {
      image = new Image();
      image.decoding = 'async';
      image.onload = () => { if (this.model?.poster === url) { this.drawnKey = ''; this.redraw(); } };
      image.onerror = () => { this.missing.add(url); if (this.model?.poster === url) { this.relayout(); this.drawnKey = ''; this.redraw(); } };
      image.src = url;
      this.posters.set(url, image);
      if (this.posters.size > 4) this.posters.delete(this.posters.keys().next().value!);
    }
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  private redraw(): void {
    const model = this.model;
    if (!model || !model.visible) return;
    const image = this.poster(model.poster);
    const { speaking: _speaking, reducedMotion: _reduced, ...shown } = model;
    const key = JSON.stringify(shown) + this.hovered + this.mixed + !!image;
    if (key === this.drawnKey) return;
    this.drawnKey = key;
    const g = this.canvas.getContext('2d');
    if (!g) return;
    drawPlate(g, this.layout, model, { hovered: this.hovered, mixedReality: this.mixed, poster: image });
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    for (const { entity } of this.slots) entity.dispose();
    this.slots.length = 0;
    this.entity.dispose();
    this.texture.dispose();
    this.plane.dispose();
    this.face.dispose();
    this.haloMaterial.map?.dispose(); this.haloMaterial.dispose();
    this.glowMaterial.map?.dispose(); this.glowMaterial.dispose();
    this.gestureTexture.dispose();
    this.gesturePlane.dispose();
    this.gestureFace.dispose();
    this.hitGeometry.dispose();
    this.hidden.dispose();
    this.posters.clear();
    this.missing.clear();
  }
}

/** A small radial gradient texture (the halo, the glow). */
function radialTexture(stops: readonly (readonly [number, string])[]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

