// SPDX-License-Identifier: MIT
// The cathedral's stone (cathedral flag `stone`): coursed cool-grey limestone drawn in the shader over the scanned
// sets, which then supply only fine grain. One world-space field owns every channel (the "stable coordinate domain"
// rule of the procedural-fields skill, Threejs-Awesome-Graphics-Agent-Skills, MIT): courses and block joints on walls
// and piers, drums on shafts and trim, staggered flagstones on floors; each block has its own tone, chipped arrises,
// spalls broken out at its edges and the odd crack, all with real relief (a height field turned into a bump in the
// shader, faded with distance so it never shimmers). Soot climbs above every wall and pier sconce, and the baked light
// on vertical stone is redistributed into pools round those sconces (it falls off upward instead of an even wash).
// The flat east wall is darkened outside the rose's recess so only the rose glows.

import * as THREE from "three";
import type { MaterialContext } from "./materials";
import type { SurfaceSpec } from "../../../../shared/story/wyrdmark";

export type LimeKind = "ashlar" | "trim" | "deep" | "flag";

const MAX_SRC = 96;
/** Shared by every limestone material: the sconce flames (xyz, weight) and their count. */
export const LIME = {
  uLimeSrc: { value: Array.from({ length: MAX_SRC }, () => new THREE.Vector4(0, -100, 0, 0)) },
  uLimeCount: { value: 0 },
};

/** Collect the flames that light the stone in pools: sconces on the piers and walls (height 2.5..9.5 m: above that the piers fall into shadow, beside a pier or
 *  a wall), merged per sconce. Call once after the world is built. */
export function setLimeSources(candles: readonly { x: number; y: number; z: number; sector: string }[]): number {
  const groups: { x: number; y: number; z: number; n: number }[] = [];
  for (const c of candles) {
    if (c.sector !== "nave" || c.y < 2.5 || c.y > 9.5 || Math.abs(c.z) < 13.5) continue;
    const g = groups.find((q) => Math.abs(q.x - c.x) < 0.7 && Math.abs(q.y - c.y) < 0.5 && Math.abs(q.z - c.z) < 0.7);
    if (g) { g.x = (g.x * g.n + c.x) / (g.n + 1); g.z = (g.z * g.n + c.z) / (g.n + 1); g.n += 1; } else groups.push({ x: c.x, y: c.y, z: c.z, n: 1 });
  }
  groups.sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);
  const n = Math.min(MAX_SRC, groups.length);
  for (let i = 0; i < MAX_SRC; i += 1) {
    const g = groups[i];
    LIME.uLimeSrc.value[i].set(g?.x ?? 0, g?.y ?? -100, g?.z ?? 0, g ? Math.min(1.6, 0.7 + 0.3 * g.n) : 0);
  }
  LIME.uLimeCount.value = n;
  return groups.length;
}

// per kind: course height, block length range (x course height), joint half-width, linear albedo, cool/warm cast, detail weight
const KINDS: Record<LimeKind, { course: number; len: [number, number]; joint: number; albedo: number; detail: number; relief: number }> = {
  ashlar: { course: 0.52, len: [1.3, 2.6], joint: 0.007, albedo: 0.08, detail: 0.55, relief: 1 },
  trim: { course: 0.66, len: [3.5, 7.0], joint: 0.004, albedo: 0.072, detail: 0.7, relief: 0.8 },
  deep: { course: 0.5, len: [1.4, 2.4], joint: 0.008, albedo: 0.045, detail: 0.6, relief: 1 },
  flag: { course: 0.95, len: [1.0, 1.6], joint: 0.006, albedo: 0.06, detail: 0.6, relief: 0.7 },
};

const DECL = /* glsl */`
uniform vec4 uLimeSrc[${MAX_SRC}]; uniform int uLimeCount;
float lH, lCav, lLight, lDust;
float lHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
`;

