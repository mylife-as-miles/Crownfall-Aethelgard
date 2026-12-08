import * as THREE from "three";
import { PIECE_LABEL, type PieceKind } from "../../../core/types";
import { PIECE_HEIGHT, type PieceView } from "../../pieces";
import { pinchEndPlan, pinchStartPlan } from "./carryPlan";
import { CarryGhost } from "./carryGhost";
import { HandGauntlets, JOINT, PinchRings, type HandJoints } from "./gauntlets";
import { MENU_GLYPH, menuText } from "./handLabels";
import {
  NearBand, PalmFacingGate, PALM_FACING, facing, palmNormal, pinchStrength, resolveDrop, squareCentre, squareIndex, stickySquare,
  type DropTarget, type Vec3,
} from "./handMath";
import { ConfirmGate, Poke, POKE, rowAt } from "./handMenuModel";
import {
  emitXRHandMenuEvent, getXRHandMenuSide, isXRHandMenuActionEnabled, listXRHandMenuActions, nextXRHandMenuSide,
  onXRHandMenuChange, readLabel, registerXRHandMenuAction, setXRHandMenuLive, setXRHandMenuSide,
  type XRHandMenuAction, type XRHandMenuSide,
} from "./handMenuRegistry";
import { InspectPlate } from "./inspectPlate";
import { PalmMenu, type PalmMenuRow } from "./palmMenu";
import { PlacementArc } from "./placementArc";
import { WorldGrabFeel } from "./worldGrab";

/**
 * Hand play in the headset match, made visible and felt (vr-hands): hands drawn as gauntlets of light, the square and
 * figure under a hand lit before the pinch, a ring that closes as the pinch tightens, a picked figure's ghost carried
 * by the pinch with the placement arc from its square to where it would land (gold where legal, ember where not), a
 * snapped landing, a return when let go elsewhere, haptics and sounds on controllers, and a palm menu.
 *
 * The engine is reached only through {@link XRHandsHost} (SceneEngine.xrHandsHost); its own presses decide every move,
 * so the rules, the queue while the board is busy and the sounds of a pick are the board's.
 */
export interface XRHandsHost {
  readonly scene: THREE.Scene;
  /** The VR rig (the player as a giant): the hands, controllers and camera are its children. */
  readonly rig: THREE.Group;
  readonly camera: THREE.Camera;
  readonly session: XRSession;
  /** renderer.xr.getController(0..1) and getHand(0..1), as added to the rig. */
  readonly controllers: readonly THREE.Group[];
  readonly hands: readonly THREE.Group[];
  /** Board metres: a square's width and the board's top. */
  readonly tile: number;
  readonly boardTop: number;
  /** The board takes presses now (not paused, no promotion picker, the match interactive). */
  playable(): boolean;
  pieceAt(square: string): PieceView | null;
  /** A figure on this square answers a hand now (the side to move's, or the player's against the computer). */
  touchable(square: string): boolean;
  /** The piece in hand, or the one held for when the board is free. */
  inHand(): string | null;
  /** What a figure is (named as the HUD names it) and how many legal moves it has now, for the inspect plate. */
  describe(square: string): { kind: PieceKind; moves: number } | null;
  /** The piece in hand may be set down here (a legal move, or while the board is busy within its reach). */
  droppable(square: string): boolean;
  /** Every square it may be set down on (for the landing's magnetism). */
  droppables(): Iterable<string>;
  /** A press on a square, through the board's own door (readTap/performTap); returns what it did. */
  tap(square: string): string;
  /** Lets the piece in hand (or held) go. */
  cancel(): void;
  setHover(square: string | null): void;
  /** The figure answers (glows) or stops; `crest` false keeps its floating crest down (a hand is there, or carries it). */
  setPieceHover(piece: PieceView, hovered: boolean, crest: boolean): void;
  /** The controller's ray lands on the match's headset panel. */
  rayOnPanel(controller: THREE.Group): boolean;
  /** The controller (or hand) is holding the world (navigateXR). */
  grabbingWorld(controller: THREE.Group): boolean;
  blip(kind: "hover" | "press" | "deny"): void;
  resetView(): void;
  undo(): void;
  canUndo(): boolean;
  reducedMotion(): boolean;
}

type Kind = "none" | "hand" | "controller";

interface Carry {
  /** The square the carried piece stands on. */
  start: string;
  lifted: boolean;
  piece: PieceView | null;
  readonly from: THREE.Vector3;
  moved: boolean;
  readonly drop: DropTarget;
  /** When it was picked up (the kit's clock), and whether it is held up for inspection (a pinch held still). */
  since: number;
  inspecting: boolean;
  readonly inspectFrom: THREE.Vector3;
}

