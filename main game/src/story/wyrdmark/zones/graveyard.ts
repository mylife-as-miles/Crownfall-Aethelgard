// SPDX-License-Identifier: MIT
// Desktop side of the graveyard zone: custom materials, the interim first light, and per-frame work.

import * as THREE from "three";
import { SKY } from "../../../../../shared/story/wyrdmark/layout";
import { G3, MOON_DIR, NIGHT, NIGHT_LIGHT, PUDDLES, flag, puddleY, yardHeight } from "../../../../../shared/story/wyrdmark/zones/graveyard/plan";
import { NIGHT_SKY_FRAG, NIGHT_SKY_VERT } from "../../../../../shared/story/wyrdmark/zones/graveyard/night-sky";
import { createGroundFog } from "../../../../../shared/story/wyrdmark/zones/graveyard/groundfog";
import { createPuddleSsr } from "../../../../../shared/story/wyrdmark/zones/graveyard/puddle-ssr";
import type { PuddleSsr } from "../../../../../shared/story/wyrdmark/zones/graveyard/puddle-ssr";
import type { GroundFog } from "../../../../../shared/story/wyrdmark/zones/graveyard/groundfog";
import { FOOTPRINTS } from "../../../../../shared/story/wyrdmark/zones/graveyard/yard";
import { livePracticals } from "../../../../../shared/story/wyrdmark/zones/graveyard/practicals";
import { YARD } from "../../../../../shared/story/wyrdmark/layout";
import { BREACH_Z, HERO, at } from "../../../../../shared/story/wyrdmark/zones/graveyard/plan";
import { GI } from "../materials";
import type { DesktopZone, ZonePass } from "../zone-hooks";
import type { WyrdmarkStage } from "../stage";

/** INTERIM FIRST LIGHT, used only while no light bake exists for the exterior sectors: the unoccluded irradiance of
 *  the overcast sky (zenith brighter than horizon, a soft bias towards SKY.keyDir, a dark ground below) evaluated per
 *  vertex from its normal, with a contact darkening where upright faces meet the ground. No shadows, no bounce:
 *  the path-traced bake replaces it and this function then does nothing. */
function firstLight(stage: WyrdmarkStage): void {
  // a baked mesh has a varying light direction; the stage's placeholder writes gd = (0, 0.6, 0) everywhere
  const probe = stage.built.root.getObjectByName("graveyard.ground") as THREE.Mesh | undefined, gd0 = probe?.geometry.getAttribute("gd");
  if (gd0 && (gd0.getX(0) !== 0 || Math.abs(gd0.getY(0) - 0.6) > 1e-3)) return;
  const key = new THREE.Vector3(SKY.keyDir[0], SKY.keyDir[1], SKY.keyDir[2]).normalize(), dirs: number[] = [], rad: number[] = [];
  const N = 48;
  for (let i = 0; i < N; i += 1) {                       // Fibonacci sphere
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const sky = y >= 0 ? (SKY.horizon + (1 - SKY.horizon) * y) * (1 + SKY.glow * Math.max(0, d.dot(key)) ** 2) : 0.1;
    dirs.push(d.x, d.y, d.z); rad.push(sky);
  }
  const SCALE = 0.62 * (4 / N);                           // sum of w * L * (4 pi / N) / pi
  const v = new THREE.Vector3(), n = new THREE.Vector3(), m3 = new THREE.Matrix3();
  for (const sector of [stage.built.sectors.yard, stage.built.sectors.facade]) sector.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.gi === false || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    const g = mesh.geometry, pos = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute | undefined;
    if (!nor) return;
    const count = pos.count, gi = new Float32Array(count * 3), gd = new Float32Array(count * 3), yard = mesh.userData.sector === "yard";
    mesh.updateWorldMatrix(true, false); m3.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < count; i += 1) {
      n.fromBufferAttribute(nor, i).applyMatrix3(m3).normalize();
      let e = 0, dx = 0, dy = 0, dz = 0;
      for (let k = 0; k < N; k += 1) { const w = n.x * dirs[k * 3] + n.y * dirs[k * 3 + 1] + n.z * dirs[k * 3 + 2]; if (w > 0) { const c = w * rad[k]; e += c; dx += c * dirs[k * 3]; dy += c * dirs[k * 3 + 1]; dz += c * dirs[k * 3 + 2]; } }
      e = e * SCALE * 0.82 + 0.1;                         // plus a floor for light bounced off the wet ground and the fog
      if (yard) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        const h = v.y - yardHeight(v.x, v.z);
        if (h > -0.3 && h < 1.2 && n.y < 0.75) e *= 0.5 + 0.5 * Math.min(1, Math.max(0, h / 0.9));
      }
      if (NIGHT) e *= 0.16;
      gi[i * 3] = e * (NIGHT ? 0.7 : 0.95); gi[i * 3 + 1] = e * (NIGHT ? 0.82 : 0.985); gi[i * 3 + 2] = e * 1.06;
      const l = Math.hypot(dx, dy, dz) || 1; gd[i * 3] = (dx / l) * 0.7; gd[i * 3 + 1] = (dy / l) * 0.7; gd[i * 3 + 2] = (dz / l) * 0.7;
    }
    g.setAttribute("gi", new THREE.BufferAttribute(gi, 3)); g.setAttribute("gd", new THREE.BufferAttribute(gd, 3));
  });
}

