import assert from "node:assert/strict";
import test from "node:test";
import { GameController } from "../../../../web/src/core/gameController";
import type { MoveEvent } from "../../../../web/src/core/types";
import { createBroadcastChannelTransport } from "../../../../shared/play/online/broadcast-channel-transport";
import { createMemoryHub, seeded } from "../../../../shared/play/online/memory-hub";
import { createPeerId, type MatchTerms } from "../../../../shared/play/online/protocol";
import { OnlineSession } from "../../../../shared/play/online/session";
import { wireSession } from "../../../../shared/play/online/transport";
import { matchOptions, type MatchConfig } from "../../../../shared/play/match";
import { matchResultOf, OnlineMatchLink } from "./online-link";

const TERMS: MatchTerms = { setting: "scene-01", clockMinutes: null, hostSide: "w", armies: { w: "ivory", b: "sun" } };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise<void>(resolve => setImmediate(resolve)); };

/**
 * Two players, each with the real GameController the match uses, joined through the real session and the
 * BroadcastChannel transport over the in-memory hub. `animate` stands in for the scene's animator: a duel takes
 * as long as the test lets it.
 */
function pair(seed = 3) {
  const hub = createMemoryHub(seeded(seed));
  let t = 1_000_000;
  const random = seeded(seed + 1);
  const make = (role: "host" | "guest", name: string) => {
    const transport = createBroadcastChannelTransport({ channel: (n) => hub.channel(n), now: () => t, schedule: () => () => {} });
    const session = new OnlineSession({ room: "KXRTW", role, self: { id: createPeerId(random), name }, ...(role === "host" ? { terms: TERMS } : {}), now: () => t, random, send: (e) => transport.send(e) });
    let tick: (() => void) | null = null;
    wireSession(session, transport, (run) => { tick = run; return () => {}; });
    transport.connect("KXRTW", { id: session.getState().selfId, name, role });
    const link = new OnlineMatchLink({ code: "KXRTW", session, transport, selfName: name, now: () => t });
    const controller = new GameController();
    const shown: string[] = [];
    let hold: Promise<void> | null = null;
    controller.setAnimator(async (event: MoveEvent) => { shown.push(`${event.from}${event.to}`); if (hold) await hold; });
    return { session, transport, link, controller, shown, tick: () => tick?.(), holdNext(p: Promise<void> | null) { hold = p; } };
  };
  const host = make("host", "Aldric"), guest = make("guest", "Brenna");
  const settle = async () => { for (let i = 0; i < 30; i++) { hub.deliver(); await flush(); if (!hub.pending()) { host.tick(); guest.tick(); if (!hub.pending()) return; } } };
  const pass = async (ms: number) => { for (let s = 0; s < ms; s += 250) { t += 250; host.tick(); guest.tick(); hub.deliver(); await flush(); } };
  return { hub, host, guest, settle, pass };
}

/** What MatchExperience does once a game starts: attach, start held with the online seed and side, report ready. */
function beginMatch(side: ReturnType<typeof pair>["host"]) {
  const s = side.session.getState();
  const config: MatchConfig = { mode: "online-duel", setting: TERMS.setting, difficulty: "medium", playerColor: side.link.side, clockMinutes: TERMS.clockMinutes, armies: TERMS.armies };
  side.link.attach(side.controller);
  side.controller.start({ ...matchOptions(config), ...side.link.startOptions() }, { held: true });
  side.link.fieldReady();
  return s.game!.seed;
}

const record = (controller: GameController) => controller.getSnapshot().moves.map(m => `${m.from}${m.to}${m.promotion ?? ""}`);

test('a saved friend duel animates a move only after the server accepts it', async () => {
  const controller = new GameController();
  const animated: string[] = [];
  controller.setAnimator(async move => { animated.push(`${move.from}${move.to}`); });
  controller.setRemoteOpponent(true);
  controller.start({ mode: 'ai', difficulty: 'medium', playerColor: 'w', clockMinutes: null });
  try {
    let rejectMove!: (accepted: boolean) => void;
    const rejected = new Promise<boolean>(resolve => { rejectMove = resolve; });
    controller.setRemoteMoveAuthorizer(move => {
      assert.deepEqual(move, { from: 'd2', to: 'd4', promotion: undefined, ply: 0 });
      return rejected;
    });
    const pending = controller.tryMove('d2', 'd4');
    assert.equal(await controller.tryMove('e2', 'e4'), false);
    assert.deepEqual(animated, []);
    rejectMove(false);
    assert.equal(await pending, false);
    assert.deepEqual(record(controller), []);

    controller.setRemoteMoveAuthorizer(async () => true);
    assert.equal(await controller.tryMove('e2', 'e4'), true);
    assert.deepEqual(animated, ['e2e4']);
    assert.equal(await controller.playRemote('e7', 'e5'), true);
    assert.deepEqual(record(controller), ['e2e4', 'e7e5']);
  } finally { controller.dispose(); }
});

