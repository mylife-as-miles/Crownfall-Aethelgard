import * as THREE from "three";

/**
 * The board's footprint while it is being placed on a real table: light lying on the table where the board will
 * stand, in the board's own marker language (board.ts MARKER_STYLES: light cut into the surface, never a sticker). A
 * frame line in the `select` gold with an ivory core, the eight-by-eight grid faint inside it, corner marks, a soft pool
 * of the same light, and a brighter bar on the near side (the player's, rank 1) so it is plain which way it will face.
 * Under its near edge, its size ("0.80 m across") and what a pinch does.
 *
 * It lives in the headset rig (room metres) on its own layer (MR_GHOST_LAYER), drawn without depth so it always reads
 * on the table, and costs two draws. Its light is written premultiplied: it adds to the passthrough under it and darkens
 * it a little, as a lamp's pool would.
 */
export const MR_GHOST_LAYER = 6;

/**
 * Marker colours (board.ts MARKER_STYLES.select, CURSOR_STYLE) as display (sRGB) values: the shader writes them straight
 * to the headset's framebuffer, as light added to what is seen there.
 */
const srgb = (hex: number) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
const GOLD = srgb(0xffc46a);
const IVORY = srgb(0xfff1d6);

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAGMENT = /* glsl */ `
uniform vec3 uGold;
uniform vec3 uIvory;
uniform float uInner;     // the playing area's half-size, as a share of the half-width
uniform float uLight;     // overall light, 0 to 1 (fades, breath, the landing flash)
uniform float uFound;     // 1 on a real surface; 0 while it stands in at table height (the frame is dashed)
uniform float uPixel;     // one pixel of the footprint in uv, for even lines at any size
varying vec2 vUv;
float line(float d, float w) { return 1.0 - smoothstep(w * 0.35, w, abs(d)); }
void main() {
  vec2 p = vUv * 2.0 - 1.0;                 // -1..1 across the footprint; p.y = -1 is the near side
  vec2 a = abs(p);
  float edge = max(a.x, a.y);
  float px = uPixel * 2.0;
  // The frame, cut as a line with a hot core; dashed while no real surface holds it.
  float along = a.x > a.y ? p.y : p.x;
  float dash = mix(step(0.5, fract(along * 7.0 + 0.25)), 1.0, uFound);
  float frame = line(edge - 0.965, 2.6 * px + 0.006) * dash;
  float core = line(edge - 0.965, 1.0 * px + 0.002) * dash;
  // The playing area's edge and its grid, faint.
  float inside = step(edge, uInner + 0.002);
  float squares = uInner / 4.0;
  vec2 g = abs(fract(p / squares + 0.5) - 0.5) * squares;
  float grid = max(line(g.x, 0.8 * px + 0.0025), line(g.y, 0.8 * px + 0.0025)) * inside * 0.3;
  float rim = line(edge - uInner, 1.2 * px + 0.003) * 0.6;
  // Corner marks: short bright lengths along the frame at each corner.
  float corner = step(0.78, min(a.x, a.y)) * line(edge - 0.965, 3.6 * px + 0.01);
  // The near side's bar: the player's side, rank 1.
  float near = line(p.y + 0.965, 3.6 * px + 0.01) * (1.0 - smoothstep(0.42, 0.5, a.x));
  // The pool: light lying on the table under the footprint.
  float pool = 0.10 * (1.0 - smoothstep(0.55, 1.0, edge));
  float gold = max(max(frame, rim), grid) + corner * 0.6 + pool;
  float hot = core * 0.7 + corner * 0.5 + near;
  vec3 light = (uGold * gold + uIvory * hot) * uLight;
  float cover = clamp(gold * 0.45 + hot * 0.5, 0.0, 1.0) * uLight;
  gl_FragColor = vec4(light, cover * 0.4);
}`;

/** Premultiplied "over": the light adds, and its cover dims what is behind a little. */
function lightMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGold: { value: GOLD.clone() }, uIvory: { value: IVORY.clone() },
      uInner: { value: 0.83 }, uLight: { value: 0 }, uFound: { value: 1 }, uPixel: { value: 0.002 },
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

export interface GhostText { size: string; hint: string }

