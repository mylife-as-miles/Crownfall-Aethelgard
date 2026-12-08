/** Births, deaths and newcomers in Ealdholt, shared by Desktop and Native, saved per world beside the observer's save.
 *
 * The life runtime keeps exactly 100 residents, one per authored place in the roster. Demography works on those places:
 * - Death: once a day each villager may die (old age for elders, a fever for anyone, an accident for those who cut
 *   wood). The dead are no longer seen in the village, and their household mourns at home for two days.
 * - Repopulation: three to eight days after a death the place is filled. A household with an adult of child-bearing
 *   age has a child (cared for indoors, not yet seen walking the lanes); otherwise a newcomer arrives and takes up the
 *   place, and is seen about the village again. A newcomer wears the place's existing appearance: the roster has no
 *   other figure for them.
 * Every roll is a pure function of the world key, the day and the villager, so a world reloads to the same history.
 * Days are world days (1440 world minutes). The chronicle records each event (see eventText).
 */
import { EALDHOLT_VILLAGE_POPULATION } from './village-population';

export type DemographyPlace = 'original' | 'dead' | 'newborn' | 'newcomer';
export type DemographyCause = 'old age' | 'a fever' | 'an accident while cutting wood';
export interface DemographyRecord {
  readonly place: DemographyPlace;
  /** World day the place entered its current state. */
  readonly since: number;
  readonly cause?: DemographyCause;
  /** World day the place is filled again (only while dead). */
  readonly fillDay?: number;
  /** How many people have held this place before the current one. */
  readonly generation: number;
}
export interface DemographyEvent {
  readonly id: string;
  readonly kind: 'death' | 'birth' | 'newcomer';
  readonly minute: number;
  readonly residentId: string;
  readonly householdId: string;
  readonly cause?: DemographyCause;
}
export interface DemographySave {
  readonly version: 1;
  readonly worldKey: string;
  /** The last world day whose rolls are applied (exclusive of the next). */
  readonly lastDay: number;
  readonly places: Readonly<Record<string, DemographyRecord>>;
  readonly events: readonly DemographyEvent[];
}
export interface DemographyStatus {
  /** Not seen in the village: the dead, and infants cared for indoors. */
  readonly hidden: ReadonlySet<string>;
  /** In mourning: stays at home, no errands. */
  readonly homebound: ReadonlySet<string>;
  readonly newcomers: ReadonlySet<string>;
}

export const DEMOGRAPHY_SAVE_PREFIX = 'crownfall.ealdholt.demography.v1:';
export const DEMOGRAPHY_EVENT_LIMIT = 60;
/** Daily chance of dying by age band, and the extra daily risk for those who cut wood. */
export const DEMOGRAPHY_RATES = Object.freeze({ elder: 0.008, 'middle-aged': 0.0012, adult: 0.0006, adolescent: 0.0003, child: 0.0004, woodcutting: 0.0005 } as Record<string, number>);
const MOURNING_DAYS = 2, FILL_MIN = 3, FILL_SPREAD = 6, CATCH_UP_DAYS = 120;

const residents = EALDHOLT_VILLAGE_POPULATION.residents;
const byId = new Map(residents.map(r => [r.id, r] as const));
const households = new Map(EALDHOLT_VILLAGE_POPULATION.households.map(h => [h.id, h] as const));
const WOODCUTTING = new Set(['work_chop_wood', 'work_saw', 'work_chop_block']);

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const roll = (...parts: (string | number)[]) => hash(parts.join('|')) / 4294967296;

export function createDemography(worldKey: string, firstDay = 0): DemographySave {
  return Object.freeze({ version: 1, worldKey, lastDay: firstDay, places: Object.freeze({}), events: Object.freeze([]) });
}

const record = (save: DemographySave, id: string): DemographyRecord => save.places[id] ?? { place: 'original', since: 0, generation: 0 };