interface Slot {
  readonly index: number;
  readonly controller: THREE.Group;
  readonly hand: THREE.Group & { joints?: HandJoints };
  source: XRInputSource | null;
  kind: Kind;
  handedness: XRHandedness;
  tracked: boolean;
  pinch: number;
  gap: number;
  /** Between the thumb and index tips, in the rig (the player's metres). */
  readonly centre: THREE.Vector3;
  /** The pinch point (a hand) or where the ray meets the board (a controller), in the world. */
  readonly point: THREE.Vector3;
  pointing: boolean;
  readonly near: NearBand;
  /** The square lit under this input (held at its borders). */
  square: string | null;
  carry: Carry | null;
  readonly palm: PalmFacingGate;
  readonly palmCentre: THREE.Vector3;
  readonly palmNormal: THREE.Vector3;
}

/** How a figure carried by a hand is drawn: following the pinch, returning home, or landing where it was set down. */
type GhostPhase = "off" | "carry" | "return" | "land";

/**
 * How near the board a hand must be for the square under it to light and a pinch to take a figure: from a little
 * below its top to well above the tallest figure (the King, 1.48), in board metres (at the god's-eye scale 2.4 is
 * some 27 cm above the tabletop); and how far past either bound it must go before it lets go.
 */
const NEAR_BOARD = { low: -0.4, high: 2.4, margin: 0.4 } as const;
/** Board metres above the board under which a hand over it closes (or never opens) the palm menu: about 18 cm. */
const MENU_CLEAR = 1.6;
/**
 * Magnetism of the landing, a share of a square: a hand within this reach of a legal square's centre lands there even
 * if it has drifted over a neighbour (a shaky hand on a border still lands where it meant to).
 */
const MAGNET = 0.62;
/** A pinch held this still (seconds, under a third of a square of travel) on a picked figure holds it up to inspect. */
const INSPECT_HOLD = 0.8;
/** How far (squares) the hand must then move to carry it again. */
const INSPECT_LEAVE = 0.6;
/** The arc's width, the player's own metres. */
const ARC_WIDTH = 0.007;
const SIDE_LABEL: Record<XRHandMenuSide, string> = { either: "Either", left: "Left", right: "Right" };

export class XRHandsKit {
  private readonly gauntlets = new HandGauntlets();
  private readonly rings = new PinchRings();
  private readonly arc = new PlacementArc();
  private readonly ghost = new CarryGhost();
  private readonly menu = new PalmMenu();
  private readonly plate = new InspectPlate();
  private readonly worldGrab: WorldGrabFeel;
  private readonly slots: Slot[];
  private readonly listeners: (() => void)[] = [];
  private lastTime = performance.now() / 1000;
  private time = 0;
  private readonly head = new THREE.Vector3();
  private hoverSquare: string | null = null;
  private hoverPiece: PieceView | null = null;
  private touchableSquare: string | null = null;
  private touchableAt = -1;
  private touchableValue = false;
  // The ghost.
  private ghostPhase: GhostPhase = "off";
  private ghostT = 0;
  private ghostAlpha = 0;
  private ghostHeight = 1;
  private ghostLegal = true;
  private ghostScale = 1;
  private readonly inverseRig = new THREE.Matrix4();
  private readonly ghostBase = new THREE.Vector3();
  private readonly ghostFrom = new THREE.Vector3();
  private readonly ghostTo = new THREE.Vector3();
  private readonly ghostTarget = new THREE.Vector3();
  // The palm menu.
  private menuSide: XRHandMenuSide = getXRHandMenuSide();
  private menuSlot: Slot | null = null;
  private readonly poke = new Poke();
  private readonly confirm = new ConfirmGate();
  private menuActions: XRHandMenuAction[] = [];
  private menuRows: PalmMenuRow[] = [];
  private menuRefreshAt = 0;
  private menuDirty = true;
  private flashRow = -1;
  private flashUntil = 0;
  // Scratch.
  private readonly from: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly to: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly centre: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly local = new THREE.Vector3();
  private readonly anchor = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly grabA = new THREE.Vector3();
  private readonly grabB = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private inspectName = "";
  private inspectDetail = "";
  private readonly droppable = (square: string) => this.host.droppable(square);

