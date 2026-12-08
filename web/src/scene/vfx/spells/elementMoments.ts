/**
 * The element moments in the match (shared/play/elements-casting.ts plans them; docs/play/ELEMENTS.md): the casts that are
 * not a capture's spell, kept and ticked here so the scene's own hooks stay one line each. The Aegis round a King in
 * check (held until the check ends), the mate's shattering Aegis and its finisher, Aethelgard's Ice Wall, the Aurora Veil,
 * the Knights' and Rooks' flourishes and Korvenia's guard.
 *
 * Everything here is drawn on top and nothing waits on it: a moment the runtime cannot make now (not loaded, cold, over
 * budget at this tier, reduced motion, a headset) is simply not cast, and the match plays what it plays today. Every
 * cast is ticked on the scene's clock (so a hit-stop holds it) and sounds the bank's borrowed cues
 * (elements-casting-sound.ts).
 */
import * as THREE from "three";
import { elementSoundCue, ELEMENT_SOUNDS } from "../../../../../shared/play/elements-casting-sound";
import { chooseElementMoment, elementSpellsFor, startFenOf, type BoardSpot, type CastingArmy, type CastingMove, type CastingSide, type ElementCue, type ElementMovePlan } from "../../../../../shared/play/elements-casting";
import type { QualityPreset } from "../../quality";
import { elementLook } from "../elements/looks";
import { planElementCast, toLibrary } from "../../../../../shared/play/elements-runtime";
import { elementReady, elementsRuntime, loadElementsRuntime, releaseElementsRuntime, type ElementHandle, type ElementsHost, type ElementSpellId } from "../elements";

/**
 * The longest the match's loading screen waits for the element spells to warm (SceneEngine.effectsReady): 30 to 70 s
 * on a software renderer, a few seconds on a GPU. A spell not warm by then falls back until it is.
 */
export const ELEMENTS_WARM_CAP_MS = 90_000;

export interface ElementMomentsHost {
  /** Whether moments may be drawn at all now: not under reduced motion, on the map or on the menu's board. */
  allowed(): boolean;
  tier(): QualityPreset;
  /** The photosensitive form, where the match has one. */
  reduced(): boolean;
  /** Dice for one cast (the match's show dice for this ply). */
  seed(salt: string): number;
  /** A square, or a place between squares, on the stone. */
  spot(at: BoardSpot): THREE.Vector3;
  /** Plays one of the bank's cues where it happens; false where the bank has no take. */
  sound(cue: string, volume: number, at: THREE.Vector3): void;
  /** Camera shake from a cast's blow (already 0 in the reduced form). */
  shake(amount: number): void;
}

export interface ElementLive { handle: ElementHandle; spell: ElementSpellId; at: THREE.Vector3; struck: boolean; silent: boolean }

export class ElementMoments {
  private readonly live = new Set<ElementLive>();
  /** The Aegis held round each side's King while it is in check. */
  private readonly checks = new Map<CastingSide, ElementLive>();
  /** Korvenia's guard over the piece being taken, until the blow breaks it. */
  private guarded: ElementLive | null = null;
  private planKey = "";
  private planned: ElementMovePlan | null = null;
  private warmedFor = "";
  /** The warm-up of this match's spells, settled when it is done or has failed. */
  private warming: Promise<void> = Promise.resolve();
  /** This match loaded the runtime (the menu's board never does): it clears it with its board and releases it when it goes. */
  private owns = false;

  constructor(private readonly host: ElementMomentsHost) {}

  /**
   * Loads the runtime (once) and warms the spells of the two kingdoms in play, in the background: until then every
   * spell reports not ready and falls back. Never on the menu's board.
   */
  prepare(runtimeHost: ElementsHost, armies: Readonly<Record<CastingSide, CastingArmy>>): void {
    const key = `${armies.w} ${armies.b}`;
    if (this.warmedFor === key) return;
    // Other kingdoms in the same engine (a new match): the runtime builds its world for one list, so it is built again.
    if (this.warmedFor && this.owns) releaseElementsRuntime();
    this.warmedFor = key;
    this.owns = true;
    const spells = [...new Set([...elementSpellsFor(armies.w), ...elementSpellsFor(armies.b)])];
    // One warm per world, with every spell the two kingdoms can cast: the runtime builds its world for that list.
    this.warming = loadElementsRuntime(runtimeHost).then(runtime => runtime?.warm(spells)).then(() => undefined, error => console.warn("[elements] warm-up failed; spells fall back", error));
  }