const albedo = (k: LimeKind): string => {
  const s = KINDS[k];
  const f = (v: number) => v.toFixed(4);
  return /* glsl */`
{
	vec3 lWn = normalize( cross( dFdx( vWy ), dFdy( vWy ) ) ), lAn = abs( lWn );
	bool lFlat = lAn.y > 0.72;
	float lCourse = ${f(s.course)};
	vec2 lQ = lFlat ? vWy.xz * vec2( 1.0, 1.25 ) : vec2( lAn.x > lAn.z ? vWy.z : vWy.x, vWy.y );
	${k === "flag" ? "" : "if ( lFlat ) lCourse = 0.8;"}
	float lRow = floor( lQ.y / lCourse );
	float lLen = lCourse * mix( ${f(s.len[0])}, ${f(s.len[1])}, lHash( vec2( lRow, 7.1 ) ) );
	float lU = lQ.x / lLen + lHash( vec2( lRow, 3.3 ) );
	vec2 lCell = vec2( floor( lU ), lRow );
	vec2 lF = vec2( fract( lU ) * lLen, fract( lQ.y / lCourse ) * lCourse ), lE = min( lF, vec2( lLen, lCourse ) - lF );
	float lB = lHash( lCell + vec2( 0.37 * lRow, 1.7 ) );
	float lChip = ( texture2D( uNoise, lQ * 0.83 + lB ).g - 0.5 ) * 0.03;
	float lDj = min( lE.x, lE.y ) + lChip;
	float lFw = max( fwidth( lDj ), 1e-4 );
	float lJoint = 1.0 - smoothstep( ${f(s.joint)}, ${f(s.joint)} + 0.006 + lFw * 1.5, lDj );
	float lArris = 1.0 - smoothstep( 0.0, 0.06, lDj );
	float lCn = texture2D( uNoise, lQ * 0.083 + lB * 0.21 ).b;
	float lCrack = ( 1.0 - smoothstep( 0.0, 0.011 + fwidth( lCn ) * 1.2, abs( lCn - 0.5 ) ) ) * smoothstep( 0.5, 0.64, texture2D( uNoise, lQ * 0.031 + 0.3 ).a );
	float lSp = smoothstep( 0.6, 0.67, texture2D( uNoise, lQ * 0.37 + lB * 3.1 ).r ) * ( 1.0 - smoothstep( 0.05, 0.26, lDj ) );
	float lFade = 1.0 - smoothstep( 0.02, 0.07, lFw );
	lH = ( -0.012 * lJoint - 0.006 * lArris * lArris - 0.025 * lSp - 0.005 * lCrack + ( texture2D( uNoise, lQ * 1.9 ).r - 0.5 ) * 0.003 ) * lFade * ${f(s.relief)};
	lCav = max( lJoint, lCrack );
	// pools of sconce light and the soot above each flame
	float lPool = 0.0, lSoot = 0.0;
	for ( int i = 0; i < ${MAX_SRC}; i ++ ) {
		if ( i >= uLimeCount ) break;
		vec4 s = uLimeSrc[ i ]; vec3 d = vWy - s.xyz; float r2 = dot( d, d );
		if ( r2 > 90.0 ) continue;
		lPool += s.w / ( 1.0 + r2 * 1.5 );
		float h2 = r2 - d.y * d.y;
		lSoot += s.w * exp( -h2 * ( 3.0 - min( d.y, 2.0 ) ) ) * smoothstep( -0.05, 0.35, d.y ) * ( 1.0 - smoothstep( 0.4, 3.2, d.y ) );
	}
	lLight = 1.0;
	if ( !lFlat && vWy.y > -0.6 ) {
		float lNear = 1.0 - smoothstep( 0.6, 4.2, vWy.y );
		float lUp = smoothstep( 17.0, 25.0, vWy.y );
		lLight = mix( max( lNear, clamp( 0.34 + 1.7 * lPool, 0.34, 2.4 ) ), 1.0, lUp );
	}
	// the flat east wall: only the rose and the orders of its recess catch light
	if ( vWy.x > 50.5 && vWy.y > 15.5 ) lLight *= mix( mix( 0.3, 1.0, smoothstep( 34.0, 42.0, vWy.y ) ), 1.0, smoothstep( 10.0, 7.2, length( vec2( vWy.y - 24.0, vWy.z ) ) ) );
	// albedo: grain from the scan, per-block tone, mortar, cracks, spalls, soot, damp streaks
	float lDet = 1.0;
	#ifdef USE_MAP
	float lLum = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
	lDet = mix( 1.0, clamp( lLum / 0.062, 0.35, 1.9 ), ${f(s.detail)} );     // 0.062: mean linear luminance of the plastered scan
	#endif
	float lBig = texture2D( uNoise, vWy.xz * 0.019 + vWy.y * 0.011 ).r;
	vec3 lCol = vec3( ${f(s.albedo)} ) * vec3( 0.96, 0.985, 1.03 ) * lDet * mix( 0.82, 1.16, lB ) * mix( 0.72, 1.12, lBig );
	lCol *= mix( vec3( 1.0 ), vec3( 1.04, 1.0, 0.94 ), step( 0.78, lHash( lCell + 9.3 ) ) );
	lCol *= 1.0 - mix( 0.25, 0.45, lB ) * lJoint - 0.6 * lCrack;
	lCol = mix( lCol, lCol * 1.2 + 0.004, lSp );
	float lStreak = smoothstep( 0.5, 0.85, texture2D( uNoise, vec2( lQ.x * 0.45, lQ.y * 0.035 ) ).g ) * ( lFlat ? 0.0 : 1.0 );
	lCol *= 1.0 - 0.38 * lStreak;
	lCol *= 1.0 - 0.72 * clamp( lSoot, 0.0, 1.0 );
	lDust = 0.0;
	${k === "flag" ? `
	// worn flagstones: dust settles away from the walked lines and in the joints
	lDust = smoothstep( 0.45, 0.8, texture2D( uNoise, vWy.xz * 0.07 ).a ) * 0.7 + lJoint * 0.3;
	lCol = mix( lCol, vec3( 0.075, 0.073, 0.07 ), lDust * 0.45 );` : ""}
	diffuseColor.rgb = lCol;
}
`;
};

