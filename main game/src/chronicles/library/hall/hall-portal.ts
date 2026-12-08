// The library's front (docs/chronicles/ENCYCLOPEDIA.md, "The entrance"): the carved limestone face with its
// fluted pilasters, its entablature and the library's name cut and gilded in the frieze; an arched niche either
// side with the creator's library guardian standing in it; the three steps; and the two tall oak doors with raised
// panels, iron strap hinges, bronze ring pulls and the four powers' devices cast in relief on their medallions.
// The geometry is built once on the CPU (portalGeometry); portalMeshes puts it in a scene for one build.
import * as THREE from "three";
import { at, ball, DOOR, doorLeaf, extrude, flutedShaft, HALL, merge, metres, mirrorX, rod, span, type LeafParts } from "./hall-geometry";
import { FLOOR, OPEN, PIVOT } from "./hall-layout";

/** Where the guardians stand: the foot of each niche, on its sill. */
export const NICHES = [-5.75, 5.75].map((x) => new THREE.Vector3(x, 0.92, -0.42));
const NICHE = { half: 0.8, sill: 0.9, spring: 4.45, depth: 0.9 } as const;
/** How far the face runs either side of the doors. */
const FACE = 11;

export interface PortalGeometry {
  readonly limestone: THREE.BufferGeometry;
  readonly dressed: THREE.BufferGeometry;
  readonly basalt: THREE.BufferGeometry;
  readonly carved: THREE.BufferGeometry;
  readonly ground: THREE.BufferGeometry;
  readonly lining: THREE.BufferGeometry;
  /** The niches' backs, a darker stone in shadow. */
  readonly niche: THREE.BufferGeometry;
  readonly leaves: readonly [LeafParts, LeafParts];
}

/** A wall face from x0 to x1 (z from -depth to 0), its arched niches cut `cut` deep. */
function wallWithNiches(x0: number, x1: number, niches: readonly number[]): THREE.BufferGeometry[] {
  const shape = new THREE.Shape();
  shape.moveTo(x0, 0); shape.lineTo(x1, 0); shape.lineTo(x1, 11); shape.lineTo(x0, 11); shape.closePath();
  for (const cx of niches) {
    const hole = new THREE.Path();
    hole.moveTo(cx - NICHE.half, NICHE.sill);
    hole.lineTo(cx + NICHE.half, NICHE.sill);
    hole.lineTo(cx + NICHE.half, NICHE.spring);
    hole.absarc(cx, NICHE.spring, NICHE.half, 0, Math.PI, false);
    hole.lineTo(cx - NICHE.half, NICHE.sill);
    shape.holes.push(hole);
  }
  const front = extrude(shape, NICHE.depth);
  front.translate(0, 0, -NICHE.depth);
  const back = new THREE.Shape();
  back.moveTo(x0, 0); back.lineTo(x1, 0); back.lineTo(x1, 11); back.lineTo(x0, 11); back.closePath();
  const rear = extrude(back, HALL.wall - NICHE.depth);
  rear.translate(0, 0, -HALL.wall);
  return [front, rear];
}

