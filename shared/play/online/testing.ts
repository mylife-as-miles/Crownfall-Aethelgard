/**
 * Test rig for online duels: clients made of a real session, the real BroadcastChannel transport over the in-memory
 * hub, a hand-stepped clock, and a board (a chess.js game standing in for the match controller) that plays the
 * opponent's moves as the session hands them over and is rebuilt when it says so. Used by the tests only.
 */
import { Chess } from "chess.js";
import { createBroadcastChannelTransport } from "./broadcast-channel-transport";
import { createMemoryHub, seeded, type MemoryHub } from "./memory-hub";
import { playUci, replayUci, toUci } from "./position";
import { createPeerId, type MatchTerms, type Role } from "./protocol";
import { OnlineSession, type SessionEvent, type SessionTiming } from "./session";
import { wireSession, type OnlineTransport } from "./transport";

export const TERMS: MatchTerms = { setting: "scene-01", clockMinutes: 5, hostSide: "w", armies: { w: "ivory", b: "sun" } };

export interface Clock { now(): number; advance(ms: number): void }
export function manualClock(start = 1_000_000): Clock { let t = start; return { now: () => t, advance: (ms) => { t += ms; } }; }

export interface TestClient {
  name: string;
  session: OnlineSession;
  transport: OnlineTransport & { beat(): void };
  channel: ReturnType<MemoryHub["channel"]>;
  /** The board as the match would show it. */
  board: Chess;
  events: SessionEvent[];
  restores: number;
  tick(): void;
  /** Plays a move on this client's board and tells the session (as the match does after its own move). */
  play(uci: string): boolean;
  boardMoves(): string[];
}

export interface Rig {
  hub: MemoryHub;
  clock: Clock;
  random: () => number;
  client(name: string, role: Role, options?: { terms?: MatchTerms; room?: string; timing?: Partial<SessionTiming> }): TestClient;
  /** Delivers everything, ticking every client between rounds, until nothing more moves. */
  settle(rounds?: number): void;
  /** Lets `ms` pass in steps, ticking and delivering. */
  pass(ms: number, step?: number): void;
  clients: TestClient[];
}

export function createRig(seed = 11, room = "KXRTW"): Rig {
  const hub = createMemoryHub(seeded(seed));
  const clock = manualClock();
  const random = seeded(seed + 1);
  const clients: TestClient[] = [];
  const rig: Rig = {
    hub, clock, random, clients,
    client(name, role, options = {}) {
      let channel: ReturnType<MemoryHub["channel"]> | null = null;
      const beats: (() => void)[] = [];
      const transport = createBroadcastChannelTransport({
        channel: (channelName) => (channel = hub.channel(channelName)),
        now: clock.now,
        schedule: (run) => { beats.push(run); return () => { beats.splice(beats.indexOf(run), 1); }; },
      });
      const board = new Chess();
      const events: SessionEvent[] = [];
      const session = new OnlineSession({
        room: options.room ?? room, role, self: { id: createPeerId(random), name },
        ...(role === "host" ? { terms: options.terms ?? TERMS } : {}),
        now: clock.now, random, send: (envelope) => transport.send(envelope), timing: options.timing,
      });
      let ticker: (() => void) | null = null;
      wireSession(session, transport, (run) => { ticker = run; return () => { ticker = null; }; });
      const client: TestClient = {
        name, session, transport, channel: null as never, board, events, restores: 0,
        tick: () => { for (const beat of beats) beat(); ticker?.(); },
        play(uci) {
          if (!playUci(board, uci)) return false;
          return session.localMove(uci, null);
        },
        boardMoves: () => (board.history({ verbose: true }) as { from: string; to: string; promotion?: string }[]).map(toUci),
      };
      session.subscribe((event) => {
        if (event.type === "changed") return;
        events.push(event);
        if (event.type === "start") { board.reset(); }
        if (event.type === "remote-move") { if (!playUci(board, event.uci)) throw new Error(`${name}: remote move ${event.uci} is not legal on the board`); }
        if (event.type === "restore") { client.restores++; const rebuilt = replayUci(event.moves); board.load(rebuilt.fen); rebuildHistory(board, event.moves); }
      });
      transport.connect(options.room ?? room, { id: session.getState().selfId, name, role });
      client.channel = channel!;
      clients.push(client);
      return client;
    },
    settle(rounds = 60) {
      for (let i = 0; i < rounds; i++) {
        const moved = hub.deliver(1);
        if (!moved && !hub.pending()) {
          for (const c of clients) c.tick();
          if (!hub.pending()) return;
        }
      }
    },
    pass(ms, step = 250) {
      for (let t = 0; t < ms; t += step) { clock.advance(step); for (const c of clients) c.tick(); hub.deliver(5); }
    },
  };
  return rig;
}

/** Puts the moves back into the board's history (chess.js `load` forgets it), so the board can be compared. */
function rebuildHistory(board: Chess, moves: readonly string[]): void {
  board.reset();
  for (const move of moves) playUci(board, move);
}

/** Host and guest seated in a room, the game started and both battlefields up. */
export function startedPair(seed = 11, terms: MatchTerms = TERMS) {
  const rig = createRig(seed);
  const host = rig.client("Aldric", "host", { terms });
  const guest = rig.client("Brenna", "guest");
  rig.settle();
  if (!host.session.start()) throw new Error("the host could not start");
  rig.settle();
  host.session.markReady(); guest.session.markReady();
  rig.settle();
  return { rig, host, guest };
}

/** White's and Black's moves alternately from the right client. */
export function playLine(rig: Rig, white: TestClient, black: TestClient, line: readonly string[]): void {
  line.forEach((uci, index) => {
    const mover = index % 2 === 0 ? white : black;
    if (!mover.play(uci)) throw new Error(`${mover.name} could not play ${uci}`);
    rig.settle();
  });
}
