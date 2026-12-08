// SPDX-License-Identifier: MIT
// Desktop hooks of the zones. Each file in ./zones exports `desktopZone`; they are collected here, so a
// zone adds renderer-side behaviour (custom materials, per-frame updates) without touching shared files.

import type * as THREE from "three";
import type { Family } from "../../../../shared/story/wyrdmark";
import type { MaterialFactory } from "./materials";
import type { StageQuality, WyrdmarkStage } from "./stage";

/** What a zone's full-screen pass is given each frame. */
export interface ZonePassContext {
  renderer: THREE.WebGLRenderer;
  /** HDR scene colour so far (linear, half float, full resolution): the scene render, or the previous zone pass's output. */
  color: THREE.Texture;
  /** Scene depth (window-space 0..1, as written by the perspective camera). */
  depth: THREE.DepthTexture;
  /** The view camera: projectionMatrix, projectionMatrixInverse, matrixWorld (inverse view), matrixWorldInverse (view), position. */
  camera: THREE.PerspectiveCamera;
  /** Clock in seconds (fixed under capture) and the step since the previous frame (0 when the clock did not move). */
  time: number;
  dt: number;
  /** Render the result here: full-resolution HDR, every pixel written (copy `color` where the pass adds nothing). */
  output: THREE.WebGLRenderTarget;
  width: number;
  height: number;
  quality: StageQuality;
  /** Which family of cameras this frame is drawn for. */
  family: Family;
  /** Draw a full-screen ShaderMaterial (its vertex shader gets `uv`; use gl_Position = vec4(position.xy, 0, 1)) into a target. */
  drawFullscreen(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget): void;
}

/** A full-screen pass owned by a zone (fluid fog, haze, shafts): runs once per frame after the scene render and before
 *  the shared height fog, bloom and grade. With no pass registered the stage does no extra work. */
export interface ZonePass {
  id: string;
  /** Families it runs for (default: both). */
  families?: readonly Family[];
  /** Once, after the world is built and the bake applied. Allocate render targets and simulation state here. */
  init?(stage: WyrdmarkStage, quality: StageQuality): void;
  /** Return false to skip this frame (nothing must have been written to `output`). May render into its own targets first
   *  (a simulation step, a half-resolution march), and must leave the renderer's state as it found it. No allocation. */
  render(ctx: ZonePassContext): boolean | void;
  /** The drawing buffer changed size. */
  resize?(width: number, height: number): void;
  dispose?(): void;
}

export interface DesktopZone {
  id: string;
  /** Factories for surfaces declared with kind "custom" (or to override a data-described surface). */
  materials?: Readonly<Record<string, MaterialFactory>>;
  /** Full-screen passes of this zone, run in order after the scene render (see ZonePass). */
  passes?: readonly ZonePass[];
  /** Called once after the world is built and the bake applied, before the first frame. */
  setup?(stage: WyrdmarkStage): void | Promise<void>;
  /** Called every frame before the main pass, with the fixed or running clock in seconds. This is the zone's
   *  pre-pass: it may render into its own targets with stage.renderer / stage.scene / stage.camera (a planar
   *  reflection for puddles, say) and must leave the renderer's state as it found it. Must not allocate. */
  frame?(stage: WyrdmarkStage, timeSeconds: number): void;
}

const modules = import.meta.glob<{ desktopZone: DesktopZone }>("./zones/*.ts", { eager: true });
export const DESKTOP_ZONES: readonly DesktopZone[] = Object.keys(modules).sort().map((path) => modules[path].desktopZone);

export function zoneMaterialFactories(): Record<string, MaterialFactory> {
  const out: Record<string, MaterialFactory> = {};
  for (const zone of DESKTOP_ZONES) for (const [key, factory] of Object.entries(zone.materials ?? {})) out[key] = factory;
  return out;
}
