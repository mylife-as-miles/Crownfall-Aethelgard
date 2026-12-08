import { Hono } from 'hono';
import { isFriendId } from '../../../../shared/play/friend/duel';
import { FriendDuels, FriendError, type FriendPlayer } from './service';

interface FriendRequestContext { userId?: string; username?: string; postId?: string }

export function friendRoutes(service: FriendDuels, identity: () => FriendRequestContext) {
  const app = new Hono();
  const player = (): FriendPlayer => {
    const { userId, username } = identity();
    if (!userId) throw new FriendError(403, 'Sign in to Reddit to play with a friend.');
    return { id: userId, name: username || 'Reddit player' };
  };

  app.use('*', async (c, next) => { c.header('Cache-Control', 'no-store'); await next(); });
  app.onError((error, c) => {
    if (error instanceof FriendError) return c.json({ error: error.message }, error.status);
    console.error('Friend duel request failed', error);
    return c.json({ error: 'The duel service is temporarily unavailable.' }, 503);
  });
  app.get('/matches', async c => {
    const user = player();
    const offset = Number(c.req.query('offset') ?? '0');
    if (!Number.isSafeInteger(offset) || offset < 0) throw new FriendError(400, 'Invalid saved match page.');
    return c.json(await service.list(user.id, offset));
  });
  app.get('/matches/:id', async c => c.json(await service.read(validId(c.req.param('id')), player().id)));
  app.post('/matches', async c => {
    const user = player();
    const post = identity().postId;
    if (!post || !/^t3_[a-z0-9]+$/i.test(post)) throw new FriendError(400, 'Open a Crownfall Reddit post to create an invite.');
    const body = await objectBody(c.req);
    return c.json(await service.create(body.id, post, user, body.mode, body.clockMinutes));
  });
  app.post('/join', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.join(body.invite, user));
  });
  app.post('/matches/:id/seat', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.selectSeat(validId(c.req.param('id')), user.id, body.seat));
  });
  app.post('/matches/:id/lead', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.selectLead(validId(c.req.param('id')), user.id, body.seat));
  });
  app.post('/matches/:id/ready', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.ready(validId(c.req.param('id')), user.id, body.seat, body.ready));
  });
  app.post('/matches/:id/suggest', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.suggest(validId(c.req.param('id')), user.id, body.ply, body.uci));
  });
  app.post('/matches/:id/council', async c => {
    const user = player();
    const body = await objectBody(c.req);
    return c.json(await service.approve(validId(c.req.param('id')), user.id, body.ply, body.uci, body.tieBreak));
  });
  app.post('/matches/:id/move', async c => {
    const user = player();
    const id = validId(c.req.param('id'));
    const body = await objectBody(c.req);
    return c.json(await service.move(id, user.id, body.ply, body.uci));
  });
  app.post('/matches/:id/resign', async c => c.json(await service.resign(validId(c.req.param('id')), player().id)));
  return app;
}

function validId(id: string): string {
  if (!isFriendId(id)) throw new FriendError(404, 'Duel not found.');
  return id;
}

async function objectBody(request: { json(): Promise<unknown> }): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new FriendError(400, 'Invalid duel request.');
  return body as Record<string, unknown>;
}
