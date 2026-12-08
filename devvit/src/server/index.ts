import { createServer, getServerPort, reddit } from '@devvit/web/server';
import type { UiResponse } from '@devvit/web/shared';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';

const app = new Hono();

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
