import {
  AssetManager, DataTexture, DoubleSide, EquirectangularReflectionMapping, FloatType, Group, LinearSRGBColorSpace, Mesh, MeshPhysicalMaterial,
  PerspectiveCamera, PlaneGeometry, REVISION, RGBAFormat, Scene, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type Texture,
} from '@iwsdk/core';
import { createEaldholtCardinalProbePixels, scoreEaldholtCardinalProbeSample, type EaldholtProbeCardinal } from '../../../../shared/legacy/aethelgard/environment/pond-probe-calibration.js';
import { type EaldholtPondProbeIdentity, type EaldholtPondProbeProfile } from '../../../../shared/legacy/aethelgard/environment/pond-probe.js';
import { applyEaldholtBorrowedPondProbe } from './pond-probe-texture.js';
import { EALDHOLT_POND_PROBE_ASSET_ID } from '../../../../shared/legacy/aethelgard/environment/pond-probe-config.js';

/** Created only by a separate authoring runner from the actual Native origin.
 * No World, XR session, tracked camera or global environment is involved. */
export function createEaldholtPondProbeCalibrationRenderer(): WebGLRenderer {
  return new WebGLRenderer({ antialias: false, alpha: false });
}

/** A separate original asset/engine diagnostic, never an app/XR capture hook.
 * Root supplies a dedicated non-XR renderer and owns browser/GPU execution. */
export function runEaldholtPondProbeCalibration(renderer: WebGLRenderer, profile: EaldholtPondProbeProfile = 'quest', borrowedTexture?: Texture) {
  if (REVISION !== '185' || !(renderer instanceof WebGLRenderer)) throw Error('Expected Native @iwsdk/core r185 and its own renderer namespace.');
  if (renderer.xr.enabled || renderer.xr.isPresenting) throw Error('Run cardinal calibration on a separate non-XR renderer.');
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('Float calibration readback is unavailable.');
  const panorama = borrowedTexture ? null : createEaldholtCardinalProbePixels(profile);
  const texture = borrowedTexture ?? new DataTexture(panorama!.data, panorama!.width, panorama!.height, RGBAFormat, FloatType);
  if (!borrowedTexture) {
    texture.mapping = EquirectangularReflectionMapping; texture.colorSpace = LinearSRGBColorSpace; texture.flipY = false; texture.generateMipmaps = false; texture.needsUpdate = true;
  }
  const scene = new Scene(), root = new Group(), geometry = new PlaneGeometry(4, 4);
  const source = new MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0, toneMapped: false, side: DoubleSide }); source.name = 'Crownfall_Pond_Water_Review';
  const pond = new Mesh(geometry, source); pond.rotation.x = -Math.PI / 2; root.add(pond); scene.add(root);
  const identity: EaldholtPondProbeIdentity = { version: 1, profile, modelSha256: '1'.repeat(64), lightingVersion: 'cardinal-procedural-r1',
    sourceAxes: true, neutralFillAlreadyBaked: true, realtime: false };
  const binding = applyEaldholtBorrowedPondProbe(root, texture, { identity, expected: identity });
  const camera = new PerspectiveCamera(40, 1, .1, 30), basePosition = new Vector3(0, 2, 5), up = new Vector3(0, 1, 0);
  const target = new WebGLRenderTarget(32, 32, { type: FloatType, format: RGBAFormat, colorSpace: LinearSRGBColorSpace, generateMipmaps: false });
  const pixels = new Float32Array(32 * 32 * 4), viewport = renderer.getViewport(new Vector4()).clone(), scissor = renderer.getScissor(new Vector4()).clone();
  const previousTarget = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), scissorTest = renderer.getScissorTest();
  const cases: { pose: string; rootYaw: number; cameraYaw: number; position?: [number, number, number]; expected: EaldholtProbeCardinal }[] = [
    { pose: 'identity', rootYaw: 0, cameraYaw: 0, expected: '-Z' },
    { pose: 'root-quarter-turn-fixed-camera', rootYaw: Math.PI / 2, cameraYaw: 0, expected: '+X' },
    { pose: 'camera-and-root-quarter-turn', rootYaw: Math.PI / 2, cameraYaw: Math.PI / 2, expected: '-Z' },
    { pose: 'source-positive-x', rootYaw: 0, cameraYaw: 0, position: [-5, 2, 0], expected: '+X' },
    { pose: 'source-negative-x', rootYaw: 0, cameraYaw: 0, position: [5, 2, 0], expected: '-X' },
    { pose: 'source-positive-z', rootYaw: 0, cameraYaw: 0, position: [0, 2, -5], expected: '+Z' },
    { pose: 'source-positive-y', rootYaw: 0, cameraYaw: 0, position: [0, 5, .01], expected: '+Y' },
    { pose: 'source-negative-y', rootYaw: 0, cameraYaw: 0, position: [0, -5, .01], expected: '-Y' },
  ];
  const samples: ({ pose: string; expected: EaldholtProbeCardinal; linearRgb: [number, number, number] } & ReturnType<typeof scoreEaldholtCardinalProbeSample>)[] = [];
  try {
    renderer.setRenderTarget(target); renderer.setViewport(0, 0, 32, 32); renderer.setScissorTest(false);
    for (const test of cases) {
      root.rotation.set(0, test.rootYaw, 0);
      if (test.position) camera.position.fromArray(test.position); else camera.position.copy(basePosition).applyAxisAngle(up, test.cameraYaw);
      camera.lookAt(0, 0, 0);
      binding.update(); pixels.fill(NaN); renderer.clear(true, true, true); renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 32, 32, pixels);
      const linearRgb: [number, number, number] = [0, 0, 0];
      for (let y = 15; y <= 17; y++) for (let x = 15; x <= 17; x++) for (let channel = 0; channel < 3; channel++) linearRgb[channel] += pixels[(y * 32 + x) * 4 + channel] / 9;
      samples.push({ pose: test.pose, expected: test.expected, linearRgb, ...scoreEaldholtCardinalProbeSample(linearRgb, test.expected) });
    }
    const quarterTurnCovarianceError = Math.max(...samples[0].normalized.map((value, channel) => Math.abs(value - samples[2].normalized[channel])));
    return { passed: samples.every(sample => sample.passed) && quarterTurnCovarianceError < .02,
      namespace: '@iwsdk/core', threeRevision: REVISION, profile,
      textureSource: borrowedTexture ? 'borrowed-texture' : 'procedural-data-texture',
      textureWidth: (texture.image as { width: number; height: number }).width,
      textureHeight: (texture.image as { width: number; height: number }).height,
      samples, quarterTurnCovarianceError,
      limitations: 'Procedural float equirectangular texture and metallic mirror pond only. Does not validate actual SDK HDR-loader orientation, real pond parallax, XR/UI input or headset performance.' };
  } finally {
    renderer.setRenderTarget(previousTarget, face, mip); renderer.setViewport(viewport); renderer.setScissor(scissor); renderer.setScissorTest(scissorTest);
    binding.dispose(); geometry.dispose(); source.dispose(); if (!borrowedTexture) texture.dispose(); target.dispose();
  }
}

