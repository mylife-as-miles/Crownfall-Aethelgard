import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { createPeerId, PROTOCOL_VERSION, type Envelope } from "./protocol";
import { positionHash, replayUci } from "./position";
import { Referee } from "./referee";
import { OnlineSession, type SessionEvent } from "./session";
import { createRig, manualClock, playLine, startedPair, TERMS } from "./testing";
import { seeded } from "./memory-hub";

const SCHOLAR = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"];
/** A longer game with castling, a capture in passing and a promotion. */
const LONG = ["e2e4", "d7d5", "e4e5", "f7f5", "e5f6", "g8h6", "f6g7", "e8f7", "g7h8q", "b8c6", "g1f3", "c8g4", "f1e2", "d8d6", "e1g1"];

test("a guest joins by code and is seated; a third player finds the room full", () => {
  const rig = createRig();
  const host = rig.client("Aldric", "host");
  const guest = rig.client("Brenna", "guest");
  rig.settle();
  assert.equal(guest.session.getState().phase, "lobby");
  assert.equal(guest.session.getState().side, "b", "the guest takes the side the host left");
  assert.equal(guest.session.getState().host?.name, "Aldric");
  assert.equal(host.session.getState().guest?.name, "Brenna");
  assert.equal(host.session.getState().opponentPresent, true);
  const third = rig.client("Cedric", "guest");
  rig.settle();
  assert.equal(third.session.getState().full, true);
  assert.equal(host.session.getState().guest?.name, "Brenna", "the seat stays with the first guest");
});

test("two in-memory clients play a short game to checkmate, and both records and boards agree", () => {
  const { rig, host, guest } = startedPair();
  assert.deepEqual(host.events.find(e => e.type === "both-ready"), { type: "both-ready", game: 1 });
  assert.deepEqual(guest.events.find(e => e.type === "both-ready"), { type: "both-ready", game: 1 });
  const hostStart = host.events.find(e => e.type === "start") as Extract<SessionEvent, { type: "start" }>;
  const guestStart = guest.events.find(e => e.type === "start") as Extract<SessionEvent, { type: "start" }>;
  assert.equal(hostStart.start.seed, guestStart.start.seed, "both screens draw the duels from one seed");
  playLine(rig, host, guest, SCHOLAR);
  for (const client of [host, guest]) {
    const state = client.session.getState();
    assert.deepEqual(state.moves, SCHOLAR);
    assert.equal(state.confirmed, SCHOLAR.length, `${client.name}: every move confirmed`);
    assert.deepEqual(client.boardMoves(), SCHOLAR);
    assert.deepEqual(state.result, { winner: "w", reason: "checkmate" });
    assert.equal(state.phase, "over");
    assert.equal(state.repairs, 0);
  }
});

test("moves are applied in order whatever order they arrive in, and repeats do nothing", () => {
  const { rig, host, guest } = startedPair(23);
  rig.hub.setFaults({ shuffle: true, duplicate: 0.5 });
  playLine(rig, host, guest, LONG);
  rig.settle();
  assert.deepEqual(guest.session.getState().moves, LONG);
  assert.deepEqual(host.session.getState().moves, LONG);
  assert.deepEqual(guest.boardMoves(), LONG);
  assert.equal(guest.events.filter(e => e.type === "remote-move").length, Math.floor(LONG.length / 2) + (LONG.length % 2), "each white move reached the guest exactly once");
  assert.equal(host.events.filter(e => e.type === "remote-move").length, Math.floor(LONG.length / 2));
});

