/**
 * The First Lesson's ghost hands in a headset: translucent ivory hands with a gold rim, built in code from the 25
 * WebXR joints (ghostPoses.ts), that perform each gesture over the board (demoTracks.ts) before the player does it.
 *
 * They ride the VR rig, so they are drawn at the player's own hand size in the player's own space, whatever the
 * world's scale. Each hand is two instanced draws (joints and bones) under one small fresnel shader; nothing is
 * allocated per frame. Self-contained: if vr-hands lands a hand renderer, the lead may unify the two.
 */
import * as THREE from "three";
import { HAND_BONES, INDEX_TIP, JOINT_COUNT, THUMB_TIP, handJoints, jointRadius, mirrorJoints } from "./ghostPoses";
import { demoTracks, emptyHandFrame, sampleTracks, tracksCycle, type DemoFrame, type DemoKind, type DemoStage, type DemoTracks, type HandFrame } from "./demoTracks";

/** The palette: ivory light inside, the game's gold at the rim. */
export const GHOST_COLOURS = { core: 0xf4ead2, rim: 0xe0a948 } as const;
const GHOST_OPACITY = 0.85;

const VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  vec4 local = vec4(position, 1.0);
  vec3 bent = normal;
#ifdef USE_INSTANCING
  local = instanceMatrix * local;
  bent = mat3(instanceMatrix) * bent;
