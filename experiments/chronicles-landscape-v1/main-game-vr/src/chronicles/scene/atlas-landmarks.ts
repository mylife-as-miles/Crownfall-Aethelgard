import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group,
  IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3,
} from '@iwsdk/core';
import { createAtlasInstances, type AtlasShape } from '../../../../shared/chronicles/archive/landscape';
import { RELIEF_ASPECT } from '../../../../shared/chronicles/archive/relief';

/** Same grounded landmarks as desktop, with a lighter forest LOD and baked daylight. */
export function createAtlasLandmarks(width: number, rows: number) {
  const group = new Group(); group.name = 'Atlas settlements and forests';
  const owned: { dispose(): void }[] = [];
  const shapes: Record<AtlasShape, BufferGeometry> = {
    block: new BoxGeometry(1, 1, 1), round: new CylinderGeometry(.5, .5, 1, 8),
    spire: new ConeGeometry(.5, 1, 8), pyramid: new ConeGeometry(Math.SQRT1_2, 1, 4),
    pine: new ConeGeometry(.5, 1, 6), canopy: new IcosahedronGeometry(.5, 0), rock: new IcosahedronGeometry(.5, 0),
  };
  const light = new Vector3(-.45, .8, .4).normalize();
  for (const [name, geometry] of Object.entries(shapes)) {
    if (name === 'pyramid') geometry.rotateY(Math.PI / 4);
    geometry.translate(0, .5, 0);
    const normal = geometry.getAttribute('normal'), colors = new Float32Array(normal.count * 3);
    for (let i = 0; i < normal.count; i++) {
      const shade = .55 + .65 * Math.max(0, normal.getX(i) * light.x + normal.getY(i) * light.y + normal.getZ(i) * light.z);
      colors.set([shade, shade, shade], i * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3)); owned.push(geometry);
  }
  const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0 }); owned.push(material);
  const instances = createAtlasInstances('quest'), rowPeaks = new Float32Array(rows + 1).fill(-Infinity);
  const matrix = new Matrix4(), rotation = new Quaternion(), axis = new Vector3(0, 1, 0);
  const position = new Vector3(), scale = new Vector3(), color = new Color();
  for (const shape of Object.keys(shapes) as AtlasShape[]) {
    const batch = instances.filter((item) => item.shape === shape);
    if (!batch.length) continue;
    const mesh = new InstancedMesh(shapes[shape], material, batch.length); mesh.name = `Atlas ${shape}`;
    batch.forEach((item, index) => {
      position.fromArray(item.position).multiplyScalar(width); scale.fromArray(item.scale).multiplyScalar(width);
      rotation.setFromAxisAngle(axis, item.yaw); matrix.compose(position, rotation, scale);
      mesh.setMatrixAt(index, matrix); mesh.setColorAt(index, color.set(item.color));
      const from = Math.max(0, Math.floor((item.position[2] / RELIEF_ASPECT + .5 - item.scale[2] / RELIEF_ASPECT / 2) * rows));
      const to = Math.min(rows, Math.ceil((item.position[2] / RELIEF_ASPECT + .5 + item.scale[2] / RELIEF_ASPECT / 2) * rows));
      for (let r = from; r <= to; r++) rowPeaks[r] = Math.max(rowPeaks[r], position.y + scale.y);
    });
    mesh.computeBoundingSphere(); owned.push(mesh); group.add(mesh);
  }
  return { group, material, owned, rowPeaks };
}
