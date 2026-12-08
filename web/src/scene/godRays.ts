/**
 * Light shafts (god rays) on pmndrs/postprocessing's GodRaysEffect, shared by the match's two pipelines: the fallback
 * chain (postfx.ts) puts a ShaftsEffect in its glare-and-grade pass, the arena look (battlefield-look.ts) runs one on its
 * own and adds its texture where its grade reads the scene, as it does the glare.
 *
 * A shaft effect draws a light source (a mesh that is never in the scene: the hall's high windows, the panorama's
 * eclipse, a sun pillar's column) into a half-resolution mask, depth-tested against the frame so whatever stands in
 * front of the light cuts it, blurs it, and streaks it toward the light's place on screen. The light's colour, strength
 * and reach come from the arena's look (arena.ts GodRayLook), the sample count from the quality tier (quality.ts
 * `godRays`: none on Low and Medium).
 *
 * Readability first: what a shaft adds to a pixel is scaled by the depth of air in front of it (1 - e^(-d / haze)), so
 * the far walls and the sky take the shafts and the board and the figures a few units from the camera take little.
 * When the light is out of view, or there is none, the effect does no work at all (its mask is cleared once).
 */
import * as THREE from "three";
import { BlendFunction, GodRaysEffect, KernelSize } from "postprocessing";
import type { GodRayLook } from "./arena";
import type { SpellShaft } from "./vfx/spells/spell";

/** The sample count the looks' decay is given at (GodRayLook.decay); other counts keep the same shaft length. */
const LOOK_SAMPLES = 60;
/** Per-sample weight and the overall exposure of the radial pass (GodRaysMaterial), before the look's strength. */
const SHAFT_WEIGHT = 0.4;
const SHAFT_EXPOSURE = 0.6;

/** The shafts' texture tinted by the look and thinned by the air in front of each surface. */
const SHAFTS_GLSL = /* glsl */ `
  #ifdef FRAMEBUFFER_PRECISION_HIGH
  uniform mediump sampler2D map;
  #else
  uniform lowp sampler2D map;
  #endif
  uniform vec3 tint;
  uniform float haze;

  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    float air = 1.0 - exp(-max(-getViewZ(depth), 0.0) / haze);
    outputColor = vec4(texture2D(map, uv).rgb * tint * air, inputColor.a);
  }
`;

/** A light source for a shaft effect: a mesh drawn only into the effect's mask, white (the look tints the shafts). */
export function shaftSource(geometry: THREE.BufferGeometry, material?: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material ?? new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false }));
  mesh.name = "GodRaySource";
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * A sun pillar's light source: an open column, a unit tall and a unit wide, standing a quarter of its height below its
 * origin, so the shafts radiate from a quarter of the way up (the chest of the figure burning in it). placePillar sizes
 * and places it.
 */
export function pillarSource(): THREE.Mesh {
  return shaftSource(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.25, 0));
}

/** What a burning sun pillar asks of the shafts (vfx/spells/spell.ts SpellState.shaft). */
export type ShaftLight = SpellShaft;

/** Puts the pillar's source (pillarSource) on a burning column, in the frame's scene coordinates. */
export function placePillar(source: THREE.Mesh, light: ShaftLight): void {
  source.position.set(light.x, light.y + light.height * 0.25, light.z);
  source.scale.set(light.radius, light.height, light.radius);
  source.updateMatrix();
}

/** The colour a shaft adds at full air: the look's colour by its strength, by `gain` (a pillar's own share). */
const tintColour = new THREE.Color();
export function shaftTint(look: GodRayLook, gain: number, out: THREE.Vector3, colour = look.color): THREE.Vector3 {
  tintColour.setHex(colour);
  return out.set(tintColour.r, tintColour.g, tintColour.b).multiplyScalar(look.strength * gain);
}

/** What GodRaysEffect keeps that its typings leave out. */
interface GodRaysInternals { camera: THREE.Camera; renderTargetB: THREE.WebGLRenderTarget; renderTargetLight: THREE.WebGLRenderTarget }

const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();
const clearColour = new THREE.Color();

/**
 * GodRaysEffect with the look's tint and the air's thinning, a half-resolution mask, the decay held to one shaft length
 * whatever the sample count, and no work while its light is off or out of view.
 */
export class ShaftsEffect extends GodRaysEffect {
  /** Off: nothing is drawn and the shafts are black (a pillar that is not burning). */
  active = true;
  private cleared = false;
  private look: GodRayLook;
  private samplesUsed: number;

  constructor(camera: THREE.Camera, source: THREE.Mesh, look: GodRayLook, samples: number) {
    super(camera, source, {
      blendFunction: BlendFunction.ADD, samples, density: look.density, decay: look.decay, weight: SHAFT_WEIGHT,
      exposure: SHAFT_EXPOSURE, clampMax: 1, blur: true, kernelSize: KernelSize.SMALL, resolutionScale: 0.5,
    });
    this.look = look;
    this.samplesUsed = samples;
    this.uniforms.set("tint", new THREE.Uniform(new THREE.Vector3()));
    this.uniforms.set("haze", new THREE.Uniform(look.haze));
    (this as unknown as { setFragmentShader(source: string): void }).setFragmentShader(SHAFTS_GLSL);
    this.setLook(look, 1);
  }

  /** The look's reach and decay, and its tint by `gain` (in place, nothing is rebuilt). */
  setLook(look: GodRayLook, gain: number, colour = look.color): void {
    this.look = look;
    const material = this.godRaysMaterial;
    material.density = look.density;
    material.decay = Math.pow(look.decay, LOOK_SAMPLES / Math.max(1, this.samplesUsed));
    shaftTint(look, gain, this.uniforms.get("tint")!.value as THREE.Vector3, colour);
    this.uniforms.get("haze")!.value = look.haze;
  }

  /** The tint the shafts are added with (for a pipeline that adds the texture itself). */
  get tint(): THREE.Vector3 { return this.uniforms.get("tint")!.value as THREE.Vector3; }
  get haze(): number { return this.look.haze; }

  /** Whether the source can put anything in the mask this frame: on, and some of it in view. */
  private lit(camera: THREE.Camera): boolean {
    const source = this.lightSource as THREE.Mesh;
    if (!this.active || !source.visible) return false;
    source.updateMatrixWorld(true);
    const geometry = source.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    return frustum.intersectsObject(source);
  }

  override update(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, deltaTime?: number): void {
    const own = this as unknown as GodRaysInternals;
    if (!this.lit(own.camera)) {
      if (this.cleared) return;
      // Black once, then nothing more until the light is back.
      const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
      renderer.getClearColor(clearColour);
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(own.renderTargetB);
      renderer.clear(true, false, false);
      renderer.setClearColor(clearColour, alpha);
      renderer.setRenderTarget(target);
      this.cleared = true;
      return;
    }
    this.cleared = false;
    super.update(renderer, inputBuffer, deltaTime);
  }

  override setSize(width: number, height: number): void {
    super.setSize(width, height);
    // The mask at the shafts' own resolution: it is blurred and streaked there anyway.
    (this as unknown as GodRaysInternals).renderTargetLight.setSize(this.resolution.width, this.resolution.height);
  }
}
