import * as THREE from "three";
import { arcApex, arcControl, type Vec3 } from "./handMath";
import { HAND_ORDER } from "./renderOrder";

/**
 * The placement arc: a glowing curve from the square a figure leaves to the square it would land on, gold
 * (MARKER_STYLES.select) when the move is legal there and a dim ember red when it is not, its light running towards
 * the landing. The curve is evaluated in the vertex shader from three control points, so moving it costs three
 * uniforms a frame and no geometry. It is drawn in the world (board metres), its width kept constant in the player's
 * own metres whatever the world's scale. One draw call while shown.
 */
const SEGMENTS = 64;

const arcVertex = /* glsl */ `
  uniform vec3 uFrom;
  uniform vec3 uControl;
  uniform vec3 uTo;
  uniform float uWidth;
  attribute float aT;
  attribute float aSide;
  varying float vT;
  varying float vSide;
  void main() {
    float t = aT, u = 1.0 - t;
    vec3 point = u * u * uFrom + 2.0 * u * t * uControl + t * t * uTo;
    vec3 tangent = normalize(2.0 * u * (uControl - uFrom) + 2.0 * t * (uTo - uControl) + vec3(1e-5, 0.0, 0.0));
    vec3 toEye = normalize(cameraPosition - point);
    vec3 across = cross(tangent, toEye);
    float length = max(1e-5, sqrt(dot(across, across)));
    // Narrower at the take-off, full at the landing.
    float width = uWidth * (0.55 + 0.45 * smoothstep(0.0, 0.25, t));
    point += across / length * width * aSide;
    vT = t; vSide = aSide;
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
  }
`;

const arcFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uTime;
  uniform float uAlpha;
  uniform float uLegal;
  varying float vT;
  varying float vSide;
  void main() {
    float core = 1.0 - smoothstep(0.15, 1.0, abs(vSide));
    // Light running towards the landing: brisk when legal, a slow smoulder when not.
    float flow = fract(vT * 10.0 - uTime * mix(0.45, 1.6, uLegal));
    float bead = smoothstep(0.0, 0.18, flow) * (1.0 - smoothstep(0.3, 0.62, flow));
    float ends = smoothstep(0.0, 0.08, vT);
    float landing = smoothstep(0.9, 1.0, vT);
    float alpha = (0.38 + 0.62 * bead * mix(0.45, 1.0, uLegal) + 0.5 * landing) * core * ends * uAlpha;
    if (alpha < 0.003) discard;
    // Premultiplied: a little shade under the beam keeps it legible on pale stone; the light itself runs hot (blooms).
    vec3 light = uColour * (1.3 + 1.4 * core + landing * uLegal) * alpha;
    gl_FragColor = vec4(light, clamp(alpha * 0.35, 0.0, 1.0));
  }
`;

export const ARC_COLOUR = { legal: 0xffc46a, illegal: 0x9a2c1a } as const;

export class PlacementArc {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly uniforms: {
    uFrom: { value: THREE.Vector3 }; uControl: { value: THREE.Vector3 }; uTo: { value: THREE.Vector3 };
    uWidth: { value: number }; uColour: { value: THREE.Color }; uTime: { value: number }; uAlpha: { value: number }; uLegal: { value: number };
  };
  private readonly legalColour = new THREE.Color(ARC_COLOUR.legal);
  private readonly illegalColour = new THREE.Color(ARC_COLOUR.illegal);
  private alpha = 0;
  private legal = 1;
  private wanted = false;
  private readonly control: Vec3 = { x: 0, y: 0, z: 0 };

  constructor() {
    const geometry = new THREE.BufferGeometry();
    const t = new Float32Array((SEGMENTS + 1) * 2), side = new Float32Array((SEGMENTS + 1) * 2);
    for (let i = 0; i <= SEGMENTS; i++) { t[i * 2] = t[i * 2 + 1] = i / SEGMENTS; side[i * 2] = -1; side[i * 2 + 1] = 1; }
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geometry.setIndex(index);
    // Positions are worked out in the shader; three still wants a position attribute to count vertices by.
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 2 * 3), 3));
    geometry.setAttribute("aT", new THREE.BufferAttribute(t, 1));
    geometry.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    this.uniforms = {
      uFrom: { value: new THREE.Vector3() }, uControl: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() },
      uWidth: { value: 0.05 }, uColour: { value: this.legalColour.clone() }, uTime: { value: 0 }, uAlpha: { value: 0 }, uLegal: { value: 1 },
    };
    const material = new THREE.ShaderMaterial({
      name: "Crownfall placement arc", uniforms: this.uniforms, vertexShader: arcVertex, fragmentShader: arcFragment,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = HAND_ORDER.arc;
    this.mesh.name = "Placement arc (vr-hands)";
  }

  get triangles(): number { return SEGMENTS * 2; }

  /**
   * Shows the arc from `from` to `to` (world, board metres; their y is the height above the board they leave and land
   * at), `legal` or not, `width` in world metres. Call every frame it is wanted; {@link hide} when not.
   */
  show(from: Vec3, to: Vec3, legal: boolean, tile: number, width: number): void {
    this.wanted = true;
    const u = this.uniforms;
    u.uFrom.value.set(from.x, from.y, from.z);
    u.uTo.value.set(to.x, to.y, to.z);
    arcControl(from, to, arcApex(Math.hypot(to.x - from.x, to.z - from.z), tile), this.control);
    u.uControl.value.set(this.control.x, this.control.y, this.control.z);
    u.uWidth.value = width;
    this.legal = legal ? 1 : 0;
  }

  hide(): void { this.wanted = false; }

  /** Eases the arc's light and colour; `time` drives its running light. */
  update(dt: number, time: number, reducedMotion: boolean): void {
    const u = this.uniforms;
    const target = this.wanted ? 1 : 0;
    this.alpha = reducedMotion ? target : Math.max(0, Math.min(1, this.alpha + (target > this.alpha ? dt / 0.08 : -dt / 0.15)));
    u.uLegal.value += (this.legal - u.uLegal.value) * Math.min(1, dt * 14);
    if (reducedMotion) u.uLegal.value = this.legal;
    u.uColour.value.copy(this.illegalColour).lerp(this.legalColour, u.uLegal.value);
    u.uAlpha.value = this.alpha;
    u.uTime.value = reducedMotion ? 0 : time;
    this.mesh.visible = this.alpha > 0.002;
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
