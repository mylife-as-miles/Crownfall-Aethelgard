import { LEGACY_EXPLORATION_COPY } from '../exploration/copy';

const WALK = LEGACY_EXPLORATION_COPY.walkMode, HEADSET = WALK.headset;

/**
 * House Ealdholt's walk on Quest: the near-hand tray's words and why walking may be unavailable. The tray's Walk,
 * Leave walk and comfort labels are the Quest walk's own (shared/legacy/exploration/copy.ts), so both walks read alike.
 */
export const EALDHOLT_WALK_COPY = {
  walk: WALK.enter,
  leave: WALK.leave,
  turnLeft: 'Turn left',
  turnRight: 'Turn right',
  vignetteOn: HEADSET.vignetteOn,
  vignetteOff: HEADSET.vignetteOff,
  snapTurn: HEADSET.snapTurn,
  smoothTurn: HEADSET.smoothTurn,
  /** Shown on the reading panel when Walk cannot start. */
  loading: 'Walking opens once the village has loaded.',
  noGround: 'No open ground to stand on was found in this village.',
  noStart: 'No safe place to stand is free just now. Try again in a moment.',
  note: WALK.note,
} as const;