/** Wet patches on a bake-lit standard material: where the noise says "wet" the surface is darker and glossy, so it
 *  mirrors the sky; elsewhere it is at least `dry` rough. `scale` is the patch frequency per metre. */
function wetPatch(key: string, dry: number, wetRough: number, lo: number, hi: number, scale: number, rim = false): { key: string; onCompile(shader: THREE.WebGLProgramParametersWithUniforms): void } {
  return { key, onCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
{
	float wa = texture2D( uNoise, vWy.xz * ${scale.toFixed(4)} ).b, wb = texture2D( uNoise, vWy.xz * ${(scale * 3.7).toFixed(4)} + 0.31 ).r;
	float wet = smoothstep( ${lo.toFixed(3)}, ${hi.toFixed(3)}, wa * 0.7 + wb * 0.3 );
	${rim ? `wet = max( wet, ( 1.0 - smoothstep( ${puddleY(PUDDLES[0]).toFixed(3)}, ${(puddleY(PUDDLES[0]) + 0.1).toFixed(3)}, vWy.y + ( wb - 0.5 ) * 0.05 ) ) * ( 1.0 - smoothstep( 2.6, 4.2, length( vWy.xz - vec2( ${PUDDLES[0].x.toFixed(3)}, ${PUDDLES[0].z.toFixed(3)} ) ) ) ) );` : ""}
	roughnessFactor = mix( max( roughnessFactor, ${dry.toFixed(3)} ), ${wetRough.toFixed(3)}, wet );
	diffuseColor.rgb *= mix( 1.0, 0.6, wet );
}`);
  } };
}

// ---- Planar reflection for the puddle: the scene mirrored about the water level, drawn once per frame into a small
// target and looked up by projection in the water shader (the same construction as three's Reflector).
const waterUniforms = { tRefl: { value: null as THREE.Texture | null }, uTexMat: { value: new THREE.Matrix4() }, uDeep: { value: new THREE.Color(0.012, 0.011, 0.01) } };
function waterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: waterUniforms, toneMapped: false,
    vertexShader: "uniform mat4 uTexMat; varying vec4 vProj; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vProj = uTexMat * w; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "uniform sampler2D tRefl; uniform vec3 uDeep; varying vec4 vProj; varying vec3 vW; void main() { vec3 v = normalize( cameraPosition - vW ); float f = 0.02 + 0.98 * pow( 1.0 - clamp( v.y, 0.0, 1.0 ), 5.0 ); vec2 uv = vProj.xy / vProj.w + vec2( sin( vW.x * 9.0 + vW.z * 4.0 ), sin( vW.z * 11.0 - vW.x * 3.0 ) ) * 0.0012; vec3 r = texture2D( tRefl, uv ).rgb; gl_FragColor = vec4( mix( uDeep, r, clamp( f * 2.4 + 0.22, 0.0, 0.92 ) ), 1.0 ); }" });
}
/** Under `mirror2` the water sheet is only the dark water body, fading into the mud over a feathered shore (the same
 *  mask as the screen-space reflection pass, so the reflection never runs past the visible water). */
function ssrWaterMaterial(): THREE.ShaderMaterial {
  const pud = PUDDLES.map((p) => new THREE.Vector4(p.x, p.z, p.rx, p.rz));
  return new THREE.ShaderMaterial({ uniforms: { uNoise: GI.uNoise, uDeep: waterUniforms.uDeep, uPud: { value: pud } }, toneMapped: false, transparent: true,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uDeep; uniform vec4 uPud[ ${PUDDLES.length} ]; varying vec3 vW;
void main() {
	float m = 0.0, n = texture2D( uNoise, vW.xz * 0.37 ).g * 0.5 + texture2D( uNoise, vW.xz * 1.3 ).r * 0.25;
	for ( int i = 0; i < ${PUDDLES.length}; i ++ ) { vec2 q2 = ( vW.xz - uPud[ i ].xy ) / uPud[ i ].zw; m = max( m, 1.0 - smoothstep( 1.25, 2.0, dot( q2, q2 ) + ( n - 0.37 ) * 0.9 ) ); }
	gl_FragColor = vec4( uDeep, m * 0.94 );
}` });
}
/** What the puddle mirrors: the sky, the west front, the trees, walls, tombs and monuments. Ground, road, rocks, rubble,
 *  irons, flames and the water itself are left out of the mirror pass (about a third of the scene's triangles). */