#endif
  vec4 view = modelViewMatrix * local;
  vNormalView = normalize(normalMatrix * bent);
  vToEye = -view.xyz;
  gl_Position = projectionMatrix * view;
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCore;
uniform vec3 uRim;
uniform float uOpacity;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  #include <logdepthbuf_fragment>
  float edge = 1.0 - abs(dot(normalize(vNormalView), normalize(vToEye)));
  edge *= edge;
  gl_FragColor = vec4(mix(uCore, uRim, edge), uOpacity * (0.2 + 0.72 * edge));
  #include <colorspace_fragment>
}`;

const SPHERE = new THREE.SphereGeometry(1, 12, 8);
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);

/** One drawn hand. */
class GhostHandMesh {
  readonly group = new THREE.Group();
  private readonly joints: THREE.InstancedMesh;
  private readonly bones: THREE.InstancedMesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly points = new Float32Array(JOINT_COUNT * 3);
  private readonly matrix = new THREE.Matrix4();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, "YXZ");
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  constructor(private readonly side: "right" | "left") {
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { uCore: { value: new THREE.Color(GHOST_COLOURS.core) }, uRim: { value: new THREE.Color(GHOST_COLOURS.rim) }, uOpacity: { value: 0 } },
    });
    this.joints = new THREE.InstancedMesh(SPHERE, this.material, JOINT_COUNT);
    this.bones = new THREE.InstancedMesh(TUBE, this.material, HAND_BONES.length);
    for (const mesh of [this.joints, this.bones]) { mesh.frustumCulled = false; mesh.renderOrder = 6; this.group.add(mesh); }
    this.group.name = `Lesson ghost hand (${side})`;
    this.group.visible = false;
  }

  /** Shapes and places the hand for `frame` (viewer space, metres). */
  set(frame: HandFrame): void {
    this.group.visible = frame.visible;
    if (!frame.visible) return;
    this.material.uniforms.uOpacity!.value = GHOST_OPACITY * frame.fade;
    handJoints(frame.pose, this.points);
    if (this.side === "left") mirrorJoints(this.points);
    // Orientation: fingers along `yaw`, tipped down toward the board, rolled palm up by `turn`.
    const roll = this.side === "left" ? -frame.turn : frame.turn;
    this.euler.set(frame.turn > 1 ? 0.15 : -0.32, frame.yaw, roll);
    this.group.quaternion.setFromEuler(this.euler);
    // Placed so that the pinch point lands on `at`.
    const p = this.points, t = THUMB_TIP * 3, i = INDEX_TIP * 3;
    this.a.set((p[t]! + p[i]!) / 2, (p[t + 1]! + p[i + 1]!) / 2, (p[t + 2]! + p[i + 2]!) / 2).applyQuaternion(this.group.quaternion);
    this.group.position.set(frame.at[0] - this.a.x, frame.at[1] - this.a.y, frame.at[2] - this.a.z);
    for (let i = 0; i < JOINT_COUNT; i++) {
      const r = jointRadius(i);
      this.matrix.makeScale(r, r, r).setPosition(this.points[i * 3]!, this.points[i * 3 + 1]!, this.points[i * 3 + 2]!);
      this.joints.setMatrixAt(i, this.matrix);
    }
    for (let index = 0; index < HAND_BONES.length; index++) {
      const from = HAND_BONES[index]![0], to = HAND_BONES[index]![1];
      this.a.fromArray(this.points, from * 3); this.b.fromArray(this.points, to * 3);
      const length = this.a.distanceTo(this.b);
      const radius = Math.min(jointRadius(from), jointRadius(to)) * (from === 0 ? 0.95 : 0.78);
      this.turn.setFromUnitVectors(GhostHandMesh.UP, this.b.sub(this.a).normalize());
      this.b.fromArray(this.points, to * 3).add(this.a).multiplyScalar(0.5);
      this.matrix.compose(this.b, this.turn, this.size.set(radius, length, radius));
      this.bones.setMatrixAt(index, this.matrix);
    }
    this.joints.instanceMatrix.needsUpdate = true;
    this.bones.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { this.material.dispose(); this.joints.dispose(); this.bones.dispose(); this.group.removeFromParent(); }
}

/**
 * The pair of ghost hands and the demonstration they are giving. `measure` is asked where the board and the viewer
 * are at the start of each showing, so a demonstration follows the world as the player moves it.
 */
export class GhostHands {
  readonly root = new THREE.Group();
  private readonly right = new GhostHandMesh("right");
  private readonly left = new GhostHandMesh("left");
  private readonly frame: DemoFrame = { right: emptyHandFrame(), left: emptyHandFrame() };
  private kind: DemoKind = "none";
  private tracks: DemoTracks | null = null;
  private cycle = 0;
  private time = 0;
  private measure: ((stage: DemoStage) => boolean) | null = null;
  private readonly stage: { head: [number, number, number]; boardCentre: [number, number, number]; from: [number, number, number] | null; to: [number, number, number] | null; figure: number } =
    { head: [0, 1.4, 0], boardCentre: [0, 0.82, -0.8], from: null, to: null, figure: 0.12 };

  constructor() {
    this.root.name = "Lesson ghost hands";
    this.root.add(this.right.group, this.left.group);
  }

  /** Begins demonstrating `kind`, looping until {@link stop}. */
  play(kind: DemoKind, measure: (stage: DemoStage) => boolean): void {
    this.kind = kind; this.measure = measure; this.tracks = null; this.time = 0; this.cycle = 0;
  }

  stop(): void {
    this.kind = "none"; this.measure = null; this.tracks = null;
    this.right.group.visible = this.left.group.visible = false;
  }

  get playing(): boolean { return this.kind !== "none"; }

  /** Advances the demonstration by `delta` seconds. */
  update(delta: number): void {
    if (this.kind === "none" || !this.measure) return;
    this.time += delta;
    if (!this.tracks || this.time >= this.cycle) {
      // A new showing: measured afresh. Nothing to show (no board yet): try again next frame.
      this.time = this.tracks ? this.time - this.cycle : 0;
      if (!this.measure(this.stage)) { this.right.group.visible = this.left.group.visible = false; this.tracks = null; return; }
      this.tracks = demoTracks(this.kind, this.stage);
      this.cycle = tracksCycle(this.tracks);
      if (this.cycle <= 0) { this.stop(); return; }
    }
    sampleTracks(this.tracks, this.time, this.frame);
    this.right.set(this.frame.right);
    this.left.set(this.frame.left);
  }

  dispose(): void { this.stop(); this.right.dispose(); this.left.dispose(); this.root.removeFromParent(); }
}
