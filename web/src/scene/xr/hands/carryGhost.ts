import * as THREE from "three";
import { HAND_ORDER } from "./renderOrder";

/**
 * The figure a hand carries, as a ghost of gold light: the real figure stays on its square at the ready (the engine's
 * own selection, which a move walks from), and its likeness follows the pinch. The ghost draws the real figure's own
 * meshes, sharing their geometry and, for a skinned body, their skeleton (bound "detached" with the source's bind
 * matrix), so it holds the figure's very pose at no extra skinning cost and nothing is cloned or loaded. Only a few
 * Mesh objects are made, once, when a figure is picked up.
 *
 * Placement: for a skinned source the body's world position is skin(bones) x bindMatrix x vertex. Bound detached, the
 * ghost draws matrixWorld x bindMatrix^-1 x skin(bones) x bindMatrix x vertex, so with matrix = T x bindMatrix it is
 * the figure moved by T. A plain mesh (a weapon in a hand) is drawn at T x its own world matrix.
 */

const ghostVertex = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vHeight;
  uniform float uBase;
  uniform float uSpan;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vHeight = clamp((world.y - uBase) / uSpan, 0.0, 1.0);
    vec4 mv = viewMatrix * world;
    vNormal = normalize(normalMatrix * objectNormal);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const ghostFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform vec3 uCore;
  uniform float uAlpha;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vHeight;
  void main() {
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float rim = pow(1.0 - facing, 2.0);
    // Faint bands of light rising through the figure, as through the cut lines of a marker.
    float bands = 0.5 + 0.5 * sin(vHeight * 26.0 - uTime * 3.0);
    float alpha = (0.1 + 0.75 * rim + 0.12 * bands) * uAlpha;
    if (alpha < 0.003) discard;
    // Premultiplied: faint shade through the body so the likeness reads on pale stone, gold light at its edges.
    vec3 light = mix(uCore * 0.45, uColour * 1.6, rim) * alpha;
    gl_FragColor = vec4(light, clamp(alpha * 0.4, 0.0, 1.0));
  }
`;

export const GHOST_COLOUR = { legal: 0xffc46a, illegal: 0xb0402a, core: 0xfff1d6 } as const;

interface GhostPart { ghost: THREE.Mesh; source: THREE.Mesh; skinned: boolean; attached: boolean }

/** What the ghost needs of a figure (pieces.ts PieceView). */
export interface GhostSource { readonly container: THREE.Object3D; readonly visual: THREE.Object3D }

export class CarryGhost {
  readonly group = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private parts: GhostPart[] = [];
  private source: GhostSource | null = null;
  private readonly offset = new THREE.Matrix4();
  private readonly origin = new THREE.Vector3();
  private readonly legalColour = new THREE.Color(GHOST_COLOUR.legal);
  private readonly illegalColour = new THREE.Color(GHOST_COLOUR.illegal);
  private legal = 1;

  constructor() {
    this.group.name = "Carried figure ghost (vr-hands)";
    this.material = new THREE.ShaderMaterial({
      name: "Crownfall carried ghost",
      uniforms: {
        uColour: { value: this.legalColour.clone() }, uCore: { value: new THREE.Color(GHOST_COLOUR.core) },
        uAlpha: { value: 0 }, uTime: { value: 0 }, uBase: { value: 0 }, uSpan: { value: 1 },
      },
      vertexShader: ghostVertex, fragmentShader: ghostFragment,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
  }

  get active(): boolean { return this.source !== null; }
  /** Draw calls while shown. */
  get drawCalls(): number { return this.parts.length; }
  get triangles(): number {
    let count = 0;
    for (const { source } of this.parts) count += (source.geometry.index ? source.geometry.index.count : source.geometry.attributes.position.count) / 3;
    return count;
  }

  /** Takes the likeness of a figure (its visible meshes as they are now). */
  begin(source: GhostSource): void {
    this.end();
    this.source = source;
    source.container.getWorldPosition(this.origin);
    source.visual.updateWorldMatrix(true, true);
    source.visual.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry || !isShown(mesh, source.visual)) return;
      const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh === true && !!(mesh as THREE.SkinnedMesh).skeleton;
      let ghost: THREE.Mesh;
      if (skinned) {
        const body = mesh as THREE.SkinnedMesh;
        const copy = new THREE.SkinnedMesh(body.geometry, this.material);
        // The bind matrix is passed, so the shared skeleton's inverses are never recalculated.
        copy.bind(body.skeleton, body.bindMatrix);
        copy.bindMode = THREE.DetachedBindMode;
        ghost = copy;
      } else ghost = new THREE.Mesh(mesh.geometry, this.material);
      ghost.matrixAutoUpdate = false;
      ghost.frustumCulled = false;
      ghost.renderOrder = HAND_ORDER.ghost;
      ghost.castShadow = false; ghost.receiveShadow = false;
      this.parts.push({ ghost, source: mesh, skinned, attached: skinned && (mesh as THREE.SkinnedMesh).bindMode !== THREE.DetachedBindMode });
      this.group.add(ghost);
    });
  }

  /** Lets the likeness go. */
  end(): void {
    for (const { ghost } of this.parts) ghost.removeFromParent();
    this.parts = [];
    this.source = null;
  }

  /**
   * Draws the ghost with the figure's base moved to `base` (world), at `alpha`, tinted gold when `legal` and ember
   * when not; `height` is the figure's height (world metres) for its rising bands; `scale` grows it about its base.
   */
  update(base: THREE.Vector3, alpha: number, legal: boolean, height: number, dt: number, time: number, scale = 1): void {
    const u = this.material.uniforms;
    this.legal += ((legal ? 1 : 0) - this.legal) * Math.min(1, dt * 12);
    (u.uColour.value as THREE.Color).copy(this.illegalColour).lerp(this.legalColour, this.legal);
    u.uAlpha.value = alpha;
    u.uTime.value = time;
    u.uBase.value = base.y;
    u.uSpan.value = Math.max(0.1, height * scale);
    this.group.visible = alpha > 0.003 && this.parts.length > 0;
    if (!this.group.visible) return;
    // Moved so its base stands at `base`, grown about that base by `scale` (the inspected figure, brought close).
    this.offset.makeScale(scale, scale, scale);
    this.offset.setPosition(base.x - this.origin.x * scale, base.y - this.origin.y * scale, base.z - this.origin.z * scale);
    for (const part of this.parts) {
      const { ghost, source } = part;
      if (part.skinned && part.attached) ghost.matrix.multiplyMatrices(this.offset, (source as THREE.SkinnedMesh).bindMatrix);
      else ghost.matrix.multiplyMatrices(this.offset, source.matrixWorld);
      ghost.matrixWorldNeedsUpdate = true;
    }
  }

  dispose(): void { this.end(); this.group.removeFromParent(); this.material.dispose(); }
}

/** Visible all the way up to the figure's own root (a hidden helper or prop stays out of the ghost). */
function isShown(node: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let current: THREE.Object3D | null = node; current; current = current.parent) {
    if (!current.visible) return false;
    if (current === root) return true;
  }
  return true;
}
