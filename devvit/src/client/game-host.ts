import { connectRealtime, context, disconnectRealtime, navigateToPost, showLoginPrompt } from '@devvit/web/client';
import { friendChannel, type RedditFriendHost } from '../../../shared/play/friend/duel';
import { clearRedditFriendInvite, redditFriendInvite } from './friend-invite';

const postId = context?.postId;
if (postId) Object.assign(window, { crownfallDiscussGambit: () => navigateToPost(postId) });
if (context) {
  const host: RedditFriendHost = {
    signedIn: !!context.userId,
    invite: redditFriendInvite(),
    clearInvite() { host.invite = null; clearRedditFriendInvite(); },
    signIn: showLoginPrompt,
    watch(id, changed) {
      const channel = friendChannel(id);
      connectRealtime({ channel, onConnect: changed, onDisconnect: changed, onMessage: changed });
      return () => disconnectRealtime(channel);
    },
  };
  window.crownfallFriendHost = host;
}
