/**
 * How the element spells get into the match's frame without the match changing how it draws.
 *
 * One object is added to the match's scene: a full-frame triangle drawn last of everything (transparent, the highest
 * render order). Just before it draws (onBeforeRender), with the match's own frame bound and every other piece of the
 * scene already in it, it copies that frame's colour and depth into a target of its own (a blit: nothing of the match's
 * target is resolved or thrown away), has the library draw over the copy (world.ts render), and then draws the result
 * back over the frame as its own draw. The match's bloom and grade then run once over all of it.
 *
 * Only for the match's own camera, into a 2D target the match drew (the arena's half-float scene target, or the
 * composer's): never to the canvas itself (the Low preset, safe rendering), in a headset, under an override material
 * (a depth pass), or into a cube. There it draws nothing and the frame is as it was.
 */
import * as THREE from "three";

const VERT = /* glsl */`
precision highp float;
out vec2 vUv;
void main() {
  // a full-frame triangle from the vertex index: the geometry's own positions are one point, so a pass that draws the
  // scene with an override material draws nothing of this
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tFrame;
uniform sampler2D tScene;
uniform float uOn;
uniform float uGain;
uniform float uExposure;
uniform float uMax;
uniform float uLens;
in vec2 vUv;
out vec4 outColor;
bool bad(vec3 c) {
  // NaN fails every comparison (and isnan may be folded away), Inf is beyond any finite bound
  return any(isnan(c)) || any(isinf(c)) || !(c.r >= 0.0 || c.r < 0.0) || !(c.g >= 0.0 || c.g < 0.0) || !(c.b >= 0.0 || c.b < 0.0)
    || max(max(abs(c.r), abs(c.g)), abs(c.b)) > 1e6;
}
void main() {
  if (uOn < 0.5) discard;
  vec3 scene = texture(tScene, vUv).rgb;
  vec3 c = texture(tFrame, vUv).rgb;
  // A pixel the library left NaN or infinite (the FLIP fluid's surface has done it) is the match's own pixel instead:
  // one such pixel through the match's bloom turns the whole frame black or white.
  if (bad(c)) c = scene;
  // An unwritten picture (exactly black where the match's frame is not) is the match's frame: nothing the library draws
  // outside the void's lens is pure black, and the lens is the one thing that may be.
  if (uLens < 0.5 && max(max(c.r, c.g), c.b) <= 0.0 && max(max(scene.r, scene.g), scene.b) > 0.004) c = scene;
  // the spells' part of the picture, by the runtime's exposure (1: as drawn), and never beyond what bloom can take
  c = clamp(scene + (c - scene) * uExposure, 0.0, uMax);
  outColor = vec4(c * uGain, 1.0);
}`;

/** What the compositor asks of the runtime, once a frame, with the match's frame bound. */
export interface CompositorClient {
  /** True when something should be drawn this frame for this camera. */
  wants(camera: THREE.Camera): boolean;
  /** Draws over `scene` (a copy of the frame) into `work` (the same copy), returns the finished picture. */
  draw(camera: THREE.PerspectiveCamera, scene: THREE.WebGLRenderTarget, work: THREE.WebGLRenderTarget): THREE.Texture | null;
  /** The light the frame is shown at while spells play: a flash brightens it, a storm's deck darkens it (1 = as it is). */
  gain(): number;
  /** How bright the spells' part of the picture is drawn (1: as the library draws it). */
  exposure?(): number;
  /** True while the void's lens draws (its horizon is the one pure black the library makes). */
  lensing?(): boolean;
}

/**
 * The brightest a spell's pixel is let into the match's frame (linear HDR). The library's hottest cores reach tens; past a
 * few hundred a single pixel through the match's bloom washes the frame white.
 */
const SPELL_MAX = 256;

interface FramebufferProps { __webglFramebuffer?: WebGLFramebuffer; __webglMultisampledFramebuffer?: WebGLFramebuffer }

