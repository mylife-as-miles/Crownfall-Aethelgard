/** What to offer when the graphics card stops a match (a lost WebGL context, usually its memory running out on an
 * integrated chip): one step down, from High quality to Medium, from Medium to Low, then a lower resolution, so the
 * player can carry on without changing their system. Shared by every match host; the words are translated
 * (shared/menu/localization.ts, pidgin.ts). */
export type MatchQuality = 'low' | 'medium' | 'high' | 'ultra';
export interface MatchGraphicsSettings { readonly quality: MatchQuality; readonly renderScale: number; readonly automaticGraphics: boolean }
export interface GraphicsRecovery {
  /** The status line on the stopped match. */
  readonly message: string;
  /** The button that applies `next` and reloads the match, or null when nothing lower is left. */
  readonly action: string | null;
  readonly next: MatchGraphicsSettings | null;
}

export const LOWEST_RENDER_SCALE = 50;
const SCALE_STEP = 20;

export const GRAPHICS_RECOVERY_WORDS = Object.freeze({
  ultra: 'The graphics card could not keep up at Extra High quality, so the match was stopped. Retry at High quality to play on.',
  high: 'The graphics card could not keep up at High quality, so the match was stopped. Retry at Medium quality to play on.',
  medium: 'The graphics card could not keep up at Medium quality, so the match was stopped. Retry at Low quality to play on.',
  low: 'The graphics card could not keep up, so the match was stopped. Retry at a lower resolution to play on.',
  lowest: 'The graphics card could not keep up even at the lowest settings, so the match was stopped. Close other games or browser tabs and retry.',
  toHigh: 'Retry at High quality',
  toMedium: 'Retry at Medium quality',
  toLow: 'Retry at Low quality',
  toLowerResolution: 'Retry at a lower resolution',
});

export function graphicsRecovery(settings: MatchGraphicsSettings): GraphicsRecovery {
  const W = GRAPHICS_RECOVERY_WORDS;
  // Automatic graphics is turned off so the chosen step holds instead of climbing back on the next match.
  if (settings.quality === 'ultra') return { message: W.ultra, action: W.toHigh, next: { ...settings, quality: 'high', automaticGraphics: false } };
  if (settings.quality === 'high') return { message: W.high, action: W.toMedium, next: { ...settings, quality: 'medium', automaticGraphics: false } };
  if (settings.quality === 'medium') return { message: W.medium, action: W.toLow, next: { ...settings, quality: 'low', automaticGraphics: false } };
  const scale = Math.max(LOWEST_RENDER_SCALE, Math.min(100, Math.round(settings.renderScale)));
  if (scale > LOWEST_RENDER_SCALE) return { message: W.low, action: W.toLowerResolution, next: { ...settings, renderScale: Math.max(LOWEST_RENDER_SCALE, scale - SCALE_STEP), automaticGraphics: false } };
  return { message: W.lowest, action: null, next: null };
}
