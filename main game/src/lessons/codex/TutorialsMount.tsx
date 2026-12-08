/**
 * The Tutorials codex's one mount, over every screen (App.tsx, marked `[lessons-ui]`): it listens for
 * `crownfall:open-tutorials` (open.ts) and loads the codex only when it is first asked for. What App knows it passes in;
 * the rest is read here: Online Duel's availability (a capability the lessons host itself does not report on desktop),
 * which lessons Show me can play inside the Quest app, and whether the headset shows the room (Mixed Reality).
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { Locale } from "../../../../shared/menu/localization";
import type { LessonCapability, LessonId, LessonInput, LessonPlatform } from "../../../../shared/lessons/registry";
import { readXrDisplayMode } from "../../../../shared/play/xr-display-mode";
import { ONLINE } from "../../play/online/availability";
import { lessonReplayable } from "../lessons-list";
import { OPEN_TUTORIALS_EVENT, type OpenTutorialsDetail } from "./open";

const TutorialsCodex = lazy(() => import("./TutorialsCodex"));

export interface TutorialsMountProps {
  locale: Locale;
  platform: LessonPlatform;
  capabilities: readonly LessonCapability[];
  input: LessonInput;
  reducedMotion: boolean;
  /** 0 to 1. */
  volume: number;
  translateName(source: string): string;
  /** App's replayLesson: goes to the lesson's area and plays it there, from the step when given. */
  onShowMe(lesson: LessonId, step?: string): void;
  /** A match is on screen: Show me would leave it, so the codex only shows and reads there. */
  inMatch: boolean;
  /** Inside the Quest app: it plays its own screens' lessons when asked. */
  questNative: boolean;
}

const readMode = () => { try { return readXrDisplayMode(window.localStorage); } catch { return "vr" as const; } };

export function TutorialsMount({ capabilities, platform, questNative, inMatch, ...props }: TutorialsMountProps) {
  const [request, setRequest] = useState<(OpenTutorialsDetail & { nonce: number }) | null>(null);
  useEffect(() => {
    // Taken: a cancelable sender (a lesson area's "?") then knows not to play the lesson itself.
    const open = (event: Event) => { event.preventDefault(); setRequest({ ...((event as CustomEvent<OpenTutorialsDetail>).detail ?? {}), nonce: Date.now() }); };
    window.addEventListener(OPEN_TUTORIALS_EVENT, open);
    return () => window.removeEventListener(OPEN_TUTORIALS_EVENT, open);
  }, []);
  const offered = useMemo<LessonCapability[]>(() => [...capabilities, ...(ONLINE.config && !capabilities.includes("online") ? ["online" as const] : [])], [capabilities]);
  if (!request) return null;
  return <Suspense fallback={null}>
    <TutorialsCodex key={request.nonce} {...props} platform={platform} capabilities={offered} initial={request} onClose={() => setRequest(null)}
      showMeBlocked={inMatch} replayable={id => lessonReplayable(platform, id, questNative)}
      passthrough={platform === "quest" && readMode() === "mr"} />
  </Suspense>;
}

export default TutorialsMount;