test("a move that arrives before the one it follows waits for it", () => {
  const rig = createRig();
  const clock = rig.clock;
  const sent: Envelope[] = [];
  const terms = TERMS;
  const guest = new OnlineSession({ room: "KXRTW", role: "guest", self: { id: "pguestguest", name: "B" }, now: clock.now, send: e => sent.push(e) });
  const events: SessionEvent[] = [];
  guest.subscribe(e => { if (e.type !== "changed") events.push(e); });
  let n = 0;
  const from = "phosthosthost";
  const env = (body: Envelope["body"], rel = false): Envelope => ({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: ++n, ...(rel ? { rel: 1 as const } : {}), body });
  guest.receive(env({ kind: "room", terms, host: from, hostName: "A", guest: "pguestguest", guestName: "B", started: null }));
  guest.receive(env({ kind: "start", start: { game: 1, seed: 5, terms } }, true));
  const hashes = replayUci(["e2e4", "e7e5", "g1f3"]).hashes;
  const late = env({ kind: "move", game: 1, ply: 0, uci: "e2e4", hash: hashes[0]!, clocks: null }, true);
  const early = env({ kind: "move", game: 1, ply: 2, uci: "g1f3", hash: hashes[2]!, clocks: null }, true);
  // Black's reply in between is the guest's own.
  guest.receive(early);
  assert.equal(guest.getState().moves.length, 0, "move 3 is held: move 1 is missing");
  guest.receive(late);
  assert.deepEqual(guest.getState().moves, ["e2e4"]);
  assert.equal(guest.localMove("e7e5", null), true);
  // The held move now follows.
  guest.receive(env({ kind: "move", game: 1, ply: 2, uci: "g1f3", hash: hashes[2]!, clocks: null }, true));
  assert.deepEqual(guest.getState().moves, ["e2e4", "e7e5", "g1f3"]);
  assert.deepEqual(events.filter(e => e.type === "remote-move").map(e => (e as { uci: string }).uci), ["e2e4", "g1f3"]);
  // The same message again changes nothing.
  guest.receive(late);
  assert.deepEqual(guest.getState().moves, ["e2e4", "e7e5", "g1f3"]);
  assert.ok(sent.filter(e => e.body.kind === "ack").length >= 3, "each reliable message was acknowledged");
});

test("a gap that is not filled is repaired from the host's record", () => {
  const { rig, host, guest } = startedPair(5);
  // The guest misses White's first move for good (offline), then comes back.
  rig.hub.setOffline(guest.channel, true);
  host.play("e2e4");
  rig.hub.deliver();
  rig.hub.setOffline(guest.channel, false);
  rig.pass(4000);
  rig.settle();
  assert.deepEqual(guest.session.getState().moves, ["e2e4"], "the move was resent or synced");
  assert.deepEqual(guest.boardMoves(), ["e2e4"]);
  playLine(rig, guest, host, ["e7e5"]);
  assert.deepEqual(host.session.getState().moves, ["e2e4", "e7e5"]);
});

test("a desync is caught by the position hash and repaired from the move list", () => {
  const { rig, host, guest } = startedPair(9);
  playLine(rig, host, guest, ["e2e4", "e7e5"]);
  // The host's next move reaches the guest with a hash for another position: a corrupted or doctored message.
  const forged: Envelope = { v: PROTOCOL_VERSION, room: "KXRTW", from: host.session.getState().selfId, n: 9_000, rel: 1, body: { kind: "move", game: 1, ply: 2, uci: "d2d4", hash: "00000000", clocks: null } };
  guest.session.receive(forged);
  assert.deepEqual(guest.session.getState().moves, ["e2e4", "e7e5"], "the bad move is not applied");
  rig.settle();
  // The real move follows; the guest asked for the record and both agree.
  host.play("g1f3");
  rig.settle();
  rig.pass(3000);
  assert.deepEqual(guest.session.getState().moves, ["e2e4", "e7e5", "g1f3"]);
  assert.deepEqual(guest.boardMoves(), ["e2e4", "e7e5", "g1f3"]);
});

test("records that disagree are repaired from the host's record, and the board is rebuilt", () => {
  const { rig, host, guest } = startedPair(13);
  playLine(rig, host, guest, ["e2e4", "e7e5", "g1f3"]);
  // Corrupt the guest's view: it is told by a sync from the host that the game went differently.
  const record = ["d2d4", "d7d5", "c2c4"];
  const replayed = replayUci(record);
  const sync: Envelope = { v: PROTOCOL_VERSION, room: "KXRTW", from: host.session.getState().selfId, n: 9_100, rel: 1, body: { kind: "sync", game: 1, moves: record, hash: replayed.hashes.at(-1)!, result: null, clocks: null, ready: ["w", "b"] } };
  guest.session.receive(sync);
  assert.deepEqual(guest.session.getState().moves, record, "the host's record wins");
  assert.equal(guest.session.getState().repairs, 1);
  assert.deepEqual(guest.boardMoves(), record, "the board was rebuilt to it");
  // The guest's next move goes against the host's real record, which conflicts: the host sends it, the guest adopts it.
  rig.settle();
  guest.play("g8f6");
  rig.settle(); rig.pass(3000);
  assert.deepEqual(guest.session.getState().moves.slice(0, 3), host.session.getState().moves.slice(0, 3));
  assert.deepEqual(guest.boardMoves(), [...guest.session.getState().moves]);
});

