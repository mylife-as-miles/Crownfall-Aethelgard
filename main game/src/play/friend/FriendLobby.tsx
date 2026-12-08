import { useEffect, useRef, useState } from 'react';
import { friendInviteLink, inviteFromInput, type FriendDuel, type FriendDuelSummary } from '../../../../shared/play/friend/duel';
import { useMenuLocale } from '../../MenuLocale';
import { friendApi, watchFriendDuel } from './friend-api';
import '../online/OnlineLobby.css';
import './friend.css';

export default function FriendLobby({ onOpen, onBack }: { onOpen(duel: FriendDuel): void; onBack(): void }) {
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
  const createId = useRef<string | null>(null);
  const inviteField = useRef<HTMLInputElement>(null);
  const active = useRef(false);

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
  const waiting = !!selected && !selected.players.b && !selected.result;
  useEffect(() => {
    if (!selectedId || !waiting) return;
    let closed = false;
    const refresh = () => void friendApi.read(selectedId).then(duel => {
      if (closed) return;
      setSelected(current => current?.id === duel.id && current.revision < duel.revision ? duel : current);
    }).catch(() => {});
    const stop = watchFriendDuel(selectedId, refresh);
    refresh();
    return () => { closed = true; stop(); };
  }, [selectedId, waiting]);

  const run = async (action: () => Promise<void>) => {
    if (working) return;
    setWorking(true);
    setProblem('');
    try { await action(); }
    catch (error) { if (active.current) setProblem(error instanceof Error ? error.message : 'The duel service is unavailable.'); }
    finally { if (active.current) setWorking(false); }
  };

  const enter = (duel: FriendDuel) => {
    if (!active.current) return;
    setCopied(false);
    setCopyFallback(false);
    if (duel.players.b || duel.result) onOpen(duel);
    else setSelected(duel);
  };
  const copyInvite = async (url: string) => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setCopyFallback(false); }
    catch { inviteField.current?.focus(); inviteField.current?.select(); setCopyFallback(true); }
  };
  const shareUrl = selected?.invite ? friendInviteLink(selected.postId, selected.invite) : null;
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

  return <section className="online-lobby friend-lobby" aria-label={t('Play a Friend')}>
    <div className="online-frame">
      <header className="online-header">
        <h1>{t('Play a Friend')}</h1>
        <button type="button" className="online-quiet-button" onClick={onBack}>{t('Back to Play')}</button>
      </header>
      {!host?.signedIn ? <div className="friend-card">
        <p>{t(host ? 'Sign in to Reddit to create, join, or resume a duel.' : 'Open a Crownfall Reddit post to play with a friend.')}</p>
        {host && <button type="button" className="online-cta" onClick={host.signIn}>{t('Sign in to Reddit')}</button>}
      </div> : selected ? <div className="friend-card">
        <h2>{t(waiting ? 'Invite a friend' : 'Your friend has joined')}</h2>
        {shareUrl && <>
          <p>{t('Send this link to your friend. Your duel will be here when you return.')}</p>
          <label className="friend-label">{t('Invite link')}<input ref={inviteField} value={shareUrl} readOnly onFocus={event => event.currentTarget.select()} /></label>
          <button type="button" className="online-cta" onClick={() => void copyInvite(shareUrl)}>{t(copied ? 'Link copied' : 'Copy invite link')}</button>
          {copyFallback && <p role="status">{t('Use your device’s copy command on the selected link.')}</p>}
        </>}
        <p role="status">{t(waiting ? 'Waiting for your friend to join…' : 'Both players can now open the board.')}</p>
        <div className="friend-actions">
          <button type="button" className="online-quiet-button" onClick={() => { setSelected(null); void run(() => load()); }}>{t('Saved matches')}</button>
          {!waiting && <button type="button" className="online-cta" onClick={() => enter(selected)}>{t('Open duel')}</button>}
        </div>
      </div> : <>
        <div className="friend-options">
          <div className="friend-card">
            <h2>{t('New duel')}</h2>
            <p>{t('Play on Eclipse. Take turns live or come back later.')}</p>
            <button type="button" className="online-cta" disabled={working} onClick={() => void run(async () => {
              const id = createId.current ??= crypto.randomUUID();
              const duel = await friendApi.create(id);
              createId.current = null;
              enter(duel);
            })}>{t('Create invite')}</button>
          </div>
          <div className="friend-card">
            <h2>{t('Join a duel')}</h2>
            <label className="friend-label">{t('Invite link')}<input type="text" value={inviteInput} maxLength={1024} onChange={event => setInviteInput(event.currentTarget.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.repeat) join(); }} placeholder={t('Paste a Reddit invite link')} /></label>
            <button type="button" className="online-cta" disabled={working || !joinInvite} onClick={join}>{t('Join duel')}</button>
          </div>
        </div>
        <section className="friend-card" aria-label={t('Saved matches')}>
          <h2>{t('Saved matches')}</h2>
          {!loaded && !problem && <p role="status">{t('Loading saved matches…')}</p>}
          {!loaded && problem && <button type="button" disabled={working} onClick={() => void run(() => load())}>{t('Retry')}</button>}
          {loaded && !matches.length && <p>{t('Your duels will appear here.')}</p>}
          <ul className="friend-matches">{matches.map(match => {
            const opponent = match.players[match.side === 'w' ? 'b' : 'w'];
            const status = match.result ? 'Finished' : !match.players.b ? 'Waiting for a friend' : match.turn === match.side ? 'Your move' : 'Friend’s move';
            return <li key={match.id}>
              <span><strong>{opponent ?? t('Open invitation')}</strong><small>{t(status)}</small></span>
              <button type="button" className="online-quiet-button" disabled={working} onClick={() => void run(async () => enter(await friendApi.read(match.id)))}>{t('Open duel')}</button>
            </li>;
          })}</ul>
          {next !== null && <button type="button" disabled={working} onClick={() => void run(() => load(next))}>{t('More matches')}</button>}
        </section>
      </>}
      {problem && <p className="online-notice" role="alert">{t(problem)}</p>}
    </div>
  </section>;
}
