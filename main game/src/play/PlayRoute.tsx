import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LESSON_MATCH } from "../../../shared/play/tutorial/support"; // [vr-tutorial]
import { KNIGHT_LESSON_MATCH } from "../../../shared/play/tutorial/knights"; // [vr-tutorial] the Knight's Harrow
import type { MatchConfig, PlayMode } from "../../../shared/play/match";
import type { MatchOpeningCut } from "../../../shared/play/match-opening";
import type { MatchGraphicsSettings } from "../../../shared/play/graphics-recovery";
import type { DailyGambit } from "../../../shared/play/daily/gambit";
import MatchSetup from "./MatchSetup";
import LoadingScreen from "../LoadingScreen";
import "./play.css";

const MatchExperience = lazy(() => import("./MatchExperience"));
// [vr-online] Online Duel's lobby (create, join, waiting room), and the room it opened, which the match then plays in.
const OnlineLobby = lazy(() => import("./online/OnlineLobby"));
type OnlineRoom = import("./online/online-room").OnlineRoom;

export default function PlayRoute({ mode, onBack, quality, automaticGraphics, renderScale, reducedMotion, onLowerGraphics, frameLimit = 0, lesson = false, onLessonTaken, daily }: {
  lesson?: boolean | "first" | "knights"; onLessonTaken?(): void; daily?: DailyGambit | null;
  onLowerGraphics?(next: MatchGraphicsSettings): void; mode: PlayMode | "online-duel"; onBack(): void;
  quality: "low" | "medium" | "high" | "ultra"; automaticGraphics: boolean; renderScale: number; reducedMotion: boolean; frameLimit?: number;
}) {
  const [config, setConfig] = useState<MatchConfig | null>(() => {
    if (daily) return { daily, mode: "classic", setting: daily.setting, difficulty: "easy", playerColor: "w", clockMinutes: null };
    return lesson === "knights" ? { ...KNIGHT_LESSON_MATCH } : lesson ? { ...LESSON_MATCH } : null;
  });
  // [vr-tutorial] The request is taken once: the next Classic or Local Duel opens its setup as before.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (lesson) onLessonTaken?.(); }, []);
  // Retry mounts a new match. Rematches reuse the current battlefield.
  const [attempt, setAttempt] = useState(0);
  // Normal matches use the short cut. The full cut is available for cinematic previews.
  const firstOpening: MatchOpeningCut = new URLSearchParams(window.location.search).get("opening") === "match" ? "full" : "short";
  const [opening, setOpening] = useState(firstOpening);
  // [vr-online] The room is left with the match (Back to Play, Change battlefield) or when this route closes.
  const [online, setOnline] = useState<OnlineRoom | null>(null);
  const onlineRef = useRef(online); onlineRef.current = online;
  useEffect(() => () => onlineRef.current?.close(), []);
  const leaveOnline = () => { onlineRef.current?.close(); setOnline(null); };
  const leaveMatch = () => { leaveOnline(); onBack(); };
  const leaveBattlefield = () => { if (daily) leaveMatch(); else { leaveOnline(); setConfig(null); } };
  return <div className={`play-route${config ? " is-playing" : ""}`}>
    {config ? <Suspense fallback={<LoadingScreen progress={null} status="Preparing the game…" ready={false} leaving={false} reducedMotion={reducedMotion} onBack={leaveBattlefield} progressLabel="Preparing battlefield" />}>
      <MatchExperience key={attempt} config={config} online={online?.link} quality={quality} automaticGraphics={automaticGraphics} renderScale={renderScale} reducedMotion={reducedMotion} frameLimit={frameLimit} onBack={leaveMatch} onSetup={leaveBattlefield} onLowerGraphics={onLowerGraphics ? next => { onLowerGraphics(next); setOpening("short"); setAttempt(n => n + 1); } : undefined} onRetry={() => { setOpening("short"); setAttempt((n) => n + 1); }} opening={online || daily ? "none" : opening} />
    </Suspense> : mode === "online-duel" ? <Suspense fallback={<LoadingScreen progress={null} status="Preparing online play…" ready={false} leaving={false} reducedMotion={reducedMotion} onBack={onBack} />}>
      <OnlineLobby onBack={onBack} reducedMotion={reducedMotion} onMatch={(room, next) => { setOnline(room); setConfig(next); }} />
    </Suspense> : <MatchSetup mode={mode} onStart={(next) => { setOpening(firstOpening); setConfig(next); }} onBack={onBack} reducedMotion={reducedMotion} />}
  </div>;
}