  /** Settles when the warm-up is done, or after `limit` ms: the loading screen waits on it, never a frame. */
  warmed(limit = ELEMENTS_WARM_CAP_MS): Promise<void> {
    return Promise.race([this.warming, new Promise<void>(resolve => setTimeout(resolve, limit))]);
  }

  /** Whether an element spell can be drawn now. */
  canMake(spell: ElementSpellId): boolean {
    return this.host.allowed() && elementReady(spell, this.host.tier());
  }

  /** The plan of the move just played (the last of `moves`), cached for the move. */
  plan(moves: readonly CastingMove[], armies: Readonly<Record<CastingSide, CastingArmy>>, seed: number | null, pgn: string): ElementMovePlan | null {
    const key = `${seed}|${armies.w}|${armies.b}|${moves.map(move => move.san).join(" ")}`;
    if (key !== this.planKey) {
      this.planKey = key;
      try { this.planned = chooseElementMoment({ seed, moves, armies, startFen: startFenOf(pgn) }); } catch (error) { console.warn("[elements] no plan for this move", error); this.planned = null; }
    }
    return this.planned;
  }

  /**
   * Casts one moment's spell, or nothing (null) where it cannot be made. `at` and `from` default to the cue's board places;
   * `target` is the figure it is for (a King's dome follows its King).
   */
  cast(cue: ElementCue, options: { at?: THREE.Vector3; from?: THREE.Vector3; target?: THREE.Object3D | null; victim?: ElementCue["rank"]; silent?: boolean } = {}): ElementLive | null {
    const runtime = elementsRuntime();
    if (!runtime || !this.canMake(cue.spell)) return null;
    const tier = this.host.tier(), reduced = this.host.reduced();
    const at = options.at ?? this.host.spot(cue.at);
    const from = options.from ?? (cue.from ? this.host.spot(cue.from) : undefined);
    let handle: ElementHandle;
    try {
      handle = runtime.cast({
        spell: cue.spell, at, ...(from ? { from } : {}), target: options.target ?? null, held: cue.held === true,
        controls: elementLook(cue.spell, { army: cue.army, rank: cue.rank, moment: cue.moment, tier, reduced, ...(options.victim ? { victim: options.victim } : {}) }),
        seed: this.host.seed(`element ${cue.moment} ${cue.spell}`), tier, reduced,
      });
    } catch (error) { console.warn("[elements] a moment could not be cast", error); return null; }
    const live: ElementLive = { handle, spell: cue.spell, at: at.clone(), struck: false, silent: options.silent === true };
    this.live.add(live);
    const cast = elementSoundCue(cue.spell, "cast");
    if (cast && !live.silent) this.host.sound(cast, ELEMENT_SOUNDS[cue.spell]?.volume ?? 1, live.at);
    return live;
  }

  /** The Aegis round a King put in check: held until {@link releaseChecks} (or a new one for that King). */
  holdCheck(cue: ElementCue, king: THREE.Object3D | null): void {
    this.letGo(this.checks.get(cue.side) ?? null);
    const live = this.cast(cue, { target: king, ...(king ? { at: king.position.clone() } : {}) });
    if (live) this.checks.set(cue.side, live); else this.checks.delete(cue.side);
  }

  /** The check is over (answered, or the game moved on): every King's Aegis fades. */
  releaseChecks(): void {
    for (const live of this.checks.values()) this.letGo(live);
    this.checks.clear();
  }

  /**
   * Checkmate as the mating move lands: the King's Aegis rises and breaks, and the winner's finisher plays over it.
   * Returns the finisher's cast where it was drawn (the ending's camera holds wide for Supernova and Blizzard).
   */
  mate(plan: NonNullable<ElementMovePlan["mate"]>, king: THREE.Object3D | null): ElementLive | null {
    this.releaseChecks();
    const dome = this.cast(plan.shatter, { target: king, ...(king ? { at: king.position.clone() } : {}) });
    if (dome) this.breakAt(dome, Math.max(0.45, dome.handle.blowAt + 0.2));
    return plan.finisher ? this.cast(plan.finisher, king ? { at: king.position.clone() } : {}) : null;
  }

