import type { LandmarkId, MemberStatus } from "../types";

/** Exploration is ephemeral presentation. It never writes house progression. */
export interface ExplorationPoint { x: number; y: number; z: number }
export interface RouteNode { id: string; position: ExplorationPoint }
/** Connections are undirected authored walkways. Optional cost must cover distance. */
export interface RouteEdge { from: string; to: string; cost?: number }
export interface AuthoredRouteGraph { nodes: readonly RouteNode[]; edges: readonly RouteEdge[] }
/** Both checks are required: unsupported worlds cannot silently become walkable. */
export interface RouteSafety {
  isPointSafe?: (point: ExplorationPoint) => boolean;
  isSegmentSafe?: (from: ExplorationPoint, to: ExplorationPoint) => boolean;
}
export interface ExplorationSessionSnapshot {
  status: "idle" | "moving" | "arrived" | "unavailable";
  selectedMember: string | null;
  destination: string | null;
  location: ExplorationPoint | null;
  progress: number;
  error: string | null;
  paused: boolean;
}
export interface ExplorationMember {
  id: string;
  name: string;
  status: MemberStatus;
  role: "representative" | "levy";
  available: boolean;
}
export interface ExplorationDestination {
  id: LandmarkId;
  label: string;
  available: boolean;
  reason?: string;
  travelMode?: "walk" | "fast-travel";
}
/** Walk mode: the player steers the selected member directly. Ephemeral like route travel. */
export interface WalkModeSnapshot {
  /** Walk mode can be entered now (exploring, a member on verified ground, collision data present). */
  available: boolean;
  active: boolean;
  running: boolean;
  /** Why walk mode is unavailable, when it is. */
  reason: string | null;
  /** What stopped the member's last step: a wall, a steep slope, an edge, the village's bounds or a resident. */
  blocked: "wall" | "slope" | "edge" | "bounds" | "resident" | null;
}
export interface LegacyExplorationSnapshot extends ExplorationSessionSnapshot {
  enabled: boolean;
  available: boolean;
  unavailableReason: string | null;
  members: readonly ExplorationMember[];
  selectedMemberId: string | null;
  destinations: readonly ExplorationDestination[];
  /** Absent where the environment has no walk mode at all. */
  walk?: WalkModeSnapshot;
}
export interface LegacyExplorationEnvironment {
  getExplorationSnapshot(): LegacyExplorationSnapshot;
  setExplorationMember(memberId: string): boolean;
  travelToLandmark(id: LandmarkId): boolean;
  /** Only points close to a verified authored path can be selected. */
  moveToPoint?(point: ExplorationPoint): boolean;
  /** An explicit relocation between distant hubs, never presented as walking. */
  fastTravelToLandmark?(id: LandmarkId): boolean;
  cancelTravel(): void;
  /** Enters or leaves walk mode for the selected member. Leaving returns them to the nearest safe authored node. */
  setWalkMode?(active: boolean): boolean;
  setExplorationEnabled(enabled: boolean): void;
  subscribeExploration(listener: (snapshot: LegacyExplorationSnapshot) => void): () => void;
}
