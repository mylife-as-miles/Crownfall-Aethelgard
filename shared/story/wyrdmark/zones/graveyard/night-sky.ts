// SPDX-License-Identifier: MIT
// The graveyard's night sky as GLSL: moon disc with phase, star field, Milky Way band, a moon aureole and a deck of
// broken, moonlit cloud. Drawn by the desktop zone on a dome around the camera and captured once into the
// reflection environment.
//
// Origin: the moon, star-field and galactic-band functions are copied and adapted from Crownfall's My Legacy night
// sky, shared/legacy/aethelgard/environment/world-celestial-shader.ts (WORLD_CELESTIAL_GLSL), which in turn adapts
// Solstice 9d57b5be (MIT, Copyright (c) 2026 SamG-Coder), sky/bodies.wgsl and sky/milky_way.wgsl (see
// LICENSE.solstice.txt beside that file).
// Changes here: fixed night (no day/night visibility uniforms), the moon disc drawn larger and dimmed by cloud,
// stars hidden by cloud. The cloud deck and aureole are new; the cloud lighting follows the idea of the Three.js
// graphics skill pack's volumetric-clouds notes (forward scattering towards the light, bright thin edges, dark
// cores) reduced to a 2D deck, since a ray-marched volume is too slow for the software renderer used for captures.

