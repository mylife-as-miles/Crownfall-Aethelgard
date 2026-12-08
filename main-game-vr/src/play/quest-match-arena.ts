/** Quest-sized use of the verified private Eclipse and Violet Night Play art. */
import { Group, HalfFloatType, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, SRGBColorSpace, TextureLoader, type DataTexture, type Material, type Object3D, type Texture, type WebGLRenderer } from '@iwsdk/core';
// These addon loaders resolve through Quest's super-three alias; all core Three classes come from IWSDK.
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import type { GamePortSetting } from '../../../shared/play/match';
import { STAGE_BOARD_Y, STAGE_SQUARE } from '../../../shared/showcase/stage-data';

const BASE = `${import.meta.env.BASE_URL}match-arenas/`;
/** Source board tiles are 2.3 Blender metres apart; Quest stage tiles are STAGE_SQUARE apart. */
export const QUEST_ARENA_SCALE = STAGE_SQUARE / 2.3;

export interface QuestMatchArena {
  readonly root: Group;
  readonly sky: Texture;
  readonly setting: GamePortSetting;
  dispose(): void;
}

function flipLightmapRows(texture: DataTexture): void {
  const { data, width, height } = texture.image as { data: Uint16Array | Float32Array; width: number; height: number };
  const stride = data.length / height;
  if (!Number.isInteger(stride) || stride < width * 3) throw new Error('Arena lightmap has an invalid pixel layout.');
  const row = data.slice(0, stride);
  for (let y = 0; y < Math.floor(height / 2); y++) {
    const a = y * stride, b = (height - 1 - y) * stride;
    row.set(data.subarray(a, a + stride));
    data.copyWithin(a, b, b + stride);
    data.set(row, b);
  }
  texture.channel = 1;
  texture.flipY = false;
  texture.colorSpace = LinearSRGBColorSpace;
  texture.needsUpdate = true;
}

function prepareBakedArena(root: Object3D, lightmap: DataTexture): void {
  root.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    // The near architecture and ritual floor are the source geometry. Tiny scattered growth and the dark moss
    // shells are omitted on Quest; the desktop environment and gameplay collision are untouched.
    if (/MossShell|^CFCL_Veg_/i.test(mesh.name)) { mesh.visible = false; return; }
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const vertexLit = !!(mesh.userData.cf_vlit || mesh.parent?.userData.cf_vlit);
    const scale = Number(mesh.userData.cf_vscale ?? mesh.parent?.userData.cf_vscale ?? 8);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const prepared = materials.map(source => {
      const src = source as Material & { map?: Texture; color?: { clone(): { multiplyScalar(value: number): unknown } }; alphaTest?: number; opacity?: number; side?: number };
      const material = new MeshBasicMaterial({
        name: src.name, map: src.map ?? null, color: src.color?.clone() as never,
        vertexColors: vertexLit, side: src.side,
        alphaTest: src.alphaTest ?? 0, transparent: src.transparent, opacity: src.opacity ?? 1,
        ...(vertexLit ? {} : { lightMap: lightmap, lightMapIntensity: Math.PI }),
      });
      if (vertexLit) material.color.multiplyScalar(Number.isFinite(scale) ? scale : 8);
      return material;
    });
    mesh.material = Array.isArray(mesh.material) ? prepared : prepared[0];
    for (const source of materials) source.dispose();
  });
}

function disposeModel(root: Object3D): void {
  const geometries = new Set<NonNullable<Mesh['geometry']>>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  root.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if ((value as Texture | undefined)?.isTexture) textures.add(value as Texture);
    }
  });
  root.removeFromParent();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

export async function loadQuestMatchArena(renderer: WebGLRenderer, setting: GamePortSetting): Promise<QuestMatchArena> {
  const available = await fetch(`${BASE}manifest.json`);
  if (!available.ok) throw new Error('The verified private Play arena package is not installed for Quest.');
  const manifest = await available.json() as { sourceRelease?: string };
  if (manifest.sourceRelease !== 'gameport-look-360-2026-11-10') throw new Error('Quest Play arena manifest is not the pinned release.');
  const draco = new DRACOLoader().setDecoderPath(`${BASE}draco/`);
  const ktx2 = new KTX2Loader().setTranscoderPath(`${BASE}basis/`).detectSupport(renderer);
  const loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2);
  let board: Object3D | null = null, arena: Object3D | null = null, lightmap: DataTexture | null = null, sky: Texture | null = null;
  try {
    board = (await loader.loadAsync(`${BASE}look/board/board.glb`)).scene;
    arena = (await loader.loadAsync(`${BASE}optimized/${setting}/arena.glb`)).scene;
    lightmap = await new EXRLoader().setDataType(HalfFloatType).loadAsync(`${BASE}lightmap/${setting}/arena.exr`);
    flipLightmapRows(lightmap);
    sky = await new TextureLoader().loadAsync(`${BASE}sky/${setting}.webp`);
    sky.colorSpace = SRGBColorSpace;
    prepareBakedArena(arena, lightmap);
    const root = new Group();
    root.name = `${setting === 'scene-01' ? 'Eclipse' : 'Violet Night'} original Play arena`;
    for (const model of [arena, board]) { model.scale.setScalar(QUEST_ARENA_SCALE); model.position.y = STAGE_BOARD_Y; root.add(model); }
    return { root, sky, setting, dispose() { disposeModel(root); lightmap?.dispose(); sky?.dispose(); } };
  } catch (error) {
    if (board) disposeModel(board);
    if (arena) disposeModel(arena);
    lightmap?.dispose(); sky?.dispose();
    throw error;
  } finally { draco.dispose(); ktx2.dispose(); }
}
