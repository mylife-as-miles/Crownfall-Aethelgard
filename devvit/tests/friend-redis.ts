/** Emulates the watched-key commit used by the Devvit Redis adapter. */
export function testFriendRedis() {
  const values = new Map<string, string>();
  const scores = new Map<string, Map<string, number>>();
  return {
    async get(key: string) { return values.get(key); },
    async mGet(keys: string[]) { return keys.map(key => values.get(key) ?? null); },
    async zRange(key: string, start: number | string, end: number | string) {
      return [...(scores.get(key)?.entries() ?? [])].sort((a, b) => b[1] - a[1]).slice(+start, +end + 1)
        .map(([member, score]) => ({ member, score }));
    },
    async watch(key: string) {
      const current = values.get(key);
      const commands: (() => unknown)[] = [];
      return {
        async multi() {},
        async set(k: string, value: string) { commands.push(() => { values.set(k, value); return 'OK'; }); },
        async zAdd(k: string, { member, score }: { member: string; score: number }) {
          commands.push(() => {
            const index = scores.get(k) ?? new Map<string, number>();
            index.set(member, score);
            scores.set(k, index);
            return 1;
          });
        },
        async exec() { return values.get(key) === current ? commands.map(run => run()) : []; },
        async discard() {},
        async unwatch() {},
      };
    },
  };
}
