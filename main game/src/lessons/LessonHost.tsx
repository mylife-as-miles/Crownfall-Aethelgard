/**
 * The lessons on the desktop app (and on the desktop screens the Quest app embeds): one host over every screen. It sees
 * which area is on screen (bindings.ts), offers that area's lesson on a first visit (never forced: Show me, or Not now),
 * and plays it: George says each step (narrator.ts), and the lesson card (card/LessonCard.tsx) carries him as a person:
 * his medallion glowing while he speaks, the step's demonstration, its title, his words with keywords and input glyphs,
 * the line saying how for the input in use, the step's diamonds and a prompt row that answers the keyboard, the pad and
 * the pointer (Continue, Hear it again, Skip step, Skip lesson). The rest of the screen dims and softly blurs round the
 * control to use, a gold frame rings it without covering it, an ornate gold arrow points to it from the card, and a
 * ghost pointer shows the gesture first. Each step waits for the player's own action, read
 * from the screen (probes.ts). What happened is remembered on the device (shared/lessons/memory.ts), and every lesson can
 * be replayed from Settings (`replay`).
 *
 * The First Lesson is not played here: it has its own runtime on the board (play/tutorial). It is listed with the others.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { CODEX_STEP_TITLES } from "../../../shared/lessons/codex";
import { lessonMedia } from "../../../shared/lessons/media";
import type { Locale } from "../../../shared/menu/localization";
import { LESSONS, lessonById, lineKey, type LessonArea, type LessonCapability, type LessonDef, type LessonId, type LessonInput, type LessonPlatform, type LessonStepDef } from "../../../shared/lessons/registry";
import { LESSONS_LOCALES, lessonsHowRich, lessonsLine, lessonsLineRich, lessonsUi, lessonSummary, lessonTitle } from "../../../shared/lessons/lines";
import { currentLessonStep, reduceSteps, startSteps, type LessonsEvent, type LessonsState } from "../../../shared/lessons/machine";
import { SessionLessonMemory } from "../../../shared/lessons/memory";
import { lessonSteps, placeOf, type LessonPlace } from "../../../shared/lessons/plan";
import { onLessonSignal } from "../../../shared/lessons/signals";
import { DESKTOP_AREAS, DESKTOP_BLOCKERS, DESKTOP_SIGNALS, DESKTOP_TARGETS, probeKinds } from "./bindings";
import { firstVisible, holdsNow, ProbeWatch, visible } from "./probes";
import { LessonNarrator, type NarrationVoice } from "./narrator";
import { cardWord } from "./card/card-words";
import { LessonCard, type CardPrompt } from "./card/LessonCard";
import { GoldArrow } from "./card/Ornaments";
import { arrowBetween, placeCard as placeCardBox, type Box } from "./card/placement";
import { usePrompts, type PromptHandlers } from "./card/usePrompts";
import "./lessons.css";

export interface LessonReplay { id: LessonId; nonce: number; /** Start at this step (its id), where the lesson plays it here. */ step?: string }
/** Sent on the window whenever a lesson's status changes on this device (the Settings list refreshes). */
export const LESSONS_CHANGED_EVENT = "crownfall:lessons-changed";
/** Sent (cancelable) by the "?" on an area: the Tutorials codex takes it (preventDefault) and opens at that entry; if
 * nothing takes it, the "?" plays the lesson instead. */
export const OPEN_TUTORIALS_EVENT = "crownfall:open-tutorials";

export interface LessonHostProps {
  locale: Locale;
  platform: LessonPlatform;
  input: LessonInput;
  /** The select button's name for the pad in use (A, ×, B), for the gamepad how-to lines. */
  selectGlyph: string;
  reducedMotion: boolean;
  /** 0 to 1: the narrator follows Master volume. */
  volume: number;
  /** Lessons may offer themselves (not in an automated run unless asked, see App). */
  offers: boolean;
  /** What this build and device offer (registry.ts capabilities). */
  capabilities: readonly LessonCapability[];
  /** A lesson asked for from Settings: played as soon as its area is on screen. */
  replay: LessonReplay | null;
  onReplayTaken(): void;
  /** The menus' own translate(), for the names of controls in the how-to lines. */
  translateName(source: string): string;
}

