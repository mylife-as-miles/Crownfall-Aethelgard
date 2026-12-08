import assert from "node:assert/strict";
import test from "node:test";
import { createRoomCode, isRoomCode, normalizeRoomCode, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, spacedRoomCode } from "./room-code";
import { createPeerId, decodeEnvelope, isBody, PROTOCOL_VERSION } from "./protocol";
import { parseUci, toUci } from "./position";
import { readOnlineConfig } from "./config";
import { createBroadcastChannelTransport } from "./broadcast-channel-transport";
import { createMemoryHub, seeded } from "./memory-hub";
import type { TransportEvent } from "./transport";
import { TERMS } from "./testing";

test("room codes are five letters from an alphabet with no vowels and no look-alikes", () => {
  assert.equal(ROOM_CODE_ALPHABET.length, 13);
  for (const letter of "AEIOUBDGLQSVZ0123456789") assert.ok(!ROOM_CODE_ALPHABET.includes(letter), `${letter} is left out`);
  const random = seeded(3);
  const codes = new Set<string>();
  for (let i = 0; i < 500; i++) { const code = createRoomCode(random); assert.ok(isRoomCode(code), code); codes.add(code); }
  assert.ok(codes.size > 490, "codes rarely repeat");
  assert.equal(createRoomCode(() => 0.999999), "YYYYY");
  assert.equal(createRoomCode(() => 0), "CCCCC");
  assert.equal(ROOM_CODE_LENGTH, 5);
});

test("a typed code is read forgivingly", () => {
  assert.equal(normalizeRoomCode(" kx-rt w "), "KXRTW");
  assert.equal(normalizeRoomCode("kxrtwyyy"), "KXRTW", "cut at five");
  assert.equal(normalizeRoomCode("KA0XR"), "KXR", "letters a code cannot hold are dropped");
  assert.equal(spacedRoomCode("KXRTW"), "K X R T W");
  assert.equal(isRoomCode("KXRT"), false);
  assert.equal(isRoomCode("KXRTA"), false);
});

test("moves are UCI", () => {
  assert.deepEqual(parseUci("e2e4"), { from: "e2", to: "e4" });
  assert.deepEqual(parseUci("e7e8q"), { from: "e7", to: "e8", promotion: "q" });
  for (const bad of ["e2e9", "e2e4k", "e2", "e2e2", 42, null, "E2E4"]) assert.equal(parseUci(bad), null, String(bad));
  assert.equal(toUci({ from: "a7", to: "a8", promotion: "n" }), "a7a8n");
  assert.equal(toUci({ from: "a2", to: "a3", promotion: null }), "a2a3");
});

test("envelopes are checked before anything acts on them", () => {
  const good = { v: PROTOCOL_VERSION, room: "KXRTW", from: "pabcdefgh", n: 1, rel: 1, body: { kind: "move", game: 1, ply: 0, uci: "e2e4", hash: "0123abcd", clocks: { w: 1, b: 2 } } };
  const decoded = decodeEnvelope(good, "KXRTW");
  assert.ok(decoded.ok);
  assert.deepEqual(decodeEnvelope(JSON.stringify(good), "KXRTW"), decoded, "text frames too");
  assert.deepEqual(decodeEnvelope(good, "CCCCC"), { ok: false, reason: "other-room" });
  assert.deepEqual(decodeEnvelope({ ...good, v: PROTOCOL_VERSION + 1 }, "KXRTW"), { ok: false, reason: "version", version: PROTOCOL_VERSION + 1 });
  assert.deepEqual(decodeEnvelope({ ...good, v: 0 }, "KXRTW"), { ok: false, reason: "version", version: 0 });
  for (const bad of [null, "{", { ...good, n: 0 }, { ...good, from: "x" }, { ...good, body: { ...good.body, hash: "zz" } }, { ...good, body: { ...good.body, kind: "teleport" } }]) {
    assert.equal(decodeEnvelope(bad, "KXRTW").ok, false);
  }
  assert.ok(isBody({ kind: "start", start: { game: 1, seed: 7, terms: TERMS } }));
  assert.equal(isBody({ kind: "start", start: { game: 1, seed: 7, terms: { ...TERMS, armies: { w: "ivory", b: "ivory" } } } }), false, "two sides cannot field one kingdom");
  assert.equal(isBody({ kind: "start", start: { game: 1, seed: 7, terms: { ...TERMS, clockMinutes: 0 } } }), false);
  assert.equal(isBody({ kind: "hello", role: "guest", name: "x".repeat(41) }), false, "names are short");
  assert.equal(isBody({ kind: "sync", game: 1, moves: ["e2e4", "nope"], hash: "0123abcd", result: null, clocks: null, ready: [] }), false);
  assert.ok(isBody({ kind: "over", game: 1, result: { winner: "b", reason: "abandoned" } }));
  assert.ok(isBody({ kind: "emote", gesture: "bow" }));
  assert.equal(isBody({ kind: "emote", gesture: "rude" }), false);
});

