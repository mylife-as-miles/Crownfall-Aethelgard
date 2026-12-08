import { MATCH_CLOCK_CHOICES } from './setup';
import type { ArmyId, MatchConfig, PlayMode } from './match';
import { LESSON_PARAM, readLessonFlag } from './tutorial/support'; // [vr-tutorial]

export const ORIGINAL_PLAY_BUNDLE_ID = 'crownfall-original-play-v1';

/** The kingdoms' army ids a link may name (web/src/assets/generated.ts ArmySkinId). */
const ARMY_IDS: readonly ArmyId[] = ['ivory', 'sun', 'empire', 'kwind'];

/** A launched match: its settings, and where Back to Play returns (the Quest menu that opened it). */
export type OriginalPlayLaunch = MatchConfig & { mode: PlayMode; back: string | null };

/** The Quest menu opens the actual desktop Play app on the same origin. */
export function originalPlayEntry(appBase: string | URL, config: MatchConfig): URL {
  const url = new URL('original-play/index.html', appBase);
  // Back to Play returns to the Quest menu that opened the match.
  url.searchParams.set('back', new URL(appBase).href);
  url.searchParams.set('questMatch', '1');
  url.searchParams.set('mode', config.mode);
  url.searchParams.set('setting', config.setting);
  url.searchParams.set('difficulty', config.difficulty);
  url.searchParams.set('side', config.playerColor);
  url.searchParams.set('clock', config.clockMinutes === null ? 'none' : String(config.clockMinutes));
  // The kingdoms each side fields, as the setup chose them (the desktop defaults apply when omitted).
  if (config.armies) url.searchParams.set('armies', `${config.armies.w}-${config.armies.b}`);
  if (config.lesson) url.searchParams.set(LESSON_PARAM, config.lesson); // [vr-tutorial] the First Lesson
  return url;
}

/** Reject malformed launch links before they can start or resume a match. */
export function readOriginalPlayEntry(search: string, origin = typeof location === 'undefined' ? null : location.origin): OriginalPlayLaunch | null {
  const query = new URLSearchParams(search);
  if (query.get('questMatch') !== '1') return null;
  const mode = query.get('mode');
  const setting = query.get('setting');
  const difficulty = query.get('difficulty');
  const side = query.get('side');
  const clock = query.get('clock');
  if (mode !== 'classic' && mode !== 'local-duel') return null;
  if (setting !== 'scene-01' && setting !== 'scene-02') return null;
  if (difficulty !== 'easy' && difficulty !== 'medium' && difficulty !== 'hard') return null;
  if (side !== 'w' && side !== 'b') return null;
  const clockMinutes = clock === 'none' ? null : Number(clock);
  if (clock === null || !MATCH_CLOCK_CHOICES.some(choice => choice.value === clockMinutes)) return null;
  const armies = query.get('armies')?.split('-');
  const named = armies?.length === 2 && armies.every(id => (ARMY_IDS as readonly string[]).includes(id)) && armies[0] !== armies[1]
    ? { w: armies[0] as ArmyId, b: armies[1] as ArmyId } : undefined;
  if (query.has('armies') && !named) return null;
  // Only a same-origin return address is followed.
  let back: string | null = null;
  try { const target = new URL(query.get('back') ?? '', origin ?? undefined); if (query.has('back') && origin && target.origin === origin) back = target.href; } catch { back = null; }
  const lesson = mode === 'classic' ? readLessonFlag(search) : null; // [vr-tutorial] the First Lesson
  return { mode, setting, difficulty, playerColor: side, clockMinutes, ...(named ? { armies: named } : {}), ...(lesson ? { lesson } : {}), back };
}

/** The desktop Play app opened at its own match setup (the kingdom reveal first, on a first visit), for `mode`. */
export function originalPlaySetupEntry(appBase: string | URL, mode: PlayMode | 'online-duel'): URL {
  const url = new URL('original-play/index.html', appBase);
  url.searchParams.set('back', new URL(appBase).href);
  url.searchParams.set('questSetup', '1');
  url.searchParams.set('mode', mode);
  return url;
}

/** A link opening the desktop's match setup (originalPlaySetupEntry): its mode, or null. */
export function readOriginalPlaySetup(search: string): { mode: PlayMode | 'online-duel' } | null {
  const query = new URLSearchParams(search);
  const mode = query.get('mode');
  // [vr-online] Online Duel opens the desktop's online lobby on the Quest menu's panel.
  return query.get('questSetup') === '1' && (mode === 'classic' || mode === 'local-duel' || mode === 'online-duel') ? { mode } : null;
}

export type OriginalDesktopScreen = 'chapters' | 'credits' | 'chronicles' | 'settings';

/** An embedded menu route uses the same packaged desktop app as Play. */
export function originalDesktopScreenEntry(appBase: string | URL, screen: OriginalDesktopScreen): URL {
  const url = new URL('original-play/index.html', appBase);
  url.searchParams.set('questDesktopScreen', screen);
  return url;
}

export function readOriginalDesktopScreen(search: string): OriginalDesktopScreen | null {
  const query = new URLSearchParams(search);
  const screen = query.get('questDesktopScreen');
  return query.get('embedded') === '1' && (screen === 'chapters' || screen === 'credits' || screen === 'chronicles' || screen === 'settings') ? screen : null;
}
