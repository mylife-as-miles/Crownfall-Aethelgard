import type { RedisClient } from '@devvit/web/server';
import { FriendError, type FriendStore, type SavedFriendDuel } from './service';

const duelKey = (id: string) => `friend:v1:duel:${id}`;
const userKey = (id: string) => `friend:v1:user:${id}`;

function decode(raw: string | undefined | null): SavedFriendDuel | null {
  if (!raw) return null;
  const duel = JSON.parse(raw) as SavedFriendDuel;
  if (duel.version !== 1) throw new Error('Unsupported friend duel version.');
  return duel;
}

type FriendRedis = Pick<RedisClient, 'get' | 'mGet' | 'zRange'> & {
  watch(key: string): Promise<{
    multi(): Promise<void>;
    set(key: string, value: string): Promise<unknown>;
    zAdd(key: string, entry: { member: string; score: number }): Promise<unknown>;
    exec(): Promise<unknown[]>;
    discard(): Promise<void>;
    unwatch(): Promise<unknown>;
  }>;
};

export function createFriendRedisStore(redis: FriendRedis): FriendStore {
  return {
    async read(id) { return decode(await redis.get(duelKey(id))); },

    async change(id, update) {
      const key = duelKey(id);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const txn = await redis.watch(key);
        let completed = false;
        try {
          const before = decode(await redis.get(key));
          const duel = update(before);
          if (duel === before) return { duel, changed: false };
          await txn.multi();
          await txn.set(key, JSON.stringify(duel));
          const member = { member: id, score: duel.updatedAt };
          await txn.zAdd(userKey(duel.players.w.id), member);
          if (duel.players.b) await txn.zAdd(userKey(duel.players.b.id), member);
          const committed = await txn.exec();
          completed = true;
          if (committed.length > 0 && committed[0] !== null) return { duel, changed: true };
        } finally {
          if (!completed) await txn.discard().catch(() => txn.unwatch().catch(() => {}));
        }
      }
      throw new FriendError(503, 'The duel is updating. Try again in a moment.');
    },

    async list(userId, offset, count) {
      const ids = await redis.zRange(userKey(userId), offset, offset + count - 1, { by: 'rank', reverse: true });
      if (!ids.length) return [];
      const rows = await redis.mGet(ids.map(({ member }) => duelKey(member)));
      return rows.map(decode).filter(duel => duel !== null);
    },
  };
}