test("losing a third of all messages still finishes the game identically on both sides", () => {
  const { rig, host, guest } = startedPair(31);
  rig.hub.setFaults({ drop: 0.33 });
  for (const [index, uci] of LONG.entries()) {
    const mover = index % 2 === 0 ? host : guest;
    // A player can only move once their board shows the opponent's last move: wait for it, as a player would.
    for (let i = 0; i < 40 && mover.session.getState().moves.length < index; i++) rig.pass(500);
    assert.equal(mover.session.getState().moves.length, index, `${mover.name} has move ${index}`);
    assert.ok(mover.play(uci), `${mover.name} plays ${uci}`);
    rig.pass(250);
  }
  for (let i = 0; i < 40 && guest.session.getState().confirmed < LONG.length; i++) rig.pass(500);
  assert.deepEqual(host.session.getState().moves, LONG);
  assert.deepEqual(guest.session.getState().moves, LONG);
  assert.deepEqual(guest.boardMoves(), LONG);
});

test("a dropped player comes back within the window and the game resumes from the move list", () => {
  const { rig, host, guest } = startedPair(17);
  playLine(rig, host, guest, ["e2e4", "c7c5"]);
  rig.hub.setOffline(guest.channel, true); guest.session.setConnected(false);
  // Presence lapses once nothing has been heard for the transport's window (10 s for BroadcastChannel).
  rig.pass(12_000);
  assert.equal(host.session.getState().opponentPresent, false);
  assert.ok(host.session.getState().opponentAwaySince !== null);
  host.play("g1f3");
  rig.pass(20_000);
  assert.equal(host.session.getState().result, null, "still inside the reconnect window");
  rig.hub.setOffline(guest.channel, false); guest.session.setConnected(true);
  rig.pass(4000);
  assert.equal(host.session.getState().opponentPresent, true);
  assert.deepEqual(guest.session.getState().moves, ["e2e4", "c7c5", "g1f3"]);
  assert.deepEqual(guest.boardMoves(), ["e2e4", "c7c5", "g1f3"]);
  playLine(rig, guest, host, ["d7d6"]);
  assert.deepEqual(host.session.getState().moves, ["e2e4", "c7c5", "g1f3", "d7d6"]);
});

test("a player who stays away past the window forfeits", () => {
  const { rig, host, guest } = startedPair(19);
  playLine(rig, host, guest, ["e2e4"]);
  // The guest's connection drops: its transport says so, and the host stops hearing it.
  rig.hub.setOffline(guest.channel, true); guest.session.setConnected(false);
  // 10 s until presence lapses, then the 60 s window.
  rig.pass(75_000, 1000);
  assert.deepEqual(host.session.getState().result, { winner: "w", reason: "abandoned" });
  assert.equal(guest.session.getState().result, null, "a client that is itself offline judges nothing");
  rig.hub.setOffline(guest.channel, false); guest.session.setConnected(true);
  rig.pass(4000);
  assert.deepEqual(guest.session.getState().result, { winner: "w", reason: "abandoned" }, "the returning player learns the result");
});

test("leaving on purpose ends the game at once", () => {
  const { rig, host, guest } = startedPair(21);
  playLine(rig, host, guest, ["e2e4"]);
  guest.session.leave();
  rig.settle();
  assert.deepEqual(host.session.getState().result, { winner: "w", reason: "abandoned" });
});

test("resignation, draw offers and their answers", () => {
  const { rig, host, guest } = startedPair(25);
  playLine(rig, host, guest, ["e2e4", "e7e5", "g1f3"]);
  // White offers after its move; Black declines.
  assert.ok(host.session.offerDraw());
  rig.settle();
  assert.deepEqual(guest.session.getState().drawOffer, { by: "w", ply: 3 });
  assert.ok(guest.session.answerDraw(false));
  rig.settle();
  assert.equal(host.session.getState().drawOffer, null, "declined");
  assert.equal(guest.session.getState().result, null);
  // An offer lapses when the other side moves instead of answering, and nobody accepts their own.
  assert.ok(host.session.offerDraw()); rig.settle();
  assert.equal(host.session.answerDraw(true), false);
  playLine(rig, guest, host, ["b8c6"]);
  assert.equal(host.session.getState().drawOffer, null);
  assert.equal(guest.session.getState().drawOffer, null);
  // After White's next move Black offers, and White accepts.
  playLine(rig, host, guest, ["f1b5"]);
  assert.ok(guest.session.offerDraw()); rig.settle();
  assert.deepEqual(host.session.getState().drawOffer, { by: "b", ply: 5 });
  assert.ok(host.session.answerDraw(true));
  rig.settle();
  for (const client of [host, guest]) assert.deepEqual(client.session.getState().result, { winner: null, reason: "draw" });

  const second = startedPair(27);
  playLine(second.rig, second.host, second.guest, ["d2d4"]);
  second.guest.session.resign();
  second.rig.settle();
  for (const client of [second.host, second.guest]) assert.deepEqual(client.session.getState().result, { winner: "w", reason: "resignation" });
  assert.ok(second.host.events.some(e => e.type === "result"));
});

