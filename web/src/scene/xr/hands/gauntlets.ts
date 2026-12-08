import * as THREE from "three";
import { HAND_ORDER } from "./renderOrder";

/**
 * The player's hands in the headset match, drawn as gauntlets of light from the 25 WebXR joints: ivory light with a
 * gold rim, the board's select-marker gold (board.ts MARKER_STYLES.select) at the fingertips. Both hands are two
 * instanced draws in all (joints, bones), plus one for the pinch rings and sparks. Everything lives in the VR rig, so
 * sizes are the player's own metres whatever the world's scale. Nothing is allocated per frame.
 *
 * In Mixed Reality (`environmentBlendMode === "alpha-blend"`) the real hands are seen through the headset, so only the
 * fingertip glows and the pinch spark are drawn.
 */

/** WebXR hand joints in the specification's order (XRHand). */
export const HAND_JOINTS = [
  "wrist",
  "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip",
  "index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip",
  "middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip",
  "ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip",
  "pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip",
] as const;
export type HandJointName = typeof HAND_JOINTS[number];

export const JOINT = Object.fromEntries(HAND_JOINTS.map((name, index) => [name, index])) as Record<HandJointName, number>;
const TIPS = new Set([4, 9, 14, 19, 24]);

/** Bones as joint pairs (parent, child): each finger from the wrist out, and the knuckle line across the palm. */
export const HAND_BONES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8], [8, 9],
  [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
  [0, 15], [15, 16], [16, 17], [17, 18], [18, 19],
  [0, 20], [20, 21], [21, 22], [22, 23], [23, 24],
  [6, 11], [11, 16], [16, 21],
];

/** Crownfall's light: ivory core (the cursor marker), gold rim (the select marker), hot fingertips, a dark bronze body. */
export const HAND_LIGHT = { core: 0xfff1d6, rim: 0xffc46a, hot: 0xffd27a, body: 0x3a2412 } as const;

export type HandJoints = Record<string, THREE.Object3D & { jointRadius?: number }>;

const lightVertex = /* glsl */ `
  attribute float aFade;
  attribute float aHeat;
  varying float vFade;
  varying float vHeat;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vFade = aFade;
    vHeat = aHeat;
    vec4 local = instanceMatrix * vec4(position, 1.0);
    vec4 mv = modelViewMatrix * local;
    vNormal = normalize(normalMatrix * (mat3(instanceMatrix) * normal));
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const lightFragment = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uRim;
  uniform vec3 uHot;
  uniform vec3 uBody;
  uniform float uGain;
  varying float vFade;
  varying float vHeat;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    if (vFade < 0.003) discard;
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float rim = pow(1.0 - facing, 2.2);
    float heat = clamp(vHeat, 0.0, 1.0);
    // Premultiplied: the body is dark bronze glass that dims what is behind it (so the hand reads on pale stone too),
    // and the light it gives is gold at the rims, ivory-hot at the fingertips (so it reads in the dark).
    float cover = (0.38 + 0.32 * rim) * vFade * uGain;
    vec3 light = (uBody * 0.55 + uRim * 1.35 * rim + uCore * 0.18 * (1.0 - rim)) * vFade * uGain;
    light = mix(light, uHot * 1.8 * vFade * uGain, heat * (0.4 + 0.6 * rim));
    gl_FragColor = vec4(light, clamp(cover, 0.0, 1.0));
  }
`;

function lightMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: "Crownfall hand light",
    uniforms: {
      uCore: { value: new THREE.Color(HAND_LIGHT.core) },
      uRim: { value: new THREE.Color(HAND_LIGHT.rim) },
      uHot: { value: new THREE.Color(HAND_LIGHT.hot) },
      uBody: { value: new THREE.Color(HAND_LIGHT.body) },
      uGain: { value: 1 },
    },
    vertexShader: lightVertex,
    fragmentShader: lightFragment,
    transparent: true,
    // The arena's grade reads depth for its haze (battlefield-look.ts): a hand that wrote none took the haze of the far
    // ruins behind it and washed out. Writing depth, it is graded as the near thing it is (and hides what it covers).
    depthWrite: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, name: string) {
  const fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("aFade", fade);
  geometry.setAttribute("aHeat", heat);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.name = name;
  mesh.renderOrder = HAND_ORDER.hands;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, zero);
  return { mesh, fade, heat };
}

/** Per hand: how present it is (fades out when tracking is lost) and the light its fingertips carry. */
interface HandState { fade: number; tracked: boolean; posed: boolean }

const UP = new THREE.Vector3(0, 1, 0);

export class HandGauntlets {
  readonly group = new THREE.Group();
  private readonly joints: ReturnType<typeof instanced>;
  private readonly bones: ReturnType<typeof instanced>;
  private readonly material = lightMaterial();
  private readonly hands: HandState[] = [{ fade: 0, tracked: false, posed: false }, { fade: 0, tracked: false, posed: false }];
  /** Each hand's joints (rig space) and radii as last tracked: a lost hand fades out where it was. */
  private readonly positions = [Array.from({ length: 25 }, () => new THREE.Vector3()), Array.from({ length: 25 }, () => new THREE.Vector3())];
  private readonly radii = [new Float32Array(25), new Float32Array(25)];
  private readonly matrix = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly direction = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly identity = new THREE.Quaternion();

