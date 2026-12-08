import type { BannerholdPresentation, LandmarkId } from "../types";
import { LEGACY_COPY } from "../content/copy";
import { LEGACY_LANDMARKS } from "../environment-contract";
import { explorationMembers } from "./bannerhold";
import type { AuthoredRouteGraph, ExplorationDestination, ExplorationMember, ExplorationPoint, ExplorationSessionSnapshot, LegacyExplorationSnapshot, RouteSafety, WalkModeSnapshot } from "./contract";
import { LEGACY_EXPLORATION_COPY } from "./copy";
import { createWalkCharacter, walkReturnNode } from "./walk";
import type { WalkArea, WalkCharacter, WalkCharacterState, WalkIntent, WalkObstacle, WalkWorld } from "./walk";
import { createExplorationSession } from "./session";
import type { ExplorationSession } from "./session";
import { compileRouteNetwork, planAuthoredRoute, nearestAuthoredNode } from "./navigation";
import type { RouteNetwork } from "./navigation";
import type { Collider } from "../environment/kernel/mesh";

export interface ExplorationRouteData {
  graph: AuthoredRouteGraph;
  safety: RouteSafety;
  destinations: Readonly<Record<string, string>>;
  startNode: string;
  /** Explicit relocation nodes for distant hubs. Only authored destinations qualify. */
  fastTravel?: Partial<Record<LandmarkId, string>>;
  cameraColliders?: readonly Collider[];
  sampleGround?: (x: number, z: number) => number | null;
}
/** Renderer-neutral presentation controller. House state is read, never mutated. */
export class SceneExplorationController {
  private session: ExplorationSession | null = null;
  private state: BannerholdPresentation;
  private routes: ExplorationRouteData | null = null;
  private reason: string | null = "This environment has no verified walking routes yet.";
  private enabled = false;
  private paused = false;
  private elapsed = 0;
  private reachable = new Set<string>();
  private network: RouteNetwork | null = null;
  private listeners = new Set<(snapshot: LegacyExplorationSnapshot) => void>();
  /**
   * Renderers read the snapshot every frame, so it is built once per change, never per call: publish() and
   * dispose() drop it, and a new session snapshot (the session replaces its own only when it changes)
   * rebuilds it. Members and destinations are kept until the house state, routes or availability change.
   */
  private snapshot: LegacyExplorationSnapshot | null = null;
  private snapshotSource: ExplorationSessionSnapshot | null = null;
  private members: readonly ExplorationMember[] | null = null;
  private destinations: readonly ExplorationDestination[] | null = null;
  private destinationsAvailable = false;
  /** Walk mode: the platform's collision world and the authored area, or why there is none. */
  private walkSetup: { world: WalkWorld; area: WalkArea } | null = null;
  private walkReason: string | null = LEGACY_EXPLORATION_COPY.walkMode.unavailable;
  private walker: WalkCharacter | null = null;
  private connected = new Set<string>();
  private walkElapsed = 0;
  private walkPublished: { running: boolean; blocked: WalkModeSnapshot["blocked"] } = { running: false, blocked: null };
  constructor(state: BannerholdPresentation) { this.state = state; }
  configure(state: BannerholdPresentation, routes: ExplorationRouteData | null, reason?: string) {
    // New routes or a new party start every member on authored ground again.
    this.walker = null;
    this.state = state; this.routes = routes; this.reachable.clear();
    this.reason = reason ?? (routes ? null : "This environment has no verified walking routes yet.");
    const members = explorationMembers(state).filter(m => m.available);
    if (routes) {
      const compiled = compileRouteNetwork(routes.graph, routes.safety);
      this.network = compiled.ok ? compiled.network : null;
      this.connected = new Set();
      if (this.network) {
        // Nodes joined to the start by authored walkways: a walker returns to one of these so travel keeps working.
        const queue = this.network.points.has(routes.startNode) ? [routes.startNode] : [];
        for (const id of queue) if (!this.connected.has(id)) { this.connected.add(id); for (const link of this.network.links.get(id) ?? []) queue.push(link.to); }
      }
      this.resolveReachable(routes.startNode);
      const starts = Object.fromEntries(members.map(m => [m.id, routes.startNode]));
      this.session = createExplorationSession({ ...routes, starts, members: members.map(m => m.id), speed: 4.5, fastTravelDestinations: Object.keys(routes.fastTravel ?? {}) });
      this.session.setPaused(this.paused || !this.enabled);
      if (!compiled.ok) this.reason = compiled.error;
    } else { this.session = null; this.network = null; }
    this.publish();
  }
  private resolveReachable(startNode: string) {
    this.reachable.clear();
    if (this.network && this.routes) for (const id of LEGACY_LANDMARKS) {
      const target = this.routes.destinations[id];
      if (target && planAuthoredRoute(this.network, startNode, target).ok) this.reachable.add(id);
    }
  }
  setState(state: BannerholdPresentation) {
    const before = explorationMembers(this.state).map(m => [m.id, m.status]);
    const after = explorationMembers(state).map(m => [m.id, m.status]);
    this.state = state;
    if (JSON.stringify(before) !== JSON.stringify(after)) this.configure(state, this.routes, this.reason ?? undefined);
    else this.publish();
  }
  getSnapshot(): LegacyExplorationSnapshot {
    const source = this.session?.getSnapshot() ?? null;
    if (this.snapshot && source === this.snapshotSource) return this.snapshot;
    const raw = source ?? { status: "unavailable" as const, selectedMember: null, destination: null, location: null, progress: 0, error: this.reason, paused: this.paused || !this.enabled };
    const available = !!this.routes && !!raw.location && !this.reason;
    this.members ??= explorationMembers(this.state);
    if (!this.destinations || this.destinationsAvailable !== available) {
      this.destinationsAvailable = available;
      this.destinations = LEGACY_LANDMARKS.map(id => {
        const fastTravel = !this.reachable.has(id) && !!this.routes?.fastTravel?.[id];
        return { id, label: LEGACY_COPY.landmarks[id].title, available: available && (this.reachable.has(id) || fastTravel), travelMode: fastTravel ? "fast-travel" as const : "walk" as const, ...(!this.reachable.has(id) && !fastTravel ? { reason: "No verified walking route reaches this destination. Use overview to inspect it." } : {}) };
      });
    }
    this.snapshotSource = source;
    const walking = this.walker?.getState() ?? null;
    const location = walking ? { x: walking.position.x, y: walking.position.y, z: walking.position.z } : raw.location;
    this.snapshot = { ...raw, location, enabled: this.enabled, available, unavailableReason: this.reason ?? (!raw.location ? "No available house member can explore." : null), members: this.members, selectedMemberId: raw.selectedMember, destinations: this.destinations, walk: this.walkSnapshot(available, raw) };
    return this.snapshot;
  }
  private walkSnapshot(available: boolean, raw: ExplorationSessionSnapshot): WalkModeSnapshot {
    const state = this.walker?.getState() ?? null;
    const copy = LEGACY_EXPLORATION_COPY.walkMode;
    const reason = !this.walkSetup ? this.walkReason ?? copy.unavailable
      : !this.enabled || !available || raw.status === "unavailable" ? copy.exploreFirst : null;
    return { available: !!state || reason === null, active: !!state, running: state?.running ?? false, reason: state ? null : reason, blocked: state?.blocked ?? null };
  }
  subscribe(listener: (snapshot: LegacyExplorationSnapshot) => void) { this.listeners.add(listener); listener(this.getSnapshot()); return () => { this.listeners.delete(listener); }; }
  /** Every change ends here (configure, state, member, travel, enabled, paused, cancel), so it drops the cached snapshot. */
  private invalidate() { this.snapshot = null; this.members = null; this.destinations = null; }
  private publish() { this.invalidate(); const snapshot = this.getSnapshot(); for (const listener of this.listeners) { try { listener(snapshot); } catch { /* A view cannot interrupt scene travel. */ } } }
  setMember(id: string) {
    this.leaveWalk(false);
    const changed = this.session?.setMember(id) ?? false;
    const location = this.session?.getSnapshot().location;
    if (changed && this.network && location) { const node = nearestAuthoredNode(this.network, location, 3); if (node) this.resolveReachable(node); }
    this.publish(); return changed;
  }
  travel(id: LandmarkId) { this.leaveWalk(false); if (!this.enabled || this.paused || !this.reachable.has(id)) return false; const moved = this.session?.travel(id) ?? false; this.publish(); return moved; }
  moveToPoint(point: ExplorationPoint) { this.leaveWalk(false); if (!this.enabled || this.paused) return false; const moved = this.session?.moveToPoint(point, 2.4) ?? false; this.publish(); return moved; }
  fastTravel(id: LandmarkId) {
    const node = this.routes?.fastTravel?.[id];
    if (!this.enabled || this.paused || !this.routes || !node) return false;
    this.leaveWalk(false);
    const arrived = this.session?.fastTravel(id) ?? false;
    if (arrived) this.resolveReachable(this.routes.destinations[id]);
    this.publish(); return arrived;
  }
  cancel() { this.session?.cancel(); this.publish(); }
  setEnabled(enabled: boolean) { if (!enabled) this.leaveWalk(false); this.enabled = enabled; if (!enabled) this.session?.cancel(); this.session?.setPaused(this.paused || !enabled); this.publish(); }
  setPaused(paused: boolean) { this.paused = paused; this.session?.setPaused(paused || !this.enabled); this.publish(); }
  update(delta: number) {
    const previous = this.session?.getSnapshot().status;
    this.session?.update(delta); this.elapsed += delta;
    const current = this.session?.getSnapshot().status;
    if ((this.elapsed >= .1 && current === "moving") || previous !== current) { this.elapsed = 0; this.publish(); }
  }
  /**
   * The platform's collision world for walk mode and the authored area it may cover (walk-source.ts), or null with
   * the reason walk mode is unavailable here. Missing collision data never becomes free movement.
   */
  configureWalk(setup: { world: WalkWorld; area: WalkArea } | null, reason?: string) {
    this.leaveWalk(false);
    this.walkSetup = setup;
    this.walkReason = setup ? null : reason ?? LEGACY_EXPLORATION_COPY.walkMode.unavailable;
    this.publish();
  }
  /**
   * Starts walking the selected member from where they stand, or from `from` (a walking position kept across a
   * rebuild of the same place; it must still be walkable). False, with the reason in the snapshot, otherwise.
   */
  enterWalk(facing = 0, from?: ExplorationPoint): boolean {
    if (this.walker) return true;
    const snapshot = this.getSnapshot();
    if (!this.walkSetup || !this.enabled || this.paused || !snapshot.available || !snapshot.location || snapshot.status === "unavailable") return false;
    this.session?.cancel();
    const location = from ?? this.session?.getSnapshot().location;
    if (!location) return false;
    const walker = createWalkCharacter(this.walkSetup.world, this.walkSetup.area, location, facing);
    if (!walker) { this.walkReason = LEGACY_EXPLORATION_COPY.walkMode.noGround; this.publish(); this.walkReason = null; return false; }
    this.walker = walker; this.walkElapsed = 0; this.walkPublished = { running: false, blocked: null };
    this.publish();
    return true;
  }
  /**
   * Ends walking and puts the member back on the route network at the nearest safe authored node, so route travel
   * keeps working. Nothing is saved.
   */
  leaveWalk(publish = true): boolean {
    const walker = this.walker;
    if (!walker) return false;
    this.walker = null;
    const position = walker.getState().position;
    if (this.network && this.session) {
      const node = walkReturnNode(this.network, position, this.connected.size ? this.connected : undefined);
      if (node && this.session.returnToNode(node)) this.resolveReachable(node);
    }
    if (publish) this.publish(); else this.invalidate();
    return true;
  }
  /**
   * Moves the walking member to `point` at once (a headset's teleport), keeping their facing. The point must be
   * walkable ground inside the area with a clear capsule (as for entering); otherwise nothing changes. Nothing is saved.
   */
  teleportWalk(point: ExplorationPoint): boolean {
    const current = this.walker, setup = this.walkSetup;
    if (!current || !setup || this.paused || !this.enabled) return false;
    const next = createWalkCharacter(setup.world, setup.area, point, current.getState().yaw, current.options);
    if (!next) return false;
    this.walker = next; this.walkElapsed = 0; this.walkPublished = { running: false, blocked: null };
    this.publish();
    return true;
  }
  get walking(): boolean { return this.walker !== null; }
  /** The walking member's state for the renderer, read every frame. Null when not walking. */
  getWalkState(): WalkCharacterState | null { return this.walker?.getState() ?? null; }
  /** One frame of walking. Paused or disabled exploration holds the member still. */
  stepWalk(intent: WalkIntent, delta: number, obstacles?: readonly WalkObstacle[]): WalkCharacterState | null {
    if (!this.walker) return null;
    if (this.paused || !this.enabled) return this.walker.getState();
    const state = this.walker.step(intent, delta, obstacles);
    this.walkElapsed += delta;
    const changed = state.running !== this.walkPublished.running || state.blocked !== this.walkPublished.blocked;
    if (changed || (this.walkElapsed >= .1 && state.speed > 0.01)) {
      this.walkElapsed = 0; this.walkPublished = { running: state.running, blocked: state.blocked };
      this.publish();
    }
    return state;
  }
  dispose() { this.walker = null; this.listeners.clear(); this.session?.cancel(); this.session = null; this.invalidate(); }
}