test("a rematch is agreed by both and starts a new game with a new seed and the same terms", () => {
  const { rig, host, guest } = startedPair(29);
  playLine(rig, host, guest, SCHOLAR);
  assert.equal(host.session.getState().phase, "over");
  assert.ok(guest.session.offerRematch());
  rig.settle();
  assert.deepEqual(host.session.getState().rematchOffer, { by: "b" });
  assert.ok(host.session.answerRematch(true));
  rig.settle();
  for (const client of [host, guest]) {
    const state = client.session.getState();
    assert.equal(state.game?.game, 2);
    assert.equal(state.phase, "playing");
    assert.deepEqual(state.moves, []);
    assert.deepEqual(client.boardMoves(), []);
  }
  const starts = host.events.filter(e => e.type === "start") as Extract<SessionEvent, { type: "start" }>[];
  assert.notEqual(starts[0]!.start.seed, starts[1]!.start.seed);
  assert.deepEqual(starts[1]!.start.terms, TERMS);
  // Messages for the finished game are ignored in the new one.
  host.session.markReady(); guest.session.markReady(); rig.settle();
  playLine(rig, host, guest, ["e2e4"]);
  assert.deepEqual(guest.session.getState().moves, ["e2e4"]);
});

test("a client of a newer protocol version is reported, not obeyed", () => {
  const clock = manualClock();
  const session = new OnlineSession({ room: "KXRTW", role: "guest", self: { id: "pguestguest", name: "B" }, now: clock.now, send: () => {} });
  session.receive({ v: PROTOCOL_VERSION + 1, room: "KXRTW", from: "phosthosthost", n: 1, body: { kind: "start", start: { game: 1, seed: 1, terms: TERMS } } });
  assert.equal(session.getState().incompatible, PROTOCOL_VERSION + 1);
  assert.equal(session.getState().game, null);
  session.receive({ v: PROTOCOL_VERSION, room: "OTHER", from: "phosthosthost", n: 2, body: { kind: "bye" } });
  session.receive("not json");
  session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from: "phosthosthost", n: 3, body: { kind: "move", game: 1, ply: 0, uci: "e2e9", hash: "00000000", clocks: null } });
  assert.equal(session.getState().moves.length, 0);
});

test("clocks travel with each move, and a silent opponent whose time is out loses on time", () => {
  const { rig, host, guest } = startedPair(33, { ...TERMS, clockMinutes: 1 });
  host.board.move("e4");
  host.session.localMove("e2e4", { w: 58_000, b: 60_000 });
  rig.settle();
  assert.deepEqual(guest.session.getState().clocks, { w: 58_000, b: 60_000 });
  assert.ok(guest.events.some(e => e.type === "clocks"));
  guest.board.move("e5");
  guest.session.localMove("e7e5", { w: 58_000, b: 20_000 });
  rig.settle();
  assert.deepEqual(host.session.getState().clocks, { w: 58_000, b: 20_000 });
  host.board.move("Nf3");
  host.session.localMove("g1f3", { w: 55_000, b: 20_000 });
  rig.settle();
  // Then the guest drops off and never moves again; the host is still connected.
  rig.hub.setOffline(guest.channel, true);
  rig.pass(30_000, 1000);
  assert.equal(host.session.getState().result, null, "the guest's 20 s are not yet out by more than the 15 s grace");
  rig.pass(7_000, 1000);
  assert.deepEqual(host.session.getState().result, { winner: "w", reason: "timeout" }, "20 s plus 15 s of grace have passed");
});

test("an opponent who is here is never flagged by this side's estimate (their board may still be showing a duel)", () => {
  const { rig, host, guest } = startedPair(47, { ...TERMS, clockMinutes: 1 });
  host.board.move("e4"); host.session.localMove("e2e4", { w: 58_000, b: 60_000 }); rig.settle();
  guest.board.move("e5"); guest.session.localMove("e7e5", { w: 58_000, b: 20_000 }); rig.settle();
  host.board.move("Nf3"); host.session.localMove("g1f3", { w: 55_000, b: 20_000 }); rig.settle();
  // The guest stays connected (its heartbeats arrive) but does not move for five minutes.
  rig.pass(300_000, 1000);
  assert.equal(host.session.getState().result, null);
  // Its own game says when its time is out.
  guest.session.localTimeout(); rig.settle();
  assert.deepEqual(host.session.getState().result, { winner: "w", reason: "timeout" });
});

