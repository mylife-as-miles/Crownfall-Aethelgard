// SPDX-License-Identifier: MIT
// Ground fog of the burial grounds: a GPGPU stable-fluids simulation feeding a depth-aware ray march of a low slab.
// Built to the creator's "fluid-sim fog" recipe (a written spec by Majid Manzarpour, its items 6 and 7 and its fog
// taste rules; no code was taken from it):
//   SIM     size x size half-float ping-pong, RG = velocity (m/s), B = fog density. Per step: semi-Lagrangian advection
//           with relaxation towards a resting PATCHY field and velocity relaxation towards the night wind, splats,
//           vorticity confinement, divergence, warm-started Jacobi iterations, projection. Obstacles (tombs, markers,
//           the arch) come from a mask, so the wind sheds eddies round them.
//   RENDER  one full-screen pass: the view ray is marched through a slab that lies on the terrain (a height texture),
//           column height grows with density, 3D low-contrast detail noise carried by the flow, Beer-Lambert
//           extinction, sky ambient plus the moon (shadow map, attenuated by the fog above, forward scattering, crest
//           and trough relief from the density gradient) and in-scattering from the practical lights (a light field
//           texture). Outside the simulated square the same analytic resting field is used, so no edge shows.
// Deterministic: integer hashes only, fixed step, state = function of the step count and the splat history.
// The module needs only a WebGLRenderer; the desktop zone feeds it colour and depth and draws its material in a zone
// full-screen pass of the stage (after the scene render, before the shared height fog, bloom and grade).

import * as THREE from "three";

export const FOG_DT = 1 / 30;

export interface GroundFogOptions {
  /** Simulation resolution (256 by the recipe; 128 on the low tier). */
  size?: number;
  /** Jacobi iterations per step (about 14). */
  jacobi?: number;
  /** March steps of the render pass (about 20). */
  steps?: number;
  /** Centre (world x, z) and half size in metres of the simulated square. */
  centre: readonly [number, number]; half: number;
  /** Wind in m/s (world x, z). */
  wind: readonly [number, number];
  /** Road model of the plan (x of the retaining wall's outer face, z of the breach) and the breach itself. */
  road: readonly [number, number];
  /** Solid footprints [x, z, radius] for the obstacle mask. */
  obstacles: readonly (readonly [number, number, number])[];
  /** Ground height and practical light field: RGBA half-float, rgb = light, a = ground height, covering `fieldCentre` +- `fieldHalf`. */
  field: THREE.Texture; fieldCentre: readonly [number, number]; fieldHalf: number;
  /** Lowest and highest ground height inside the field (bounds the march). */
  groundMin: number; groundMax: number;
  /** Art-directed banks added to the resting field: [x, z, radius, strength] (up to 8). */
  banks?: readonly (readonly [number, number, number, number])[];
  /** Steps run after a reset before time 0, so the field has settled into its wind. */
  warmup?: number;
  /** Called before every step with the step index counted from time 0 (negative during warm-up): a deterministic place
   *  for scripted disturbances (splat, burst), so stepTo() replays them exactly. */
  script?: (step: number, fog: GroundFog) => void;
}

export interface GroundFog {
  /** Back to the resting field; the step counter returns to zero and queued splats are dropped. */
  reset(): void;
  /** One fixed step of FOG_DT. */
  step(): void;
  /** Deterministic catch-up for a fixed clock: the state after `warmup + round(seconds / FOG_DT)` steps. */
  stepTo(seconds: number): void;
  /** Disturb the fog at a world position: transfer `velocity` (m/s, world x/z used), cut density by `carve` (0..1)
   *  inside `radius` and deposit `deposit` in a crest just outside it. Applied on the next step. */
  splat(position: readonly [number, number, number], velocity: readonly [number, number, number], radius: number, carve: number, deposit: number): void;
  /** A radial ring: landings, the arch collapse. `strength` is the outward speed in m/s at the ring. */
  burst(position: readonly [number, number, number], strength: number, radius?: number): void;
  /** The full-screen ray march; it writes the scene colour with the fog over it. Set uniforms tColor, tDepth, uInvProj,
   *  uCamWorld, uCamPos (and tShadow / uShadowMatrix / uShadowOn) each frame. */
  readonly material: THREE.ShaderMaterial;
  readonly state: () => THREE.Texture;
  readonly steps: () => number;
  dispose(): void;
}

