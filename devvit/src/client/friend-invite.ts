import { context, getShareData } from '@devvit/web/client';
import { parseFriendInvite } from '../../../shared/play/friend/duel';

const inviteKey = `crownfall.pending-friend.${context?.postId ?? ''}`;

export function redditFriendInvite(): string | null {
  const shared = context ? getShareData() : undefined;
  if (shared && parseFriendInvite(shared)) {
    try { sessionStorage.setItem(inviteKey, shared); } catch { /* The deep link is also available from the Reddit host. */ }
    return shared;
  }
  try {
    const pending = sessionStorage.getItem(inviteKey);
    return pending && parseFriendInvite(pending) ? pending : null;
  } catch { return null; }
}

export function clearRedditFriendInvite(): void {
  try { sessionStorage.removeItem(inviteKey); } catch { /* Storage can be disabled inside the webview. */ }
}