const MIRRORED = /sky|trees|\.tomb|\.wall|\.trim|\.ashlar|\.shell|nearestTomb|markerRow|arch|gate|lamps|flames|wax|iron|glass|doorGlow/;
/** The planar reflection on the puddles (kept after g3-ab-3-mirror won). */
const MIRROR = true;
/** The puddle reflection traced in screen space (puddle-ssr.ts; kept after g4-ab-2-mirror2 won); the planar mirror pass
 *  now draws only the sky dome for rays that leave the frame. */
const SSR = true;
let ssr: PuddleSsr | null = null;
const puddlePass: ZonePass = {
  id: "graveyard.puddleSsr", families: ["exterior"],
  init(stage, quality) {
    if (!SSR) return;
    ssr = createPuddleSsr(PUDDLES, GI.uNoise.value, quality === "high" ? 96 : 56);
    const lk = stage.look("exterior");
    ssr.setAir({ fogColor: lk.fogColor, fogDensity: lk.fogDensity, fogHeight: lk.fogHeight, fogBase: lk.fogBase, volumes: stage.built.fog.filter((v) => v.family === "exterior") });
    if (flag("ssrdbg")) ssr.material.uniforms.uDebug.value = 1; if (flag("ssrdbg2")) ssr.material.uniforms.uDebug.value = 2;
  },
  render(ctx) {
    if (!ssr) return false;
    ssr.update(ctx.camera, ctx.color, ctx.depth, ctx.width, ctx.height);
    ctx.drawFullscreen(ssr.material, ctx.output);
    return true;
  },
  dispose() { ssr?.dispose(); ssr = null; },
};
let mirror: { rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera; meshes: THREE.Object3D[] } | null = null;
const mUp = new THREE.Vector3(0, 1, 0), mP = new THREE.Vector3(), mView = new THREE.Vector3(), mLook = new THREE.Vector3(), mTarget = new THREE.Vector3(), mCam = new THREE.Vector3(), mRot = new THREE.Matrix4();
function updateMirror(stage: WyrdmarkStage): void {
  const r = stage.renderer, cam = stage.camera;
  if (!mirror) {
    const meshes: THREE.Object3D[] = [];
    for (const o of stage.built.sectors.yard.children) if (!MIRRORED.test(o.name)) meshes.push(o);
    const hi = stage.quality === "high";
    const [rw, rh] = SSR ? [480, 270] : hi ? [1280, 720] : [640, 360];
    mirror = { rt: new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(), meshes };
    waterUniforms.tRefl.value = mirror.rt.texture;
  }
  const vc = mirror.cam;
  mP.set(0, puddleY(PUDDLES[0]), 0); mCam.setFromMatrixPosition(cam.matrixWorld);
  mView.subVectors(mP, mCam).reflect(mUp).negate().add(mP);
  mRot.extractRotation(cam.matrixWorld); mLook.set(0, 0, -1).applyMatrix4(mRot).add(mCam);
  mTarget.subVectors(mP, mLook).reflect(mUp).negate().add(mP);
  vc.position.copy(mView); vc.up.set(0, 1, 0).applyMatrix4(mRot).reflect(mUp); vc.lookAt(mTarget); vc.updateMatrixWorld();
  // a frustum 1.7 times wider than the view's, so reflections of things just outside the frame are still there
  vc.projectionMatrix.copy(cam.projectionMatrix); { const e = vc.projectionMatrix.elements; for (const i of [0, 4, 8, 12, 1, 5, 9, 13]) e[i] *= 0.6; }
  vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
  waterUniforms.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  if (!stage.built.sectors.yard.visible) return;
  if (SSR) {
    // screen-space reflections need only the sky the frame does not show: draw the dome alone into a small target
    if (!night) return;
    const prev = r.getRenderTarget();
    night.dome.position.copy(vc.position); skyUniforms.uStarGain.value = 0;   // no stars: specks in a puddle read as floating dots
    r.setRenderTarget(mirror.rt); r.clear(); r.render(night.dome, vc); r.setRenderTarget(prev);
    skyUniforms.uStarGain.value = 1;
    if (ssr) { ssr.material.uniforms.tSky.value = mirror.rt.texture; (ssr.material.uniforms.uSkyMat.value as THREE.Matrix4).copy(waterUniforms.uTexMat.value); ssr.material.uniforms.uSkyOn.value = 1; }
    return;
  }
  for (const m of mirror.meshes) m.visible = false;
  const prev = r.getRenderTarget();
  if (night) night.dome.position.copy(vc.position);
  // stars in a small, rippled mirror read as floating specks: keep only the brightest, dimmed
  skyUniforms.uStarGain.value = 0.3;
  r.setRenderTarget(mirror.rt); r.clear(); r.render(stage.scene, vc); r.setRenderTarget(prev);
  skyUniforms.uStarGain.value = 1;
  for (const m of mirror.meshes) m.visible = true;
}


