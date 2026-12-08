import { context, navigateToPost } from '@devvit/web/client';

const postId = context?.postId;
if (postId) Object.assign(window, { crownfallDiscussGambit: () => navigateToPost(postId) });
