# Crownfall Aethelgard on Devvit Web

The Reddit webview opens a 2D board in expanded mode. Classic plays against Crownfall’s existing computer engine. Local Duel lets two players share a device. The desktop renderer and story screens run in the desktop app.

The webview bundles the board, computer worker, fonts and artwork on one origin. Matches run in the browser for the current session. The server handles the moderator menu action that creates a playable post.

## Build and inspect locally

Use Node.js 24. From the repository root, install the Devvit package and build it.

```sh
npm ci --prefix devvit
npm run build --prefix devvit
npm run preview --prefix devvit
```

Open `http://127.0.0.1:4174/splash.html` to try the web client. The build writes `dist/client` and `dist/server` under `devvit/`. For type checking, run the repository setup first so TypeScript can resolve the desktop type declarations used by the shared engine.

```sh
npm run setup
npm run typecheck --prefix devvit
```

## Test inside Reddit

The [Devvit Web overview](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) explains the webview and server environment. Use a Reddit account with access to a test subreddit, and register or select an available app name in `devvit.json` before playtesting. Run the Devvit CLI from `devvit/`.

```sh
npx devvit login
npx devvit playtest r/YOUR_TEST_SUBREDDIT
```

Playtest installs or updates the app on that subreddit. From the subreddit’s moderator menu, choose **Create a Crownfall post**. Open the post and choose **Play chess** to expand the board.
