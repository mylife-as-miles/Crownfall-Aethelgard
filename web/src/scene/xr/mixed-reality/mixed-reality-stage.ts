import * as THREE from "three";
import { formatBoardWidth, mixedRealityCopy, type MixedRealityCopy } from "../../../../../shared/play/xr-display-mode";
import { registerXRHandMenuAction } from "../hands/handMenuRegistry"; // [vr-edge]
import {
  boardFromRig, clampBoardWidth, dragBoard, facingYaw, fallbackPlacement, fallbackTableHeight, fitWidthToSurface,
  isHorizontalSurface, offsetFromAnchor, pointInPolygon, polygonExtent, poseFromAnchor, rayToHorizontalPlane, rigForBoard,
  samePose, SNAP_TURN, snapToTable, stickResize, stickSlide, TABLE_BOARD, twoHandBoard, wrapAngle,
  type AnchorOffset, type BoardFrame, type BoardPose, type GripStart, type RigTransform, type TableSurface, type Vec3Like,
} from "./placement";
import { MR_GHOST_LAYER, PlacementGhost } from "./placement-ghost";
import { MR_LOOK, TableLight } from "./table-light";
import { DepthOcclusion } from "./depth-occlusion";

/**
 * The match in Mixed Reality ("play on your real table"): the board, its figures and their effects drawn over the
 * player's room, placed on a real table, moved, turned and resized there.
 *
 * SceneEngine makes one when its headset session's `environmentBlendMode` is `alpha-blend` and hands it a few hooks
 * (marked `// [vr-mr]` there). Each headset frame it:
 * - follows the placement (hit-test against real surfaces, detected planes, or a stand-in table in front), or the
 *   grabs and thumbsticks that move the placed board, and keeps an anchored board where it is in the room;
 * - draws the frame itself instead of the arena's opaque look: the arena, its sky and panorama, its lamps and its fog
 *   stand down, the background clears to transparent, a room's light and a shadow catcher on the table come in, and
 *   everything it changed is put back after the draw, so VR and the desktop never see any of it.
 */

/** What the engine lends the stage. */
export interface MixedRealityHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** The headset rig (room metres to world): its transform is what placing the board sets. */
  readonly rig: THREE.Group;
  /** The board's group (procedural or baked board), for its size. */
  readonly board: THREE.Object3D;
  readonly boardTop: number;
  /** The eight squares' width in world units. */
  readonly playingWidth: number;
  readonly hudLayer: number;
  /** The key light's shadow map size (1024, or 512 on the lowest preset). */
  readonly shadowSize: number;
  /** The opaque arena's roots (baked world with its sky and lamps, the procedural hall): hidden in the frame. */
  readonly arenaRoots: readonly (THREE.Object3D | null | undefined)[];
  /** Lights tuned for the arena's look (the camera lamp, the fallback ambient): off in the frame. */
  readonly standDownLights: readonly (THREE.Object3D | null | undefined)[];
  /** The match HUD's headset panel, kept beside the board. */
  panel(): THREE.Object3D | null;
  /** True while the match opening plays on its cinema screen (placement waits for it). */
  cinema(): boolean;
  /** True when the player's side is Black (the board's far side then faces them). */
  flipped(): boolean;
  reducedMotion(): boolean;
}

type Grab = { readonly dragged: boolean };
type Phase = "waiting" | "placing" | "placed";
interface Target { x: number; y: number; z: number; found: boolean; extent: { width: number; depth: number } | null; table: TableSurface | null; result: XRHitTestResult | null }
type PlaneHit = { x: number; y: number; z: number; extent: { width: number; depth: number }; table: TableSurface | null };

/** The procedural board (board.ts buildBase): its frame and bronze trim beyond the squares, and how far down its base reaches. */
const PROCEDURAL_MARGIN = 1.68;
const PROCEDURAL_THICKNESS = 0.77;