  constructor(private readonly host: XRHandsHost) {
    this.worldGrab = new WorldGrabFeel(host.tile, host.boardTop);
    host.rig.add(this.gauntlets.group, this.rings.mesh, this.menu.group, this.plate.mesh, this.worldGrab.readout);
    host.scene.add(this.arc.mesh, this.ghost.group, this.worldGrab.grid);
    this.slots = [0, 1].map((index) => ({
      index, controller: host.controllers[index], hand: host.hands[index] as Slot["hand"], source: null, kind: "none" as Kind,
      handedness: "none" as XRHandedness, tracked: false, pinch: 0, gap: 1, centre: new THREE.Vector3(), point: new THREE.Vector3(),
      pointing: false, near: new NearBand(NEAR_BOARD.low, NEAR_BOARD.high, NEAR_BOARD.margin), square: null, carry: null, palm: new PalmFacingGate(),
      palmCentre: new THREE.Vector3(), palmNormal: new THREE.Vector3(),
    }));
    for (const slot of this.slots) {
      const connected = (event: { data?: XRInputSource }) => {
        slot.source = event.data ?? null;
        slot.kind = slot.source ? (slot.source.hand ? "hand" : "controller") : "none";
        slot.handedness = slot.source?.handedness ?? "none";
      };
      const disconnected = () => { this.dropCarry(slot); slot.source = null; slot.kind = "none"; slot.handedness = "none"; };
      // A hand's pinch landing anywhere: a spark between the fingertips. A controller's trigger on the board is pressed
      // by the engine (SceneEngine.onXRSelect, which hears it first): its motor says what the press did.
      let before: { inHand: string | null; square: string | null; legal: boolean } | null = null;
      const pinched = () => {
        if (slot.kind === "hand" && slot.tracked) this.rings.spark(slot.index, slot.centre, 0.02);
        if (slot.kind === "controller") { const inHand = this.host.inHand(); before = { inHand, square: slot.square, legal: !!slot.square && this.host.droppable(slot.square) }; }
      };
      const pressed = () => {
        const was = before; before = null;
        if (slot.kind !== "controller" || !was?.square) return;
        const inHand = this.host.inHand();
        if (was.inHand && was.legal) this.pulse(slot, 0.8, 45);
        else if (inHand && inHand !== was.inHand) this.pulse(slot, 0.45, 30);
        else if (was.inHand && was.square !== was.inHand && !inHand) this.pulse(slot, 0.3, 25);
      };
      slot.controller.addEventListener("connected" as never, connected as never);
      slot.controller.addEventListener("disconnected" as never, disconnected as never);
      slot.controller.addEventListener("selectstart" as never, pinched as never);
      slot.controller.addEventListener("select" as never, pressed as never);
      this.listeners.push(() => {
        slot.controller.removeEventListener("connected" as never, connected as never);
        slot.controller.removeEventListener("disconnected" as never, disconnected as never);
        slot.controller.removeEventListener("selectstart" as never, pinched as never);
        slot.controller.removeEventListener("select" as never, pressed as never);
      });
    }
    // The menu's own rows; other threads add theirs (Leave match from the match, Move board in Mixed Reality).
    this.listeners.push(
      registerXRHandMenuAction({ id: "reset-view", label: "Reset view", icon: MENU_GLYPH.again, order: 10, run: () => host.resetView() }),
      registerXRHandMenuAction({ id: "undo", label: "Undo", icon: MENU_GLYPH.undo, order: 20, enabled: () => host.canUndo(), run: () => host.undo() }),
      registerXRHandMenuAction({
        id: "menu-hand", icon: MENU_GLYPH.hand, order: 80,
        label: () => `${menuText("Menu hand")}: ${menuText(SIDE_LABEL[this.menuSide])}`,
        run: () => { this.menuSide = nextXRHandMenuSide(this.menuSide); setXRHandMenuSide(this.menuSide); },
      }),
      onXRHandMenuChange(() => { this.menuDirty = true; }),
    );
    setXRHandMenuLive(true);
  }

  /** What hand play adds to a frame, for the budget (README): draw calls and triangles at most. */
  stats(): { drawCalls: number; triangles: number; ghostDrawCalls: number; ghostTriangles: number } {
    return {
      drawCalls: 3 + (this.arc.mesh.visible ? 1 : 0) + (this.menu.shown ? 2 : 0) + (this.ghost.active ? this.ghost.drawCalls : 0),
      triangles: this.gauntlets.triangles + this.rings.triangles + this.arc.triangles + this.menu.triangles,
      ghostDrawCalls: this.ghost.drawCalls, ghostTriangles: this.ghost.triangles,
    };
  }

  /** The square a hand's pinch would take now: the one lit under it, or null (the pinch then grabs the world). */
  pinchSquare(controller: THREE.Group): string | null {
    const slot = this.slotOf(controller);
    if (!slot || slot.kind !== "hand" || !slot.tracked || this.menuSlot) return null;
    return slot.square;
  }

