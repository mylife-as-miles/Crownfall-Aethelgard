import positions from './positions.json';
import type { GamePortSetting } from '../match';

const dayMs = 86_400_000;
const monday = Date.UTC(2026, 11, 7) / dayMs;
export const dailyProgressPrefix = 'crownfall.gambit.';

interface Position {
  fen: string;
  /** UCI plies through the player's latest move. Null is mate; a reply is the longest defense. */
  branches: Readonly<Record<string, string | null | undefined>>;
}

export interface DailyGambit extends Position {
  day: number;
  mateIn: number;
  difficulty: 'Opening' | 'Tactical' | 'Expert';
  setting: GamePortSetting;
}

const tiers = [
  { bank: positions[0] as Position[], difficulty: 'Opening', start: 0, days: 2 },
  { bank: positions[1] as Position[], difficulty: 'Tactical', start: 2, days: 3 },
  { bank: positions[2] as Position[], difficulty: 'Expert', start: 5, days: 2 },
] as const;
const mod = (value: number, size: number) => ((value % size) + size) % size;

export const utcDay = (now = Date.now()) => Math.floor(now / dayMs);
export const dayStart = (day: number) => day * dayMs;

export function observeGambitDay(update: (day: number) => void): () => void {
  let timer: number;
  const refresh = () => {
    window.clearTimeout(timer);
    const day = utcDay();
    update(day);
    timer = window.setTimeout(refresh, Math.max(20, dayStart(day + 1) - Date.now() + 20));
  };
  refresh();
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export function dailyGambit(day: number): DailyGambit {
  const offset = day - monday;
  const weekday = mod(offset, 7);
  const tier = weekday <= 1 ? 0 : weekday <= 4 ? 1 : 2;
  const { bank, difficulty, start, days } = tiers[tier];
  const index = mod(Math.floor(offset / 7) * days + weekday - start, bank.length);
  return { ...bank[index], day, mateIn: tier + 1, difficulty, setting: tier === 2 ? 'scene-02' : 'scene-01' };
}

export const gambitDate = (day: number, locale?: string) => new Intl.DateTimeFormat(locale, {
  month: 'short', day: 'numeric', timeZone: 'UTC',
}).format(dayStart(day));

export interface GambitProgress { attempts: number; solved: boolean; streak: number; total: number }

export function gambitProgress(day: number, attempts: Iterable<readonly [key: string, value: string]>): GambitProgress {
  const solved = new Set<number>();
  let today = 0;
  for (const [key, value] of attempts) {
    if (!key.startsWith(dailyProgressPrefix) || value !== 'started' && value !== 'solved') continue;
    const parts = /^(\d+)\.[\w-]+$/.exec(key.slice(dailyProgressPrefix.length));
    if (!parts) continue;
    const playedDay = Number(parts[1]);
    if (playedDay === day) today += 1;
    if (value === 'solved' && playedDay <= day) solved.add(playedDay);
  }
  let streak = 0;
  for (let cursor = solved.has(day) ? day : day - 1; solved.has(cursor); cursor -= 1) streak += 1;
  return { attempts: today, solved: solved.has(day), streak, total: solved.size };
}
