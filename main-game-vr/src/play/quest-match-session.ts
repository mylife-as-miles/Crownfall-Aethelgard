import { Chess, type Move, type Square } from 'chess.js';
import type { MatchConfig } from '../../../shared/play/match';
import { INITIAL_SHOWCASE_FRAME } from '../../../shared/showcase/records';
import type { ShowcaseFrame, ShowcasePiece } from '../../../shared/showcase/types';

const SQUARE = /^[a-h][1-8]$/;
function openingFrame(game: Chess): ShowcaseFrame {
  const pieces: ShowcasePiece[] = [];
  for (const row of game.board()) for (const piece of row) if (piece) {
    pieces.push({ id: `${piece.color}-${piece.type}-${piece.square}`, color: piece.color, type: piece.type, square: piece.square });
  }
  return { ply: 0, fen: game.fen(), turn: game.turn(), check: game.isCheck(), pieces, move: null };
}

/** Advance stable piece identities without replay parsing or a 200-ply replay limit. */
function nextFrame(previous: ShowcaseFrame, game: Chess, move: Move): ShowcaseFrame {
  const pieces = new Map(previous.pieces.map(piece => [piece.square, piece]));
  const actor = pieces.get(move.from);
  if (!actor) throw new Error('The live board has lost a piece identity.');
  pieces.delete(move.from); pieces.delete(move.to);
  if (move.flags.includes('e')) pieces.delete(`${move.to[0]}${move.from[1]}`);
  if (move.flags.includes('k') || move.flags.includes('q')) {
    const kingSide = move.flags.includes('k'), from = `${kingSide ? 'h' : 'a'}${move.from[1]}`;
    const to = `${kingSide ? 'f' : 'd'}${move.from[1]}`, rook = pieces.get(from);
    if (!rook) throw new Error('The castling rook is missing.');
    pieces.delete(from); pieces.set(to, { ...rook, square: to });
  }
  pieces.set(move.to, { ...actor, square: move.to, type: move.promotion || actor.type });
  return {
    ply: previous.ply + 1, fen: game.fen(), turn: game.turn(), check: game.isCheck(), pieces: [...pieces.values()],
    move: { from: move.from, to: move.to, san: move.san, color: move.color, piece: move.piece,
      ...(move.captured ? { captured: move.captured } : {}), ...(move.promotion ? { promotion: move.promotion } : {}), flags: move.flags },
  };
}
export type MatchColor = 'w' | 'b';
export type Promotion = 'q' | 'r' | 'b' | 'n';
export interface QuestMatchSnapshot {
  readonly fen: string;
  readonly frame: ShowcaseFrame;
  readonly turn: MatchColor;
  readonly selected: string | null;
  readonly legalTargets: readonly string[];
  readonly promotion: { from: string; to: string } | null;
  readonly lastMove: string;
  readonly outcome: string;
  readonly clocks: Readonly<Record<MatchColor, number>> | null;
  readonly thinking: boolean;
  readonly ply: number;
}

/** Chess rules and clocks stay independent of the Quest mesh and input system. */
export class QuestMatchSession {
  readonly game = new Chess();
  private selected: Square | null = null;
  private promotion: { from: Square; to: Square } | null = null;
  private resigned: MatchColor | null = null;
  private timedOut: MatchColor | null = null;
  private remaining: Record<MatchColor, number> | null;
  private clockHistory: Record<MatchColor, number>[] = [];
  private frameHistory: ShowcaseFrame[] = [];
  private cachedFrame: ShowcaseFrame = INITIAL_SHOWCASE_FRAME;
  thinking = false;

  constructor(readonly config: MatchConfig) {
    this.remaining = config.clockMinutes === null ? null : { w: config.clockMinutes * 60, b: config.clockMinutes * 60 };
  }

  get finished(): boolean { return !!this.resigned || !!this.timedOut || this.game.isGameOver(); }
  get canHumanMove(): boolean { return !this.finished && !this.thinking && (this.config.mode === 'local-duel' || this.game.turn() === this.config.playerColor); }
  get fen(): string { return this.game.fen(); }
  get turn(): MatchColor { return this.game.turn(); }
  get timeLeft(): Record<MatchColor, number> | null { return this.remaining && { ...this.remaining }; }
  get pendingPromotion(): boolean { return this.promotion !== null; }

