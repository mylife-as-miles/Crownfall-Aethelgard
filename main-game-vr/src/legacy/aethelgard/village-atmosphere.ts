import { BackSide, DataTexture, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, UnsignedByteType, Vector3, type Object3D, type Texture } from '@iwsdk/core';
import { createEaldholtCloudPixels, EALDHOLT_CLOUDS } from '../../../../shared/legacy/aethelgard/environment/atmosphere';
import { createEaldholtFarProjectionData, EALDHOLT_FAR_SOURCE_SUN, EALDHOLT_FAR_ATMOSPHERE_VERTEX, EALDHOLT_FAR_ATMOSPHERE_FRAGMENT, type EaldholtFarProjectionDiagnostics } from '../../../../shared/legacy/aethelgard/environment/far-surround-projection';
import type { EaldholtFarProjectionPacket } from '../../../../shared/legacy/aethelgard/environment/far-surround';
import { createEaldholtFarBoundary, packEaldholtFarBoundary } from '../../../../shared/legacy/aethelgard/environment/far-projection-boundary';
import type { EaldholtWoodlandSurface } from '../../../../shared/legacy/aethelgard/environment/river-woodland';

function farTerrain(source: Object3D): EaldholtWoodlandSurface[] {
  source.updateWorldMatrix(true, true);
  const inverse = source.matrixWorld.clone().invert(), identity = new Matrix4(), point = new Vector3(), instance = new Matrix4(), surfaces: EaldholtWoodlandSurface[] = [];
  source.traverse(object => {
    if (!(object instanceof Mesh) || !(object.userData.crownfallElderbloom?.kind === 'terrain' || /^LandscapeComponent_\d+(?:_\d+)?$/.test(object.name))) return;
    const p = object.geometry.getAttribute('position'); if (!p) throw Error('Far boundary terrain has no positions.');
    const base = new Matrix4().multiplyMatrices(inverse, object.matrixWorld);
    if (base.elements.every((v, i) => Math.abs(v - identity.elements[i]) < 1e-11)) base.identity();
    const count = object instanceof InstancedMesh ? object.instanceMatrix.count : 1;
    for (let copy = 0; copy < count; copy++) {
      const frame = base.clone(); if (object instanceof InstancedMesh) { object.getMatrixAt(copy, instance); frame.multiply(instance); }
      const positions = new Float64Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { point.fromBufferAttribute(p, i).applyMatrix4(frame); positions[i * 3] = point.x; positions[i * 3 + 1] = point.y; positions[i * 3 + 2] = point.z; }
      surfaces.push({ positions, indices: object.geometry.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i) });
    }
  });
  return surfaces;
}

// Native keeps the menu's brown global dome. The miniature therefore owns its
// daylight colour as well as clouds; Desktop already has a daylight background.
const PREVIEW_SKY_VERTEX = `varying vec3 vEaldholtSkyPosition;
void main() {
  vEaldholtSkyPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const PREVIEW_SKY_FRAGMENT = `
