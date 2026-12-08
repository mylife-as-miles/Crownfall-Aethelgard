/**
 * The online transport: Supabase Realtime, Broadcast and Presence, spoken directly over the browser's WebSocket (no
 * SDK, no dependency). Written against Supabase's documented Realtime protocol (Phoenix channels, version 1.0.0, one
 * JSON object per text frame: `{ topic, event, payload, ref, join_ref }`):
 *
 * - connect to `wss://<project>.supabase.co/realtime/v1/websocket?apikey=<publishable key>&vsn=1.0.0`;
 * - join the room's topic `realtime:crownfall-<code>` with `phx_join` and
 *   `{ config: { broadcast: { self: false, ack: false }, presence: { enabled: true, key: <peer id> }, private: false } }`;
 * - after the join's `phx_reply` (status ok), track this client's presence (`presence` / `track`);
 * - send a heartbeat (`phoenix` / `heartbeat`) every 20 seconds (the protocol asks for one at least every 25);
 * - send each envelope as a broadcast (`broadcast`, payload `{ type: "broadcast", event: "cf", payload: envelope }`);
 * - read `broadcast` (event "cf"), `presence_state` and `presence_diff`;
 * - on `phx_error`, `phx_close`, a `system` error, a missed heartbeat reply or a closed socket: reconnect with
 *   backoff (1, 2, 4, 8, then every 15 seconds) and join again. The session resends what was not acknowledged.
 *
 * Nothing is stored server-side: Broadcast is relayed, Presence lives as long as the socket. docs/online-play.md says
 * what the project needs (Realtime on, public channels or the private-channel policies given there) and what it costs.
 */
import type { Envelope } from "./protocol";
import type { PeerSummary } from "./session";
import { Listeners, type OnlineTransport, type TransportEvent } from "./transport";

