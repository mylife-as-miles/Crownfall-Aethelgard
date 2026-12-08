import { friendMatchReady, type FriendDuel, type PlayableFriendDuel } from '../../../../shared/play/friend/duel';
import { parseUci, toUci } from '../../../../shared/play/online/position';
import type { GameController } from '../../../../web/src/core/gameController';
import { friendApi, watchFriendDuel } from './friend-api';

interface FriendView { duel: PlayableFriendDuel; receivedAt: number; saving: boolean; problem: string | null }
const reconnectNotice = 'Connection interrupted. Reconnecting…';

export class FriendMatchLink {
  private controller: GameController | null = null;
  private release: (() => void) | null = null;
  private ready = false;
  private animating = false;
  private closed = false;
  private refreshing = false;
  private refreshAgain = false;
  private view: FriendView;
  private readonly listeners = new Set<() => void>();
  private disconnect: (() => void) | null = null;
  private clockExpiry: ReturnType<typeof setTimeout> | null = null;

  constructor(duel: PlayableFriendDuel) {
    this.view = { duel, receivedAt: Date.now(), saving: false, problem: null };
  }

  startOptions() { return { playerColor: this.view.duel.side, seed: this.view.duel.seed }; }
  getView = () => this.view;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  attach(controller: GameController): () => void {
    this.detach();
    this.controller = controller;
    this.disconnect = watchFriendDuel(this.view.duel.id, this.refresh);
    this.refresh();
    controller.setRemoteOpponent(true);
    controller.setRemoteMoveAuthorizer(async (move) => {
      const { duel } = this.view;
      const uci = toUci(move);
      if (this.closed || !this.ready || this.view.saving || move.ply !== duel.moves.length || duel.result) {
        this.refresh();
        return false;
      }
      const council = duel.royal?.council;
      if (council && !council.decision) {
        const saved = await this.save(() => friendApi.suggest(duel.id, move.ply, uci), 'Could not send the proposal.');
        const sent = saved?.royal?.council?.proposals.some(proposal => proposal.by === duel.royal?.seat && proposal.uci === uci);
        return sent && this.controller === controller ? 'suggested' : false;
      }
      if (duel.royal && (!council?.decision || council.decision.owner !== duel.royal.seat || council.decision.uci !== uci)) {
        this.publish({ problem: 'The approved move belongs to its piece owner.' });
        return false;
      }
      const saved = await this.save(() => friendApi.move(duel.id, move.ply, uci), 'Could not save the move.');
      return this.controller === controller && saved?.moves[move.ply] === uci;
    });
    this.release = controller.on('state', () => queueMicrotask(() => this.pump()));
    return () => { if (this.controller === controller) this.detach(); };
  }

  fieldReady(): void {
    const controller = this.controller;
    if (!controller) return;
    this.ready = true;
    if (this.view.duel.moves.length) this.restore(controller, this.view.duel.moves);
    controller.setPaused(false);
    this.watchClockExpiry();
    this.pump();
  }

  approveProposal = (uci: string): void => { this.decide(uci, false); };
  resolveProposal = (uci: string): void => { this.decide(uci, true); };

  executeProposal = (): void => {
    const { royal } = this.view.duel;
    const decision = royal?.council?.decision;
    if (!decision || decision.owner !== royal?.seat) return;
    const move = parseUci(decision.uci);
    if (move) void this.controller?.tryMove(move.from, move.to, move.promotion);
  };

  resign(): void {
    const { id, royal, side } = this.view.duel;
    if (royal && (!royal.council || royal.lead[side] !== royal.seat)) return;
    void this.save(() => friendApi.resign(id), 'Could not save the resignation.');
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.detach();
    this.listeners.clear();
  }

  private detach(): void {
    this.clearClockExpiry();
    this.disconnect?.();
    this.disconnect = null;
    this.release?.();
    this.release = null;
    this.controller?.setRemoteMoveAuthorizer(null);
    this.controller?.setRemoteOpponent(false);
    this.controller = null;
    this.ready = false;
    this.animating = false;
  }