test("a result the opponent states in its own favour is not taken, unless this side truly dropped", () => {
  const { rig, host, guest } = startedPair(49);
  playLine(rig, host, guest, ["e2e4", "e7e5"]);
  const from = guest.session.getState().selfId;
  const hash = replayUci(["e2e4", "e7e5"]).hashes[1]!;
  // A sync claiming White ran out of time, and an "over" claiming White left: White is here and never dropped.
  host.session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: 9_200, rel: 1, body: { kind: "sync", game: 1, moves: ["e2e4", "e7e5"], hash, result: { winner: "b", reason: "timeout" }, clocks: null, ready: ["w", "b"] } });
  host.session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: 9_201, rel: 1, body: { kind: "over", game: 1, result: { winner: "b", reason: "abandoned" } } });
  host.session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: 9_202, rel: 1, body: { kind: "over", game: 1, result: { winner: null, reason: "draw" } } });
  host.session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: 9_203, rel: 1, body: { kind: "over", game: 1, result: { winner: "b", reason: "checkmate" } } });
  assert.equal(host.session.getState().result, null, "none of these is taken");
  // Its own resignation is.
  host.session.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from, n: 9_204, rel: 1, body: { kind: "over", game: 1, result: { winner: "w", reason: "resignation" } } });
  assert.deepEqual(host.session.getState().result, { winner: "w", reason: "resignation" });
});

test("the local player's own flag ends the game for both", () => {
  const { rig, host, guest } = startedPair(35);
  playLine(rig, host, guest, ["e2e4"]);
  guest.session.localTimeout();
  rig.settle();
  for (const client of [host, guest]) assert.deepEqual(client.session.getState().result, { winner: "w", reason: "timeout" });
});

test("a spectator follows the game without taking part", () => {
  const { rig, host, guest } = startedPair(37);
  playLine(rig, host, guest, ["e2e4", "e7e5"]);
  const watcher = rig.client("Dara", "spectator");
  rig.settle(); rig.pass(3000);
  assert.equal(watcher.session.getState().side, null);
  assert.deepEqual(watcher.session.getState().moves, ["e2e4", "e7e5"], "caught up from the record");
  playLine(rig, host, guest, ["g1f3"]);
  assert.deepEqual(watcher.session.getState().moves, ["e2e4", "e7e5", "g1f3"]);
  assert.equal(watcher.session.localMove("b8c6", null), false, "a spectator cannot move");
});

