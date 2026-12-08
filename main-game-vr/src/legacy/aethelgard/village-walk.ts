// House Ealdholt's walk on Quest, pure (no IWSDK, no DOM, no storage): what counts as walkable ground in the village,
// where a viewer may stand or land, the safe start point, the walker the shared enter/teleport/leave sequence drives,
// and the near-hand tray's walk controls. The IWSDK adapter is ./village-walk-view.ts; the teleport arc, its landing
// rule, the sequence, the comfort mapping and the vignette are the Quest walk's own (../quest-walk.ts,
// shared/legacy/exploration/walk-xr.ts), shared with the fallback holding's walk.
//
// The village grows from the tabletop to life size around the viewer: the miniature's pivot takes the walk pose, so
// a village point lands one eye height under the viewer's eyes, and turning or teleporting changes that pose while
// the viewer stands still. Walking is presentation only: it never changes the house, the village or a save.
//
// Walkable ground is read from the village's own data. The model's landscape (its `LandscapeComponent` meshes, the
// terrain the village's certified routes and emergency stations are measured on) is the ground; its buildings, walls,
// rocks and props are solid; its water materials (water, pond, sea) are not ground; its plants are passed through.

import type { ExplorationPoint } from '../../../../shared/legacy/exploration/contract';
import { createWalkCharacter, WALK_CHARACTER_DEFAULTS } from '../../../../shared/legacy/exploration/walk';
import type { WalkArea, WalkCharacter, WalkCharacterState, WalkGroundHit, WalkIntent, WalkObstacle, WalkVec3, WalkWorld } from '../../../../shared/legacy/exploration/walk';
import { teleportTarget } from '../../../../shared/legacy/exploration/walk-xr';
import { createBvhWalkWorldFromObjects } from '../../../../shared/legacy/exploration/walk-bvh';
import type { BvhWalkWorld } from '../../../../shared/legacy/exploration/walk-bvh';
import { identifySourceVegetation } from '../../../../shared/legacy/aethelgard/environment/source-vegetation-kind';
import { EALDHOLT_VILLAGE_VIEWS } from '../../../../shared/legacy/aethelgard/village-views';
import { EALDHOLT_WALK_COPY } from '../../../../shared/legacy/aethelgard/walk-copy';
import type { QuestWalkComfort, QuestWalkHost } from '../quest-walk';
import { walkComfortProfile } from '../quest-walk';

// ------------------------------------------------------------------------------------------------- ground

/** A standing viewer's eyes above their feet at life size (the Quest walk's standing eye height). */
export const EALDHOLT_WALK_EYE_HEIGHT = 1.6;
/** The village core walk mode covers, source metres: the green, the well, the churchyard and the pond. */
export const EALDHOLT_WALK_REGION = Object.freeze({ minX: -60, maxX: 110, minY: -40, maxY: 80, minZ: -60, maxZ: 110 });
/** Most a standing surface may rise above the landscape under it: a step, a cobbled yard, a low platform. A roof, a
 * wall's top, a bridge or anything with a roof over it rises further and is not ground. */
export const EALDHOLT_WALK_GROUND_LIFT = 0.75;

export type VillageWalkSurface = 'terrain' | 'water' | 'solid' | 'skip';
/** What the classification reads of a mesh. */
export interface VillageWalkMeshFacts {
  /** The mesh's own name and its path of names from the model's root. */
  readonly name: string;
  readonly path: string;
  readonly materials: readonly { readonly name: string; readonly transparent: boolean; readonly opacity: number }[];
  /** A tree, groundcover or woodland prototype by the village's own markers (identifySourceVegetation). */
  readonly vegetation: boolean;
  /** A moving actor (a resident, an animated garden piece): never solid. */
  readonly dynamic: boolean;
}
const TERRAIN = /^LandscapeComponent/u;
const WATER = /water|pond|sea/iu;
// The village's own plant names (building-emergency-sites.ts) and its woodland's species.
const PLANT = /Grass|flower|Daisy|Poppy|Shrub|Leaves|BlackAlder|(?:^|[_/ .-])(?:Tree|Bush|Fern|Reed|Ivy)s?(?:[_/ .-]|\d|$)/iu;
/** Ground, water, solid or passed through. */
export function classifyVillageWalkMesh(facts: VillageWalkMeshFacts): VillageWalkSurface {
  if (facts.dynamic || facts.vegetation) return 'skip';
  if (facts.materials.some(material => WATER.test(material.name))) return 'water';
  if (TERRAIN.test(facts.name) || facts.path.split('/').some(part => TERRAIN.test(part))) return 'terrain';
  if (PLANT.test(facts.path)) return 'skip';
  if (facts.materials.length && facts.materials.every(material => material.transparent && material.opacity < 0.99)) return 'skip';
  return 'solid';
}

