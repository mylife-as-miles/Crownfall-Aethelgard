import { context, createServer, getServerPort, realtime, reddit, redis } from '@devvit/web/server';
import type { UiResponse } from '@devvit/web/shared';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { friendChannel } from '../../../shared/play/friend/duel';
import { createFriendRedisStore } from './friend/redis-store';
import { friendRoutes } from './friend/routes';
import { FriendDuels } from './friend/service';

const app = new Hono();
const duels = new FriendDuels(createFriendRedisStore(redis), async (id, revision) => {
  try { await realtime.send(friendChannel(id), { revision }); }
  catch (error) { console.warn('Saved friend duel notification failed', error); }
});
app.route('/api/friend', friendRoutes(duels, () => context));

app.post('/internal/menu/crownfall-post', async (request) => {
  try {
    const post = await reddit.submitCustomPost({ title: 'Crownfall: Aethelgard' });
    return request.json<UiResponse>({ navigateTo: post.url }, 200);
  } catch (error) {
    console.error('Crownfall post creation failed', error);
    return request.json<UiResponse>({ showToast: 'Could not create the Crownfall post.' }, 400);
  }
});

serve({ fetch: app.fetch, createServer, port: getServerPort() });