/** Applies every whole world day up to (not including) `day`. At most CATCH_UP_DAYS at a time, the latest kept. */
export function advanceDemography(save: DemographySave, day: number): { readonly save: DemographySave; readonly events: readonly DemographyEvent[] } {
  if (!Number.isFinite(day) || day <= save.lastDay) return { save, events: [] };
  const places: Record<string, DemographyRecord> = { ...save.places }, events: DemographyEvent[] = [];
  const from = Math.max(save.lastDay, day - CATCH_UP_DAYS);
  for (let d = from; d < day; d++) {
    for (const r of residents) {
      const current = places[r.id] ?? { place: 'original' as const, since: 0, generation: 0 };
      if (current.place === 'dead') {
        if (current.fillDay !== undefined && d >= current.fillDay) {
          // A household with someone of child-bearing age has a child; otherwise a newcomer takes up the place.
          const parents = (households.get(r.householdId)?.memberIds ?? []).some(id => id !== r.id && (places[id]?.place ?? 'original') !== 'dead'
            && (places[id]?.place ?? 'original') !== 'newborn' && (byId.get(id)?.ageYears ?? 0) >= 18 && (byId.get(id)?.ageYears ?? 99) <= 42);
          const birth = parents && roll(save.worldKey, d, r.id, 'birth') < 0.55;
          places[r.id] = { place: birth ? 'newborn' : 'newcomer', since: d, generation: current.generation + 1 };
          events.push({ id: `${birth ? 'birth' : 'newcomer'}:${r.id}:${d}`, kind: birth ? 'birth' : 'newcomer', minute: d * 1440 + 360 + Math.floor(roll(save.worldKey, d, r.id, 'when') * 720),
            residentId: r.id, householdId: r.householdId });
        }
        continue;
      }
      if (current.place === 'newborn') continue; // an infant is not at risk in this model
      const band = r.ageBand, woodcutter = r.appearance.motion.roleClips.some(c => WOODCUTTING.has(c));
      const chance = (DEMOGRAPHY_RATES[band] ?? 0.0006) + (woodcutter ? DEMOGRAPHY_RATES.woodcutting : 0);
      if (roll(save.worldKey, d, r.id, 'death') >= chance) continue;
      const accident = woodcutter && roll(save.worldKey, d, r.id, 'cause') < DEMOGRAPHY_RATES.woodcutting / chance;
      const cause: DemographyCause = accident ? 'an accident while cutting wood' : band === 'elder' ? 'old age' : 'a fever';
      places[r.id] = { place: 'dead', since: d, cause, fillDay: d + FILL_MIN + Math.floor(roll(save.worldKey, d, r.id, 'fill') * FILL_SPREAD), generation: current.generation };
      events.push({ id: `death:${r.id}:${d}`, kind: 'death', minute: d * 1440 + 300 + Math.floor(roll(save.worldKey, d, r.id, 'when') * 900), residentId: r.id, householdId: r.householdId, cause });
    }
  }
  events.sort((a, b) => a.minute - b.minute || (a.id < b.id ? -1 : 1));
  const next: DemographySave = Object.freeze({ version: 1, worldKey: save.worldKey, lastDay: day, places: Object.freeze(places),
    events: Object.freeze([...save.events, ...events].slice(-DEMOGRAPHY_EVENT_LIMIT)) });
  return { save: next, events };
}

/** Who is unseen, mourning or new on a given world day. */
export function demographyStatus(save: DemographySave, day: number): DemographyStatus {
  const hidden = new Set<string>(), homebound = new Set<string>(), newcomers = new Set<string>();
  for (const [id, r] of Object.entries(save.places)) {
    if (r.place === 'dead' || r.place === 'newborn') hidden.add(id);
    if (r.place === 'newcomer') newcomers.add(id);
    if (r.place === 'dead' && day - r.since < MOURNING_DAYS) {
      for (const member of households.get(byId.get(id)?.householdId ?? '')?.memberIds ?? []) if (member !== id) homebound.add(member);
    }
  }
  for (const id of hidden) homebound.delete(id);
  return { hidden, homebound, newcomers };
}

/** The chronicle's line for an event (village-chronicle.ts records it as a life entry). */
export function demographyEventText(event: DemographyEvent): string {
  const person = byId.get(event.residentId), house = households.get(event.householdId)?.label ?? 'a';
  const who = person?.label ?? 'A villager';
  if (event.kind === 'death') return `${who} of the ${house} household died of ${event.cause ?? 'a fever'}. The household mourns.`;
  if (event.kind === 'birth') return `A child was born to the ${house} household.`;
  return `A newcomer came to Ealdholt and joined the ${house} household.`;
}

export function demographySaveKey(worldKey: string): string { return DEMOGRAPHY_SAVE_PREFIX + encodeURIComponent(worldKey); }

export function serializeDemography(save: DemographySave): string { return JSON.stringify(save); }

/** A saved record, or a fresh one if it is missing, malformed or belongs to another world. */
export function parseDemography(json: string | null, worldKey: string, firstDay = 0): DemographySave {
  try {
    if (!json) return createDemography(worldKey, firstDay);
    const raw = JSON.parse(json);
    if (raw?.version !== 1 || raw.worldKey !== worldKey || !Number.isSafeInteger(raw.lastDay) || !raw.places || typeof raw.places !== 'object' || !Array.isArray(raw.events)) return createDemography(worldKey, firstDay);
    const places: Record<string, DemographyRecord> = {};
    for (const [id, r] of Object.entries(raw.places as Record<string, DemographyRecord>)) {
      if (!byId.has(id) || !['original', 'dead', 'newborn', 'newcomer'].includes(r?.place) || !Number.isSafeInteger(r.since) || !Number.isSafeInteger(r.generation)) continue;
      places[id] = Object.freeze({ place: r.place, since: r.since, generation: r.generation, ...(r.cause ? { cause: r.cause } : {}), ...(Number.isSafeInteger(r.fillDay) ? { fillDay: r.fillDay } : {}) });
    }
    const events = (raw.events as DemographyEvent[]).filter(e => e && typeof e.id === 'string' && byId.has(e.residentId) && ['death', 'birth', 'newcomer'].includes(e.kind) && Number.isFinite(e.minute)).slice(-DEMOGRAPHY_EVENT_LIMIT);
    return Object.freeze({ version: 1, worldKey, lastDay: raw.lastDay, places: Object.freeze(places), events: Object.freeze(events) });
  } catch { return createDemography(worldKey, firstDay); }
}

export { record as demographyRecord };