function measureBoard(host: MixedRealityHost): BoardFrame {
  const fallback: BoardFrame = { footprint: host.playingWidth + PROCEDURAL_MARGIN, top: host.boardTop, thickness: PROCEDURAL_THICKNESS };
  const baked = host.board.getObjectByName("board-baked");
  if (!baked) return fallback;
  const box = new THREE.Box3().setFromObject(baked);
  if (box.isEmpty()) return fallback;
  const size = box.getSize(new THREE.Vector3());
  const across = Math.max(size.x, size.z);
  return {
    footprint: across > host.playingWidth * 1.02 && across < host.playingWidth * 1.6 ? across : fallback.footprint,
    top: host.boardTop,
    thickness: THREE.MathUtils.clamp(host.boardTop - box.min.y, 0.05, 1.5),
  };
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Where the board stood in this session (milestone 2: the board remembers its table). The Quest menu hands one session
 * from match to match (shared/play/xr-session-lease.ts), and this module stays loaded between them, so the next match
 * in the same session stands on the same table with no placement; its anchor keeps it there across recentring.
 */
interface RememberedTable { pose: BoardPose; placed: BoardPose; anchor: XRAnchor | null; offset: AnchorOffset | null; placedOffset: AnchorOffset | null }
const sessionTables = new WeakMap<XRSession, RememberedTable>();

export class MixedRealityStage {
  private readonly frame: BoardFrame;
  private readonly ghost: PlacementGhost;
  private readonly light: TableLight;
  /** Soft occlusion by the real room (milestone 2), where the session gives GPU depth as float32. */
  private readonly occlusion: DepthOcclusion | null;
  private copy: MixedRealityCopy;
  private phase: Phase = "waiting";
  private placedOnce = false;
  /** The board's pose in the room, once placed. */
  private pose: BoardPose | null = null;
  /** The rig this stage last set: anything else that moves the rig (the HUD's flip) is read back from it. */
  private applied: RigTransform | null = null;
  private rememberedWidth: number = TABLE_BOARD.initial;
  /** Where the board was placed (Reset view returns there); it moves with the anchor as the board does. */
  private placedPose: BoardPose | null = null;
  private anchor: XRAnchor | null = null;
  private anchorOffset: AnchorOffset | null = null;
  private placedOffset: AnchorOffset | null = null;
  private anchorToken = 0;
  private readonly anchorPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly anchored: BoardPose = { x: 0, y: 0, z: 0, yaw: 0, width: TABLE_BOARD.initial as number };
  private readonly hitSources = new Map<XRInputSource | "viewer", XRHitTestSource>();
  private hitTestRefused = false;
  private target: Target | null = null;
  /** The ghost as drawn (smoothed toward the target). */
  private readonly ghostPose = { x: 0, y: 0, z: 0, yaw: 0, width: TABLE_BOARD.initial as number, found: false, placed: false };
  private activeHand: XRHandedness = "right";
  private pendingConfirm = false;
  private readonly swallowed = new Set<THREE.Object3D>();
  private grip: GripStart | null = null;
  private gripControllers: THREE.Object3D[] = [];
  private turnArmed = true;
  private lastTime = performance.now();
  private disposed = false;
  private panelHidden: THREE.Object3D | null = null;
  /** Where the HUD stands round the board (toward the player), smoothed. */
  private panelYaw = Number.NaN;
  // Per-frame swaps (no allocation in the frame).
  private readonly hidden: THREE.Object3D[] = [];
  private readonly hiddenWas: boolean[] = [];
  private readonly scratch = { q: new THREE.Quaternion(), v: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Euler(0, 0, 0, "YXZ") };
  private readonly onSourcesChange = (event: XRInputSourcesChangeEvent): void => {
    for (const source of event.removed) { this.hitSources.get(source)?.cancel(); this.hitSources.delete(source); }
    for (const source of event.added) this.requestHitSource(source);
  };

  constructor(private readonly host: MixedRealityHost, private readonly session: XRSession, copy?: Partial<MixedRealityCopy>) {
    this.copy = { ...mixedRealityCopy("en"), ...copy };
    this.frame = measureBoard(host);
    this.ghost = new PlacementGhost(host.playingWidth / this.frame.footprint);
    host.rig.add(this.ghost.object);
    this.light = new TableLight(this.frame.footprint, this.frame.top - this.frame.thickness, host.shadowSize);
    host.scene.add(this.light.root);
    const depth = session as XRSession & { depthUsage?: string; depthDataFormat?: string; enabledFeatures?: readonly string[] };
    this.occlusion = (depth.enabledFeatures?.includes("depth-sensing") ?? true) && depth.depthUsage === "gpu-optimized" && depth.depthDataFormat === "float32"
      ? new DepthOcclusion(host.renderer.getContext().getContextAttributes()?.antialias ? 4 : 0) : null;
    try { this.light.prepare(host.renderer); }
    catch (error) { console.warn("[mixed reality] the room environment could not be built; the board keeps the arena's", error); }
    session.addEventListener("inputsourceschange", this.onSourcesChange as EventListener);
    for (const source of session.inputSources) this.requestHitSource(source);
    this.requestHitSource("viewer");
  }

  /** The board has been placed (or is being placed again). */
  get placing(): boolean { return this.phase === "placing"; }

  /** The words the ghost shows, in the match's language. */
  setCopy(copy: Partial<MixedRealityCopy>): void { this.copy = { ...this.copy, ...copy }; }

  /** Starts placing the board again (the HUD's Move board, the hand menu's action). */
  placeAgain(): void {
    if (this.disposed || this.host.cinema()) return;
    this.beginPlacement();
  }

  /** Back to where the board was placed (the HUD's Reset view in Mixed Reality), or placing anew if it never was. */
  restorePlacement(): void {
    if (!this.placedPose || this.phase !== "placed") { this.placeAgain(); return; }
    this.grip = null;
    this.apply(this.placedPose);
    this.anchorOffset = this.placedOffset;
    this.remember();
  }

  // ------------------------------------------------------------------ engine hooks

  /** A press: while placing, a pinch or trigger places the board (and nothing else hears the press). */
  press(controller: THREE.Object3D, type: string, source?: XRInputSource): boolean {
    if (this.phase !== "placing") return false;
    this.swallowed.add(controller);
    if (type === "selectstart") {
      if (source?.handedness === "left" || source?.handedness === "right") this.activeHand = source.handedness;
      this.pendingConfirm = true;
    }
    return true;
  }

  /** The end of a press this stage took. */
  release(controller: THREE.Object3D): boolean { return this.swallowed.delete(controller); }

  /** True while a press this stage took is still down (its `select` is not a tap on the board). */
  swallows(controller: THREE.Object3D): boolean { return this.swallowed.has(controller); }

  /** The grabs changed (SceneEngine.restartXRNavigation): a new grip starts from the board as it stands. */
  regrip(controllers: readonly THREE.Group[]): void {
    this.gripControllers = controllers.slice();
    if (!controllers.length || !this.pose || this.phase !== "placed") {
      if (this.grip) { this.anchorOffset = null; this.remember(); } // re-anchor where the grab left the board
      this.grip = null;
      return;
    }
    const a = controllers[0].position, b = controllers[1]?.position;
    this.grip = { pose: { ...this.pose }, a: { x: a.x, y: a.y, z: a.z }, b: b ? { x: b.x, y: b.y, z: b.z } : undefined };
  }

  /**
   * Each headset frame, before the match's own frame (SceneEngine.navigateXR): placement, or the grab and sticks on the
   * placed board, and the anchor. Returns true: in Mixed Reality the grab never flies the viewer.
   */
  navigate(grabs: ReadonlyMap<THREE.Object3D, Grab>): boolean {
    const now = performance.now(), seconds = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const renderer = this.host.renderer;
    const frame = renderer.xr.getFrame() as XRFrame | null, space = renderer.xr.getReferenceSpace();
    if (!frame || !space) return true;
    this.readBack();
    if (this.phase === "waiting" && !this.host.cinema() && !this.restoreRemembered()) this.beginPlacement();
    if (this.phase === "placing") {
      const viewer = frame.getViewerPose(space);
      if (viewer) this.trackSurface(frame, space, viewer);
      if (this.pendingConfirm) { this.pendingConfirm = false; this.confirm(frame, space); }
    } else if (this.phase === "placed") {
      this.moveByHand(grabs);
      this.moveBySticks(frame, space, seconds);
      this.followAnchor(frame, space);
    }
    this.ghost.update(seconds, this.host.reducedMotion());
    this.placePanel();
    return true;
  }

  /** Draws the Mixed Reality frame (in place of the arena look's renderXR). */
  render(): void {
    const { renderer, scene, camera } = this.host;
    const background = scene.background, fog = scene.fog, environment = scene.environment, environmentIntensity = scene.environmentIntensity;
    const toneMapping = renderer.toneMapping, exposure = renderer.toneMappingExposure, shadows = renderer.shadowMap.enabled;
    const layers = camera.layers.mask, autoClear = renderer.autoClear;
    const boardShown = this.placedOnce;
    this.hide(this.host.arenaRoots);
    this.hide(this.host.standDownLights, true);
    scene.background = null; scene.fog = null;
    if (this.light.environmentMap) { scene.environment = this.light.environmentMap; scene.environmentIntensity = MR_LOOK.environment; }
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = MR_LOOK.exposure;
    renderer.shadowMap.enabled = boardShown;
    this.light.setShown(boardShown);
    if (this.applied) this.light.follow(this.applied.yaw);
    const occlusion = boardShown && this.occlusion && DepthOcclusion.available(renderer) ? this.occlusion : null;
    let occluding = false;
    try {
      // The board, its figures and effects (with the room's soft occlusion where there is depth).
      if (boardShown) {
        if (occlusion) { occlusion.begin(renderer); occluding = true; }
        renderer.render(scene, camera);
        if (occlusion) { occluding = false; occlusion.end(renderer, camera); }
        renderer.autoClear = false;
      }
      // Later passes draw no shadows: the map is made once a frame, by the board's pass.
      renderer.shadowMap.enabled = false;
      // The footprint, alone until the board is first placed, over it while it is placed again.
      if (!boardShown || this.ghost.visible) { camera.layers.set(MR_GHOST_LAYER); renderer.render(scene, camera); renderer.autoClear = false; }
      // The match's headset HUD over it, as in VR (xrHud.ts): its own layer, in front.
      camera.layers.set(this.host.hudLayer);
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      if (occluding) this.occlusion?.abandon(renderer);
      camera.layers.mask = layers; renderer.autoClear = autoClear;
      this.light.setShown(false);
      renderer.shadowMap.enabled = shadows;
      renderer.toneMapping = toneMapping; renderer.toneMappingExposure = exposure;
      scene.background = background; scene.fog = fog; scene.environment = environment; scene.environmentIntensity = environmentIntensity;
      this.restoreHidden();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.session.removeEventListener("inputsourceschange", this.onSourcesChange as EventListener);
    for (const source of this.hitSources.values()) { try { source.cancel(); } catch { /* the session has ended */ } }
    this.hitSources.clear();
    // The anchor outlives this match when the session remembers the table (the next match stands there).
    if (sessionTables.get(this.session)?.anchor !== this.anchor) this.dropAnchor();
    if (this.panelHidden) { this.panelHidden.visible = true; this.panelHidden = null; }
    this.ghost.dispose();
    this.light.dispose();
    this.occlusion?.dispose();
  }

  // ------------------------------------------------------------------ placement

  /** The next match in a session that already placed the board: it stands where it stood, no placement. */
  private restoreRemembered(): boolean {
    const table = sessionTables.get(this.session);
    if (!table) return false;
    // With its anchor, the board is placed from where the anchor is now (the player may have recentred meanwhile).
    this.anchor = table.anchor; this.anchorOffset = table.offset; this.placedOffset = table.placedOffset;
    this.placedPose = { ...table.placed };
    this.rememberedWidth = table.pose.width;
    this.apply(table.pose);
    this.phase = "placed"; this.placedOnce = true;
    return true;
  }

  /** Keeps the board's table for the rest of the session. */
  private remember(): void {
    if (!this.pose || !this.placedPose || this.phase !== "placed") return;
    sessionTables.set(this.session, { pose: { ...this.pose }, placed: { ...this.placedPose }, anchor: this.anchor, offset: this.anchorOffset, placedOffset: this.placedOffset });
  }

  private beginPlacement(): void {
    this.phase = "placing";
    this.grip = null; this.pendingConfirm = false;
    // The ghost starts where the board stands (placed again) or appears on the first surface found.
    const g = this.ghostPose;
    g.placed = false;
    if (this.pose) { g.x = this.pose.x; g.y = this.pose.y; g.z = this.pose.z; g.yaw = this.pose.yaw; g.width = this.pose.width; g.placed = true; }
    this.target = null;
    this.ghost.show(true);
  }

  private requestHitSource(source: XRInputSource | "viewer"): void {
    if (this.hitTestRefused || this.hitSources.has(source) || typeof this.session.requestHitTestSource !== "function") return;
    if (source !== "viewer" && source.targetRayMode !== "tracked-pointer") return;
    const space = source === "viewer" ? null : source.targetRaySpace;
    const ask = (from: XRSpace) => {
      let request: Promise<XRHitTestSource> | undefined;
      try { request = this.session.requestHitTestSource!({ space: from }); }
      catch { this.hitTestRefused = true; return; }
      void request?.then(hit => {
        if (this.disposed) { hit.cancel(); return; }
        this.hitSources.set(source, hit);
      }).catch(() => { this.hitTestRefused = true; });
    };
    if (space) ask(space);
    else void this.session.requestReferenceSpace("viewer").then(ask).catch(() => undefined);
  }

  private sourceFor(hand: XRHandedness): XRInputSource | null {
    for (const source of this.session.inputSources) if (source.handedness === hand && source.targetRayMode === "tracked-pointer") return source;
    return null;
  }

  /** The first horizontal hit of a hit-test source this frame. */
  private hitFrom(frame: XRFrame, space: XRReferenceSpace, key: XRInputSource | "viewer" | null): { result: XRHitTestResult; x: number; y: number; z: number } | null {
    const source = key ? this.hitSources.get(key) : undefined;
    if (!source) return null;
    for (const result of frame.getHitTestResults(source)) {
      const pose = result.getPose(space);
      if (!pose) continue;
      const o = pose.transform.orientation;
      const up = this.scratch.v.copy(UP).applyQuaternion(this.scratch.q.set(o.x, o.y, o.z, o.w));
      if (!isHorizontalSurface(up.y)) continue;
      const p = pose.transform.position;
      return { result, x: p.x, y: p.y, z: p.z };
    }
    return null;
  }

  /** A ray (origin, direction) from an input source's target ray. */
  private rayOf(frame: XRFrame, space: XRReferenceSpace, source: XRInputSource | null): { origin: Vec3Like; direction: Vec3Like } | null {
    const pose = source ? frame.getPose(source.targetRaySpace, space) : null;
    if (!pose) return null;
    const o = pose.transform.orientation, p = pose.transform.position;
    const d = this.scratch.d.set(0, 0, -1).applyQuaternion(this.scratch.q.set(o.x, o.y, o.z, o.w));
    return { origin: { x: p.x, y: p.y, z: p.z }, direction: { x: d.x, y: d.y, z: d.z } };
  }

  /** Detected horizontal planes: the nearest one a ray meets, or the one a point lies on. */
  private planeFor(frame: XRFrame, space: XRReferenceSpace, ray: { origin: Vec3Like; direction: Vec3Like } | null, point: Vec3Like | null): PlaneHit | null {
    const planes = frame.detectedPlanes;
    if (!planes || !planes.size) return null;
    let best: PlaneHit | null = null, bestDistance = Infinity;
    planes.forEach(plane => {
      const pose = frame.getPose(plane.planeSpace, space);
      if (!pose) return;
      const o = pose.transform.orientation, p = pose.transform.position;
      this.scratch.q.set(o.x, o.y, o.z, o.w);
      if (!isHorizontalSurface(this.scratch.v.copy(UP).applyQuaternion(this.scratch.q).y)) return;
      const yaw = this.scratch.e.setFromQuaternion(this.scratch.q, "YXZ").y;
      const hit = point ? (Math.abs(point.y - p.y) < 0.05 ? point : null) : ray ? rayToHorizontalPlane(ray.origin, ray.direction, p.y, 0.1, 4) : null;
      if (!hit) return;
      // Into the plane's own frame (its polygon's x and z).
      const dx = hit.x - p.x, dz = hit.z - p.z, c = Math.cos(-yaw), s = Math.sin(-yaw);
      if (!pointInPolygon(dx * c + dz * s, -dx * s + dz * c, plane.polygon)) return;
      const distance = ray ? Math.hypot(hit.x - ray.origin.x, hit.y - ray.origin.y, hit.z - ray.origin.z) : 0;
      if (distance >= bestDistance) return;
      bestDistance = distance;
      const extent = polygonExtent(plane.polygon);
      // A table (not the floor) pulls the board to its middle and lines it up with its edges.
      let table: TableSurface | null = null;
      if (plane.semanticLabel !== "floor" && extent.width < 3 && extent.depth < 3) {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const q of plane.polygon) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minZ = Math.min(minZ, q.z); maxZ = Math.max(maxZ, q.z); }
        const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, cy = Math.cos(yaw), sy = Math.sin(yaw);
        table = { x: p.x + cx * cy + cz * sy, z: p.z - cx * sy + cz * cy, yaw, extent };
      }
      best = { x: hit.x, y: p.y, z: hit.z, extent, table };
    });
    return best;
  }

  private trackSurface(frame: XRFrame, space: XRReferenceSpace, viewer: XRViewerPose): void {
    const other: XRHandedness = this.activeHand === "left" ? "right" : "left";
    let source = this.sourceFor(this.activeHand);
    let hit = this.hitFrom(frame, space, source);
    if (!hit) {
      const second = this.sourceFor(other);
      const otherHit = this.hitFrom(frame, space, second);
      // The hand that finds a surface leads the ghost.
      if (otherHit) { hit = otherHit; source = second; this.activeHand = other; }
    }
    if (!source) source = this.sourceFor(other);
    hit ??= this.hitFrom(frame, space, "viewer");
    const ray = this.rayOf(frame, space, source);
    let target: Target;
    if (hit) {
      const plane = this.planeFor(frame, space, null, hit);
      target = { x: hit.x, y: hit.y, z: hit.z, found: true, extent: plane?.extent ?? null, table: plane?.table ?? null, result: hit.result };
    } else {
      const plane = this.planeFor(frame, space, ray, null);
      if (plane) target = { x: plane.x, y: plane.y, z: plane.z, found: true, extent: plane.extent, table: plane.table, result: null };
      else {
        const head = viewer.transform.position, o = viewer.transform.orientation;
        const forward = this.scratch.d.set(0, 0, -1).applyQuaternion(this.scratch.q.set(o.x, o.y, o.z, o.w));
        const point = fallbackPlacement(head, forward, fallbackTableHeight(head.y), ray ?? undefined);
        target = { x: point.x, y: point.y, z: point.z, found: false, extent: null, table: null, result: null };
      }
    }
    this.target = target;
    // The ghost glides to the target (it would shimmer with every small tracking change otherwise) and faces the player.
    const g = this.ghostPose, head = viewer.transform.position;
    const width = fitWidthToSurface(target.extent, this.rememberedWidth);
    let yaw = facingYaw(target, head, this.host.flipped(), g.yaw);
    if (target.table) { const snap = snapToTable(target, yaw, target.table); target.x = snap.x; target.z = snap.z; yaw = snap.yaw; }
    const jump = !g.placed || Math.hypot(target.x - g.x, target.z - g.z) > 0.6 || Math.abs(target.y - g.y) > 0.25;
    const k = jump ? 1 : 1 - Math.exp(-(1 / 72) / 0.07);
    g.x += (target.x - g.x) * k; g.y += (target.y - g.y) * k; g.z += (target.z - g.z) * k;
    g.yaw = wrapAngle(g.yaw + wrapAngle(yaw - g.yaw) * k);
    g.width += (width - g.width) * (jump ? 1 : 0.2);
    g.found = target.found; g.placed = true;
    this.ghost.object.position.set(g.x, g.y, g.z);
    this.ghost.object.rotation.set(0, g.yaw, 0);
    this.ghost.set(g.width, g.found, { size: formatBoardWidth(this.copy, g.width), hint: g.found ? this.copy.pinchToPlace : this.copy.noSurface });
  }

  private confirm(frame: XRFrame, space: XRReferenceSpace): void {
    const g = this.ghostPose;
    if (!g.placed) return;
    const pose: BoardPose = { x: g.x, y: g.y, z: g.z, yaw: g.yaw, width: clampBoardWidth(g.width) };
    this.apply(pose);
    this.rememberedWidth = pose.width;
    this.placedPose = { ...pose };
    this.phase = "placed"; this.placedOnce = true;
    this.ghost.land(this.host.reducedMotion());
    this.anchorBoard(frame, space, pose, this.target?.found ? this.target.result : null);
    this.remember();
  }

  // ------------------------------------------------------------------ the placed board

  private apply(pose: BoardPose): void {
    const rig = rigForBoard(pose, this.frame);
    const object = this.host.rig;
    object.position.set(rig.x, rig.y, rig.z);
    object.rotation.set(0, rig.yaw, 0);
    object.scale.setScalar(rig.scale);
    object.updateMatrixWorld(true);
    this.applied = rig;
    this.pose = { ...pose, width: clampBoardWidth(pose.width) };
  }

  /** Something other than this stage moved the rig (the HUD's flip): the board's pose is read back from it. */
  private readBack(): void {
    const applied = this.applied, object = this.host.rig;
    if (!applied || !this.pose) return;
    if (Math.abs(object.position.x - applied.x) < 1e-6 && Math.abs(object.position.y - applied.y) < 1e-6 && Math.abs(object.position.z - applied.z) < 1e-6
      && Math.abs(object.rotation.y - applied.yaw) < 1e-7 && Math.abs(object.scale.x - applied.scale) < 1e-7) return;
    const rig: RigTransform = { x: object.position.x, y: object.position.y, z: object.position.z, yaw: object.rotation.y, scale: object.scale.x };
    this.pose = boardFromRig(rig, this.frame);
    this.applied = rig;
    this.anchorOffset = null;
    if (this.grip) this.regrip(this.gripControllers as THREE.Group[]);
  }

  private moveByHand(grabs: ReadonlyMap<THREE.Object3D, Grab>): void {
    const grip = this.grip;
    if (!grip || !this.pose) return;
    let dragged = false;
    for (const controller of this.gripControllers) if (grabs.get(controller)?.dragged) dragged = true;
    if (!dragged) return;
    const a = this.gripControllers[0]?.position, b = this.gripControllers[1]?.position;
    if (!a) return;
    const next = b ? twoHandBoard(grip, a, b) : dragBoard(grip, a);
    if (!samePose(next, this.pose)) this.apply(next);
  }

  private moveBySticks(frame: XRFrame, space: XRReferenceSpace, seconds: number): void {
    if (!this.pose || this.grip) return;
    let next = this.pose;
    for (const source of this.session.inputSources) {
      const pad = source.gamepad;
      if (!pad || source.hand) continue;
      const x = pad.axes[2] ?? 0, y = pad.axes[3] ?? 0;
      if (source.handedness === "right") {
        const width = stickResize(next.width, y, seconds);
        if (width !== next.width) next = { ...next, width };
        if (Math.abs(x) < 0.3) this.turnArmed = true;
        else if (this.turnArmed && Math.abs(x) > 0.75) { this.turnArmed = false; next = { ...next, yaw: wrapAngle(next.yaw + Math.sign(x) * SNAP_TURN) }; }
      } else if (source.handedness === "left" && Math.hypot(x, y) > 0.2) {
        const viewer = frame.getViewerPose(space);
        if (!viewer) continue;
        const o = viewer.transform.orientation;
        const gaze = this.scratch.d.set(0, 0, -1).applyQuaternion(this.scratch.q.set(o.x, o.y, o.z, o.w));
        next = stickSlide(next, x, y, Math.atan2(gaze.x, gaze.z), seconds);
      }
    }
    if (next !== this.pose && !samePose(next, this.pose)) { this.apply(next); this.anchorOffset = null; this.remember(); }
  }

  private anchorBoard(frame: XRFrame, space: XRReferenceSpace, pose: BoardPose, result: XRHitTestResult | null): void {
    this.dropAnchor();
    const token = ++this.anchorToken;
    let request: Promise<XRAnchor> | undefined;
    try {
      if (result?.createAnchor) request = result.createAnchor();
      else if (frame.createAnchor && typeof XRRigidTransform !== "undefined") {
        const half = pose.yaw / 2;
        request = frame.createAnchor(new XRRigidTransform({ x: pose.x, y: pose.y, z: pose.z }, { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) }), space);
      }
    } catch { request = undefined; }
    void request?.then(anchor => {
      if (token !== this.anchorToken || this.disposed) { anchor.delete(); return; }
      this.anchor = anchor; this.anchorOffset = null; this.placedOffset = null;
      this.remember();
    }).catch(() => undefined);
  }

  private dropAnchor(): void {
    this.anchorToken++;
    try { this.anchor?.delete(); } catch { /* already gone */ }
    this.anchor = null; this.anchorOffset = null; this.placedOffset = null;
  }

  /** An anchored board keeps its place in the room (recentring moves the session's space, not the table). */
  private followAnchor(frame: XRFrame, space: XRReferenceSpace): void {
    const anchor = this.anchor, pose = this.pose;
    if (!anchor || !pose || this.grip) return;
    if (frame.trackedAnchors && !frame.trackedAnchors.has(anchor)) return;
    const tracked = frame.getPose(anchor.anchorSpace, space);
    if (!tracked) return;
    const o = tracked.transform.orientation, p = tracked.transform.position;
    const at = this.anchorPose;
    at.x = p.x; at.y = p.y; at.z = p.z;
    at.yaw = this.scratch.e.setFromQuaternion(this.scratch.q.set(o.x, o.y, o.z, o.w), "YXZ").y;
    if (!this.anchorOffset || (!this.placedOffset && this.placedPose)) {
      this.anchorOffset ??= offsetFromAnchor(pose, at);
      if (!this.placedOffset && this.placedPose) this.placedOffset = offsetFromAnchor(this.placedPose, at);
      this.remember();
    }
    const next = poseFromAnchor(this.anchorOffset, at, pose.width, this.anchored);
    if (samePose(next, pose)) return;
    // The room moved under the session (a recentre): the board, and where it was placed, move with the anchor.
    this.apply(next);
    if (this.placedOffset && this.placedPose) poseFromAnchor(this.placedOffset, at, this.placedPose.width, this.placedPose);
    this.remember();
  }

  /**
   * The HUD rides beside the board: beyond its far edge as the player sees it, raised, turned to them (it keeps
   * opposite the player as they move round the table, gliding rather than following every small head movement);
   * hidden while placing.
   */
  private placePanel(): void {
    const panel = this.host.panel();
    if (this.panelHidden && this.panelHidden !== panel) { this.panelHidden.visible = true; this.panelHidden = null; }
    if (!panel || this.host.cinema()) return;
    const placing = this.phase !== "placed";
    if (placing && panel.visible) { panel.visible = false; this.panelHidden = panel; }
    else if (!placing && this.panelHidden === panel) { panel.visible = true; this.panelHidden = null; }
    const pose = this.pose;
    if (!pose || placing) return;
    const head = this.host.camera.position;
    const toward = Math.hypot(head.x - pose.x, head.z - pose.z) > 0.05 ? Math.atan2(head.x - pose.x, head.z - pose.z) : pose.yaw;
    this.panelYaw = Number.isFinite(this.panelYaw) ? wrapAngle(this.panelYaw + wrapAngle(toward - this.panelYaw) * 0.08) : toward;
    const fx = Math.sin(this.panelYaw), fz = Math.cos(this.panelYaw);
    // Just beyond the far edge, its foot a little above the figures, leaning back toward the player's eyes.
    const back = pose.width / 2 + 0.08;
    panel.position.set(pose.x - fx * back, pose.y + 0.16 + pose.width * 0.12, pose.z - fz * back);
    panel.rotation.set(-0.3, this.panelYaw, 0, "YXZ");
    panel.scale.setScalar(0.42);
  }
  // ------------------------------------------------------------------ frame swaps

  private hide(objects: readonly (THREE.Object3D | null | undefined)[], lightsOnly = false): void {
    for (const object of objects) {
      if (!object || (lightsOnly && !(object as THREE.Light).isLight)) continue;
      this.hidden.push(object); this.hiddenWas.push(object.visible);
      object.visible = false;
    }
  }

  private restoreHidden(): void {
    for (let i = this.hidden.length - 1; i >= 0; i--) this.hidden[i].visible = this.hiddenWas[i];
    this.hidden.length = 0; this.hiddenWas.length = 0;
  }
}