test("with a server that owns the room, moves are pending until confirmed and a refusal rolls the board back", () => {
  const clock = manualClock();
  const random = seeded(41);
  const outbox: { envelope: Envelope; to: string | null; except?: string }[] = [];
  const referee = new Referee({ room: "KXRTW", send: (envelope, to, except) => outbox.push({ envelope, to, except }) });
  // A doctored client: what it sends can be changed on the way out.
  let tamper: ((envelope: Envelope) => Envelope) | null = null;
  const make = (role: "host" | "guest", name: string) => {
    const events: SessionEvent[] = [];
    const session: OnlineSession = new OnlineSession({
      room: "KXRTW", role, self: { id: createPeerId(random), name }, authority: "server", ...(role === "host" ? { terms: TERMS } : {}),
      now: clock.now, random, send: (envelope) => referee.receive(JSON.parse(JSON.stringify(tamper && role === "host" ? tamper(envelope) : envelope))),
    });
    session.subscribe(e => { if (e.type !== "changed") events.push(e); });
    return { session, events, board: new Chess() };
  };
  const host = make("host", "Aldric"), guest = make("guest", "Brenna");
  const clients = [host, guest];
  const deliver = () => {
    while (outbox.length) {
      const { envelope, to, except } = outbox.shift()!;
      for (const client of clients) {
        const id = client.session.getState().selfId;
        if ((to === null || to === id) && id !== except) client.session.receive(JSON.parse(JSON.stringify(envelope)));
      }
    }
  };
  host.session.setConnected(true); deliver();
  guest.session.setConnected(true); deliver();
  host.session.setPeers([{ id: guest.session.getState().selfId, name: "Brenna", role: "guest" }]);
  deliver();
  assert.equal(guest.session.getState().phase, "lobby", "seated by the server's room message");
  assert.ok(host.session.start()); deliver();
  assert.equal(guest.session.getState().game?.game, 1);
  host.session.markReady(); guest.session.markReady(); deliver();

  // A move is pending until the server confirms it, and the opponent receives it as the server's confirmation.
  assert.ok(host.session.localMove("e2e4", null));
  const hostState = host.session.getState();
  assert.equal(hostState.confirmed, 0);
  deliver();
  assert.equal(host.session.getState().confirmed, 1);
  assert.deepEqual(guest.events.filter(e => e.type === "remote-move").map(e => (e as { uci: string }).uci), ["e2e4"]);
  assert.deepEqual(referee.record, ["e2e4"]);

  // The server refuses a move (here: a hash forged by a doctored client) and the sender is rolled back.
  assert.ok(guest.session.localMove("e7e5", null)); deliver();
  // The host's move leaves with a forged hash: its session holds it as pending, the server refuses it.
  tamper = (envelope) => envelope.body.kind === "move" ? { ...envelope, body: { ...envelope.body, hash: "00000000" } } : envelope;
  assert.ok(host.session.localMove("g1f3", null));
  tamper = null;
  assert.equal(referee.refusals.at(-1)?.reason, "position differs");
  assert.equal(host.session.getState().confirmed, 2, "still pending");
  deliver();
  const restore = host.events.filter(e => e.type === "restore").at(-1) as Extract<SessionEvent, { type: "restore" }>;
  assert.deepEqual(restore.moves, ["e2e4", "e7e5"], "the board goes back to the server's record");
  assert.deepEqual(host.session.getState().moves, ["e2e4", "e7e5"]);
  assert.equal(host.session.getState().confirmed, 2);
  // Played again, properly: confirmed.
  assert.ok(host.session.localMove("g1f3", null)); deliver();
  assert.deepEqual(referee.record, ["e2e4", "e7e5", "g1f3"]);
  assert.deepEqual(guest.session.getState().moves, ["e2e4", "e7e5", "g1f3"]);
  // Out of turn: refused by the server too.
  const before = referee.refusals.length;
  referee.receive({ v: PROTOCOL_VERSION, room: "KXRTW", from: host.session.getState().selfId, n: 1000, body: { kind: "move", game: 1, ply: 3, uci: "d2d4", hash: positionHash(new Chess().fen()), clocks: null } });
  assert.equal(referee.refusals.length, before + 1);
  assert.equal(referee.refusals.at(-1)?.reason, "not your move");
});

test("the position hash ignores the move counters and sees castling rights", () => {
  const a = replayUci(["g1f3", "g8f6", "f3g1", "f6g8"]);
  assert.equal(a.illegalAt, -1);
  assert.equal(a.hashes.at(-1), positionHash(new Chess().fen()), "the same position by another route hashes the same");
  const b = replayUci(["e2e4", "e7e5", "e1e2", "e8e7", "e2e1", "e7e8"]);
  assert.notEqual(b.hashes.at(-1), positionHash(replayUci(["e2e4", "e7e5"]).fen), "lost castling rights change it");
  assert.equal(replayUci(["e2e4", "e2e4"]).illegalAt, 1);
  assert.equal(replayUci(["e7e8"]).illegalAt, 0);
});

test("a promotion must name its piece", () => {
  const line = ["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "b8c6"];
  assert.equal(replayUci([...line, "b7a8"]).illegalAt, line.length, "no piece named");
  assert.equal(replayUci([...line, "b7a8q"]).illegalAt, -1);
  assert.equal(replayUci(["e2e4q"]).illegalAt, 0, "a quiet move cannot name one");
});

test("gestures reach the other player, and the host's table width reaches the guest (co-located Mixed Reality)", () => {
  const { rig, host, guest } = startedPair(43);
  host.session.emote("bow");
  rig.settle();
  assert.deepEqual(guest.events.filter(e => e.type === "emote"), [{ type: "emote", gesture: "bow", side: "w" }]);
  assert.equal(guest.session.shareTable(0.7), false, "only the host's placement decides");
  assert.equal(host.session.shareTable(2), false, "outside the tabletop range");
  assert.ok(host.session.shareTable(0.7));
  rig.settle();
  assert.equal(guest.session.getState().tableWidth, 0.7);
  assert.deepEqual(guest.events.filter(e => e.type === "table"), [{ type: "table", width: 0.7 }]);
});
