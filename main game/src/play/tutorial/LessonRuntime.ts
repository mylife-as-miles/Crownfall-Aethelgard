/**
 * The First Lesson, played on the running match: it walks the step machine (shared/play/tutorial/machine.ts) and
 * drives the real GameController and SceneEngine for it. It sets each step's position, lights its squares, lets
 * only its move through and plays the rival's scripted answer (StartOptions.lesson), speaks the narrator's line,
 * demonstrates the gesture (the ghost hands in a headset, the ghost cursor on desktop) and listens for the player's
 * own action to open the step's gate.
 *
 * It needs nothing new from the engine for the view gates or the headset: the camera, the renderer and the VR rig
 * (the camera's parent while presenting) come from SceneEngine.getBattlefieldContext().
 */
import * as THREE from "three";
import type { Locale } from "../../../../shared/menu/localization";
import { KNIGHT_LINES, lessonHow, lessonLine, lessonUi, type FirstLineId, type KnightLineId, type LessonInput, type LessonLineId } from "../../../../shared/play/tutorial/lines";

const KNIGHT_LINE_IDS: Readonly<Record<string, true>> = Object.fromEntries(Object.keys(KNIGHT_LINES).map((id) => [id, true]));
import { lessonAllows, lessonMove, lessonPlan, samePosition, START_FEN, type LessonAction, type LessonId, type LessonStep, type LessonStepId } from "../../../../shared/play/tutorial/script";
import "../../../../shared/play/tutorial/knights"; // the Knight's Harrow's steps join the script
import { currentStep, hintDue, looksAt, reduceLesson, startLesson, viewGateOpens, type LessonEvent, type LessonState, type LessonViewSample } from "../../../../shared/play/tutorial/machine";
import { findHandMenu, narrationLocale, type XRHandMenuCapability } from "../../../../shared/play/tutorial/support";
import type { GameController, LessonMoves, StartOptions } from "../../../../web/src/core/gameController";
import type { SceneEngine } from "../../../../web/src/scene/sceneEngine";
import { BOARD_TOP, TILE, squareToWorld } from "../../../../web/src/scene/board";
import { GhostHands } from "../../../../web/src/scene/xr/tutorial/ghostHand";
import type { DemoStage } from "../../../../web/src/scene/xr/tutorial/demoTracks";
import { LESSON_VOICE, LESSON_VOICED } from "../../../../web/src/assets/audio/tutorial";
import { KNIGHT_VOICE } from "../../../../web/src/assets/audio/knights";
import { audio } from "../../../../web/src/audio/audioManager";
import { subscribeMatchAudioPreferences } from "../match-audio-settings";
import { GhostCursor } from "./ghost-cursor";
import { BoardGuide } from "../../lessons/card/board-guide"; // [lessons-ui]

/** What the overlay shows. */
export interface LessonSnapshot {
  step: LessonStepId;
  index: number;
  total: number;
  title: string;
  caption: string;
  how: string;
  input: LessonInput;
  passed: boolean;
  speaking: boolean;
  /** The narrator is heard in English under this language's subtitles. */
  englishVoice: boolean;
  finale: boolean;
  /** Which lesson this is: the Knight's Harrow's last step offers its whole Gambit to watch. */
  lesson: LessonId;
  labels: { lesson: string; step: string; skipStep: string; skipLesson: string; begin: string; repeat: string; voice: string };
}

export interface LessonRuntimeOptions {
  game: GameController;
  engine: SceneEngine;
  locale: Locale;
  /** The lesson to play: the First Lesson unless said. */
  lesson?: LessonId;
  onChange(snapshot: LessonSnapshot): void;
  /** The lesson is over: the match goes on as a real battle. */
  onFinish(outcome: "completed" | "skipped"): void;
}

/** The board's centre, at its top, in the world; and where the desktop camera turns round. */
const BOARD_CENTRE = new THREE.Vector3(0, BOARD_TOP, 0);
const ORBIT_CENTRE = new THREE.Vector3(0, 0.35, 0);
/** How high above the board top a figure is taken by its head, in world units (a giant's tabletop: about 11 cm). */
const FIGURE_HEAD = 1.05;
const BOARD_HALF = TILE * 4;
/** The look gate: how long the gaze must rest on the board, and how long the welcome is heard first at least. */
const LOOK_HOLD = 0.8;

