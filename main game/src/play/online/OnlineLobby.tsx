/**
 * Play -> Online Duel: create a room (its code shown large, to be read out), join one (a code field and a large letter
 * keypad, pressable by hand on the Quest panel), the waiting room, and leaving. The match begins for both players when
 * the host begins it; PlayRoute then mounts the match with this room's link.
 *
 * In the headset this very screen is shown on the Quest menu's panel (main-game-vr/src/play/desktop-screen-panel.ts),
 * so every control here is a large target and nothing needs a keyboard: the name is chosen from a list, the code is
 * typed on the keypad (a physical keyboard types it too on desktop).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useMenuLocale } from "../../MenuLocale";
import { ARMY_KINGDOMS, BATTLEFIELDS, type ArmyId, type GamePortSetting, type MatchConfig } from "../../../../shared/play/match";
import { MATCH_ARMY_CHOICES, MATCH_CLOCK_CHOICES } from "../../../../shared/play/setup";
import type { MatchTerms, Side } from "../../../../shared/play/online/protocol";
import { normalizeRoomCode, ROOM_CODE_LENGTH } from "../../../../shared/play/online/room-code";
import type { OnlineSession, SessionState } from "../../../../shared/play/online/session";
import { KingdomSigil, ARMY_TINT } from "../MatchSetup";
import { KEYPAD_ROWS } from "./keypad";
import { nextOnlineName, onlineMatchConfig, openOnlineRoom, storedOnlineName, storeOnlineName, transportChoices, type OnlineRoom, type TransportChoice } from "./online-room";
import "./OnlineLobby.css";

type Screen = "home" | "create" | "join" | "room";
type SideChoice = Side | "random";
const JOIN_TIMEOUT_MS = 8000;

const noSession = (): (() => void) => () => {};
function useSessionState(session: OnlineSession | null): SessionState | null {
  const subscribe = useCallback((notify: () => void) => (session ? session.subscribe(notify) : noSession()), [session]);
  return useSyncExternalStore(subscribe, () => session?.getState() ?? null);
}

const sideLabel = (side: Side) => (side === "w" ? "First move" : "Second move");

export default function OnlineLobby({ onBack, onMatch, reducedMotion }: {
  onBack(): void;
  /** The host began the game: the match takes over this room. */
  onMatch(room: OnlineRoom, config: MatchConfig): void;
  reducedMotion: boolean;
}) {
  const { t } = useMenuLocale();
  const choices = transportChoices();
  const [screen, setScreen] = useState<Screen>("home");
  const [name, setName] = useState(storedOnlineName);
  const [transport, setTransport] = useState<TransportChoice>(choices[0] ?? "local");
  const [side, setSide] = useState<SideChoice>("w");
  const [armies, setArmies] = useState<Record<Side, ArmyId>>({ w: "ivory", b: "sun" });
  const [setting, setSetting] = useState<GamePortSetting>("scene-01");
  const [clock, setClock] = useState<number | null>(10);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const state = useSessionState(room?.session ?? null);
  const handedOver = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [screen]);
  useEffect(() => { storeOnlineName(name); }, [name]);

  const roomRef = useRef(room); roomRef.current = room;
  const leaveRoom = useCallback((message = "") => {
    roomRef.current?.close(); roomRef.current = null;
    setRoom(null);
    setNotice(message);
  }, []);
  // Leaving the lobby (Back, or the page closing) leaves the room, unless the match has taken it over.
  useEffect(() => () => { if (!handedOver.current) roomRef.current?.close(); }, []);

  // The game has begun: the match takes the room over.
  useEffect(() => {
    if (!room || !state?.game || handedOver.current) return;
    const config = onlineMatchConfig(room);
    if (!config) return;
    handedOver.current = true;
    onMatch(room, config);
  }, [room, state?.game, onMatch]);

  // A guest that no host answers: the code is wrong or the room has closed.
  useEffect(() => {
    if (!room || room.role !== "guest" || state?.host) return;
    const timer = window.setTimeout(() => leaveRoom(t("No room is open with that code. Check it with your opponent.")), JOIN_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [room, state?.host, leaveRoom, t]);
  useEffect(() => { if (state?.full) leaveRoom(t("That room already has two players.")); }, [state?.full, leaveRoom, t]);

  const create = () => {
    const hostSide: Side = side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side;
    const terms: MatchTerms = { setting, clockMinutes: clock, hostSide, armies: { ...armies } };
    setNotice("");
    setRoom(openOnlineRoom({ role: "host", name, terms, transport }));
    setScreen("room");
  };
  const join = () => {
    if (code.length !== ROOM_CODE_LENGTH) return;
    setNotice("");
    setRoom(openOnlineRoom({ role: "guest", name, code, transport }));
    setScreen("room");
  };
  const back = () => {
    if (screen === "home") { onBack(); return; }
    if (screen === "room") leaveRoom();
    setScreen("home");
  };
  const type = (letter: string) => setCode((value) => normalizeRoomCode(value + letter));
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") { event.preventDefault(); back(); return; }
    if (screen !== "join" || event.target instanceof HTMLInputElement) return;
    if (event.key === "Backspace") { event.preventDefault(); setCode((value) => value.slice(0, -1)); }
    else if (event.key === "Enter" && code.length === ROOM_CODE_LENGTH) { event.preventDefault(); join(); }
    else if (event.key.length === 1 && normalizeRoomCode(event.key)) { event.preventDefault(); type(event.key); }
  };
  // Roomed again after a failed join, the notice says why.
  useEffect(() => { if (!room && screen === "room") setScreen(notice ? "join" : "home"); }, [room, screen, notice]);

  const transportLabel = (choice: TransportChoice) => choice === "supabase" ? t("Online") : t("This device (test)");
  const hostSide = state?.terms?.hostSide ?? null;
  const mySide = state?.side ?? (room?.role === "host" ? hostSide : null);
  const players = state ? [
    { who: "host" as const, name: state.host?.name ?? "", side: hostSide, here: room?.role === "host" || state.opponentPresent },
    { who: "guest" as const, name: state.guest?.name ?? "", side: hostSide ? (hostSide === "w" ? "b" : "w") as Side : null, here: room?.role === "guest" || (!!state.guest && state.opponentPresent) },
  ] : [];

  return <section className={`online-lobby${reducedMotion ? " is-reduced-motion" : ""}`} data-online-screen={screen} onKeyDown={onKeyDown} aria-label={t("Online Duel")}>
    <div className="online-frame">
      <header className="online-header">
        <div>
          <p className="online-eyebrow">{t("Two players · two devices")}</p>
          <h1 ref={title} tabIndex={-1}>{t(screen === "create" ? "Create room" : screen === "join" ? "Join room" : screen === "room" ? (room?.role === "host" ? "Your room" : "Waiting room") : "Online Duel")}</h1>
        </div>
        <div className="online-identity">
          <span className="online-quiet">{t("Your name")}</span>
          <button type="button" className="online-name" data-online-action="name" disabled={!!room} onClick={() => setName(nextOnlineName(name))} aria-label={`${t("Your name")}: ${name}. ${t("Choose another")}`}>
            <strong>{name}</strong><span aria-hidden="true">↻</span>
          </button>
          {choices.length > 1 && <div className="online-transport" role="radiogroup" aria-label={t("Connection")}>
            {choices.map((choice) => <button key={choice} type="button" role="radio" aria-checked={transport === choice} disabled={!!room} data-online-action={`transport-${choice}`} onClick={() => setTransport(choice)}>{transportLabel(choice)}</button>)}
          </div>}
          {choices.length === 1 && <span className="online-badge" data-transport={transport}>{transportLabel(transport)}</span>}
        </div>
      </header>

      {notice && <p className="online-notice" role="alert">{notice}</p>}
      {!choices.length && <div className="online-home"><p className="online-notice" role="alert">{t("Online play is unavailable in this build. No matchmaking service is connected.")}</p>
        <div className="online-actions"><button type="button" className="online-quiet-button" onClick={onBack}>{t("Back")}</button></div></div>}

      {screen === "home" && choices.length > 0 && <div className="online-home">
        <button type="button" className="online-card" data-online-action="create" onClick={() => { setNotice(""); setScreen("create"); }}>
          <span className="online-card-mark" aria-hidden="true">✦</span>
          <strong>{t("Create room")}</strong>
          <span>{t("Choose the terms and get a code to share.")}</span>
        </button>
        <button type="button" className="online-card" data-online-action="join" onClick={() => { setNotice(""); setScreen("join"); }}>
          <span className="online-card-mark" aria-hidden="true">⌘</span>
          <strong>{t("Join room")}</strong>
          <span>{t("Enter the five-letter code your opponent reads out.")}</span>
        </button>
        {transport === "local" && <p className="online-quiet online-hint">{t("This device (test): open a second tab or window of Crownfall on this machine and join from there.")}</p>}
      </div>}

      {screen === "create" && <div className="online-create">
        <fieldset className="online-group">
          <legend>{t("You play")}</legend>
          <div className="online-choices">
            {(["w", "b", "random"] as const).map((value) => <button key={value} type="button" aria-pressed={side === value} data-online-action={`side-${value}`} onClick={() => setSide(value)}>
              <strong>{t(value === "random" ? "Random" : sideLabel(value))}</strong><small>{t(value === "w" ? "You open the game" : value === "b" ? "Your opponent opens" : "Decided when the room opens")}</small>
            </button>)}
          </div>
        </fieldset>
        {(["w", "b"] as const).map((army) => <fieldset key={army} className="online-group">
          <legend>{t(army === "w" ? "First move fields" : "Second move fields")}</legend>
          <div className="online-choices online-armies">
            {MATCH_ARMY_CHOICES.map((choice) => <button key={choice.value} type="button" aria-pressed={armies[army] === choice.value} disabled={armies[army === "w" ? "b" : "w"] === choice.value} style={{ ["--army-tint" as string]: ARMY_TINT[choice.value] }} onClick={() => setArmies((now) => ({ ...now, [army]: choice.value }))}>
              <KingdomSigil army={choice.value} /><strong>{choice.label}</strong>
            </button>)}
          </div>
        </fieldset>)}
        <div className="online-row">
          <fieldset className="online-group">
            <legend>{t("Battlefield")}</legend>
            <div className="online-choices">
              {BATTLEFIELDS.map((field) => <button key={field.id} type="button" aria-pressed={setting === field.id} onClick={() => setSetting(field.id)}><strong>{t(field.subtitle)}</strong></button>)}
            </div>
          </fieldset>
          <fieldset className="online-group">
            <legend>{t("Clock")}</legend>
            <div className="online-choices">
              {MATCH_CLOCK_CHOICES.map((choice) => <button key={String(choice.value)} type="button" aria-pressed={clock === choice.value} aria-label={t(choice.label)} onClick={() => setClock(choice.value)}><strong>{choice.short}</strong><small>{t(choice.detail)}</small></button>)}
            </div>
          </fieldset>
        </div>
        <div className="online-actions">
          <button type="button" className="online-quiet-button" onClick={back}>{t("Back")}</button>
          <button type="button" className="online-cta" data-online-action="open-room" onClick={create}>{t("Open room")}<span aria-hidden="true">→</span></button>
        </div>
      </div>}

      {screen === "join" && <div className="online-join">
        <div className="online-code-slots" role="group" aria-label={`${t("Room code")}: ${code.split("").join(" ") || t("empty")}`} data-online-code={code}>
          {Array.from({ length: ROOM_CODE_LENGTH }, (_, index) => <span key={index} data-filled={index < code.length || undefined} data-next={index === code.length || undefined}>{code[index] ?? ""}</span>)}
        </div>
        <div className="online-keypad" role="group" aria-label={t("Letters")}>
          {KEYPAD_ROWS.map((row, index) => <div key={row} className="online-keypad-row">
            {[...row].map((letter) => <button key={letter} type="button" data-online-key={letter} disabled={code.length >= ROOM_CODE_LENGTH} onClick={() => type(letter)}>{letter}</button>)}
            {/* The last row's two spare places take Delete and Clear. */}
            {index === KEYPAD_ROWS.length - 1 && <>
              <button type="button" className="online-key-edit" data-online-key="delete" disabled={!code.length} onClick={() => setCode((value) => value.slice(0, -1))} aria-label={t("Delete letter")}>⌫</button>
              <button type="button" className="online-key-edit" data-online-key="clear" disabled={!code.length} onClick={() => setCode("")}>{t("Clear")}</button>
            </>}
          </div>)}
        </div>
        <div className="online-actions">
          <button type="button" className="online-quiet-button" onClick={back}>{t("Back")}</button>
          <button type="button" className="online-cta" data-online-action="join-room" disabled={code.length !== ROOM_CODE_LENGTH} onClick={join}>{t("Join")}<span aria-hidden="true">→</span></button>
        </div>
      </div>}

      {screen === "room" && room && state && <div className="online-room">
        {room.role === "host"
          ? <div className="online-code-panel">
            <p className="online-quiet">{t("Read this code to your opponent")}</p>
            <p className="online-code" data-online-room-code={room.code} aria-label={`${t("Room code")}: ${room.code.split("").join(" ")}`}>{[...room.code].map((letter, index) => <span key={index}>{letter}</span>)}</p>
            <p className="online-quiet">{t("They choose Online Duel, then Join room, and enter it.")}</p>
          </div>
          : <div className="online-code-panel is-small">
            <p className="online-quiet">{t("Room")}</p>
            <p className="online-code" data-online-room-code={room.code}>{[...room.code].map((letter, index) => <span key={index}>{letter}</span>)}</p>
          </div>}
        <ul className="online-players" aria-label={t("Players")}>
          {players.map((player) => {
            const army = player.side && state.terms ? state.terms.armies[player.side] : null;
            const mine = (player.who === "host") === (room.role === "host");
            return <li key={player.who} data-here={player.here || undefined} style={army ? { ["--army-tint" as string]: ARMY_TINT[army] } : undefined}>
              {army ? <KingdomSigil army={army} /> : <span className="online-sigil-empty" aria-hidden="true" />}
              <span className="online-player-id">
                <strong>{player.name || (player.who === "guest" ? t("Waiting for an opponent…") : "…")}</strong>
                <small>{mine ? t("You") : t("Opponent")}{player.side ? ` · ${t(sideLabel(player.side))}` : ""}{army ? ` · ${ARMY_KINGDOMS[army]}` : ""}</small>
              </span>
              <span className="online-presence" data-state={player.name ? (player.here ? "here" : "away") : "waiting"}>{player.name ? t(player.here ? "Here" : "Away") : ""}</span>
            </li>;
          })}
        </ul>
        {state.terms && <p className="online-terms">{t(BATTLEFIELDS.find((field) => field.id === state.terms!.setting)?.subtitle ?? "")} · {t(MATCH_CLOCK_CHOICES.find((choice) => choice.value === state.terms!.clockMinutes)?.label ?? "")}</p>}
        {state.incompatible !== null && <p className="online-notice" role="alert">{t("Your opponent is playing another version of Crownfall. Both need the same version.")}</p>}
        {!state.connected && <p className="online-notice" role="status">{t("Connecting…")}</p>}
        <div className="online-actions">
          <button type="button" className="online-quiet-button" data-online-action="leave" onClick={() => { leaveRoom(); setScreen("home"); }}>{t("Leave room")}</button>
          {room.role === "host"
            ? <button type="button" className="online-cta" data-online-action="begin" disabled={!state.guest || !state.opponentPresent} onClick={() => room.session.start()}>{t("Begin duel")}<span aria-hidden="true">→</span></button>
            : <p className="online-quiet" role="status">{state.host ? `${t("Waiting for")} ${state.host.name} ${t("to begin the duel.")}` : t("Looking for the room…")}</p>}
        </div>
        {mySide && <p className="online-quiet online-hint">{t("You play")} {t(sideLabel(mySide))}.</p>}
      </div>}
    </div>
  </section>;
}
