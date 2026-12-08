/**
 * An in-memory stand-in for BroadcastChannel, for tests: channels of the same name hear each other's posts (never
 * their own), and nothing is delivered until the test says so, so a test decides exactly what is lost, repeated or
 * delivered out of order, and when a client drops off the network.
 */
import type { ChannelLike } from "./broadcast-channel-transport";

export interface HubFaults {
  /** Share of deliveries lost (0..1). */
  drop: number;
  /** Share of deliveries delivered twice. */
  duplicate: number;
  /** Deliver each batch in a shuffled order. */
  shuffle: boolean;
}

interface Endpoint extends ChannelLike { name: string; offline: boolean; closed: boolean }

export interface MemoryHub {
  channel(name: string): ChannelLike;
  /** Delivers what is queued (and what that delivery posts, up to `rounds` times). Returns how many were delivered. */
  deliver(rounds?: number): number;
  pending(): number;
  setFaults(faults: Partial<HubFaults>): void;
  /** Takes a channel off the network (it neither sends nor hears) or puts it back. */
  setOffline(channel: ChannelLike, offline: boolean): void;
}

export function createMemoryHub(random: () => number = seeded(7)): MemoryHub {
  const endpoints: Endpoint[] = [];
  let queue: { to: Endpoint; data: string }[] = [];
  let faults: HubFaults = { drop: 0, duplicate: 0, shuffle: false };
  const hub: MemoryHub = {
    channel(name) {
      const endpoint: Endpoint = {
        name, offline: false, closed: false, onmessage: null,
        postMessage(data) {
          if (endpoint.closed) throw new Error("closed");
          if (endpoint.offline) return;
          // A structured clone, as the browser makes: the receiver never shares the sender's objects.
          const copy = JSON.stringify(data);
          for (const other of endpoints) if (other !== endpoint && other.name === name && !other.closed) queue.push({ to: other, data: copy });
        },
        close() { endpoint.closed = true; },
      };
      endpoints.push(endpoint);
      return endpoint;
    },
    deliver(rounds = 50) {
      let delivered = 0;
      for (let round = 0; round < rounds && queue.length; round++) {
        let batch = queue; queue = [];
        if (faults.shuffle) batch = shuffle(batch, random);
        for (const item of batch) {
          if (item.to.closed || item.to.offline) continue;
          if (random() < faults.drop) continue;
          const times = random() < faults.duplicate ? 2 : 1;
          for (let i = 0; i < times; i++) { item.to.onmessage?.({ data: JSON.parse(item.data) }); delivered++; }
        }
      }
      return delivered;
    },
    pending: () => queue.length,
    setFaults(next) { faults = { ...faults, ...next }; },
    setOffline(channel, offline) { (channel as Endpoint).offline = offline; },
  };
  return hub;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

/** A small deterministic generator (mulberry32) for repeatable tests. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
