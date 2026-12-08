# Crownfall Aethelgard on Devvit Web

**Play Today’s Gambit** opens the dated puzzle directly in Crownfall’s expanded 3D webview. **Play a Friend** opens the Reddit multiplayer lobby. **Other chess modes** opens the desktop Play menu. Devvit serves the desktop build and its models, arenas, animations and audio from the same origin. The server handles the moderator menu action that creates a playable post.

The desktop and Reddit builds use the same UTC puzzle schedule. The initial bank contains 30 verified positions. Attempts and streaks are stored in the browser. The solved card in Reddit links back to the current post for discussion.

Classic, the local two-player modes, First Lesson and Settings run in the webview.

## Reddit multiplayer

For **Duel · 1v1**, choose **Create invite** and share the link with one friend. The link opens the Crownfall post with the invitation filled in. The first other signed-in player to accept takes the second seat. Duels are untimed.

For **Royal Command · 2v2**, create an invite for three friends. Each army has one Queen seat and one King seat. Queen controls the pieces that start on files a–d and King controls the pieces that start on files e–h. Ownership follows the piece, including after promotion. Both teammates elect the same council lead and all four players ready up. Each army agrees on one move, with its elected lead able to settle conflicting proposals. The owner of the chosen piece executes it. Choose an untimed match or a shared 30-minute clock per army.

Both modes take place on Eclipse. Return to **Play a Friend → Saved matches** from a Crownfall post in the same subreddit to continue. The server validates and saves the position in Redis. Realtime updates keep open boards and the Royal Council in sync.

## Build and inspect locally

Use Node.js 24. From the repository root, install the desktop and Devvit dependencies, then prepare the original arena and army assets.

```sh
npm run setup
npm ci --prefix devvit
node scripts/install-look-release.mjs
node scripts/prepare-devvit-desktop.mjs
```

The look installer uses the pinned GitHub release. If you already have its archive, use `node scripts/install-look-release.mjs --zip /path/to/crownfall-360-panorama-arenas.zip`. The preparation script needs network access the first time it downloads the original remote models and audio.

```sh
npm run build --prefix devvit
npm test --prefix devvit
npm run preview --prefix devvit
```

Open `http://127.0.0.1:4174/splash.html` and select **Play Today’s Gambit**. The build writes `dist/client` and `dist/server` under `devvit/`. It uses `devvit/.build/desktop` for the intermediate desktop build, so the usual desktop preview can run separately.

To package an existing `npm --prefix 'main game' run build -- --mode devvit` output, run `npm run package:desktop --prefix devvit`. Use the `CROWNFALL_DEVVIT_DESKTOP_DIST` environment variable if the desktop build is in a different directory.

## Test inside Reddit

The [Devvit Web overview](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) explains the webview and server environment. Use a Reddit account with access to a test subreddit, and register or select an available app name in `devvit.json` before playtesting. Run the Devvit CLI from `devvit/`.

```sh
npx devvit login
npm run dev -- r/YOUR_TEST_SUBREDDIT
```

The command builds the complete client before playtest installs or updates the app on the subreddit. From the subreddit’s moderator menu, choose **Create a Crownfall post**. Open the post and choose **Play Today’s Gambit** to expand the game. Restart playtest after changing the code to rebuild its bundle.
