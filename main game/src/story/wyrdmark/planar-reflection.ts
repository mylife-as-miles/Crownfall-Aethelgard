// SPDX-License-Identifier: MIT
// Planar reflection for the nave floor: the board, the checker paving and the flagstones mirror the rose, the moon
// shaft's lit floor, the piers and the candles. One mirrored render of the scene per frame into a half-resolution HDR
// target, clipped at the board's top plane by an oblique near plane; the receiving surfaces sample it through a
// 16-tap GGX filter (so roughness blurs the mirror as it would blur the environment) and fall back to the captured
// environment outside the target.
// Origin: adapted from Crownfall main game/src/legacy/aethelgard/pond-planar-reflection.ts (the mirrored camera with
// oblique near-plane clipping, the Hammersley GGX taps and hiding the receivers during the capture; copied and adapted,
// not imported). Crownfall project code, MIT.

import * as THREE from "three";

const TAPS = 16;
const CORNERS = [-1, 1] as const;
/** Fixed Hammersley points (index / n, radical inverse base 2): no animated noise. */
const XI = Array.from({ length: TAPS }, (_, index) => { let bits = index, inverse = 0, weight = 0.5; for (let b = 0; b < 4; b += 1) { inverse += (bits & 1) * weight; bits >>= 1; weight *= 0.5; } return [index / TAPS, inverse] as const; });

/** Mirror `source` in `plane` into `mirror`, replace its near plane with the reflection plane (oblique clipping, as in
 *  three's Reflector) and write the world -> texture matrix. False when the eye is not above the plane. */