uniform sampler2D uEaldholtCloudNoise;
uniform float uEaldholtCloudTime;
uniform vec3 uEaldholtCloudObserver;
varying vec3 vEaldholtSkyPosition;
void main() {
  // The eye is offset from the tabletop centre. Sample its ray in dome-local
  // space rather than treating the finite sphere's radial normal as that ray.
  vec3 direction = normalize(vEaldholtSkyPosition - uEaldholtCloudObserver);
  float elevation = asin(clamp(direction.y, -1., 1.));
  // Angular coordinates avoid the planar projection's horizon stretching.
  // Four complete seamless repeats close the azimuth without a meridian seam.
  vec2 domain = vec2((atan(direction.z, direction.x) / 6.28318530718 + .5) * 4., elevation * .95492965855);
  vec2 drift = vec2(${EALDHOLT_CLOUDS.windX}, ${EALDHOLT_CLOUDS.windZ}) * uEaldholtCloudTime;
  float broad = texture2D(uEaldholtCloudNoise, domain + drift).r;
  float detail = texture2D(uEaldholtCloudNoise, domain * 2. - drift * .38 + vec2(.27, .43)).r;
  float density = smoothstep(.48, .67, broad * .8 + detail * .2);
  float surfaceHeight = normalize(vEaldholtSkyPosition).y;
  float cloudFade = smoothstep(.10, .30, surfaceHeight) * (1. - smoothstep(.90, 1., direction.y));
  vec3 skyColour = mix(vec3(.49, .66, .74), vec3(.16, .39, .66), smoothstep(0., .85, max(0., direction.y)));
  float light = smoothstep(.42, .70, broad + (detail - .5) * .2);
  vec3 cloudColour = mix(vec3(.54, .63, .70), vec3(.91, .93, .93), light);
  // Blend into the existing menu only at the physical upper-hemisphere rim.
  // The clear regions above it are daylight, never brown holes between clouds.
  float skyAlpha = smoothstep(0., .10, surfaceHeight);
  gl_FragColor = vec4(mix(skyColour, cloudColour, density * cloudFade * .64), skyAlpha);
  #include <colorspace_fragment>
}`;

export interface EaldholtAtmosphere {
  readonly object: Object3D;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly textureBytesWithMipsEstimate: number;
  readonly sourceBounds: { readonly center: readonly [number, number, number]; readonly radius: number; readonly upperHemisphereOnly: boolean };
  readonly farProjection: EaldholtFarProjectionDiagnostics | null;
  update(elapsedSeconds: number, animated: boolean): void;
  dispose(): void;
}

/** Parentless source-metre sky dome. Add after measuring the village bounds;
 * the daylight sky fades at its rim and is excluded from framing, picking and shadows.
 * No global background, lighting, camera, render target or source asset changes. */
export function createEaldholtAtmosphere(options: {
  center?: readonly [number, number, number]; radius?: number; profile?: 'desktop' | 'quest';
  farProjection?: { source: Object3D; packet: EaldholtFarProjectionPacket; grassMap?: Texture | null; grassTileMetres?: number; grassSourceAssetId?: string };
} = {}): EaldholtAtmosphere {
  const radius = options.radius ?? EALDHOLT_CLOUDS.radius;
  const center: readonly [number, number, number] = options.center ?? [25, 0, 25];
  if (!Number.isFinite(radius) || radius <= 0 || center.some(value => !Number.isFinite(value))) throw Error('Invalid cloud dome envelope.');
  const far = options.farProjection, data = far ? createEaldholtFarProjectionData(far.packet) : null;
  const tile = far?.grassTileMetres ?? 2;
  if (far && (!Number.isFinite(tile) || tile <= 0)) throw Error('Invalid borrowed far grass scale.');
  const quest = options.profile === 'quest', size = quest ? 128 : EALDHOLT_CLOUDS.textureSize;
  const boundary = far ? createEaldholtFarBoundary(far.packet, farTerrain(far.source)) : undefined;
  const pixels = createEaldholtCloudPixels(size); if (boundary) packEaldholtFarBoundary(pixels, boundary);
  const texture = new DataTexture(pixels, size, size, RGBAFormat, UnsignedByteType);
  texture.name = 'Crownfall seamless procedural cloud coverage'; texture.colorSpace = NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true;
  const time = { value: 0 };
  const observer = new Vector3(), worldToDome = new Matrix4(), domeToSource = new Matrix4();
  const uniforms: ShaderMaterial['uniforms'] = { uEaldholtCloudNoise: { value: texture }, uEaldholtCloudTime: time, uEaldholtCloudObserver: { value: observer } };
  if (data) Object.assign(uniforms, {
    uEaldholtDomeToSource: { value: domeToSource }, uEaldholtFarCoast: { value: data.coast }, uEaldholtFarChannel: { value: data.channel },
    uEaldholtFarCoastCount: { value: data.coastCount }, uEaldholtFarChannelCount: { value: data.channelCount },
    uEaldholtFarSeaLevel: { value: data.seaLevel }, uEaldholtFarOrigin: { value: data.origin },
    uEaldholtFarLocalXZ: { value: data.localXZ }, uEaldholtFarSourceSun: { value: EALDHOLT_FAR_SOURCE_SUN },
    uEaldholtFarBoundaryRange: { value: [boundary!.minimum, boundary!.range] }, uEaldholtFarBoundaryTextureSize: { value: size },
    uEaldholtFarLandAmplitude: { value: data.landField.slice(0, 3) }, uEaldholtFarLandScale: { value: data.landField.slice(3) },
    uEaldholtFarGrass: { value: far?.grassMap ?? texture }, uEaldholtFarHasGrass: { value: far?.grassMap ? 1 : 0 }, uEaldholtFarGrassTile: { value: tile },
  });
  const material = new ShaderMaterial({
    name: 'Crownfall miniature daylight and drifting clouds',
    uniforms,
    vertexShader: far ? EALDHOLT_FAR_ATMOSPHERE_VERTEX : PREVIEW_SKY_VERTEX,
    fragmentShader: far ? EALDHOLT_FAR_ATMOSPHERE_FRAGMENT : PREVIEW_SKY_FRAGMENT,
    side: BackSide, transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
  });
  const geometry = new SphereGeometry(radius, quest ? 24 : 32, far ? (quest ? 16 : 12) : (quest ? 8 : 12), 0, Math.PI * 2, 0, far ? Math.PI : Math.PI / 2);
  const mesh = new Mesh(geometry, material); mesh.name = 'Ealdholt cloud coverage dome';
  mesh.renderOrder = -10; mesh.castShadow = false; mesh.receiveShadow = false;
  if (far) mesh.raycast = () => {}; // A visual continuation is never a solid.
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    if (disposed) return;
    // XR's renderer supplies each eye's matrixWorld directly; do not recompute
    // it through getWorldPosition(), which can discard the player transform.
    observer.setFromMatrixPosition(camera.matrixWorld);
    observer.applyMatrix4(worldToDome.copy(mesh.matrixWorld).invert());
    if (far) domeToSource.copy(far.source.matrixWorld).invert().multiply(mesh.matrixWorld);
    material.uniformsNeedUpdate = true;
  };
  mesh.userData.iwsdkPreviewBounds = 'exclude';
  const object = new Group(); object.name = 'House Ealdholt Atmosphere'; object.position.set(...center);
  object.userData.iwsdkPreviewBounds = 'exclude'; object.add(mesh);
  object.userData.crownfallAtmosphere = { kind: 'texture-backed-sky-dome', volumetric: false, castsCloudShadows: false };
  const farProjection: EaldholtFarProjectionDiagnostics | null = far ? {
    enabled: true, nonSolid: true, localPlacementEligible: false, drawCallsAdded: 0, textureBytesAdded: 0,
    borrowedGrassMap: !!far.grassMap, grassTileMetres: tile, grassSourceAssetId: far.grassSourceAssetId ?? null, grassScaleAssumed: far.grassTileMetres === undefined,
    axes: 'source:+X-east/-Z-north', localBounds: { min: [...far.packet.localBounds.min], max: [...far.packet.localBounds.max] },
    boundary: { samples: 1024, cpuBytes: boundary!.heights.byteLength, maximumQuantizationError: boundary!.maximumQuantizationError, setupMilliseconds: boundary!.setupMilliseconds, mainlandSamples: boundary!.mainlandSamples, waterSamples: boundary!.waterSamples, transitionMetres: 64 },
  } : null;
  if (farProjection) object.userData.crownfallAtmosphere.farProjection = farProjection;
  let disposed = false;
  return { object, drawCalls: 1, triangles: geometry.index!.count / 3,
    sourceBounds: { center, radius, upperHemisphereOnly: !far }, farProjection,
    textureBytesWithMipsEstimate: Math.ceil(size * size * 4 * 4 / 3),
    update(elapsedSeconds, animated) {
      if (disposed || !animated || !Number.isFinite(elapsedSeconds)) return;
      time.value = Math.max(0, elapsedSeconds);
    },
    dispose() {
      if (disposed) return; disposed = true;
      object.removeFromParent(); object.clear(); geometry.dispose(); material.dispose(); texture.dispose();
    },
  };
}