type Phase = "idle" | "offer" | "running" | "done";

interface Card {
  phase: Phase;
  lesson: LessonId | null;
  /** The step's id (its line key is `<lesson>.<step>`). */
  step: string | null;
  index: number;
  total: number;
  /** George's words and the how-to line, with their rich-text marks. */
  caption: string;
  how: string;
  passed: boolean;
  voice: NarrationVoice;
  speaking: boolean;
  hidden: boolean;
}

const IDLE: Card = { phase: "idle", lesson: null, step: null, index: 0, total: 0, caption: "", how: "", passed: false, voice: "none", speaking: false, hidden: false };
/** An area must stay on screen this long before its lesson is offered (no offer flashes past a screen in transit). */
const SETTLE_SECONDS = 2.5;
/** A running lesson whose area has gone for this long (not merely covered by a film or dialog) ends. */
const LEFT_SECONDS = 1.4;
/** After the gate opens, the next step comes when the line has been said, or after this long at most. */
const PASS_HOLD = { min: 0.9, max: 3.2 };
const POLL_MS = 150;

const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
const now = () => performance.now() / 1000;

/** The steps of `lesson` played here: offered by the build and device, and readable on this page. */
export function playableSteps(lesson: LessonDef, place: LessonPlace): LessonStepDef[] {
  return lessonSteps(lesson, place).filter(step => !!DESKTOP_SIGNALS[step.gate.signal]);
}

/** The areas on screen now, most specific first. */
export function activeAreas(): LessonArea[] {
  return DESKTOP_AREAS.filter(entry => holdsNow(entry.probe)).map(entry => entry.area);
}

export const blocked = (): boolean => DESKTOP_BLOCKERS.some(selector => firstVisible(selector) !== null || (selector.startsWith("main") && document.querySelector(selector) !== null));

/** Capabilities read from the screen at the moment a lesson starts. */
function momentCapabilities(): LessonCapability[] {
  const out: LessonCapability[] = [];
  const setup = firstVisible(".match-setup");
  if (setup) out.push(setup.classList.contains("is-local-duel") ? "local-duel" : "classic");
  return out;
}

function rectIn(host: DOMRect, element: Element, pad = 0): DOMRect {
  const r = element.getBoundingClientRect();
  return new DOMRect(r.left - host.left - pad, r.top - host.top - pad, r.width + pad * 2, r.height + pad * 2);
}

/** The screen's own controls (not the lessons' own), as boxes in the host, padded: what the card should keep off. */
function screenControls(host: DOMRect): Box[] {
  const controls: Box[] = [];
  const hostElement = document.querySelector(".lessons-host");
  for (const element of document.querySelectorAll("button, input, select, label, a[href], [data-nav], [role='button'], [role='radio'], [role='tab']")) {
    if (hostElement?.contains(element) || !visible(element)) continue;
    const r = element.getBoundingClientRect();
    if (Number(getComputedStyle(element).opacity) < 0.05) continue;
    // The First Lesson's offer row counts several times over: it must never be hidden.
    if (element.closest(".lesson-entry")) { const row = element.closest(".lesson-entry")!.getBoundingClientRect(); for (let i = 0; i < 6; i++) controls.push({ x: row.left - host.left - 8, y: row.top - host.top - 8, width: row.width + 16, height: row.height + 16 }); }
    controls.push({ x: r.left - host.left - 8, y: r.top - host.top - 8, width: r.width + 16, height: r.height + 16 });
    if (controls.length > 160) break;
  }
  return controls;
}

/** The target of the running step, as a box in the host (padded), or null. */
function targetBox(host: DOMRect, target: string | null | undefined, pad: number): DOMRect | null {
  for (const selector of target ? DESKTOP_TARGETS[target] ?? [] : []) { const found = firstVisible(selector); if (found) return rectIn(host, found, pad); }
  return null;
}

/** Where a card of `size` goes in the host (card/placement.ts): the place that covers the target least (never, if any
 * place can), then the fewest other controls. Kept for the "?" button, which is placed the same way. */
