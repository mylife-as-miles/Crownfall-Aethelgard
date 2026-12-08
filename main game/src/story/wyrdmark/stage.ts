// SPDX-License-Identifier: MIT
// The Wyrdmark stage: builds the zones into one world, applies the baked light, and renders it through one
// HDR pipeline (scene -> contact AO, height fog, local fog volumes -> bloom -> filmic grade). The render loop
// allocates nothing per frame. Zones plug in through shared/story/wyrdmark (geometry, lights, fog volumes,
// surfaces, looks) and ./zone-hooks (custom materials, per-frame updates), never by editing this file.

import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { FLANK_Z, NAVE, SECTORS, UNDER, buildWyrdmark, wyrdmarkBakeFile, wyrdmarkCameras, wyrdmarkLook, wyrdmarkModels } from "../../../../shared/story/wyrdmark";
import type { Assembled, CameraSpec, Family, Look, Sector } from "../../../../shared/story/wyrdmark";
import { publicUrl } from "../../public-url";
import { ASSET_ROOT, GI, createMaterials } from "./materials";
import type { MaterialLibrary } from "./materials";
import { DESKTOP_ZONES, zoneMaterialFactories } from "./zone-hooks";
import type { ZonePass, ZonePassContext } from "./zone-hooks";

export type StageQuality = "low" | "medium" | "high";

const MAX_FOG_VOLUMES = 8;

const FULLSCREEN_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

