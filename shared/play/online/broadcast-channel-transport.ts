/**
 * The local transport: BroadcastChannel, which reaches every tab and window of this browser on the same origin. Two
 * tabs on one machine can play each other through it (the development menu offers it, and the two-tab check uses it),
 * and the tests run two or more sessions through an in-memory stand-in (memory-hub.ts) that can lose, repeat and
 * reorder messages.
 *
 * BroadcastChannel has no presence of its own, so each client posts a heartbeat every second, any message counts as
 * one too, and a peer not heard for ten seconds has gone (a tab closed without saying goodbye, a laptop asleep). The
 * window is wide because a tab busy drawing a battlefield can hold its timers for seconds.
 */
import type { Envelope } from "./protocol";
import type { PeerSummary } from "./session";
import { Listeners, type OnlineTransport, type TransportEvent } from "./transport";

export interface ChannelLike {
  postMessage(data: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
}

export interface BroadcastChannelTransportOptions {
  /** Makes the channel (the browser's BroadcastChannel by default). */
  channel?: (name: string) => ChannelLike;
  now?: () => number;
  /** Runs `beat` every `beatMs` (setInterval by default). Return a cancel function. */
  schedule?: (run: () => void, everyMs: number) => () => void;
  beatMs?: number;
  timeoutMs?: number;
}

type Frame =
  | { t: "msg"; data: Envelope }
  | { t: "beat"; peer: PeerSummary }
  | { t: "leave"; id: string };

export const CHANNEL_PREFIX = "crownfall-online:";

export function createBroadcastChannelTransport(options: BroadcastChannelTransportOptions = {}): OnlineTransport & { beat(): void } {
  const listeners = new Listeners<TransportEvent>();
  const now = options.now ?? (() => Date.now());
  const beatMs = options.beatMs ?? 1000, timeoutMs = options.timeoutMs ?? 10_000;
  const schedule = options.schedule ?? ((run, everyMs) => { const id = setInterval(run, everyMs); return () => clearInterval(id); });
  let channel: ChannelLike | null = null;
  let self: PeerSummary | null = null;
  let cancel: (() => void) | null = null;
  const seen = new Map<string, { peer: PeerSummary; at: number }>();
  let shown = "";

  const publishPeers = () => {
    const t = now();
    for (const [id, entry] of seen) if (t - entry.at > timeoutMs) seen.delete(id);
    const peers = [...seen.values()].map(entry => entry.peer).sort((a, b) => a.id.localeCompare(b.id));
    const key = peers.map(peer => `${peer.id}:${peer.role}:${peer.name}`).join("|");
    if (key === shown) return;
    shown = key;
    listeners.emit({ type: "peers", peers });
  };
  const post = (frame: Frame) => { try { channel?.postMessage(frame); } catch { /* the channel closed under us */ } };
  const beat = () => {
    if (!self) return;
    post({ t: "beat", peer: self });
    publishPeers();
  };

  return {
    kind: "local",
    authority: "peers",
    lossy: true,
    connect(room, peer) {
      if (channel) return;
      self = peer;
      listeners.emit({ type: "status", status: "connecting" });
      const make = options.channel ?? ((name: string) => new BroadcastChannel(name) as unknown as ChannelLike);
      channel = make(`${CHANNEL_PREFIX}${room}`);
      channel.onmessage = (event) => {
        const frame = event.data as Frame | null;
        if (!frame || typeof frame !== "object") return;
        if (frame.t === "msg") {
          // A message is a sign of life too.
          const sender = (frame.data as { from?: unknown } | null)?.from;
          const known = typeof sender === "string" ? seen.get(sender) : undefined;
          if (known) known.at = now();
          listeners.emit({ type: "message", data: frame.data });
        }
        else if (frame.t === "beat" && frame.peer && typeof frame.peer.id === "string" && frame.peer.id !== self?.id) {
          const fresh = !seen.has(frame.peer.id);
          seen.set(frame.peer.id, { peer: { id: frame.peer.id, name: String(frame.peer.name ?? "").slice(0, 40), role: frame.peer.role }, at: now() });
          // A newcomer hears this client at once rather than a second later.
          if (fresh) beat();
          publishPeers();
        } else if (frame.t === "leave" && typeof frame.id === "string") { seen.delete(frame.id); publishPeers(); }
      };
      cancel = schedule(beat, beatMs);
      listeners.emit({ type: "status", status: "open" });
      beat();
    },
    send(envelope) { post({ t: "msg", data: envelope }); },
    close() {
      if (!channel) return;
      if (self) post({ t: "leave", id: self.id });
      cancel?.(); cancel = null;
      channel.onmessage = null; channel.close(); channel = null;
      seen.clear(); shown = "";
      listeners.emit({ type: "status", status: "closed" });
    },
    subscribe(listener) { return listeners.add(listener); },
    beat,
  };
}