test("peer ids are random and well formed", () => {
  const a = createPeerId(), b = createPeerId();
  assert.notEqual(a, b);
  assert.match(a, /^p[a-z0-9]{15}$/);
});

test("online play is configured only by the two settings, and never with a secret key", () => {
  assert.deepEqual(readOnlineConfig({}).config, null, "a release build without them offers nothing");
  assert.deepEqual(readOnlineConfig({ DEV: true }).config, { transport: "local", local: true }, "development offers the local transport");
  const configured = readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "https://abcd.supabase.co/", VITE_CROWNFALL_ONLINE_KEY: "sb_publishable_123" });
  assert.deepEqual(configured.config, { transport: "supabase", url: "https://abcd.supabase.co", key: "sb_publishable_123", local: false });
  assert.equal(readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "https://abcd.supabase.co", VITE_CROWNFALL_ONLINE_KEY: "sb_secret_abc" }).config, null);
  const serviceRole = `x.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.y`;
  assert.match(readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "https://abcd.supabase.co", VITE_CROWNFALL_ONLINE_KEY: serviceRole }).reason ?? "", /service-role/);
  const anon = `x.${Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url")}.y`;
  assert.equal(readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "https://abcd.supabase.co", VITE_CROWNFALL_ONLINE_KEY: anon }).config?.transport, "supabase");
  assert.equal(readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "http://abcd.supabase.co", VITE_CROWNFALL_ONLINE_KEY: "sb_publishable_1" }).config, null, "plain http is refused");
  assert.equal(readOnlineConfig({ DEV: true, VITE_CROWNFALL_ONLINE_URL: "nonsense", VITE_CROWNFALL_ONLINE_KEY: "k" }).config?.transport, "local", "a broken setting falls back to local in development");
  assert.equal(readOnlineConfig({ VITE_CROWNFALL_ONLINE_URL: "https://abcd.supabase.co" }).config, null, "both are needed");
});

test("the BroadcastChannel transport carries envelopes and keeps presence by heartbeat", () => {
  const hub = createMemoryHub();
  let t = 0;
  const beats: (() => void)[] = [];
  const make = () => createBroadcastChannelTransport({ channel: (name) => hub.channel(name), now: () => t, schedule: (run) => { beats.push(run); return () => beats.splice(beats.indexOf(run), 1); } });
  const a = make(), b = make();
  const seen: Record<string, TransportEvent[]> = { a: [], b: [] };
  a.subscribe(e => seen.a!.push(e)); b.subscribe(e => seen.b!.push(e));
  a.connect("KXRTW", { id: "paaaa", name: "A", role: "host" });
  b.connect("KXRTW", { id: "pbbbb", name: "B", role: "guest" });
  hub.deliver();
  const lastPeers = (events: TransportEvent[]) => (events.filter(e => e.type === "peers").at(-1) as Extract<TransportEvent, { type: "peers" }> | undefined)?.peers.map(p => p.id);
  assert.deepEqual(lastPeers(seen.a!), ["pbbbb"]);
  assert.deepEqual(lastPeers(seen.b!), ["paaaa"]);
  assert.ok(seen.a!.some(e => e.type === "status" && e.status === "open"));
  const envelope = { v: 1, room: "KXRTW", from: "paaaa", n: 1, body: { kind: "beat" as const } };
  a.send(envelope); hub.deliver();
  assert.deepEqual((seen.b!.find(e => e.type === "message") as { data: unknown }).data, envelope);
  // A message from B counts as a sign of life.
  t += 6000; b.send({ ...envelope, from: "pbbbb" }); hub.deliver(); t += 6000; beats[0]!(); hub.deliver();
  assert.deepEqual(lastPeers(seen.a!), ["pbbbb"], "heard 6 s ago: still here");
  // B goes quiet (its tab is closed without a goodbye): A forgets it after the timeout.
  t += 11_000; beats[0]!(); hub.deliver();
  assert.deepEqual(lastPeers(seen.a!), []);
  // A goodbye is heard at once.
  b.beat(); hub.deliver();
  assert.deepEqual(lastPeers(seen.a!), ["pbbbb"]);
  b.close(); hub.deliver();
  assert.deepEqual(lastPeers(seen.a!), []);
  a.close();
});
