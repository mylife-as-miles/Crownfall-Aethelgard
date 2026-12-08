import { useSyncExternalStore } from 'react';
import { useMenuLocale } from '../../MenuLocale';
import type { FriendMatchLink } from './friend-match-link';
import '../online/OnlineMatchPanel.css';

export default function FriendMatchPanel({ link }: { link: FriendMatchLink }) {
  const { t } = useMenuLocale();
  const { duel, saving, problem } = useSyncExternalStore(link.subscribe, link.getView);
  const turn = duel.moves.length % 2 ? 'b' : 'w';
  if (duel.result) return null;
  const opponent = duel.players[duel.side === 'w' ? 'b' : 'w'];
  const status = problem ?? (saving ? 'Saving move…' : turn === duel.side ? 'Your move' : 'Friend’s move');
  return <aside className="online-match" aria-label={t('Friend duel')}>
    <div className="online-match-id"><small>{t('Play a Friend')}</small><strong>{opponent}</strong></div>
    <p className="online-match-line" data-tone={problem ? 'alert' : turn === duel.side ? 'turn' : 'wait'} role="status">{t(status)}</p>
  </aside>;
}