  /** A hand pinched at the board, on `square`: a press there, and the figure picked up is carried. */
  beginPinch(controller: THREE.Group, square: string): void {
    const slot = this.slotOf(controller);
    if (!slot) { this.host.tap(square); return; }
    this.dropCarry(slot);
    const inHand = this.host.inHand();
    const plan = pinchStartPlan(square, inHand);
    const action = plan === "lift" ? "lift" : this.host.tap(square);
    const carried = plan === "lift" ? square : action === "select" || action === "hold" ? this.host.inHand() : null;
    if (!carried) {
      if (action === "move" || action === "queue") this.pulse(slot, 0.7, 40);
      return;
    }
    const piece = this.host.pieceAt(carried);
    slot.carry = {
      start: carried, lifted: plan === "lift", piece, from: new THREE.Vector3().copy(slot.point), moved: false,
      drop: { square: null, legal: false, snapped: false }, since: this.time, inspecting: false, inspectFrom: new THREE.Vector3(),
    };
    this.pulse(slot, 0.45, 30);
    if (piece) {
      // The carried figure's crest would hang over the arc's take-off: it waits until the figure is set down.
      this.host.setPieceHover(piece, false, false);
      this.ghost.begin(piece);
      this.ghostHeight = PIECE_HEIGHT[piece.kind] ?? 1;
      this.ghostPhase = "carry";
      this.ghostT = 0;
      piece.container.getWorldPosition(this.ghostBase);
      this.ghostBase.y += this.ghostHeight * 0.2;
      this.ghostAlpha = 0;
      this.ghostScale = 1;
    }
  }

  /** The pinch that carried a figure opened: set it down, return it, or let it go (carryPlan.ts). */
  endPinch(controller: THREE.Group): void {
    const slot = this.slotOf(controller);
    const carry = slot?.carry;
    if (!slot || !carry) return;
    slot.carry = null;
    if (carry.piece) this.host.setPieceHover(carry.piece, false, true);
    // Let go of a figure held up for inspection: it goes home, still in hand.
    if (carry.inspecting) { this.returnHome(carry.start); return; }
    this.resolve(slot, carry);
    const near = slot.pointing && slot.kind === "hand" && slot.near.near;
    const plan = pinchEndPlan({ start: carry.start, lifted: carry.lifted, drop: carry.drop.square, legal: carry.drop.legal, moved: carry.moved, near });
    const host = this.host;
    switch (plan.kind) {
      case "play": {
        const done = host.playable() ? host.tap(plan.square) : "none";
        if (done === "move" || done === "queue") {
          this.pulse(slot, 0.8, 45);
          this.land(plan.square);
          return;
        }
        host.blip("deny");
        break;
      }
      case "click":
        if (host.playable()) host.tap(plan.square);
        break;
      case "keep":
        if (plan.refused) { host.blip("deny"); this.pulse(slot, 0.3, 25); }
        break;
      case "cancel":
        host.cancel();
        break;
    }
    this.returnHome(carry.start);
  }

  /**
   * Each headset frame (SceneEngine.navigateXR). A failure here is contained: it is reported (a few times) and the
   * match's own frame, which runs after this in the same try, still draws.
   */
  update(): void {
    try { this.step(); }
    catch (error) { if (++this.failures <= 3) console.error("[xr-hands] frame failed", error); }
  }

  private failures = 0;

  private step(): void {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    this.time += dt;
    const host = this.host;
    host.rig.updateMatrixWorld(true);
    // The head as last drawn (three sets the camera from the viewer pose as it renders): the rig's own metres.
    this.head.copy(host.camera.position);
    const mixed = host.session.environmentBlendMode === "alpha-blend";
    const still = host.reducedMotion();
    for (const slot of this.slots) this.read(slot, dt, mixed, still);
    let held = 0;
    for (const slot of this.slots) {
      if (!host.grabbingWorld(slot.controller)) continue;
      (held === 0 ? this.grabA : this.grabB).copy(slot.kind === "hand" && slot.tracked ? slot.centre : slot.controller.position);
      held++;
    }
    this.worldGrab.update(held > 0, held > 1, this.grabA, this.grabB, this.head, host.rig.scale.x, dt, still);
    this.updateMenu(dt, still);
    this.updateBoard();
    this.updateGhost(dt, still);
    this.arc.update(dt, this.time, still);
    for (const slot of this.slots) {
      // A hand holding the world keeps its ring closed: the handle it has hold of.
      const holding = slot.kind === "hand" && host.grabbingWorld(slot.controller);
      const presence = slot.kind === "hand" && slot.tracked && !mixed && this.menuSlot === null ? (slot.carry ? 0.55 : holding ? 0.8 : 1) : 0;
      this.rings.update(slot.index, slot.centre, this.head, slot.gap, holding ? 1 : slot.pinch, presence * this.gauntlets.presence(slot.index), dt);
    }
    this.updatePlate(dt, still);
  }

  dispose(): void {
    for (const slot of this.slots) this.dropCarry(slot);
    if (this.hoverPiece) this.host.setPieceHover(this.hoverPiece, false, true);
    if (this.hoverSquare) this.host.setHover(null);
    if (this.menuSlot) emitXRHandMenuEvent({ type: "close" });
    for (const stop of this.listeners) stop();
    setXRHandMenuLive(false);
    this.gauntlets.dispose(); this.rings.dispose(); this.arc.dispose(); this.ghost.dispose(); this.menu.dispose();
    this.plate.dispose(); this.worldGrab.dispose();
  }