/** The three collision worlds the village's ground is read from (source metres). */
export interface VillageWalkWorlds {
  /** The landscape and everything solid on it. */
  readonly solid: WalkWorld;
  /** The landscape alone. */
  readonly terrain: WalkWorld;
  /** Water surfaces, or null when the core holds none. */
  readonly water: WalkWorld | null;
}
export interface VillageWalkGround {
  /** The world the walker and the arc use: solid, with water as no ground. */
  readonly world: WalkWorld;
  /** Where a viewer may stand: inside the core, on ground at most EALDHOLT_WALK_GROUND_LIFT over the landscape. */
  readonly area: WalkArea;
}

/**
 * The village's ground as the walk reads it. The walker and the arc see solid geometry; a water surface at or above
 * the ground under it means no ground (so neither walking nor a teleport ends in the pond), and the arc meets water as
 * it meets anything else. The area admits a spot only where the topmost surface lies on the landscape (within
 * EALDHOLT_WALK_GROUND_LIFT): never inside a building, on a roof or under one. Allocation-free.
 */
export function createVillageWalkGround(worlds: VillageWalkWorlds, region = EALDHOLT_WALK_REGION, margin = 1): VillageWalkGround {
  const { solid, terrain, water } = worlds;
  const span = region.maxY - region.minY + 2;
  const world: WalkWorld = {
    pushCapsule: (x, z, bottomY, topY, radius) => solid.pushCapsule(x, z, bottomY, topY, radius),
    groundBelow(x, fromY, z, depth): WalkGroundHit | null {
      const ground = solid.groundBelow(x, fromY, z, depth);
      const wet = water ? water.groundBelow(x, fromY, z, depth) : null;
      if (wet && (!ground || wet.y >= ground.y - 0.02)) return null;
      return ground;
    },
    rayDistance(origin, direction, far) {
      const a = solid.rayDistance(origin, direction, far), b = water ? water.rayDistance(origin, direction, far) : null;
      return a === null ? b : b === null ? a : Math.min(a, b);
    },
  };
  let lastX = NaN, lastZ = NaN, lastInside = false;
  const area: WalkArea = {
    contains(x, z) {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
      if (x === lastX && z === lastZ) return lastInside;
      lastX = x; lastZ = z; lastInside = false;
      if (x < region.minX + margin || x > region.maxX - margin || z < region.minZ + margin || z > region.maxZ - margin) return false;
      let top: WalkGroundHit | null = null, land: WalkGroundHit | null = null;
      try { top = world.groundBelow(x, region.maxY + 1, z, span); land = terrain.groundBelow(x, region.maxY + 1, z, span); } catch { return false; }
      lastInside = !!top && !!land && top.y - land.y <= EALDHOLT_WALK_GROUND_LIFT;
      return lastInside;
    },
  };
  return { world, area };
}