const FOG_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform mat4 uInvProj; uniform mat4 uInvView; uniform vec3 uCamPos; uniform vec2 uProj; uniform float uAspect;
uniform vec3 uFogColor; uniform float uFogDensity; uniform float uFogHeight; uniform float uFogBase; uniform float uMaxDist;
uniform float uAo; uniform float uAoRadius;
uniform sampler2D tShafts; uniform float uKeyScatter;
uniform vec4 uVolPos[ 8 ]; uniform vec3 uVolRad[ 8 ]; uniform vec3 uVolCol[ 8 ]; uniform int uVolCount;
vec3 viewAt( vec2 uv ) { float d = texture2D( tDepth, uv ).r; vec4 v = uInvProj * vec4( uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 ); return v.xyz / v.w; }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
	vec3 c = texture2D( tColor, vUv ).rgb;
	// a NaN or half-float overflow in one pixel (a degenerate normal, a light sample right on a vertex) would smear into a
	// coloured blob through the bloom: drop NaN, cap the rest well above any real highlight
	c = any( isnan( c ) ) ? vec3( 0.0 ) : min( c, vec3( 200.0 ) );
	float d = texture2D( tDepth, vUv ).r;
	vec3 view = viewAt( vUv );
	vec3 world = ( uInvView * vec4( view, 1.0 ) ).xyz;
	// contact AO: all light is baked ambient, so occlusion of small things on big things is added on screen
	if ( uAo > 0.0 && d < 0.99999 ) {
		vec3 n = normalize( cross( dFdx( view ), dFdy( view ) ) );
		float rUv = uAoRadius * uProj.y * 0.5 / max( 0.1, -view.z ), occ = 0.0, rot = ign( gl_FragCoord.xy ) * 6.2831853;
		for ( int i = 0; i < 10; i ++ ) {
			float a = float( i ) * 2.39996 + rot, r = sqrt( ( float( i ) + 0.5 ) / 10.0 ) * rUv;
			vec3 v = viewAt( vUv + vec2( cos( a ) / uAspect, sin( a ) ) * r ) - view; float l = length( v );
			occ += max( 0.0, dot( n, v ) / max( l, 1e-4 ) - 0.12 ) / ( 1.0 + l * l / ( uAoRadius * uAoRadius ) );
		}
		float ao = clamp( 1.0 - uAo * occ * 0.22, 0.0, 1.0 ), lum = dot( c, vec3( 0.3333 ) );
		c *= mix( ao, 1.0, smoothstep( 1.0, 8.0, lum * 8.0 ) );
	}
	vec3 ray = world - uCamPos; float dist = length( ray ); vec3 dir = ray / max( dist, 1e-4 );
	if ( d >= 0.99999 ) dist = uMaxDist;
	dist = min( dist, uMaxDist );
	// exponential height fog, integrated analytically along the ray
	float k = 1.0 / uFogHeight, h0 = ( uCamPos.y - uFogBase ) * k, dy = dir.y * k * dist;
	float integral = abs( dy ) < 1e-4 ? exp( -h0 ) * dist : exp( -h0 ) * ( 1.0 - exp( -dy ) ) / ( dir.y * k );
	float fog = 1.0 - exp( -uFogDensity * max( integral, 0.0 ) );
	c = mix( c, uFogColor, clamp( fog, 0.0, 1.0 ) );
	// volumetric shafts of the key light, marched at half resolution and blurred (SHAFT_FRAG)
	if ( uKeyScatter > 0.0 ) c += texture2D( tShafts, vUv ).rgb;
	// local fog volumes: soft ellipsoids of extra density registered by the zones
	float tau = 0.0; vec3 tcol = vec3( 0.0 );
	for ( int i = 0; i < 8; i ++ ) {
		if ( i >= uVolCount ) break;
		vec3 o = ( uCamPos - uVolPos[ i ].xyz ) / uVolRad[ i ], dd = dir / uVolRad[ i ];
		float A = dot( dd, dd ), B = dot( o, dd ), C = dot( o, o ) - 1.0, disc = B * B - A * C;
		if ( disc <= 0.0 ) continue;
		float sq = sqrt( disc ), t0 = max( ( -B - sq ) / A, 0.0 ), t1 = min( ( -B + sq ) / A, dist );
		if ( t1 <= t0 ) continue;
		vec3 mid = o + dd * ( 0.5 * ( t0 + t1 ) );
		float t = uVolPos[ i ].w * ( t1 - t0 ) * max( 0.0, 1.0 - dot( mid, mid ) );
		tau += t; tcol += uVolCol[ i ] * t;
	}
	if ( tau > 0.0 ) c = mix( c, tcol / tau, 1.0 - exp( -tau ) );
	gl_FragColor = vec4( c, 1.0 );
}`;

// In-scatter of the key light along the view ray, through its shadow map: shafts shaped by tracery and piers.
const SHAFT_FRAG = /* glsl */`
precision highp float;
precision highp sampler2DShadow;
#ifndef SHAFT_STEPS
#define SHAFT_STEPS 40
#endif
varying vec2 vUv;
uniform sampler2D tDepth; uniform mat4 uInvProj; uniform mat4 uInvView; uniform vec3 uCamPos;
uniform sampler2DShadow tKeyShadow; uniform mat4 uKeyMatrix; uniform vec3 uKeyColor; uniform vec3 uKeyDir; uniform float uKeyScatter; uniform sampler2D uNoise;
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
	float d = texture2D( tDepth, vUv ).r;
	vec4 v = uInvProj * vec4( vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 ); v /= v.w;
	vec3 ray = ( uInvView * v ).xyz - uCamPos; float dist = length( ray ); vec3 dir = ray / max( dist, 1e-4 );
	float span = min( dist, 130.0 ), stepLen = span / float( SHAFT_STEPS ), acc = 0.0, j = ign( gl_FragCoord.xy );
	for ( int i = 0; i < SHAFT_STEPS; i ++ ) {
		vec3 p = uCamPos + dir * ( ( float( i ) + j ) * stepLen );
		vec4 sc = uKeyMatrix * vec4( p, 1.0 ); sc.xyz /= sc.w;
		if ( sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0 ) acc += texture( tKeyShadow, vec3( sc.xy, sc.z - 0.0006 ) ) * ( 0.75 + 0.5 * texture2D( uNoise, p.xz * 0.02 + p.y * 0.015 ).r );
	}
	float cosT = dot( dir, uKeyDir ), g = 0.5, phase = ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * cosT, 1.5 );
	gl_FragColor = vec4( uKeyColor * ( uKeyScatter * acc * stepLen * phase ), 1.0 );
}`;
const DOWN_FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uTexel;
void main() {
	vec3 c = texture2D( tColor, vUv + uTexel * vec2( -1.0, -1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb;
	gl_FragColor = vec4( min( c * 0.25, vec3( 64.0 ) ), 1.0 );
}`;
const UP_FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform sampler2D tAdd; uniform vec2 uTexel; uniform float uSpread;
void main() {
	vec3 c = texture2D( tColor, vUv + uTexel * vec2( -1.0, 0.0 ) ).rgb * 2.0 + texture2D( tColor, vUv + uTexel * vec2( 1.0, 0.0 ) ).rgb * 2.0 + texture2D( tColor, vUv + uTexel * vec2( 0.0, -1.0 ) ).rgb * 2.0 + texture2D( tColor, vUv + uTexel * vec2( 0.0, 1.0 ) ).rgb * 2.0
		+ texture2D( tColor, vUv + uTexel * vec2( -1.0, -1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb + texture2D( tColor, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb + texture2D( tColor, vUv ).rgb * 4.0;
	gl_FragColor = vec4( c / 16.0 * uSpread + texture2D( tAdd, vUv ).rgb, 1.0 );
}`;
const GRADE_FRAG = /* glsl */`
precision highp float; varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tBloom;
uniform float uExposure; uniform float uBloom; uniform float uSat; uniform float uContrast; uniform vec3 uTint; uniform float uVignette; uniform float uGrain; uniform float uSeed;
vec3 filmic( vec3 x ) { // ACES fit (Narkowicz) on a hue-preserving mix
	vec3 a = clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 );
	float l = dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ), tl = clamp( ( l * ( 2.51 * l + 0.03 ) ) / ( l * ( 2.43 * l + 0.59 ) + 0.14 ), 0.0, 1.0 );
	vec3 b = x * ( tl / max( l, 1e-5 ) );
	return mix( a, clamp( b, 0.0, 1.0 ), 0.35 );
}
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) + uSeed ) * 43758.5453 ); }
void main() {
	vec3 c = texture2D( tColor, vUv ).rgb, b = texture2D( tBloom, vUv ).rgb;
	c = mix( c, b, uBloom ) * uExposure * uTint;
	vec2 q = vUv - 0.5; c *= 1.0 - uVignette * smoothstep( 0.25, 0.95, dot( q, q ) * 2.2 );
	c = filmic( c );
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( l ), c, uSat );
	c = clamp( ( c - 0.5 ) * uContrast + 0.5, 0.0, 1.0 );
	c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
	c += ( hash( gl_FragCoord.xy ) - 0.5 ) * uGrain;
	gl_FragColor = vec4( c, 1.0 );
}`;
function pass(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

/** Fetch the model packs the selected zones list, ready to pass to the stage. */
export async function loadWyrdmarkModels(zones?: readonly string[]): Promise<Record<string, ArrayBuffer>> {
  const out: Record<string, ArrayBuffer> = {};
  await Promise.all(wyrdmarkModels(zones).map(async (path) => { const r = await fetch(publicUrl(`${ASSET_ROOT}/${path}`)); if (!r.ok) throw new Error(`wyrdmark: model ${path} did not load (${r.status})`); out[path] = await r.arrayBuffer(); }));
  return out;
}

export interface StageInfo { triangles: number; calls: number; textures: number; geometries: number; textureBytes: number; bake: string; width: number; height: number }

export class WyrdmarkStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.12, 1800);
  readonly built: Assembled;
  readonly ready: Promise<void>;
  bakeState = "none";
  private readonly mats: MaterialLibrary;
  private sceneTarget!: THREE.WebGLRenderTarget;
  private fogTarget!: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private ups: THREE.WebGLRenderTarget[] = [];
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly fogPass = pass(FOG_FRAG, { tColor: { value: null }, tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uProj: { value: new THREE.Vector2() }, uAspect: { value: 1 },
    uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0 }, uFogHeight: { value: 10 }, uFogBase: { value: 0 }, uMaxDist: { value: 900 }, uAo: { value: 0.8 }, uAoRadius: { value: 0.7 },
    tShafts: { value: null }, uKeyScatter: { value: 0 },
    uVolPos: { value: Array.from({ length: MAX_FOG_VOLUMES }, () => new THREE.Vector4()) }, uVolRad: { value: Array.from({ length: MAX_FOG_VOLUMES }, () => new THREE.Vector3(1, 1, 1)) }, uVolCol: { value: Array.from({ length: MAX_FOG_VOLUMES }, () => new THREE.Vector3()) }, uVolCount: { value: 0 } });
  private readonly shaftPass = pass(SHAFT_FRAG, { tDepth: { value: null }, uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() },
    tKeyShadow: { value: null }, uKeyMatrix: { value: new THREE.Matrix4() }, uKeyColor: { value: new THREE.Color() }, uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyScatter: { value: 0 }, uNoise: GI.uNoise });
  private shaftTarget!: THREE.WebGLRenderTarget;
  private shaftBlur!: THREE.WebGLRenderTarget;
  private readonly downPass = pass(DOWN_FRAG, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly upPass = pass(UP_FRAG, { tColor: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uSpread: { value: 1 } });
  private readonly gradePass = pass(GRADE_FRAG, { tColor: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.05 }, uSat: { value: 1 }, uContrast: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uVignette: { value: 0.3 }, uGrain: { value: 0.012 }, uSeed: { value: 0 } });
  private readonly keys: Partial<Record<Family, THREE.DirectionalLight>> = {};
  private shadowFamily: Family | null = null;
  private zonePasses: ZonePass[] = [];
  private zoneTargets: THREE.WebGLRenderTarget[] = [];
  private zoneCtx: ZonePassContext | null = null;
  private lastTime = 0;
  private sky: THREE.Texture | null = null;
  private backdrop: THREE.Texture | null = null;
  private drawSectors: readonly Sector[] | null = null;
  private family: Family = "interior";
  private samples: number;
  private width = 2; private height = 2;
  private readonly looks: Record<Family, Look>;
  readonly cameras: readonly CameraSpec[];
  /** Multiplies the look's exposure (for bracketing while tuning). */
  exposureScale = 1;
  readonly quality: StageQuality;

  /** `zones` limits the build to some zone ids, so a zone can be loaded alone. `models` comes from loadWyrdmarkModels. */
  constructor(canvas: HTMLCanvasElement, quality: StageQuality = "high", readonly zones?: readonly string[], models: Readonly<Record<string, ArrayBuffer>> = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    this.quality = quality;
    this.samples = quality === "high" ? 4 : quality === "medium" ? 2 : 0;
    this.shaftPass.defines = { SHAFT_STEPS: quality === "high" ? 64 : quality === "medium" ? 40 : 24 };
    this.mats = createMaterials(this.renderer, zoneMaterialFactories());
    this.built = buildWyrdmark(this.mats.materialFor, zones, models);
    this.looks = { interior: { ...wyrdmarkLook("interior") }, exterior: { ...wyrdmarkLook("exterior") } };
    this.cameras = wyrdmarkCameras(zones);
    this.scene.add(this.built.root);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.shadowMap.autoUpdate = false;
    for (const family of ["interior", "exterior"] as const) {
      const k = this.looks[family].key;
      if (!k) continue;
      const light = new THREE.DirectionalLight(new THREE.Color(k.color[0], k.color[1], k.color[2]), 1);
      light.name = `wyrdmark.key.${family}`;
      light.position.set(k.from[0], k.from[1], k.from[2]); light.target.position.set(k.to[0], k.to[1], k.to[2]);
      light.castShadow = true; light.shadow.mapSize.set(k.mapSize ?? 4096, k.mapSize ?? 4096);
      const cam = light.shadow.camera; cam.left = -k.halfWidth; cam.right = k.halfWidth; cam.top = k.halfHeight; cam.bottom = -k.halfHeight; cam.near = k.near; cam.far = k.far; cam.updateProjectionMatrix();
      light.shadow.bias = -0.0004; light.shadow.normalBias = 0.06;
      this.scene.add(light, light.target); this.keys[family] = light;
    }
    this.built.root.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh && (mesh.material as THREE.Material).type === "MeshStandardMaterial") { mesh.castShadow = mesh.userData.castShadow !== false; mesh.receiveShadow = true; } });
    this.placeholderLight();
    this.scene.background = new THREE.Color(0.0, 0.0, 0.0);
    this.resize(canvas.width || 1280, canvas.height || 720);
    if (this.cameras.length) this.setCamera(this.cameras[0].name);
    this.ready = this.load();
  }

  private async load(): Promise<void> {
    const skySpec = this.looks.exterior.sky;
    const hdr = !skySpec ? Promise.resolve() : new HDRLoader().loadAsync(publicUrl(`${ASSET_ROOT}/${skySpec.hdr}`)).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; this.sky = t; }).catch(() => undefined);
    const backdropPath = skySpec?.backdrop;
    const backdrop = !backdropPath ? Promise.resolve() : (backdropPath.endsWith(".hdr") ? new HDRLoader().loadAsync(publicUrl(`${ASSET_ROOT}/${backdropPath}`)) : new THREE.TextureLoader().loadAsync(publicUrl(`${ASSET_ROOT}/${backdropPath}`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; return t; }))
      .then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; this.backdrop = t; }).catch(() => undefined);
    // one bake file per zone: <asset root>/<zone id>/bake/gi.bin (or the variant file the zone names), written by the bake tool
    const ids = DESKTOP_ZONES.map((z) => z.id).filter((id) => !this.zones || this.zones.includes(id));
    const bakes = ids.map((id) => fetch(publicUrl(`${ASSET_ROOT}/${id}/bake/${wyrdmarkBakeFile(id)}`)).then((r) => (r.ok && !(r.headers.get("content-type") ?? "").includes("html") ? r.arrayBuffer() : null)).then((buf) => { if (buf) this.applyBake(buf); }).catch(() => undefined));
    await Promise.all([hdr, backdrop, ...bakes, this.mats.ready]);
    const pm = new THREE.PMREMGenerator(this.renderer);
    if (this.sky) this.mats.setEnvironment("exterior", pm.fromEquirectangular(this.sky).texture, skySpec?.intensity ?? 1);
    // interior reflections: capture the lit nave once into a cube and prefilter it
    const cubeRt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cube = new THREE.CubeCamera(0.2, 400, cubeRt);
    cube.position.set(4, 7.5, 0);
    this.applyFamily("interior");
    cube.update(this.renderer, this.scene);
    this.mats.setEnvironment("interior", pm.fromCubemap(cubeRt.texture).texture, 1);
    cubeRt.dispose(); pm.dispose();
    this.applyFamily(this.family);
    for (const zone of DESKTOP_ZONES) if (!this.zones || this.zones.includes(zone.id)) await zone.setup?.(this);
    // zone full-screen passes: two ping-pong targets, made only if some zone registers a pass
    this.zonePasses = DESKTOP_ZONES.filter((zone) => !this.zones || this.zones.includes(zone.id)).flatMap((zone) => [...(zone.passes ?? [])]);
    for (const zp of this.zonePasses) zp.init?.(this, this.quality);
    if (this.zonePasses.length) {
      this.zoneTargets = [0, 1].map(() => new THREE.WebGLRenderTarget(this.width, this.height, { type: THREE.HalfFloatType, depthBuffer: false }));
      this.zoneCtx = { renderer: this.renderer, color: this.sceneTarget.texture, depth: this.sceneTarget.depthTexture!, camera: this.camera, time: 0, dt: 0, output: this.zoneTargets[0], width: this.width, height: this.height, quality: this.quality, family: this.family,
        drawFullscreen: (material, target) => this.draw(material, target) };
    }
  }

  /** Before a bake exists: flat ambient by zone so the blockout is readable. */
  private placeholderLight(): void {
    this.built.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.gi === false) return;
      const inst = (mesh as THREE.InstancedMesh).isInstancedMesh === true && mesh.userData.giInstanced === true;
      if ((mesh as THREE.InstancedMesh).isInstancedMesh && !inst) return;
      const g = mesh.geometry, n = inst ? (mesh as THREE.InstancedMesh).count : g.attributes.position.count, inside = mesh.userData.sector === "nave" || mesh.userData.sector === "under";
      const gi = new Float32Array(n * 3), gd = new Float32Array(n * 3), nor = inst ? undefined : g.attributes.normal as THREE.BufferAttribute | undefined;
      for (let i = 0; i < n; i += 1) {
        const up = nor ? nor.getY(i) : 0.6, v = inside ? 0.03 * (0.75 + 0.25 * up) : 0.42 * (0.62 + 0.38 * up);
        gi[i * 3] = v; gi[i * 3 + 1] = v; gi[i * 3 + 2] = v * (inside ? 0.95 : 1.06); gd[i * 3 + 1] = 0.6;
      }
      g.setAttribute("gi", inst ? new THREE.InstancedBufferAttribute(gi, 3) : new THREE.BufferAttribute(gi, 3)); g.setAttribute("gd", inst ? new THREE.InstancedBufferAttribute(gd, 3) : new THREE.BufferAttribute(gd, 3));
    });
  }

  /** Baked light file: "WYGI", json length, json {meshes:[{name,count,offset}]}, then half floats (gi xyz, gd xyz per vertex).
   *  gi is irradiance / PI for the vertex normal; gd is the cosine-weighted mean direction of that light (world space).
   *  An InstancedMesh flagged userData.giInstanced stores one value per instance instead of per vertex. */
  applyBake(buf: ArrayBuffer): void {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x49475957) { this.bakeState = "bad file"; return; }
    const jl = dv.getUint32(4, true), man = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))) as { meshes: { name: string; count: number; offset: number }[] };
    const data = new Uint16Array(buf, 8 + jl + ((4 - ((8 + jl) % 4)) % 4)), by = new Map(man.meshes.map((m) => [m.name, m]));
    let applied = 0, stale = 0;
    this.built.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.gi === false) return;
      const inst = (mesh as THREE.InstancedMesh).isInstancedMesh === true && mesh.userData.giInstanced === true;
      if ((mesh as THREE.InstancedMesh).isInstancedMesh && !inst) return;
      const e = by.get(mesh.name), n = inst ? (mesh as THREE.InstancedMesh).count : mesh.geometry.attributes.position.count;
      if (!e || e.count !== n) { stale += 1; return; }
      const gi = new Float32Array(n * 3), gd = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i += 1) { gi[i] = THREE.DataUtils.fromHalfFloat(data[e.offset + i]); gd[i] = THREE.DataUtils.fromHalfFloat(data[e.offset + n * 3 + i]); }
      mesh.geometry.setAttribute("gi", inst ? new THREE.InstancedBufferAttribute(gi, 3) : new THREE.BufferAttribute(gi, 3)); mesh.geometry.setAttribute("gd", inst ? new THREE.InstancedBufferAttribute(gd, 3) : new THREE.BufferAttribute(gd, 3));
      applied += 1;
    });
    this.bakeState = `${this.bakeState === "none" ? "" : `${this.bakeState}; `}applied ${applied}, missing ${stale}`;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(2, Math.floor(width)); this.height = Math.max(2, Math.floor(height));
    this.renderer.setSize(this.width, this.height, false);
    const shift = this.camera.projectionMatrix.elements[9], shiftX = this.camera.projectionMatrix.elements[8];
    this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();
    if (shift !== 0 || shiftX !== 0) { this.camera.projectionMatrix.elements[9] = shift; this.camera.projectionMatrix.elements[8] = shiftX; this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert(); }
    for (const t of [this.sceneTarget, this.fogTarget, this.shaftTarget, this.shaftBlur, ...this.mips, ...this.ups]) t?.dispose();
    this.shaftTarget = new THREE.WebGLRenderTarget(Math.max(2, this.width >> 1), Math.max(2, this.height >> 1), { type: THREE.HalfFloatType, depthBuffer: false });
    this.shaftBlur = new THREE.WebGLRenderTarget(Math.max(2, this.width >> 2), Math.max(2, this.height >> 2), { type: THREE.HalfFloatType, depthBuffer: false });
    const depth = new THREE.DepthTexture(this.width, this.height); depth.type = THREE.UnsignedIntType;
    this.sceneTarget = new THREE.WebGLRenderTarget(this.width, this.height, { type: THREE.HalfFloatType, samples: this.samples, depthTexture: depth, depthBuffer: true });
    this.fogTarget = new THREE.WebGLRenderTarget(this.width, this.height, { type: THREE.HalfFloatType, depthBuffer: false });
    for (const t of this.zoneTargets) t.setSize(this.width, this.height);
    for (const zp of this.zonePasses) zp.resize?.(this.width, this.height);
    this.mips = []; this.ups = [];
    let w = this.width, h = this.height;
    for (let i = 0; i < 6; i += 1) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); this.ups.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); }
  }

  /** Interior cameras do not draw the exterior sectors (the windows are opaque glass); exterior cameras draw everything. */
  private applyFamily(family: Family): void {
    const z = this.built.sectors, sky = this.looks.exterior.sky;
    for (const sector of SECTORS) z[sector].visible = this.drawSectors ? this.drawSectors.includes(sector) : family === "exterior" || sector === "nave" || sector === "under" || sector === "front";
    for (const f of ["interior", "exterior"] as const) { const light = this.keys[f]; if (light) light.visible = f === family; }
    if (this.shadowFamily !== family) { this.shadowFamily = family; this.renderer.shadowMap.needsUpdate = true; }
    const back = this.backdrop ?? this.sky;
    this.scene.background = family === "exterior" && back ? back : null;
    this.scene.backgroundIntensity = this.backdrop ? sky?.backdropIntensity ?? 1 : sky?.intensity ?? 1;
    this.scene.backgroundRotation.set(0, this.backdrop ? sky?.backdropYaw ?? sky?.yaw ?? 0 : sky?.yaw ?? 0, 0);
  }

  setCamera(name: string): CameraSpec | null {
    const spec = this.cameras.find((c) => c.name === name);
    if (!spec) return null;
    this.setPose(spec.position, spec.target, spec.fov, spec.family, spec.shiftY ?? 0, spec.shiftX ?? 0);
    this.drawSectors = spec.draw ?? null;
    return spec;
  }
  /** Place the camera. `shiftY` / `shiftX` are lens shifts as fractions of the frame height / width. */
  setPose(position: readonly number[], target: readonly number[], fov: number, family?: Family, shiftY = 0, shiftX = 0): void {
    this.camera.position.set(position[0], position[1], position[2]);
    this.camera.fov = fov; this.camera.updateProjectionMatrix();
    if (shiftY !== 0 || shiftX !== 0) { this.camera.projectionMatrix.elements[9] += shiftY * 2; this.camera.projectionMatrix.elements[8] -= shiftX * 2; this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert(); }
    this.camera.lookAt(target[0], target[1], target[2]);
    this.family = family ?? this.familyAt(this.camera.position);
    this.drawSectors = null;
  }
  /** Inside the building's shell (or the under-cathedral) is interior; everything else is exterior. */
  familyAt(p: THREE.Vector3): Family { return p.x > NAVE.westOut && p.x < NAVE.apseX + NAVE.apseR + 1 && Math.abs(p.z) < FLANK_Z && p.y < NAVE.eavesY ? "interior" : p.x > UNDER.x0 && p.x <= NAVE.westOut && Math.abs(p.z) < FLANK_Z && p.y < UNDER.ceilY ? "interior" : "exterior"; }
  /** Re-render the key light's shadow map on the next frame (call when something that casts moves). */
  refreshKeyShadow(): void { this.renderer.shadowMap.needsUpdate = true; }
  /** Free camera: pick the family from where the camera is. */
  updateFamily(): void { this.family = this.familyAt(this.camera.position); }
  look(family: Family = this.family): Look { return this.looks[family]; }
  /** Override look values while tuning (does not touch the zone's stored look). */
  tuneLook(family: Family, values: Partial<Look>): void { Object.assign(this.looks[family], values); }

  private draw(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.quadCam);
  }

  render(timeSeconds = 0): void {
    const look = this.looks[this.family], r = this.renderer;
    r.info.reset();
    GI.uTime.value = timeSeconds; GI.uKeySpec.value = look.keySpecular ?? 1;
    if (look.giHeightTint) { GI.uGiHeight.value.set(look.giHeightTint.y0, look.giHeightTint.y1); GI.uGiHTint.value.setRGB(look.giHeightTint.tint[0], look.giHeightTint.tint[1], look.giHeightTint.tint[2]); } else GI.uGiHeight.value.set(0, 0); GI.uGiScale.value = look.giScale ?? 1; GI.uGiSoft.value = look.giSoft ?? 0;
    if (look.ambient) GI.uGiAmbient.value.setRGB(look.ambient[0], look.ambient[1], look.ambient[2]); else GI.uGiAmbient.value.setRGB(0, 0, 0);
    this.applyFamily(this.family);
    for (const zone of DESKTOP_ZONES) zone.frame?.(this, timeSeconds);
    this.camera.updateMatrixWorld();
    r.setRenderTarget(this.sceneTarget);
    r.render(this.scene, this.camera);
    // zone full-screen passes (fluid fog, haze...): each reads the colour so far and writes the next
    let sceneColor: THREE.Texture = this.sceneTarget.texture;
    const zc = this.zoneCtx;
    if (zc) {
      zc.depth = this.sceneTarget.depthTexture!; zc.time = timeSeconds; zc.dt = Math.max(0, timeSeconds - this.lastTime); zc.width = this.width; zc.height = this.height; zc.family = this.family;
      let flip = 0;
      for (const zp of this.zonePasses) {
        if (zp.families && !zp.families.includes(this.family)) continue;
        zc.color = sceneColor; zc.output = this.zoneTargets[flip];
        if (zp.render(zc) !== false) { sceneColor = zc.output.texture; flip = 1 - flip; }
      }
    }
    this.lastTime = timeSeconds;
    const fu = this.fogPass.uniforms;
    fu.tColor.value = sceneColor; fu.tDepth.value = this.sceneTarget.depthTexture;
    (fu.uInvProj.value as THREE.Matrix4).copy(this.camera.projectionMatrixInverse); (fu.uInvView.value as THREE.Matrix4).copy(this.camera.matrixWorld); (fu.uCamPos.value as THREE.Vector3).copy(this.camera.position);
    (fu.uFogColor.value as THREE.Color).setRGB(look.fogColor[0], look.fogColor[1], look.fogColor[2]); fu.uFogDensity.value = look.fogDensity; fu.uFogHeight.value = look.fogHeight; fu.uFogBase.value = look.fogBase;
    (fu.uProj.value as THREE.Vector2).set(this.camera.projectionMatrix.elements[0], this.camera.projectionMatrix.elements[5]); fu.uAspect.value = this.camera.aspect; fu.uAo.value = look.ao;
    let vc = 0;
    for (const v of this.built.fog) { if (v.family !== this.family || vc >= MAX_FOG_VOLUMES) continue; (fu.uVolPos.value as THREE.Vector4[])[vc].set(v.centre[0], v.centre[1], v.centre[2], v.density); (fu.uVolRad.value as THREE.Vector3[])[vc].set(v.radii[0], v.radii[1], v.radii[2]); (fu.uVolCol.value as THREE.Vector3[])[vc].set(v.color[0], v.color[1], v.color[2]); vc += 1; }
    fu.uVolCount.value = vc;
    const key = this.keys[this.family], kspec = look.key, depth = key?.shadow.map?.depthTexture ?? null;
    if (key && kspec && depth && look.shafts > 0) {
      const su = this.shaftPass.uniforms;
      su.tDepth.value = this.sceneTarget.depthTexture; (su.uInvProj.value as THREE.Matrix4).copy(this.camera.projectionMatrixInverse); (su.uInvView.value as THREE.Matrix4).copy(this.camera.matrixWorld); (su.uCamPos.value as THREE.Vector3).copy(this.camera.position);
      su.tKeyShadow.value = depth; (su.uKeyMatrix.value as THREE.Matrix4).copy(key.shadow.matrix); (su.uKeyColor.value as THREE.Color).copy(key.color);
      (su.uKeyDir.value as THREE.Vector3).set(kspec.from[0] - kspec.to[0], kspec.from[1] - kspec.to[1], kspec.from[2] - kspec.to[2]).normalize(); su.uKeyScatter.value = kspec.scatter * look.shafts;
      this.draw(this.shaftPass, this.shaftTarget);
      this.downPass.uniforms.tColor.value = this.shaftTarget.texture; (this.downPass.uniforms.uTexel.value as THREE.Vector2).set(0.5 / this.shaftBlur.width, 0.5 / this.shaftBlur.height);
      this.draw(this.downPass, this.shaftBlur);
      fu.tShafts.value = this.shaftBlur.texture; fu.uKeyScatter.value = 1;
    } else fu.uKeyScatter.value = 0;
    this.draw(this.fogPass, this.fogTarget);
    let src: THREE.WebGLRenderTarget = this.fogTarget;
    for (const mip of this.mips) { this.downPass.uniforms.tColor.value = src.texture; (this.downPass.uniforms.uTexel.value as THREE.Vector2).set(0.5 / mip.width, 0.5 / mip.height); this.draw(this.downPass, mip); src = mip; }
    this.upPass.uniforms.uSpread.value = look.bloomSpread ?? 1;
    let acc: THREE.WebGLRenderTarget = this.mips[this.mips.length - 1];
    for (let i = this.mips.length - 2; i >= 0; i -= 1) { const up = this.ups[i]; this.upPass.uniforms.tColor.value = acc.texture; this.upPass.uniforms.tAdd.value = this.mips[i].texture; (this.upPass.uniforms.uTexel.value as THREE.Vector2).set(1 / acc.width, 1 / acc.height); this.draw(this.upPass, up); acc = up; }
    const gu = this.gradePass.uniforms;
    gu.tColor.value = this.fogTarget.texture; gu.tBloom.value = acc.texture; gu.uExposure.value = look.exposure * this.exposureScale; gu.uBloom.value = look.bloom / (this.mips.length - 1) * 2.2; gu.uSat.value = look.sat; gu.uContrast.value = look.contrast;
    (gu.uTint.value as THREE.Color).setRGB(look.tint[0], look.tint[1], look.tint[2]); gu.uVignette.value = look.vignette; gu.uGrain.value = look.grain; gu.uSeed.value = Math.floor(timeSeconds * 24) * 0.37;
    this.draw(this.gradePass, null);
  }

  info(): StageInfo {
    const i = this.renderer.info;
    return { triangles: i.render.triangles, calls: i.render.calls, textures: i.memory.textures, geometries: i.memory.geometries, textureBytes: this.mats.textureBytes(), bake: this.bakeState, width: this.width, height: this.height };
  }

  dispose(): void {
    for (const t of [this.sceneTarget, this.fogTarget, this.shaftTarget, this.shaftBlur, ...this.mips, ...this.ups]) t.dispose();
    for (const zp of this.zonePasses) zp.dispose?.();
    for (const t of this.zoneTargets) t.dispose();
    this.mats.dispose(); this.renderer.dispose();
  }
}