  /** A hand reaching into the board (its pinch point over it, lower than MENU_CLEAR above it) is playing, not asking for the menu. */
  private reachingIn(slot: Slot): boolean {
    const host = this.host, height = slot.point.y - host.boardTop;
    return slot.pointing && height < MENU_CLEAR && height > NEAR_BOARD.low && squareIndex(slot.point.x, slot.point.z, host.tile) !== null;
  }

  /** The hand carrying a figure (and holding it up to inspect, with `inspecting`), without a closure per frame. */
  private carrier(inspecting: boolean): Slot | null {
    for (const slot of this.slots) if (slot.carry && (!inspecting || slot.carry.inspecting)) return slot;
    return null;
  }

  private slotOf(controller: THREE.Group): Slot | null {
    return this.slots.find((slot) => slot.controller === controller) ?? null;
  }

  /** Reads one input: a hand's joints and pinch, or a controller's ray on the board. */
  private read(slot: Slot, dt: number, mixed: boolean, still: boolean): void {
    const host = this.host;
    this.fadeRay(slot, dt);
    if (slot.kind === "hand") {
      this.gauntlets.update(slot.index, slot.hand.joints ?? null, dt, slot.pinch, mixed, still);
      slot.tracked = this.gauntlets.isTracked(slot.index);
      if (slot.tracked) {
        const thumb = this.gauntlets.jointPosition(slot.index, JOINT["thumb-tip"]);
        const index = this.gauntlets.jointPosition(slot.index, JOINT["index-finger-tip"]);
        slot.gap = thumb.distanceTo(index);
        slot.pinch = pinchStrength(slot.gap);
        slot.centre.addVectors(thumb, index).multiplyScalar(0.5);
        slot.point.copy(slot.centre).applyMatrix4(host.rig.matrixWorld);
        slot.pointing = true;
      } else { slot.pinch = 0; slot.pointing = false; }
      return;
    }
    this.gauntlets.update(slot.index, null, dt, 0, mixed, still);
    slot.tracked = false;
    slot.pinch = 0;
    slot.pointing = false;
    if (slot.kind !== "controller" || host.rayOnPanel(slot.controller)) return;
    // Where the controller's ray meets the board's top.
    slot.controller.updateWorldMatrix(true, false);
    this.origin.setFromMatrixPosition(slot.controller.matrixWorld);
    this.direction.set(0, 0, -1).transformDirection(slot.controller.matrixWorld);
    if (this.direction.y > -1e-4) return;
    const t = (host.boardTop - this.origin.y) / this.direction.y;
    if (t <= 0) return;
    slot.point.copy(this.origin).addScaledVector(this.direction, t);
    slot.pointing = true;
  }

  /** The square and figure under the inputs, the carried figure's landing and the arc. */
  private updateBoard(): void {
    const host = this.host, tile = host.tile;
    const playable = host.playable();
    let primary: Slot | null = null, best = -Infinity;
    for (const slot of this.slots) {
      const busy = !slot.pointing || !playable || host.grabbingWorld(slot.controller) || (this.menuSlot !== null && slot.kind === "hand");
      if (busy && !slot.carry) { slot.near.reset(); slot.square = null; continue; }
      const near = slot.kind === "hand" ? slot.near.update(slot.point.y - host.boardTop) : slot.pointing;
      slot.square = near || slot.carry ? stickySquare(slot.square, slot.point.x, slot.point.z, tile) : null;
      // A carrying hand leads; then the hand closest to pinching; a controller's ray last; the right hand on a tie.
      const intent = slot.carry ? 10 : slot.kind === "hand" ? 0.5 + slot.pinch : 0.4;
      const score = intent + (slot.handedness === "right" ? 0.01 : 0);
      if ((slot.square || slot.carry) && score > best) { primary = slot; best = score; }
    }
    const carry = primary?.carry ?? null;
    let lit = primary?.square ?? null;
    if (carry && primary) {
      this.resolve(primary, carry);
      if (carry.drop.legal) lit = carry.drop.square;
    }
    if (lit !== this.hoverSquare) {
      this.hoverSquare = lit;
      host.setHover(lit);
      if (lit && primary) this.pulse(primary, carry ? 0.2 : 0.12, 10);
    }
    // The figure under a free input answers it, held at the square's borders as the square is.
    let piece: PieceView | null = null;
    if (lit && !carry && this.isTouchable(lit)) piece = host.pieceAt(lit);
    if (piece !== this.hoverPiece) {
      if (this.hoverPiece) host.setPieceHover(this.hoverPiece, false, !this.slots.some((slot) => slot.carry?.piece === this.hoverPiece));
      if (piece) {
        host.setPieceHover(piece, true, primary?.kind !== "hand");
        host.blip("hover");
        if (primary) this.pulse(primary, 0.25, 14);
      }
      this.hoverPiece = piece;
    }
    // The arc: from the carried figure's square to its landing; or, with a piece in hand, to a lit square it may take.
    const scale = host.rig.scale.x;
    if (carry && primary) {
      if (carry.inspecting) { this.arc.hide(); return; }
      squareCentre(carry.start, tile, this.from, host.boardTop + 0.12 * tile);
      if (carry.drop.legal && carry.drop.square) squareCentre(carry.drop.square, tile, this.to, host.boardTop + 0.04 * tile);
      else { this.to.x = primary.point.x; this.to.y = host.boardTop + 0.04 * tile; this.to.z = primary.point.z; }
      const span = Math.hypot(this.to.x - this.from.x, this.to.z - this.from.z);
      if (span > 0.35 * tile) this.arc.show(this.from, this.to, carry.drop.legal, tile, ARC_WIDTH * scale);
      else this.arc.hide();
      return;
    }
    const inHand = host.inHand();
    if (inHand && lit && lit !== inHand && host.droppable(lit)) {
      squareCentre(inHand, tile, this.from, host.boardTop + 0.12 * tile);
      squareCentre(lit, tile, this.to, host.boardTop + 0.04 * tile);
      this.arc.show(this.from, this.to, true, tile, ARC_WIDTH * scale);
    } else this.arc.hide();
  }

