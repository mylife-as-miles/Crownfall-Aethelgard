import type { Faction, GameResult } from '../../../web/src/core/types';

export interface FriendDuel {
  id: string;
  postId: string;
  revision: number;
  seed: number;
  side: Faction;
  players: { w: string; b: string | null };
  moves: string[];
  result: GameResult | null;
  invite: string | null;
}

export type FriendDuelSummary = Pick<FriendDuel, 'id' | 'side' | 'players' | 'result'> & { turn: Faction };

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