export function portalGeometry(): PortalGeometry {
  const leftNiches = NICHES.filter((n) => n.x < 0).map((n) => n.x), rightNiches = NICHES.filter((n) => n.x > 0).map((n) => n.x);
  const limestone = [...wallWithNiches(-FACE, -OPEN.half, leftNiches), ...wallWithNiches(OPEN.half, FACE, rightNiches), span(-OPEN.half, OPEN.top, -HALL.wall, OPEN.half, 11, 0, "x")];
  limestone.push(span(-2.9, 8.04, 0, 2.9, 9.62, 0.12, "x"));
  const dressed: THREE.BufferGeometry[] = [], basalt: THREE.BufferGeometry[] = [], niche: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const lo = Math.min, hi = Math.max;
    const inner = side * OPEN.half, outer = side * (OPEN.half + 0.38), step = side * (OPEN.half + 0.12), ear = side * (OPEN.half + 0.5);
    dressed.push(span(lo(inner, outer), FLOOR, 0, hi(inner, outer), OPEN.top, 0.1, "y"));
    dressed.push(span(lo(inner, step), FLOOR, 0.1, hi(inner, step), OPEN.top, 0.14, "y"));
    dressed.push(span(lo(outer, ear), OPEN.top + 0.16, 0, hi(outer, ear), OPEN.top + 0.38, 0.1, "y"));
  }
  dressed.push(span(-OPEN.half - 0.38, OPEN.top, 0, OPEN.half + 0.38, OPEN.top + 0.38, 0.1, "x"));
  dressed.push(span(-OPEN.half - 0.12, OPEN.top, 0.1, OPEN.half + 0.12, OPEN.top + 0.12, 0.14, "x"));
  dressed.push(span(-0.21, OPEN.top - 0.02, 0, 0.21, OPEN.top + 0.56, 0.2, "y"));
  for (const cx of [-2.75, 2.75]) {
    basalt.push(span(cx - 0.46, 0, 0, cx + 0.46, 0.72, 0.32, "x"));
    dressed.push(span(cx - 0.43, 0.72, 0, cx + 0.43, 0.8, 0.28, "x"), span(cx - 0.4, 0.8, 0, cx + 0.4, 0.86, 0.25, "x"));
    dressed.push(at(flutedShaft(0.72, 0.2, 5.14), cx, 0.86, 0));
    dressed.push(span(cx - 0.39, 6.0, 0, cx + 0.39, 6.07, 0.23, "x"), span(cx - 0.43, 6.07, 0, cx + 0.43, 6.2, 0.26, "x"), span(cx - 0.47, 6.2, 0, cx + 0.47, 6.34, 0.31, "x"));
  }
  dressed.push(span(-3.4, 6.34, 0, 3.4, 6.52, 0.26, "x"), span(-3.4, 6.52, 0, 3.4, 6.72, 0.29, "x"), span(-3.42, 6.72, 0, 3.42, 6.78, 0.32, "x"));
  dressed.push(span(-3.4, 6.78, 0, 3.4, 7.42, 0.26, "x"));
  dressed.push(span(-3.46, 7.42, 0, 3.46, 7.5, 0.34, "x"), span(-3.5, 7.5, 0, 3.5, 7.64, 0.31, "x"));
  for (let x = -3.42; x <= 3.42; x += 0.14) dressed.push(span(x - 0.04, 7.5, 0.31, x + 0.04, 7.63, 0.42, "y"));
  dressed.push(span(-3.62, 7.64, 0, 3.62, 7.92, 0.62, "x"), span(-3.66, 7.92, 0, 3.66, 8.04, 0.68, "x"));
  for (const x of [-3.06, 3.06]) dressed.push(at(rod(0.17, 0.04, 28), x, 7.1, 0.28, Math.PI / 2), at(ball(0.05, 12), x, 7.1, 0.3));
  dressed.push(span(-3.0, 9.62, 0, 3.0, 9.78, 0.22, "x"));
  // A string course across the whole face at the entablature's foot, and a plinth course of dressed stone.
  dressed.push(span(-FACE, 6.34, 0, -3.4, 6.5, 0.12, "x"), span(3.4, 6.34, 0, FACE, 6.5, 0.12, "x"));
  dressed.push(span(-FACE, 0.5, 0, -2.28, 0.62, 0.1, "x"), span(2.28, 0.5, 0, FACE, 0.62, 0.1, "x"));
  // The niches: a sill on a corbel, moulded jambs, an archivolt with its keystone; their backs in shade.
  for (const n of NICHES) {
    const cx = n.x, { half, sill, spring } = NICHE;
    dressed.push(span(cx - half - 0.12, sill - 0.12, 0, cx + half + 0.12, sill, 0.16, "x"), span(cx - half + 0.1, sill - 0.32, 0, cx + half - 0.1, sill - 0.12, 0.09, "x"));
    for (const s of [-1, 1]) dressed.push(span(cx + s * (half + 0.13) - 0.065, sill, 0, cx + s * (half + 0.13) + 0.065, spring, 0.07, "y"));
    dressed.push(at(metres(new THREE.TorusGeometry(half + 0.13, 0.075, 8, 32, Math.PI), 1, 0.4), cx, spring, 0.0));
    dressed.push(span(cx - 0.11, spring + half + 0.02, 0, cx + 0.11, spring + half + 0.36, 0.13, "y"));
    // A shell-fluted head and a plain back, slightly inside the wall's cut so no seam shows.
    const back = new THREE.Shape();
    back.moveTo(cx - half, sill); back.lineTo(cx + half, sill); back.lineTo(cx + half, spring); back.absarc(cx, spring, half, 0, Math.PI, false); back.closePath();
    niche.push(at(new THREE.ShapeGeometry(back, 24), 0, 0, -NICHE.depth + 0.004));
    for (let k = 1; k < 9; k++) {
      const a = (k / 9) * Math.PI;
      niche.push(at(rod(0.018, half * 0.92, 5), cx + Math.cos(a) * half * 0.5, spring + Math.sin(a) * half * 0.5, -NICHE.depth + 0.02, 0, 0, a - Math.PI / 2));
    }
  }
  basalt.push(span(-FACE, 0, 0, FACE, 0.5, 0.06, "x"));
  basalt.push(span(-2.28, 0, 0, 2.28, FLOOR, 0.45, "x"), span(-2.28, 0, 0.45, 2.28, FLOOR - 0.16, 0.9, "x"), span(-2.28, 0, 0.9, 2.28, FLOOR - 0.32, 1.35, "x"));
  basalt.push(span(-OPEN.half, FLOOR - 0.1, -HALL.wall, OPEN.half, FLOOR, 0, "x"));
  const carved = new THREE.PlaneGeometry(1.2, 1.2);
  { const uv = carved.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.2, uv.getY(i) * 1.2); }
  const ground = metres(new THREE.PlaneGeometry(40, 30), 40, 30);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, 14.5);

  const leaves: [LeafParts, LeafParts] = [doorLeaf(["aethelgard", "korvenia"]), doorLeaf(["solforiz", "kwind-09"])];
  leaves[1] = { oak: mirrorX(leaves[1].oak), iron: mirrorX(leaves[1].iron), bronze: mirrorX(leaves[1].bronze), patina: mirrorX(leaves[1].patina) };
  // The oak lining runs from the face to the doors' pivots; behind them the reveals are bare stone, so a leaf opened
  // past square folds back into its reveal.
  const lining = merge([
    span(-OPEN.half, FLOOR, PIVOT.z, -PIVOT.x, OPEN.top, 0, "y"), span(PIVOT.x, FLOOR, PIVOT.z, OPEN.half, OPEN.top, 0, "y"),
    span(-OPEN.half, FLOOR + DOOR.height + 0.01, -HALL.wall, OPEN.half, OPEN.top, 0, "x"),
    span(-PIVOT.x, FLOOR, -0.18, -PIVOT.x + 0.04, OPEN.top, -0.1, "y"), span(PIVOT.x - 0.04, FLOOR, -0.18, PIVOT.x, OPEN.top, -0.1, "y"),
    span(-PIVOT.x, FLOOR + DOOR.height + 0.01 - 0.05, -0.18, PIVOT.x, FLOOR + DOOR.height + 0.01, -0.1, "x"),
  ]);
  return {
    limestone: merge(limestone), dressed: merge(dressed), basalt: merge(basalt), carved: at(carved, 0, 8.83, 0.125), ground, lining,
    niche: merge(niche), leaves,
  };
}

