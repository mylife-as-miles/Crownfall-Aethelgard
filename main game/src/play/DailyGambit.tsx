import { gambitDate, type DailyGambit } from '../../../shared/play/daily/gambit';
import { useInputPrompts } from '../InputPrompt';
import { useMenuLocale } from '../MenuLocale';
import { useGambitDay, useGambitProgress } from './daily-progress';
import { Arrow, Glyph } from './MatchHudParts';
import './daily-gambit.css';

export function DailyEntry({ gambit, selected, buttonRef, onFocus, onPlay }: {
  gambit: DailyGambit; selected: boolean; buttonRef(button: HTMLButtonElement | null): void;
  onFocus(): void; onPlay(): void;
}) {
  const { t, locale } = useMenuLocale();
  const progress = useGambitProgress(gambit.day);
  const action = progress.solved ? 'Replay Today’s Gambit' : 'Play Today’s Gambit';
  return <button ref={buttonRef} type="button" className="daily-entry" data-selected={selected} data-gambit-day={gambit.day}
    aria-label={t(action)} onFocus={onFocus} onClick={onPlay}>
    <span className="daily-entry-icon" aria-hidden="true"><Glyph name="crown" /></span>
    <span className="daily-entry-copy">
      <strong>{t('Today’s Gambit')}</strong>
      <small>{gambitDate(gambit.day, locale)} · {t(gambit.difficulty)} · {t(`Mate in ${gambit.mateIn}`)}</small>
    </span>
    <span className="daily-entry-action">{t(progress.solved ? 'Solved · Replay' : 'Play puzzle')} <Arrow /></span>
  </button>;
}

export function DailyObjective({ gambit, used }: { gambit: DailyGambit; used: number }) {
  const { t } = useMenuLocale();
  const moves = Math.max(1, gambit.mateIn - used);
  return <p className="daily-objective hud-panel" aria-live="polite">
    <strong>{t('Today’s Gambit')}</strong>
    <span>{t(`Mate in ${moves}`)}</span>
  </p>;
}

export function DailyResult({ gambit, result, onBack, onRetry }: {
  gambit: DailyGambit; result: 'solved' | 'missed'; onBack(): void; onRetry(): void;
}) {
  const { t, locale } = useMenuLocale();
  const { device } = useInputPrompts();
  const progress = useGambitProgress(gambit.day);
  const today = useGambitDay();
  const discuss = (window as Window & { crownfallDiscussGambit?: () => void }).crownfallDiscussGambit;
  const solved = result === 'solved';
  return <section className="match-result hud-panel daily-result" role="region" aria-label={t('Daily puzzle result')} data-daily-result={result}>
    <div className="hud-result-body">
      <p className="hud-eyebrow">{t('Today’s Gambit')} · {gambitDate(gambit.day, locale)}</p>
      <h2>{t(solved ? 'Solved' : 'Mate missed')}</h2>
      {!solved && <p className="hud-result-line">{t('That move gives up the forced mate. Try the position again.')}</p>}
      <div className="hud-result-stats">
        <span className="hud-stat"><b>{progress.attempts}</b><i>{t(progress.attempts === 1 ? 'Attempt' : 'Attempts')}</i></span>
        <span className="hud-stat"><b>{progress.streak}</b><i>{t('Day streak')}</i></span>
        <span className="hud-stat"><b>{progress.total}</b><i>{t('Solved')}</i></span>
      </div>
      <p className="hud-result-line">{today > gambit.day ? t('A new Gambit is available.') : <>{t('Next Gambit')} · {gambitDate(gambit.day + 1, locale)} · 00:00 UTC</>}</p>
      <div className="hud-result-actions">
        {!solved && <button type="button" className="hud-tile" onClick={onBack}>{t('Back to Play')}</button>}
        {solved && discuss && <button type="button" className="hud-tile" onClick={discuss}>{t('Discuss today’s puzzle')}</button>}
        <button type="button" className="hud-cta" data-hud-primary="" autoFocus={device === 'keyboard'} onClick={solved ? onBack : onRetry}>
          <span>{t(solved ? 'Back to Play' : 'Try again')}</span><Arrow />
        </button>
      </div>
    </div>
  </section>;
}
