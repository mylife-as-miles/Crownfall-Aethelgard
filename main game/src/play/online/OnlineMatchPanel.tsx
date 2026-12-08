/**
 * The online duel's part of the match HUD: who the opponent is and which side they lead, whose move it is (the board
 * takes no move on the opponent's turn, and says so here), the connection, draw and rematch offers, a forfeit. It
 * stands in the match's overlay beside MatchHud, so the headset's HUD panel (dom-vr-panel.ts) shows it too.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { useMenuLocale } from "../../MenuLocale";
import { ARMY_KINGDOMS, type MatchArmies } from "../../../../shared/play/match";
import { ARMY_TINT, KingdomSigil } from "../MatchSetup";
import type { OnlineMatchLink } from "./online-link";
import "./OnlineMatchPanel.css";

const sideLabel = (side: "w" | "b") => (side === "w" ? "First move" : "Second move");

/** The three ceremonial gestures (milestone 2), drawn as small marks in the HUD's line style. */
const GESTURES = [
  { id: "bow", label: "Bow", said: "bows.", saidByYou: "You bow." },
  { id: "salute", label: "Salute", said: "salutes you.", saidByYou: "You salute." },
  { id: "fist", label: "Raise fist", said: "raises a fist.", saidByYou: "You raise a fist." },
] as const;
function GestureMark({ gesture }: { gesture: "bow" | "salute" | "fist" }) {
  return <svg className="online-gesture" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {gesture === "bow" && <><circle cx="15" cy="5" r="2.2" /><path d="M13.5 7.5 9 11l-1 9M9 11l5 2 2 7M9 11l-4 3" /></>}
    {gesture === "salute" && <><circle cx="11" cy="5" r="2.2" /><path d="M11 7.5V15l-2 6M11 15l2 6M11 9.5l4-3 1.5-2.5M11 10l-4 3" /></>}
    {gesture === "fist" && <><path d="M8 21v-5l-2-3V9.5a1.5 1.5 0 0 1 3 0V8a1.5 1.5 0 0 1 3 0v-.5a1.5 1.5 0 0 1 3 0V8a1.5 1.5 0 0 1 3 0v5l-2 3v5" /><path d="M9 13h6" /></>}
  </svg>;
}
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export default function OnlineMatchPanel({ link, armies, busy }: { link: OnlineMatchLink; armies: MatchArmies; busy: boolean }) {
  const { t } = useMenuLocale();
  const view = useSyncExternalStore(link.subscribe, link.getView);
  // A countdown while the opponent is away; a gesture fades after a few seconds.
  const [now, setNow] = useState(() => Date.now());
  const counting = view.opponentAwaySince !== null || (view.emote !== null && Date.now() - view.emote.at < 4000) || (view.emoteSent !== null && Date.now() - view.emoteSent.at < 4000);
  useEffect(() => {
    if (!counting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [counting]);
  const opponent = view.opponentName || t("Your opponent");
  const opponentArmy = view.opponentSide ? armies[view.opponentSide] : null;
  const left = view.opponentAwaySince === null ? 0 : Math.max(0, view.reconnectWindowMs - (now - view.opponentAwaySince));
  const result = view.result;

  let line: { text: string; tone: "turn" | "wait" | "alert" | "quiet" } | null = null;
  if (view.incompatible !== null) line = { text: t("Your opponent is playing another version of Crownfall. Both need the same version."), tone: "alert" };
  else if (view.status === "reconnecting" || view.status === "connecting") line = { text: t("Connection lost. Reconnecting…"), tone: "alert" };
  else if (view.status === "failed") line = { text: t("The online service refused the connection."), tone: "alert" };
  else if (result?.reason === "abandoned") line = { text: result.winner === view.side ? `${opponent} ${t("left the duel. It is yours by forfeit.")}` : t("You left the duel: it was forfeit."), tone: "quiet" };
  else if (result) line = null;
  else if (!view.opponentPresent && view.opponentAwaySince !== null) line = { text: `${opponent} ${t("has lost the connection. The duel waits for them for")} ${clock(left)}.`, tone: "alert" };
  else if (view.waitingForOpponent) line = { text: `${t("Waiting for")} ${opponent} ${t("to take the field…")}`, tone: "wait" };
  else if (view.myTurn) line = { text: busy ? t("Your move, once the board is free.") : t("Your move."), tone: "turn" };
  else line = { text: `${opponent}${t("'s move. The board waits for them.")}`, tone: "wait" };

  const emote = view.emote && now - view.emote.at < 4000 ? view.emote.gesture : null;
  const sent = view.emoteSent && now - view.emoteSent.at < 4000 ? view.emoteSent.gesture : null;
  return <aside className="online-match" aria-label={t("Online duel")} data-online-turn={result ? "over" : view.myTurn ? "mine" : "theirs"} data-online-status={view.status}>
    <div className="online-match-foe" style={opponentArmy ? { ["--army-tint" as string]: ARMY_TINT[opponentArmy] } : undefined}>
      {opponentArmy && <KingdomSigil army={opponentArmy} />}
      <span className="online-match-id">
        <small>{t("Against")} · <span className="online-match-chip" title={t(view.transport === "supabase" ? "Online" : "This device (test)")}>{view.code}{view.transport === "local" ? ` · ${t("test")}` : ""}</span></small>
        <strong data-online-opponent>{opponent}</strong>
        {view.opponentSide && opponentArmy && <em>{ARMY_KINGDOMS[opponentArmy]} · {t(sideLabel(view.opponentSide))}</em>}
      </span>
      <span className="online-match-dot" data-here={view.opponentPresent || undefined} aria-label={t(view.opponentPresent ? "Connected" : "Not connected")} />
    </div>
    {line && <p className="online-match-line" data-tone={line.tone} role="status" aria-live="polite">{line.text}</p>}
    {emote && <p className="online-match-emote" data-gesture={emote} role="status"><GestureMark gesture={emote} />{opponent} {t(GESTURES.find((g) => g.id === emote)!.said)}</p>}
    {sent && !emote && <p className="online-match-emote is-own" data-gesture={sent}><GestureMark gesture={sent} />{t(GESTURES.find((g) => g.id === sent)!.saidByYou)}</p>}
    {view.side && <div className="online-match-row">
      <div className="online-match-gestures" role="group" aria-label={t("Gestures")}>
        {GESTURES.map((gesture) => <button key={gesture.id} type="button" data-online-emote={gesture.id} aria-label={t(gesture.label)} title={t(gesture.label)} onClick={() => link.emote(gesture.id)}><GestureMark gesture={gesture.id} /></button>)}
      </div>
      {!result && view.drawOffer === "none" && <button type="button" className="online-match-action" data-online-action="offer-draw" onClick={() => link.offerDraw()}>{t("Offer draw")}</button>}
    </div>}
    {!result && view.drawOffer === "received" && <div className="online-match-offer" role="alertdialog" aria-label={t("Draw offered")}>
      <p>{opponent} {t("offers a draw.")}</p>
      <button type="button" data-online-action="accept-draw" onClick={() => link.answerDraw(true)}>{t("Accept")}</button>
      <button type="button" data-online-action="decline-draw" onClick={() => link.answerDraw(false)}>{t("Decline")}</button>
    </div>}
    {!result && view.drawOffer === "sent" && <p className="online-match-line" data-tone="quiet">{t("Draw offered. Waiting for an answer.")}</p>}
    {result && view.rematchOffer === "received" && <div className="online-match-offer" role="alertdialog" aria-label={t("Rematch")}>
      <p>{opponent} {t("asks for a rematch.")}</p>
      <button type="button" data-online-action="accept-rematch" onClick={() => link.answerRematch(true)}>{t("Accept")}</button>
      <button type="button" data-online-action="decline-rematch" onClick={() => link.answerRematch(false)}>{t("Decline")}</button>
    </div>}
    {result && view.rematchOffer === "sent" && <p className="online-match-line" data-tone="quiet">{t("Rematch asked. Waiting for")} {opponent}.</p>}
    {view.repairs > 0 && <p className="online-match-line" data-tone="quiet" data-online-repairs={view.repairs}>{t("The board was brought back in step with the game.")}</p>}
  </aside>;
}