  /** Where the carried figure would land now, and whether the hand has travelled. */
  private resolve(slot: Slot, carry: Carry): void {
    const tile = this.host.tile;
    if (!carry.moved && Math.hypot(slot.point.x - carry.from.x, slot.point.z - carry.from.z) > 0.3 * tile) carry.moved = true;
    // Held still on the figure: it is lifted up to the player to be looked at; moved on, it is carried again.
    if (!carry.inspecting && !carry.moved && this.time - carry.since >= INSPECT_HOLD && carry.piece) {
      carry.inspecting = true;
      carry.inspectFrom.copy(slot.point);
      const described = this.host.describe(carry.start);
      this.inspectName = described ? menuText(PIECE_LABEL[described.kind]) : "";
      this.inspectDetail = described ? `${menuText("Legal moves")}  ${described.moves}` : "";
      this.host.blip("hover");
      this.pulse(slot, 0.3, 20);
    } else if (carry.inspecting && slot.point.distanceTo(carry.inspectFrom) > INSPECT_LEAVE * tile) {
      carry.inspecting = false;
      carry.moved = true;
    }
    const under = slot.pointing ? stickySquare(slot.square, slot.point.x, slot.point.z, tile) : null;
    resolveDrop(under, slot.point.x, slot.point.z, tile, this.droppable, MAGNET > 0 ? this.host.droppables() : [], MAGNET, carry.drop);
    if (carry.drop.square === carry.start) carry.drop.legal = false;
  }

  /** Whether the figure on a square answers a hand: asked again when the square changes, and a few times a second. */
  private isTouchable(square: string): boolean {
    if (square !== this.touchableSquare || this.time - this.touchableAt > 0.25) {
      this.touchableSquare = square;
      this.touchableAt = this.time;
      this.touchableValue = this.host.touchable(square);
    }
    return this.touchableValue;
  }

  private land(square: string): void {
    if (this.ghostPhase === "off") return;
    this.ghostPhase = "land";
    this.ghostT = 0;
    this.ghostFrom.copy(this.ghostBase);
    squareCentre(square, this.host.tile, this.centre, this.host.boardTop);
    this.ghostTo.set(this.centre.x, this.centre.y, this.centre.z);
    this.ghostLegal = true;
  }

  private returnHome(square: string): void {
    if (this.ghostPhase === "off") return;
    this.ghostPhase = "return";
    this.ghostT = 0;
    this.ghostFrom.copy(this.ghostBase);
    squareCentre(square, this.host.tile, this.centre, this.host.boardTop);
    this.ghostTo.set(this.centre.x, this.centre.y, this.centre.z);
  }

  /** A carry ended without its pinch's end (the input was lost, the session ends): the figure goes home. */
  private dropCarry(slot: Slot): void {
    const carry = slot.carry;
    if (!carry) return;
    slot.carry = null;
    if (carry.piece) this.host.setPieceHover(carry.piece, false, true);
    this.returnHome(carry.start);
  }

