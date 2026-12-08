import type { Faction, GameResult } from '../../../web/src/core/types';

export type FriendMode = 'duel' | 'royal-command';
export const ROYAL_TEAMS = { w: ['w1', 'w2'], b: ['b1', 'b2'] } as const;
const ROYAL_SEATS = [...ROYAL_TEAMS.w, ...ROYAL_TEAMS.b] as const;
export type RoyalSeat = typeof ROYAL_SEATS[number];
export type RoyalClockMinutes = 30 | null;

export const isRoyalSeat = (value: unknown): value is RoyalSeat => ROYAL_SEATS.some(seat => seat === value);
export const royalSide = (seat: RoyalSeat): Faction => seat === 'w1' || seat === 'w2' ? 'w' : 'b';

export interface RoyalProposal {
  by: RoyalSeat;
  uci: string;
  owner: RoyalSeat;
}

export interface RoyalCouncil {
  proposals: RoyalProposal[];
  decision: RoyalProposal | null;
}

export interface RoyalClock {
  /** Both times as of serverNow, with the active army's elapsed time already deducted. */
  remainingMs: Record<Faction, number>;
  /** When the active army's turn began, or null before the match or after it ends. */
  turnSince: number | null;
  serverNow: number;
}

export interface RoyalLobby {
  seat: RoyalSeat | null;
  seats: Record<RoyalSeat, { name: string; ready: boolean; leadVote: RoyalSeat | null } | null>;
  unseated: string[];
  started: boolean;
  lead: Record<Faction, RoyalSeat | null>;
  /** Proposals are shared with the active army alone. */
  council: RoyalCouncil | null;
  clock: RoyalClock | null;
  ownedSquares: string[];
}

export interface FriendDuel {
  id: string;
  postId: string;
  revision: number;
  seed: number;
  side: Faction | null;
  players: { w: string; b: string | null };
  moves: string[];
  result: GameResult | null;
  invite: string | null;
  royal?: RoyalLobby;
}

export type PlayableFriendDuel = FriendDuel & { side: Faction };

export function friendMatchReady(duel: FriendDuel): duel is PlayableFriendDuel {
  return duel.side !== null && (duel.royal ? duel.royal.started : !!(duel.players.b || duel.result));
}

export type FriendDuelSummary = Pick<FriendDuel, 'id' | 'side' | 'players' | 'result'> & {
  turn: Faction;
  royal?: { started: boolean; yourMove: boolean; waitingForCouncil: boolean };
};

export interface RedditFriendHost {
  signedIn: boolean;
  invite: string | null;
  clearInvite(): void;
  signIn(): void;
  watch(id: string, changed: () => void): () => void;
}

declare global {
  interface Window { crownfallFriendHost?: RedditFriendHost }
}

const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const isFriendId = (id: unknown): id is string => typeof id === 'string' && idPattern.test(id);
export const friendChannel = (id: string) => `crownfall_friend_${id.replaceAll('-', '_')}`;

export function parseFriendInvite(value: unknown): { id: string; token: string } | null {
  if (typeof value !== 'string' || value.length !== 82) return null;
  const [version, id, token, extra] = value.split('.');
  return version === 'crownfall-v1' && isFriendId(id) && /^[a-f0-9]{32}$/.test(token) && extra === undefined ? { id, token } : null;
}

export function friendInviteLink(postId: string, invite: string): string {
  const url = new URL(`https://www.reddit.com/r/_/comments/${postId.slice(3)}/`);
  url.searchParams.set('devvitshare', JSON.stringify({ userData: invite }));
  return url.toString();
}

export function inviteFromInput(value: string): string | null {
  const trimmed = value.trim();
  if (parseFriendInvite(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || !['www.reddit.com', 'reddit.com'].includes(url.hostname)) return null;
    const data: unknown = JSON.parse(url.searchParams.get('devvitshare') ?? 'null')?.userData;
    return typeof data === 'string' && parseFriendInvite(data) ? data : null;
  } catch { return null; }
}
