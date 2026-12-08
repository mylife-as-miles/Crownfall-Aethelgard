/**
 * The online duel's link between the session (shared/play/online/session.ts) and the match's GameController.
 *
 * The opponent's moves enter the match through the controller's one move path (`playRemote` -> `play` -> `commit`),
 * the path the local player's and the computer's moves take, so each capture's duel is staged, performed and recorded
 * the same way on both screens (both games start from the same seed and field the same kingdoms). The record is the
 * session's; what is shown is this screen's own: a move that arrives while a duel is still on stage waits in a queue
 * and is played when the board is free. The local player's own moves are heard from the controller's `move` event
 * and handed to the session. Where the session says the board is wrong (a desync repaired, a server's refusal), the
 * board is put at the record without being replayed.
 *
 * The clocks: each side's game times its own player (while their board is free), the opponent's figure arrives with
 * their move, and the opponent's clock is credited the one-way latency when their turn starts here (clock.ts).
 */
import type { GameController } from "../../../../web/src/core/gameController";
import type { GameResult, MoveEvent, PieceKind } from "../../../../web/src/core/types";
import { creditedClock } from "../../../../shared/play/online/clock";
import { parseUci, toUci } from "../../../../shared/play/online/position";
import { onlineReplayPgn } from "../../../../shared/play/online/replay-record";
import type { GameSnapshot } from "../../../../web/src/core/types";
import type { GameStart, OnlineResult, Side } from "../../../../shared/play/online/protocol";
import type { OnlineSession, SessionEvent, SessionState } from "../../../../shared/play/online/session";
import type { OnlineTransport, TransportStatus } from "../../../../shared/play/online/transport";

/** What the HUD's online panel shows (OnlineMatchPanel.tsx). */
export interface OnlineView {
  code: string;
  transport: OnlineTransport["kind"];
  status: TransportStatus;
  side: Side | null;
  selfName: string;
  opponentName: string;
  opponentSide: Side | null;
  opponentPresent: boolean;
  /** Since when the opponent has been gone, by the session's clock (Date.now in the app), or null. */
  opponentAwaySince: number | null;
  reconnectWindowMs: number;
  /** The opponent's battlefield is not up yet (clocks wait for it). */
  waitingForOpponent: boolean;
  myTurn: boolean;
  drawOffer: "none" | "sent" | "received";
  rematchOffer: "none" | "sent" | "received";
  result: OnlineResult | null;
  incompatible: number | null;
  repairs: number;
  /** The latest gesture from the opponent and when it came (milestone 2). */
  emote: { gesture: "bow" | "salute" | "fist"; at: number } | null;
  /** The latest gesture this player made. */
  emoteSent: { gesture: "bow" | "salute" | "fist"; at: number } | null;
  /** Co-located Mixed Reality: the board width shared for the real table, or null. */
  tableWidth: number | null;
}

/** The result as the match's own game reports it: a forfeit is a resignation there (the online panel says which). */
export function matchResultOf(result: OnlineResult): GameResult {
  return { winner: result.winner, reason: result.reason === "abandoned" ? "resignation" : result.reason };
}

const promotionOf = (uci: string): PieceKind | undefined => parseUci(uci)?.promotion;

export interface OnlineMatchLinkOptions {
  code: string;
  session: OnlineSession;
  transport: OnlineTransport;
  selfName: string;
  /** The clock this link's view stamps (Date.now by default). */
  now?: () => number;
}

