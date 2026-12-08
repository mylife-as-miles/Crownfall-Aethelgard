import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import test from 'node:test';
import { friendInviteLink, inviteFromInput, type FriendDuel, type RoyalSeat } from '../../shared/play/friend/duel';
import { royalOwnership } from '../../shared/play/friend/royal-ownership';
import { replayUci } from '../../shared/play/online/position';
import { createFriendRedisStore } from '../src/server/friend/redis-store';
import { friendRoutes } from '../src/server/friend/routes';
import { FriendDuels } from '../src/server/friend/service';
import { testFriendRedis } from './friend-redis';

const id = 'da5a0d28-150c-4709-af81-604ea6c48df3';
const postId = 't3_royal';
const match = `/matches/${id}`;
const players = { w1: 't2_whitequeen', w2: 't2_whiteking', b1: 't2_blackqueen', b2: 't2_blackking' };
const seats = Object.keys(players) as RoyalSeat[];
const outsider = 't2_spectator';

function fixture() {
  const store = createFriendRedisStore(testFriendRedis());
  const context = new AsyncLocalStorage<{ userId: string; username: string; postId: string }>();
  let now = 5_000;
  const makeApp = () => friendRoutes(new FriendDuels(store, async () => {}, () => now), () => context.getStore()!);
  let app = makeApp();

  const call = (path: string, userId: string, data?: object) => context.run({ userId, username: userId.slice(3), postId }, async () => {
    const response = await app.request(path, data ? { method: 'POST', body: JSON.stringify(data) } : {});
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return { status: response.status, body: await response.json() };
  });

  const ok = async (path: string, userId: string, data?: object): Promise<FriendDuel> => {
    const response = await call(path, userId, data);
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return response.body;
  };

  const act = (action: string, seat: RoyalSeat, data?: object) => call(match + '/' + action, players[seat], data);
  const doAct = (action: string, seat: RoyalSeat, data?: object) => ok(match + '/' + action, players[seat], data);
  const read = (seat: RoyalSeat) => ok(match, players[seat]);

  async function invite(clockMinutes: 30 | null = null) {
    const created = await ok('/matches', players.w1, { id, mode: 'royal-command', clockMinutes });
    assert.equal(created.side, null);
    assert.ok(created.invite);
    const code = inviteFromInput(friendInviteLink(postId, created.invite));
    assert.equal(code, created.invite);
    return code;
  }

  async function fill(clockMinutes: 30 | null = null) {
    const code = await invite(clockMinutes);
    for (const seat of seats) {
      if (seat !== 'w1') await ok('/join', players[seat], { invite: code });
      await doAct('seat', seat, { seat });
    }
    return code;
  }

  async function elect() {
    for (const seat of seats) await doAct('lead', seat, { seat: seat[0] === 'w' ? 'w1' : 'b2' });
  }

  async function readyAll() {
    for (const seat of seats) await doAct('ready', seat, { seat, ready: true });
  }

  return { store, call, ok, act, doAct, read, invite, fill, elect, readyAll,
    restart: () => { app = makeApp(); },
    advance: (ms: number) => { now += ms; },
  };
}

