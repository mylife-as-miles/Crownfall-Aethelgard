import assert from "node:assert/strict";
import test from "node:test";
import { createSupabaseRealtimeTransport, realtimeSocketUrl, type SocketLike } from "./supabase-realtime-transport";
import type { TransportEvent } from "./transport";
import { PROTOCOL_VERSION, type Envelope } from "./protocol";

/** A stand-in for the browser's WebSocket that records frames and lets the test speak for the server. */
class FakeSocket implements SocketLike {
  static made: FakeSocket[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  closed = false;
  onopen: ((event?: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event?: unknown) => void) | null = null;
  onerror: ((event?: unknown) => void) | null = null;
  constructor(readonly url: string) { FakeSocket.made.push(this); }
  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.closed = true; this.readyState = 3; }
  open() { this.readyState = 1; this.onopen?.(); }
  serverSays(frame: unknown) { this.onmessage?.({ data: JSON.stringify(frame) }); }
  drop() { this.readyState = 3; this.onclose?.(); }
  last(event: string) { return [...this.sent].reverse().find(frame => frame.event === event) as Record<string, any> | undefined; }
}

function setup() {
  FakeSocket.made = [];
  const timers: { run: () => void; ms: number; id: number }[] = [];
  let nextId = 0;
  const events: TransportEvent[] = [];
  const transport = createSupabaseRealtimeTransport({
    url: "https://abcdefgh.supabase.co", apiKey: "sb_publishable_test",
    socket: (url) => new FakeSocket(url),
    setTimeout: (run, ms) => { const id = ++nextId; timers.push({ run, ms, id }); return id; },
    clearTimeout: (id) => { const index = timers.findIndex(timer => timer.id === id); if (index >= 0) timers.splice(index, 1); },
  });
  transport.subscribe(e => events.push(e));
  const fire = (ms: number) => { const timer = timers.find(t => t.ms === ms); assert.ok(timer, `a ${ms} ms timer is waiting`); timers.splice(timers.indexOf(timer), 1); timer.run(); };
  return { transport, events, timers, fire };
}

const envelope: Envelope = { v: PROTOCOL_VERSION, room: "KXRTW", from: "phosthost", n: 1, body: { kind: "ready", game: 1 } };
const statuses = (events: TransportEvent[]) => events.filter(e => e.type === "status").map(e => (e as { status: string }).status);

test("the socket address is the project's realtime endpoint with the publishable key and protocol 1.0.0", () => {
  assert.equal(realtimeSocketUrl("https://abcdefgh.supabase.co", "sb_publishable_x"), "wss://abcdefgh.supabase.co/realtime/v1/websocket?apikey=sb_publishable_x&vsn=1.0.0");
  assert.equal(realtimeSocketUrl("http://localhost:54321/", "k"), "ws://localhost:54321/realtime/v1/websocket?apikey=k&vsn=1.0.0");
});

test("joining: phx_join with broadcast and presence config, then presence is tracked once the join is answered", () => {
  const { transport, events } = setup();
  transport.connect("KXRTW", { id: "phosthost", name: "Aldric", role: "host" });
  const socket = FakeSocket.made[0]!;
  assert.match(socket.url, /^wss:\/\/abcdefgh\.supabase\.co\/realtime\/v1\/websocket\?apikey=sb_publishable_test&vsn=1\.0\.0$/);
  // Sent before the join: held, then delivered.
  transport.send(envelope);
  socket.open();
  const join = socket.sent[0] as Record<string, any>;
  assert.equal(join.topic, "realtime:crownfall-KXRTW");
  assert.equal(join.event, "phx_join");
  assert.deepEqual(join.payload, { config: { broadcast: { self: false, ack: false }, presence: { enabled: true, key: "phosthost" }, private: false } });
  assert.equal(join.ref, join.join_ref, "the join's ref is the channel's join_ref");
  assert.equal(socket.sent.length, 1, "nothing else before the join is answered");
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "ok", response: { postgres_changes: [] } }, ref: join.ref, join_ref: join.ref });
  const track = socket.last("presence")!;
  assert.deepEqual(track.payload, { type: "presence", event: "track", payload: { name: "Aldric", role: "host" } });
  const broadcast = socket.last("broadcast")!;
  assert.deepEqual(broadcast.payload, { type: "broadcast", event: "cf", payload: envelope }, "the held envelope went out as a broadcast");
  assert.equal(broadcast.topic, "realtime:crownfall-KXRTW");
  assert.equal(broadcast.join_ref, join.ref);
  assert.deepEqual(statuses(events), ["connecting", "open"]);
});