/** Explicit DEV diagnostic after the ordinary World asset manifest is ready.
 * Root must configure the original synthetic six-cardinal HDR for this run,
 * never a village HDR. No app action, immersive session or tracked pose changes. */
export async function runEaldholtSdkHdrProbeCalibration() {
  if (!import.meta.env.DEV) throw Error('SDK HDR calibration is development-only.');
  const texture = await AssetManager.loadHDRTextureById(EALDHOLT_POND_PROBE_ASSET_ID);
  let disposedBorrowed = 0;
  const countDisposal = () => { disposedBorrowed++; };
  texture.addEventListener('dispose', countDisposal);
  let renderer: WebGLRenderer | null = null;
  try {
    renderer = createEaldholtPondProbeCalibrationRenderer();
    renderer.setPixelRatio(1); renderer.setSize(32, 32, false);
    const result = runEaldholtPondProbeCalibration(renderer, 'quest', texture);
    const cached = await AssetManager.loadHDRTextureById(EALDHOLT_POND_PROBE_ASSET_ID);
    return { ...result, passed: result.passed && cached === texture && disposedBorrowed === 0,
      textureSource: 'actual-native-asset-manager-hdr', cachedIdentityPreserved: cached === texture,
      disposedBorrowed, flipY: texture.flipY, format: texture.format, type: texture.type,
      colorSpace: texture.colorSpace, mapping: texture.mapping,
      limitations: 'Synthetic HDR loaded through the registered SDK cache and rendered by Core. Not village reflection, UI input, immersive pose, frame rate or physical headset proof.' };
  } finally {
    texture.removeEventListener('dispose', countDisposal);
    renderer?.dispose(); renderer?.forceContextLoss();
  }
}
