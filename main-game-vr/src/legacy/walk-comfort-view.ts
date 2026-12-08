// The Quest walk's comfort pieces as drawn in a headset (IWSDK, super-three from @iwsdk/core), shared by every
// full-size walk: the fallback holding's (./environment/walk-view.ts) and House Ealdholt's village
// (./aethelgard/village-walk-view.ts). One head-locked sphere draws the fade and the comfort vignette; one line and a
// ground marker draw the teleport arc, gold where it may land and red where it may not. The free-pinch read that aims
// a teleport from a hand is here too. The rules they follow are pure and tested in ./quest-walk.ts and
// shared/legacy/exploration/walk-xr.ts. Allocation-free per frame: every vector and buffer is preallocated.

import {
  BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial,
  Quaternion, RingGeometry, ShaderMaterial, SphereGeometry, Vector3,
} from '@iwsdk/core';
import type { Object3D, World } from '@iwsdk/core';
import type { WalkArea, WalkWorld } from '../../../shared/legacy/exploration/walk';
import { traceTeleportArc } from '../../../shared/legacy/exploration/walk-xr';
import type { TeleportArcHit } from '../../../shared/legacy/exploration/walk-xr';
import type { TeleportValidator } from './quest-walk';
import { TELEPORT_ARC_COLOURS } from './quest-walk';

export const TELEPORT_ARC_POINTS = 48;

const OVERLAY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
// Fade: uniform black. Vignette: darkens the periphery beyond an angle that narrows as it strengthens.
const OVERLAY_FRAGMENT = /* glsl */ `
uniform float uFade;
uniform float uVignette;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float angle = acos(clamp(-d.z, -1.0, 1.0));
  // Walking pace (about 0.33) leaves roughly the central 90 degrees clear; running narrows it to about 60.
  float inner = mix(1.05, 0.35, uVignette);
  float mask = uVignette > 0.001 ? smoothstep(inner, inner + 0.3, angle) : 0.0;
  gl_FragColor = vec4(0.0, 0.0, 0.0, max(uFade, mask));
}`;

/** The head-locked fade and comfort vignette: drawn last, over everything, only while either is above zero. */
export class WalkComfortOverlay {
  private readonly material: ShaderMaterial;
  private readonly mesh: Mesh;
  private parent: Object3D | null = null;

