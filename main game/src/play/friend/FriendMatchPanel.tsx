import { useEffect, useState } from 'react';
import { ROYAL_TEAMS, type PlayableFriendDuel, type RoyalProposal, type RoyalSeat } from '../../../../shared/play/friend/duel';
import { parseUci, sideAfter } from '../../../../shared/play/online/position';
import type { SquareId } from '../../../../web/src/core/types';
import { useMenuLocale } from '../../MenuLocale';
import type { FriendMatchLink } from './friend-match-link';
import '../online/OnlineMatchPanel.css';
import './FriendMatchPanel.css';

interface BoardPreview { from: SquareId; to: SquareId }
interface FriendMatchPanelProps {
  link: FriendMatchLink;
  view: ReturnType<FriendMatchLink['getView']>;
  busy?: boolean;
  previewMove?(move: BoardPreview | null): void;
}

const roleName = (seat: RoyalSeat) => seat === 'w1' || seat === 'b1' ? 'Queen' : 'King';
const displayMove = ({ uci }: RoyalProposal) => {
  const promotion = uci[4];
  return `${uci.slice(0, 2)}–${uci.slice(2, 4)}${promotion ? `=${promotion.toUpperCase()}` : ''}`;
};

function RoyalCouncil({ link, view, duel, seat, busy, previewMove }: FriendMatchPanelProps & {
  duel: PlayableFriendDuel & { royal: NonNullable<PlayableFriendDuel['royal']> };
  seat: RoyalSeat;
}) {
  const { t } = useMenuLocale();
  const { saving, problem } = view;
  const { royal, side } = duel;
  const { seats, council } = royal;
  const [preview, setPreview] = useState<string | null>();
  const teammate = ROYAL_TEAMS[side].find(candidate => candidate !== seat)!;
  const lead = royal.lead[side];
  const decision = council?.decision ?? null;
  const proposals = council?.proposals ?? [];
  const myProposal = proposals.find(proposal => proposal.by === seat);
  const theirProposal = proposals.find(proposal => proposal.by === teammate);
  const canResolve = lead === seat && !!myProposal && !!theirProposal && myProposal.uci !== theirProposal.uci;
  const isExecutor = decision?.owner === seat;
  const opponentTurn = sideAfter(duel.moves.length) !== side;
  const available = !busy && !saving;
  const candidate = preview === undefined ? decision?.uci : preview;
  const displayedPreview = decision ? decision.uci === candidate : proposals.some(proposal => proposal.uci === candidate);
  const selected = displayedPreview && candidate ? candidate : null;
  useEffect(() => {
    const move = !busy && selected ? parseUci(selected) : null;
    previewMove?.(move);
    return () => previewMove?.(null);
  }, [busy, selected, previewMove]);

  const player = (who: RoyalSeat) => seats[who]?.name ?? t(roleName(who));
  const status = problem ?? (busy ? 'Updating the board…'
    : saving ? 'Updating council…'
    : opponentTurn ? 'Opposing team’s move'
    : isExecutor ? 'Execute the approved move'
    : decision ? 'Waiting for the piece owner'
    : canResolve ? 'Your council needs a tie-break'
    : theirProposal ? 'Approve or propose a move'
    : myProposal ? 'Waiting for your teammate'
    : 'Choose a move to propose');
  const previewButton = (proposal: RoyalProposal) => (
    <button type="button" className="royal-notation" disabled={busy} aria-pressed={selected === proposal.uci}
      aria-label={`${t('Preview')} ${displayMove(proposal)}`} onClick={() => setPreview(selected === proposal.uci ? null : proposal.uci)}>
      {displayMove(proposal)}
    </button>
  );

  return <aside className="online-match royal-council" aria-label={t('Royal Council')}>
    <header className="royal-council-header">
      <h2>{t('Royal Council')}</h2>
      <p><strong>{t(roleName(seat))}</strong> · {royal.ownedSquares.length} {t(royal.ownedSquares.length === 1 ? 'piece' : 'pieces')}</p>
      <p>{t('Teammate')} <b>{player(teammate)}</b>{lead && <> · {t('Lead')} <b>{lead === seat ? t('You') : player(lead)}</b></>}</p>
    </header>
    <p className="online-match-line" data-tone={problem ? 'alert' : isExecutor || canResolve ? 'turn' : 'wait'} role="status">{t(status)}</p>
    {!opponentTurn && decision && <div className="royal-council-row">
      {previewButton(decision)}
      <div className="royal-row-details"><strong>{t('Approved move')}</strong><small>{t('Piece owner')} · {player(decision.owner)}</small></div>
      {isExecutor && <button type="button" className="royal-action" data-hud-primary=""
        aria-label={`${t('Execute')} ${displayMove(decision)}`} disabled={!available} onClick={link.executeProposal}>{t('Execute')}</button>}
    </div>}
    {!opponentTurn && !decision && proposals.length > 0 && <ul className="royal-proposals" aria-label={t('Move proposals')}>
      {proposals.map(proposal => <li key={proposal.by} className="royal-council-row">
        {previewButton(proposal)}
        <div className="royal-row-details"><strong>{proposal.by === seat ? t('Your proposal') : player(proposal.by)}</strong><small>{t('Piece owner')} · {player(proposal.owner)}</small></div>
        {(canResolve || proposal.by !== seat) && <button type="button" className="royal-action"
          aria-label={`${t(canResolve ? 'Break tie with' : 'Approve')} ${displayMove(proposal)}`} disabled={!available}
          onClick={() => { if (canResolve) link.resolveProposal(proposal.uci); else link.approveProposal(proposal.uci); }}>
          {t(canResolve ? 'Choose' : 'Approve')}
        </button>}
      </li>)}
    </ul>}
  </aside>;
}

export default function FriendMatchPanel(props: FriendMatchPanelProps) {
  const { t } = useMenuLocale();
  const { duel, saving, problem } = props.view;
  const turn = sideAfter(duel.moves.length);
  if (duel.result) return null;
  if (duel.royal) return duel.royal.seat ? <RoyalCouncil key={duel.moves.length} {...props} duel={{ ...duel, royal: duel.royal }} seat={duel.royal.seat} /> : null;
  const opponent = duel.players[duel.side === 'w' ? 'b' : 'w'];
  const status = problem ?? (saving ? 'Saving move…' : turn === duel.side ? 'Your move' : 'Friend’s move');
  return <aside className="online-match" aria-label={t('Friend duel')}>
    <div className="online-match-id"><small>{t('Play a Friend')}</small><strong>{opponent}</strong></div>
    <p className="online-match-line" data-tone={problem ? 'alert' : turn === duel.side ? 'turn' : 'wait'} role="status">{t(status)}</p>
  </aside>;
}
