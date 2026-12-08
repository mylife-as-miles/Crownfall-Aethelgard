// The full source terrain can rotate in any direction. A 3D radius bounds its
// nearest point for all allowed yaw/tilt values, including maximum magnification.
import { EALDHOLT_VILLAGE_VIEWS, type EaldholtViewId } from '../../../../shared/legacy/aethelgard/village-views';
import type { Object3D, World } from '@iwsdk/core';
import { captureEntityOwner, disposeOwnedEntity, isCurrentEntityOwner, type EntityOwner } from '../entity-owner';
import { EALDHOLT_PANEL } from './preview-contract';

export const EALDHOLT_SOURCE_SCALE = .02;
// The tracked viewer stays stationary; present the miniature's rooftops and
// paths toward them before applying the existing ±.18-radian user tilt delta.
export const EALDHOLT_PRESENTATION_TILT = .5;
export const EALDHOLT_MAX_ZOOM = 1.3;
export const EALDHOLT_VIEWER_CLEARANCE = .75;
export const EALDHOLT_BASE_DEPTH = 3.8;

/** Keep the focal area above the complete village HUD, including enlarged text.
 * Comfort offsets are depth-scaled so moving the nearer panel does not put it
 * back across the distant miniature. Solid model bounds remain unchanged. */
export function ealdholtVillageElevation(depth: number, comfort: {
  posture: 'seated' | 'standing'; panelHeight: number; panelDistance: number; textScale: number;
}, referenceDepth = depth): number {
  if (!Number.isFinite(depth) || depth <= 0 || !Number.isFinite(referenceDepth) || referenceDepth <= 0) throw new RangeError('Village elevation depths must be finite and positive.');
  const distance = Math.max(1.2, Math.min(1.8, comfort.panelDistance)), panelY = -.55 + comfort.panelHeight;
  const elevation = (comfort.posture === 'standing' ? .70 : .75) * depth / referenceDepth
    + depth * (panelY / distance - (-.55 / EALDHOLT_PANEL.distance));
  const textScale = Math.max(1, Math.min(1.5, comfort.textScale / 100));
  const halfHeight = EALDHOLT_PANEL.height / 200 * EALDHOLT_PANEL.scale * distance / EALDHOLT_PANEL.distance * textScale;
  const panelTilt = Math.atan2(panelY, distance);
  const topAngle = Math.atan2(panelY + halfHeight * Math.cos(panelTilt), distance - halfHeight * Math.sin(panelTilt));
  // Three degrees leave room for the immediate focal area above the HUD edge.
  return Math.max(elevation, depth * Math.tan(topAngle + Math.PI / 60));
}

/** The preview sky is a stationary anchor child, never a miniature child.
 * Its owned entity participates in the same staged rollback as the model. */
export function placeEaldholtPreviewSky(world: Pick<World, 'createTransformEntity'>, anchor: EntityOwner,
  sky: Object3D, own: (release: () => void) => void): void {
  if (!isCurrentEntityOwner(anchor)) throw Error('Preview sky anchor is no longer available.');
  sky.position.set(0, 0, 0); sky.rotation.set(0, 0, 0); sky.scale.setScalar(EALDHOLT_SOURCE_SCALE);
  sky.visible = false; // Visibility is published by render() after setup commits.
  const owner = captureEntityOwner(world.createTransformEntity(sky, { parent: anchor.entity }));
  own(() => { disposeOwnedEntity(owner); });
}

export function ealdholtVillageDepth(radiusMetres: number): number {
  if (!Number.isFinite(radiusMetres) || radiusMetres <= 0) throw new RangeError('Village radius must be finite and positive.');
  return Math.max(EALDHOLT_BASE_DEPTH, radiusMetres * EALDHOLT_MAX_ZOOM + EALDHOLT_VIEWER_CLEARANCE);
}