  private updateGhost(dt: number, still: boolean): void {
    const ghost = this.ghost;
    if (this.ghostPhase === "off") return;
    const carrier = this.carrier(false);
    if (this.ghostPhase === "carry") {
      if (!carrier) { this.ghostPhase = "off"; ghost.end(); return; }
      const carry = carrier.carry!;
      let scale = 1;
      if (carry.inspecting) {
        // Held up to the player: a hand's breadth below the eyes and a forearm ahead, grown to about 15 cm tall.
        this.inspectPoint(this.ghostTarget);
        scale = this.inspectScale();
      } else {
        // Held by its crown: the figure hangs from the pinch, never below the board.
        const top = this.host.boardTop + 0.06 * this.host.tile;
        this.ghostTarget.set(carrier.point.x, Math.max(top, carrier.point.y - this.ghostHeight * 1.02), carrier.point.z);
      }
      const k = still ? 1 : 1 - Math.exp(-(carry.inspecting ? 10 : 28) * dt);
      this.ghostBase.lerp(this.ghostTarget, k);
      this.ghostScale += (scale - this.ghostScale) * (still ? 1 : 1 - Math.exp(-10 * dt));
      this.ghostAlpha = still ? 0.85 : Math.min(0.85, this.ghostAlpha + dt / 0.12);
      this.ghostLegal = carrier.carry!.drop.legal || carrier.carry!.drop.square === carrier.carry!.start || !carrier.carry!.moved;
    } else {
      const duration = this.ghostPhase === "land" ? 0.32 : 0.24;
      this.ghostT = still ? 1 : Math.min(1, this.ghostT + dt / duration);
      const t = this.ghostT, eased = 1 - Math.pow(1 - Math.min(1, t * (this.ghostPhase === "land" ? 1.6 : 1)), 3);
      this.ghostBase.lerpVectors(this.ghostFrom, this.ghostTo, eased);
      this.ghostScale += (1 - this.ghostScale) * Math.min(1, eased);
      this.ghostAlpha = 0.85 * Math.pow(1 - t, this.ghostPhase === "land" ? 1.5 : 1);
      if (t >= 1) { this.ghostPhase = "off"; ghost.end(); return; }
    }
    ghost.update(this.ghostBase, this.ghostAlpha, this.ghostLegal, this.ghostHeight, dt, still ? 0 : this.time, this.ghostScale);
  }

  /** Where an inspected figure stands (world): ahead of and below the eyes, in the player's own metres. */
  private inspectPoint(out: THREE.Vector3): THREE.Vector3 {
    const camera = this.host.camera;
    this.ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    this.ahead.y = 0;
    if (this.ahead.lengthSq() < 1e-6) this.ahead.set(0, 0, -1);
    this.ahead.normalize();
    out.copy(camera.position).addScaledVector(this.ahead, 0.3);
    out.y -= 0.17;
    return out.applyMatrix4(this.host.rig.matrixWorld);
  }

  private inspectScale(): number {
    return Math.min(4, Math.max(0.5, 0.15 * this.host.rig.scale.x / this.ghostHeight));
  }

  /** The inspected figure's name plate, just above its head. */
  private updatePlate(dt: number, still: boolean): void {
    const carrier = this.carrier(true);
    const on = !!carrier && this.ghostPhase === "carry";
    if (on) {
      this.local.copy(this.ghostBase).applyMatrix4(this.inverseRig.copy(this.host.rig.matrixWorld).invert());
      this.local.y += (this.ghostHeight * this.ghostScale) / this.host.rig.scale.x + 0.03;
    }
    this.plate.update(on, this.local, this.head, this.inspectName, this.inspectDetail, dt, still);
  }

