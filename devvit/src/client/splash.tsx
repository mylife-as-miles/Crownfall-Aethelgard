import { requestExpandedMode } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { dailyGambit, dayStart, gambitDate, observeGambitDay, utcDay } from '../../../shared/play/daily/gambit';
import { redditFriendInvite } from './friend-invite';
import './styles.css';

function Splash() {
  const [day, setDay] = useState(utcDay);
  const [invited] = useState(() => !!redditFriendInvite());
  useEffect(() => observeGambitDay(setDay), []);
  const gambit = dailyGambit(day);
  function launch(event: MouseEvent, entry: 'daily' | 'game' | 'friend') {
    if (window.parent === window) window.location.assign(`./${entry}.html`);
    else requestExpandedMode(event, entry);
  }
  return <main className="splash">
    <div className="splash-copy">
      <h1><span>Crownfall</span> Aethelgard</h1>
      <p><time dateTime={new Date(dayStart(day)).toISOString().slice(0, 10)}>{gambitDate(day)}</time> · {gambit.difficulty} · Mate in {gambit.mateIn}</p>
      <div className="splash-actions">
        {invited && <button className="button primary" type="button" onClick={event => launch(event.nativeEvent, 'friend')}>Join a Friend <span aria-hidden="true">→</span></button>}
        <button className={`button${invited ? '' : ' primary'}`} type="button" onClick={event => launch(event.nativeEvent, 'daily')}>
          Play Today’s Gambit <span aria-hidden="true">→</span>
        </button>
        {!invited && <button className="button" type="button" onClick={event => launch(event.nativeEvent, 'friend')}>Play a Friend</button>}
        <button className="button" type="button" onClick={event => launch(event.nativeEvent, 'game')}>Other chess modes</button>
      </div>
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Splash />);
