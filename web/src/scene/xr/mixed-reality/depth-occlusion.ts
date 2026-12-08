import * as THREE from "three";

/**
 * Real hands and things in front of the miniature hide it (Mixed Reality, WebXR depth sensing), with soft edges.
 *
 * When the session gives GPU depth (`depth-sensing`, gpu-optimized, float32: Quest 3 and Pro; not Quest 3S, which has
 * no depth sensor), the Mixed Reality frame is drawn into a two-eye HDR target first (as the VR look does) and then
 * composited into the headset framebuffer once per eye. The composite compares, per pixel, how far the drawn board is
 * with how far the real world is (both read back to metres through the eye's own projection: the headset's depth comes
 * in the same window-depth encoding three's own hard occluder writes as gl_FragDepth) and fades the board out where
 * something real stands in front. Nine depth taps (a percentage-closer filter over the coarse depth image) and a few
 * centimetres of depth band soften the edge, so a finger in front reads as a soft silhouette rather than a jagged cut;
 * what lies within about 2.5 cm behind a real surface still shows (the board's base and its shadows rest on the table).
 * Three's own hard occluder (WebXRManager.getDepthSensingMesh) is held off while this draws.
 *
 * Cost: the target the frame is drawn into (as VR's look already does) and one full-screen pass per eye with nine
 * texture-array taps; no material is changed, so every figure, effect and marker shader is covered as it is.
 */

const VERTEX = /* glsl */ `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2DArray tReal;
uniform vec2 uFrame;        // the two-eye target's size
uniform vec4 uEye;          // this eye's viewport in it
uniform float uLayer;       // this eye's layer of the real depth
uniform vec2 uRealTexel;    // one texel of the real depth image, in this eye's 0..1 coordinates
uniform mat4 uProjInv;      // this eye's inverse projection
uniform float uBand;        // metres of depth over which the board fades behind a real surface
uniform float uBias;        // how far behind a real surface the board still shows (it rests on the table)
uniform float uActive;      // 0 lets every pixel through (no real depth this frame)
float viewDistance(vec2 uv, float depth) {
  vec4 view = uProjInv * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return -view.z / view.w;
}
void main() {
  vec2 frame = gl_FragCoord.xy / uFrame;
  vec4 colour = texture2D(tScene, frame);
  float shown = 1.0;
  if (uActive > 0.5 && colour.a > 0.0) {
    vec2 uv = (gl_FragCoord.xy - uEye.xy) / uEye.zw;
    float board = viewDistance(uv, texture2D(tDepth, frame).r);
    shown = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 at = clamp(uv + vec2(float(x), float(y)) * uRealTexel * 1.5, 0.0, 1.0);
      float raw = texture(tReal, vec3(at, uLayer)).r;
      // No reading (0) or the far plane (1): nothing real in front.
      float real = raw <= 0.0 || raw >= 1.0 ? 1e6 : viewDistance(at, raw);
      shown += smoothstep(-uBand, uBand, real + uBias - board);
    }
    shown /= 9.0;
  }
  // The target holds the frame untoned and premultiplied; tone and encode it here, then fade it.
  gl_FragColor = vec4(colour.rgb, colour.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor *= shown;
}`;

export class DepthOcclusion {
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly quadScene = new THREE.Scene();
  private readonly size = new THREE.Vector2();
  private headset: THREE.WebGLRenderTarget | null = null;
  private heldMesh: (() => THREE.Mesh | null) | null = null;