  constructor(name = 'Walk mode fade and comfort vignette') {
    this.material = new ShaderMaterial({
      uniforms: { uFade: { value: 0 }, uVignette: { value: 0 } }, vertexShader: OVERLAY_VERTEX, fragmentShader: OVERLAY_FRAGMENT,
      transparent: true, depthTest: false, depthWrite: false, side: BackSide, toneMapped: false,
    });
    this.mesh = new Mesh(new SphereGeometry(0.25, 24, 16), this.material);
    this.mesh.name = name;
    this.mesh.renderOrder = 10000;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get visible(): boolean { return this.mesh.visible; }
  get fade(): number { return this.material.uniforms.uFade.value as number; }
  get vignette(): number { return this.material.uniforms.uVignette.value as number; }

  /** Shows `fade` (0..1 black) and `vignette` (0..1) on `head`; hides itself at zero. */
  set(head: Object3D, fade: number, vignette: number): void {
    const on = fade > 0.001 || vignette > 0.001;
    if (on && this.parent !== head) { head.add(this.mesh); this.parent = head; }
    this.mesh.visible = on;
    this.material.uniforms.uFade.value = fade;
    this.material.uniforms.uVignette.value = vignette;
  }

  dispose(): void {
    this.mesh.visible = false;
    this.mesh.removeFromParent();
    this.parent = null;
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * The teleport arc and its landing marker, traced and drawn in a content frame (the walk world's metres). Gold where
 * the arc may land, red where it may not (TELEPORT_ARC_COLOURS).
 */
export class TeleportArcView {
  readonly group = new Group();
  private readonly points = new Float32Array(TELEPORT_ARC_POINTS * 3);
  private readonly geometry = new BufferGeometry();
  private readonly lineMaterial = new LineBasicMaterial({ color: new Color(TELEPORT_ARC_COLOURS.valid), transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
  private readonly marker = new Group();
  private readonly markerGeometries = [new RingGeometry(0.24, 0.32, 40), new CircleGeometry(0.1, 24)];
  private readonly markerMaterial = new MeshBasicMaterial({ color: new Color(TELEPORT_ARC_COLOURS.valid), transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide, toneMapped: false });
  private readonly valid = new Color(TELEPORT_ARC_COLOURS.valid);
  private readonly invalid = new Color(TELEPORT_ARC_COLOURS.invalid);
  private readonly hit: TeleportArcHit = { x: 0, y: 0, z: 0, hit: false };
  private readonly origin = new Vector3();
  private readonly direction = new Vector3();
  private readonly quaternion = new Quaternion();
  private readonly inverse = new Quaternion();
  /** Whether the last trace may land. */
  landable = false;

  constructor(name = 'Walk mode teleport arc') {
    this.geometry.setAttribute('position', new BufferAttribute(this.points, 3));
    this.geometry.setDrawRange(0, 0);
    const line = new Line(this.geometry, this.lineMaterial);
    line.frustumCulled = false;
    line.renderOrder = 20;
    for (const geometry of this.markerGeometries) {
      const disc = new Mesh(geometry, this.markerMaterial);
      disc.rotation.x = -Math.PI / 2;
      disc.renderOrder = 21;
      this.marker.add(disc);
    }
    this.group.name = name;
    this.group.add(line, this.marker);
    this.group.visible = false;
  }

  get visible(): boolean { return this.group.visible; }

  /**
   * Traces the arc from `ray` (a hand's or controller's ray space) through `world`, in `content`'s frame, validates its
   * landing point with `validator` and draws it. Returns whether it may land (the target is then `validator.target`).
   */
  trace(ray: Object3D, content: Object3D, world: WalkWorld, area: WalkArea, validator: TeleportValidator): boolean {
    if (this.group.parent !== content) content.add(this.group);
    ray.getWorldPosition(this.origin);
    ray.getWorldQuaternion(this.quaternion);
    this.direction.set(0, 0, -1).applyQuaternion(this.quaternion);
    content.worldToLocal(this.origin);
    content.getWorldQuaternion(this.inverse).invert();
    this.direction.applyQuaternion(this.inverse);
    const count = traceTeleportArc(world, this.origin, this.direction, this.points, this.hit);
    this.geometry.setDrawRange(0, count);
    (this.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    const target = this.hit.hit ? validator.validate(world, area, this.hit.x, this.hit.y, this.hit.z) : null;
    this.landable = target !== null;
    const colour = this.landable ? this.valid : this.invalid;
    this.lineMaterial.color.copy(colour);
    this.markerMaterial.color.copy(colour);
    this.marker.visible = this.hit.hit;
    if (this.hit.hit) this.marker.position.set(target ? target.x : this.hit.x, (target ? target.y : this.hit.y) + 0.03, target ? target.z : this.hit.z);
    this.group.visible = true;
    return this.landable;
  }

  hide(): void {
    this.group.visible = false;
    this.landable = false;
    this.geometry.setDrawRange(0, 0);
  }

  dispose(): void {
    this.hide();
    this.group.removeFromParent();
    this.geometry.dispose();
    this.lineMaterial.dispose();
    for (const geometry of this.markerGeometries) geometry.dispose();
    this.markerMaterial.dispose();
  }
}

/** One frame's pinch, as TeleportAim reads it. */
export interface FreePinch { start: boolean; active: boolean; end: boolean; rayBusy: boolean }
/**
 * Reads the first tracked hand that is pinching (right first) into `out`, with whether its ray rests on a control (a
 * pinch there is a press, never an aim). Returns the hand, or null when neither pinches.
 */
export function readFreePinch(world: World, out: FreePinch): 'left' | 'right' | null {
  const xr = world.input.xr;
  let hand: 'left' | 'right' | null = null;
  for (const side of ['right', 'left'] as const) {
    if (!xr.getPrimaryInputSource(side)?.hand) continue;
    const select = xr.getSelectState(side);
    if (select.start || select.active || select.end) { hand = side; out.start = select.start; out.active = select.active; out.end = select.end; break; }
  }
  if (!hand) out.start = out.active = out.end = false;
  out.rayBusy = hand ? world.input.multiPointers[hand].getRayBusy() : false;
  return hand;
}