// ---- Night: the sky dome, the reflection environment made from it, the moon key and the lit glass.
const moonDir = new THREE.Vector3(MOON_DIR[0], MOON_DIR[1], MOON_DIR[2]).normalize();
// the sun stands below the horizon about 155 degrees from the moon: a little past full
const sunDir = moonDir.clone().negate().addScaledVector(new THREE.Vector3().crossVectors(moonDir, new THREE.Vector3(0, 1, 0)).normalize(), 0.42).normalize();
const skyUniforms = { cfWorldMoon: { value: moonDir }, cfWorldSun: { value: sunDir }, cfMoonIllumination: { value: 0.95 }, cfMoonWashout: { value: 0.45 }, cfStarRotation: { value: new THREE.Vector2(Math.cos(2.3), Math.sin(2.3)) },
  uNoise: GI.uNoise, uTime: GI.uTime, uCloud: { value: 0.55 }, uMoonGain: { value: 2.4 }, uStarGain: { value: 1 },
  // the moonlit cloud break upper left of ext_hero (about 18 degrees left of the view axis, 20 up; kept after g4-ab-4-clouds won)
  uBreakDir: { value: new THREE.Vector3(0.525, 0.342, -0.779).normalize() }, uBreak: { value: 1 } };
let night: { dome: THREE.Mesh } | null = null;
function setupNight(stage: WyrdmarkStage): void {
  const mat = new THREE.ShaderMaterial({ vertexShader: NIGHT_SKY_VERT, fragmentShader: NIGHT_SKY_FRAG, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  dome.name = "graveyard.sky"; dome.frustumCulled = false; dome.renderOrder = 5; dome.userData.gi = false;
  // reflection environment: the same sky captured into a cube and prefiltered (specular only; diffuse light is baked)
  const r = stage.renderer, cubeRt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cube = new THREE.CubeCamera(1, 2000, cubeRt), skyScene = new THREE.Scene();
  skyScene.add(dome);
  skyUniforms.uStarGain.value = 0;   // stars blown up by the prefiltered mips floated as blue dots on the puddle
  cube.update(r, skyScene); skyUniforms.uStarGain.value = 1;
  const pm = new THREE.PMREMGenerator(r), env = pm.fromCubemap(cubeRt.texture).texture;
  cubeRt.dispose(); pm.dispose();
  stage.built.sectors.yard.add(dome);
  // the moon itself is the stage's shadow-mapped key (Look.key of the exterior look)
  for (const sector of [stage.built.sectors.yard, stage.built.sectors.facade]) sector.traverse((o) => {
    const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshStandardMaterial;
    if (!mesh.isMesh || !m.isMeshStandardMaterial) return;
    if (mesh.userData.matKey === "graveyard.water") mesh.castShadow = false;
    m.envMap = env; m.envMapIntensity = mesh.userData.matKey === "graveyard.water" ? 1 : 0.9; m.shadowSide = THREE.DoubleSide; m.needsUpdate = true;
  });
  night = { dome };
  livePractical(stage);
}
/** The candle clusters and lanterns near the hero camera, the door glow and the west-door lanterns as
 *  real-time point lights (the bake leaves them out, practicals.ts), with the bake's inverse-square falloff and window,
 *  so they make tight warm pools and catch the wet ground; and flames that bloom as flames, not blobs. */
function livePractical(stage: WyrdmarkStage): void {
  const sel = livePracticals(stage.built.candles, stage.built.lights);
  for (const l of sel.lights) {
    const p = new THREE.PointLight(0xffffff, 1, l.range, 2);
    p.color.setRGB(l.color[0] * Math.PI, l.color[1] * Math.PI, l.color[2] * Math.PI);
    p.position.set(l.position[0], l.position[1], l.position[2]); p.name = `graveyard.live.${l.kind}`;
    stage.built.sectors[l.sector].add(p);
  }
  // flames: a little less radiance (the bloom made blobs of them) and a taller, slimmer teardrop
  const flames = stage.built.sectors.yard.getObjectByName("wyrdmark.yard.flames") as THREE.InstancedMesh | undefined;
  if (flames) {
    const m = (flames.material as THREE.MeshBasicMaterial).clone(); m.color.multiplyScalar(0.55); m.onBeforeCompile = (flames.material as THREE.Material).onBeforeCompile; flames.material = m;
    const mt = new THREE.Matrix4(), s = new THREE.Matrix4().makeScale(0.8, 1.45, 0.8);
    for (let i = 0; i < flames.count; i += 1) { flames.getMatrixAt(i, mt); mt.multiply(s); flames.setMatrixAt(i, mt); }
    flames.instanceMatrix.needsUpdate = true;
  }
}
/** Leaded glass with candle light behind it: dark and reflective by the moon, panes glowing unevenly from within. */
const litGlass = { key: "gy-glass-night", onCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{
	float gh = vWy.z + vWy.x;
	vec2 pane = vec2( gh, vWy.y ) / vec2( 0.34, 0.46 ), id = floor( pane ), f = fract( pane );
	float h = fract( sin( dot( id, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), h2 = fract( h * 91.7 );
	float lead = smoothstep( 0.0, 0.08, f.x ) * smoothstep( 1.0, 0.92, f.x ) * smoothstep( 0.0, 0.06, f.y ) * smoothstep( 1.0, 0.94, f.y );
	float lit = texture2D( uNoise, vec2( gh, vWy.y ) * 0.045 ).r;
	vec3 hue = h2 < 0.62 ? vec3( 1.0, 0.6, 0.26 ) : h2 < 0.8 ? vec3( 0.9, 0.22, 0.1 ) : h2 < 0.93 ? vec3( 0.22, 0.36, 0.9 ) : vec3( 0.5, 0.72, 0.3 );
	totalEmissiveRadiance += hue * lead * ( 0.2 + 0.8 * h ) * ( 0.1 + 0.9 * smoothstep( 0.32, 0.7, lit ) ) * 0.42;
}`);
} };
function doorGlow(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { uNoise: GI.uNoise }, toneMapped: false,
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: "uniform sampler2D uNoise; varying vec3 vW; void main() { float n = texture2D( uNoise, vW.zy * 0.21 ).g; float g = 0.14 + 1.5 * exp( -pow( ( vW.y - 1.3 ) / 2.6, 2.0 ) ); gl_FragColor = vec4( vec3( 1.0, 0.56, 0.23 ) * g * ( 0.7 + 0.6 * n ), 1.0 ); }" });
}

// ---- Ground fog (the creator's fluid-sim fog recipe): the simulation and the ray march live in groundfog.ts; here they
// get the terrain and light field, the scene colour and depth (a zone full-screen pass of the stage) and the moon's
// shadow map (the stage's exterior key light).
let fog: { sim: GroundFog; key: THREE.DirectionalLight | null } | null = null;
function setupFog(stage: WyrdmarkStage, quality: string): void {
  // light field and ground height over a 300 m square: rgb = practical light at fog height, a = ground height
  const N = 512, half = 150, c = at(62, 0), data = new Float32Array(N * N * 4), cell = (2 * half) / N;
  let gMin = Infinity, gMax = -Infinity;
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const x = c[0] + (i + 0.5 - N / 2) * cell, z = c[1] + (j + 0.5 - N / 2) * cell, g = x < YARD.wallOutX ? yardHeight(x, z) : yardHeight(YARD.wallOutX - 0.1, z); data[(j * N + i) * 4 + 3] = g; if (x < YARD.wallOutX - 2 && Math.abs(z - c[1]) < 110) { gMin = Math.min(gMin, g); gMax = Math.max(gMax, g); } }
  const lamp = (x: number, y: number, z: number, r: number, g: number, b: number, R: number) => {
    const ci = (x - c[0]) / cell + N / 2, cj = (z - c[1]) / cell + N / 2, n = Math.ceil(R / cell);
    for (let j = Math.max(0, Math.floor(cj - n)); j <= Math.min(N - 1, Math.ceil(cj + n)); j += 1) for (let i = Math.max(0, Math.floor(ci - n)); i <= Math.min(N - 1, Math.ceil(ci + n)); i += 1) {
      const o = (j * N + i) * 4, dx = (i + 0.5 - ci) * cell, dz = (j + 0.5 - cj) * cell, dy = y - (data[o + 3] + 0.4), d2 = dx * dx + dz * dz + dy * dy;
      if (d2 > R * R) continue;
      const f = (1 - (d2 / (R * R)) ** 2) ** 2 / (d2 + 0.35); data[o] += r * f; data[o + 1] += g * f; data[o + 2] += b * f;
    }
  };
  const NL = NIGHT_LIGHT;
  for (const k of stage.built.candles) if (k.sector === "yard") lamp(k.x, k.y, k.z, NL.candleTint[0] * NL.candle * k.power, NL.candleTint[1] * NL.candle * k.power, NL.candleTint[2] * NL.candle * k.power, 3.5);
  for (const l of stage.built.lights) if (l.sector === "yard") lamp(l.position[0], l.position[1], l.position[2], l.color[0], l.color[1], l.color[2], 7);
  const half16 = new Uint16Array(data.length); for (let i = 0; i < data.length; i += 1) half16[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const field = new THREE.DataTexture(half16, N, N, THREE.RGBAFormat, THREE.HalfFloatType); field.minFilter = field.magFilter = THREE.LinearFilter; field.needsUpdate = true;
  const low = quality === "low";
  const sim = createGroundFog(stage.renderer, { size: low ? 128 : 256, steps: low ? 14 : 22, centre: at(24, -1), half: 34, wind: [-0.26, 0.2], road: [YARD.wallOutX, BREACH_Z], obstacles: FOOTPRINTS, field, fieldCentre: c, fieldHalf: half, groundMin: gMin, groundMax: gMax,
    script: flag("fogdemo") ? fogDemo : undefined,
    // mid-distance banks only (g3-ab-1-fog lost on a milky near foreground): between the graves, round the arch, the road
    banks: ([[24, -6, 5, 0.9], [31, -5, 7, 0.9], [38, 7, 6, 0.8], [47, 4, 8, 0.8], [56, -5, 8, 0.8], [66, 2, 9, 0.6]] as const).map(([d, sR, r, k]) => [...at(d, sR), r, k] as const) });
  const u = sim.material.uniforms;
  (u.uMoonDir.value as THREE.Vector3).copy(moonDir);
  (u.uMoonCol.value as THREE.Color).setRGB(NL.moonTint[0] * NL.moon * 0.3, NL.moonTint[1] * NL.moon * 0.3, NL.moonTint[2] * NL.moon * 0.3);
  // grey-blue under the moon (less saturated than the sky tint), warm only where the lamps' field reaches
  (u.uAmbient.value as THREE.Color).setRGB(0.74 * NL.sky * 0.5, 0.8 * NL.sky * 0.5, 0.92 * NL.sky * 0.5);
  u.uLamp.value = 0.45; u.uSigma.value = 0.75; u.uDepthM.value = 0.9;
  u.uHigh.value = 0.12; u.uHighTop.value = 2.8; u.uNear0.value = 9; u.uNear.value = 20; u.uNearFloor.value = 0.12; u.uFar0.value = 60; u.uFar1.value = 105; u.uFlat.value = 0.3;
  u.uDebug.value = flag("fogdbg") ? 1 : flag("fogdbg2") ? 2 : flag("fogdbg3") ? 3 : 0;
  fog = { sim, key: (stage.scene.getObjectByName("wyrdmark.key.exterior") as THREE.DirectionalLight | undefined) ?? null };
}
const fogPass: ZonePass = {
  id: "graveyard.groundFog", families: ["exterior"],
  init(stage, quality) { if (NIGHT && flag("fog")) setupFog(stage, quality); },
  render(ctx) {
    if (!fog) return false;
    const u = fog.sim.material.uniforms, cam = ctx.camera;
    fog.sim.stepTo(ctx.time);
    u.tColor.value = ctx.color; u.tDepth.value = ctx.depth;
    (u.uInvProj.value as THREE.Matrix4).copy(cam.projectionMatrixInverse); (u.uCamWorld.value as THREE.Matrix4).copy(cam.matrixWorld); (u.uCamPos.value as THREE.Vector3).setFromMatrixPosition(cam.matrixWorld);
    const shadow = fog.key?.shadow, map = shadow?.map as { depthTexture?: THREE.DepthTexture | null } | null | undefined;
    u.tShadow.value = map?.depthTexture ?? null; u.uShadowOn.value = map?.depthTexture ? 1 : 0;
    if (shadow) (u.uShadowMatrix.value as THREE.Matrix4).copy(shadow.matrix);
    ctx.drawFullscreen(fog.sim.material, ctx.output);
    return true;
  },
  dispose() { fog?.sim.dispose(); fog = null; },
};
/** `gy=fog,fogdemo`: exercises the fight API once, deterministically. At 2.0-2.6 s a blade-like sweep cuts a trench
 *  across the road in front of the hero camera (splats with velocity transfer, carve and crest); at 3.0 s a landing sends
 *  a burst ring on the road beside it at 2.65 s. Frames at t = 2.8 show both (the fog refills within a few seconds;
 *  from the low hero camera a trench hides behind the fog along the ray, so check it with the top-down fogdbg3 map). */
function fogDemo(step: number, f: GroundFog): void {
  const t0 = Math.round(2.0 / (1 / 30)), n = 18;
  if (step >= t0 && step < t0 + n) {
    const k = (step - t0) / (n - 1), [x, z] = at(10.8, 0.5 + 7 * k), y = yardHeight(x, z);
    f.splat([x, y, z], [-0.5 * HERO.r[0] - 0.25 * HERO.f[0], 0, -0.5 * HERO.r[1] - 0.25 * HERO.f[1]], 1.3, 1.0, 0.45);
  }
  if (step === Math.round(2.65 / (1 / 30))) { const [x, z] = at(14, -1.5); f.burst([x, yardHeight(x, z), z], 2.5, 4.5); }
}
/** The ground fog's simulation, for the fight to cut and part it later (splat, burst); null until the stage is set up. */
export function groundFog(): GroundFog | null { return fog?.sim ?? null; }

let standIns: { facade: THREE.Object3D[]; breach: THREE.Object3D[] } | null = null;

export const desktopZone: DesktopZone = {
  id: "graveyard",
  passes: [puddlePass, fogPass],
  materials: {
    "graveyard.ground": (ctx) => ctx.standard(ctx.spec, G3 ? wetPatch("gy-ground-3", 0.97, 0.3, 0.8, 0.88, 0.05, true) : flag("ground2") ? wetPatch("gy-ground-c", 0.95, 0.34, 0.66, 0.74, 0.05, true) : wetPatch("gy-ground", 0.92, 0.24, 0.57, 0.66, 0.045)),
    // Puddle water until the planar reflection lands: a dark, slightly dimmed mirror of the sky.
    "graveyard.water": (ctx) => { if (SSR) return ssrWaterMaterial(); if (MIRROR) return waterMaterial(); const m = ctx.standard(ctx.spec, { key: "gy-water", onCompile(shader) { shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = 0.04 + 0.1 * texture2D( uNoise, vWy.xz * 0.9 ).g;"); } }); return m; },
    "graveyard.glass": (ctx) => ctx.standard(ctx.spec, NIGHT ? litGlass : undefined),
    "graveyard.doorGlow": () => doorGlow(),
    "graveyard.road": (ctx) => ctx.standard(ctx.spec, G3 ? wetPatch("gy-road-3", 0.88, 0.32, 0.72, 0.82, 0.07) : flag("ground2") ? wetPatch("gy-road-c", 0.78, 0.3, 0.55, 0.66, 0.07) : wetPatch("gy-road", 0.62, 0.16, 0.47, 0.58, 0.07)),
  },
  setup(stage) {
    firstLight(stage);
    if (NIGHT) { setupNight(stage); return; }
    // The overcast sky is a large, bright reflector: scale its specular per surface (the stage sets 1 for everything).
    for (const sector of [stage.built.sectors.yard, stage.built.sectors.facade]) sector.traverse((o) => {
      const mesh = o as THREE.Mesh, m = mesh.material as THREE.MeshStandardMaterial;
      if (mesh.isMesh && m.isMeshStandardMaterial) m.envMapIntensity = mesh.userData.matKey === "graveyard.water" ? 0.5 : 0.7;
    });
  },
  frame(stage) {
    // Stand-ins for what the cathedral zone owns (door leaves, rose, the dark under-cathedral) show only while its
    // sectors are not drawn, so the exterior cameras never see through the building.
    const z = stage.built.sectors;
    if (!standIns) { standIns = { facade: [], breach: [] }; stage.built.root.traverse((o) => { if (o.name === "wyrdmark.facade.standIn") standIns!.facade.push(o); else if (o.name === "graveyard.breachBacking") standIns!.breach.push(o); }); }
    for (const o of standIns.facade) o.visible = !z.nave.visible;
    for (const o of standIns.breach) o.visible = !z.under.visible;
    if (MIRROR) updateMirror(stage);
    if (night) night.dome.position.copy(stage.camera.position);
  },
};
