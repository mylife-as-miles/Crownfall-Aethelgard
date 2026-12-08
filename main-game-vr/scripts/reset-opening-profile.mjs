// Puts the managed development profile back where scripts/verify-opening.mjs starts: the opening never
// seen and Ambient Motion off (reduced motion). A rerun otherwise finds the first start already recorded.
// The runtime must allow the same-session Playwright runner:
//   npx @iwsdk/cli dev up --headless --allow-browser-automation --timeout 45000
//   npx @iwsdk/cli browser run scripts/reset-opening-profile.mjs
// Development profiles only: it clears a player's first-start record and changes a saved preference.
export default async function run({ page, frame }) {
  // The application frame holds Crownfall's origin; the managed page may host the editor around it.
  return (frame ?? page).evaluate(() => {
    localStorage.removeItem('crownfall.opening.seen');
    const key = 'crownfall.quest.preferences';
    let preferences = {};
    try { preferences = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { preferences = {}; }
    localStorage.setItem(key, JSON.stringify({ ...preferences, motion: false }));
    return { seen: localStorage.getItem('crownfall.opening.seen'), motion: JSON.parse(localStorage.getItem(key)).motion };
  });
}
