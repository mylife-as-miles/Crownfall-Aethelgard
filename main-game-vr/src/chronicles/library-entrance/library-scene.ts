// The library's Three objects, built from the pure geometry (architecture.ts, furniture.ts, room.ts): one mesh
// per surface for the stone and oak, the two door leaves on their hinges, the books as two InstancedMeshes (the
// articles, which take a ray or a finger, and the library's other volumes), halos, shafts and dust, the desk and
// the book taken down. Nothing here keeps time; immersive-library.ts drives it.
import {
  BackSide, BufferAttribute, BufferGeometry, Color, CustomBlending, DataTexture, Group, InstancedBufferAttribute, InstancedMesh,
  LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, SphereGeometry, SrcAlphaFactor,
  SRGBColorSpace, Texture, Vector3, type Material, type ShaderMaterial,
} from '@iwsdk/core';
import { SURFACES, buildArchitecture, createWriters, type Surface, type Writers } from './architecture.js';
import { bake, MeshWriter, type BakeSpec, type BakedMesh, type V3 } from './mesh.js';
import { buildDesk, buildDeskControls, buildFittings, buildHeroBook, buildLeaf, buildTrayTrough, createGlows, deskTopFrame, type Flame, type Halo } from './furniture.js';
import { FLAME_PROFILE } from './candles.js';
import { portalBake } from './portal-light.js';
import { FACADE_Z, LIBRARY, ROOM, leafPose, type LibraryPosture } from './plan.js';
import { DESK_CONTROLS, clothLinear, deskControlPlace, deskPose, slotPlacement, type BookSlot } from './room.js';
import { TRAY, type TrayCell } from './targeting.js';
import {
  NIGHT, TRAY_ATLAS_SHAPE, bookMaterial, candleFlameMaterial, dustMaterial, flameMaterial, haloMaterial, heroBookMaterial, shaftMaterial, surfaceMaterial,
  type LibraryUniforms,
} from './materials.js';

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const NIGHT_AMBIENT: V3 = [0.012, 0.013, 0.018];
const ROOM_AMBIENT: V3 = [0.05, 0.036, 0.024];

/** Static light for every surface: a little night outside the doors, a warm dim room inside. */
export const LIBRARY_BAKE: BakeSpec = {
  lights: [],
  ambient(p, n) {
    if (p[2] > ROOM.doorWall + 0.25) {
      const r = Math.hypot(p[0], (p[1] - 2) * 0.8, (p[2] - FACADE_Z) * 0.9);
      const k = (0.65 + 0.35 * Math.max(0, n[1])) * (1 - smooth((r - 4) / 4));
      return [NIGHT_AMBIENT[0] * k, NIGHT_AMBIENT[1] * k, NIGHT_AMBIENT[2] * k];
    }
    const k = (0.75 + 0.25 * Math.max(0, n[1])) * (1 - 0.05 * Math.max(0, p[1] - 3));
    return [ROOM_AMBIENT[0] * k, ROOM_AMBIENT[1] * k, ROOM_AMBIENT[2] * k];
  },
  occlusion(p) {
    if (p[1] < 0.02 && p[2] < ROOM.doorWall) return 0.55 + 0.45 * smooth((3.0 - Math.hypot(p[0], p[2])) / 0.9);
    return 1;
  },
};

/** Room ambient everywhere, for things that are always inside (the desk, the book). */
const INSIDE_BAKE: BakeSpec = { lights: [], ambient: (_p, n) => { const k = 0.75 + 0.25 * Math.max(0, n[1]); return [ROOM_AMBIENT[0] * k, ROOM_AMBIENT[1] * k, ROOM_AMBIENT[2] * k]; } };

