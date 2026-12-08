// SPDX-License-Identifier: MIT
// Puddle reflections traced in screen space (flag `mirror2`). The planar mirror pass re-drew about 0.6 M triangles a
// frame for a few square metres of water, cut reflected tombs off where it hid the ground, and aliased the spires in its
// small target. Here a full-screen pass after the scene render finds the water pixels from the depth buffer (the
// water sheets lie at known levels inside known ellipses), reflects the view ray about a slightly rippled normal and
// marches it through the scene's own depth, at full resolution and with no extra geometry:
// - everything the reflection needs from ext_hero (sky, spires, facade, trees, candles, lanterns, tombs) is in frame;
// - the ground and the banks occlude in the depth buffer, so nothing floats;
// - each puddle uses its own water level and fades out over a feathered shoreline (no bleed onto the ground).
// Known limit (screen-space reflection): what the camera cannot see (backs of objects, things above the frame) is
// missing; such rays fall back to the colour at the reflected direction, so the sky and the far scene still show.

import * as THREE from "three";
import type { Puddle } from "./plan";
import { puddleY } from "./plan";

const VERT = /* glsl */`out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

const frag = (steps: number, nPud: number): string => /* glsl */`
precision highp float;
in vec2 vUv; layout( location = 0 ) out vec4 o;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D uNoise; uniform sampler2D tSky; uniform mat4 uSkyMat; uniform float uSkyOn;
uniform mat4 uProj; uniform mat4 uInvProj; uniform mat4 uView; uniform mat4 uCamWorld; uniform vec3 uCamPos; uniform vec2 uTexel;
uniform vec4 uPud[ ${nPud} ]; uniform float uPudY[ ${nPud} ];
// uDebug: 1 = water mask (r), hit (g), confidence (b); 2 = hit distance
uniform vec3 uFogColor; uniform float uFogDensity; uniform float uFogHeight; uniform float uFogBase; uniform int uDebug;
uniform vec4 uVolPos[ 8 ]; uniform vec3 uVolRad[ 8 ]; uniform vec3 uVolCol[ 8 ]; uniform int uVolCount;
/** The stage's height fog and mist volumes (stage.ts FOG_FRAG) along the reflected ray: the reflection is sampled
 *  before that pass, so the air between the puddle and what it mirrors is added here the same way. */
