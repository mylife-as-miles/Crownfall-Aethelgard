import { useEffect, useState } from 'react';
import { dailyProgressPrefix, gambitProgress, observeGambitDay, utcDay, type GambitProgress } from '../../../shared/play/daily/gambit';

const changeEvent = 'crownfall:gambit-progress';
const pending = new Map<string, string>();

export function recordGambitAttempt(day: number, id: string, status: 'started' | 'solved'): void {
  const key = `${dailyProgressPrefix}${day}.${id}`;
  try {
    localStorage.setItem(key, status);
    pending.delete(key);
  } catch {
    pending.set(key, status);
  }
  window.dispatchEvent(new Event(changeEvent));
}

function readProgress(day: number): GambitProgress {
  const entries = new Map(pending);
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(dailyProgressPrefix)) continue;
      const value = localStorage.getItem(key);
      if (value && entries.get(key) !== 'solved') entries.set(key, value);
    }
  } catch { /* Retain in-session progress when browser storage is unavailable. */ }
  return gambitProgress(day, entries);
}

export function useGambitProgress(day: number): GambitProgress {
  const [progress, setProgress] = useState(() => readProgress(day));
  useEffect(() => {
    const refresh = () => setProgress(readProgress(day));
    refresh();
    window.addEventListener(changeEvent, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(changeEvent, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [day]);
  return progress;
}

export function useGambitDay(): number {
  const [day, setDay] = useState(utcDay);
  useEffect(() => observeGambitDay(setDay), []);
  return day;
}