test("broadcasts and presence from the server reach the session", () => {
  const { transport, events } = setup();
  transport.connect("KXRTW", { id: "pguest", name: "Brenna", role: "guest" });
  const socket = FakeSocket.made[0]!;
  socket.open();
  const join = socket.sent[0] as Record<string, any>;
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "ok", response: {} }, ref: join.ref });
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "broadcast", payload: { event: "cf", type: "broadcast", payload: envelope }, ref: null });
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "broadcast", payload: { event: "someone-else", type: "broadcast", payload: { x: 1 } }, ref: null });
  socket.serverSays({ topic: "realtime:other", event: "broadcast", payload: { event: "cf", type: "broadcast", payload: { x: 2 } }, ref: null });
  const messages = events.filter(e => e.type === "message");
  assert.deepEqual(messages, [{ type: "message", data: envelope }], "only Crownfall envelopes on this room's topic");
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "presence_state", payload: {
    pguest: { metas: [{ phx_ref: "a", name: "Brenna", role: "guest" }] },
    phosthost: { metas: [{ phx_ref: "b", name: "Aldric", role: "host" }] },
  }, ref: null });
  const peers = () => (events.filter(e => e.type === "peers").at(-1) as Extract<TransportEvent, { type: "peers" }>).peers;
  assert.deepEqual(peers(), [{ id: "phosthost", name: "Aldric", role: "host" }], "this client is left out of its own list");
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "presence_diff", payload: { joins: { pwatch: { metas: [{ phx_ref: "c", name: "Dara", role: "spectator" }] } }, leaves: { phosthost: { metas: [{ phx_ref: "b" }] } } }, ref: null });
  assert.deepEqual(peers(), [{ id: "pwatch", name: "Dara", role: "spectator" }]);
});

test("heartbeats every 20 seconds; an unanswered one, a channel error or a closed socket reconnects with backoff and joins again", () => {
  const { transport, events, fire } = setup();
  transport.connect("KXRTW", { id: "phosthost", name: "Aldric", role: "host" });
  let socket = FakeSocket.made[0]!;
  socket.open();
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "ok", response: {} }, ref: (socket.sent[0] as any).ref });
  fire(20_000);
  const beat = socket.last("heartbeat")!;
  assert.deepEqual({ topic: beat.topic, payload: beat.payload, join_ref: beat.join_ref }, { topic: "phoenix", payload: {}, join_ref: null });
  socket.serverSays({ topic: "phoenix", event: "phx_reply", payload: { status: "ok", response: {} }, ref: beat.ref });
  fire(20_000);
  // This one goes unanswered: the next beat finds the connection dead.
  fire(20_000);
  assert.ok(socket.closed);
  assert.deepEqual(statuses(events).slice(-1), ["reconnecting"]);
  fire(1000);
  socket = FakeSocket.made[1]!;
  socket.open();
  assert.equal((socket.sent[0] as any).event, "phx_join", "joined again");
  // The join is not answered; the socket closes: the next try waits longer.
  socket.drop();
  fire(2000);
  socket = FakeSocket.made[2]!;
  socket.open();
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "ok", response: {} }, ref: (socket.sent[0] as any).ref });
  assert.deepEqual(statuses(events).slice(-1), ["open"]);
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_error", payload: {}, ref: null });
  assert.deepEqual(statuses(events).slice(-1), ["reconnecting"]);
  fire(1000);
  assert.equal(FakeSocket.made.length, 4, "the backoff started over after a good join");
  transport.close();
  assert.deepEqual(statuses(events).slice(-1), ["closed"]);
});

test("a join refused for lack of permission is reported, not retried", () => {
  const { transport, events, timers } = setup();
  transport.connect("KXRTW", { id: "phosthost", name: "Aldric", role: "host" });
  const socket = FakeSocket.made[0]!;
  socket.open();
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "error", response: { reason: "Unauthorized: You do not have permissions to read from this Channel topic" } }, ref: (socket.sent[0] as any).ref });
  const last = events.filter(e => e.type === "status").at(-1) as Extract<TransportEvent, { type: "status" }>;
  assert.equal(last.status, "failed");
  assert.match(last.detail ?? "", /Unauthorized/);
  assert.equal(timers.length, 0, "no retry is scheduled");
});

test("leaving sends phx_leave and closes the socket", () => {
  const { transport } = setup();
  transport.connect("KXRTW", { id: "phosthost", name: "Aldric", role: "host" });
  const socket = FakeSocket.made[0]!;
  socket.open();
  socket.serverSays({ topic: "realtime:crownfall-KXRTW", event: "phx_reply", payload: { status: "ok", response: {} }, ref: (socket.sent[0] as any).ref });
  transport.close();
  assert.ok(socket.last("phx_leave"));
  assert.ok(socket.closed);
});