export class LessonRuntime {
  private state: LessonState;
  private locale: Locale;
  private input: LessonInput = "mouse";
  private handMenu: XRHandMenuCapability | null = null;
  private unsubscribeHandMenu: (() => void) | null = null;
  private presenting = false;
  private disposed = false;
  private started = false;
  private readonly releases: (() => void)[] = [];
  // The rival's answer to the move just played (kept apart from the step, which may move on first).
  private pendingReply: { from: string; to: string } | null = null;
  /** The player's last move, carried into the next step: a pawn picked up in one step may be set down in the next. */
  private recentMove: { from: string; to: string; settled: boolean; promotion?: "q" | "r" | "b" | "n" } | null = null;
  private positionAfterMove: string | null = null;
  // The step being played.
  private stepClock = 0;
  private passedClock = 0;
  private lookHeld = 0;
  private pointerOnBoard = false;
  private keyLooked = false;
  /** The player has touched the view on desktop (a drag, the wheel, a key) since the step began. */
  private viewTouched = false;
  private baseline: LessonViewSample | null = null;
  private baselineMode: "xr" | "desktop" = "desktop";
  private demoStarted = false;
  private interactiveChanged = false;
  // The narrator.
  private readonly voice = new Audio();
  private speaking = false;
  private speakingUntil = 0;
  private volume = 1;
  // Each frame.
  private lastTick = 0;
  private windowFrame = 0;
  private xrFrameSession: XRSession | null = null;
  private readonly hands = new GhostHands();
  private readonly cursor: GhostCursor;
  private readonly guide: BoardGuide; // [lessons-ui] the aura on the piece, the gold arrow over its square
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly sample: LessonViewSample = { x: 0, y: 0, z: 0, scale: 1, yaw: 0, pitch: 0 };
  private readonly spherical = new THREE.Spherical();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_TOP);
  readonly moves: LessonMoves;

  private readonly lesson: LessonId;

  constructor(private readonly options: LessonRuntimeOptions) {
    this.locale = options.locale;
    this.lesson = options.lesson ?? "first";
    this.handMenu = findHandMenu();
    this.state = startLesson(lessonPlan({ handMenu: false }, this.lesson));
    this.moves = {
      allows: (from, to, promotion) => lessonAllows(currentStep(this.state), from, to, promotion),
      reply: (fen) => {
        const reply = this.pendingReply;
        if (!reply || !this.positionAfterMove || !samePosition(fen, this.positionAfterMove)) return null;
        this.pendingReply = null;
        return reply;
      },
    };
    const { renderer } = options.engine.getBattlefieldContext();
    this.cursor = new GhostCursor(renderer.domElement);
    this.guide = new BoardGuide(options.engine.getBattlefieldContext().scene); // [lessons-ui]
    this.voice.preload = "auto";
    this.voice.addEventListener("ended", () => { this.speaking = false; this.publish(); });
    this.releases.push(subscribeMatchAudioPreferences(preferences => { this.volume = Math.max(0, Math.min(1, preferences.volume / 100)); this.voice.volume = this.volume; }));
    const game = options.game;
    this.releases.push(game.on("move", event => {
      const step = currentStep(this.state);
      if (event.color !== "w" || !step) return;
      if (step.gate.kind === "move" && step.gate.from === event.from && step.gate.to === event.to) {
        this.positionAfterMove = game.getSnapshot().fen;
        this.pendingReply = step.reply;
      }
      // The move shown is being made: the demonstration gives way to it (and to its duel).
      const shown = lessonMove(step);
      if (shown && shown.from === event.from && shown.to === event.to) { this.hands.stop(); this.cursor.stop(); this.demoStarted = true; }
      this.recentMove = { from: event.from, to: event.to, settled: false, ...(event.promotion ? { promotion: event.promotion as "q" | "r" | "b" | "n" } : {}) };
      this.act({ kind: "move", from: event.from, to: event.to, settled: false, ...(event.promotion ? { promotion: event.promotion as "q" | "r" | "b" | "n" } : {}) });
    }));
    this.releases.push(game.on("settled", event => {
      if (event.color !== "w") return;
      const crowned = this.recentMove?.from === event.from && this.recentMove.to === event.to ? this.recentMove.promotion : undefined;
      if (this.recentMove?.from === event.from && this.recentMove.to === event.to) this.recentMove.settled = true;
      this.act({ kind: "move", from: event.from, to: event.to, settled: true, ...(crowned ? { promotion: crowned } : {}) });
    }));
    // A resignation (from the pause menu) ends the lesson: the real battle follows.
    this.releases.push(game.on("gameover", result => { if (result.reason === "resignation") this.dispatch({ type: "skip-lesson" }); }));
    const canvas = renderer.domElement;
    const onPointer = (event: PointerEvent) => { this.pointerOnBoard = this.overBoard(event, canvas); };
    const onKey = (event: KeyboardEvent) => { if (event.key.startsWith("Arrow") || event.key === "Enter") this.keyLooked = true; this.viewTouched = true; };
    const onTouch = () => { this.viewTouched = true; };
    canvas.addEventListener("pointermove", onPointer);
    canvas.addEventListener("keydown", onKey);
    canvas.addEventListener("pointerdown", onTouch);
    canvas.addEventListener("wheel", onTouch, { passive: true });
    this.releases.push(() => {
      canvas.removeEventListener("pointermove", onPointer); canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onTouch); canvas.removeEventListener("wheel", onTouch);
    });
  }

  /** How the game is begun for the lesson (MatchExperience's begin): the current step's position, held by the lesson. */
  startOptions(): StartOptions {
    const fen = this.positionWanted() ?? START_FEN; // both lessons begin from the starting position
    return { mode: "ai", difficulty: "easy", playerColor: "w", clockMinutes: null, startingFen: fen, lesson: this.moves };
  }

  /** Begins the lesson on the board MatchExperience has just started. */
  run(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.lastTick = performance.now();
    this.enterStep();
    this.schedule();
  }

  skipStep(): void { this.dispatch({ type: "skip-step" }); }
  skipLesson(): void { this.dispatch({ type: "skip-lesson" }); }
  /** Begin the battle: the last step's gate, and the lesson's end at once. */
  begin(): void { this.act({ kind: "begin" }); this.dispatch({ type: "next" }); }
  /** Says the step's line again. */
  repeat(): void { const step = currentStep(this.state); if (step) this.speak(this.state.practising ? "practice" : step.line); }

  /** A press or move the board refused (SceneEngine onMoveRefused): the spoken hint, now and then. */
  refused(): void {
    this.dispatch({ type: "refused" });
    if (hintDue(this.state) && !this.speaking) this.speak("hint");
  }

  setLocale(locale: Locale): void { if (locale !== this.locale) { this.locale = locale; this.publish(); } }

  /** The current snapshot (for a first render). */
  snapshot(): LessonSnapshot {
    const step = currentStep(this.state) ?? lessonStepFallback(this.state);
    const n = this.state.index + 1, total = this.state.plan.length, locale = this.locale, practising = this.state.practising;
    return {
      step: step.id, index: this.state.index, total,
      title: practising ? `${lessonUi(step.title, locale)} · ${lessonUi("practice", locale)}` : lessonUi(step.title, locale),
      caption: lessonLine(practising ? "practice" : step.line, locale),
      how: lessonHow(step.line, this.input, locale), input: this.input, passed: this.state.passed, speaking: this.speaking,
      englishVoice: this.lesson === "first" ? narrationLocale(locale, LESSON_VOICED) !== locale : !KNIGHT_VOICE[locale]?.[step.line as KnightLineId] && !!KNIGHT_VOICE.en?.[step.line as KnightLineId],
      finale: step.id === "finale" || step.id === "knightFinale", lesson: this.lesson,
      labels: {
        lesson: lessonUi(this.lesson === "knights" ? "knightLesson" : "lesson", locale), step: lessonUi("stepOf", locale, { n, total }), skipStep: lessonUi("skipStep", locale),
        skipLesson: lessonUi("skipLesson", locale), begin: lessonUi(this.lesson === "knights" ? "knightWatch" : "begin", locale), repeat: lessonUi("repeat", locale), voice: lessonUi("voiceFallback", locale),
      },
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.windowFrame);
    this.xrFrameSession = null;
    this.guide.dispose(); // [lessons-ui]
    for (const release of this.releases.splice(0)) release();
    this.unsubscribeHandMenu?.();
    this.voice.pause(); this.voice.removeAttribute("src");
    this.hands.dispose();
    this.cursor.dispose();
    this.options.engine.setLessonMarks([]);
    if (this.interactiveChanged) this.options.engine.setInteractive(true);
  }

  // ------------------------------------------------------------------ steps

  private dispatch(event: LessonEvent): void {
    if (this.disposed) return;
    const before = this.state;
    this.state = reduceLesson(this.state, event);
    if (this.state === before) return;
    if (this.state.outcome) { this.finish(this.state.outcome); return; }
    const practice = this.state.practising && !before.practising;
    if (practice || this.state.index !== before.index || this.state.plan !== before.plan && currentStep(before)?.id !== currentStep(this.state)?.id) this.enterStep();
    else if (this.state.passed && !before.passed) this.stepPassed();
    this.publish();
  }

  private act(action: LessonAction): void { this.dispatch({ type: "action", action }); }

  private positionWanted(): string | null {
    // The step's own position, or for a step that keeps the board, nothing.
    return currentStep(this.state)?.fen ?? null;
  }

  private enterStep(): void {
    const step = currentStep(this.state);
    if (!step) return;
    this.stepClock = 0; this.passedClock = 0; this.lookHeld = 0; this.keyLooked = false; this.demoStarted = false; this.viewTouched = false;
    this.baseline = null;
    this.hands.stop(); this.cursor.stop();
    // The step's move already begun in the step before (picked up there, set down at once): it counts, and the board
    // is left as it is.
    const carried = this.recentMove; this.recentMove = null;
    const begun = !this.state.practising && !!carried && step.gate.kind === "move" && carried.from === step.gate.from && carried.to === step.gate.to;
    if (begun) this.recentMove = carried; else this.setBoard(step);
    this.options.engine.setLessonMarks(begun ? [] : step.marks);
    this.applyInteractive(step);
    this.speak(this.state.practising ? "practice" : step.line);
    if (step.gate.kind === "palm" && this.handMenu?.open) this.act({ kind: "palm" });
    if (begun && carried) this.act({ kind: "move", from: carried.from, to: carried.to, settled: carried.settled });
    this.publish();
  }

  /** The step's position, unless the board is already there (or still busy getting there: the rival's answer). */
  private setBoard(step: LessonStep): void {
    if (!step.fen) return;
    const game = this.options.game, snapshot = game.getSnapshot();
    if (samePosition(snapshot.fen, step.fen) && snapshot.status === "playing") return;
    this.pendingReply = null; this.positionAfterMove = null;
    game.start(this.startOptions());
  }

  /** In a headset, a step that teaches moving the world takes every pinch for the world, none for the pieces. */
  private applyInteractive(step: LessonStep): void {
    const worldOnly = this.presenting && step.gate.kind === "view";
    if (worldOnly) { this.options.engine.setInteractive(false); this.interactiveChanged = true; }
    else if (this.interactiveChanged) { this.options.engine.setInteractive(true); this.interactiveChanged = false; }
  }

  private stepPassed(): void {
    this.passedClock = 0;
    this.hands.stop(); this.cursor.stop();
    audio.blip("press");
  }

  private finish(outcome: "completed" | "skipped"): void {
    this.voice.pause();
    this.hands.stop(); this.cursor.stop();
    this.options.engine.setLessonMarks([]);
    const done = this.options.onFinish;
    this.dispose();
    done(outcome);
  }

  // ---------------------------------------------------------------- narrator

  private speak(line: LessonLineId): void {
    const url = this.voiceFor(line);
    const words = lessonLine(line, this.locale);
    // Without a recording the caption is given the time it would take to say (so the lesson keeps its pace).
    this.speakingUntil = performance.now() / 1000 + Math.max(2, words.length * 0.055);
    this.speaking = true;
    if (!url || audio.isMuted) { this.voice.pause(); this.publish(); return; }
    this.voice.src = url;
    this.voice.volume = this.volume;
    this.speakingUntil = Infinity;
    void this.voice.play().catch(() => { this.speakingUntil = performance.now() / 1000 + Math.max(2, words.length * 0.055); });
    this.publish();
  }

  /** George's take of `line`: in the player's language where it was voiced, else in English (the First Lesson by
   * language, the Knight's Harrow line by line), else none (the caption alone is shown for its reading time). */
  private voiceFor(line: LessonLineId): string | undefined {
    if (line in KNIGHT_LINE_IDS) return KNIGHT_VOICE[this.locale]?.[line as KnightLineId] ?? KNIGHT_VOICE.en?.[line as KnightLineId];
    return LESSON_VOICE[narrationLocale(this.locale, LESSON_VOICED)]?.[line as FirstLineId];
  }

  // ------------------------------------------------------------------ frames

  private schedule(): void {
    if (this.disposed) return;
    this.windowFrame = requestAnimationFrame(this.windowTick);
  }

  private readonly windowTick = (now: number) => { this.tick(now); this.schedule(); };
  private readonly xrTick = (now: number) => {
    const session = this.options.engine.getBattlefieldContext().renderer.xr.getSession();
    if (this.disposed || !session || session !== this.xrFrameSession) { this.xrFrameSession = null; return; }
    this.tick(now);
    session.requestAnimationFrame(this.xrTick);
  };

  private tick(now: number): void {
    if (this.disposed) return;
    const delta = Math.min(0.1, (now - this.lastTick) / 1000);
    // Both the page's and the headset's frames call in: one tick a frame.
    if (delta < 0.004) return;
    this.lastTick = now;
    const { renderer, camera } = this.options.engine.getBattlefieldContext();
    const session = renderer.xr.isPresenting ? renderer.xr.getSession() : null;
    if (session && this.xrFrameSession !== session) { this.xrFrameSession = session; session.requestAnimationFrame(this.xrTick); }
    this.watchPresence(!!session, camera);
    this.watchInput(session);
    this.watchHandMenu();
    const step = currentStep(this.state);
    if (!step) return;
    this.stepClock += delta;
    if (this.speaking && (this.voice.ended || performance.now() / 1000 > this.speakingUntil)) { this.speaking = false; this.publish(); }
    if (!this.state.passed) {
      if (!this.demoStarted && this.stepClock > 0.5) this.startDemo(step);
      this.watchGate(step, delta, camera);
    } else {
      this.passedClock += delta;
      // On once the line has been heard (or after a few seconds) and the board is quiet: the rival has answered. A
      // pick-up step goes on at once, as its piece may already be on its way.
      const snapshot = this.options.game.getSnapshot();
      // A duel's camera still on stage after its move has settled counts as busy (SceneEngine.combatActive).
      const staged = !snapshot.busy && (!this.options.engine.combatActive || this.passedClock > 12);
      const quiet = (step.gate.kind === "select" || staged) && !snapshot.thinking && !this.pendingReply;
      const heard = !this.speaking || this.passedClock > (step.gate.kind === "select" ? 1.5 : 5);
      if (step.gate.kind !== "begin" && quiet && this.passedClock > 0.6 && heard) this.dispatch({ type: "next" });
    }
    if (session) this.hands.update(delta);
    else this.cursor.update(delta, camera);
    this.guide.update(delta, this.state.passed ? [] : step.marks, camera, session); // [lessons-ui]
  }

  private watchPresence(presenting: boolean, camera: THREE.Camera): void {
    if (presenting === this.presenting) return;
    this.presenting = presenting;
    this.baseline = null;
    const rig = presenting && camera.parent && !(camera.parent as THREE.Scene).isScene ? camera.parent : null;
    if (rig) rig.add(this.hands.root); else this.hands.root.removeFromParent();
    const step = currentStep(this.state);
    if (step) { this.applyInteractive(step); this.demoStarted = false; this.hands.stop(); this.cursor.stop(); }
    this.replan();
  }

  private watchInput(session: XRSession | null): void {
    let input: LessonInput = "mouse";
    if (session) {
      input = "controllers";
      for (const source of session.inputSources) if (source.hand) { input = "hands"; break; }
    }
    if (input !== this.input) { this.input = input; this.publish(); }
  }

  private watchHandMenu(): void {
    const menu = findHandMenu();
    if (menu === this.handMenu && (this.unsubscribeHandMenu || !menu)) return;
    this.unsubscribeHandMenu?.(); this.unsubscribeHandMenu = null;
    this.handMenu = menu;
    if (menu) this.unsubscribeHandMenu = menu.subscribe(open => { if (open) this.act({ kind: "palm" }); });
    this.replan();
  }

  private replan(): void {
    this.dispatch({ type: "replan", plan: lessonPlan({ handMenu: this.presenting && !!this.handMenu }, this.lesson) });
  }

  private watchGate(step: LessonStep, delta: number, camera: THREE.Camera): void {
    const gate = step.gate;
    if (gate.kind === "select") {
      if (this.options.engine.selectedSquare === gate.square) this.act({ kind: "select", square: gate.square });
    } else if (gate.kind === "look") {
      // The welcome is heard first; then the board must be looked at (in a headset), or pointed at (on desktop).
      if (this.speaking && this.stepClock < 6) return;
      if (this.presenting) {
        camera.getWorldPosition(this.v); camera.getWorldDirection(this.w);
        const toBoard = this.v.subVectors(BOARD_CENTRE, this.v);
        this.lookHeld = looksAt(this.w, toBoard) ? this.lookHeld + delta : 0;
        if (this.lookHeld >= LOOK_HOLD) this.act({ kind: "look" });
      } else if (this.pointerOnBoard || this.keyLooked) this.act({ kind: "look" });
    } else if (gate.kind === "view") {
      const mode = this.presenting ? "xr" : "desktop";
      if (!this.measureView(camera)) return;
      // The view the step starts from: followed for its first moments (a camera still coming home from a duel is not
      // the player's doing), then held. On desktop the player must also have touched the view.
      const settling = this.stepClock < 1.2 || (mode === "desktop" && !this.viewTouched);
      if (!this.baseline || this.baselineMode !== mode || settling) { this.baseline = { ...this.sample }; this.baselineMode = mode; return; }
      if (viewGateOpens(gate.view, mode, this.baseline, this.sample)) this.act({ kind: "view", view: gate.view });
    }
  }

  /** Where the player stands to the world now (LessonViewSample), into `this.sample`. */
  private measureView(camera: THREE.Camera): boolean {
    if (this.presenting) {
      const rig = camera.parent;
      if (!rig || (rig as THREE.Scene).isScene) return false;
      rig.updateMatrixWorld(true);
      rig.worldToLocal(this.v.copy(BOARD_CENTRE));
      this.sample.x = this.v.x; this.sample.y = this.v.y; this.sample.z = this.v.z;
      this.sample.scale = rig.scale.x; this.sample.yaw = rig.rotation.y; this.sample.pitch = 0;
      return true;
    }
    this.spherical.setFromVector3(this.v.subVectors(camera.position, ORBIT_CENTRE));
    this.sample.x = this.v.x; this.sample.y = this.v.y; this.sample.z = this.v.z;
    this.sample.scale = this.spherical.radius; this.sample.yaw = this.spherical.theta; this.sample.pitch = this.spherical.phi;
    return true;
  }

  private overBoard(event: PointerEvent, canvas: HTMLCanvasElement): boolean {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.options.engine.getBattlefieldContext().camera);
    const hit = this.raycaster.ray.intersectPlane(this.boardPlane, this.w);
    return !!hit && Math.abs(hit.x) <= BOARD_HALF && Math.abs(hit.z) <= BOARD_HALF;
  }

  // ---------------------------------------------------------- demonstrations

  private startDemo(step: LessonStep): void {
    this.demoStarted = true;
    const demo = step.demo;
    if (demo.kind === "none") return;
    if (this.presenting) {
      this.hands.play(demo.kind, stage => this.measureStage(stage, demo.from ?? null, demo.to ?? null));
    } else if (demo.kind !== "palm-turn") {
      this.cursor.play(demo.kind, demo.from ?? null, demo.to ?? null);
    }
  }

  /** The demonstration's stage in the VR rig's space: the head, the board and its squares, a figure's height. */
  private measureStage(stage: DemoStage, from: string | null, to: string | null): boolean {
    const { camera } = this.options.engine.getBattlefieldContext();
    const rig = camera.parent;
    if (!rig || (rig as THREE.Scene).isScene) return false;
    rig.updateMatrixWorld(true);
    const local = (point: THREE.Vector3): [number, number, number] => { rig.worldToLocal(point); return [point.x, point.y, point.z]; };
    const mutable = stage as { head: [number, number, number]; boardCentre: [number, number, number]; from: [number, number, number] | null; to: [number, number, number] | null; figure: number };
    mutable.head = [camera.position.x, camera.position.y, camera.position.z];
    mutable.boardCentre = local(this.v.copy(BOARD_CENTRE));
    mutable.from = from ? local(squareToWorld(from)) : null;
    mutable.to = to ? local(squareToWorld(to)) : null;
    mutable.figure = FIGURE_HEAD / Math.max(0.01, rig.scale.x);
    return true;
  }

  private publish(): void { if (!this.disposed && currentStep(this.state)) this.options.onChange(this.snapshot()); }
}

function lessonStepFallback(state: LessonState): LessonStep {
  return currentStep({ ...state, outcome: null })!;
}