  /** Returns true when the visible board or selection changed. */
  select(square: string): boolean {
    if (!this.canHumanMove || this.promotion || !SQUARE.test(square)) return false;
    const to = square as Square;
    if (this.selected && this.selected !== to) {
      const choices = this.game.moves({ square: this.selected, verbose: true }).filter(move => move.to === to);
      if (choices.length) {
        if (choices.some(move => move.promotion)) { this.promotion = { from: this.selected, to }; return true; }
        return this.move(this.selected, to);
      }
    }
    const piece = this.game.get(to);
    this.selected = piece?.color === this.game.turn() ? to : null;
    return true;
  }

  promote(piece: Promotion): boolean {
    if (!this.promotion || !['q', 'r', 'b', 'n'].includes(piece)) return false;
    const { from, to } = this.promotion;
    return this.move(from, to, piece);
  }

  /** Also used by the computer, after its reply has been checked against the current FEN. */
  move(from: string, to: string, promotion?: Promotion): boolean {
    if (this.finished || !SQUARE.test(from) || !SQUARE.test(to)) return false;
    try {
      const legal = this.game.moves({ square: from as Square, verbose: true }).some(item => item.to === to && (item.promotion || undefined) === promotion);
      if (!legal) return false;
      if (this.cachedFrame.fen !== this.game.fen() && this.cachedFrame.ply === 0) this.cachedFrame = openingFrame(this.game);
      const move = this.game.move({ from, to, ...(promotion ? { promotion } : {}) });
      if (this.remaining) this.clockHistory.push({ ...this.remaining });
      this.frameHistory.push(this.cachedFrame);
      this.cachedFrame = nextFrame(this.cachedFrame, this.game, move);
      this.selected = null; this.promotion = null;
      return true;
    } catch { return false; }
  }

  tick(seconds: number): boolean {
    if (this.finished || !Number.isFinite(seconds) || seconds <= 0 || !this.remaining) return false;
    const side = this.game.turn();
    this.remaining[side] = Math.max(0, this.remaining[side] - seconds);
    if (this.remaining[side] === 0) { this.timedOut = side; this.thinking = false; }
    return true;
  }

  resign(): void { if (!this.finished) { this.resigned = this.game.turn(); this.thinking = false; } }

  undo(): boolean {
    if (!this.game.history().length) return false;
    this.game.undo();
    this.cachedFrame = this.frameHistory.pop() || INITIAL_SHOWCASE_FRAME;
    let previousClock = this.clockHistory.pop();
    if (this.config.mode === 'classic' && this.game.history().length && this.game.turn() !== this.config.playerColor) {
      this.game.undo(); this.cachedFrame = this.frameHistory.pop() || INITIAL_SHOWCASE_FRAME; previousClock = this.clockHistory.pop();
    }
    this.remaining = previousClock
      ? { ...previousClock }
      : this.config.clockMinutes === null ? null : { w: this.config.clockMinutes * 60, b: this.config.clockMinutes * 60 };
    this.selected = null; this.promotion = null; this.resigned = null; this.timedOut = null; this.thinking = false;
    return true;
  }

  snapshot(): QuestMatchSnapshot {
    if (this.cachedFrame.fen !== this.game.fen() && this.cachedFrame.ply === 0) this.cachedFrame = openingFrame(this.game);
    const frame = this.cachedFrame;
    const outcome = this.resigned ? `${this.resigned === 'w' ? 'Black' : 'White'} wins by resignation`
      : this.timedOut ? `${this.timedOut === 'w' ? 'Black' : 'White'} wins on time`
      : this.game.isCheckmate() ? `${this.game.turn() === 'w' ? 'Black' : 'White'} wins by checkmate`
      : this.game.isDraw() ? 'Draw' : '';
    return {
      fen: this.game.fen(), frame, turn: this.game.turn(), selected: this.selected,
      legalTargets: this.selected ? this.game.moves({ square: this.selected, verbose: true }).map(move => move.to) : [],
      promotion: this.promotion, lastMove: frame.move?.san || '', outcome,
      clocks: this.timeLeft, thinking: this.thinking, ply: frame.ply,
    };
  }
}