export function mirrorCamera(source: THREE.PerspectiveCamera, plane: THREE.Plane, mirror: THREE.PerspectiveCamera, textureMatrix: THREE.Matrix4, tmp: { eye: THREE.Vector3; fwd: THREE.Vector3; look: THREE.Vector3; clip: THREE.Plane; c: THREE.Vector4; q: THREE.Vector4 }): boolean {
  source.updateMatrixWorld();
  const eye = tmp.eye.setFromMatrixPosition(source.matrixWorld), normal = plane.normal, distance = plane.distanceToPoint(eye);
  if (distance <= 1e-4) return false;
  mirror.position.copy(eye).addScaledVector(normal, -2 * distance);
  const forward = tmp.fwd.set(0, 0, -1).transformDirection(source.matrixWorld).reflect(normal);
  mirror.up.set(0, 1, 0).transformDirection(source.matrixWorld).reflect(normal);
  mirror.lookAt(tmp.look.copy(mirror.position).add(forward)); mirror.updateMatrixWorld(true);
  mirror.projectionMatrix.copy(source.projectionMatrix);
  const clip = tmp.clip.copy(plane).applyMatrix4(mirror.matrixWorldInverse), c = tmp.c.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
  const p = mirror.projectionMatrix.elements, q = tmp.q.set((Math.sign(c.x) + p[8]) / p[0], (Math.sign(c.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  const denominator = c.dot(q);
  if (!Number.isFinite(denominator) || Math.abs(denominator) < 1e-9) return false;
  c.multiplyScalar(2 / denominator); p[2] = c.x; p[6] = c.y; p[10] = c.z + 1; p[14] = c.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
  return true;
}

/** Uniforms shared by every receiving material. */
export const PLANAR = {
  uPlanarTex: { value: null as THREE.Texture | null },
  uPlanarMatrix: { value: new THREE.Matrix4() },
  uPlanarEye: { value: new THREE.Vector3() },
  uPlanarOn: { value: 0 },
  /** Plane height and how far below it a receiving fragment may lie (the flagstones sit lower than the board's top). */
  uPlanarY: { value: new THREE.Vector2(0.3, 0.45) },
  /** Strength of the mirror relative to the environment term: polished stone seen at a grazing angle reads stronger than
   *  the bare dielectric Fresnel suggests once the frame is graded, so the mirror is lifted a little. */
  uPlanarGain: { value: 1.6 },
};

/** Shader edit for a bake-lit standard material (pass as patchGi's `extra.onCompile`): the environment term of
 *  near-horizontal upward faces near the plane reads the mirror instead. `wet` > 0 adds puddled, glossier patches. */
export function planarReceiver(shader: THREE.WebGLProgramParametersWithUniforms, wet = 0, soft = false): void {
  Object.assign(shader.uniforms, PLANAR);
  const decl = /* glsl */`
uniform sampler2D uPlanarTex; uniform mat4 uPlanarMatrix; uniform vec3 uPlanarEye; uniform float uPlanarOn; uniform vec2 uPlanarY; uniform float uPlanarGain;
const vec2 wyXi[ ${TAPS} ] = vec2[ ${TAPS} ]( ${XI.map(([a, b]) => `vec2( ${a.toFixed(6)}, ${b.toFixed(6)} )`).join(", ")} );
vec3 wyPlanarRead( vec3 dir, vec3 fallback ) {
	vec4 c = uPlanarMatrix * vec4( uPlanarEye + dir, 1.0 );
	if ( c.w <= 0.0 ) return fallback;
	vec2 uv = c.xy / c.w;
	if ( any( lessThan( uv, vec2( 0.0 ) ) ) || any( greaterThan( uv, vec2( 1.0 ) ) ) ) return fallback;
	return texture2D( uPlanarTex, uv ).rgb * uPlanarGain;
}
vec3 wyPlanar( vec3 viewDir, vec3 n, float rough ) {
	vec3 ibl = getIBLRadiance( viewDir, n, rough );
	vec3 nw = inverseTransformDirection( n, viewMatrix ), fw = normalize( cross( dFdx( vWy ), dFdy( vWy ) ) );
	if ( uPlanarOn < 0.5 || abs( fw.y ) < 0.98 || vWy.y > uPlanarY.x + 0.03 || vWy.y < uPlanarY.x - uPlanarY.y ) return ibl;
	vec3 ray = reflect( normalize( vWy - cameraPosition ), nw );
	if ( ray.y <= 0.0 ) return ibl;
	vec3 up = abs( ray.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ), t = normalize( cross( up, ray ) ), b = cross( ray, t );
	float a = rough * rough, a2 = a * a, wsum = 0.0; vec3 acc = vec3( 0.0 );
	for ( int i = 0; i < ${TAPS}; i ++ ) {
		vec2 xi = wyXi[ i ];
		float phi = 6.2831853 * xi.x, ct = sqrt( ( 1.0 - xi.y ) / ( 1.0 + ( a2 - 1.0 ) * xi.y ) ), st = sqrt( max( 0.0, 1.0 - ct * ct ) );
		vec3 hv = normalize( t * ( cos( phi ) * st ) + b * ( sin( phi ) * st ) + ray * ct ), d = reflect( -ray, hv );
		float w = max( dot( ray, d ), 0.0 );
		if ( w > 0.0 ) { acc += wyPlanarRead( d, ibl ) * w; wsum += w; }
	}
	return wsum > 0.0 ? acc / wsum : ibl;
}
`;
  // after envmap_physical_pars_fragment (getIBLRadiance) and lights_pars_begin, at global scope
  shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", `#include <lights_pars_begin>\n#ifdef USE_ENVMAP\n${decl}\n#endif`);
  shader.fragmentShader = shader.fragmentShader.replace("radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )", "radiance += wyPlanar( geometryViewDir, geometryNormal, material.roughness )");
  if (wet > 0) shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
${soft
    // soft: broad damp patches that stay rough enough for the 16 taps over a half-resolution mirror not to sparkle on
    // reflected candle flames
    ? `{ float wn = texture2D( uNoise, vWy.xz * 0.035 ).b * 0.85 + texture2D( uNoise, vWy.xz * 0.11 ).a * 0.15;
  roughnessFactor = max( mix( roughnessFactor, 0.42, smoothstep( 0.42, 0.78, wn ) * ${wet.toFixed(3)} ), 0.4 ); }`
    : `{ float wn = texture2D( uNoise, vWy.xz * 0.045 ).b * 0.7 + texture2D( uNoise, vWy.xz * 0.19 ).a * 0.3;
  roughnessFactor = mix( roughnessFactor, 0.12, smoothstep( 0.5, 0.66, wn ) * ${wet.toFixed(3)} ); }`}`);
}

/** Renders the mirror once per frame. `receivers` are hidden during the capture (they lie on or below the plane). */
export class FloorMirror {
  readonly plane: THREE.Plane;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly mirror = new THREE.PerspectiveCamera();
  private readonly tmp = { eye: new THREE.Vector3(), fwd: new THREE.Vector3(), look: new THREE.Vector3(), clip: new THREE.Plane(), c: new THREE.Vector4(), q: new THREE.Vector4() };
  private readonly viewport = new THREE.Vector4();
  private readonly blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  receivers: THREE.Object3D[] = [];
  /** Hidden from the mirror only (big geometry whose reflection is never seen). */
  skip: THREE.Object3D[] = [];
  lastCalls = 0; lastTriangles = 0;
  /** Static meshes the mirror may cull by position (their world boxes, measured once), see `behind`. */
  private cullList: { obj: THREE.Object3D; centre: THREE.Vector3; half: THREE.Vector3 }[] | null = null;
  private readonly hidden: THREE.Object3D[] = [];
  private readonly ndc = new THREE.Vector3();
  private readonly flat = new THREE.Vector3();
  private readonly box = new THREE.Box3();

  constructor(height: number, width: number, h: number) {
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -height);
    this.target = new THREE.WebGLRenderTarget(width, h, { type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.target.texture.name = "wyrdmark floor mirror";
    PLANAR.uPlanarTex.value = this.target.texture;
    PLANAR.uPlanarY.value.x = height;
  }

  resize(width: number, height: number): void { this.target.setSize(Math.max(2, width), Math.max(2, height)); }

  /** Render the mirrored view of `scene` from `camera`. Leaves the renderer's target and viewport as they were. */
  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (!mirrorCamera(camera, this.plane, this.mirror, PLANAR.uPlanarMatrix.value, this.tmp)) { PLANAR.uPlanarOn.value = 0; return; }
    PLANAR.uPlanarEye.value.copy(this.mirror.position);
    const previous = renderer.getRenderTarget(); renderer.getViewport(this.viewport);
    const calls = renderer.info.render.calls, tris = renderer.info.render.triangles;
    // no feedback loop: while the mirror renders, receivers sample a 1x1 stand-in instead of the target
    PLANAR.uPlanarOn.value = 0; PLANAR.uPlanarTex.value = this.blank;
    for (const r of this.receivers) r.visible = false;
    for (const r of this.skip) r.visible = false;
    this.behind(scene, camera);
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, this.mirror);
    for (const r of this.receivers) r.visible = true;
    for (const r of this.skip) r.visible = true;
    for (const r of this.hidden) r.visible = true;
    this.hidden.length = 0;
    PLANAR.uPlanarTex.value = this.target.texture;
    renderer.setRenderTarget(previous); renderer.setViewport(this.viewport);
    this.lastCalls = renderer.info.render.calls - calls; this.lastTriangles = renderer.info.render.triangles - tris;
    PLANAR.uPlanarOn.value = 1;
  }

  /** Hide every mesh the mirror cannot show from this camera. A floor point F reflects what lies on the ray from F that
   *  keeps the horizontal direction of (F - eye), so all it can show lies at least as far along the camera's horizontal
   *  forward axis as F itself. The nearest receiving point in view sits on the bottom edge of the frame (no roll), at the
   *  plane's height: a mesh whose box lies wholly nearer than that (less a margin for the blur taps) is never reflected.
   *  At the hero camera this drops the foreground stair, balustrades and west bays from the mirror pass. */
  private behind(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    if (!this.cullList) {
      const list: { obj: THREE.Object3D; centre: THREE.Vector3; half: THREE.Vector3 }[] = [];
      this.cullList = list;
      scene.updateMatrixWorld();
      const receivers = new Set(this.receivers);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || receivers.has(mesh) || !mesh.geometry) return;
        const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
        if (inst) inst.computeBoundingBox(); else if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const local = inst ? inst.boundingBox : mesh.geometry.boundingBox;
        if (!local || local.isEmpty()) return;
        this.box.copy(local).applyMatrix4(mesh.matrixWorld);
        list.push({ obj: mesh, centre: this.box.getCenter(new THREE.Vector3()), half: this.box.getSize(new THREE.Vector3()).multiplyScalar(0.5) });
      });
    }
    const eye = this.tmp.eye.setFromMatrixPosition(camera.matrixWorld), f = this.flat.set(0, 0, -1).transformDirection(camera.matrixWorld).setY(0);
    if (f.lengthSq() < 1e-4) return;
    f.normalize();
    // nearest forward distance of the plane in view: the bottom corners of the frame, cast onto the plane
    let near = Infinity;
    for (const x of CORNERS) {
      const d = this.ndc.set(x, -1, 0.5).unproject(camera).sub(eye);
      if (d.y >= -1e-6) return;                                   // the bottom edge does not reach the plane: cull nothing
      const t = (-this.plane.constant - eye.y) / d.y;
      near = Math.min(near, (d.x * f.x + d.z * f.z) * t);
    }
    const limit = near - 2;
    for (const c of this.cullList) {
      if (!c.obj.visible) continue;
      const far = (c.centre.x - eye.x) * f.x + (c.centre.z - eye.z) * f.z + Math.abs(f.x) * c.half.x + Math.abs(f.z) * c.half.z;
      if (far < limit) { c.obj.visible = false; this.hidden.push(c.obj); }
    }
  }

  dispose(): void { this.target.dispose(); this.blank.dispose(); PLANAR.uPlanarOn.value = 0; }
}