/** No resident stands within reach of a viewer at `point` (a walker's radius and a hand's breadth). */
export function clearOfResidents(point: Readonly<WalkVec3>, residents: readonly WalkObstacle[], count = residents.length, radius = WALK_CHARACTER_DEFAULTS.radius): boolean {
  for (let i = 0; i < count; i++) {
    const r = residents[i];
    if (Math.hypot(point.x - r.x, point.z - r.z) < r.radius + radius + 0.15) return false;
  }
  return true;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** What a mesh is, read from the scene: its names, materials and the village's own markers up to `model`. */
export function villageWalkMeshFacts(mesh: any, path: string, model: any): VillageWalkMeshFacts {
  const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
  let vegetation = false, dynamic = false;
  for (let node = mesh; node && node !== model; node = node.parent) {
    const data = node.userData ?? {};
    if (data.crownfallGardenDynamic) dynamic = true;
    if (data.crownfallWoodlandPrototype || data.crownfallRiverWoodland || identifySourceVegetation(node.name ?? '', data, node.parent === model)) vegetation = true;
  }
  return { name: mesh.name ?? '', path, vegetation, dynamic,
    materials: list.map((material: any) => ({ name: String(material?.name ?? ''), transparent: material?.transparent === true, opacity: Number(material?.opacity ?? 1) })) };
}

/** The ground built for walking, with what it cost. */
export interface VillageWalkBuild {
  readonly ground: VillageWalkGround | null;
  readonly reason: string | null;
  readonly triangles: { readonly solid: number; readonly terrain: number; readonly water: number };
  readonly milliseconds: number;
  dispose(): void;
}
/** Triangle budgets: past one, walking is unavailable rather than built with holes. */
export const EALDHOLT_WALK_BUDGET = Object.freeze({ solid: 600_000, terrain: 300_000, water: 100_000, instances: 512 });
/**
 * Builds the village's walk ground from its own model (`roots`: the village file's own nodes under `model`, never the
 * layers Crownfall adds), in the model's local frame (source metres), inside EALDHOLT_WALK_REGION. Done once, when the
 * viewer first chooses Walk. `T` and `MeshBVH` are the platform's three and three-mesh-bvh.
 */
export function buildVillageWalkGround(T: any, MeshBVH: any, model: any, roots: readonly any[], now: () => number = () => Date.now()): VillageWalkBuild {
  const t0 = now();
  const kinds = new Map<any, VillageWalkSurface>();
  const kind = (mesh: any, path: string) => { let k = kinds.get(mesh); if (!k) { k = classifyVillageWalkMesh(villageWalkMeshFacts(mesh, path, model)); kinds.set(mesh, k); } return k; };
  const common = { region: EALDHOLT_WALK_REGION, relativeTo: model, includeHidden: true, maxInstances: EALDHOLT_WALK_BUDGET.instances };
  let solid: BvhWalkWorld | null = null, terrain: BvhWalkWorld | null = null, water: BvhWalkWorld | null = null;
  const dispose = () => { solid?.dispose(); terrain?.dispose(); water?.dispose(); solid = terrain = water = null; };
  try {
    terrain = createBvhWalkWorldFromObjects(T, MeshBVH, roots, { ...common, maxTriangles: EALDHOLT_WALK_BUDGET.terrain, include: (mesh, path) => kind(mesh, path) === 'terrain' });
    if (terrain) solid = createBvhWalkWorldFromObjects(T, MeshBVH, roots, { ...common, maxTriangles: EALDHOLT_WALK_BUDGET.solid, include: (mesh, path) => { const k = kind(mesh, path); return k === 'terrain' || k === 'solid'; } });
    let sawWater = false;
    const isWater = (mesh: any, path: string) => { const wet = kind(mesh, path) === 'water'; sawWater ||= wet; return wet; };
    if (terrain && solid) water = createBvhWalkWorldFromObjects(T, MeshBVH, roots, { ...common, maxTriangles: EALDHOLT_WALK_BUDGET.water, include: isWater });
    // Water over its budget must never read as no water (the pond would become ground): take it whole.
    if (terrain && solid && !water && sawWater) water = createBvhWalkWorldFromObjects(T, MeshBVH, roots, { ...common, include: isWater });
  } catch { dispose(); }
  const triangles = { solid: solid?.triangles ?? 0, terrain: terrain?.triangles ?? 0, water: water?.triangles ?? 0 };
  const ground = solid && terrain ? createVillageWalkGround({ solid, terrain, water }) : null;
  if (!ground) dispose();
  return { ground, reason: ground ? null : EALDHOLT_WALK_COPY.noGround, triangles, milliseconds: Math.round(now() - t0), dispose };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ------------------------------------------------------------------------------------------------- start

/** A start candidate: where to stand (source metres) and what to face. */
export interface VillageWalkStartCandidate { readonly x: number; readonly z: number; readonly faceX: number; readonly faceZ: number }
/** The village's own standpoints, in order: the Well view's (facing the well), the Churchyard's, the green's centre. */
export const EALDHOLT_WALK_STARTS: readonly VillageWalkStartCandidate[] = Object.freeze(['well', 'churchyard', 'overview'].flatMap((id): VillageWalkStartCandidate[] => {
  const view = EALDHOLT_VILLAGE_VIEWS.find(entry => entry.id === id);
  if (!view) return [];
  // Overview looks down from high above: stand at its target, facing back along its line of sight.
  return id === 'overview'
    ? [{ x: view.target[0], z: view.target[2], faceX: view.target[0] + (view.target[0] - view.position[0]), faceZ: view.target[2] + (view.target[2] - view.position[2]) }]
    : [{ x: view.position[0], z: view.position[2], faceX: view.target[0], faceZ: view.target[2] }];
}));

/** The world turn that has a viewer looking along anchor -z face the village direction (dx, dz). */
export function facingWorldYaw(dx: number, dz: number): number {
  return Number.isFinite(dx) && Number.isFinite(dz) && Math.hypot(dx, dz) > 1e-9 ? Math.atan2(dx, -dz) : 0;
}

export interface VillageWalkStart { readonly point: WalkVec3; readonly worldYaw: number }
const RINGS = [0, 1, 2, 3, 4.5, 6, 8] as const;
/**
 * The first safe place to stand: each candidate, then rings around it, landing by the same rule as a teleport and
 * clear of residents. Null when none is free.
 */
export function findVillageWalkStart(ground: VillageWalkGround, accept: (point: Readonly<WalkVec3>) => boolean = () => true,
  candidates: readonly VillageWalkStartCandidate[] = EALDHOLT_WALK_STARTS, region = EALDHOLT_WALK_REGION): VillageWalkStart | null {
  const span = region.maxY - region.minY + 2;
  for (const candidate of candidates) {
    for (const radius of RINGS) {
      const steps = radius === 0 ? 1 : 8;
      for (let k = 0; k < steps; k++) {
        const angle = k / steps * Math.PI * 2, x = candidate.x + Math.cos(angle) * radius, z = candidate.z + Math.sin(angle) * radius;
        if (!ground.area.contains(x, z)) continue;
        const top = ground.world.groundBelow(x, region.maxY + 1, z, span);
        if (!top) continue;
        const target = teleportTarget(ground.world, ground.area, { x, y: top.y + 0.05, z });
        if (!target || !accept(target)) continue;
        return { point: target, worldYaw: facingWorldYaw(candidate.faceX - target.x, candidate.faceZ - target.z) };
      }
    }
  }
  return null;
}

// ------------------------------------------------------------------------------------------------- walker

/**
 * The walker House Ealdholt's walk steers, as the shared sequence drives it (QuestWalkHost): entering places it at a
 * safe start, a teleport places it again at a validated point, leaving drops it. Nothing here saves anything.
 */
export class VillageWalker implements QuestWalkHost {
  private character: WalkCharacter | null = null;
  private ground: VillageWalkGround | null = null;
  private accept: (point: Readonly<WalkVec3>) => boolean = () => true;
  /** Why walking cannot start, or null. */
  reason: string | null = EALDHOLT_WALK_COPY.loading;
  /** The world turn chosen at the last entry (facing the start's view). */
  startYaw = 0;

  /** The ground to walk on (null: unavailable, with the reason), and the extra landing rule (residents). */
  configure(ground: VillageWalkGround | null, reason: string | null = null, accept?: (point: Readonly<WalkVec3>) => boolean): void {
    this.ground = ground; this.character = null;
    this.reason = ground ? null : reason ?? EALDHOLT_WALK_COPY.noGround;
    if (accept) this.accept = accept;
  }

  get walking(): boolean { return this.character !== null; }
  get setup(): VillageWalkGround | null { return this.ground; }

  enterWalk(): boolean {
    if (!this.ground) return false;
    const start = findVillageWalkStart(this.ground, this.accept);
    if (!start) { this.reason = EALDHOLT_WALK_COPY.noStart; return false; }
    this.character = createWalkCharacter(this.ground.world, this.ground.area, start.point, 0);
    if (!this.character) { this.reason = EALDHOLT_WALK_COPY.noStart; return false; }
    this.reason = null; this.startYaw = start.worldYaw;
    return true;
  }

  leaveWalk(): boolean {
    const was = this.character !== null;
    this.character = null;
    return was;
  }

  teleportWalk(point: ExplorationPoint): boolean {
    if (!this.ground || !this.character) return false;
    const placed = createWalkCharacter(this.ground.world, this.ground.area, point, this.character.getState().yaw);
    if (!placed) return false;
    this.character = placed;
    return true;
  }

  step(intent: WalkIntent, delta: number, obstacles?: readonly WalkObstacle[]): WalkCharacterState | null {
    return this.character ? this.character.step(intent, delta, obstacles) : null;
  }

  state(): WalkCharacterState | null { return this.character ? this.character.getState() : null; }
}

// ------------------------------------------------------------------------------------------------- tray

export interface VillageWalkTrayButton { readonly visible: boolean; readonly enabled: boolean; readonly selected: boolean; readonly label: string }
export interface VillageWalkTray {
  /** The context tool: enters walking, and leaves it again. */
  readonly walk: VillageWalkTrayButton;
  readonly leave: VillageWalkTrayButton;
  readonly turnLeft: VillageWalkTrayButton;
  readonly turnRight: VillageWalkTrayButton;
  readonly vignette: VillageWalkTrayButton;
  readonly turnMode: VillageWalkTrayButton;
  /** The tabletop's own tools (Views, Camera, Eagle and their drawers) work only at the tabletop. */
  readonly tabletopTools: boolean;
}
export interface VillageWalkTrayInput {
  /** The village view is up and live (not paused, no overlay or Info over it). */
  readonly viewing: boolean;
  readonly ready: boolean;
  /** Walking at life size (the walk shows). */
  readonly walking: boolean;
  /** A fade into or out of walking is running. */
  readonly transitioning: boolean;
  readonly comfort: Readonly<QuestWalkComfort>;
  readonly reducedMotion: boolean;
}
const off: VillageWalkTrayButton = Object.freeze({ visible: false, enabled: false, selected: false, label: '' });
/** What the tray's walk controls show. Reduced motion keeps the comfort toggles at their safe choice, shown disabled. */
export function villageWalkTray(input: VillageWalkTrayInput): VillageWalkTray {
  const C = EALDHOLT_WALK_COPY, profile = walkComfortProfile(input.comfort, input.reducedMotion);
  const live = input.viewing && input.ready && !input.transitioning;
  const walk = { visible: input.viewing, enabled: live, selected: input.walking, label: C.walk };
  if (!input.walking) return { walk, leave: off, turnLeft: off, turnRight: off, vignette: off, turnMode: off, tabletopTools: !input.transitioning };
  const shown = input.viewing;
  return {
    walk,
    leave: { visible: shown, enabled: shown && !input.transitioning, selected: false, label: C.leave },
    turnLeft: { visible: shown, enabled: live, selected: false, label: C.turnLeft },
    turnRight: { visible: shown, enabled: live, selected: false, label: C.turnRight },
    vignette: { visible: shown, enabled: live && !input.reducedMotion, selected: profile.vignette, label: profile.vignette ? C.vignetteOn : C.vignetteOff },
    turnMode: { visible: shown, enabled: live && !input.reducedMotion, selected: false, label: profile.smoothTurn ? C.smoothTurn : C.snapTurn },
    tabletopTools: false,
  };
}
