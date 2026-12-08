import { useEffect, useRef, useState } from 'react';
import {
  friendInviteLink, friendMatchReady, inviteFromInput,
  type FriendDuel, type FriendDuelSummary, type FriendMode, type PlayableFriendDuel,
} from '../../../../shared/play/friend/duel';
import { useMenuLocale } from '../../MenuLocale';
import { publicUrl } from '../../public-url';
import { friendApi, watchFriendDuel } from './friend-api';
import RoyalLobbyPanel from './RoyalLobbyPanel';
import './friend.css';

const eclipseArt = '/assets/play/scene-01-card.webp';
const royalArt = '/assets/environments/card-browse-1600.webp';

export default function FriendLobby({ onOpen, onBack, reducedMotion }: {
  onOpen(duel: PlayableFriendDuel): void;
  onBack(): void;
  reducedMotion: boolean;
}) {
  const { t } = useMenuLocale();
  const host = window.crownfallFriendHost;
  const [selected, setSelected] = useState<FriendDuel | null>(null);
  const [inviteInput, setInviteInput] = useState(host?.invite ?? '');
  const [matches, setMatches] = useState<FriendDuelSummary[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFallback, setCopyFallback] = useState(false);
  const [clockMinutes, setClockMinutes] = useState<30 | null>(null);
  const createIds = useRef(new Map<string, string>());
  const inviteField = useRef<HTMLInputElement>(null);
  const active = useRef(false);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const savedHeading = useRef<HTMLHeadingElement>(null);
  const focusPage = useRef<'heading' | 'saved' | null>(null);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function load(offset = 0) {
    const page = await friendApi.list(offset);
    if (!active.current) return;
    setMatches(current => offset ? [...current, ...page.matches.filter(row => !current.some(existing => existing.id === row.id))] : page.matches);
    setNext(page.next);
    setLoaded(true);
  }

  useEffect(() => {
    if (!host?.signedIn) return;
    void load().catch(error => { if (active.current) setProblem(error.message); });
  }, [host?.signedIn]);

  const selectedId = selected?.id;
  const waitingDuel = !!selected && !selected.players.b && !selected.result;
  useEffect(() => {
    const target = focusPage.current === 'saved' ? savedHeading.current : pageHeading.current;
    if (focusPage.current && target) target.focus();
    focusPage.current = null;
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let closed = false;
    const refresh = () => void friendApi.read(selectedId).then(duel => {
      if (!closed) updateSelected(duel);
    }).catch(() => {});
    const stop = watchFriendDuel(selectedId, refresh);
    refresh();
    return () => { closed = true; stop(); };
  }, [selectedId]);

  function updateSelected(duel: FriendDuel) {
    if (!active.current) return;
    setSelected(current => current?.id === duel.id && current.revision < duel.revision ? duel : current);
  }

  const run = async (action: () => Promise<void>) => {
    if (working) return;
    setWorking(true);
    setProblem('');
    try { await action(); }
    catch (error) { if (active.current) setProblem(error instanceof Error ? error.message : 'The match service is unavailable.'); }
    finally { if (active.current) setWorking(false); }
  };

  const enter = (duel: FriendDuel) => {
    if (!active.current) return;
    setCopied(false);
    setCopyFallback(false);
    if (friendMatchReady(duel)) onOpen(duel);
    else {
      focusPage.current = 'heading';
      setSelected(duel);
    }
  };
  const create = (mode: FriendMode) => void run(async () => {
    const clock = mode === 'royal-command' ? clockMinutes : null;
    const key = `${mode}:${clock}`;
    const id = createIds.current.get(key) ?? crypto.randomUUID();
    createIds.current.set(key, id);
    const duel = await friendApi.create(id, mode, clock);
    createIds.current.delete(key);
    enter(duel);
  });
  const copyInvite = async (url: string) => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setCopyFallback(false); }
    catch { inviteField.current?.focus(); inviteField.current?.select(); setCopyFallback(true); }
  };
  const saved = () => {
    focusPage.current = 'saved';
    setSelected(null);
    void run(() => load());
  };
  const shareUrl = selected?.invite ? friendInviteLink(selected.postId, selected.invite) : null;
  const share = shareUrl && <div className="friend-share">
    <label className="friend-label">{t('Invite link')}<input ref={inviteField} value={shareUrl} readOnly onFocus={event => event.currentTarget.select()} /></label>
    <button type="button" className="friend-secondary" onClick={() => void copyInvite(shareUrl)}>{t(copied ? 'Link copied' : 'Copy invite link')}</button>
    {copyFallback && <p role="status">{t('Use your device’s copy command on the selected link.')}</p>}
  </div>;
  const joinInvite = inviteFromInput(inviteInput);
  const join = () => {
    if (!joinInvite) return;
    void run(async () => {
      const duel = await friendApi.join(joinInvite);
      host?.clearInvite();
      if (active.current) setInviteInput('');
      enter(duel);
    });
  };

  const joinForm = <div className="friend-join">
    <label className="friend-label">{t('Invite link')}
      <input type="text" value={inviteInput} maxLength={1024} onChange={event => setInviteInput(event.currentTarget.value)}
        onKeyDown={event => { if (event.key === 'Enter' && !event.repeat) join(); }}
        placeholder={t('Paste a Reddit invite link')} />
    </label>
    <button type="button" className="friend-primary" disabled={working || !joinInvite} onClick={join}>{t('Join match')}</button>
  </div>;

  const matchPage = <div className="friend-page friend-page--matches" key="matches">
    <section aria-label={t('Join a match')}>
      <h2>{t('Join a match')}</h2>
      {joinForm}
    </section>
    <section className="friend-saved" aria-label={t('Saved matches')}>
      <h2 tabIndex={-1} ref={savedHeading}>{t('Saved matches')}</h2>
      {!loaded && !problem && <p role="status">{t('Loading saved matches…')}</p>}
      {!loaded && problem && <button type="button" className="friend-secondary" disabled={working} onClick={() => void run(() => load())}>{t('Retry')}</button>}
      {loaded && !matches.length && <p>{t('Your matches will appear here.')}</p>}
      <ul className="friend-matches">{matches.map(match => {
        const opponent = match.side ? match.players[match.side === 'w' ? 'b' : 'w'] : null;
        let status = 'Finished';
        if (!match.result) {
          if (match.royal) {
            status = !match.royal.started ? 'Waiting for teams' : match.royal.yourMove ? 'Your move'
              : match.royal.waitingForCouncil ? 'Council turn' : match.turn === match.side ? 'Teammate’s move' : 'Opposing team’s move';
          } else {
            status = !match.players.b ? 'Waiting for a friend' : match.turn === match.side ? 'Your move' : 'Friend’s move';
          }
        }
        const action = match.royal ? match.royal.started ? 'Open board' : 'Open lobby' : 'Open duel';
        return <li key={match.id}>
          <span>
            <strong>{match.royal ? t('Royal Command') : opponent ?? t('Open invitation')}</strong>
            {match.royal && opponent && <small>{opponent}</small>}
            <small>{t(status)}</small>
          </span>
          <button type="button" className="friend-secondary" disabled={working} onClick={() => void run(async () => enter(await friendApi.read(match.id)))}>{t(action)}</button>
        </li>;
      })}</ul>
      {next !== null && <button type="button" className="friend-secondary" disabled={working} onClick={() => void run(() => load(next))}>{t('More matches')}</button>}
    </section>
  </div>;

  const modePage = <div className="friend-page" key="modes">
    <h2>{t('Choose a mode')}</h2>
    <div className="friend-options">
      <article className="friend-mode">
        <img className="friend-mode-art" src={publicUrl(eclipseArt)} alt="" />
        <h3>{t('Duel')} <small>1v1</small></h3>
        <p>{t('Command your whole army on Eclipse.')}</p>
        <button type="button" className="friend-primary" disabled={working} onClick={() => create('duel')}>{t('Create invite')}</button>
      </article>
      <article className="friend-mode">
        <img className="friend-mode-art" src={publicUrl(royalArt)} alt="" />
        <h3>{t('Royal Command')} <small>2v2</small></h3>
        <p>{t('Command eight pieces each. Agree on one move per turn.')}</p>
        <fieldset className="friend-clock">
          <legend>{t('Team clock')}</legend>
          <label><input type="radio" name="royal-clock" checked={clockMinutes === null} disabled={working} onChange={() => setClockMinutes(null)} />{t('Untimed')}</label>
          <label><input type="radio" name="royal-clock" checked={clockMinutes === 30} disabled={working} onChange={() => setClockMinutes(30)} />{t('30 minutes per team')}</label>
        </fieldset>
        <button type="button" className="friend-primary" disabled={working} onClick={() => create('royal-command')}>{t('Create Royal Command')}</button>
      </article>
    </div>
  </div>;

  return <section className="friend-lobby" aria-label={t('Multiplayer')} data-reduced-motion={reducedMotion || undefined}>
    <div className="friend-frame">
      <header className="friend-header">
        <h1 ref={pageHeading} tabIndex={-1}>{t(selected?.royal ? 'Royal Command' : selected ? 'Duel' : 'Multiplayer')}</h1>
        <button type="button" className="friend-back" onClick={onBack}>{t('Back to Play')}</button>
      </header>
      {problem && <p className="friend-notice" role="alert">{t(problem)}</p>}
      {!host?.signedIn ? <div className="friend-book">
        <div className="friend-page friend-frontispiece"><img src={publicUrl(eclipseArt)} alt="" /></div>
        <div className="friend-page friend-book-message">
          <h2>{t('Play a Friend')}</h2>
          <p>{t(host ? 'Sign in to Reddit to create, join, or resume a match.' : 'Open a Crownfall Reddit post to play with a friend.')}</p>
          {host && <button type="button" className="friend-primary" onClick={host.signIn}>{t('Sign in to Reddit')}</button>}
        </div>
      </div> : selected?.royal ? <RoyalLobbyPanel
        lobby={selected.royal} invite={share} working={working}
        onSeat={seat => void run(async () => updateSelected(await friendApi.selectSeat(selected.id, seat)))}
        onLead={seat => void run(async () => updateSelected(await friendApi.lead(selected.id, seat)))}
        onReady={(seat, ready) => void run(async () => updateSelected(await friendApi.ready(selected.id, seat, ready)))}
        onOpen={() => enter(selected)} onSaved={saved}
      /> : selected ? <div className="friend-book">
        <div className="friend-page friend-frontispiece">
          <img src={publicUrl(eclipseArt)} alt="" />
          <p>{t('Eclipse')}</p>
        </div>
        <div className="friend-page friend-book-message">
          <h2>{t(waitingDuel ? 'Invite a friend' : 'Your friend has joined')}</h2>
          {shareUrl && <p>{t('Send this link to your friend. Your duel will be here when you return.')}</p>}
          {share}
          <p role="status">{t(waitingDuel ? 'Waiting for your friend to join…' : 'Both players can now open the board.')}</p>
          <div className="friend-actions">
            <button type="button" className="friend-secondary" onClick={saved}>{t('Saved matches')}</button>
            {!waitingDuel && <button type="button" className="friend-primary" onClick={() => enter(selected)}>{t('Open duel')}</button>}
          </div>
        </div>
      </div> : <div className="friend-book">
        {host.invite ? [matchPage, modePage] : [modePage, matchPage]}
      </div>}
    </div>
  </section>;
}