  /**
   * Seconds from casting `cue` to its blow, from `from` to `at` (board units), as the runtime will plan it
   * (shared/play/elements-runtime.ts planElementCast): for timing a cast so its blow lands on a given frame.
   */
  plannedBlow(cue: ElementCue, from: THREE.Vector3, at: THREE.Vector3): number {
    const speed = elementLook(cue.spell, { army: cue.army, rank: cue.rank, moment: cue.moment, tier: this.host.tier() }).speed;
    return planElementCast(cue.spell, { from: toLibrary(from), to: toLibrary(at), ...(speed !== undefined ? { speed } : {}) }).blowAt;
  }

  /** Korvenia's guard raised over the piece about to be taken, from its Bishop or Queen. */
  raiseGuard(cue: ElementCue, victim: THREE.Object3D, from: THREE.Vector3 | undefined, kind: ElementCue["rank"]): void {
    this.letGo(this.guarded);
    this.guarded = this.cast(cue, { at: victim.position.clone(), target: victim, victim: kind, ...(from ? { from } : {}) });
  }

  /** The blow has landed: the guard's dome breaks (then the piece dies, as it always did). */
  breakGuard(): void {
    const live = this.guarded;
    this.guarded = null;
    if (live) this.shatter(live);
  }

  /** Ticks every cast on the scene's clock; sounds each one's blow once; drops what is done. */
  update(seconds: number): void {
    for (const live of this.live) {
      let state;
      try { state = live.handle.update(seconds); } catch (error) { console.warn("[elements] a moment failed; it is taken away", error); this.drop(live); continue; }
      if (state.struck && !live.struck) {
        live.struck = true;
        const strike = elementSoundCue(live.spell, "strike");
        // A held dome's blow is it closing round the King: it breaks with a sound of its own (shatter), not here.
        if (strike && !live.silent && live.spell !== "aegis") this.host.sound(strike, ELEMENT_SOUNDS[live.spell]?.volume ?? 1, live.at);
      }
      if (state.shake > 0) this.host.shake(state.shake);
      if (state.done) this.drop(live);
    }
    for (const pending of [...this.breaks]) {
      pending.in -= seconds;
      if (pending.in <= 0) { this.breaks.delete(pending); if (this.live.has(pending.live)) this.shatter(pending.live); }
    }
  }

  /** A rebuilt board, a new game or Undo: every moment, and every element spell in the air, goes with the board it was cast on. */
  clear(): void {
    for (const live of this.live) live.handle.dispose();
    if (this.owns) elementsRuntime()?.clear();
    this.live.clear(); this.checks.clear(); this.breaks.clear();
    this.guarded = null;
  }

  dispose(): void {
    this.clear();
    if (this.owns) releaseElementsRuntime();
    this.owns = false;
  }

  private readonly breaks = new Set<{ live: ElementLive; in: number }>();

  private breakAt(live: ElementLive, seconds: number): void {
    this.breaks.add({ live, in: seconds });
  }

  /** The dome breaks: a hard ripple at its heart (the library's own hit, where the runtime has it), then its end. */
  private shatter(live: ElementLive): void {
    const handle = live.handle as ElementHandle & { strike?(at?: THREE.Vector3, strength?: number): void };
    try { handle.strike?.(live.at, 2); } catch (error) { console.warn("[elements] the dome's break failed", error); }
    handle.release();
    const cue = elementSoundCue(live.spell, "strike");
    if (cue && !live.silent) this.host.sound(cue, ELEMENT_SOUNDS[live.spell]?.volume ?? 1, live.at);
  }

  private letGo(live: ElementLive | null): void {
    if (live && this.live.has(live)) live.handle.release();
  }

  private drop(live: ElementLive): void {
    live.handle.dispose();
    this.live.delete(live);
    for (const [side, held] of this.checks) if (held === live) this.checks.delete(side);
    if (this.guarded === live) this.guarded = null;
  }
}