export interface PortalMaterials {
  readonly limestone: THREE.Material;
  readonly dressed: THREE.Material;
  readonly carved: THREE.Material;
  readonly basalt: THREE.Material;
  readonly ground: THREE.Material;
  readonly niche: THREE.Material;
  readonly oakDark: THREE.Material;
  readonly oakDoor: THREE.Material;
  readonly iron: THREE.Material;
  readonly doorBronze: THREE.Material;
  readonly patina: THREE.Material;
  readonly inscription: THREE.Material;
  readonly seam: THREE.MeshBasicMaterial;
}

export interface Portal {
  readonly leaves: readonly [THREE.Group, THREE.Group];
  readonly seam: THREE.Mesh;
}

type Add = (geometry: THREE.BufferGeometry, material: THREE.Material, options?: { cast?: boolean; receive?: boolean }) => THREE.Mesh;

/** The front in a scene: its stone, the name in the frieze, the doors on their pivots and the light at their seam. */
export function portalMeshes(scene: THREE.Scene, geometry: PortalGeometry, materials: PortalMaterials, add: Add): Portal {
  add(geometry.limestone, materials.limestone, { cast: true });
  add(geometry.dressed, materials.dressed, { cast: true });
  add(geometry.basalt, materials.basalt);
  add(geometry.carved, materials.carved);
  add(geometry.ground, materials.ground);
  add(geometry.niche, materials.niche);
  const inscriptionPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 0.6), materials.inscription);
  inscriptionPlane.position.set(0, 7.1, 0.2615);
  inscriptionPlane.renderOrder = 2;
  scene.add(inscriptionPlane);
  add(geometry.lining, materials.oakDark, { cast: true });
  const leaves = geometry.leaves.map((parts, index) => {
    const group = new THREE.Group();
    group.position.set(index === 0 ? -PIVOT.x : PIVOT.x, FLOOR + 0.005, PIVOT.z);
    for (const [part, material] of [[parts.oak, materials.oakDoor], [parts.iron, materials.iron], [parts.bronze, materials.doorBronze], [parts.patina, materials.patina]] as const) {
      const mesh = new THREE.Mesh(part, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
    return group;
  }) as [THREE.Group, THREE.Group];
  const seam = new THREE.Mesh(merge([at(new THREE.PlaneGeometry(0.03, DOOR.height), 0, FLOOR + DOOR.height / 2, -0.32), at(new THREE.PlaneGeometry(PIVOT.x * 2, 0.025), 0, FLOOR + 0.012, -0.32)]), materials.seam);
  seam.renderOrder = 5;
  scene.add(seam);
  return { leaves, seam };
}

/** The guardians in their niches, from the creator's model (null when it could not be loaded). */
export function placeGuardians(scene: THREE.Scene, model: THREE.Object3D | null, material: THREE.Material): THREE.Object3D[] {
  if (!model) return [];
  return NICHES.map((at, index) => {
    const copy = model.clone(true);
    copy.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) { mesh.material = material; mesh.castShadow = true; mesh.receiveShadow = true; }
    });
    copy.scale.setScalar(0.78);
    copy.position.copy(at);
    // Each turned a little toward the doors.
    copy.rotation.y = index === 0 ? 0.18 : -0.18;
    copy.updateMatrixWorld(true);
    scene.add(copy);
    return copy;
  });
}