const ROUGH = /* glsl */`
roughnessFactor = clamp( mix( roughnessFactor, 0.95, max( lCav * 0.8, lDust * 0.6 ) ), 0.04, 1.0 );
`;
// height field to normal (Mikkelsen's surface-gradient bump, the same maths as three's bumpmap chunk)
const BUMP = /* glsl */`
{
	vec3 lPx = dFdx( -vViewPosition ), lPy = dFdy( -vViewPosition );
	float lHx = dFdx( lH ), lHy = dFdy( lH );
	vec3 lR1 = cross( lPy, normal ), lR2 = cross( normal, lPx );
	float lDet = dot( lPx, lR1 );
	vec3 lGrad = sign( lDet ) * ( lHx * lR1 + lHy * lR2 );
	normal = normalize( abs( lDet ) * normal - lGrad );
}
`;

/** Edit a bake-lit standard shader into limestone of the given kind. */
export function limePatch(shader: THREE.WebGLProgramParametersWithUniforms, kind: LimeKind): void {
  Object.assign(shader.uniforms, LIME);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>${DECL}`)
    .replace("// wyrdmark:albedo", `// wyrdmark:albedo\n${albedo(kind)}`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>${ROUGH}`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>${BUMP}`)
    .replace("irradiance += ( gF + uGiAmbient ) * PI;", "gF = mix( gF, vec3( dot( gF, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.3 );\nirradiance += ( gF * lLight + uGiAmbient ) * PI;");
}

/** The surface spec for limestone of `kind`: the plastered scan for grain (no painted courses of its own), grey. */
export function limeSpec(spec: SurfaceSpec, kind: LimeKind): SurfaceSpec {
  return { ...spec, set: "shared/tex/plastered_stone_wall", tile: kind === "trim" ? 2.2 : 2.8, arm: true, tint: [1, 1, 1], sat: 0, vary: 0.12, normal: 0.8 };
}

/** A limestone material from the factory context (interior family only; callers check). */
export function limeMaterial(ctx: MaterialContext, kind: LimeKind, more?: (shader: THREE.WebGLProgramParametersWithUniforms) => void, key = ""): THREE.Material {
  return ctx.standard(limeSpec(ctx.spec, kind), { key: `lime-${kind}${key}`, onCompile: (shader) => { limePatch(shader, kind); more?.(shader); } });
}