export class ElementsCompositor {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.RawShaderMaterial;
  private scene: THREE.WebGLRenderTarget | null = null;
  private work: THREE.WebGLRenderTarget | null = null;
  private broken = false;
  /** How many frames drew this one; for the cost table. */
  frames = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly client: CompositorClient) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e-3);
    this.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { tFrame: { value: null }, tScene: { value: null }, uOn: { value: 0 }, uGain: { value: 1 }, uExposure: { value: 1 }, uMax: { value: SPELL_MAX }, uLens: { value: 0 } },
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = "Elements";
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1e9;
    this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.beforeDraw(renderer, scene, camera);
  }

  /** The targets the library draws into, sized to a frame: for its warm-up before the first real frame. */
  targetsFor(width: number, height: number, like?: THREE.WebGLRenderTarget | null): { scene: THREE.WebGLRenderTarget; work: THREE.WebGLRenderTarget } {
    this.ensure(width, height, like ?? null);
    return { scene: this.scene!, work: this.work! };
  }

  private ensure(width: number, height: number, like: THREE.WebGLRenderTarget | null): void {
    const type = like?.texture.type ?? THREE.HalfFloatType;
    const depthType = like?.depthTexture?.type ?? (like?.stencilBuffer ? THREE.UnsignedInt248Type : THREE.UnsignedIntType);
    const stencil = like?.stencilBuffer ?? false;
    const same = (t: THREE.WebGLRenderTarget | null) => t && t.width === width && t.height === height && t.texture.type === type && t.depthTexture?.type === depthType;
    if (same(this.scene) && same(this.work)) return;
    this.scene?.dispose(); this.work?.dispose();
    const make = () => {
      const depth = new THREE.DepthTexture(width, height, depthType);
      if (stencil) depth.format = THREE.DepthStencilFormat;
      const target = new THREE.WebGLRenderTarget(width, height, {
        type, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: stencil, depthTexture: depth,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
      });
      this.renderer.initRenderTarget(target);
      return target;
    };
    this.scene = make();
    this.work = make();
  }

  /** Copies colour and depth from one framebuffer to another, through three's own binding state. */
  private blit(from: WebGLFramebuffer | null, to: WebGLFramebuffer | null, width: number, height: number): boolean {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, state = this.renderer.state;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    return true;
  }

  private framebufferOf(target: THREE.WebGLRenderTarget): WebGLFramebuffer | null {
    const props = this.renderer.properties.get(target) as FramebufferProps;
    return props.__webglMultisampledFramebuffer ?? props.__webglFramebuffer ?? null;
  }

  private beforeDraw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const u = this.material.uniforms;
    u.uOn.value = 0;
    if (this.broken) return;
    const target = renderer.getRenderTarget();
    const kind = target as unknown as { isWebGLCubeRenderTarget?: boolean; isWebGL3DRenderTarget?: boolean; isWebGLArrayRenderTarget?: boolean } | null;
    if (!target || kind?.isWebGLCubeRenderTarget || kind?.isWebGL3DRenderTarget || kind?.isWebGLArrayRenderTarget) return;
    if (renderer.xr.isPresenting || scene.overrideMaterial || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    if (!this.client.wants(camera)) return;
    const width = target.width, height = target.height;
    const source = this.framebufferOf(target);
    if (!source) return;
    // The library's passes are renders of their own: they must not reset the match's draw counters mid-frame.
    const counting = renderer.info.autoReset;
    renderer.info.autoReset = false;
    try {
      this.ensure(width, height, target);
      const snap = this.scene!, work = this.work!;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      this.blit(source, this.framebufferOf(snap), width, height);
      this.blit(this.framebufferOf(snap), this.framebufferOf(work), width, height);
      if (this.frames === 0 && gl.getError() !== gl.NO_ERROR) {
        // the copy failed (a format the frame has that a copy can not match): elements stay off on this machine
        this.broken = true;
        console.warn("[elements] the frame could not be copied; element spells are off");
        renderer.setRenderTarget(target);
        return;
      }
      const picture = this.client.draw(camera as THREE.PerspectiveCamera, snap, work);
      renderer.setRenderTarget(target);
      if (!picture) return;
      u.tFrame.value = picture;
      u.tScene.value = snap.texture;
      u.uGain.value = this.client.gain();
      u.uExposure.value = this.client.exposure?.() ?? 1;
      u.uLens.value = this.client.lensing?.() ? 1 : 0;
      u.uOn.value = 1;
      this.frames += 1;
    } catch (error) {
      this.broken = true;
      console.warn("[elements] drawing failed; element spells are off", error);
      renderer.setRenderTarget(target);
    } finally {
      renderer.info.autoReset = counting;
    }
  }

  /**
   * Builds the compositor's own program as the match draws it, and the copies' targets at this size, under the loading
   * screen: otherwise the first frame of the first spell would wait for them.
   */
  async warm(width: number, height: number, camera: THREE.Camera, scene: THREE.Scene): Promise<void> {
    this.ensure(width, height, null);
    const visible = this.mesh.visible;
    this.mesh.visible = true;
    try { await this.renderer.compileAsync(this.mesh, camera, scene); } finally { this.mesh.visible = visible; }
    const programs = (this.renderer.properties.get(this.material) as { programs?: Map<string, { getUniforms(): unknown }> }).programs;
    programs?.forEach((program) => program.getUniforms());
  }

  /** True once a failure has turned the compositor off for good. */
  get failed(): boolean { return this.broken; }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.scene?.dispose();
    this.work?.dispose();
  }
}