function placeCard(host: DOMRect, size: { width: number; height: number }, target: DOMRect | null): CSSProperties {
  return placeCardBox({ host, side: size, wide: null, target, controls: screenControls(host) }).style as CSSProperties;
}

export default function LessonHost(props: LessonHostProps) {
  const { locale, platform, input, selectGlyph, reducedMotion, volume, offers, capabilities, replay, onReplayTaken, translateName } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<Card>(IDLE);
  const [cardStyle, setCardStyle] = useState<CSSProperties>({ left: 16, bottom: 16 });
  const [shape, setShape] = useState<"side" | "wide">("side");
  // Skip lesson asks once more before it acts (the pad's B, or a click); the ask lapses after a few seconds.
  const [asking, setAsking] = useState(false);
  const memory = useRef(new SessionLessonMemory(storage));
  const remember = useCallback((id: LessonId, status: "started" | "completed" | "skipped" | "dismissed") => {
    memory.current.write(id, status);
    window.dispatchEvent(new CustomEvent(LESSONS_CHANGED_EVENT, { detail: { id, status } }));
  }, []);
  const narrator = useRef<LessonNarrator | null>(null);
  // Live state the loop reads (props and the lesson), kept out of React's render cycle.
  const live = useRef({ locale, platform, input, selectGlyph, reducedMotion, offers, capabilities, translateName });
  live.current = { locale, platform, input, selectGlyph, reducedMotion, offers, capabilities, translateName };
  const lesson = useRef<{ state: LessonsState; def: LessonDef; watch: ProbeWatch | null; passedAt: number; stepAt: number; leftAt: number; doneAt: number } | null>(null);
  const offer = useRef<{ def: LessonDef; area: LessonArea } | null>(null);
  const areaSince = useRef<{ area: LessonArea | null; at: number }>({ area: null, at: 0 });
  const offeredThisVisit = useRef(new Set<LessonId>());
  const pendingReplay = useRef<{ id: LessonId; at: number; step?: string } | null>(null);
  const emitted = useRef<string[]>([]);
  // The small "?" on an area whose lesson is neither offered nor playing: Show me, again.
  const [help, setHelp] = useState<{ id: LessonId; style: CSSProperties } | null>(null);

  const place = useCallback((): LessonPlace => placeOf(live.current.platform, [...live.current.capabilities, ...momentCapabilities()]), []);

  const describe = useCallback((hidden = false): Card => {
    const running = lesson.current;
    if (!running) return offer.current ? { ...IDLE, phase: "offer", lesson: offer.current.def.id, hidden } : IDLE;
    if (running.doneAt) return { ...IDLE, phase: "done", lesson: running.def.id, hidden };
    const step = currentLessonStep(running.state);
    if (!step) return IDLE;
    const key = lineKey(running.def.id, step.id), l = live.current;
    return {
      phase: "running", lesson: running.def.id, step: step.id, index: running.state.index, total: running.state.steps.length,
      caption: lessonsLineRich(key, l.locale), how: lessonsHowRich(key, l.input, l.locale, step.demo, step.target, l.translateName, { select: l.selectGlyph }),
      passed: running.state.passed, voice: card.voice, speaking: narrator.current?.speaking ?? false, hidden,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const publish = useCallback((patch: Partial<Card> = {}, hidden = false) => setCard(current => {
    const next = { ...describe(hidden), voice: patch.voice ?? current.voice, ...patch };
    return JSON.stringify(next) === JSON.stringify(current) ? current : next;
  }), [describe]);

  const enterStep = useCallback(() => {
    const running = lesson.current;
    if (!running) return;
    const step = currentLessonStep(running.state);
    if (!step) return;
    const binding = DESKTOP_SIGNALS[step.gate.signal];
    running.watch = binding && !("emitted" in binding) ? new ProbeWatch(binding) : null;
    running.passedAt = 0; running.stepAt = now();
    emitted.current = [];
    const key = lineKey(running.def.id, step.id);
    const voice = narrator.current?.speak(key, lessonsLine(key, live.current.locale), live.current.locale) ?? "none";
    publish({ voice });
  }, [publish]);

  const close = useCallback((status: "completed" | "skipped" | null) => {
    const running = lesson.current;
    if (running && status) remember(running.def.id, status);
    narrator.current?.stop();
    lesson.current = null;
    publish();
  }, [publish]);

  const dispatch = useCallback((event: LessonsEvent) => {
    const running = lesson.current;
    if (!running || running.doneAt) return;
    const before = running.state;
    running.state = reduceSteps(running.state, event);
    if (running.state === before) return;
    if (running.state.outcome === "skipped") { close("skipped"); return; }
    if (running.state.outcome === "completed") { running.doneAt = now(); remember(running.def.id, "completed"); publish(); return; }
    if (running.state.index !== before.index) enterStep();
    else if (running.state.passed && !before.passed) { running.passedAt = now(); publish(); }
  }, [close, enterStep, publish]);

  const start = useCallback((def: LessonDef, from?: string) => {
    const steps = playableSteps(def, place());
    if (!steps.length) return false;
    offer.current = null;
    remember(def.id, "started");
    // A lesson asked for at a step (the Tutorials codex's Show me) starts there, where that step is played here.
    const at = from ? Math.max(0, steps.findIndex(step => step.id === from)) : 0;
    lesson.current = { state: { ...startSteps(def.id, steps), index: at }, def, watch: null, passedAt: 0, stepAt: now(), leftAt: 0, doneAt: 0 };
    enterStep();
    return true;
  }, [enterStep, place]);

  const updateHelp = useCallback((areas: readonly LessonArea[], stopped: boolean) => {
    const root = rootRef.current;
    const here = place();
    const def = stopped || !live.current.offers || offer.current || lesson.current || pendingReplay.current || !root ? null
      : areas.map(area => LESSONS.find(item => item.area === area && item.runtime === "steps" && playableSteps(item, here).length > 0)).find(Boolean) ?? null;
    setHelp(current => {
      if (!def) return current ? null : current;
      if (current?.id === def.id) return current;
      return { id: def.id, style: placeCard(root!.getBoundingClientRect(), { width: 40, height: 40 }, null) };
    });
  }, [place]);

  // The narrator lives with the host.
  useEffect(() => {
    narrator.current = new LessonNarrator(() => setCard(current => ({ ...current })));
    const stop = onLessonSignal(signal => {
      if (lesson.current && !lesson.current.state.passed) emitted.current.push(signal);
    });
    return () => { stop(); narrator.current?.dispose(); narrator.current = null; };
  }, []);
  useEffect(() => { narrator.current?.setVolume(volume); }, [volume]);
  // A change of language or input re-words the card at once.
  useEffect(() => { if (lesson.current || offer.current) publish(); }, [locale, input, selectGlyph, publish]);
  useEffect(() => { if (replay) { pendingReplay.current = { id: replay.id, at: now(), step: replay.step }; onReplayTaken(); } }, [replay, onReplayTaken]);

  // The player's own events, for the probes that wait on them.
  useEffect(() => {
    const watch = () => lesson.current?.watch ?? null;
    const click = (event: MouseEvent) => watch()?.click(event.target);
    const key = (event: KeyboardEvent) => { watch()?.key(event); if ((event.code === "Enter" || event.code === "Space") && event.target instanceof HTMLButtonElement) watch()?.click(event.target); };
    const down = (event: PointerEvent) => watch()?.pointerDown(event);
    const move = (event: PointerEvent) => { watch()?.pointerMove(event); watch()?.hover(event.target); };
    const up = () => watch()?.pointerUp();
    const wheel = (event: WheelEvent) => watch()?.wheel(event.target);
    window.addEventListener("click", click, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("wheel", wheel, { capture: true, passive: true });
    return () => {
      window.removeEventListener("click", click, true); window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", down, true); window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true); window.removeEventListener("wheel", wheel, true);
    };
  }, []);

  // The lesson's loop: where the player is, what they did, what comes next.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const areas = activeAreas(), stopped = blocked(), t = now();
      const running = lesson.current;
      if (running) {
        if (running.doneAt) { if (t - running.doneAt > 1.8) close(null); return; }
        const step = currentLessonStep(running.state);
        if (step && !running.state.passed && !stopped) {
          const binding = DESKTOP_SIGNALS[step.gate.signal];
          const after = binding && "emitted" in binding ? binding.after : undefined;
          const prerequisite = after ? emitted.current.indexOf(after) : -1;
          const heard = (!after || prerequisite >= 0) && emitted.current.includes(step.gate.signal, prerequisite + 1);
          if (heard || running.watch?.evaluate()) dispatch({ type: "signal", signal: step.gate.signal });
        } else if (step && running.state.passed && !stopped) {
          const held = t - running.passedAt;
          if (held >= PASS_HOLD.min && (!narrator.current?.speaking || held >= PASS_HOLD.max)) dispatch({ type: "next" });
        }
        // The area has gone (not just covered): the lesson ends where it stood, to be replayed from Settings.
        const here = areas.includes(running.def.area);
        if (!here && !stopped && lesson.current === running && !running.state.passed) {
          running.leftAt ||= t;
          if (t - running.leftAt > LEFT_SECONDS) close(null);
        } else running.leftAt = 0;
        if (lesson.current) publish({}, stopped);
        return;
      }
      // A replay asked for in Settings: played once its area is up.
      const asked = pendingReplay.current;
      if (asked) {
        const def = lessonById(asked.id);
        if (!stopped && areas.includes(def.area)) {
          pendingReplay.current = null;
          offeredThisVisit.current.add(def.id);
          if (start(def, asked.step)) return;
        }
        const loadingEaldholt = asked.id === "ealdholt" && firstVisible(
          ".legacy-layer.is-active .ealdholt-preview[data-ealdholt-mode='inherited'][data-ealdholt-world='loading']",
        );
        if (t - asked.at > 90 && !loadingEaldholt) pendingReplay.current = null;
      }
      // An offer, once the area has settled; it goes when the area does.
      const first = areas[0] ?? null;
      updateHelp(areas, stopped);
      if (areaSince.current.area !== first) areaSince.current = { area: first, at: t };
      const shown = offer.current;
      if (shown && (!areas.includes(shown.area) || stopped)) { offer.current = null; publish(); }
      if (offer.current || stopped || !live.current.offers || pendingReplay.current || t - areaSince.current.at < SETTLE_SECONDS) return;
      const here = place();
      for (const area of areas) {
        const def = LESSONS.find(item => item.area === area && item.runtime === "steps" && playableSteps(item, here).length > 0);
        if (!def || offeredThisVisit.current.has(def.id) || !memory.current.shouldOffer(def.id)) continue;
        offeredThisVisit.current.add(def.id);
        offer.current = { def, area };
        publish();
        break;
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [close, dispatch, place, publish, start, updateHelp]);

  // The spotlight and the ghost pointer follow their control every frame (screens move, drawers open).
  useEffect(() => {
    if (card.phase !== "running" || card.hidden) return;
    let frame = 0, clock = 0, last = performance.now();
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const delta = Math.min(0.1, (time - last) / 1000); last = time; clock += delta;
      const running = lesson.current, root = rootRef.current, spot = spotRef.current, ghost = ghostRef.current, dim = dimRef.current, arrow = arrowRef.current;
      if (!running || !root || !spot || !ghost || !dim || !arrow) return;
      const step = currentLessonStep(running.state);
      const selectors = step?.target ? DESKTOP_TARGETS[step.target] ?? [] : [];
      let element: Element | null = null;
      for (const selector of selectors) { element = firstVisible(selector); if (element) break; }
      const host = root.getBoundingClientRect();
      if (!element || running.state.passed) { spot.hidden = true; ghost.hidden = true; dim.dataset.on = "false"; arrow.hidden = true; return; }
      const r = rectIn(host, element, 6);
      spot.hidden = false;
      spot.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`;
      spot.style.width = `${r.width.toFixed(1)}px`; spot.style.height = `${r.height.toFixed(1)}px`;
      // The rest of the screen dims (and softly blurs, unless motion is reduced) round the control: a hole cut for it.
      const hole = rectIn(host, element, 12), W = host.width.toFixed(0), H = host.height.toFixed(0);
      const [x0, y0, x1, y1] = [hole.left, hole.top, hole.right, hole.bottom].map(v => v.toFixed(1));
      dim.style.clipPath = `polygon(evenodd, 0 0, ${W}px 0, ${W}px ${H}px, 0 ${H}px, 0 0, ${x0}px ${y0}px, ${x1}px ${y0}px, ${x1}px ${y1}px, ${x0}px ${y1}px, ${x0}px ${y0}px)`;
      dim.dataset.on = String(hole.width * hole.height < host.width * host.height * 0.6);
      // The gold arrow, from the card toward the control, stopping short of its frame.
      const cardElement = cardRef.current;
      const cardBox = cardElement ? rectIn(host, cardElement) : null;
      const pose = cardBox ? arrowBetween(cardBox, rectIn(host, element, 10)) : null;
      arrow.hidden = !pose;
      if (pose) {
        const height = pose.length / 2;
        arrow.style.width = `${pose.length.toFixed(1)}px`; arrow.style.height = `${height.toFixed(1)}px`;
        arrow.style.transform = `translate(${(pose.x - pose.length).toFixed(1)}px, ${(pose.y - height / 2).toFixed(1)}px) rotate(${pose.angle.toFixed(1)}deg)`;
      }
      const demo = step!.demo;
      if (live.current.reducedMotion || demo.pointer === "none") { ghost.hidden = true; return; }
      // The ghost pointer: in from below right, onto the control, a press (or a key, or a drag across), and away.
      const period = 3.2, k = clock % period, cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      const ease = (x: number) => x * x * (3 - 2 * x);
      let x = cx, y = cy, opacity = 1, pressed = false;
      if (k < 0.8) { const e = ease(k / 0.8); x = cx + 70 * (1 - e); y = cy + 60 * (1 - e); opacity = Math.min(1, k / 0.25); }
      else if (k < 1.7) { pressed = demo.pointer !== "hover" && k < 1.15; if (demo.pointer === "drag") { const e = ease((k - 0.8) / 0.9); x = cx - r.width * 0.25 + r.width * 0.5 * e; pressed = true; } }
      else if (k < 2.2) { opacity = 1 - (k - 1.7) / 0.5; if (demo.pointer === "drag") x = cx + r.width * 0.25; }
      else opacity = 0;
      ghost.hidden = opacity <= 0;
      ghost.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      ghost.style.opacity = opacity.toFixed(2);
      ghost.dataset.pressed = String(pressed);
      ghost.dataset.pulse = String(pressed && demo.pointer !== "drag");
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [card.phase, card.hidden, card.index, card.lesson]);

  // The card keeps clear of the control it points to, and of the other controls (placed again as the screen changes).
  const placeNow = useCallback(() => {
    const root = rootRef.current, element = cardRef.current;
    if (!root || !element) return;
    const host = root.getBoundingClientRect();
    const running = lesson.current, step = running && !running.doneAt ? currentLessonStep(running.state) : null;
    const target = targetBox(host, step?.target, 8);
    // The side card's size, and (with a picture, on a wide screen) the centred panel's: one is measured, the other
    // estimated from it.
    const isWide = element.classList.contains("lc--wide");
    const measured = { width: element.offsetWidth, height: element.offsetHeight };
    const side = isWide ? { width: Math.min(400, host.width - 24), height: Math.round(measured.height * 1.45) } : measured;
    const hasMedia = !!(step && running && lessonMedia(running.def.id, step.id));
    const wide = hasMedia && host.width >= 1100 ? (isWide ? measured : { width: Math.min(768, host.width - 48), height: Math.max(230, Math.round(measured.height * 0.66)) }) : null;
    const placed = placeCardBox({ host, side, wide, target, controls: screenControls(host) });
    element.dataset.lessonsScores = placed.scores.join(" ");
    const next = placed.style as CSSProperties;
    // The card slides in from its own side.
    const from = placed.shape === "wide" ? "0px" : placed.style.right !== undefined ? "18px" : placed.style.left !== undefined && placed.box.x < host.width / 3 ? "-18px" : "0px";
    element.style.setProperty("--lc-from", from);
    setShape(current => current === placed.shape ? current : placed.shape);
    setCardStyle(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
  }, []);
  useLayoutEffect(() => { if (card.phase !== "idle") placeNow(); }, [card.phase, card.index, card.lesson, card.passed, card.hidden, shape, placeNow]);
  useEffect(() => {
    if (card.phase === "idle") return;
    const timer = window.setInterval(placeNow, 1200);
    return () => window.clearInterval(timer);
  }, [card.phase, placeNow]);

  const l = live.current;
  const title = card.lesson ? lessonTitle(card.lesson, l.locale) : "";
  const showMe = () => { const shown = offer.current; if (shown) start(shown.def); };
  const notNow = () => { const shown = offer.current; if (!shown) return; remember(shown.def.id, "dismissed"); offer.current = null; publish(); };
  const repeat = () => {
    const running = lesson.current, step = running ? currentLessonStep(running.state) : null;
    if (!running || !step) return;
    const key = lineKey(running.def.id, step.id);
    publish({ voice: narrator.current?.speak(key, lessonsLine(key, l.locale), l.locale) ?? "none" });
  };
  const skipStep = () => { setAsking(false); dispatch({ type: "skip-step" }); };
  const leave = () => { if (!asking) { setAsking(true); return; } setAsking(false); dispatch({ type: "skip-lesson" }); };
  const next = () => dispatch({ type: "next" });
  useEffect(() => { if (!asking) return; const timer = window.setTimeout(() => setAsking(false), 4000); return () => window.clearTimeout(timer); }, [asking]);
  useEffect(() => setAsking(false), [card.index, card.lesson, card.phase]);

  // The prompts the card offers now, answered by the keyboard and the pad as well as the pointer. On the offer, Y and X
  // (H and N) answer Show me and Not now, so A and B still move about the screen beneath until the player decides.
  const visibleCard = !card.hidden && (card.phase === "running" || card.phase === "offer");
  const handlers: PromptHandlers = card.phase === "offer" ? { hear: showMe, skip: notNow }
    : card.phase === "running" ? { ...(card.passed ? { next } : { skip: skipStep }), hear: repeat, leave } : {};
  usePrompts("lesson-card", handlers, visibleCard);

  const words = (id: "repeat" | "skipStep" | "skipLesson" | "showMe" | "notNow") => lessonsUi(id, l.locale);
  const prompts: CardPrompt[] = card.phase === "offer"
    ? [{ action: "hear", label: words("showMe"), onPress: showMe, primary: true, data: "data-lessons-show-me" }, { action: "skip", label: words("notNow"), onPress: notNow, data: "data-lessons-not-now" }]
    : card.phase === "running" ? [
      ...(card.passed ? [{ action: "next" as const, label: cardWord("continue", l.locale), onPress: next, primary: true, data: "data-lessons-continue" }] : []),
      { action: "hear", label: words("repeat"), onPress: repeat, data: "data-lessons-repeat" },
      // A step already done needs no skipping: Continue takes its place.
      ...(card.passed ? [] : [{ action: "skip" as const, label: words("skipStep"), onPress: skipStep, data: "data-lessons-skip-step" }]),
      { action: "leave", label: asking ? cardWord("confirmLeave", l.locale) : words("skipLesson"), onPress: leave, data: "data-lessons-skip-lesson", asking },
    ] : [];
  const stepKey = card.lesson && card.step ? lineKey(card.lesson, card.step) : `${card.phase}:${card.lesson}`;
  const stepTitle = card.lesson && card.step ? CODEX_STEP_TITLES[stepKey]?.[Math.max(0, LESSONS_LOCALES.indexOf(l.locale))] ?? title : title;
  const media = card.phase === "running" && card.lesson && card.step ? lessonMedia(card.lesson, card.step) : null;
  const common = { speaking: card.phase === "running" && card.speaking, narratorLabel: cardWord("narrator", l.locale), input: l.input, reducedMotion, style: cardStyle, cardRef };

  const helpTitle = help ? lessonTitle(help.id, l.locale) : "";
  return <div ref={rootRef} className={`lessons-host${reducedMotion ? " is-reduced" : ""}`} data-lessons-phase={card.phase} data-lessons-lesson={card.lesson ?? undefined}>
    {card.phase === "running" && !card.hidden && <>
      <div ref={dimRef} className="lessons-dim" aria-hidden="true" data-on="false" />
      <div ref={spotRef} className="lessons-spotlight" aria-hidden="true" hidden><i /><i /><i /><i /></div>
      <div ref={arrowRef} className="lessons-arrow" aria-hidden="true" hidden><div className="lessons-arrow-drift"><GoldArrow /></div></div>
      <div ref={ghostRef} className="lessons-ghost" aria-hidden="true" hidden>
        <svg viewBox="0 0 24 24" width="28" height="28"><path d="M4 2 L4 19 L8.6 14.9 L11.6 21.6 L14.5 20.3 L11.5 13.7 L17.8 13.4 Z" /></svg>
        <span className="lessons-ghost-ring" />
        {(() => { const running = lesson.current, step = running ? currentLessonStep(running.state) : null; return step?.demo.key ? <kbd>{step.demo.key}</kbd> : null; })()}
      </div>
    </>}
    {card.phase === "idle" && help && <button type="button" className="lessons-help" style={help.style} data-lessons-help={help.id}
      aria-label={lessonsUi("showMeLabel", l.locale, { title: helpTitle })} title={lessonsUi("showMeLabel", l.locale, { title: helpTitle })}
      onClick={() => {
        const def = lessonById(help.id);
        // The Tutorials codex opens at this lesson where it is mounted (it takes the event); else the lesson plays.
        const event = new CustomEvent(OPEN_TUTORIALS_EVENT, { detail: { lesson: def.id, step: null }, cancelable: true });
        window.dispatchEvent(event);
        if (!event.defaultPrevented) { setHelp(null); start(def); }
      }}>?</button>}
    {card.phase === "offer" && !card.hidden && card.lesson && <LessonCard {...common} kind="offer" shape="side" className="lessons-card lessons-offer"
      lesson={lessonsUi("offerTitle", l.locale)} title={title} line={lessonSummary(card.lesson, l.locale)} stepKey={stepKey} prompts={prompts}
      ariaLabel={lessonsUi("offerTitle", l.locale)} dataset={{ "data-lessons-offer": card.lesson }} />}
    {card.phase === "running" && !card.hidden && card.lesson && <LessonCard {...common} kind="step" shape={media ? shape : "side"} className="lessons-card"
      lesson={title} count={lessonsUi("stepOf", l.locale, { n: card.index + 1, total: card.total })} dots={{ total: card.total, index: card.index, passed: card.passed }}
      title={stepTitle} line={card.caption} how={card.how || undefined} passed={card.passed} media={media} stepKey={stepKey} prompts={prompts}
      note={card.voice === "english" ? lessonsUi("voiceFallback", l.locale) : card.voice === "none" ? lessonsUi("captionOnly", l.locale) : undefined}
      ariaLabel={`${lessonsUi("lesson", l.locale)}: ${title}`} dataset={{ "data-lessons-step": card.index }} />}
    {card.phase === "done" && !card.hidden && card.lesson && <LessonCard {...common} kind="done" shape="side" className="lessons-card lessons-done" role="status"
      lesson={title} title={lessonsUi("done", l.locale)} line={lessonSummary(card.lesson, l.locale)} stepKey={stepKey} prompts={[]}
      ariaLabel={lessonsUi("done", l.locale)} dataset={{ "data-lessons-done": card.lesson }} />}
  </div>;
}

/** The probe kinds the bindings use (for the tests: every kind is one the host listens for). */
export const BOUND_PROBE_KINDS = (() => { const kinds = new Set<string>(); for (const probe of Object.values(DESKTOP_SIGNALS)) probeKinds(probe, kinds); return kinds; })();