vec3 airOn( vec3 c, vec3 o, vec3 dir, float dist ) {
	float k = 1.0 / uFogHeight, h0 = ( o.y - uFogBase ) * k, dy = dir.y * k * dist;
	float integral = abs( dy ) < 1e-4 ? exp( -h0 ) * dist : exp( -h0 ) * ( 1.0 - exp( -dy ) ) / ( dir.y * k );
	c = mix( c, uFogColor, clamp( 1.0 - exp( -uFogDensity * max( integral, 0.0 ) ), 0.0, 1.0 ) );
	float tau = 0.0; vec3 tcol = vec3( 0.0 );
	for ( int i = 0; i < 8; i ++ ) {
		if ( i >= uVolCount ) break;
		vec3 q = ( o - uVolPos[ i ].xyz ) / uVolRad[ i ], dd = dir / uVolRad[ i ];
		float A = dot( dd, dd ), B = dot( q, dd ), C = dot( q, q ) - 1.0, disc = B * B - A * C;
		if ( disc <= 0.0 ) continue;
		float sq = sqrt( disc ), t0 = max( ( -B - sq ) / A, 0.0 ), t1 = min( ( -B + sq ) / A, dist );
		if ( t1 <= t0 ) continue;
		vec3 mid = q + dd * ( 0.5 * ( t0 + t1 ) );
		float t = uVolPos[ i ].w * ( t1 - t0 ) * max( 0.0, 1.0 - dot( mid, mid ) );
		tau += t; tcol += uVolCol[ i ] * t;
	}
	return tau > 0.0 ? mix( c, tcol / tau, 1.0 - exp( -tau ) ) : c;
}
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
float viewDepth( float d ) { return uProj[ 3 ][ 2 ] / ( d * 2.0 - 1.0 + uProj[ 2 ][ 2 ] ); }   // positive distance along -z
/** Water mask of a world point: 1 on the open water of a puddle, falling to 0 over its feathered shore. */
float waterMask( vec3 w ) {
	float m = 0.0;
	for ( int i = 0; i < ${nPud}; i ++ ) {
		vec4 p = uPud[ i ];
		if ( abs( w.y - uPudY[ i ] ) > 0.006 ) continue;
		vec2 q2 = ( w.xz - p.xy ) / p.zw; float q = dot( q2, q2 );
		float n = texture( uNoise, w.xz * 0.37 ).g * 0.5 + texture( uNoise, w.xz * 1.3 ).r * 0.25;
		m = max( m, 1.0 - smoothstep( 1.25, 2.0, q + ( n - 0.37 ) * 0.9 ) );
	}
	return m;
}
void main() {
	vec4 scene = texture( tColor, vUv );
	float d = texture( tDepth, vUv ).r;
	if ( d >= 0.99999 ) { o = scene; return; }
	vec4 vp = uInvProj * vec4( vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 ); vp /= vp.w;
	vec3 W = ( uCamWorld * vec4( vp.xyz, 1.0 ) ).xyz;
	float wm = waterMask( W );
	if ( wm <= 0.0 ) { o = scene; return; }
	// a still puddle with a faint ripple: perturb the up normal a little (it also softens what the march resolves)
	vec2 rip = ( vec2( texture( uNoise, W.xz * 0.9 ).b, texture( uNoise, W.xz * 0.9 + 0.43 ).g ) - 0.5 ) * 0.007;
	vec3 V = normalize( W - uCamPos ), N = normalize( vec3( rip.x, 1.0, rip.y ) ), R = reflect( V, N );
	vec3 P0 = vp.xyz, Rv = normalize( mat3( uView ) * R );
	// march in screen space with perspective-correct depth (one step = a fixed share of the on-screen ray), so distant
	// spires get as many samples as the near bank; a step hits where the ray's depth interval over it brackets the scene
	vec3 P1 = P0 + Rv * 600.0;
	vec4 H0 = uProj * vec4( P0, 1.0 ), H1 = uProj * vec4( P1, 1.0 );
	float k0 = 1.0 / H0.w, k1 = 1.0 / H1.w;
	vec2 S0 = H0.xy * k0 * 0.5 + 0.5, S1 = H1.xy * k1 * 0.5 + 0.5;
	// clip the segment to the screen (parametric), keeping its start
	float tc = 1.0; vec2 dS = S1 - S0;
	if ( dS.x > 1e-6 ) tc = min( tc, ( 1.0 - S0.x ) / dS.x ); if ( dS.x < -1e-6 ) tc = min( tc, -S0.x / dS.x );
	if ( dS.y > 1e-6 ) tc = min( tc, ( 1.0 - S0.y ) / dS.y ); if ( dS.y < -1e-6 ) tc = min( tc, -S0.y / dS.y );
	// start 2.5 pixels out, so the march never meets the water's own pixel
	float lenPx = length( dS * tc / uTexel ), f0 = min( 2.5 / max( lenPx, 1.0 ), 0.5 ) * tc, jit = ign( gl_FragCoord.xy );
	float zA = mix( P0.z * k0, P1.z * k1, f0 ) / mix( k0, k1, f0 );
	vec2 hit = vec2( -1.0 ); float hitT = 0.0, fPrev = f0;
	for ( int i = 1; i <= ${steps}; i ++ ) {
		float fr = f0 + ( tc - f0 ) * ( float( i ) - 1.0 + jit ) / float( ${steps} );
		vec2 S = S0 + dS * fr;
		float k = mix( k0, k1, fr ), zB = mix( P0.z * k0, P1.z * k1, fr ) / k;          // view z (negative ahead)
		float sz = -viewDepth( texture( tDepth, S ).r ), zFar = min( zA, zB ), zNear = max( zA, zB );
		// scene surface between the ray's near and far depth over this step, with a thickness for the backs of objects
		if ( texture( tDepth, S ).r < 0.99999 && zFar <= sz - 0.004 && zNear >= sz - ( 0.4 + 0.03 * -sz ) ) {
			float a = fPrev, b = fr;
			for ( int r = 0; r < 5; r ++ ) { float m = 0.5 * ( a + b ); vec2 Sm = S0 + dS * m; float km = mix( k0, k1, m ), zm = mix( P0.z * k0, P1.z * k1, m ) / km; if ( zm <= -viewDepth( texture( tDepth, Sm ).r ) - 0.004 ) b = m; else a = m; }
			if ( texture( tDepth, S0 + dS * b ).r >= 0.99999 ) b = fr;
			hit = S0 + dS * b; float kb = mix( k0, k1, b ); hitT = ( P0.z - mix( P0.z * k0, P1.z * k1, b ) / kb ) / max( -Rv.z, 1e-3 ); break;
		}
		zA = zB; fPrev = fr;
	}
	vec3 refl; float conf = 1.0;
	if ( hit.x >= 0.0 ) {
		// a small cross filter, wider for distant hits: the rippled water does not resolve single pixels
		vec2 r = uTexel * ( 0.75 + min( hitT * 0.012, 1.5 ) );
		refl = 0.4 * texture( tColor, hit ).rgb + 0.15 * ( texture( tColor, hit + vec2( r.x, 0.0 ) ).rgb + texture( tColor, hit - vec2( r.x, 0.0 ) ).rgb + texture( tColor, hit + vec2( 0.0, r.y ) ).rgb + texture( tColor, hit - vec2( 0.0, r.y ) ).rgb );
	} else {
		// no crossing: the reflected direction at infinity (the sky, or the far scene behind what the ray passed)
		vec4 c = uProj * vec4( Rv, 0.0 ); vec2 u = c.xy / c.w * 0.5 + 0.5;
		// off screen, or the sky there: the sky-only mirror (a small planar pass of the dome); else the far scene there
		bool off = u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0;
		if ( uSkyOn > 0.5 && ( off || texture( tDepth, u ).r >= 0.99999 ) ) { vec4 sp = uSkyMat * vec4( W, 1.0 ); refl = texture( tSky, clamp( sp.xy / sp.w + rip * 0.5, 0.001, 0.999 ) ).rgb; }
		else { conf = 1.0 - smoothstep( 0.0, 0.08, max( max( -u.x, u.x - 1.0 ), max( -u.y, u.y - 1.0 ) ) ) * 0.6; refl = texture( tColor, clamp( u, uTexel, 1.0 - uTexel ) ).rgb; }
	}
	refl = airOn( refl, W, R, hit.x >= 0.0 ? hitT : 900.0 );
	float f = 0.02 + 0.98 * pow( 1.0 - clamp( dot( -V, N ), 0.0, 1.0 ), 5.0 );
	float k = clamp( f * 2.4 + 0.22, 0.0, 0.92 ) * conf * wm;
	if ( uDebug == 1 ) { o = vec4( wm, hit.x >= 0.0 ? 1.0 : 0.0, conf, 1.0 ); return; }
	if ( uDebug == 2 ) { o = vec4( hit.x >= 0.0 ? vec3( hitT / 20.0, hitT / 200.0, hitT / 1000.0 ) : vec3( 0.0, 0.0, 0.0 ), 1.0 ); return; }
	o = vec4( mix( scene.rgb, refl, k ), scene.a );
}`;

export interface AirSpec { fogColor: readonly number[]; fogDensity: number; fogHeight: number; fogBase: number; volumes: readonly { centre: readonly number[]; radii: readonly number[]; density: number; color: readonly number[] }[] }
export interface PuddleSsr { material: THREE.ShaderMaterial; setAir(air: AirSpec): void; update(camera: THREE.PerspectiveCamera, color: THREE.Texture, depth: THREE.Texture, width: number, height: number): void; dispose(): void }

/** The full-screen material and its per-frame uniforms. `steps` is the march length (quality tier). */
export function createPuddleSsr(puddles: readonly Puddle[], noise: THREE.Texture | null, steps: number): PuddleSsr {
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag(steps, puddles.length), depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tColor: { value: null }, tDepth: { value: null }, tSky: { value: null }, uSkyMat: { value: new THREE.Matrix4() }, uSkyOn: { value: 0 }, uNoise: { value: noise }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() }, uTexel: { value: new THREE.Vector2() },
      uPud: { value: puddles.map((p) => new THREE.Vector4(p.x, p.z, p.rx, p.rz)) }, uPudY: { value: puddles.map((p) => puddleY(p)) },
      uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0 }, uFogHeight: { value: 10 }, uFogBase: { value: 0 }, uDebug: { value: 0 },
      uVolPos: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uVolRad: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1)) }, uVolCol: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uVolCount: { value: 0 } } });
  const u = material.uniforms;
  return {
    material,
    setAir(air) {
      (u.uFogColor.value as THREE.Color).setRGB(air.fogColor[0], air.fogColor[1], air.fogColor[2]); u.uFogDensity.value = air.fogDensity; u.uFogHeight.value = air.fogHeight; u.uFogBase.value = air.fogBase;
      const vols = air.volumes.slice(0, 8); u.uVolCount.value = vols.length;
      vols.forEach((v, i) => { (u.uVolPos.value as THREE.Vector4[])[i].set(v.centre[0], v.centre[1], v.centre[2], v.density); (u.uVolRad.value as THREE.Vector3[])[i].set(v.radii[0], v.radii[1], v.radii[2]); (u.uVolCol.value as THREE.Vector3[])[i].set(v.color[0], v.color[1], v.color[2]); });
    },
    update(camera, color, depth, width, height) {
      u.tColor.value = color; u.tDepth.value = depth;
      (u.uProj.value as THREE.Matrix4).copy(camera.projectionMatrix); (u.uInvProj.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
      (u.uView.value as THREE.Matrix4).copy(camera.matrixWorldInverse); (u.uCamWorld.value as THREE.Matrix4).copy(camera.matrixWorld);
      (u.uCamPos.value as THREE.Vector3).setFromMatrixPosition(camera.matrixWorld); (u.uTexel.value as THREE.Vector2).set(1 / width, 1 / height);
    },
    dispose() { material.dispose(); },
  };
}