test("an online duel maps to the controller's single-player mode with the online seed and side", () => {
  const config: MatchConfig = { mode: "online-duel", setting: "scene-02", difficulty: "medium", playerColor: "b", clockMinutes: 10, armies: { w: "empire", b: "kwind" } };
  assert.deepEqual(matchOptions(config), { mode: "ai", difficulty: "medium", playerColor: "b", clockMinutes: 10 });
  assert.deepEqual(matchResultOf({ winner: "w", reason: "abandoned" }), { winner: "w", reason: "resignation" });
  assert.deepEqual(matchResultOf({ winner: null, reason: "draw" }), { winner: null, reason: "draw" });
});

test("two players with real match controllers play a short game: remote moves take the same path, input waits its turn", async () => {
  const { host, guest, settle } = pair();
  await settle();
  assert.ok(host.session.start());
  await settle();
  const seeds = [beginMatch(host), beginMatch(guest)];
  await settle();
  assert.equal(seeds[0], seeds[1]);
  assert.equal(host.controller.getMatchSeed(), guest.controller.getMatchSeed(), "both games draw their duels from one seed");
  assert.equal(host.controller.isPaused(), false, "both ready: released");
  assert.equal(guest.controller.isPaused(), false);
  // Black cannot move on White's turn, and the computer never moves for the remote side.
  assert.equal(guest.controller.isHumanTurn(), false);
  assert.equal(await guest.controller.tryMove("e7", "e5"), false);
  assert.equal(guest.controller.getSnapshot().thinking, false);
  assert.equal(host.controller.getSnapshot().canUndo, false);
  const line = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"];
  for (const [i, uci] of line.entries()) {
    const mover = i % 2 === 0 ? host : guest;
    assert.ok(await mover.controller.tryMove(uci.slice(0, 2), uci.slice(2, 4)), `${uci} played`);
    await settle();
  }
  assert.deepEqual(record(host.controller), line);
  assert.deepEqual(record(guest.controller), line);
  assert.deepEqual(guest.shown, line, "every move, the opponent's included, was performed by the animator");
  for (const side of [host, guest]) {
    assert.deepEqual(side.controller.getSnapshot().result, { winner: "w", reason: "checkmate" });
    assert.equal(side.controller.getSnapshot().canUndo, false, "no Undo online, even after the game");
  }
  // The capture's duel is planned from the shared seed and record: the same choreography on both screens.
  const hostDuel = host.controller.getSnapshot().moves[6]!.choreography, guestDuel = guest.controller.getSnapshot().moves[6]!.choreography;
  assert.deepEqual(hostDuel, guestDuel);
  host.controller.dispose(); guest.controller.dispose();
});

test("a move that arrives while a duel is still on screen waits, then plays", async () => {
  const { host, guest, settle } = pair(5);
  await settle(); host.session.start(); await settle();
  beginMatch(host); beginMatch(guest); await settle();
  for (const uci of ["e2e4", "d7d5"]) { const mover = uci === "e2e4" ? host : guest; await mover.controller.tryMove(uci.slice(0, 2), uci.slice(2, 4)); await settle(); }
  // White captures; the guest's screen is still showing that duel when White... no: the guest's own reply is shown slowly.
  let finish!: () => void;
  guest.holdNext(new Promise<void>(resolve => { finish = resolve; }));
  await host.controller.tryMove("e4", "d5"); // exd5: the duel plays on the guest's screen and is held there
  await settle();
  assert.equal(guest.controller.getSnapshot().busy, true, "the guest's board is busy with the duel");
  assert.deepEqual(record(guest.controller), ["e2e4", "d7d5", "e4d5"]);
  guest.holdNext(null);
  finish();
  await settle();
  assert.equal(guest.controller.getSnapshot().busy, false);
  await guest.controller.tryMove("d8", "d5"); await settle();
  // Now the guest's screen holds the next duel while White's reply arrives: it is queued and played after.
  let finishSecond!: () => void;
  guest.holdNext(new Promise<void>(resolve => { finishSecond = resolve; }));
  await host.controller.tryMove("b1", "c3"); await settle();
  // (Nc3 is not a capture, but the guest's animator holds every move it is given.)
  assert.equal(guest.controller.getSnapshot().busy, true);
  guest.holdNext(null); finishSecond(); await settle();
  assert.deepEqual(record(guest.controller), ["e2e4", "d7d5", "e4d5", "d8d5", "b1c3"]);
  assert.deepEqual(record(host.controller), record(guest.controller));
  host.controller.dispose(); guest.controller.dispose();
});