  constructor() {
    this.group.name = "Crownfall hands (vr-hands)";
    const joint = new THREE.IcosahedronGeometry(1, 1);
    // A bone runs up its local y from 0 to 1, a little narrower towards the fingertip.
    const bone = new THREE.CylinderGeometry(0.78, 1, 1, 8, 1, true).translate(0, 0.5, 0);
    this.joints = instanced(joint, this.material, 50, "Hand joints");
    this.bones = instanced(bone, this.material, HAND_BONES.length * 2, "Hand bones");
    this.group.add(this.bones.mesh, this.joints.mesh);
  }

  /** Triangles drawn per frame by both hands (for the budget in the README). */
  get triangles(): number {
    const count = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    return count(this.joints.mesh.geometry) * 50 + count(this.bones.mesh.geometry) * HAND_BONES.length * 2;
  }

  /** The joint positions last seen for a hand (rig space): what the rest of the hand play reads. */
  jointPosition(slot: number, joint: number): THREE.Vector3 { return this.positions[slot][joint]; }
  isTracked(slot: number): boolean { return this.hands[slot].tracked; }
  presence(slot: number): number { return this.hands[slot].fade; }

  /**
   * Reads one hand's joints (or none: a controller, or a lost hand) and writes its instances. `pinch` (0-1) warms the
   * thumb and index tips; `mixed` draws fingertips only.
   */
  update(slot: number, joints: HandJoints | null, dt: number, pinch: number, mixed: boolean, reducedMotion: boolean): void {
    const hand = this.hands[slot];
    const wrist = joints?.wrist;
    hand.tracked = !!(joints && wrist?.visible && joints["index-finger-tip"]?.visible && joints["thumb-tip"]?.visible);
    if (hand.tracked && joints) {
      const positions = this.positions[slot], radii = this.radii[slot];
      for (let i = 0; i < 25; i++) {
        const joint = joints[HAND_JOINTS[i]];
        if (!joint) continue;
        if (joint.visible) positions[i].copy(joint.position);
        radii[i] = joint.jointRadius ?? (TIPS.has(i) ? 0.008 : 0.01);
      }
      hand.posed = true;
    }
    // Comes in over a tenth of a second and goes out over a quarter when tracking is lost.
    const target = hand.tracked ? 1 : 0;
    hand.fade = reducedMotion ? target : target > hand.fade ? Math.min(1, hand.fade + dt / 0.1) : Math.max(0, hand.fade - dt / 0.25);
    this.write(slot, pinch, mixed);
  }

  private write(slot: number, pinch: number, mixed: boolean): void {
    const hand = this.hands[slot];
    const positions = this.positions[slot], radii = this.radii[slot];
    const shown = hand.posed && hand.fade > 0.002;
    const joints = this.joints, bones = this.bones;
    for (let i = 0; i < 25; i++) {
      const index = slot * 25 + i;
      const tip = TIPS.has(i);
      const fade = shown ? hand.fade * (mixed ? (tip ? 1 : 0) : tip ? 1 : 0.85) : 0;
      let heat = tip ? 0.45 : 0.05;
      if (i === JOINT["thumb-tip"] || i === JOINT["index-finger-tip"]) heat += pinch * 0.55;
      joints.fade.array[index] = fade;
      joints.heat.array[index] = mixed ? heat + 0.25 : heat;
      // Runtimes report generous radii (the emulator's are near 2 cm): drawn as knuckles of a gauntlet, not beads.
      const radius = fade > 0 ? Math.min(radii[i], tip ? 0.0095 : 0.012) * (mixed ? (tip ? 0.95 : 0) : tip ? 0.72 : 0.58) : 0;
      this.matrix.compose(positions[i], this.identity, this.scale.setScalar(radius));
      joints.mesh.setMatrixAt(index, this.matrix);
    }
    for (let b = 0; b < HAND_BONES.length; b++) {
      const index = slot * HAND_BONES.length + b;
      const [from, to] = HAND_BONES[b];
      const a = positions[from], c = positions[to];
      this.direction.subVectors(c, a);
      const length = this.direction.length();
      const fade = shown && !mixed && length > 1e-4 ? hand.fade * 0.8 : 0;
      bones.fade.array[index] = fade;
      bones.heat.array[index] = 0.05;
      if (fade > 0) {
        this.quaternion.setFromUnitVectors(UP, this.direction.divideScalar(length));
        const radius = Math.min(radii[from], radii[to], 0.011) * 0.4;
        this.matrix.compose(a, this.quaternion, this.scale.set(radius, length, radius));
      } else this.matrix.makeScale(0, 0, 0);
      bones.mesh.setMatrixAt(index, this.matrix);
    }
    joints.fade.needsUpdate = true; joints.heat.needsUpdate = true; joints.mesh.instanceMatrix.needsUpdate = true;
    bones.fade.needsUpdate = true; bones.heat.needsUpdate = true; bones.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.joints.mesh.geometry.dispose(); this.bones.mesh.geometry.dispose();
    this.joints.mesh.dispose(); this.bones.mesh.dispose();
    this.material.dispose();
  }
}

