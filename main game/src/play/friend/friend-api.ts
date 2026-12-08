import type { FriendDuel, FriendDuelSummary, FriendMode, RoyalSeat } from '../../../../shared/play/friend/duel';

async function request<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(`/api/friend${path}`, {
    method: data ? 'POST' : 'GET',
    ...(data ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'The duel service is temporarily unavailable.');
  return result as T;
}

export const friendApi = {
  list: (offset = 0) => request<{ matches: FriendDuelSummary[]; next: number | null }>(`/matches?offset=${offset}`),
  read: (id: string) => request<FriendDuel>(`/matches/${id}`),
  create: (id: string, mode: FriendMode = 'duel', clockMinutes: 30 | null = null) =>
    request<FriendDuel>('/matches', { id, mode, clockMinutes }),
  join: (invite: string) => request<FriendDuel>('/join', { invite }),
  selectSeat: (id: string, seat: RoyalSeat | null) => request<FriendDuel>(`/matches/${id}/seat`, { seat }),
  lead: (id: string, seat: RoyalSeat) => request<FriendDuel>(`/matches/${id}/lead`, { seat }),
  ready: (id: string, seat: RoyalSeat, ready: boolean) => request<FriendDuel>(`/matches/${id}/ready`, { seat, ready }),
  suggest: (id: string, ply: number, uci: string) => request<FriendDuel>(`/matches/${id}/suggest`, { ply, uci }),
  council: (id: string, ply: number, uci: string, tieBreak: boolean) =>
    request<FriendDuel>(`/matches/${id}/council`, { ply, uci, tieBreak }),
  move: (id: string, ply: number, uci: string) => request<FriendDuel>(`/matches/${id}/move`, { ply, uci }),
  resign: (id: string) => request<FriendDuel>(`/matches/${id}/resign`, {}),
};

/** Notifications trigger a fresh read of the saved match. Returning to a tab and missed notifications use the same path. */
export function watchFriendDuel(id: string, update: () => void): () => void {
  let unsubscribe: (() => void) | undefined;
  try { unsubscribe = window.crownfallFriendHost?.watch(id, update); } catch { /* The periodic read still keeps the game usable. */ }
  const refreshVisible = () => { if (!document.hidden) update(); };
  const timer = window.setInterval(refreshVisible, 12_000);
  document.addEventListener('visibilitychange', refreshVisible);
  window.addEventListener('focus', refreshVisible);
  return () => {
    unsubscribe?.();
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', refreshVisible);
    window.removeEventListener('focus', refreshVisible);
  };
}