export class OnlineMatchLink {
  readonly code: string;
  readonly session: OnlineSession;
  readonly transport: OnlineTransport;
  private readonly selfName: string;
  private readonly now: () => number;
  private controller: GameController | null = null;
  private releaseController: (() => void)[] = [];
  private queue: { game: number; ply: number; uci: string }[] = [];
  private restoreTo: readonly string[] | null = null;
  private playing = false;
  private bothReady = false;
  private fieldIsReady = false;
  private status: TransportStatus = "connecting";
  private emoteSeen: OnlineView["emote"] = null;
  private emoteSent: OnlineView["emote"] = null;
  private lastEmote = -Infinity;
  private view: OnlineView;
  private readonly listeners = new Set<() => void>();
  private newGame: ((start: GameStart) => void) | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: OnlineMatchLinkOptions) {
    this.code = options.code;
    this.session = options.session;
    this.transport = options.transport;
    this.selfName = options.selfName;
    this.now = options.now ?? (() => Date.now());
    this.view = this.buildView();
    this.unsubscribe.push(this.session.subscribe(event => this.onSession(event)));
    this.unsubscribe.push(this.transport.subscribe(event => { if (event.type === "status") { this.status = event.status; this.refresh(); } }));
  }

  // ------------------------------------------------------------------ for the match (MatchExperience.tsx)

  /** The side this player plays in the current game. */
  get side(): Side { return this.session.getState().side ?? "w"; }

  /** What the controller's start takes from the online game: this player's side and the game's seed. */
  startOptions(): { playerColor: Side; seed?: number } {
    const game = this.session.getState().game;
    return { playerColor: this.side, ...(game ? { seed: game.seed } : {}) };
  }

  /** Called with a rematch the two players agreed: the match begins the next game in place. */
  onNewGame(run: ((start: GameStart) => void) | null): void { this.newGame = run; }

  /** The match made its controller: online moves go through it from now on. Returns the function that lets go. */
  attach(controller: GameController): () => void {
    this.detach();
    this.controller = controller;
    controller.setRemoteOpponent(true);
    this.releaseController = [
      controller.on("move", (event) => this.onLocalMove(event)),
      controller.on("settled", (event) => {
        // This side's move has been shown: the opponent's turn starts here, credited the time the move takes to reach them.
        if (event.color === this.side) this.creditOpponent();
        this.pump();
      }),
      controller.on("gameover", (result) => {
        // This player's own clock ran out: their game is the judge of that, and says so to the other.
        if (result.reason === "timeout" && result.winner !== this.side) this.session.localTimeout();
      }),
      controller.on("reset", () => { this.queue = []; this.restoreTo = null; this.playing = false; }),
    ];
    return () => this.detach();
  }

  /**
   * This screen's battlefield is staged and its game begun (held): the opponent is told, and once both are ready
   * the hold is let go and the clocks run.
   */
  fieldReady(): void {
    this.fieldIsReady = true;
    this.session.markReady();
    this.release();
  }

  resign(): void { this.session.resign(); }
  offerDraw(): void { this.session.offerDraw(); }
  answerDraw(accept: boolean): void { this.session.answerDraw(accept); }
  /** Asks for (or agrees to) another game; the host starts it once both agree. */
  offerRematch(): void { this.session.offerRematch(); }
  answerRematch(accept: boolean): void { this.session.answerRematch(accept); }
  emote(gesture: "bow" | "salute" | "fist"): void {
    // A gesture now and then, not a stream of them.
    const now = this.now();
    if (now - this.lastEmote < 1500) return;
    this.lastEmote = now;
    this.session.emote(gesture);
    this.emoteSent = { gesture, at: now };
    this.refresh();
  }
  /** Co-located Mixed Reality: the host's board width on the shared table (the guest's board takes it). */
  shareTable(width: number): void { this.session.shareTable(width); }

  /**
   * The finished game as its replay should keep it (shared/play/online/replay-record.ts): the moves both players
   * agreed on, with this board's combat records wherever its game is that game.
   */
  replaySnapshot(snapshot: GameSnapshot): GameSnapshot {
    const record = this.session.getState().moves;
    return record.length ? { ...snapshot, pgn: onlineReplayPgn(snapshot.pgn, record).pgn } : snapshot;
  }

  // ------------------------------------------------------------------ for the HUD (React)

  getView = (): OnlineView => this.view;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  /** Leaves the room for good (Back to Play, Leave room). */
  dispose(): void {
    this.detach();
    this.session.leave();
    for (const stop of this.unsubscribe.splice(0)) stop();
    this.transport.close();
    this.listeners.clear();
  }

  // ------------------------------------------------------------------ inside

  private detach(): void {
    for (const release of this.releaseController.splice(0)) release();
    this.controller?.setRemoteOpponent(false);
    this.controller = null;
  }

  private onLocalMove(event: MoveEvent): void {
    // The opponent's moves come through here too (they are played on this board): only this player's are sent.
    if (event.color !== this.side) return;
    const snapshot = this.controller!.getSnapshot();
    const clocks = snapshot.clock.enabled ? { w: Math.round(snapshot.clock.whiteMs), b: Math.round(snapshot.clock.blackMs) } : null;
    this.session.localMove(toUci({ from: event.from, to: event.to, promotion: event.promotion }), clocks);
  }

  private onSession(event: SessionEvent): void {
    switch (event.type) {
      case "remote-move": this.queue.push({ game: event.game, ply: event.ply, uci: event.uci }); this.pump(); break;
      case "restore": this.restoreTo = event.moves; this.queue = []; this.pump(); break;
      case "clocks": {
        const opponent = this.side === "w" ? "b" : "w";
        this.controller?.setClock(opponent, event.clocks[opponent]);
        break;
      }
      case "result": this.controller?.concludeOnline(matchResultOf(event.result)); break;
      case "both-ready": this.bothReady = true; this.release(); break;
      case "start": {
        // A rematch: the match begins the next game on the battlefield already up.
        this.bothReady = false; this.fieldIsReady = false; this.queue = []; this.restoreTo = null;
        if (event.start.game > 1) this.newGame?.(event.start);
        break;
      }
      case "emote": this.emoteSeen = { gesture: event.gesture, at: this.now() }; break;
      default: break;
    }
    this.refresh();
  }

  /** Lets go of the held start once both battlefields are up. */
  private release(): void {
    const controller = this.controller;
    if (!controller || !this.bothReady || !this.fieldIsReady) return;
    if (controller.getSnapshot().status === "playing" && controller.isPaused()) controller.setPaused(false);
    this.pump();
  }

  /** Plays what is queued, one move at a time, whenever the board is free. */
  private pump(): void {
    const controller = this.controller;
    if (!controller || this.playing) return;
    const snapshot = controller.getSnapshot();
    if (snapshot.busy || snapshot.status === "idle") return;
    const game = this.session.getState().game?.game ?? 0;
    if (this.restoreTo) {
      const moves = this.restoreTo.map(uci => parseUci(uci)!).filter(Boolean);
      if (controller.restoreMoves(moves)) { this.restoreTo = null; this.queue = []; }
      return;
    }
    if (snapshot.status !== "playing") return;
    this.queue = this.queue.filter(item => item.game === game);
    const next = this.queue[0];
    if (!next) return;
    if (next.ply < snapshot.moves.length) { this.queue.shift(); this.pump(); return; }
    // The board is behind or ahead of the record: it is put at the record.
    if (next.ply > snapshot.moves.length || !this.boardMatchesRecord(snapshot.moves.length)) { this.restoreTo = this.session.getState().moves.slice(0, next.ply + 1); this.queue = []; this.pump(); return; }
    if (snapshot.paused) return;
    const move = parseUci(next.uci);
    if (!move) { this.queue.shift(); return; }
    this.queue.shift();
    this.playing = true;
    void controller.playRemote(move.from, move.to, promotionOf(next.uci)).then((ok) => {
      this.playing = false;
      if (!ok && this.controller === controller && controller.getSnapshot().status === "playing") this.restoreTo = this.session.getState().moves;
      this.pump();
    });
  }

  private boardMatchesRecord(plies: number): boolean {
    const record = this.session.getState().moves;
    const board = this.controller!.getSnapshot().moves;
    for (let i = 0; i < plies; i++) {
      const move = board[i]!;
      if (record[i] !== toUci({ from: move.from, to: move.to, promotion: move.promotion })) return false;
    }
    return true;
  }

  private creditOpponent(): void {
    const controller = this.controller!;
    const snapshot = controller.getSnapshot();
    if (!snapshot.clock.enabled || snapshot.status !== "playing") return;
    const opponent = this.side === "w" ? "b" : "w";
    const shown = opponent === "w" ? snapshot.clock.whiteMs : snapshot.clock.blackMs;
    controller.setClock(opponent, creditedClock(shown, this.session.getState().roundTrip, snapshot.clock.initialMs));
  }

  private refresh(): void {
    this.view = this.buildView();
    for (const listener of [...this.listeners]) listener();
  }

  private buildView(): OnlineView {
    const s: SessionState = this.session.getState();
    const opponentSide = s.side ? (s.side === "w" ? "b" : "w") : null;
    const offer = (value: { by: Side } | null) => !value || !s.side ? "none" as const : value.by === s.side ? "sent" as const : "received" as const;
    return {
      code: this.code, transport: this.transport.kind, status: this.status, side: s.side,
      selfName: this.selfName, opponentName: this.session.opponentName ?? "", opponentSide,
      opponentPresent: s.opponentPresent, opponentAwaySince: s.opponentAwaySince, reconnectWindowMs: 60_000,
      waitingForOpponent: !!s.game && !!opponentSide && !s.ready[opponentSide] && !s.result,
      myTurn: this.session.myTurn,
      drawOffer: offer(s.drawOffer), rematchOffer: offer(s.rematchOffer),
      result: s.result, incompatible: s.incompatible, repairs: s.repairs, emote: this.emoteSeen, emoteSent: this.emoteSent, tableWidth: s.tableWidth,
    };
  }
}