  constructor(private readonly samples: number) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null }, tDepth: { value: null }, tReal: { value: null },
        uFrame: { value: new THREE.Vector2(1, 1) }, uEye: { value: new THREE.Vector4(0, 0, 1, 1) }, uLayer: { value: 0 },
        // The headset's depth image is coarse (a few hundred texels across per eye): taps 1.5 of them apart.
        uRealTexel: { value: new THREE.Vector2(1 / 240, 1 / 240) }, uProjInv: { value: new THREE.Matrix4() },
        // The board's base and its shadows lie on the real table by design, and the sensor is good to a centimetre or two:
        // the board hides only behind what stands a couple of centimetres in front of it (a hand over it, a cup).
        uBand: { value: 0.015 }, uBias: { value: 0.025 }, uActive: { value: 1 },
      },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      depthTest: false, depthWrite: false, transparent: true, toneMapped: true,
      // Premultiplied over (the frame is premultiplied): the board over passthrough, faded where the room is in front.
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    const uniforms = this.material.uniforms;
    // Called once per eye by the headset's stereo camera: that eye's viewport, projection and depth layer.
    this.quad.onBeforeRender = (_renderer, _scene, eye) => {
      const view = (eye as THREE.PerspectiveCamera & { viewport?: THREE.Vector4 }).viewport;
      if (view) { uniforms.uEye.value.copy(view); uniforms.uLayer.value = view.x > 0 ? 1 : 0; }
      uniforms.uProjInv.value.copy(eye.projectionMatrixInverse);
      this.material.uniformsNeedUpdate = true;
    };
    this.quadScene.add(this.quad);
  }

  /** The session gives GPU depth this frame. */
  static available(renderer: THREE.WebGLRenderer): boolean {
    return renderer.xr.hasDepthSensing() && !!renderer.xr.getDepthTexture();
  }

  /** Redirects the frame into the two-eye target (call before the scene's draw). */
  begin(renderer: THREE.WebGLRenderer): void {
    this.headset = renderer.getRenderTarget();
    if (this.headset) this.size.set(this.headset.width, this.headset.height);
    else renderer.getDrawingBufferSize(this.size);
    if (!this.target || this.target.width !== this.size.x || this.target.height !== this.size.y) {
      this.target?.dispose();
      this.target = new THREE.WebGLRenderTarget(this.size.x, this.size.y, {
        type: THREE.HalfFloatType, samples: this.samples, depthTexture: new THREE.DepthTexture(this.size.x, this.size.y),
      });
    }
    // Three's hard occluder would write the room's depth into this frame: the composite does it softly instead.
    const xr = renderer.xr as THREE.WebXRManager & { getDepthSensingMesh(): THREE.Mesh | null };
    this.heldMesh = xr.getDepthSensingMesh;
    xr.getDepthSensingMesh = () => null;
    // Cleared here: while the session gives depth, three leaves clearing to the headset (it skips its background pass,
    // as the XR framebuffer arrives clear each frame), which would leave this target holding every earlier frame.
    renderer.setRenderTarget(this.target);
    renderer.getClearColor(this.clearColour);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    renderer.setClearColor(this.clearColour, alpha);
  }
  private readonly clearColour = new THREE.Color();

  /** Composites the drawn frame into the headset, softly hidden where the room is nearer (call after the draw). */
  end(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    const target = this.target!;
    const xr = renderer.xr as THREE.WebXRManager & { getDepthSensingMesh(): THREE.Mesh | null };
    if (this.heldMesh) { xr.getDepthSensingMesh = this.heldMesh; this.heldMesh = null; }
    const real = renderer.xr.getDepthTexture();
    const uniforms = this.material.uniforms;
    uniforms.tScene.value = target.texture; uniforms.tDepth.value = target.depthTexture;
    uniforms.tReal.value = real; uniforms.uActive.value = real ? 1 : 0;
    uniforms.uFrame.value.copy(this.size);
    renderer.setRenderTarget(this.headset);
    renderer.render(this.quadScene, camera);
  }

  /** Puts three's hard occluder back if a draw threw between begin and end. */
  abandon(renderer: THREE.WebGLRenderer): void {
    const xr = renderer.xr as THREE.WebXRManager & { getDepthSensingMesh(): THREE.Mesh | null };
    if (this.heldMesh) { xr.getDepthSensingMesh = this.heldMesh; this.heldMesh = null; }
    renderer.setRenderTarget(this.headset);
  }

  dispose(): void {
    this.target?.dispose(); this.target = null;
    this.quad.geometry.dispose(); this.material.dispose();
  }
}