  /** The palm menu: which palm, if any, faces the face; where the menu blooms; what the other fingertip pokes. */
  private updateMenu(dt: number, still: boolean): void {
    let open: Slot | null = null;
    const headReach = PALM_FACING.reach;
    for (const slot of this.slots) {
      const allowed = slot.kind === "hand" && slot.tracked && (this.menuSide === "either" || slot.handedness === this.menuSide);
      if (!allowed) { slot.palm.reset(); continue; }
      const g = this.gauntlets, i = slot.index;
      const wrist = g.jointPosition(i, JOINT.wrist);
      // The knuckles, not the metacarpal joints: those sit beside the wrist in WebXR, too close for a steady normal.
      palmNormal(wrist, g.jointPosition(i, JOINT["index-finger-phalanx-proximal"]), g.jointPosition(i, JOINT["pinky-finger-phalanx-proximal"]), slot.handedness === "left" ? "left" : "right", slot.palmNormal);
      slot.palmCentre.addVectors(wrist, g.jointPosition(i, JOINT["middle-finger-phalanx-proximal"])).multiplyScalar(0.5);
      const eligible = slot.pinch < 0.55 && !slot.carry && !this.host.grabbingWorld(slot.controller) && slot.palmCentre.distanceTo(this.head) < headReach && !this.reachingIn(slot);
      if (slot.palm.update(facing(slot.palmCentre, slot.palmNormal, this.head), eligible, dt) && (!open || slot === this.menuSlot)) open = slot;
    }
    if (open !== this.menuSlot) {
      if (open && !this.menuSlot) { emitXRHandMenuEvent({ type: "open", hand: open.handedness === "left" ? "left" : "right" }); this.host.blip("hover"); }
      if (!open && this.menuSlot) emitXRHandMenuEvent({ type: "close" });
      this.menuSlot = open;
      this.poke.reset();
      this.confirm.clear();
      this.menuDirty = true;
    }
    this.menu.setOpen(open !== null);
    if (open) this.anchor.copy(open.palmCentre).addScaledVector(open.palmNormal, 0.055).add(MENU_RISE);
    if (!this.menu.update(this.anchor, this.head, dt, still)) return;
    if (this.confirm.expire(this.time)) this.menuDirty = true;
    if (this.flashRow >= 0 && this.time > this.flashUntil) this.flashRow = -1;
    if (this.menuDirty || this.time > this.menuRefreshAt) this.refreshRows();
    // The other hand's index fingertip pokes.
    let other: Slot | null = null;
    if (open) for (const slot of this.slots) if (slot !== open && slot.kind === "hand" && slot.tracked) other = slot;
    if (other) {
      this.menu.toPanel(this.gauntlets.jointPosition(other.index, JOINT["index-finger-tip"]), this.local);
      const row = rowAt(this.local.x, this.local.y, this.menu.rows);
      this.poke.update(row, this.local.z, true);
      const over = Math.abs(this.local.x) < 0.09 && Math.abs(this.local.y) < this.menu.height / 2 + 0.01 && this.local.z < POKE.hover && this.local.z > POKE.behind;
      if (over) this.menu.showCursor(this.local.x, this.local.y, Math.max(0, this.local.z), this.poke.phase === "pressed");
      else this.menu.hideCursor();
      if (this.poke.pressed >= 0) this.press(this.poke.pressed);
    } else { this.poke.update(-1, 1, false); this.menu.hideCursor(); }
    this.menu.draw("Crownfall", this.menuRows, this.poke.hover, this.flashRow);
  }

  private refreshRows(): void {
    this.menuDirty = false;
    this.menuRefreshAt = this.time + 0.25;
    this.menuActions = listXRHandMenuActions();
    this.menuRows = this.menuActions.map((action) => ({
      label: menuText(readLabel(this.confirm.pending === action.id ? action.confirm ?? "Press again" : action.label)),
      enabled: isXRHandMenuActionEnabled(action),
      asking: this.confirm.pending === action.id,
      icon: action.icon,
    }));
  }

  private press(row: number): void {
    const action = this.menuActions[row];
    if (!action) return;
    if (!isXRHandMenuActionEnabled(action)) { this.host.blip("deny"); return; }
    if (action.confirm && this.confirm.press(action.id, this.time) === "ask") {
      this.host.blip("press");
      this.refreshRows();
      return;
    }
    this.confirm.clear();
    this.flashRow = row;
    this.flashUntil = this.time + 0.22;
    this.host.blip("press");
    emitXRHandMenuEvent({ type: "run", id: action.id });
    try { action.run(); } catch (error) { console.error(`[xr-hands] menu action ${action.id} failed`, error); }
    this.refreshRows();
  }

  /**
   * The input's gold ray (SceneEngine.enterImmersiveXR draws one on each target ray): a controller keeps it; a hand's
   * dims while the hand plays at the board or works the palm menu, where a ray through the board would only clutter.
   */
  private fadeRay(slot: Slot, dt: number): void {
    const line = slot.controller.children.find((child) => (child as THREE.Line).isLine) as THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> | undefined;
    if (!line) return;
    const quiet = slot.kind === "hand" && (slot.near.near || slot.carry !== null || this.menuSlot !== null);
    const target = quiet ? 0.08 : 0.75;
    line.material.opacity += (target - line.material.opacity) * Math.min(1, dt * 10);
  }

  /** A pulse on a controller's motor; hands have the light instead. */
  private pulse(slot: Slot, intensity: number, ms: number): void {
    if (slot.kind !== "controller") return;
    const gamepad = slot.source?.gamepad as (Gamepad & { hapticActuators?: readonly { pulse?(value: number, duration: number): Promise<boolean> }[] }) | undefined;
    if (!gamepad) return;
    try {
      const actuator = gamepad.hapticActuators?.[0];
      if (actuator?.pulse) { void Promise.resolve(actuator.pulse(intensity, ms)).catch(() => {}); return; }
      const vibration = (gamepad as Gamepad & { vibrationActuator?: { playEffect?(type: string, params: object): Promise<unknown> } }).vibrationActuator;
      if (vibration?.playEffect) void Promise.resolve(vibration.playEffect("dual-rumble", { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity })).catch(() => {});
    } catch { /* no motor */ }
  }
}

/** The menu blooms a little above the palm. */
const MENU_RISE = new THREE.Vector3(0, 0.06, 0);
