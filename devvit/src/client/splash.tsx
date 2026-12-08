import { requestExpandedMode } from '@devvit/web/client';
import { createRoot } from 'react-dom/client';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <main className="splash">
    <div className="splash-copy">
      <h1><span>Crownfall</span> Aethelgard</h1>
      <p>Challenge the computer or share the board with a friend.</p>
      <button
        className="button primary"
        type="button"
        onClick={(event) => {
          if (window.parent === window) {
            window.location.assign('./game.html');
          } else {
            requestExpandedMode(event.nativeEvent, 'game');
          }
        }}
      >
        Play chess <span aria-hidden="true">→</span>
      </button>
    </div>
  </main>,
);
