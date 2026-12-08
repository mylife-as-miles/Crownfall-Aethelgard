import type { FriendDuel } from '../../../../shared/play/friend/duel';
import { parseUci, toUci } from '../../../../shared/play/online/position';
import type { GameController } from '../../../../web/src/core/gameController';
import { friendApi, watchFriendDuel } from './friend-api';

interface FriendView { duel: FriendDuel; saving: boolean; problem: string | null }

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

  constructor(duel: FriendDuel) {
    this.view = { duel, saving: false, problem: null };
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
      this.publish({ saving: true, problem: null });
      try {
        const saved = await friendApi.move(duel.id, move.ply, uci);
        this.receive(saved);
        return !this.closed && this.controller === controller && saved.moves[move.ply] === uci;
      } catch (error) {
        this.publish({ problem: error instanceof Error ? error.message : 'Could not save the move.' });
        this.refresh();
        return false;
      } finally { this.publish({ saving: false }); }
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
    this.pump();
  }

  resign(): void {
    if (this.closed || this.view.saving || this.view.duel.result) return;
    this.publish({ saving: true, problem: null });
    void friendApi.resign(this.view.duel.id).then(duel => this.receive(duel)).catch(error => {
      this.publish({ problem: error instanceof Error ? error.message : 'Could not save the resignation.' });
      this.refresh();
    }).finally(() => { this.publish({ saving: false }); this.pump(); });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.detach();
    this.listeners.clear();
  }

  private detach(): void {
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
    if (this.closed || duel.revision < this.view.duel.revision) return;
    this.publish({ duel, problem: null });
    this.pump();
  }

  private refresh = (): void => {
    if (this.closed) return;
    if (this.refreshing) { this.refreshAgain = true; return; }
    this.refreshing = true;
    void friendApi.read(this.view.duel.id).then(duel => this.receive(duel)).catch(() => {
      this.publish({ problem: 'Connection interrupted. Reconnecting…' });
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
    if (!matches || duel.moves.length - length > 1 || (duel.moves.length > length && board.turn === duel.side)) {
      this.restore(controller, duel.moves);
    } else if (duel.moves.length > length) {
      const move = parseUci(duel.moves[length]);
      if (!move) return;
      this.animating = true;
      void controller.playRemote(move.from, move.to, move.promotion).then(played => {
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
