import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { GameController, type StartOptions } from '../../../web/src/core/gameController';
import { PIECE_LABEL, type EndReason, type Faction, type GameSnapshot, type PieceKind, type SquareId } from '../../../web/src/core/types';
import './styles.css';

const initialOptions: StartOptions = { mode: 'ai', difficulty: 'medium', playerColor: 'w', clockMinutes: null };
const squares = [...'87654321'].flatMap(rank => [...'abcdefgh'].map(file => `${file}${rank}`));
const centerPawn = squares.indexOf('e2');
const pieces: Record<PieceKind, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const promotionChoices = ['q', 'r', 'b', 'n'] as const;
const reasons: Record<EndReason, string> = {
  checkmate: 'Checkmate', stalemate: 'Stalemate', resignation: 'Resignation', timeout: 'Time expired',
  threefold: 'Threefold repetition', insufficient: 'Insufficient material', fiftymove: 'Fifty-move rule', objective: 'Objective complete', draw: 'Draw',
};
const sideName = (side: Faction) => side === 'w' ? 'White' : 'Black';

function Game() {
  const [game] = useState(() => new GameController());
  const [snapshot, setSnapshot] = useState(() => game.getSnapshot());
  const [options, setOptions] = useState(initialOptions);
  const activeOptions = useRef(initialOptions);
  const [selected, setSelected] = useState<SquareId | null>(null);
  const [cursor, setCursor] = useState(centerPawn);
  const [promotion, setPromotion] = useState<{ from: SquareId; to: SquareId } | null>(null);
  const [confirm, setConfirm] = useState<'resign' | 'restart' | null>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const promoteDialog = useRef<HTMLDialogElement>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const unsubscribe = game.on('state', setSnapshot);
    game.start(initialOptions);
    return () => { unsubscribe(); game.dispose(); };
  }, [game]);

  useEffect(() => {
    const dialog = promoteDialog.current;
    if (promotion && !dialog?.open) dialog?.showModal();
    else if (!promotion && dialog?.open) dialog.close();
  }, [promotion]);

  useEffect(() => {
    const dialog = confirmDialog.current;
    if (confirm && !dialog?.open) dialog?.showModal();
    else if (!confirm && dialog?.open) dialog.close();
  }, [confirm]);

  const board = new Map(game.getBoard().map(piece => [piece.square, piece]));
  const canMove = game.isHumanTurn();
  const legal = new Map((selected && canMove ? game.legalTargets(selected) : []).map(target => [target.to, target]));
  const canResign = snapshot.status === 'playing' && !snapshot.busy;
  const modeName = snapshot.mode === 'hotseat' ? 'Local Duel' : 'Classic';

  function focusSquare(index: number) {
    setCursor(index);
    cellRefs.current[index]?.focus();
  }

  function start(options: StartOptions) {
    setConfirm(null);
    setSelected(null);
    setPromotion(null);
    activeOptions.current = options;
    game.start(options);
    // Closing the dialog restores focus first, then the board receives it.
    window.requestAnimationFrame(() => focusSquare(centerPawn));
  }

  function chooseSquare(square: SquareId) {
    if (!canMove || promotion) return;
    const position = board.get(square);
    const target = legal.get(square);
    if (selected && target) {
      if (target.promotion) setPromotion({ from: selected, to: square });
      else {
        setSelected(null);
        void game.tryMove(selected, square);
      }
    } else {
      setSelected(position?.color === snapshot.turn && square !== selected ? square : null);
    }
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const row = Math.floor(index / 8), column = index % 8;
    const next = {
      ArrowLeft: column > 0 ? index - 1 : index,
      ArrowRight: column < 7 ? index + 1 : index,
      ArrowUp: row > 0 ? index - 8 : index,
      ArrowDown: row < 7 ? index + 8 : index,
      Home: row * 8,
      End: row * 8 + 7,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      focusSquare(next);
    } else if (event.key === 'Escape') {
      setSelected(null);
    }
  }

  const outcome = snapshot.result;
  const status = outcome ? (outcome.winner ? `${sideName(outcome.winner)} wins` : 'Draw')
    : snapshot.engineError ? 'Computer move interrupted'
      : snapshot.mode === 'ai' && snapshot.turn === 'b' ? 'Computer thinking'
        : `${sideName(snapshot.turn)} to move${snapshot.inCheck ? ' · Check' : ''}`;

  return <main className="game-shell">
    <header className="game-header">
      <h1>Crownfall <span>Aethelgard</span></h1>
      <p>{modeName}</p>
    </header>
    <div className="match">
      <section className="board-area" aria-label="Match">
        <div className="board" role="grid" aria-label="Chessboard" aria-describedby="board-help">
          {[...Array(8).keys()].map(row => <div className="board-row" role="row" key={row}>
            {squares.slice(row * 8, row * 8 + 8).map((square, column) => {
              const index = row * 8 + column;
              const piece = board.get(square);
              const target = legal.get(square);
              return <div className="board-cell" role="gridcell" key={square} aria-selected={selected === square}>
                <button
                  ref={element => { cellRefs.current[index] = element; }}
                  type="button"
                  className="square"
                  tabIndex={cursor === index ? 0 : -1}
                  aria-label={`${square}${piece ? `, ${sideName(piece.color)} ${PIECE_LABEL[piece.kind].toLowerCase()}` : ', empty'}${target ? ', legal move' : ''}`}
                  data-dark={(row + column) % 2 === 1 || undefined}
                  data-selected={selected === square || undefined}
                  data-legal={!!target || undefined}
                  data-capture={target?.capture || undefined}
                  data-recent={snapshot.lastMove?.from === square || snapshot.lastMove?.to === square || undefined}
                  onFocus={() => setCursor(index)}
                  onKeyDown={event => moveFocus(event, index)}
                  onClick={() => chooseSquare(square)}
                >
                  {column === 0 && <span className="rank-label" aria-hidden="true">{square[1]}</span>}
                  {row === 7 && <span className="file-label" aria-hidden="true">{square[0]}</span>}
                  {piece && <span className="piece" data-side={piece.color} aria-hidden="true">{pieces[piece.kind]}</span>}
                </button>
              </div>;
            })}
          </div>)}
        </div>
        <p className="board-help" id="board-help">Select a piece, then choose a highlighted square.</p>
      </section>
      <aside className="match-panel">
        <section className="match-status" aria-live="polite">
          <h2>{status}</h2>
          {outcome && <p>{reasons[outcome.reason]} · {Math.ceil(snapshot.sanList.length / 2)} moves</p>}
          {snapshot.lastMove && !outcome && <p>Last move <strong>{snapshot.sanList.at(-1)}</strong></p>}
        </section>
        {outcome ? <button className="button primary" type="button" onClick={() => start(activeOptions.current)}>Play again</button>
          : <div className="match-actions">
            {snapshot.engineError && <button className="button" type="button" onClick={() => game.setPaused(false)}>Retry computer</button>}
            <button className="button" type="button" disabled={!snapshot.canUndo} onClick={() => { setSelected(null); game.undo(); }}>Undo</button>
            <button className="button" type="button" disabled={!canResign} onClick={() => setConfirm('resign')}>Resign</button>
          </div>}
        <details className="match-options">
          <summary>Match options</summary>
          <form onSubmit={event => {
            event.preventDefault();
            if (snapshot.status === 'playing' && snapshot.sanList.length) setConfirm('restart');
            else start(options);
          }}>
            <label htmlFor="opponent">Opponent</label>
            <select id="opponent" value={options.mode} onChange={event => setOptions(current => ({ ...current, mode: event.target.value === 'hotseat' ? 'hotseat' : 'ai' }))}>
              <option value="ai">Computer</option>
              <option value="hotseat">Friend on this device</option>
            </select>
            {options.mode === 'ai' && <>
              <label htmlFor="difficulty">Computer strength</label>
              <select id="difficulty" value={options.difficulty} onChange={event => {
                const choice = event.target.value;
                if (choice === 'easy' || choice === 'medium' || choice === 'hard') setOptions(current => ({ ...current, difficulty: choice }));
              }}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </>}
            <button className="button" type="submit">Start a new match</button>
          </form>
        </details>
      </aside>
    </div>
    <dialog ref={promoteDialog} aria-labelledby="promotion-title" onCancel={() => setPromotion(null)}>
      <h2 id="promotion-title">Promote your pawn</h2>
      <div className="dialog-actions">
        {promotionChoices.map(kind => <button className="button" type="button" key={kind} onClick={() => {
          if (!promotion) return;
          setSelected(null);
          setPromotion(null);
          void game.tryMove(promotion.from, promotion.to, kind);
        }}>{PIECE_LABEL[kind]}</button>)}
        <button className="button" type="button" onClick={() => setPromotion(null)}>Cancel</button>
      </div>
    </dialog>
    <dialog ref={confirmDialog} aria-labelledby="confirm-title" onCancel={() => setConfirm(null)}>
      <h2 id="confirm-title">{confirm === 'resign' ? 'Resign this match?' : 'Start a new match?'}</h2>
      <div className="dialog-actions">
        <button className="button" type="button" onClick={() => setConfirm(null)}>Cancel</button>
        <button className="button primary" type="button" onClick={() => {
          if (confirm === 'restart') start(options);
          if (confirm === 'resign') {
            setConfirm(null);
            setSelected(null);
            game.resign();
          }
        }}>{confirm === 'resign' ? 'Resign' : 'Start new match'}</button>
      </div>
    </dialog>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Game />);
