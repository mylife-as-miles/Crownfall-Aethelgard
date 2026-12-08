// SPDX-License-Identifier: MIT
// Shaped candle flames: the instanced teardrop drawn additively with a hot yellow core seen face-on, deep amber at its
// silhouette and tip, a faint blue root, and a small seeded flicker per flame (driven by the fixed clock, so captures
// are deterministic). Radiance is chosen so the core clips only in its centre at the interior exposure, instead of
// the old flat-white capsule.

import * as THREE from "three";
import { GI } from "./materials";

/** `amber` (cathedral flag props): a deeper amber body and a smaller, dimmer hot core, so the flame reads as a teardrop
 *  instead of a white capsule. */
export function shapedFlameMaterial(amber = false): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.userData.wyFlame = true;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlameTilt = GI.uFlameTilt; shader.uniforms.uTime = GI.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uFlameTilt; uniform float uTime; varying vec3 vFl; varying vec3 vFn; varying vec3 vFv; varying float vFk;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
{
  float id = 0.0;
  #ifdef USE_INSTANCING
  id = dot( instanceMatrix[ 3 ].xyz, vec3( 12.9898, 78.233, 37.719 ) );
  #endif
  float ph = fract( sin( id ) * 43758.5453 ) * 6.2831853, h = max( 0.0, position.y + 0.02 ) / 0.09;
  float fl = 0.5 + 0.5 * sin( uTime * 7.3 + ph ) * sin( uTime * 3.1 + ph * 1.7 );
  vFk = 0.85 + 0.3 * fl;
  transformed.y = ( transformed.y + 0.02 ) * ( 0.9 + 0.25 * fl ) - 0.02;
  transformed.xz *= 0.95 + 0.1 * ( 1.0 - fl );
  transformed += uFlameTilt * h * h * 0.09;
  transformed.x += sin( uTime * 5.0 + ph ) * 0.0025 * h * h;
  vFl = position;
}`)
      .replace("#include <project_vertex>", "#include <project_vertex>\nvFv = -mvPosition.xyz; vFn = normalMatrix * normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl; varying vec3 vFn; varying vec3 vFv; varying float vFk;")
      .replace("#include <opaque_fragment>", `{
  float face = abs( dot( normalize( vFn ), normalize( vFv ) ) ), h = clamp( ( vFl.y + 0.02 ) / 0.09, 0.0, 1.0 );
  ${amber ? `float core = pow( face, 5.0 ) * ( 1.0 - smoothstep( 0.1, 0.5, h ) );
  vec3 edge = vec3( 0.026, 0.0068, 0.0009 ), mid = vec3( 0.06, 0.022, 0.0042 ), hot = vec3( 0.095, 0.055, 0.017 );` : `float core = pow( face, 3.0 ) * ( 1.0 - smoothstep( 0.15, 0.75, h ) );
  vec3 edge = vec3( 0.03, 0.0095, 0.0018 ), mid = vec3( 0.075, 0.034, 0.008 ), hot = vec3( 0.13, 0.095, 0.045 );`}
  vec3 col = mix( edge, mid, smoothstep( 0.1, 0.6, face ) );
  col = mix( col, hot, core );
  col *= 1.0 - 0.75 * smoothstep( 0.55, 1.0, h );                                  // the tip cools and thins
  col = mix( col, vec3( 0.004, 0.006, 0.02 ), ( 1.0 - smoothstep( 0.0, 0.16, h ) ) * 0.8 );   // blue root at the wick
  outgoingLight = col * vFk;
  diffuseColor.a = smoothstep( 0.0, 0.45, face );
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `wyrdmark-flame-shaped${amber ? "-amber" : ""}`;
  return m;
}

/** night: a soft glow card round every flame of `flames` (same instances): an additive camera-facing quad with a tight
 *  hot falloff and a wider dim amber skirt, the photographic halo the full-frame bloom is too weak to give a 1 cm flame. */
export function flameHalos(flames: THREE.InstancedMesh, size = 0.55, gain = 1): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: size }, uGain: { value: gain }, uTime: GI.uTime },
    vertexShader: /* glsl */`
uniform float uSize; uniform float uTime; varying vec2 vQ; varying float vK;
void main() {
  vec4 c = vec4( 0.0, 0.035, 0.0, 1.0 );
  #ifdef USE_INSTANCING
  c = instanceMatrix * c;
  #endif
  vec4 mv = modelViewMatrix * c;
  float ph = fract( sin( dot( c.xyz, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ) * 6.2831853;
  vK = 0.85 + 0.15 * sin( uTime * 6.1 + ph );
  mv.xyz += normalize( -mv.xyz ) * 0.08;                     // a little towards the eye so the card clears the wick
  mv.xy += position.xy * uSize;
  vQ = position.xy * 2.0;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */`
varying vec2 vQ; varying float vK; uniform float uGain;
void main() {
  float r2 = dot( vQ, vQ );
  if ( r2 > 1.0 ) discard;
  float hot = exp( -r2 * 60.0 ), skirt = exp( -r2 * 7.0 ) * ( 1.0 - r2 );
  gl_FragColor = vec4( ( vec3( 0.05, 0.03, 0.012 ) * hot + vec3( 0.016, 0.0072, 0.0017 ) * skirt ) * vK * uGain, 1.0 );
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, flames.count);
  halo.instanceMatrix = flames.instanceMatrix;
  halo.name = `${flames.name}.halos`; halo.frustumCulled = false; halo.userData.gi = false; halo.renderOrder = 2;
  return halo;
}
