/**
 * The Tutorials codex: every lesson, looked up at any time, in the grammar of a game's tutorials menu (the creator's
 * reference 5): a large "Tutorials" header with its back prompt, the tabs across the top (Q / E, LB / RB), the entries
 * down the left with a small gold dot on those not yet seen, and on the right a large demonstration picture or clip,
 * the entry's title over a fine rule and an ornamental motif (references 8 and 10), George's line with its keywords
 * highlighted and its input glyphs inline, the how-to line for the input in use, and two actions: Show me (the live
 * lesson, from this step, on the real screen) and Hear it (George's recorded line).
 *
 * Data: shared/lessons/codex.ts (tabs, entries, seen). Media: shared/lessons/media.ts, with a plate drawn in code where
 * a step has none (CodexPlate). Voice: narrator.ts, read only.
 *
 * Input: the keys (arrows or the player's bindings, Enter, Esc, Q / E, Space for Show me, H for Hear it), a gamepad
 * (D-pad or left stick, A, B, X Show me, Y Hear it, LB / RB) and any pointer, finger or ray (every control is a button
 * large enough to press, and nothing waits on hover). While open it holds the keys (a capture listener) and the pad (the
 * lesson cards' pad claim; App's menu loop checks `codexHoldsInput`).
 *
 * Reduced motion: no slides, fades or blur. Inside the Quest app (the panel is a picture of this page) there is no
 * blur and no video either, and in Mixed Reality the codex is a self-contained glass panel with no dark veil round it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Locale } from "../../../../shared/menu/localization";
import { codexCategories, codexCategoryName, codexEntryHow, codexEntryLesson, codexEntryLine, codexEntryPlain, codexEntryTitle, codexUi, codexVoiceKey, findCodexEntry, isNew, markCodexSeen, readCodexSeen, type CodexEntry } from "../../../../shared/lessons/codex";
import { lessonMedia, type LessonMedia } from "../../../../shared/lessons/media";
import { placeOf } from "../../../../shared/lessons/plan";
import type { LessonCapability, LessonId, LessonInput, LessonPlatform } from "../../../../shared/lessons/registry";
import { connectedGamepads } from "../../gamepads";
import { controllerDevice, promptLabel, type InputDevice, type PromptAction } from "../../input-prompts";
import { useInputPrompts } from "../../InputPrompt";
import { setPadClaims } from "../card/pad-claim";
import { LessonNarrator, narrationFor } from "../narrator";
import { CodexPlate } from "./CodexPlate";
import { setCodexHoldsInput, type OpenTutorialsDetail } from "./open";
import type { RichGlyph } from "../../../../shared/lessons/rich-text";
import { CodexGlyph, RichLine } from "./RichLine";
import "./codex.css";

export interface TutorialsCodexProps {
  locale: Locale;
  platform: LessonPlatform;
  /** What this build and device offer (registry.ts), as the Lessons list reads them. */
  capabilities: readonly LessonCapability[];
  /** The input the how-to lines are written for. */
  input: LessonInput;
  reducedMotion: boolean;
  /** 0 to 1: George follows Master volume. */
  volume: number;
  /** The menus' own translate(), for the controls' names in the how-to lines. */
  translateName(source: string): string;
  /** Plays the live lesson from the entry's step (App's replayLesson). Absent: no Show me. */
  onShowMe?(lesson: LessonId, step?: string): void;
  /** Show me cannot play here now (inside a match: the lesson's area is elsewhere); the line under it says so. */
  showMeBlocked?: boolean;
  /** Which lessons Show me can play here (inside the Quest app, only those its screens play). All when absent. */
  replayable?(lesson: LessonId): boolean;
  /** Mixed Reality: the room shows through, so no dark veil round the panel. */
  passthrough?: boolean;
  /** Where to open: a lesson (and step); the first tab otherwise. */
  initial?: OpenTutorialsDetail;
  onClose(): void;
}

type Zone = "list" | "actions";
type Action = "show" | "hear";
type Direction = "left" | "right" | "up" | "down";

/** The tab last looked at, for this visit: the codex opens there again. */
let lastTab: string | null = null;
const padButtons = Array.from({ length: 17 }, (_, index) => index);
const storage = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

