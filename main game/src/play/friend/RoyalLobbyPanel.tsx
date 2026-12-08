import { useId, type ReactNode } from 'react';
import { ROYAL_TEAMS, royalSide, type RoyalLobby, type RoyalSeat } from '../../../../shared/play/friend/duel';
import { useMenuLocale } from '../../MenuLocale';
import { publicUrl } from '../../public-url';

const SIDES = ['w', 'b'] as const;
const TEAMS = {
  w: { title: 'White', kingdom: 'Aethelgard', banner: '/assets/play/kingdoms/flag-0-still.webp' },
  b: { title: 'Black', kingdom: 'Solforiz', banner: '/assets/play/kingdoms/flag-1-still.webp' },
} as const;
const ROLES = {
  w1: { seat: 'White Queen', piece: 'Queen', glyph: '♕', vote: 'Elect Queen' },
  w2: { seat: 'White King', piece: 'King', glyph: '♔', vote: 'Elect King' },
  b1: { seat: 'Black Queen', piece: 'Queen', glyph: '♛', vote: 'Elect Queen' },
  b2: { seat: 'Black King', piece: 'King', glyph: '♚', vote: 'Elect King' },
} as const;

interface RoyalLobbyPanelProps {
  lobby: RoyalLobby;
  invite: ReactNode;
  working: boolean;
  onSeat(seat: RoyalSeat | null): void;
  onLead(seat: RoyalSeat): void;
  onReady(seat: RoyalSeat, ready: boolean): void;
  onOpen(): void;
  onSaved(): void;
}

export default function RoyalLobbyPanel({ lobby, invite, working, onSeat, onLead, onReady, onOpen, onSaved }: RoyalLobbyPanelProps) {
  const { t } = useMenuLocale();
  const rosterId = useId();
  const { seat, seats, unseated, started, lead, clock } = lobby;
  const side = seat ? royalSide(seat) : null;
  const player = seat ? seats[seat] : null;
  const readyCount = Object.values(seats).filter(player => player?.ready).length;
  const teamLead = side ? lead[side] : null;
  const teamFilled = side && ROYAL_TEAMS[side].every(role => seats[role]);
  let readyHint = 'Your team has chosen its Council lead.';
  if (!seat) readyHint = 'Choose a team and a role.';
  else if (!teamFilled) readyHint = 'Waiting for your teammate to choose a role.';
  else if (!teamLead) readyHint = 'Agree on a Council lead to ready up.';
  else if (player?.ready) readyHint = 'Waiting for all four players to ready up.';

  return <section className="royal-room" aria-label={t('Royal Command lobby')}>
    <div className="royal-room-heading">
      {!started && <p>{t('Queen commands the queenside pieces. King commands the kingside pieces.')}</p>}
      <span>{t(clock ? '30 minutes per team' : 'Untimed')}</span>
    </div>
    <div className="friend-book friend-book--teams">
      {SIDES.map(team => (
        <section key={team} className="friend-page royal-team" data-team={team} aria-labelledby={`${rosterId}-${team}`}>
          <header className="royal-team-heading">
            <div>
              <p>{t(TEAMS[team].kingdom)}</p>
              <h2 id={`${rosterId}-${team}`}>{t(TEAMS[team].title)}</h2>
            </div>
            <img src={publicUrl(TEAMS[team].banner)} alt="" />
          </header>
          {ROYAL_TEAMS[team].map(role => {
            const occupant = seats[role];
            const self = role === seat;
            const occupantId = `${rosterId}-${role}-occupant`;
            const statusId = `${rosterId}-${role}-status`;
            return <button key={role} type="button" aria-label={t(ROLES[role].seat)}
              aria-describedby={`${occupantId} ${statusId}`} aria-pressed={self}
              disabled={working || started || (!!occupant && !self)}
              className="royal-seat" onClick={() => onSeat(role)}>
              <span className="royal-seat-icon" aria-hidden="true">{ROLES[role].glyph}</span>
              <span className="royal-seat-details">
                <strong>{t(ROLES[role].piece)}</strong>
                <small id={occupantId}>{occupant?.name ?? t('Open seat')}{self && ` · ${t('You')}`}</small>
              </span>
              <span id={statusId} className="royal-seat-state" data-ready={occupant?.ready || undefined}>
                {occupant?.ready ? t('Ready') : occupant && t('Seated')}
              </span>
            </button>;
          })}
          {lead[team] && <p className="royal-team-lead">
            {t('Council lead')} <strong>{seats[lead[team]]?.name}</strong>
          </p>}
          {!started && team === side && teamFilled && <fieldset className="royal-election">
            <legend>{t('Elect your Council lead')}</legend>
            <p>{t('Both teammates must agree. The lead breaks ties when you propose different moves.')}</p>
            <div className="friend-actions">
              {ROYAL_TEAMS[team].map(role => <button key={role} type="button" aria-label={t(ROLES[role].vote)}
                aria-pressed={player?.leadVote === role} disabled={working} className="friend-choice-button" onClick={() => onLead(role)}>
                {seats[role]?.name} <span>{t(ROLES[role].piece)}</span>
              </button>)}
            </div>
          </fieldset>}
        </section>
      ))}
    </div>
    <div className="royal-room-footer">
      <div>
        <div className="royal-ready" role="status">
          <strong>{started ? t('Teams ready') : <>{readyCount}/4 {t('ready')}</>}</strong>
          <p>{t(started ? 'The battlefield is ready to open.' : readyHint)}</p>
        </div>
        {unseated.length > 0 && <p className="royal-unseated">{t('Choosing a seat')} <strong>{unseated.join(', ')}</strong></p>}
      </div>
      <div className="friend-actions">
        <button type="button" className="friend-secondary" disabled={working} onClick={onSaved}>{t('Saved matches')}</button>
        {!started && seat && <button type="button" className="friend-secondary" disabled={working} onClick={() => onSeat(null)}>{t('Leave seat')}</button>}
        {started
          ? <button type="button" className="friend-primary" disabled={working} onClick={onOpen}>{t('Open board')}</button>
          : <button type="button" className="friend-primary" disabled={working || !seat || !teamLead} onClick={() => seat && onReady(seat, !player?.ready)}>
            {t(player?.ready ? 'Unready' : 'Ready')}
          </button>}
      </div>
      {!started && invite}
    </div>
  </section>;
}