/**
 * "Move board" for the headset's hand menu. vr-hands owns that menu and takes other threads' actions through a small
 * registry (`registerXRHandMenuAction({ id, label, run, visible })`); until that registry is in this build the action
 * is offered on the match HUD instead (MatchExperience's Move board button) and this registers nothing. A registry
 * that publishes itself as `globalThis.__crownfallXRHandMenu` is found here; the action object is
 * `moveBoardAction(engine)` for one wired by import instead.
 */
export interface XRHandMenuAction { readonly id: string; readonly label: string; run(): void; visible(): boolean }

export function moveBoardAction(engine: { isMixedReality(): boolean; placeBoardAgain(): void }, label = mixedRealityCopy("en").moveBoard): XRHandMenuAction {
  return { id: "mr-move-board", label, run: () => engine.placeBoardAgain(), visible: () => engine.isMixedReality() };
}

/** Registers Move board with the hand menu when one is present; returns what takes it back off. */
export function offerMoveBoard(engine: { isMixedReality(): boolean; placeBoardAgain(): void }, label?: string): () => void {
  // [vr-edge] vr-hands' registry is in this build: register with it directly (it shares one store across bundles).
  try { return registerXRHandMenuAction({ ...moveBoardAction(engine, label), order: 20 }); }
  catch (error) { console.warn("[mixed reality] the hand menu did not take Move board", error); return () => undefined; }
}