export const NIGHT_SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position.z = gl_Position.w; }`;

export const NIGHT_SKY_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uStarGain; uniform vec3 cfWorldMoon; uniform vec3 cfWorldSun; uniform float cfMoonIllumination; uniform float cfMoonWashout; uniform vec2 cfStarRotation;
uniform sampler2D uNoise; uniform float uTime; uniform float uCloud; uniform float uMoonGain;
uniform vec3 uBreakDir; uniform float uBreak;
vec3 cfCelestialFrame( vec3 ray ) { float c = cfStarRotation.x, s = cfStarRotation.y; return vec3( c * ray.x + s * ray.z, ray.y, -s * ray.x + c * ray.z ); }
vec3 cfGalacticBand( vec3 c ) {
	vec3 g = vec3( dot( c, vec3( -.0548756, -.8734371, -.4838350 ) ), dot( c, vec3( .4941094, -.4448296, .7469822 ) ), dot( c, vec3( -.8676661, -.1980764, .4559838 ) ) );
	float latitude = asin( clamp( g.z, -1., 1. ) ), longitude = atan( g.y, g.x ), centre = .5 + .5 * cos( longitude );
	float width = .07 + .07 * pow( centre, 4. ), disc = exp( -pow( latitude / width, 2. ) ) * ( .2 + .8 * pow( centre, 2.5 ) );
	float mottling = .65 + .18 * sin( longitude * 18. + g.y * 27. ) + .12 * sin( longitude * 43. - g.x * 19. );
	float lane = .012 + .018 * sin( longitude * 8. );
	float dust = exp( -pow( ( latitude - lane ) / .018, 2. ) ) * ( .45 + .2 * sin( longitude * 23. ) );
	float bulge = exp( -pow( longitude / .30, 2. ) - pow( latitude / .20, 2. ) );
	return mix( vec3( .58, .69, .9 ), vec3( .95, .79, .59 ), pow( centre, 3. ) ) * ( disc * mottling + bulge * .45 ) * ( 1. - clamp( dust, 0., .85 ) );
}
float cfStarHash( vec2 p, float face ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) + face * 71.3 ) * 43758.5453 ); }
vec3 cfStarField( vec3 c, float band ) {
	vec3 a = abs( c ); vec2 uv; float face;
	if ( a.x > a.y && a.x > a.z ) { uv = c.zy / a.x; face = c.x > 0. ? 1. : 2.; }
	else if ( a.y > a.z ) { uv = c.xz / a.y; face = c.y > 0. ? 3. : 4.; }
	else { uv = c.xy / a.z; face = c.z > 0. ? 5. : 6.; }
	vec2 grid = uv * 145., base = floor( grid - .5 ); float radius = clamp( length( fwidth( grid ) ) * .5, .055, .32 );
	vec3 colour = vec3( 0. );
	for ( int i = 0; i < 4; i ++ ) {
		vec2 cell = base + vec2( float( i - 2 * ( i / 2 ) ), float( i / 2 ) ); float h = cfStarHash( cell, face );
		if ( h < 1. - mix( .006, .016, band ) ) continue;
		vec2 centre = .25 + .5 * vec2( fract( h * 97.31 ), fract( h * 63.17 ) ), q = grid - cell - centre;
		float spot = exp( -dot( q, q ) / ( radius * radius ) );
		colour += mix( vec3( .72, .83, 1. ), vec3( 1., .87, .68 ), fract( h * 41.63 ) ) * spot * ( .22 + .78 * fract( h * 83.29 ) );
	}
	return colour;
}
vec4 cfMoonBody( vec3 ray ) {
	float toward = dot( ray, cfWorldMoon ); if ( toward < .9990 ) return vec4( 0. );
	vec3 axis = abs( cfWorldMoon.y ) > .98 ? vec3( 1., 0., 0. ) : vec3( 0., 1., 0. );
	vec3 east = normalize( cross( axis, cfWorldMoon ) ), north = cross( cfWorldMoon, east );
	// 2.1 degree diameter: larger than life, as a long lens would draw it over a skyline
	vec2 q = vec2( dot( ray, east ), dot( ray, north ) ) / .0185; float r2 = dot( q, q ), aa = max( fwidth( r2 ), .015 ), alpha = 1. - smoothstep( 1. - aa, 1. + aa, r2 );
	float z = sqrt( max( 0., 1. - r2 ) ); vec3 normal = east * q.x + north * q.y - cfWorldMoon * z;
	float mu = max( dot( normal, cfWorldSun ), 0. ), regolith = 2. * mu / max( mu + z, .0001 );
	float seas = .72 + .10 * sin( q.x * 9. + q.y * 4. ) * sin( q.y * 11. - q.x * 3. ) - .16 * texture2D( uNoise, q * .11 + .3 ).r;
	float earthshine = .018 * pow( 1. - cfMoonIllumination, 2. );
	return vec4( vec3( .62, .69, .80 ) * seas * ( regolith + earthshine ), alpha );
}
float cloudField( vec2 p ) {
	vec2 w = texture2D( uNoise, p * 0.09 ).rg - 0.5;
	return texture2D( uNoise, p * 0.17 + w * 0.42 ).r * 0.58 + texture2D( uNoise, p * 0.53 + w * 0.3 + 0.37 ).g * 0.29 + texture2D( uNoise, p * 1.7 + 0.11 ).b * 0.13;
}
void main() {
	vec3 d = normalize( vDir );
	float up = max( d.y, 0.0 ), mu = max( dot( d, cfWorldMoon ), 0.0 );
	// clear night air: deep blue overhead, paler at the horizon, an aureole round the moon
	vec3 sky = mix( vec3( 0.022, 0.03, 0.048 ), vec3( 0.0055, 0.009, 0.02 ), pow( up, 0.45 ) );
	sky += vec3( 0.5, 0.62, 0.82 ) * ( 0.03 * pow( mu, 5.0 ) + 0.16 * pow( mu, 70.0 ) + 0.5 * pow( mu, 900.0 ) );
	vec3 c = cfCelestialFrame( d ), galaxy = cfGalacticBand( c );
	float horizon = smoothstep( 0.015, 0.2, d.y ), band = clamp( max( galaxy.r, max( galaxy.g, galaxy.b ) ), 0.0, 1.0 );
	vec3 stars = cfStarField( c, band ) * 0.75 * ( 1.0 - 0.65 * cfMoonWashout ) + galaxy * 0.075 * ( 1.0 - 0.8 * cfMoonWashout );
	vec4 moon = cfMoonBody( d );
	// moonlit break in the cloud (uBreak): a ragged clear gap round uBreakDir with heavier cloud masses about it whose
	// edges catch silver light, and denser stars in the gap. No disc in it: the moon itself stays where the key is.
	float bd = dot( d, uBreakDir ), bn = texture2D( uNoise, d.xz / ( d.y + 0.3 ) * 0.6 + 0.17 ).g - 0.5;
	float gap = uBreak * smoothstep( 0.955, 0.985, bd + bn * 0.06 ), ring = uBreak * smoothstep( 0.8, 0.95, bd + bn * 0.1 ) * ( 1.0 - gap );
	sky += vec3( 0.42, 0.52, 0.7 ) * ( 0.03 * gap + 0.01 * ring );
	stars *= 1.0 + 1.4 * gap; band = max( band, 0.8 * gap );
	// broken cloud: a deck projected from the view ray, drifting very slowly on the clock
	vec2 cp = d.xz / ( d.y + 0.18 ) + vec2( uTime * 0.0025, uTime * 0.0011 );
	float cl = uCloud + ring * 1.6, n = cloudField( cp ), cover = smoothstep( 0.5 - cl * 0.12, 0.72 - cl * 0.12, n ) * smoothstep( -0.03, 0.1, d.y ) * ( 1.0 - gap ), core = smoothstep( 0.6, 0.9, n );
	float rim = smoothstep( 0.5 - cl * 0.12, 0.6 - cl * 0.12, n ) * ( 1.0 - smoothstep( 0.62 - cl * 0.12, 0.8 - cl * 0.12, n ) );
	float fwd = 0.05 + 0.45 * pow( mu, 3.0 ) + 2.2 * pow( mu, 30.0 );
	vec3 cloud = vec3( 0.014, 0.019, 0.03 ) * ( 0.7 + 0.6 * up ) + vec3( 0.56, 0.68, 0.88 ) * fwd * mix( 1.0, 0.16, core ) * 0.2;
	// the masses round the break are moonlit (grey-silver bodies, brighter thin edges), not dark against the sky
	cloud += vec3( 0.36, 0.43, 0.56 ) * ring * mix( 0.075, 0.03, core ) + vec3( 0.62, 0.72, 0.88 ) * rim * ( ring + gap * 0.5 ) * 0.22;
	vec3 col = sky + stars * uStarGain * horizon * ( 1.0 - moon.a );
	col = mix( col, moon.rgb * uMoonGain, moon.a );
	col = mix( col, cloud + moon.rgb * uMoonGain * moon.a * 0.3 * ( 1.0 - core ), cover );
	// below the horizon: dark wet earth (matters only to the reflection environment)
	col = mix( vec3( 0.004, 0.0045, 0.005 ), col, smoothstep( -0.06, 0.0, d.y ) );
	gl_FragColor = vec4( col, 1.0 );
}`;
