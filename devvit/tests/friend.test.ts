import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import test from 'node:test';
import { friendChannel, friendInviteLink, inviteFromInput } from '../../shared/play/friend/duel';
import { createFriendRedisStore } from '../src/server/friend/redis-store';
import { friendRoutes } from '../src/server/friend/routes';
import { FriendDuels } from '../src/server/friend/service';
import { testFriendRedis } from './friend-redis';

const id = '252a4a50-ef87-4320-8552-67891bbde99f';
const postId = 't3_example';
const hostId = 't2_host';
const guestId = 't2_guest';
const outsiderId = 't2_outsider';

test('an invite and its account-scoped duel survive reloads, retries and concurrent requests', async () => {
  const redis = testFriendRedis();
  const context = new AsyncLocalStorage<{ userId?: string; username?: string; postId: string }>();
  const committed: number[] = [];
  const makeApp = () => friendRoutes(new FriendDuels(createFriendRedisStore(redis), async (_id, revision) => {
    assert.match(friendChannel(_id), /^[a-zA-Z0-9_]+$/);
    committed.push(revision);
  }), () => context.getStore()!);
  let app = makeApp();
  const call = async (path: string, userId?: string, data?: object) => context.run({ userId, username: userId?.slice(3), postId }, async () => {
    const res = await app.request(path, data ? { method: 'POST', body: JSON.stringify(data) } : {});
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    return { status: res.status, body: await res.json() };
  });

  assert.equal((await call('/matches')).status, 403);
  const created = await call('/matches', hostId, { id, userId: outsiderId });
  assert.equal(created.status, 200);
  assert.equal(created.body.players.w, 'host');
  const invite = inviteFromInput(friendInviteLink(postId, created.body.invite));
  assert.equal(invite, created.body.invite);
  assert.equal((await call('/matches', hostId, { id })).body.invite, invite);
  assert.equal((await call(`/matches/${id}`, outsiderId)).status, 404);
  assert.equal((await call('/join', outsiderId, { invite: `${invite!.slice(0, -32)}${'0'.repeat(32)}` })).status, 404);
  assert.equal((await call(`/matches/${id}/move`, hostId, { ply: 0, uci: 'e2e4' })).status, 409);

  const [guest, outsider] = await Promise.all([call('/join', guestId, { invite }), call('/join', outsiderId, { invite })]);
  assert.equal(guest.status, 200);
  assert.equal(guest.body.side, 'b');
  assert.equal(guest.body.invite, null);
  assert.equal(outsider.status, 409);
  assert.equal((await call('/join', guestId, { invite })).status, 200);

  const move = (userId: string, ply: number, uci: string) => call(`/matches/${id}/move`, userId, { ply, uci });
  assert.equal((await move(guestId, 0, 'e2e4')).status, 409);
  assert.equal((await move(hostId, 0, 'e2e5')).status, 400);
  const concurrent = await Promise.all([move(hostId, 0, 'f2f3'), move(hostId, 0, 'd2d4')]);
  assert.deepEqual(concurrent.map(response => response.status), [200, 409]);
  assert.equal((await move(hostId, 0, 'f2f3')).status, 200);
  assert.deepEqual((await call(`/matches/${id}`, guestId)).body.moves, ['f2f3']);

  app = makeApp();
  assert.deepEqual((await call('/matches', guestId)).body.matches.map((duel: { id: string }) => duel.id), [id]);
  assert.equal((await call('/matches', outsiderId)).body.matches.length, 0);
  assert.equal((await move(guestId, 1, 'e7e5')).status, 200);
  assert.equal((await move(hostId, 2, 'g2g4')).status, 200);
  const mate = await move(guestId, 3, 'd8h4');
  assert.deepEqual(mate.body.result, { winner: 'b', reason: 'checkmate' });
  assert.equal((await move(hostId, 4, 'h2h3')).status, 409);
  assert.deepEqual((await call(`/matches/${id}`, hostId)).body.result, mate.body.result);
  assert.deepEqual(committed, [1, 2, 3, 4, 5, 6]);
});