export function ealdholtTabletopView(id: EaldholtViewId) {
  const view = EALDHOLT_VILLAGE_VIEWS.find(item => item.id === id);
  if (!view) return null;
  // Desktop camera elevation/FOV never become a tracked-head pose. Rotate the
  // miniature so its measured source viewing direction faces the stationary eye.
  const dx = view.position[0] - view.target[0], dz = view.position[2] - view.target[2];
  return { target: view.target, yaw: -Math.atan2(dx, dz) || 0, tilt: 0, zoom: id === 'overview' ? 1 : 1.2 };
}

/** Resolve the nearest equivalent angle without a long turn across ±π. */
export function ealdholtTurnDelta(current: number, target: number): number {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

export interface EaldholtMetreBounds {
  min: Readonly<{ x: number; y: number; z: number }>;
  max: Readonly<{ x: number; y: number; z: number }>;
}

/** Greatest viewer-facing Z of the complete, focused AABB at this actual pose.
 * THREE Euler XYZ with zero roll has Z row [-cos(pitch)*sin(yaw), sin(pitch),
 * cos(pitch)*cos(yaw)]. Selecting each axis endpoint by its coefficient is
 * exactly the maximum over all eight corners, without per-frame allocations.
 * Bounds already include source scale; zoom is the pivot's current scale. */
export function ealdholtViewForwardSupport(bounds: EaldholtMetreBounds, focusMetres: Readonly<{ x: number; y: number; z: number }>,
  pitch: number, yaw: number, zoom: number): number {
  const lo = bounds.min, hi = bounds.max;
  if (!Number.isFinite(lo.x) || !Number.isFinite(lo.y) || !Number.isFinite(lo.z)
    || !Number.isFinite(hi.x) || !Number.isFinite(hi.y) || !Number.isFinite(hi.z)
    || lo.x > hi.x || lo.y > hi.y || lo.z > hi.z
    || !Number.isFinite(focusMetres.x) || !Number.isFinite(focusMetres.y) || !Number.isFinite(focusMetres.z)
    || !Number.isFinite(pitch) || !Number.isFinite(yaw) || !Number.isFinite(zoom) || zoom <= 0) {
    throw new RangeError('View support requires finite bounds, focus, angles and positive zoom.');
  }
  const cosPitch = Math.cos(pitch), x = -cosPitch * Math.sin(yaw), y = Math.sin(pitch), z = cosPitch * Math.cos(yaw);
  const support = zoom * (x * ((x >= 0 ? hi.x : lo.x) - focusMetres.x)
    + y * ((y >= 0 ? hi.y : lo.y) - focusMetres.y) + z * ((z >= 0 ? hi.z : lo.z) - focusMetres.z));
  if (!Number.isFinite(support)) throw new RangeError('View support exceeds finite placement bounds.');
  return support;
}

/** Evaluate after interpolating the actual focus/rotation/zoom and before
 * rendering. If depth is eased separately, never ease below this current-pose
 * requirement; use ealdholtVillageDepth(radius) as the conservative fallback.
 * Every solid corner stays behind the same viewer-clearance plane. */
export function ealdholtVillageDepthForView(bounds: EaldholtMetreBounds, focusMetres: Readonly<{ x: number; y: number; z: number }>,
  pitch: number, yaw: number, zoom: number): number {
  return Math.max(EALDHOLT_BASE_DEPTH, ealdholtViewForwardSupport(bounds, focusMetres, pitch, yaw, zoom) + EALDHOLT_VIEWER_CLEARANCE);
}

export function ealdholtFocusRadius(bounds: EaldholtMetreBounds, focusMetres: Readonly<{ x: number; y: number; z: number }>): number {
  const x = Math.max(Math.abs(bounds.min.x - focusMetres.x), Math.abs(bounds.max.x - focusMetres.x));
  const y = Math.max(Math.abs(bounds.min.y - focusMetres.y), Math.abs(bounds.max.y - focusMetres.y));
  const z = Math.max(Math.abs(bounds.min.z - focusMetres.z), Math.abs(bounds.max.z - focusMetres.z));
  const radius = Math.hypot(x, y, z);
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Focused village bounds must be finite.');
  return radius;
}