export interface SocketLike {
  readyState: number;
  onopen: ((event?: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event?: unknown) => void) | null;
  onerror: ((event?: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface SupabaseTransportOptions {
  /** The project URL (`https://<ref>.supabase.co`), from VITE_CROWNFALL_ONLINE_URL. */
  url: string;
  /** The project's publishable (anon) key, from VITE_CROWNFALL_ONLINE_KEY. Never a secret key. */
  apiKey: string;
  /** A user's access token for private channels (optional; the publishable key is used otherwise). */
  accessToken?: string;
  /** Join the room as a private channel (needs the policies in docs/online-play.md). */
  privateChannel?: boolean;
  socket?: (url: string) => SocketLike;
  setTimeout?: (run: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
  heartbeatMs?: number;
}

/** The broadcast event name every Crownfall envelope travels under. */
export const BROADCAST_EVENT = "cf";
export const TOPIC_PREFIX = "realtime:crownfall-";
const OPEN = 1;
const BACKOFF = [1000, 2000, 4000, 8000, 15000];

/** The socket address for a project URL and key (protocol version 1.0.0). */
export function realtimeSocketUrl(projectUrl: string, apiKey: string): string {
  const base = new URL(projectUrl);
  base.protocol = base.protocol === "http:" ? "ws:" : "wss:";
  base.pathname = `${base.pathname.replace(/\/$/, "")}/realtime/v1/websocket`;
  base.search = "";
  base.searchParams.set("apikey", apiKey);
  base.searchParams.set("vsn", "1.0.0");
  return base.toString();
}

interface Frame { topic: string; event: string; payload: unknown; ref: string | null; join_ref?: string | null }
type Metas = Record<string, { metas?: { name?: unknown; role?: unknown }[] }>;

export function createSupabaseRealtimeTransport(options: SupabaseTransportOptions): OnlineTransport {
  const listeners = new Listeners<TransportEvent>();
  const later = options.setTimeout ?? ((run: () => void, ms: number) => setTimeout(run, ms));
  const cancel = options.clearTimeout ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const heartbeatMs = options.heartbeatMs ?? 20_000; // the protocol asks for one at least every 25 s
  const makeSocket = options.socket ?? ((url: string) => new WebSocket(url) as unknown as SocketLike);
  let socket: SocketLike | null = null;
  let topic = "";
  let self: PeerSummary | null = null;
  let ref = 0;
  let joinRef: string | null = null;
  let joined = false;
  let closing = false;
  let attempt = 0;
  let heartbeat: unknown = null;
  let retry: unknown = null;
  let awaitingBeat: string | null = null;
  const presence = new Map<string, PeerSummary>();
  /** Envelopes sent while not joined wait here (a few: the session resends what matters anyway). */
  let backlog: Envelope[] = [];

  const status = (value: "connecting" | "open" | "reconnecting" | "closed" | "failed", detail?: string) =>
    listeners.emit({ type: "status", status: value, ...(detail ? { detail } : {}) });
  const push = (event: string, payload: unknown, channelTopic = topic): string => {
    const id = String(++ref);
    const frame: Frame = { topic: channelTopic, event, payload, ref: id, join_ref: channelTopic === "phoenix" ? null : joinRef };
    if (socket && socket.readyState === OPEN) socket.send(JSON.stringify(frame));
    return id;
  };
  const publishPeers = () => listeners.emit({ type: "peers", peers: [...presence.values()].filter(peer => peer.id !== self?.id) });
  const readMetas = (key: string, entry: Metas[string] | undefined): PeerSummary | null => {
    const meta = entry?.metas?.[entry.metas.length - 1];
    if (!meta) return null;
    const role = meta.role === "host" || meta.role === "guest" || meta.role === "spectator" ? meta.role : "spectator";
    return { id: key, name: typeof meta.name === "string" ? meta.name.slice(0, 40) : "", role };
  };

  const stopTimers = () => {
    if (heartbeat !== null) { cancel(heartbeat); heartbeat = null; }
    if (retry !== null) { cancel(retry); retry = null; }
  };
  const scheduleHeartbeat = () => {
    heartbeat = later(() => {
      heartbeat = null;
      if (!socket || socket.readyState !== OPEN) return;
      // The last heartbeat was never answered: the connection is dead even if the socket has not noticed.
      if (awaitingBeat !== null) { drop("heartbeat timeout"); return; }
      awaitingBeat = push("heartbeat", {}, "phoenix");
      scheduleHeartbeat();
    }, heartbeatMs);
  };
  const drop = (reason: string) => {
    joined = false; awaitingBeat = null;
    stopTimers();
    const old = socket; socket = null;
    if (old) { old.onopen = old.onmessage = old.onclose = old.onerror = null; try { old.close(); } catch { /* already closed */ } }
    presence.clear(); publishPeers();
    if (closing) return;
    status("reconnecting", reason);
    const wait = BACKOFF[Math.min(attempt, BACKOFF.length - 1)]!;
    attempt++;
    retry = later(() => { retry = null; open(); }, wait);
  };
  const join = () => {
    const payload: Record<string, unknown> = {
      config: { broadcast: { self: false, ack: false }, presence: { enabled: true, key: self!.id }, private: !!options.privateChannel },
    };
    if (options.accessToken) payload.access_token = options.accessToken;
    joinRef = String(ref + 1);
    push("phx_join", payload);
  };
  const onFrame = (raw: unknown) => {
    let frame: Frame;
    try { frame = JSON.parse(String(raw)) as Frame; } catch { return; }
    if (!frame || typeof frame !== "object") return;
    if (frame.topic === "phoenix") { if (frame.event === "phx_reply" && frame.ref === awaitingBeat) awaitingBeat = null; return; }
    if (frame.topic !== topic) return;
    const payload = (frame.payload ?? {}) as Record<string, unknown>;
    switch (frame.event) {
      case "phx_reply": {
        if (frame.ref !== joinRef || joined) return;
        if (payload.status === "ok") {
          joined = true; attempt = 0;
          push("presence", { type: "presence", event: "track", payload: { name: self!.name, role: self!.role } });
          status("open");
          const waiting = backlog; backlog = [];
          for (const envelope of waiting) sendNow(envelope);
        } else {
          const response = payload.response as { reason?: unknown } | string | undefined;
          const reason = typeof response === "string" ? response : typeof response?.reason === "string" ? response.reason : "join refused";
          // A refusal for lack of permission will not change by retrying: say so.
          if (/Unauthorized|permission|denied/i.test(reason)) { closing = true; stopTimers(); status("failed", reason); return; }
          drop(reason);
        }
        return;
      }
      case "broadcast":
        if (payload.event === BROADCAST_EVENT && payload.payload !== undefined) listeners.emit({ type: "message", data: payload.payload });
        return;
      case "presence_state": {
        presence.clear();
        for (const [key, entry] of Object.entries(payload as Metas)) { const peer = readMetas(key, entry); if (peer) presence.set(key, peer); }
        publishPeers();
        return;
      }
      case "presence_diff": {
        const joins = (payload.joins ?? {}) as Metas, leaves = (payload.leaves ?? {}) as Metas;
        for (const key of Object.keys(leaves)) presence.delete(key);
        for (const [key, entry] of Object.entries(joins)) { const peer = readMetas(key, entry); if (peer) presence.set(key, peer); }
        publishPeers();
        return;
      }
      case "system":
        if (payload.status === "error") drop(typeof payload.message === "string" ? payload.message : "channel error");
        return;
      case "phx_error": drop("channel error"); return;
      case "phx_close": if (!closing) drop("channel closed"); return;
      default: return;
    }
  };
  const open = () => {
    if (closing) return;
    status(attempt === 0 ? "connecting" : "reconnecting");
    let next: SocketLike;
    try { next = makeSocket(realtimeSocketUrl(options.url, options.apiKey)); } catch (error) { status("failed", error instanceof Error ? error.message : String(error)); return; }
    socket = next;
    next.onopen = () => { if (socket !== next) return; join(); scheduleHeartbeat(); };
    next.onmessage = (event) => { if (socket === next) onFrame(event.data); };
    next.onclose = () => { if (socket === next) drop("connection closed"); };
    next.onerror = () => { /* onclose follows */ };
  };
  const sendNow = (envelope: Envelope) => { push("broadcast", { type: "broadcast", event: BROADCAST_EVENT, payload: envelope }); };

  return {
    kind: "supabase",
    authority: "peers",
    lossy: true,
    connect(room, peer) {
      if (socket || retry !== null) return;
      self = peer; topic = `${TOPIC_PREFIX}${room}`; closing = false; attempt = 0;
      open();
    },
    send(envelope) {
      if (joined) sendNow(envelope);
      else if (backlog.length < 32) backlog.push(envelope);
    },
    close() {
      if (closing) return;
      closing = true;
      if (joined) push("phx_leave", {});
      stopTimers();
      const old = socket; socket = null; joined = false;
      if (old) { old.onopen = old.onmessage = old.onclose = old.onerror = null; try { old.close(1000, "leave"); } catch { /* already closed */ } }
      presence.clear(); backlog = [];
      status("closed");
    },
    subscribe(listener) { return listeners.add(listener); },
  };
}