const COMMON = /* glsl */`
precision highp float; precision highp int;
uniform vec2 uCentre; uniform float uHalf; uniform vec2 uWind; uniform vec2 uRoad; uniform float uTime; uniform vec4 uBanks[ 8 ];
uint h32( uint x ) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
float hash2( ivec2 p ) { return float( h32( uint( p.x ) * 0x9E3779B1U ^ h32( uint( p.y ) + 0x85EBCA6BU ) ) ) / 4294967296.0; }
float hash3( ivec3 p ) { return float( h32( uint( p.x ) * 0x9E3779B1U ^ h32( uint( p.y ) * 0x85EBCA6BU ^ h32( uint( p.z ) + 0xC2B2AE35U ) ) ) ) / 4294967296.0; }
float vnoise( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( hash2( i ), hash2( i + ivec2( 1, 0 ) ), f.x ), mix( hash2( i + ivec2( 0, 1 ) ), hash2( i + ivec2( 1, 1 ) ), f.x ), f.y ); }
float vnoise3( vec3 p ) { ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( hash3( i ), hash3( i + ivec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + ivec3( 0, 1, 0 ) ), hash3( i + ivec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( hash3( i + ivec3( 0, 0, 1 ) ), hash3( i + ivec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + ivec3( 0, 1, 1 ) ), hash3( i + ivec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float roadZ( float x ) { float t = max( 0.0, uRoad.x - x ); return uRoad.y + 0.8 * ( t - 12.5 * ( 1.0 - exp( -t / 12.5 ) ) ); }
// The resting fog: patchy banks with clear ground between them, creeping with the wind; thicker where it spills from
// the breach and runs down the road.
float restField( vec2 xz, float t ) {
	vec2 p = xz - uWind * t * 0.4;
	float n = vnoise( p * 0.11 ) * 0.5 + vnoise( p * 0.23 + 17.3 ) * 0.33 + vnoise( p * 0.47 + 5.1 ) * 0.17;
	float lump = vnoise( p * 0.21 + 3.7 );
	float bank = smoothstep( 0.55, 0.66, n ) * ( 0.45 + 0.9 * lump );
	float road = exp( -pow( ( xz.y - roadZ( xz.x ) ) / 5.0, 2.0 ) ), dx = xz.x - uRoad.x, dz = xz.y - uRoad.y;
	float breach = exp( -( dx * dx * 0.5 + dz * dz ) / 300.0 );
	// art-directed banks (where the target shows mist: between the graves, across the path, the foreground right)
	float placed = 0.0;
	for ( int i = 0; i < 8; i ++ ) { vec4 b = uBanks[ i ]; if ( b.z <= 0.0 ) continue; vec2 d = ( xz - b.xy ) / b.z; placed += b.w * exp( -dot( d, d ) * 1.6 ); }
	bank = max( bank, min( placed, 1.0 ) * smoothstep( 0.44, 0.6, n ) * ( 0.5 + 0.7 * lump ) );
	return clamp( bank * ( 0.75 + 0.25 * road ) + road * 0.16 * smoothstep( 0.42, 0.62, n ) * lump + breach * 0.9 * smoothstep( 0.25, 0.6, n * 0.6 + lump * 0.4 ), 0.0, 1.3 );
}
`;
const QUAD_VERT = /* glsl */`out vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const SIM_HEAD = /* glsl */`${COMMON}
in vec2 vUv; layout( location = 0 ) out vec4 o;
uniform sampler2D tState; uniform sampler2D tAux; uniform sampler2D tObst; uniform float uTexel; uniform float uDx; uniform float uDt;
`;
const ADVECT = /* glsl */`${SIM_HEAD}
uniform vec4 uSplatA[ 8 ]; uniform vec4 uSplatB[ 8 ]; uniform int uSplatCount;
void main() {
	vec2 xz = uCentre + ( vUv - 0.5 ) * 2.0 * uHalf;
	vec2 v0 = texture( tState, vUv ).xy;
	vec4 a = texture( tState, vUv - v0 * uDt / ( 2.0 * uHalf ) );
	vec2 vel = a.xy; float dens = a.z;
	dens += ( restField( xz, uTime ) - dens ) * ( 1.0 - exp( -uDt * 0.6 ) );
	// the night wind: slow, gusting, bent a little along the road the fog runs down
	float gust = 0.55 + 0.9 * vnoise( xz * 0.035 + vec2( uTime * 0.06, uTime * 0.023 ) );
	vec2 along = normalize( vec2( -1.0, 0.8 * ( 1.0 - exp( -max( 0.0, uRoad.x - xz.x ) / 12.5 ) ) ) );
	vec2 wind = mix( uWind, along * length( uWind ), 0.5 * exp( -pow( ( xz.y - roadZ( xz.x ) ) / 5.0, 2.0 ) ) ) * gust;
	vel += ( wind - vel ) * ( 1.0 - exp( -uDt * 0.3 ) );
	for ( int i = 0; i < 8; i ++ ) {
		if ( i >= uSplatCount ) break;
		vec4 sa = uSplatA[ i ], sb = uSplatB[ i ]; vec2 d = xz - sa.xy; float q = dot( d, d ) / ( sa.z * sa.z ), r = sqrt( q );
		if ( sa.w < 0.5 ) { float g = exp( -q * 2.0 ); vel += sb.xy * g; dens *= 1.0 - clamp( sb.z, 0.0, 1.0 ) * g; dens += sb.w * exp( -pow( ( r - 1.25 ) / 0.3, 2.0 ) ); }
		else { float ring = exp( -pow( ( r - 0.7 ) / 0.28, 2.0 ) ); vel += normalize( d + 1e-5 ) * sb.x * ring; dens *= 1.0 - 0.9 * exp( -q * 3.5 ); dens += 0.35 * ring; }
	}
	float ob = texture( tObst, vUv ).r;
	o = vec4( vel * ( 1.0 - ob ), clamp( dens * ( 1.0 - 0.5 * ob ), 0.0, 2.0 ), 1.0 );
}`;
const CURL = /* glsl */`${SIM_HEAD}
void main() {
	vec2 e = vec2( uTexel, 0.0 );
	float c = ( texture( tState, vUv + e.xy ).y - texture( tState, vUv - e.xy ).y - texture( tState, vUv + e.yx ).x + texture( tState, vUv - e.yx ).x ) * 0.5 / uDx;
	o = vec4( c, 0.0, 0.0, 1.0 );
}`;
const VORT = /* glsl */`${SIM_HEAD}
uniform float uConfine;
void main() {
	vec2 e = vec2( uTexel, 0.0 ); vec4 s = texture( tState, vUv );
	float c = texture( tAux, vUv ).r;
	vec2 g = 0.5 * vec2( abs( texture( tAux, vUv + e.xy ).r ) - abs( texture( tAux, vUv - e.xy ).r ), abs( texture( tAux, vUv + e.yx ).r ) - abs( texture( tAux, vUv - e.yx ).r ) );
	g /= length( g ) + 1e-5;
	s.xy += uConfine * uDx * vec2( g.y, -g.x ) * c * uDt;
	s.xy *= 1.0 - texture( tObst, vUv ).r;
	o = s;
}`;
const DIVERGENCE = /* glsl */`${SIM_HEAD}
void main() {
	vec2 e = vec2( uTexel, 0.0 );
	float d = ( texture( tState, vUv + e.xy ).x - texture( tState, vUv - e.xy ).x + texture( tState, vUv + e.yx ).y - texture( tState, vUv - e.yx ).y ) * 0.5 / uDx;
	o = vec4( d, 0.0, 0.0, 1.0 );
}`;
// tState = pressure, tAux = divergence
const JACOBI = /* glsl */`${SIM_HEAD}
void main() {
	vec2 e = vec2( uTexel, 0.0 ); float pc = texture( tState, vUv ).r;
	float pl = mix( texture( tState, vUv - e.xy ).r, pc, texture( tObst, vUv - e.xy ).r ), pr = mix( texture( tState, vUv + e.xy ).r, pc, texture( tObst, vUv + e.xy ).r );
	float pb = mix( texture( tState, vUv - e.yx ).r, pc, texture( tObst, vUv - e.yx ).r ), pt = mix( texture( tState, vUv + e.yx ).r, pc, texture( tObst, vUv + e.yx ).r );
	o = vec4( ( pl + pr + pb + pt - texture( tAux, vUv ).r * uDx * uDx ) * 0.25, 0.0, 0.0, 1.0 );
}`;
// tState = velocity/density, tAux = pressure
const PROJECT = /* glsl */`${SIM_HEAD}
void main() {
	vec2 e = vec2( uTexel, 0.0 ); vec4 s = texture( tState, vUv );
	s.xy -= 0.5 * vec2( texture( tAux, vUv + e.xy ).r - texture( tAux, vUv - e.xy ).r, texture( tAux, vUv + e.yx ).r - texture( tAux, vUv - e.yx ).r ) / uDx;
	s.xy *= 1.0 - texture( tObst, vUv ).r;
	// open borders: the outermost cells follow their inner neighbours' density and keep the wind
	o = s;
}`;
const RESET = /* glsl */`${SIM_HEAD}
void main() { vec2 xz = uCentre + ( vUv - 0.5 ) * 2.0 * uHalf; o = vec4( uWind * 0.8 * ( 1.0 - texture( tObst, vUv ).r ), restField( xz, 0.0 ), 1.0 ); }`;

const march = (steps: number) => /* glsl */`${COMMON}
precision highp sampler2DShadow;
in vec2 vUv; layout( location = 0 ) out vec4 o;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tSim; uniform sampler2D tField; uniform sampler2DShadow tShadow;
uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform vec3 uCamPos; uniform mat4 uShadowMatrix; uniform float uShadowOn;
uniform vec2 uFieldCentre; uniform float uFieldHalf; uniform vec2 uGround; uniform float uSimTexel;
uniform vec3 uMoonDir; uniform vec3 uMoonCol; uniform vec3 uAmbient; uniform float uLamp; uniform float uSigma; uniform float uDepthM; uniform float uMaxDist;
uniform float uHigh; uniform float uHighTop; uniform float uNear; uniform float uNear0; uniform float uNearFloor; uniform float uFar0; uniform float uFar1; uniform float uFlat; uniform int uDebug;
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
	float depth = texture( tDepth, vUv ).r;
	vec4 vp = uInvProj * vec4( vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0 ); vp /= vp.w;
	vec3 world = ( uCamWorld * vec4( vp.xyz, 1.0 ) ).xyz, ray = world - uCamPos;
	float tEnd = length( ray ); vec3 dir = ray / max( tEnd, 1e-4 );
	if ( depth >= 0.99999 ) tEnd = uMaxDist;
	tEnd = min( tEnd, uMaxDist );
	// the stretch of the ray that can hold fog: between the lowest ground and the highest fog top
	float yLo = uGround.x - 0.1, yHi = uGround.y + max( uDepthM * 1.5, uHighTop ), t0 = 0.0, t1 = tEnd;
	if ( abs( dir.y ) > 1e-4 ) { float ta = ( yLo - uCamPos.y ) / dir.y, tb = ( yHi - uCamPos.y ) / dir.y; t0 = max( t0, min( ta, tb ) ); t1 = min( t1, max( ta, tb ) ); }
	else if ( uCamPos.y < yLo || uCamPos.y > yHi ) t1 = -1.0;
	// a ray that ends on the ground only meets fog in its last stretch: start where it is still clear above that ground
	vec2 fe = ( world.xz - uFieldCentre ) / ( 2.0 * uFieldHalf ) + 0.5;
	if ( depth < 0.99999 && dir.y < -1e-3 ) { float gEnd = texture( tField, fe ).a, hEnd = world.y - gEnd; float cover = max( uDepthM * 1.5, uHighTop ); if ( hEnd < cover ) t0 = max( t0, ( gEnd + cover + 0.35 - uCamPos.y ) / dir.y ); }
	vec3 scene = texture( tColor, vUv ).rgb;
	if ( uDebug == 3 ) { vec2 su = ( world.xz - uCentre ) / ( 2.0 * uHalf ) + 0.5; float sd = texture( tSim, su ).z; bool ins = all( greaterThan( su, vec2( 0.0 ) ) ) && all( lessThan( su, vec2( 1.0 ) ) ); o = vec4( ins ? sd : 0.0, restField( world.xz, uTime ), ins ? 0.25 : 0.0, 1.0 ); return; }   // sim (r) vs resting field (g) on the surface hit
	if ( t1 <= t0 ) { o = vec4( scene, 1.0 ); return; }
	float jit = ign( gl_FragCoord.xy ), T = 1.0, mu = dot( dir, uMoonDir ), tauSum = 0.0;
	// near-horizontal rays cross many banks: thin the extinction for them so the patches do not average into a sheet
	float grazing = mix( uFlat, 1.0, smoothstep( 0.03, 0.3, abs( dir.y ) ) );
	// forward scattering towards the moon (Henyey-Greenstein, g = 0.55, side-on = 1)
	float phase = mix( 1.0, 0.36 / pow( 1.3025 - 1.1 * mu, 1.5 ), 0.75 );
	vec3 col = vec3( 0.0 );
	const int N = ${steps};
	for ( int i = 0; i < N; i ++ ) {
		float ua = float( i ) / float( N ), ub = float( i + 1 ) / float( N ), ta = t0 + ( t1 - t0 ) * ua * sqrt( ua ), tb = t0 + ( t1 - t0 ) * ub * sqrt( ub ), tm = mix( ta, tb, 0.3 + 0.4 * jit );
		vec3 p = uCamPos + dir * tm; float ya = uCamPos.y + dir.y * ta, yb = uCamPos.y + dir.y * tb;
		vec2 fu = ( p.xz - uFieldCentre ) / ( 2.0 * uFieldHalf ) + 0.5; vec4 field = texture( tField, fu );
		vec2 su = ( p.xz - uCentre ) / ( 2.0 * uHalf ) + 0.5; float inside = 1.0 - smoothstep( 0.43, 0.5, max( abs( su.x - 0.5 ), abs( su.y - 0.5 ) ) );
		float rest = restField( p.xz, uTime ), dens = rest; vec2 vel = uWind, grad = vec2( 0.0 );
		if ( inside > 0.0 ) {
			vec4 s = texture( tSim, su ); dens = mix( rest, s.z, inside ); vel = mix( uWind, s.xy, inside );
			grad = vec2( texture( tSim, su + vec2( uSimTexel, 0.0 ) ).z - texture( tSim, su - vec2( uSimTexel, 0.0 ) ).z, texture( tSim, su + vec2( 0.0, uSimTexel ) ).z - texture( tSim, su - vec2( 0.0, uSimTexel ) ).z ) * inside;
		}
		dens *= mix( 1.0, 0.0, smoothstep( uFar0, uFar1, tm ) );            // distance haze belongs to the shared height fog
		// the near field stays almost clear (a few thin wisps hugging the ground): no milky sheet over the foreground
		float nearF = mix( uNearFloor, 1.0, smoothstep( uNear0, uNear, tm ) );
		// the upper layer: thin wisps between the graves (up to uHighTop), from the same banks, broken by slow 3D noise
		float g0 = field.a;
		if ( uHigh > 0.0 ) {
			float wl = max( g0 + 0.4, min( ya, yb ) ), wh = min( g0 + uHighTop, max( ya, yb ) );
			if ( wh > wl ) {
				float w3 = vnoise3( vec3( ( p.xz - uWind * uTime * 0.7 ) * 0.11, p.y * 0.35 + uTime * 0.02 ) ), w4 = vnoise3( vec3( p.xz * 0.37 + 9.1 - uWind * uTime * 0.4, p.y * 0.9 ) );
				float hr = ( 0.5 * ( wl + wh ) - g0 ) / uHighTop;
				float wd = smoothstep( 0.45, 0.8, w3 * 0.7 + w4 * 0.3 ) * ( 0.35 + min( dens, 1.0 ) ) * ( 1.0 - smoothstep( 0.1, 0.8, hr ) ) * nearF * ( 1.0 - smoothstep( 30.0, 90.0, tm ) );
				float a2 = 1.0 - exp( -uHigh * uSigma * wd * grazing * ( tb - ta ) * clamp( ( wh - wl ) / max( abs( yb - ya ), 0.02 ), 0.0, 1.0 ) );
				vec3 L2 = uAmbient * 0.9 + uMoonCol * phase * 0.6 + field.rgb * uLamp * 1.6;
				col += T * a2 * L2; T *= 1.0 - a2; tauSum += a2;
			}
		}
		dens *= nearF;
		if ( dens < 0.004 ) continue;
		// column: deeper where the fog is denser, its top lightly modulated by 3D detail carried along by the flow
		float detail = vnoise3( vec3( ( p.xz - vel * 1.2 - uWind * uTime * 0.5 ) * 0.8, p.y * 1.5 + uTime * 0.03 ) ) * 0.65 + vnoise3( vec3( p.xz * 2.1 - uWind * uTime, p.y * 3.0 ) ) * 0.35;
		// banks stand up as mounds with clear ground between them: thin fog has almost no column, dense fog up to 1.5 x depth
		float top = uDepthM * 1.5 * smoothstep( 0.06, 1.1, dens ) * ( 0.7 + 0.6 * detail ) + 0.02, g = field.a;
		dens = dens * smoothstep( 0.08, 0.35, dens );
		float lo = min( ya, yb ), hi = max( ya, yb ), over = clamp( ( min( hi, g + top ) - max( lo, g ) ) / max( hi - lo, 0.02 ), 0.0, 1.0 );
		if ( over <= 0.0 ) continue;
		float ym = clamp( 0.5 * ( max( lo, g ) + min( hi, g + top ) ), g, g + top ), hrel = ( ym - g ) / top;
		float soft = mix( 1.0 - smoothstep( 0.35, 1.0, hrel ), 0.72, clamp( ( hi - lo ) / top, 0.0, 1.0 ) );
		float sigma = uSigma * dens * soft * ( 0.75 + 0.5 * detail ) * grazing, tau = sigma * ( tb - ta ) * over, a = 1.0 - exp( -tau );
		// light: sky ambient, the moon through the fog above (and the shadow map), relief on crests, the practicals
		float above = max( 0.0, g + top - ym ), moon = exp( -uSigma * dens * above * 1.6 );
		if ( uShadowOn > 0.5 ) { vec4 sc = uShadowMatrix * vec4( p.x, ym, p.z, 1.0 ); sc.xyz /= sc.w; if ( sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0 ) moon *= texture( tShadow, vec3( sc.xy, sc.z - 0.0008 ) ); }
		float relief = clamp( 1.0 - dot( grad, uMoonDir.xz ) * 2.2, 0.45, 1.8 );
		vec3 L = uAmbient * ( 0.55 + 0.45 * hrel ) + uMoonCol * moon * phase * relief + field.rgb * uLamp;
		col += T * a * L; T *= 1.0 - a; tauSum += a;
		if ( T < 0.02 ) break;
	}
	if ( uDebug == 1 ) { o = vec4( mix( scene * 0.25, vec3( 1.0, 0.25, 0.1 ), 1.0 - T ), 1.0 ); return; }   // opacity
	if ( uDebug == 2 ) { o = vec4( col * 8.0, 1.0 ); return; }                                             // in-scattered light only
	o = vec4( col + scene * T, 1.0 );
}`;

export function createGroundFog(renderer: THREE.WebGLRenderer, opt: GroundFogOptions): GroundFog {
  const size = opt.size ?? 256, jacobi = opt.jacobi ?? 14, warmup = opt.warmup ?? 240, dx = (2 * opt.half) / size;
  const rt = () => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  let stateA = rt(), stateB = rt(), presA = rt(), presB = rt(); const aux = rt();
  // obstacle mask from the footprints (soft edge of one cell)
  const mask = new Uint8Array(size * size);
  for (const [ox, oz, r] of opt.obstacles) {
    const cx = ((ox - opt.centre[0]) / (2 * opt.half) + 0.5) * size, cz = ((oz - opt.centre[1]) / (2 * opt.half) + 0.5) * size, rr = r / dx;
    for (let j = Math.max(0, Math.floor(cz - rr - 2)); j <= Math.min(size - 1, Math.ceil(cz + rr + 2)); j += 1) for (let i = Math.max(0, Math.floor(cx - rr - 2)); i <= Math.min(size - 1, Math.ceil(cx + rr + 2)); i += 1) {
      const v = Math.max(0, Math.min(1, rr + 0.5 - Math.hypot(i + 0.5 - cx, j + 0.5 - cz))); mask[j * size + i] = Math.max(mask[j * size + i], Math.round(v * 255));
    }
  }
  const obst = new THREE.DataTexture(mask, size, size, THREE.RedFormat, THREE.UnsignedByteType); obst.minFilter = obst.magFilter = THREE.LinearFilter; obst.needsUpdate = true;
  const shared = { uCentre: { value: new THREE.Vector2(opt.centre[0], opt.centre[1]) }, uHalf: { value: opt.half }, uWind: { value: new THREE.Vector2(opt.wind[0], opt.wind[1]) }, uRoad: { value: new THREE.Vector2(opt.road[0], opt.road[1]) }, uTime: { value: 0 }, uBanks: { value: Array.from({ length: 8 }, (_, i) => { const b = opt.banks?.[i]; return b ? new THREE.Vector4(b[0], b[1], b[2], b[3]) : new THREE.Vector4(0, 0, 0, 0); }) } };
  const simU = { ...shared, tState: { value: null as THREE.Texture | null }, tAux: { value: null as THREE.Texture | null }, tObst: { value: obst }, uTexel: { value: 1 / size }, uDx: { value: dx }, uDt: { value: FOG_DT },
    uSplatA: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uSplatB: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uSplatCount: { value: 0 }, uConfine: { value: 5.5 } };
  const mk = (frag: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT, fragmentShader: frag, uniforms: simU, depthTest: false, depthWrite: false, toneMapped: false });
  const mAdvect = mk(ADVECT), mCurl = mk(CURL), mVort = mk(VORT), mDiv = mk(DIVERGENCE), mJacobi = mk(JACOBI), mProject = mk(PROJECT), mReset = mk(RESET);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mAdvect), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  const run = (m: THREE.ShaderMaterial, state: THREE.Texture | null, auxT: THREE.Texture | null, target: THREE.WebGLRenderTarget) => { simU.tState.value = state; simU.tAux.value = auxT; quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, cam); };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD_VERT, fragmentShader: march(opt.steps ?? 20), depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { ...shared, tColor: { value: null }, tDepth: { value: null }, tSim: { value: stateA.texture }, tField: { value: opt.field }, tShadow: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
      uShadowMatrix: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uFieldCentre: { value: new THREE.Vector2(opt.fieldCentre[0], opt.fieldCentre[1]) }, uFieldHalf: { value: opt.fieldHalf }, uGround: { value: new THREE.Vector2(opt.groundMin, opt.groundMax) }, uSimTexel: { value: 1 / size },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonCol: { value: new THREE.Color(0.1, 0.12, 0.16) }, uAmbient: { value: new THREE.Color(0.03, 0.04, 0.055) }, uLamp: { value: 1 }, uSigma: { value: 1.5 }, uDepthM: { value: 0.8 }, uMaxDist: { value: 420 },
      uHigh: { value: 0 }, uHighTop: { value: 2.6 }, uNear: { value: 0.001 }, uNear0: { value: 0 }, uNearFloor: { value: 0 }, uFar0: { value: 45 }, uFar1: { value: 130 }, uFlat: { value: 1 }, uDebug: { value: 0 } } });
  let count = 0; const queue: number[] = [];
  const swapState = () => { const t = stateA; stateA = stateB; stateB = t; };
  const api: GroundFog = {
    material,
    state: () => stateA.texture,
    steps: () => count,
    reset() {
      const prev = renderer.getRenderTarget();
      shared.uTime.value = 0; count = 0; queue.length = 0;
      run(mReset, null, null, stateA);
      for (const p of [presA, presB]) { renderer.setRenderTarget(p); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); }
      renderer.setRenderTarget(prev); material.uniforms.tSim.value = stateA.texture;
    },
    step() {
      const prev = renderer.getRenderTarget();
      shared.uTime.value = count * FOG_DT;
      opt.script?.(count - warmup, api);
      const n = Math.min(8, queue.length / 8); simU.uSplatCount.value = n;
      for (let i = 0; i < n; i += 1) { simU.uSplatA.value[i].set(queue[i * 8], queue[i * 8 + 1], queue[i * 8 + 2], queue[i * 8 + 3]); simU.uSplatB.value[i].set(queue[i * 8 + 4], queue[i * 8 + 5], queue[i * 8 + 6], queue[i * 8 + 7]); }
      queue.splice(0, n * 8);
      run(mAdvect, stateA.texture, null, stateB); swapState();
      run(mCurl, stateA.texture, null, aux);
      run(mVort, stateA.texture, aux.texture, stateB); swapState();
      run(mDiv, stateA.texture, null, aux);
      for (let i = 0; i < jacobi; i += 1) { run(mJacobi, presA.texture, aux.texture, presB); const t = presA; presA = presB; presB = t; }
      run(mProject, stateA.texture, presA.texture, stateB); swapState();
      count += 1; shared.uTime.value = count * FOG_DT;
      renderer.setRenderTarget(prev); material.uniforms.tSim.value = stateA.texture;
    },
    stepTo(seconds) {
      const want = warmup + Math.max(0, Math.round(seconds / FOG_DT));
      if (want < count || count === 0) api.reset();
      while (count < want) api.step();
    },
    splat(position, velocity, radius, carve, deposit) { queue.push(position[0], position[2], radius, 0, velocity[0], velocity[2], carve, deposit); },
    burst(position, strength, radius = 2.4) { queue.push(position[0], position[2], radius, 1, strength, 0, 0, 0); },
    dispose() { for (const t of [stateA, stateB, presA, presB, aux]) t.dispose(); obst.dispose(); for (const m of [mAdvect, mCurl, mVort, mDiv, mJacobi, mProject, mReset, material]) m.dispose(); },
  };
  api.reset();
  return api;
}