  private publish(patch: Partial<FriendView>): void {
    if (this.closed) return;
    this.view = { ...this.view, ...patch };
    this.listeners.forEach(listener => listener());
  }

  private receive(duel: FriendDuel): void {
    const current = this.view.duel;
    if (this.closed || duel.id !== current.id || duel.side !== current.side || !friendMatchReady(duel) || duel.revision < current.revision) return;
    if (duel.revision === current.revision && duel.royal?.clock && current.royal?.clock
      && duel.royal.clock.serverNow < current.royal.clock.serverNow) return;
    const keepProblem = duel.revision === current.revision && this.view.problem !== reconnectNotice;
    this.publish({ duel, receivedAt: Date.now(), problem: keepProblem ? this.view.problem : null });
    this.watchClockExpiry();
    this.pump();
  }

  private clearClockExpiry(): void {
    if (this.clockExpiry !== null) clearTimeout(this.clockExpiry);
    this.clockExpiry = null;
  }

  private watchClockExpiry(): void {
    this.clearClockExpiry();
    const { duel, receivedAt } = this.view;
    const clock = duel.royal?.clock;
    if (!this.ready || !clock || clock.turnSince === null || duel.result) return;
    const turn = duel.moves.length % 2 ? 'b' : 'w';
    const remaining = clock.remainingMs[turn] - (Date.now() - receivedAt);
    this.clockExpiry = setTimeout(this.refresh, Math.max(500, remaining + 150));
  }

  private decide(uci: string, tieBreak: boolean): void {
    const { id, moves, royal } = this.view.duel;
    if (!royal?.council || royal.council.decision) return;
    void this.save(() => friendApi.council(id, moves.length, uci, tieBreak), 'Could not save the council decision.');
  }

  private async save(request: () => Promise<FriendDuel>, fallback: string): Promise<FriendDuel | null> {
    if (this.closed || !this.ready || this.view.saving || this.view.duel.result) return null;
    this.publish({ saving: true, problem: null });
    try {
      const duel = await request();
      this.receive(duel);
      return this.closed ? null : duel;
    } catch (error) {
      this.publish({ problem: error instanceof Error ? error.message : fallback });
      this.refresh();
      return null;
    } finally {
      this.publish({ saving: false });
      this.pump();
    }
  }

  private refresh = (): void => {
    if (this.closed) return;
    if (this.refreshing) { this.refreshAgain = true; return; }
    this.refreshing = true;
    void friendApi.read(this.view.duel.id).then(duel => this.receive(duel)).catch(() => {
      this.publish({ problem: reconnectNotice });
    }).finally(() => {
      this.refreshing = false;
      if (this.refreshAgain) { this.refreshAgain = false; this.refresh(); }
    });
  };

  private restore(controller: GameController, moves: readonly string[]): void {
    const parsed = moves.map(parseUci);
    if (parsed.every(move => move !== null)) controller.restoreMoves(parsed);
  }

  private pump(): void {
    const controller = this.controller;
    if (!controller || !this.ready || this.animating || this.view.saving || controller.isAwaitingRemoteMove) return;
    const board = controller.getSnapshot();
    if (board.busy || board.status !== 'playing') return;
    const { duel } = this.view;
    const length = board.moves.length;
    const matches = board.moves.every((move, index) => toUci(move) === duel.moves[index]);
    if (!matches || duel.moves.length - length > 1 || (duel.moves.length > length && board.turn === duel.side && !duel.royal)) {
      this.restore(controller, duel.moves);
    } else if (duel.moves.length > length) {
      const move = parseUci(duel.moves[length]);
      if (!move) return;
      this.animating = true;
      void controller.playRemote(move.from, move.to, move.promotion, !!duel.royal).then(played => {
        if (!played && this.controller === controller) this.restore(controller, this.view.duel.moves);
      }).finally(() => {
        if (this.controller !== controller) return;
        this.animating = false;
        this.pump();
      });
      return;
    }
    if (duel.result) controller.concludeOnline(duel.result);
  }
}