export default function TutorialsCodex(props: TutorialsCodexProps) {
  const { locale, platform, capabilities, reducedMotion, volume, translateName, onShowMe, showMeBlocked, replayable, passthrough, initial, onClose } = props;
  const prompts = useInputPrompts();
  const categories = useMemo(() => codexCategories(placeOf(platform, capabilities)), [platform, capabilities]);
  const vr = prompts.vr?.input;
  const [device, setDevice] = useState<InputDevice>(prompts.device);
  const input: LessonInput = vr ?? (device === "keyboard" ? props.input === "gamepad" ? "mouse" : props.input : "gamepad");

  const start = useMemo(() => {
    const wanted = initial?.lesson ? findCodexEntry(placeOf(platform, capabilities), initial.lesson, initial.step) : null;
    const tab = Math.max(0, categories.findIndex(category => wanted ? category.id === wanted.category : category.id === lastTab));
    const entries = categories[tab]?.entries ?? [];
    const seen = readCodexSeen(storage());
    const index = wanted ? entries.findIndex(entry => entry.id === wanted.id) : entries.findIndex(entry => isNew(entry, storage(), seen));
    return { tab, index: Math.max(0, index) };
    // Where it opens is decided once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [tab, setTab] = useState(start.tab);
  const [chosen, setChosen] = useState<Record<number, number>>({ [start.tab]: start.index });
  const [zone, setZone] = useState<Zone>("list");
  const [action, setAction] = useState<Action>("show");
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => readCodexSeen(storage()));
  const [speaking, setSpeaking] = useState(false);
  const category = categories[tab];
  const entries = category?.entries ?? [];
  const index = Math.min(chosen[tab] ?? 0, Math.max(0, entries.length - 1));
  const entry: CodexEntry | undefined = entries[index];

  const root = useRef<HTMLDivElement>(null);
  const entryRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const actionRefs = useRef<Partial<Record<Action, HTMLButtonElement | null>>>({});
  const narrator = useRef<LessonNarrator | null>(null);

  // What Show me and Hear it can do for this entry.
  const canShow = !!entry && !!onShowMe && !showMeBlocked && (replayable?.(entry.lesson) ?? true);
  const voiceKey = entry ? codexVoiceKey(entry) : null;
  const canHear = !!voiceKey && !!narrationFor(voiceKey, locale).url;
  const actions: Action[] = [...(canShow ? ["show" as const] : []), ...(canHear ? ["hear" as const] : [])];

  // Opened, the codex holds the keys and the pad; closed, it hands both back, and the focus to where it was.
  useEffect(() => {
    const asker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCodexHoldsInput(true);
    setPadClaims("codex", padButtons);
    narrator.current = new LessonNarrator(() => setSpeaking(false));
    return () => {
      setCodexHoldsInput(false);
      setPadClaims("codex", []);
      narrator.current?.dispose();
      narrator.current = null;
      if (asker?.isConnected) asker.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => { narrator.current?.setVolume(volume); }, [volume]);
  useEffect(() => { if (category) lastTab = category.id; }, [category]);

  // An entry looked at for a moment is seen: its dot goes.
  useEffect(() => {
    if (!entry || seen.has(entry.id)) return;
    const timer = window.setTimeout(() => { markCodexSeen(entry, storage()); setSeen(readCodexSeen(storage())); }, 600);
    return () => window.clearTimeout(timer);
  }, [entry, seen]);
  // A new entry silences the last one's line.
  useEffect(() => { narrator.current?.stop(); setSpeaking(false); }, [entry?.id]);

  // The focus follows where the keys act.
  useEffect(() => {
    if (zone === "list") {
      const button = entryRefs.current[index];
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" as ScrollBehavior });
    } else actionRefs.current[action]?.focus({ preventScroll: true });
  }, [zone, action, index, tab]);
  useEffect(() => { if (zone === "actions" && !actions.includes(action)) { if (actions.length) setAction(actions[0]!); else setZone("list"); } });

  const choose = useCallback((next: number) => { setChosen(current => ({ ...current, [tab]: next })); setZone("list"); }, [tab]);
  const cycle = useCallback((direction: number) => {
    if (categories.length < 2) return;
    setTab(current => (current + direction + categories.length) % categories.length);
    setZone("list");
  }, [categories.length]);
  const showMe = () => {
    if (!entry || !canShow) return;
    markCodexSeen(entry, storage());
    onClose();
    onShowMe!(entry.lesson, entry.step ?? undefined);
  };
  const hear = () => {
    if (!entry || !voiceKey || !narrator.current) return;
    if (speaking) { narrator.current.stop(); setSpeaking(false); return; }
    narrator.current.speak(voiceKey, codexEntryPlain(entry, locale), locale);
    setSpeaking(true);
  };
  const press = (which: Action) => (which === "show" ? showMe() : hear());

  const move = (direction: Direction) => {
    if (zone === "list") {
      if (direction === "up" || direction === "down") choose(Math.max(0, Math.min(entries.length - 1, index + (direction === "up" ? -1 : 1))));
      else if (direction === "right" && actions.length) { setAction(actions.includes(action) ? action : actions[0]!); setZone("actions"); }
      else if (direction === "left") cycle(-1);
      return;
    }
    const at = actions.indexOf(action);
    if (direction === "left") { if (at <= 0) setZone("list"); else setAction(actions[at - 1]!); }
    else if (direction === "right") { if (at < actions.length - 1) setAction(actions[at + 1]!); }
    else setZone("list");
  };
  const activate = () => {
    if (zone === "actions") press(action);
    else if (actions.length) { setAction(actions[0]!); setZone("actions"); }
  };
  const back = () => { if (zone === "actions") setZone("list"); else onClose(); };
  const edge = (last: boolean) => choose(last ? entries.length - 1 : 0);

  // The keys, read before the screen beneath sees them (a capture listener on the window that stops them there).
  const live = useRef({ move, activate, back, cycle, edge, showMe, hear, bindings: prompts.bindings });
  live.current = { move, activate, back, cycle, edge, showMe, hear, bindings: prompts.bindings };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      setDevice("keyboard");
      const now = live.current;
      const bound = (Object.entries(now.bindings) as [PromptAction, string][]).find(([, code]) => code === event.code)?.[0];
      const target = event.target instanceof Element ? event.target : null;
      const onButton = target instanceof HTMLButtonElement && !!root.current?.contains(target);
      event.stopPropagation();
      if (event.code === "Tab") { trapTab(event, root.current); return; }
      // Enter or Space on a focused button presses it, as buttons do.
      if (onButton && (event.code === "Enter" || event.code === "Space") && !target.hasAttribute("data-codex-entry")) return;
      event.preventDefault();
      if (event.repeat && (bound === "select" || bound === "back" || event.code === "Escape")) return;
      if (event.code === "Escape" || bound === "back") now.back();
      else if (bound === "previousTab" || bound === "nextTab") now.cycle(bound === "nextTab" ? 1 : -1);
      else if (bound === "left" || bound === "right" || bound === "up" || bound === "down") now.move(bound);
      else if (bound === "first" || bound === "last") now.edge(bound === "last");
      else if (bound === "select" || event.code === "Enter") now.activate();
      else if (event.code === "Space") now.showMe();
      else if (event.code === "KeyH") now.hear();
    };
    const onPointer = () => setDevice("keyboard");
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => { window.removeEventListener("keydown", onKey, true); window.removeEventListener("pointerdown", onPointer, true); };
  }, []);

  // The pad: a step for each press (held, it repeats), A chooses, B steps back, X Show me, Y Hear it, LB / RB the tabs.
  useEffect(() => {
    let frame = 0;
    const readPad = () => Array.from(connectedGamepads()).find(item => item?.connected && item.mapping === "standard") ?? Array.from(connectedGamepads()).find(item => item?.connected) ?? null;
    // What is held as the codex opens (the press that opened it) is read now, so a fresh press is never mistaken for it.
    let held: boolean[] | null = readPad()?.buttons.map(button => !!button?.pressed) ?? null;
    let heldDirection: Direction | null = null, repeatAt = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const pad = readPad();
      if (!pad || document.hidden) { held = null; heldDirection = null; return; }
      const down = pad.buttons.map(button => !!button?.pressed);
      // What was already held when the codex opened (the press that opened it) waits to be let go.
      if (!held) { held = down; return; }
      const fresh = (index: number) => down[index] && !held![index];
      const now = live.current;
      const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
      const direction: Direction | null = down[12] || y < -0.55 ? "up" : down[13] || y > 0.55 ? "down" : down[14] || x < -0.55 ? "left" : down[15] || x > 0.55 ? "right" : null;
      if (down.some(Boolean) || direction) setDevice(controllerDevice(pad.id));
      if (direction && (direction !== heldDirection || time >= repeatAt)) {
        now.move(direction);
        repeatAt = time + (direction === heldDirection ? 130 : 380);
      }
      heldDirection = direction;
      if (fresh(0)) now.activate();
      else if (fresh(1)) now.back();
      else if (fresh(2)) now.showMe();
      else if (fresh(3)) now.hear();
      else if (fresh(4) || fresh(5)) now.cycle(fresh(5) ? 1 : -1);
      held = down;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const media: LessonMedia | null = entry?.step ? lessonMedia(entry.lesson, entry.step) : null;
  const playsVideo = !!media?.video && !reducedMotion && platform === "desktop";
  const title = entry ? codexEntryTitle(entry, locale) : "";
  const how = entry ? codexEntryHow(entry, input, locale, translateName) : "";
  const glyph = (which: PromptAction, fallback = "") => { const made = promptGlyph(which, device, prompts.bindings, vr); return made ? <CodexGlyph glyph={made} /> : <span className="codex-arrow" aria-hidden="true">{fallback}</span>; };
  const shortcut = (pad: "X" | "Y", key: string) => vr ? null : <CodexGlyph glyph={device === "keyboard" ? { kind: "key", name: key, label: key, worded: false } : { kind: "pad", name: pad, label: pad, worded: false }} />;
  const groups = groupByLesson(entries);

  return <div ref={root} className={`codex${reducedMotion ? " is-reduced-motion" : ""}${passthrough ? " is-passthrough" : ""}${platform === "quest" ? " is-panel" : ""}`}
    role="dialog" aria-modal="true" aria-labelledby="codex-heading" data-codex data-codex-tabs={categories.length} data-codex-tab={category?.id} data-codex-entry-id={entry?.id} data-codex-zone={zone}>
    <div className="codex-veil" aria-hidden="true" />
    <div className="codex-frame">
      <header className="codex-header">
        <button type="button" className="codex-back" onClick={onClose} aria-label={codexUi("back", locale)}>{glyph("back")}</button>
        <h1 id="codex-heading" className="codex-heading">{codexUi("tutorials", locale)}</h1>
        <nav className="codex-tabs" aria-label={codexUi("tutorials", locale)}>
          {categories.length > 1 && <button type="button" className="codex-tab-step" onClick={() => cycle(-1)} aria-label={codexUi("previousTab", locale)}>{glyph("previousTab", "‹")}</button>}
          <div className="codex-tab-row" role="tablist">
            {categories.map((item, at) => {
              const fresh = item.entries.some(candidate => !seen.has(candidate.id) && isNew(candidate, storage(), seen));
              return <button key={item.id} type="button" role="tab" aria-selected={at === tab} className={`codex-tab${at === tab ? " is-active" : ""}`} data-codex-tab-id={item.id}
                onClick={() => { setTab(at); setZone("list"); }}>
                {codexCategoryName(item.id, locale)}{fresh && <i className="codex-dot" aria-label={codexUi("unseen", locale)} />}
              </button>;
            })}
          </div>
          {categories.length > 1 && <button type="button" className="codex-tab-step" onClick={() => cycle(1)} aria-label={codexUi("nextTab", locale)}>{glyph("nextTab", "›")}</button>}
        </nav>
      </header>

      <div className="codex-body">
        <div className="codex-list" role="listbox" aria-label={category ? codexCategoryName(category.id, locale) : ""}>
          {groups.map(group => <div key={group.lesson} className="codex-group" role="group" aria-label={codexEntryLesson(group.entries[0]!.entry, locale)}>
            {groups.length > 1 && <p className="codex-group-name" aria-hidden="true">{codexEntryLesson(group.entries[0]!.entry, locale)}</p>}
            {group.entries.map(({ entry: item, at }) => {
              const fresh = isNew(item, storage(), seen);
              return <button key={item.id} ref={element => { entryRefs.current[at] = element; }} type="button" role="option" aria-selected={at === index}
                className={`codex-entry${at === index ? " is-selected" : ""}${fresh ? " is-new" : ""}`} tabIndex={at === index ? 0 : -1} data-codex-entry={item.id}
                onClick={() => choose(at)} onFocus={() => { if (at !== index) choose(at); }}>
                <span>{codexEntryTitle(item, locale)}</span>
                {fresh && <i className="codex-dot" aria-label={codexUi("unseen", locale)} />}
              </button>;
            })}
          </div>)}
        </div>

        {entry && <article key={entry.id} className="codex-detail" aria-live="polite">
          <figure className="codex-media" style={media?.focus ? { "--codex-focus": `${media.focus[0] * 100}% ${media.focus[1] * 100}%` } as CSSProperties : undefined}>
            {media ? <>
              <img className="codex-poster" src={media.poster} alt={media.alt} loading="lazy" decoding="async" />
              {playsVideo && <video className="codex-video" src={media.video} poster={media.poster} muted loop autoPlay playsInline preload="none" aria-hidden="true" />}
            </> : <CodexPlate lesson={entry.lesson} label={codexEntryLesson(entry, locale)} />}
            <span className="codex-media-corners" aria-hidden="true" />
          </figure>
          <div className="codex-text">
            <p className="codex-kicker">{codexEntryLesson(entry, locale)}</p>
            <h2 className="codex-title"><span>{title}</span></h2>
            <p className="codex-line" aria-label={codexEntryPlain(entry, locale)}><RichLine text={codexEntryLine(entry, locale)} input={input} /></p>
            {how && <p className="codex-how"><RichLine text={how} input={input} /></p>}
            <div className="codex-actions">
              {canShow && <button type="button" ref={element => { actionRefs.current.show = element; }} className={`codex-action codex-action--show${zone === "actions" && action === "show" ? " is-selected" : ""}`}
                onClick={showMe} data-codex-action="show">{shortcut("X", "Space")}<span>{codexUi("showMe", locale)}</span></button>}
              {canHear && <button type="button" ref={element => { actionRefs.current.hear = element; }} className={`codex-action${zone === "actions" && action === "hear" ? " is-selected" : ""}${speaking ? " is-speaking" : ""}`}
                onClick={hear} aria-pressed={speaking} data-codex-action="hear">{shortcut("Y", "H")}<span>{codexUi("hearIt", locale)}</span>
                <svg className="codex-wave" viewBox="0 0 20 12" aria-hidden="true"><path d="M2 6h1M6 3v6M10 1v10M14 3v6M18 6h0" /></svg></button>}
              {!!onShowMe && showMeBlocked && <p className="codex-note">{codexUi("showMeElsewhere", locale)}</p>}
              {voiceKey && !canHear && <p className="codex-note">{codexUi("noVoice", locale)}</p>}
            </div>
          </div>
        </article>}
      </div>

      <footer className="codex-prompts">
        <button type="button" onClick={activate}>{glyph("select")}<span>{translateName("Select")}</span></button>
        <button type="button" onClick={back}>{glyph("back")}<span>{codexUi("back", locale)}</span></button>
      </footer>
    </div>
  </div>;
}

/** The entries of a tab, grouped under their lesson, each with its place in the tab. */
function groupByLesson(entries: readonly CodexEntry[]): { lesson: LessonId; entries: { entry: CodexEntry; at: number }[] }[] {
  const groups: { lesson: LessonId; entries: { entry: CodexEntry; at: number }[] }[] = [];
  entries.forEach((entry, at) => {
    const last = groups[groups.length - 1];
    if (last?.lesson === entry.lesson) last.entries.push({ entry, at }); else groups.push({ lesson: entry.lesson, entries: [{ entry, at }] });
  });
  return groups;
}

/** A menu prompt as a glyph: a keycap for the player's key, the pad's button (drawn in the lessons' pad style), a hand
 * gesture or a headset controller's button; null where the input has none (the tabs' arrows then show). */
function promptGlyph(action: PromptAction, device: InputDevice, bindings: Parameters<typeof promptLabel>[2], vr?: Parameters<typeof promptLabel>[3]): RichGlyph | null {
  const made = (kind: RichGlyph["kind"], name: string): RichGlyph => ({ kind, name, label: name, worded: false });
  if (vr === "hands") return action === "select" ? made("hand", "pinch") : action === "back" ? made("hand", "palm") : null;
  if (vr) return ({ select: made("pad", "trigger"), back: made("pad", "B"), previousTab: made("pad", "X"), nextTab: made("pad", "A") } as Partial<Record<PromptAction, RichGlyph>>)[action] ?? null;
  if (device === "keyboard") return made("key", promptLabel(action, device, bindings));
  return ({ select: made("pad", "A"), back: made("pad", "B"), previousTab: made("pad", "LB"), nextTab: made("pad", "RB"), reset: made("pad", "Y") } as Partial<Record<PromptAction, RichGlyph>>)[action] ?? null;
}

/** Tab stays inside the codex. */
function trapTab(event: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const focusable = Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled])")).filter(element => element.offsetParent !== null);
  if (!focusable.length) return;
  const at = focusable.indexOf(document.activeElement as HTMLElement);
  const next = event.shiftKey ? (at <= 0 ? focusable.length - 1 : at - 1) : (at + 1) % focusable.length;
  event.preventDefault();
  focusable[next]!.focus();
}
