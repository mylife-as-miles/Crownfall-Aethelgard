import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LESSON_MATCH } from "../../../shared/play/tutorial/support"; // [vr-tutorial]
import { KNIGHT_LESSON_MATCH } from "../../../shared/play/tutorial/knights"; // [vr-tutorial] the Knight's Harrow
import type { MatchConfig, PlayMode } from "../../../shared/play/match";
import { readOriginalPlayEntry } from "../../../shared/play/original-play-link";
import type { ReplayEntry } from "../../../shared/showcase/types";
import type { MatchGraphicsSettings } from "../../../shared/play/graphics-recovery";
import MatchSetup from "./MatchSetup";
import NationsReveal, { shouldRevealKingdoms } from "./NationsReveal";
import LoadingScreen from "../LoadingScreen";
import "./play.css";

const MatchExperience = lazy(() => import("./MatchExperience"));
// [vr-online] Online Duel's lobby (create, join, waiting room), and the room it opened, which the match then plays in.
const OnlineLobby = lazy(() => import("./online/OnlineLobby"));
type OnlineRoom = import("./online/online-room").OnlineRoom;

export default function PlayRoute({ mode, onBack, quality, automaticGraphics, renderScale, reducedMotion, onWatchReplay, onLowerGraphics, frameLimit = 0, lesson = false, onLessonTaken }: { /** [vr-tutorial] Open on a lesson (true: the First Lesson); `onLessonTaken` says it was. */ lesson?: boolean | "first" | "knights"; onLessonTaken?(): void; onLowerGraphics?(next: MatchGraphicsSettings): void; onWatchReplay(entry: ReplayEntry): void; mode: PlayMode | "online-duel"; onBack(): void; quality: "low" | "medium" | "high" | "ultra"; automaticGraphics: boolean; renderScale: number; reducedMotion: boolean; /** Player frame-rate cap in frames per second; 0 means the display rate. */ frameLimit?: number }) {
  const [config, setConfig] = useState<MatchConfig | null>(() => lesson === "knights" ? { ...KNIGHT_LESSON_MATCH } : lesson ? { ...LESSON_MATCH } : readOriginalPlayEntry(window.location.search));
  // [vr-tutorial] The request is taken once: the next Classic or Local Duel opens its setup as before.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (lesson) onLessonTaken?.(); }, []);
  // A new match mounted for Retry (and for a rematch with legacy stakes); every other rematch is played in place inside
  // MatchExperience, on the battlefield already loaded (A-01).
  const [attempt, setAttempt] = useState(0);
  // A match begun from the setup opens with the whole opening; a rematch or a retry with the short one.
  const [opening, setOpening] = useState<"full" | "short">("full");
  // The first time a player opens Classic or Local Duel, the four kingdoms are revealed before the setup.
  const [reveal, setReveal] = useState(() => config ? false : shouldRevealKingdoms());
  // [vr-online] The room is left with the match (Back to Play, Change battlefield) or when this route closes.
  const [online, setOnline] = useState<OnlineRoom | null>(null);
  const onlineRef = useRef(online); onlineRef.current = online;
  useEffect(() => () => onlineRef.current?.close(), []);
  const leaveOnline = () => { onlineRef.current?.close(); setOnline(null); };
  return <div className={`play-route${config ? " is-playing" : ""}`}>
    {config ? <Suspense fallback={<LoadingScreen progress={null} status="Preparing the game…" ready={false} leaving={false} reducedMotion={reducedMotion} onBack={() => setConfig(null)} progressLabel="Preparing battlefield" />}>
      <MatchExperience key={attempt} config={config} online={online?.link} onWatchReplay={onWatchReplay} quality={quality} automaticGraphics={automaticGraphics} renderScale={renderScale} reducedMotion={reducedMotion} frameLimit={frameLimit} onBack={() => { leaveOnline(); onBack(); }} onSetup={() => { leaveOnline(); setConfig(null); }} onLowerGraphics={onLowerGraphics ? next => { onLowerGraphics(next); setOpening("short"); setAttempt(n => n + 1); } : undefined} onRetry={() => { setOpening("short"); setAttempt((n) => n + 1); }} opening={online ? "none" : opening} />
    </Suspense> : mode === "online-duel" ? <Suspense fallback={<LoadingScreen progress={null} status="Preparing online play…" ready={false} leaving={false} reducedMotion={reducedMotion} onBack={onBack} />}>
      <OnlineLobby onBack={onBack} reducedMotion={reducedMotion} onMatch={(room, next) => { setOnline(room); setOpening("full"); setConfig(next); }} />
    </Suspense> : reveal ? <NationsReveal onDone={() => setReveal(false)} onBack={onBack} reducedMotion={reducedMotion} />
      : <MatchSetup mode={mode} onStart={(next) => { setOpening("full"); setConfig(next); }} onBack={onBack} reducedMotion={reducedMotion} />}
  </div>;
}