test('Royal Command seats and lead elections are atomic and saved for each of four players', async () => {
  const { call, ok, act, doAct, invite, elect, restart } = fixture();
  const inviteCode = await invite();
  const corrupted = inviteCode.slice(0, -1) + (inviteCode.endsWith('0') ? '1' : '0');
  assert.equal((await call('/join', outsider, { invite: corrupted })).status, 404);

  for (const seat of ['w2', 'b1', 'b2'] as const) {
    const joined = await ok('/join', players[seat], { invite: inviteCode });
    assert.equal(joined.side, null);
    assert.equal(joined.invite, null);
  }
  assert.equal((await call('/join', outsider, { invite: inviteCode })).status, 409);
  assert.equal((await call(match, outsider)).status, 404);

  const collision = await Promise.all([act('seat', 'w1', { seat: 'w1' }), act('seat', 'w2', { seat: 'w1' })]);
  assert.deepEqual(collision.map(response => response.status).sort(), [200, 409]);
  for (const seat of ['w2', 'w1', 'b1', 'b2'] as const) await doAct('seat', seat, { seat });

  assert.equal((await act('ready', 'w1', { seat: 'w1', ready: true })).status, 409);
  assert.equal((await act('lead', 'w1', { seat: 'b1' })).status, 409);
  await elect();
  await doAct('ready', 'w1', { seat: 'w1', ready: true });
  const changed = await doAct('lead', 'w2', { seat: 'w2' });
  assert.equal(changed.royal?.seats.w1?.ready, false);
  assert.equal(changed.royal?.lead.w, null);
  await doAct('lead', 'w2', { seat: 'w1' });

  for (const seat of seats.slice(0, 2)) {
    assert.equal((await doAct('ready', seat, { seat, ready: true })).royal?.started, false);
  }
  const lastTwo = await Promise.all(seats.slice(2).map(seat => doAct('ready', seat, { seat, ready: true })));
  assert.ok(lastTwo.some(duel => duel.royal?.started));
  assert.equal((await act('seat', 'w2', { seat: null })).status, 409);
  assert.equal((await act('lead', 'w1', { seat: 'w2' })).status, 409);

  restart();
  for (const seat of seats) {
    const saved = await call('/matches', players[seat]);
    assert.deepEqual(saved.body.matches.map((duel: { id: string }) => duel.id), [id]);
    assert.equal(saved.body.matches[0].royal.started, true);
    const resumed = await ok('/join', players[seat], { invite: inviteCode });
    assert.equal(resumed.royal?.seat, seat);
    assert.equal(resumed.royal?.clock, null);
    assert.equal(resumed.royal?.ownedSquares.length, 8);
  }
  assert.deepEqual((await call('/matches', outsider)).body.matches, []);
});

test('the team privately agrees on a legal move and only its owner can execute it once', async () => {
  const { call, act, doAct, fill, elect, readyAll, read, restart } = fixture();
  await fill();
  await elect();
  await readyAll();

  const firstMove = { ply: 0, uci: 'e2e4' };
  assert.equal((await act('move', 'w2', firstMove)).status, 409);
  assert.equal((await act('suggest', 'w2', { ply: 0, uci: 'e2e5' })).status, 400);
  assert.equal((await act('suggest', 'b1', firstMove)).status, 409);
  const suggested = await doAct('suggest', 'w1', firstMove);
  assert.deepEqual(suggested.royal?.council?.proposals, [{ by: 'w1', uci: 'e2e4', owner: 'w2' }]);
  assert.equal((await read('b2')).royal?.council, null);
  assert.equal((await act('council', 'w1', firstMove)).status, 409);
  assert.equal((await act('council', 'w1', { ...firstMove, tieBreak: true })).status, 409);

  await doAct('suggest', 'w2', { ply: 0, uci: 'd2d4' });
  assert.equal((await act('council', 'w2', { ply: 0, uci: 'd2d4', tieBreak: true })).status, 409);
  restart();
  const decision = await doAct('council', 'w1', { ...firstMove, tieBreak: true });
  assert.equal(decision.royal?.council?.decision?.owner, 'w2');
  assert.equal((await act('suggest', 'w2', { ply: 0, uci: 'g1f3' })).status, 409);
  assert.equal((await act('move', 'w1', firstMove)).status, 409);
  assert.equal((await act('move', 'w2', { ply: 0, uci: 'd2d4' })).status, 409);
  assert.equal((await call('/matches', players.w2)).body.matches[0].royal.yourMove, true);
  assert.equal((await call('/matches', players.b2)).body.matches[0].royal.yourMove, false);

  const commits = await Promise.all([0, 1].map(() => doAct('move', 'w2', firstMove)));
  assert.deepEqual(commits.map(duel => duel.moves), [['e2e4'], ['e2e4']]);
  assert.equal(commits[0].revision, commits[1].revision);
  assert.equal((await act('move', 'w1', firstMove)).status, 409);
  assert.equal((await read('b2')).royal?.council?.proposals.length, 0);
  assert.equal((await read('w2')).royal?.council, null);

  const reply = { ply: 1, uci: 'e7e5' };
  await doAct('suggest', 'b1', reply);
  assert.equal((await doAct('suggest', 'b2', reply)).royal?.council?.decision?.owner, 'b2');
  await doAct('move', 'b2', reply);
  const across = { ply: 2, uci: 'f1c4' };
  await doAct('suggest', 'w2', across);
  await doAct('council', 'w1', across);
  await doAct('move', 'w2', across);

  restart();
  const whiteKing = await read('w2');
  assert.deepEqual(whiteKing.moves, ['e2e4', 'e7e5', 'f1c4']);
  assert.ok(whiteKing.royal?.ownedSquares.includes('c4'));
  assert.ok(!whiteKing.royal?.ownedSquares.includes('f1'));
  assert.ok(!(await read('w1')).royal?.ownedSquares.includes('c4'));
});