test("resignation and an agreed draw end both games; a forfeit reads as a resignation on the board", async () => {
  const { host, guest, settle } = pair(7);
  await settle(); host.session.start(); await settle();
  beginMatch(host); beginMatch(guest); await settle();
  await host.controller.tryMove("e2", "e4"); await settle();
  guest.link.resign(); await settle();
  for (const side of [host, guest]) assert.deepEqual(side.controller.getSnapshot().result, { winner: "w", reason: "resignation" });

  // A rematch both agree to begins game 2 in place.
  let rematched = 0;
  for (const side of [host, guest]) side.link.onNewGame(() => { rematched++; side.controller.start({ ...matchOptions({ mode: "online-duel", setting: "scene-01", difficulty: "medium", playerColor: side.link.side, clockMinutes: null }), ...side.link.startOptions() }, { held: true }); side.link.fieldReady(); });
  guest.link.offerRematch(); await settle();
  assert.equal(host.link.getView().rematchOffer, "received");
  host.link.answerRematch(true); await settle();
  assert.equal(rematched, 2);
  assert.equal(host.controller.getSnapshot().status, "playing");
  assert.equal(host.controller.isPaused(), false);
  await host.controller.tryMove("d2", "d4"); await settle();
  guest.link.offerDraw(); await settle();
  assert.equal(host.link.getView().drawOffer, "received");
  host.link.answerDraw(true); await settle();
  for (const side of [host, guest]) assert.deepEqual(side.controller.getSnapshot().result, { winner: null, reason: "draw" });
  host.controller.dispose(); guest.controller.dispose();
});

test("a board that has drifted from the record is put back at it without replaying", async () => {
  const { host, guest, settle } = pair(9);
  await settle(); host.session.start(); await settle();
  beginMatch(host); beginMatch(guest); await settle();
  await host.controller.tryMove("e2", "e4"); await settle();
  await guest.controller.tryMove("e7", "e5"); await settle();
  const rewinds: string[] = [];
  guest.controller.on("rewind", ({ fen }) => rewinds.push(fen));
  // The guest's session is told (by the host, authoritative) that the record is different.
  const shownBefore = guest.shown.length;
  guest.session.receive({ v: 1, room: "KXRTW", from: host.session.getState().selfId, n: 5000, rel: 1, body: { kind: "sync", game: 1, moves: ["d2d4", "d7d5"], hash: (await import("../../../../shared/play/online/position")).replayUci(["d2d4", "d7d5"]).hashes[1]!, result: null, clocks: null, ready: ["w", "b"] } });
  await settle();
  assert.deepEqual(record(guest.controller), ["d2d4", "d7d5"]);
  assert.equal(rewinds.length, 1, "the scene is told to rebuild the board");
  assert.equal(guest.shown.length, shownBefore, "nothing was replayed on screen");
  host.controller.dispose(); guest.controller.dispose();
});

test("the opponent's clock follows their own figure, and only this player's clock running out ends the game here", async () => {
  const hub = createMemoryHub(seeded(13));
  void hub;
  const controller = new GameController();
  controller.setRemoteOpponent(true);
  controller.start({ mode: "ai", difficulty: "medium", playerColor: "w", clockMinutes: 1 });
  controller.setClock("b", 42_000);
  assert.equal(controller.getSnapshot().clock.blackMs, 42_000);
  controller.setClock("b", 999_999);
  assert.equal(controller.getSnapshot().clock.blackMs, 60_000, "never above the starting time");
  // The opponent's estimate reaching zero here decides nothing.
  controller.setClock("b", 0);
  assert.equal(controller.getSnapshot().status, "playing");
  controller.concludeOnline({ winner: "w", reason: "timeout" });
  assert.deepEqual(controller.getSnapshot().result, { winner: "w", reason: "timeout" });
  controller.dispose();
});

test("an online game's replay is saved as both players agreed it, in the existing replay format", async () => {
  const { host, guest, settle } = pair(15);
  await settle(); host.session.start(); await settle();
  beginMatch(host); beginMatch(guest); await settle();
  for (const [i, uci] of ["e2e4", "d7d5", "e4d5", "d8d5"].entries()) { const mover = i % 2 === 0 ? host : guest; await mover.controller.tryMove(uci.slice(0, 2), uci.slice(2, 4)); await settle(); }
  guest.link.resign(); await settle();
  const { captureCompletedMatch } = await import("../../../../shared/play/replay");
  const config: MatchConfig = { mode: "online-duel", setting: "scene-01", difficulty: "medium", playerColor: "w", clockMinutes: null, armies: TERMS.armies, players: { w: "Aldric", b: "Brenna" } };
  const entry = captureCompletedMatch(host.link.replaySnapshot(host.controller.getSnapshot()), config, "match-online-1", "2026-11-20T08:00:00.000Z");
  assert.equal(entry.match?.mode, "online-duel");
  assert.equal(entry.match?.white, "Aldric");
  assert.equal(entry.match?.black, "Brenna");
  assert.equal(entry.plies, 4);
  assert.match(entry.pgn, /\[%cfcombat/, "the captures' combat records are kept for the replay's duels");
  // Emotes are rate-limited: a second one at once is not sent.
  host.link.emote("salute"); host.link.emote("fist"); await settle();
  assert.equal(guest.link.getView().emote?.gesture, "salute");
  host.controller.dispose(); guest.controller.dispose();
});