export class PlacementGhost {
  /** The ghost's root: set its position (the table point) and rotation.y (the board's yaw) in room metres. */
  readonly object = new THREE.Group();
  private readonly footprint: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly label: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private text = "";
  private width = 0;
  private light = 0;
  private time = 0;
  private landing = -1;
  private shown = false;

  /** `inner`: the playing area's share of the footprint's width (8 squares inside the frame). */
  constructor(inner: number) {
    this.object.name = "Mixed Reality board placement";
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2); // lies on the table; uv.y = 0 is the near side (+z)
    this.footprint = new THREE.Mesh(geometry, lightMaterial());
    this.footprint.material.uniforms.uInner.value = THREE.MathUtils.clamp(inner, 0.5, 0.98);
    this.footprint.name = "Board footprint (light on the table)";
    this.footprint.position.y = 0.002;
    this.footprint.renderOrder = 20;
    this.footprint.frustumCulled = false;
    this.canvas = document.createElement("canvas");
    this.canvas.width = 1024; this.canvas.height = 256;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    const labelMaterial = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true });
    this.label = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), labelMaterial);
    this.label.name = "Board footprint size";
    this.label.renderOrder = 21;
    this.label.frustumCulled = false;
    for (const mesh of [this.footprint, this.label]) { mesh.layers.set(MR_GHOST_LAYER); this.object.add(mesh); }
    this.object.visible = false;
  }

  get visible(): boolean { return this.shown || this.landing >= 0; }

  show(shown: boolean): void {
    if (shown && !this.shown) { this.light = 0; this.landing = -1; }
    this.shown = shown;
    this.object.visible = shown || this.landing >= 0;
  }

  /** The footprint's width across (metres), whether it stands on a real surface, and its label. */
  set(width: number, found: boolean, text: GhostText): void {
    if (Math.abs(width - this.width) > 1e-4) {
      this.width = width;
      this.footprint.scale.set(width, 1, width);
      this.footprint.material.uniforms.uPixel.value = 0.0014 / Math.max(0.2, width);
      // The label stands just off the near edge, leaning back toward the player.
      this.label.position.set(0, 0.03, width / 2 + 0.07);
      this.label.rotation.set(-0.95, 0, 0);
    }
    this.footprint.material.uniforms.uFound.value = found ? 1 : 0;
    const line = `${text.size}\n${text.hint}`;
    if (line !== this.text) { this.text = line; this.draw(text); }
  }

  /** A short flash as the board lands, then gone (at once with reduced motion). */
  land(reducedMotion: boolean): void {
    this.shown = false;
    this.landing = reducedMotion ? -1 : 0;
    this.object.visible = this.landing >= 0;
  }

  update(seconds: number, reducedMotion: boolean): void {
    if (!this.object.visible) return;
    this.time += seconds;
    let light: number;
    if (this.landing >= 0) {
      this.landing += seconds;
      const t = this.landing / 0.45;
      light = t < 0.2 ? 1 + t * 3 : Math.max(0, 1.6 * (1 - (t - 0.2) / 0.8));
      if (t >= 1) { this.landing = -1; this.object.visible = this.shown; light = 0; }
    } else {
      this.light = Math.min(1, this.light + seconds / (reducedMotion ? 0.001 : 0.25));
      const breath = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(this.time * Math.PI);
      light = this.light * breath;
    }
    this.footprint.material.uniforms.uLight.value = light;
    this.label.material.opacity = Math.min(1, light);
  }

  private draw(text: GhostText): void {
    const context = this.canvas.getContext("2d");
    if (!context) return;
    const { width, height } = this.canvas;
    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "rgba(0,0,0,0.85)";
    context.shadowBlur = 14;
    context.fillStyle = "#ffd58e";
    context.font = '600 92px "Barlow Condensed", "Barlow", system-ui, sans-serif';
    context.fillText(text.size.toUpperCase(), width / 2, height * 0.34, width - 40);
    context.fillStyle = "#f3e6cc";
    context.font = '500 52px "Barlow", system-ui, sans-serif';
    context.fillText(text.hint, width / 2, height * 0.77, width - 40);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.object.removeFromParent();
    this.footprint.geometry.dispose(); this.footprint.material.dispose();
    this.label.geometry.dispose(); this.label.material.dispose(); this.texture.dispose();
  }
}