export function toGeometry(mesh: BakedMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(mesh.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(mesh.color, 3));
  geometry.setIndex(new BufferAttribute(mesh.vertices > 65535 ? mesh.index : new Uint16Array(mesh.index), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export interface SurfaceTexture { map: Texture; tile: number; tint?: Color }
export type SurfaceTextures = Record<Surface, SurfaceTexture>;

/** A white texel, for surfaces drawn from their vertex colours alone. */
export function whiteTexture(): Texture {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Library meshes draw after the menu's own opaque things and the night around the portal. */
export const ROOM_ORDER = 20;
export const NIGHT_ORDER = 10;

export interface LibraryObjects {
  /** The visitor's frame: everything below is placed from it. */
  visitor: Group;
  /** The room, placed in the visitor's frame (outside the doors, or around the visitor). */
  room: Group;
  surfaces: Mesh[];
  leaves: { left: Group; right: Group; materials: ShaderMaterial[] };
  articles: InstancedMesh;
  volumes: InstancedMesh;
  articleSlots: BookSlot[];
  volumeSlots: BookSlot[];
  bookMaterial: ShaderMaterial;
  halos: Mesh;
  flames: Mesh;
  shafts: Mesh;
  dust: Mesh;
  roomDust: Mesh;
  /** Every flame in the room's frame (each is a candle light), and the desk's (in the desk's frame). */
  roomFlames: Flame[];
  deskFlames: Flame[];
  night: Mesh;
  desk: Group;
  deskMaterials: ShaderMaterial[];
  deskHits: Mesh[];
  deskGlow: Mesh;
  /** The section devices (they stand aside while the tray is out), the tray plate's two wordings, the page turners. */
  dials: Group;
  trayLabel: Mesh;
  turners: { previous: Mesh; next: Mesh };
  /** The tray on the desk top: its trough and caption (`group`), and its books (placed in the desk top's frame, shown
   * with the group; titles in their own atlas). */
  tray: { group: Group; books: InstancedMesh; material: ShaderMaterial; caption: Mesh };
  hero: Mesh;
  heroMaterial: ShaderMaterial;
  label: Mesh;
  materials: Material[];
  geometries: BufferGeometry[];
  /** Static counts for the report: draw calls and triangles of what stands in the room. */
  counts: { meshes: number; triangles: number };
}

function haloGeometry(halos: readonly Halo[]): BufferGeometry {
  const n = halos.length, position = new Float32Array(n * 12), corner = new Float32Array(n * 8), halo = new Float32Array(n * 16), lamp = new Float32Array(n * 8), index = new Uint16Array(n * 6);
  halos.forEach((h, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([cx, cy], k) => {
      position.set(h.position, (i * 4 + k) * 3);
      corner.set([cx, cy], (i * 4 + k) * 2);
      halo.set([h.color[0], h.color[1], h.color[2], h.size], (i * 4 + k) * 4);
      lamp.set([h.lamp, h.seed], (i * 4 + k) * 2);
    });
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('corner', new BufferAttribute(corner, 2));
  geometry.setAttribute('halo', new BufferAttribute(halo, 4));
  geometry.setAttribute('lamp', new BufferAttribute(lamp, 2));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 2;
  return geometry;
}

/** Light falling out of the doorway onto the steps: a fan of soft planes. */
function shaftGeometry(): BufferGeometry {
  const writer = new MeshWriter();
  const half = LIBRARY.doorway.width / 2;
  for (const x of [-0.75, -0.35, 0.05, 0.42, 0.8]) {
    const k = writer.vertexCount;
    const top: V3 = [x * half, LIBRARY.doorway.height - 0.2, FACADE_Z - 0.6];
    const low: V3 = [x * half * 0.9, 0.1, FACADE_Z - 0.6];
    const farTop: V3 = [x * half * 1.6, 0.4, FACADE_Z + 2.2];
    const farLow: V3 = [x * half * 1.7, -0.42, FACADE_Z + 1.9];
    writer.vertex(...low, 0, 0, 1, 0, 0); writer.vertex(...top, 0, 0, 1, 1, 0); writer.vertex(...farTop, 0, 0, 1, 1, 1); writer.vertex(...farLow, 0, 0, 1, 0, 1);
    writer.quadIndices(k, k + 1, k + 2, k + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(writer.positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(writer.uvs), 2));
  geometry.setIndex(writer.indices);
  return geometry;
}

/** The candle flames, merged: Astra's lathed teardrop per flame, each vertex knowing its root and lamp. */
function flameGeometry(flames: readonly Flame[], sides = 10): BufferGeometry {
  const rings = FLAME_PROFILE.length, perFlame = rings * (sides + 1);
  const position = new Float32Array(flames.length * perFlame * 3), normal = new Float32Array(flames.length * perFlame * 3);
  const base = new Float32Array(flames.length * perFlame * 4), lamp = new Float32Array(flames.length * perFlame * 2);
  const index: number[] = [];
  flames.forEach((flame, f) => {
    const k = 0.22 * flame.scale / 0.22;
    for (let j = 0; j < rings; j++) {
      const [r, h] = FLAME_PROFILE[j], [r0, h0] = FLAME_PROFILE[Math.max(0, j - 1)], [r1, h1] = FLAME_PROFILE[Math.min(rings - 1, j + 1)];
      const dr = r1 - r0, dh = h1 - h0, length = Math.hypot(dr, dh) || 1;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), v = f * perFlame + j * (sides + 1) + i;
        position.set([flame.base[0] + c * r * k, flame.base[1] + h * k, flame.base[2] + s * r * k], v * 3);
        normal.set([c * dh / length, -dr / length, s * dh / length], v * 3);
        base.set([flame.base[0], flame.base[1], flame.base[2], flame.scale], v * 4);
        lamp.set([flame.lamp, flame.seed], v * 2);
      }
    }
    for (let j = 0; j + 1 < rings; j++) for (let i = 0; i < sides; i++) {
      const a = f * perFlame + j * (sides + 1) + i, b = a + sides + 1;
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('base', new BufferAttribute(base, 4));
  geometry.setAttribute('lamp', new BufferAttribute(lamp, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Dust drifting in the light, as small eye-facing quads, in a box (x, y, z ranges) of the room's frame. */
function dustGeometry(count: number, box: readonly [number, number, number, number, number, number] = [-1.2, 1.2, 0.2, 3.1, FACADE_Z - 1.1, FACADE_Z + 1.5]): BufferGeometry {
  let seed = 12345;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const position = new Float32Array(count * 12), corner = new Float32Array(count * 8), seeds = new Float32Array(count * 8), index = new Uint16Array(count * 6);
  for (let i = 0; i < count; i++) {
    const p: V3 = [box[0] + random() * (box[1] - box[0]), box[2] + random() * (box[3] - box[2]), box[4] + random() * (box[5] - box[4])];
    const s = [random(), random()];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([cx, cy], k) => { position.set(p, (i * 4 + k) * 3); corner.set([cx, cy], (i * 4 + k) * 2); seeds.set(s, (i * 4 + k) * 2); });
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('corner', new BufferAttribute(corner, 2));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 2));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The book block every shelved book is drawn from: spine (face 0), top (1), sides (2); x across, y up, z back. */
export function bookGeometry(): BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], face: number[] = [], index: number[] = [];
  const quad = (corners: number[][], normal: number[], uvs: number[][], f: number) => {
    const k = p.length / 3;
    corners.forEach((c, i) => { p.push(...c); n.push(...normal); uv.push(...uvs[i]); face.push(f); });
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  quad([[-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 0);
  quad([[-0.5, 1, 0], [0.5, 1, 0], [0.5, 1, -1], [-0.5, 1, -1]], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]], 1);
  quad([[0.5, 0, 0], [0.5, 0, -1], [0.5, 1, -1], [0.5, 1, 0]], [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 2);
  quad([[-0.5, 0, -1], [-0.5, 0, 0], [-0.5, 1, 0], [-0.5, 1, -1]], [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 2);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('face', new BufferAttribute(new Float32Array(face), 1));
  geometry.setIndex(index);
  return geometry;
}

const matrix = new Matrix4(), quaternion = new Quaternion(), position = new Vector3(), scale = new Vector3(), up = new Vector3(0, 1, 0);
const colour = new Color();

/** Writes one slot's matrix (hidden when `hidden`, slid `slide` metres out of its row toward the room's centre). */
export function writeSlot(mesh: InstancedMesh, index: number, slot: BookSlot, hidden = false, slide = 0): void {
  const place = slotPlacement(slot);
  position.set(place.position[0], place.position[1], place.position[2]);
  quaternion.setFromAxisAngle(up, place.yaw);
  // The book's +z (its spine face) points to the room's centre: slide along it.
  if (slide) position.x += Math.sin(place.yaw) * slide, position.z += Math.cos(place.yaw) * slide;
  scale.set(hidden ? 0 : slot.width, hidden ? 0 : slot.height, hidden ? 0 : slot.depth);
  mesh.setMatrixAt(index, matrix.compose(position, quaternion, scale));
}

/** A cloth's instance colour: its linear value (room.ts clothLinear), written as linear so nothing converts it again. */
export function setCloth(mesh: InstancedMesh, index: number, hex: string): void {
  const [r, g, b] = clothLinear(hex);
  mesh.setColorAt(index, colour.setRGB(r, g, b, LinearSRGBColorSpace));
}

/** Fills an instanced mesh from slots: matrices, cloth colours, and per book its style, title cell, side and lettering. */
export function fillBooks(mesh: InstancedMesh, slots: readonly BookSlot[]): void {
  const book = mesh.geometry.getAttribute('book') as InstancedBufferAttribute;
  mesh.count = Math.min(slots.length, mesh.instanceMatrix.count);
  for (let i = 0; i < mesh.count; i++) {
    const slot = slots[i];
    writeSlot(mesh, i, slot);
    setCloth(mesh, i, slot.cloth);
    book.setXYZW(i, slot.style, slot.rank, slot.side, slot.light ? 1 : 0);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  book.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/**
 * A tray book's matrix in the desk top's frame: standing in the trough (its height along the top's normal, so it
 * leans back with the slope), its spine face toward the visitor at TRAY.front, `forward` metres nearer when hovered.
 */
export function trayMatrix(cell: TrayCell, slot: BookSlot, forward: number, out: Matrix4): Matrix4 {
  // Book frame: x across, y up (its height), z out of the spine; here y -> the top's normal leaned back by TRAY.lean
  // (up the slope), z -> toward the visitor, square to it.
  const c = Math.cos(TRAY.lean), s = Math.sin(TRAY.lean);
  out.makeBasis(position.set(1, 0, 0), scale.set(0, s, c), up.set(0, -c, s));
  out.scale(scale.set(slot.width, slot.height, slot.depth));
  // Leaning back it rests on its back edge, its foot lifted by depth * sin(lean) (the trough's lip hides the gap).
  out.setPosition(cell.x, TRAY.front - forward, TRAY.floor + slot.depth * s);
  up.set(0, 1, 0);
  return out;
}

function booksMesh(material: ShaderMaterial, capacity: number): InstancedMesh {
  const geometry = bookGeometry();
  geometry.setAttribute('book', new InstancedBufferAttribute(new Float32Array(capacity * 4), 4));
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.setColorAt(0, colour.set('#ffffff'));
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = ROOM_ORDER;
  return mesh;
}

/** Builds every object of the library once. */
export function buildLibraryObjects(uniforms: LibraryUniforms, textures: SurfaceTextures, spines: Texture, posture: LibraryPosture, labelTexture: Texture, trayTextures: { spines: Texture; caption: Texture }): LibraryObjects {
  const materials: Material[] = [], geometries: BufferGeometry[] = [];
  let meshes = 0, triangles = 0;
  const visitor = new Group(); visitor.name = 'Chronicles_Library';
  const room = new Group(); room.name = 'Chronicles_Library_Room';
  visitor.add(room);
  const surfaceMaterials = new Map<Surface, ShaderMaterial>();
  const materialFor = (surface: Surface): ShaderMaterial => {
    let material = surfaceMaterials.get(surface);
    if (!material) {
      const t = textures[surface];
      material = surface === 'emissive' ? flameMaterial(uniforms)
        : surfaceMaterial(uniforms, { map: t.map, tile: t.tile, tint: t.tint, alphaCut: surface === 'text' || surface === 'rug', glow: surface === 'text' ? 0.55 : surface === 'rose' ? 1.1 : 0 });
      surfaceMaterials.set(surface, material);
      materials.push(material);
    }
    return material;
  };
  const writers: Writers = buildArchitecture(createWriters());
  const glows = buildFittings(writers);
  // The rug under the visitor and the rose window's glass.
  writers.rug.quadUv([[-1.45, 0.006, 1.45], [1.45, 0.006, 1.45], [1.45, 0.006, -1.45], [-1.45, 0.006, -1.45]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const roseZ = -ROOM.doorWall + 0.025, rr = LIBRARY.rose.radius, ry = LIBRARY.rose.height;
  writers.rose.quadUv([[-rr, ry - rr, roseZ], [rr, ry - rr, roseZ], [rr, ry + rr, roseZ], [-rr, ry + rr, roseZ]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const surfaces: Mesh[] = [];
  for (const surface of SURFACES) {
    const writer = writers[surface];
    if (writer.vertexCount === 0) continue;
    // Outside the door wall the portal's night light (portal-light.ts): moon, the lintel's grazing light, gilt, bronze.
    const geometry = toGeometry(bake(writer, portalBake(surface, LIBRARY_BAKE)));
    geometries.push(geometry);
    const mesh = new Mesh(geometry, materialFor(surface));
    mesh.name = `Library_${surface}`;
    mesh.renderOrder = ROOM_ORDER;
    mesh.matrixAutoUpdate = false;
    room.add(mesh); surfaces.push(mesh);
    meshes++; triangles += writer.triangleCount;
  }
  // The leaves, each on its hinge.
  const leafMaterials: ShaderMaterial[] = [];
  const leaf = (side: 'left' | 'right'): Group => {
    const pivot = new Group(); pivot.name = `Library_Leaf_${side}`;
    const pose = leafPose(side, 0);
    pivot.position.set(...pose.hinge);
    const oak = new MeshWriter(), metal = new MeshWriter();
    buildLeaf(side, oak, metal);
    for (const [writer, surface] of [[oak, 'oak'], [metal, 'bronze']] as const) {
      const leafBase: BakeSpec = { lights: [], ambient: (_p, n) => n[2] >= 0 ? NIGHT_AMBIENT.map((v) => v * 0.8) as unknown as V3 : ROOM_AMBIENT };
      const geometry = toGeometry(bake(writer, portalBake(surface, leafBase, { hinge: pose.hinge })));
      geometries.push(geometry);
      const t = textures[surface];
      const material = surfaceMaterial(uniforms, { map: t.map, tile: t.tile, tint: t.tint });
      materials.push(material); leafMaterials.push(material);
      const mesh = new Mesh(geometry, material);
      mesh.renderOrder = ROOM_ORDER;
      pivot.add(mesh);
      meshes++; triangles += writer.triangleCount;
    }
    room.add(pivot);
    return pivot;
  };
  const leaves = { left: leaf('left'), right: leaf('right'), materials: leafMaterials };
  // Books: the articles (pointed at, taken down) and the other volumes.
  const books = bookMaterial(uniforms, spines);
  materials.push(books);
  const articles = booksMesh(books, 640), volumes = booksMesh(books, 3200);
  articles.name = 'Library_Articles'; volumes.name = 'Library_Volumes';
  geometries.push(articles.geometry, volumes.geometry);
  room.add(articles, volumes);
  // Halos, light shafts and dust.
  const haloMesh = new Mesh(haloGeometry(glows.halos), haloMaterial(uniforms));
  haloMesh.renderOrder = ROOM_ORDER + 5; haloMesh.frustumCulled = false;
  const flames = new Mesh(flameGeometry(glows.flames), candleFlameMaterial(uniforms));
  flames.renderOrder = ROOM_ORDER + 1; flames.frustumCulled = false; flames.raycast = () => undefined;
  const roomDust = new Mesh(dustGeometry(260, [-3.0, 3.0, 0.3, 4.2, -3.0, 2.6]), dustMaterial(uniforms));
  roomDust.renderOrder = ROOM_ORDER + 6; roomDust.frustumCulled = false;
  const shafts = new Mesh(shaftGeometry(), shaftMaterial(uniforms));
  shafts.renderOrder = ROOM_ORDER + 4;
  const dust = new Mesh(dustGeometry(180), dustMaterial(uniforms));
  dust.renderOrder = ROOM_ORDER + 6; dust.frustumCulled = false;
  for (const mesh of [haloMesh, flames, shafts, dust, roomDust]) { geometries.push(mesh.geometry); materials.push(mesh.material as Material); room.add(mesh); }
  // The night round the portal: beyond arm's reach, so the visitor's hands stay in view.
  const nightMaterial = new MeshBasicMaterial({ color: NIGHT, side: BackSide, transparent: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, opacity: 0, depthWrite: false, toneMapped: false });
  const night = new Mesh(new SphereGeometry(1.0, 24, 12), nightMaterial);
  night.name = 'Library_Night'; night.renderOrder = NIGHT_ORDER; night.frustumCulled = false; night.raycast = () => undefined;
  geometries.push(night.geometry); materials.push(nightMaterial);
  visitor.add(night);
  // The desk beside the visitor, its controls and their hit areas.
  const desk = new Group(); desk.name = 'Library_Desk';
  const deskMaterials: ShaderMaterial[] = [];
  const deskWriters = { oak: new MeshWriter(), bronze: new MeshWriter(), emissive: new MeshWriter(), text: new MeshWriter() };
  const dialWriters = { bronze: new MeshWriter(), text: new MeshWriter() };
  const trayLabelWriter = new MeshWriter(), turnerWriters = { previous: new MeshWriter(), next: new MeshWriter() };
  const trayWriters = { oak: new MeshWriter(), bronze: new MeshWriter(), caption: new MeshWriter() };
  const deskGlows = createGlows();
  const top = deskPose(posture).top;
  buildDesk(top, deskWriters.oak, deskWriters.bronze, deskWriters.emissive, deskGlows);
  const frame = deskTopFrame(top);
  const onTop = (writer: MeshWriter, build: () => void) => writer.transform(frame.rotation, frame.origin, build);
  onTop(deskWriters.bronze, () => onTop(deskWriters.text, () => onTop(dialWriters.bronze, () => onTop(dialWriters.text, () => onTop(trayLabelWriter, () =>
    onTop(turnerWriters.previous, () => onTop(turnerWriters.next, () => buildDeskControls(deskWriters.bronze, deskWriters.text, dialWriters, trayLabelWriter, turnerWriters))))))));
  const deskMaterialFor = new Map<string, ShaderMaterial>();
  const deskMesh = (writer: MeshWriter, key: Surface, parent: Group): Mesh => {
    const geometry = toGeometry(bake(writer, INSIDE_BAKE));
    geometries.push(geometry);
    let material = deskMaterialFor.get(key);
    if (!material) {
      const t = textures[key];
      material = key === 'emissive' ? flameMaterial(uniforms) : surfaceMaterial(uniforms, { map: t.map, tile: t.tile, tint: t.tint, alphaCut: key === 'text', glow: key === 'text' ? 0.35 : 0 });
      materials.push(material);
      if (key !== 'emissive') deskMaterials.push(material);
      deskMaterialFor.set(key, material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = ROOM_ORDER;
    parent.add(mesh);
    meshes++; triangles += writer.triangleCount;
    return mesh;
  };
  for (const [key, writer] of Object.entries(deskWriters) as [Surface, MeshWriter][]) deskMesh(writer, key, desk);
  const dials = new Group(); dials.name = 'Library_Desk_Dials';
  deskMesh(dialWriters.bronze, 'bronze', dials); deskMesh(dialWriters.text, 'text', dials);
  desk.add(dials);
  const trayLabel = deskMesh(trayLabelWriter, 'text', desk);
  trayLabel.geometry.setDrawRange(0, 6);
  const turners = { previous: deskMesh(turnerWriters.previous, 'bronze', desk), next: deskMesh(turnerWriters.next, 'bronze', desk) };
  turners.previous.visible = turners.next.visible = false;
  // Hit areas: invisible plates a little proud of each control, so a ray or a fingertip finds them.
  const hitMaterial = new MeshBasicMaterial({ visible: false });
  materials.push(hitMaterial);
  const topFrame = new Group();
  topFrame.matrixAutoUpdate = false;
  topFrame.matrix.set(frame.rotation[0], frame.rotation[1], frame.rotation[2], frame.origin[0], frame.rotation[3], frame.rotation[4], frame.rotation[5], frame.origin[1], frame.rotation[6], frame.rotation[7], frame.rotation[8], frame.origin[2], 0, 0, 0, 1);
  desk.add(topFrame);
  const deskHits = DESK_CONTROLS.map((control, index) => {
    const place = deskControlPlace(index);
    const geometry = new PlaneGeometry(place.w + 0.012, place.h + (control.kind === 'section' ? 0.04 : 0.012));
    geometries.push(geometry);
    const hit = new Mesh(geometry, hitMaterial);
    hit.position.set(place.x, place.y - (control.kind === 'section' ? 0.018 : 0), 0.012);
    hit.name = `Library_Desk_${control.kind === 'section' ? control.section : control.kind}`;
    topFrame.add(hit);
    return hit;
  });
  const glowMaterial = new MeshBasicMaterial({ color: new Color(1.0, 0.7, 0.35), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor });
  const deskGlow = new Mesh(new PlaneGeometry(1, 1), glowMaterial);
  deskGlow.visible = false; deskGlow.renderOrder = ROOM_ORDER + 7; deskGlow.raycast = () => undefined;
  geometries.push(deskGlow.geometry); materials.push(glowMaterial);
  topFrame.add(deskGlow);
  // The tray: its trough and caption in the desk top's frame, its books instanced in that frame.
  // The trough is baked in the desk's frame (so the desk's materials light it where it stands); the books stand in a
  // group carrying the top's frame.
  const trayGroup = new Group(); trayGroup.name = 'Library_Tray'; trayGroup.visible = false;
  onTop(trayWriters.oak, () => onTop(trayWriters.bronze, () => onTop(trayWriters.caption, () => buildTrayTrough(trayWriters.oak, trayWriters.bronze, trayWriters.caption))));
  deskMesh(trayWriters.oak, 'oak', trayGroup); deskMesh(trayWriters.bronze, 'bronze', trayGroup);
  const captionMaterial = new MeshBasicMaterial({ map: trayTextures.caption, toneMapped: false });
  const captionGeometry = toGeometry(bake(trayWriters.caption, INSIDE_BAKE));
  const caption = new Mesh(captionGeometry, captionMaterial);
  caption.name = 'Library_Tray_Caption'; caption.renderOrder = ROOM_ORDER; caption.raycast = () => undefined;
  geometries.push(captionGeometry); materials.push(captionMaterial);
  trayGroup.add(caption);
  const trayMaterial = bookMaterial(uniforms, trayTextures.spines, TRAY_ATLAS_SHAPE);
  materials.push(trayMaterial);
  const trayBooks = booksMesh(trayMaterial, TRAY.maxBooks);
  trayBooks.name = 'Library_Tray_Books';
  geometries.push(trayBooks.geometry);
  // The books carry the top's frame themselves (an entity's object hangs directly from its parent's, see the runtime),
  // directly under the desk; they are shown with the tray.
  topFrame.matrix.decompose(trayBooks.position, trayBooks.quaternion, trayBooks.scale);
  trayBooks.visible = false;
  desk.add(trayBooks);
  desk.add(trayGroup);
  meshes += 2;
  visitor.add(desk);
  // The book taken down, and the label for the book pointed at.
  const heroWriter = new MeshWriter();
  buildHeroBook(heroWriter);
  const heroGeometry = toGeometry(bake(heroWriter, INSIDE_BAKE));
  const heroMaterial = heroBookMaterial(uniforms);
  const hero = new Mesh(heroGeometry, heroMaterial);
  hero.name = 'Library_Taken_Book'; hero.visible = false; hero.frustumCulled = false; hero.renderOrder = ROOM_ORDER;
  hero.raycast = () => undefined;
  geometries.push(heroGeometry); materials.push(heroMaterial);
  visitor.add(hero);
  const labelMaterial = new MeshBasicMaterial({ map: labelTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const label = new Mesh(new PlaneGeometry(0.46, 0.46 * 224 / 768), labelMaterial);
  label.name = 'Library_Book_Label'; label.visible = false; label.renderOrder = 1e5; label.raycast = () => undefined;
  geometries.push(label.geometry); materials.push(labelMaterial);
  visitor.add(label);
  meshes += 2 + 4; triangles += 0;
  return {
    visitor, room, surfaces, leaves, articles, volumes, articleSlots: [], volumeSlots: [], bookMaterial: books, halos: haloMesh, flames, shafts, dust, roomDust,
    roomFlames: glows.flames, deskFlames: deskGlows.flames, night,
    desk, deskMaterials, deskHits, deskGlow, dials, trayLabel, turners, tray: { group: trayGroup, books: trayBooks, material: trayMaterial, caption },
    hero, heroMaterial, label, materials, geometries, counts: { meshes, triangles },
  };
}