const ringVertex = /* glsl */ `
  attribute float aSweep;
  attribute float aAlpha;
  attribute float aHeat;
  varying vec2 vLocal;
  varying float vSweep;
  varying float vAlpha;
  varying float vHeat;
  void main() {
    vLocal = position.xy;
    vSweep = aSweep; vAlpha = aAlpha; vHeat = aHeat;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const ringFragment = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uHot;
  varying vec2 vLocal;
  varying float vSweep;
  varying float vAlpha;
  varying float vHeat;
  void main() {
    if (vAlpha < 0.003) discard;
    // 0 at the top of the ring, 1 at its bottom: the arc closes from the top down both sides as the pinch tightens.
    float around = abs(atan(vLocal.x, vLocal.y)) / 3.14159265;
    float lit = 1.0 - smoothstep(vSweep - 0.02, vSweep + 0.02, around);
    float radius = length(vLocal);
    float band = 1.0 - smoothstep(0.0, 0.11, abs(radius - 0.89));
    float alpha = lit * band * vAlpha;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(mix(uRim * 1.2, uHot * 2.2, vHeat), alpha);
  }
`;

/**
 * The pinch about to land, and landing: a small ring between the thumb and index tips whose arc closes as the pinch
 * tightens (closed, it burns), and a spark where a pinch lands. One instanced draw: rings 0-1, sparks 2-3.
 */
export class PinchRings {
  readonly mesh: THREE.InstancedMesh;
  private readonly sweep: THREE.InstancedBufferAttribute;
  private readonly alpha: THREE.InstancedBufferAttribute;
  private readonly heat: THREE.InstancedBufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private readonly sparkAge = [Infinity, Infinity];
  private readonly sparkAt = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly sparkSize = [0.02, 0.02];
  private readonly matrix = new THREE.Matrix4();
  private readonly look = new THREE.Matrix4();
  private readonly quaternion = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const geometry = new THREE.RingGeometry(0.78, 1, 48, 1);
    this.sweep = new THREE.InstancedBufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage);
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(4), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aSweep", this.sweep);
    geometry.setAttribute("aAlpha", this.alpha);
    geometry.setAttribute("aHeat", this.heat);
    this.material = new THREE.ShaderMaterial({
      name: "Crownfall pinch ring",
      uniforms: { uRim: { value: new THREE.Color(HAND_LIGHT.rim) }, uHot: { value: new THREE.Color(HAND_LIGHT.hot) } },
      vertexShader: ringVertex, fragmentShader: ringFragment,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geometry, this.material, 4);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = HAND_ORDER.rings;
    this.mesh.name = "Pinch rings";
    for (let i = 0; i < 4; i++) this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
  }

  get triangles(): number { return (this.mesh.geometry.index?.count ?? 0) / 3 * 4; }

  /** A pinch landed here (rig space): a spark of light, `size` metres across at its widest. */
  spark(slot: number, at: THREE.Vector3, size = 0.022): void {
    this.sparkAge[slot] = 0;
    this.sparkAt[slot].copy(at);
    this.sparkSize[slot] = size;
  }

  /**
   * One hand's ring: at `centre` (rig space, between the tips), `gap` the fingertips' spacing, `strength` how closed
   * the pinch is, `presence` how much the ring is wanted (0 hides it), facing the head at `head`.
   */
  update(slot: number, centre: THREE.Vector3, head: THREE.Vector3, gap: number, strength: number, presence: number, dt: number): void {
    const show = presence * smooth(0.12, 0.35, strength);
    this.sweep.array[slot] = 0.08 + 0.92 * strength;
    this.alpha.array[slot] = show * (0.55 + 0.45 * strength);
    this.heat.array[slot] = strength > 0.97 ? 1 : strength * 0.35;
    if (show > 0.003) {
      const radius = Math.min(0.02, Math.max(0.006, gap * 0.5 + 0.002));
      this.place(centre, head, radius);
    } else this.matrix.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(slot, this.matrix);

    const age = (this.sparkAge[slot] += dt);
    const spark = 2 + slot;
    if (age < 0.32) {
      const t = age / 0.32;
      this.sweep.array[spark] = 1;
      this.alpha.array[spark] = (1 - t) * (1 - t);
      this.heat.array[spark] = 1;
      this.place(this.sparkAt[slot], head, this.sparkSize[slot] * (0.35 + 0.65 * Math.sqrt(t)));
    } else { this.alpha.array[spark] = 0; this.matrix.makeScale(0, 0, 0); }
    this.mesh.setMatrixAt(spark, this.matrix);
    this.sweep.needsUpdate = true; this.alpha.needsUpdate = true; this.heat.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private place(centre: THREE.Vector3, head: THREE.Vector3, radius: number): void {
    // Faces the head: the ring's plane holds the line of sight's normal.
    this.look.lookAt(head, centre, this.up);
    this.quaternion.setFromRotationMatrix(this.look);
    this.matrix.compose(centre, this.quaternion, this.scale.setScalar(radius));
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); this.material.dispose(); }
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