test('checkmate finishes Royal Command for both players on each side', async () => {
  const { doAct, read, fill, elect, readyAll } = fixture();
  await fill();
  await elect();
  await readyAll();
  for (const [ply, uci] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
    const data = { ply, uci };
    await doAct('suggest', ply % 2 ? 'b1' : 'w1', data);
    const approved = await doAct('council', ply % 2 ? 'b2' : 'w2', data);
    const owner = approved.royal?.council?.decision?.owner;
    assert.ok(owner);
    await doAct('move', owner, data);
  }
  for (const seat of seats) assert.deepEqual((await read(seat)).result, { winner: 'b', reason: 'checkmate' });
});

test('the team clock starts after ready-up and charges elapsed time through reloads and retries', async () => {
  const { call, act, doAct, read, fill, elect, readyAll, store, advance, restart } = fixture();
  assert.equal((await call('/matches', players.w1, { id, mode: 'royal-command', clockMinutes: 10 })).status, 400);
  await fill(30);
  advance(60_000);
  const lobby = await read('w1');
  assert.deepEqual(lobby.royal?.clock?.remainingMs, { w: 1_800_000, b: 1_800_000 });
  assert.equal(lobby.royal?.clock?.turnSince, null);
  await elect();
  await readyAll();
  const start = await read('w1');
  assert.equal(start.royal?.clock?.turnSince, start.royal?.clock?.serverNow);

  advance(42_000);
  assert.deepEqual((await read('w2')).royal?.clock?.remainingMs, { w: 1_758_000, b: 1_800_000 });
  const data = { ply: 0, uci: 'd2d4' };
  await doAct('suggest', 'w1', data);
  await doAct('council', 'w2', data);
  advance(8_000);
  const played = await doAct('move', 'w1', data);
  assert.deepEqual(played.royal?.clock?.remainingMs, { w: 1_750_000, b: 1_800_000 });

  restart();
  advance(20_000);
  const retry = await doAct('move', 'w1', data);
  assert.equal(retry.revision, played.revision);
  assert.deepEqual(retry.royal?.clock?.remainingMs, { w: 1_750_000, b: 1_780_000 });
  advance(1_780_000);
  const [finished, lateMove] = await Promise.all([read('w2'), act('move', 'b2', { ply: 1, uci: 'e7e5' })]);
  assert.ok(lateMove.status === 200 || lateMove.status === 409);
  assert.deepEqual(finished.result, { winner: 'w', reason: 'timeout' });
  assert.deepEqual((await read('b2')).moves, ['d2d4']);
  assert.equal(finished.royal?.clock?.turnSince, null);
  assert.deepEqual(finished.royal?.clock?.remainingMs, { w: 1_750_000, b: 0 });
  assert.deepEqual((await store.read(id))?.result, finished.result);
});

test('ownership follows castling pieces and promoted pawns, and removes en passant victims', () => {
  const ownedAfter = (moves: string) => {
    const { illegalAt, chess } = replayUci(moves.split(' '));
    assert.equal(illegalAt, -1, moves);
    return royalOwnership(chess.history({ verbose: true }));
  };
  const castled = ownedAfter('d2d4 d7d5 c1f4 c8f5 b1c3 b8c6 d1d2 d8d7 e1c1');
  assert.equal(castled.get('c1'), 'w2');
  assert.equal(castled.get('d1'), 'w1');
  assert.equal(castled.get('a1'), undefined);
  assert.equal(castled.get('e1'), undefined);

  const passed = ownedAfter('e2e4 a7a6 e4e5 d7d5 e5d6');
  assert.equal(passed.get('d6'), 'w2');
  assert.equal(passed.get('d5'), undefined);

  const promoted = ownedAfter('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8n');
  assert.equal(promoted.get('a8'), 'w1');
  assert.equal(promoted.get('b7'), undefined);
});
