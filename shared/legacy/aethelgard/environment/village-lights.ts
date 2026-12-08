import type { WorldEnvironmentState } from './world-environment-state';

/** A pure projection of the saved world clock, including paused/reloaded nights.
 * Weather alone never switches lamps on; reduced motion never suppresses them. */
export function villageNightLightStrength(state: Pick<WorldEnvironmentState, 'daylight'> | null): number {
  if (!state || !Number.isFinite(state.daylight)) return 0;
  const dusk = Math.max(0, Math.min(1, (.65 - state.daylight) / .5));
  return dusk * dusk * (3 - 2 * dusk);
}

/** Fallback for an unbound house: evening meals and early rising light the
 * hearth; a sleeping household does not glow through the whole night. */
export function villageHouseholdWakingStrength(state:Pick<WorldEnvironmentState,'daylight'|'hour'|'minute'>|null):number{
 if(!state||!Number.isFinite(state.hour)||!Number.isFinite(state.minute))return 0;
 const hour=state.hour+state.minute/60;
 const evening=Math.min(1,Math.max(0,(hour-17)/.75),Math.max(0,(23-hour)/1.25));
 const morning=Math.min(1,Math.max(0,(hour-4.75)/.5),Math.max(0,(8-hour)/.75));
 return villageNightLightStrength(state)*Math.max(evening,morning);
}
