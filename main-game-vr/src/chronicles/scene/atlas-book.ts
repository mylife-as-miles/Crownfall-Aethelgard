import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, type Texture } from '@iwsdk/core';
import {
  ATLAS_BOOK, atlasBookCenterX, atlasBookInteractive, atlasBookParts, createAtlasBookState, stepAtlasBook,
} from '../../../../shared/chronicles/archive/book';
import { atlasBookSurfaces } from '../../../../shared/chronicles/archive/book-surface';

/** Bound Atlas model using the shared hinge/paper simulation and a low-cost native material. */
export function createQuestAtlasBook(width: number, depth: number, texture: Texture) {
  const state = createAtlasBookState(), group = new Group(); group.name = 'Chronicles bound atlas';
  const uniforms = { uBookCurve: { value: state.curve }, uBookAngle: { value: state.angle }, uBookRelief: { value: state.relief }, uBookWidth: { value: width } };
  const pivot = new Group(), left = new Group(), right = new Group(), spine = new Group();
  pivot.position.y = ATLAS_BOOK.hinge * width; left.position.y = -ATLAS_BOOK.hinge * width;
  pivot.add(left); group.add(pivot, right, spine);
  // The archive uses baked lighting on Quest. The colour bake comes from the desktop PBR set.
  const material = new MeshBasicMaterial({ name: 'Atlas baked leather, bronze and paper', color: 0, map: texture, vertexColors: true, toneMapped: false });
  const parts = atlasBookParts(depth / width), geometries: BufferGeometry[] = [];
  for (const surface of atlasBookSurfaces(parts, width, depth)) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(surface.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(surface.normals, 3));
    geometry.setAttribute('uv', new BufferAttribute(surface.uvs, 2));
    const colors = new Float32Array(surface.normals.length);
    for (let i = 0; i < colors.length; i += 3) {
      const light = .76 + .22 * Math.abs(surface.normals[i + 1]) + .045 * surface.normals[i] + .025 * surface.normals[i + 2];
      colors[i] = colors[i + 1] = colors[i + 2] = light;
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.setIndex(new BufferAttribute(surface.indices, 1)); geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material); mesh.name = `${surface.side} ${surface.family}`;
    geometries.push(geometry); (surface.side === 'left' ? left : surface.side === 'right' ? right : spine).add(mesh);
  }
  return {
    state, group, uniforms,
    get centerX() { return atlasBookCenterX(state, parts) * width; },
    update(delta: number, still: boolean, reveal: number) {
      const moving = stepAtlasBook(state, delta, still);
      uniforms.uBookAngle.value = state.angle; uniforms.uBookRelief.value = state.relief;
      pivot.rotation.z = state.angle;
      group.position.x = -atlasBookCenterX(state, parts) * width;
      const closed = Math.abs(state.angle) / Math.PI; spine.scale.y = 1 + closed * 1.4; spine.position.y = closed * .075 * width;
      material.color.setScalar(reveal);
      return moving;
    },
    interactive: () => atlasBookInteractive(state),
    dispose() { for (const geometry of geometries) geometry.dispose(); material.dispose(); },
  };
}
