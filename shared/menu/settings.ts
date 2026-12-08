export const SETTINGS_STORAGE_COPY = Object.freeze({
  saved: 'Saved on this device',
  session: 'This visit only',
  savedDescription: 'Changes apply immediately and are saved automatically on this device.',
  sessionDescription: 'Device storage is unavailable. Your changes work for this visit. Select to try saving again.',
});

export const SETTINGS_LICENSE_COPY = 'Project code is MIT licensed. Showcase rules use chess.js (BSD-2-Clause). Font and decoder notices are included with their assets; the chess.js notice is at /licenses/chess-js.txt. Supplied artwork retains its own rights.';

/**
 * The arenas' reverb was baked offline with Steam Audio (web/sound-design/rooms); none of its code ships, only the
 * impulse responses it computed. Credited on both versions' Credits pages.
 */
export const STEAM_AUDIO_CREDIT = Object.freeze({
  id: 'steam-audio',
  label: 'Arena Reverb',
  value: 'Steam Audio · Apache-2.0',
  description: "Each arena's reverb was computed from its own stone with Steam Audio by Valve Corporation (Apache License 2.0), offline, before the game was built. Only the resulting impulse responses ship; the licence is in web/sound-design/rooms.",
});

export const SETTINGS_RESET_COPY = Object.freeze({
  title: 'Reset these settings?',
  description: 'Restore the options on this page to their defaults?',
  note: 'Other settings and saved banners stay as they are.',
  action: 'Reset defaults',
});
