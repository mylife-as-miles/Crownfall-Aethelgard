# Crownfall: Aethelgard

Crownfall: Aethelgard is a 3D chess game for desktop browsers and Reddit. Play standard chess on animated battlefields, solve a daily checkmate puzzle, or share command of an army with a teammate in Royal Command.

![Crownfall Aethelgard title screen with a golden wordmark beneath a violet eclipse](docs/play/evidence/readme/title-screen.jpg)

[Watch the Play and Settings walkthrough](docs/play/evidence/ui-walkthrough/Crownfall-Aethelgard-Play-and-Settings.mp4) · [Open the Reddit Developers app](https://developers.reddit.com/apps/crownfall-aethel)

## Play

The loading screen leads straight to **Play**. For a quick match, choose **Classic** or **Local Duel** and select **Start match** with Eclipse already selected. You can change the battlefield and match terms before starting. Regular matches have a short, skippable battlefield introduction. The full opening film is available under **Settings → Credits → Play the opening**, with pause, resume, and skip controls.

![The Play menu with Today’s Gambit, match modes, and on-board lessons](docs/play/evidence/readme/play-menu.jpg)

| Mode | Where to play | What to expect |
| --- | --- | --- |
| **Classic** | Desktop and Reddit | Play the computer on Easy, Medium, or Hard. Command Aethelgard, choose a rival army, and decide who moves first. |
| **Local Duel** | Desktop and Reddit | Two players take turns on the same device. Each side chooses its army. |
| **Today’s Gambit** | Desktop and Reddit | Solve the day’s short checkmate puzzle on the 3D board and build a streak. |
| **The First Lesson** and **The Knight’s Harrow** | Desktop and Reddit | Learn the board through contextual prompts, then practice a guided knight exercise. |
| **Duel · 1v1** | Reddit multiplayer | Invite one Reddit player to an untimed match on Eclipse. Each player commands a full army. |
| **Royal Command · 2v2** | Reddit multiplayer | Invite three Reddit players, form two teams, and agree on one move per turn. |

Classic and Local Duel offer **Eclipse** and **Violet Night**, with untimed play or a clock of 5, 10, or 15 minutes per side. The four armies are **Aethelgard**, **Solforiz**, **Korvenia**, and **Kwind-09**. Each has its own models, banners, and sound. Legal moves and checkmate follow standard chess rules. Captures play out as animated clashes on the board.

The **Chapters** card offers the story prologue and previews. The numbered campaign chapters are currently locked for gameplay. Desktop Online Duel requires a configured online service for play across devices. On Reddit, **Play a Friend** opens the multiplayer lobby.

| Classic match setup | Preparing a battlefield |
| --- | --- |
| ![Classic setup with Eclipse, Violet Night, clock, computer strength, and rival choices](docs/play/evidence/readme/classic-setup.jpg) | ![Battlefield loading screen with a progress bar and a Back to setup action](docs/play/evidence/readme/battlefield-loading.jpg) |

![A match on the Eclipse battlefield with animated armies and the move list on the right](docs/play/evidence/readme/eclipse-match.jpg)

### Controls and onboarding

| Input | How to play |
| --- | --- |
| **Mouse or touch** | Select a piece, then a legal destination. Use the on-screen controls for the camera and match menu. |
| **Keyboard** | Use the arrow keys to move board focus and **Enter** or **Space** to select. **Shift + arrows** adjusts the view, **+ / −** zooms, and **Esc** backs out or opens the match menu. |
| **Gamepad** | Move board focus with the D-pad or left stick, use the select button to play, and move the camera with the right stick. The HUD shows prompts for the active input. |

The First Lesson gives directions on the board and lets you practice each action. Revisit lessons from **Settings → General → Lessons**. The match HUD shows turn, check, clocks where enabled, and the move list. Available match actions include flipping the board, resigning, and rematches. Undo is available where the mode allows it.

![The First Lesson displaying a contextual prompt on the chessboard](docs/play/evidence/readme/first-lesson.jpg)

## Today’s Gambit

Open **Today’s Gambit** from Play or the Reddit post card. The entry shows the date, difficulty, and mate objective. The puzzle opens directly on the board. After solving it, the result card shows your attempts, streak, puzzles solved, and the countdown to the next Gambit.

| UTC days | Difficulty | Objective |
| --- | --- | --- |
| Monday and Tuesday | Opening | Mate in one |
| Wednesday through Friday | Tactical | Mate in two |
| Saturday and Sunday | Expert | Mate in three |

The schedule rotates through 30 verified positions and switches puzzles at midnight UTC. Desktop and Reddit share the same puzzle of the day. Attempts and streaks are saved in the browser, so progress is specific to that browser’s storage. On Reddit, the solved card also offers a link back to the post for discussion.

| Daily puzzle | Solved result |
| --- | --- |
| ![Today’s Gambit objective above a 3D endgame position](docs/play/evidence/readme/todays-gambit.jpg) | ![Solved result with attempts, streak, puzzles solved, and time until the next Gambit](docs/play/evidence/readme/daily-result.jpg) |

## Reddit multiplayer

The Reddit post card opens the same 3D game used on desktop. Choose **Play Today’s Gambit**, **Play a Friend**, or **Other chess modes**. The multiplayer lobby opens as a book with mode selection on one page and joining or reopening matches on the other.

![Crownfall Aethelgard Reddit launcher with buttons for the daily puzzle, multiplayer, and other chess modes](docs/play/evidence/readme/reddit-launcher.png)

![Open-book multiplayer lobby with Duel and Royal Command on the left and joining and saved matches on the right](docs/play/evidence/readme/multiplayer-book.png)

### Duel · 1v1

1. Open **Play a Friend**, choose **Duel**, and create an invite.
2. Share the link with one friend. A second signed-in Reddit player can open the link and join the other seat.
3. Play on Eclipse. Moves appear live for both players when their games are open.
4. To continue later, return to **Saved matches** from a Crownfall post in the same subreddit and reopen the duel. The board and move history come back with it.

![A saved Reddit duel reopened on Eclipse with the board and earlier moves restored](docs/play/evidence/readme/reddit-saved-duel.png)

### Royal Command · 2v2

Choose **Royal Command**, pick an untimed match or a shared **30-minute clock per army**, and send the invite link to three friends. Each player chooses a White or Black seat and takes command of eight pieces.

| Seat | Starting files | Pieces |
| --- | --- | --- |
| **Queen** | a–d | Queen, a rook, a knight, a bishop, and four pawns |
| **King** | e–h | King, a rook, a knight, a bishop, and four pawns |

Ownership follows each piece across the board and through promotion. Castling moves the king and rook under standard chess rules. Both teammates vote for the same **Council lead**, then all four players ready up.

1. **Propose.** On your team’s turn, either teammate can suggest a legal move on the board.
2. **Agree.** Propose the same move or approve your teammate’s proposal. If the team has two different proposals, the elected lead can break the tie.
3. **Execute.** The teammate who owns the chosen piece plays it. The other army then gets its turn.

Each army shares one position, one clock when enabled, and one result. Reopen Royal Command through **Saved matches**, just like Duel. The server validates moves, seats, and council decisions, saves match state in Redis, and sends updates through Devvit Realtime.

![Royal Command’s team-selection book showing White and Black seats, lead voting, and ready controls](docs/play/evidence/readme/royal-command-seats.png)

### Phone layouts

You can play with the phone upright. Portrait keeps the board above the touch controls and places the Royal Council beneath it. Turning the phone sideways gives you the desktop-style arrangement, with the board in the center and the council and match information beside it.

| Portrait | Landscape |
| --- | --- |
| <img src="docs/play/evidence/readme/royal-council-portrait.png" alt="Royal Council below the 3D board on a phone in portrait" width="225"> | <img src="docs/play/evidence/readme/royal-council-landscape.png" alt="Desktop-style phone landscape arrangement with Royal Council beside the board" width="570"> |

The Reddit screenshots and walkthrough scenes were captured in a simulated Reddit WebView. The CLI verified the private Reddit upload of version `0.0.1`. The Developers page is the app listing. A playable link comes from a Crownfall post in a subreddit where the app is installed.

## Settings

![The six Settings categories in the desktop game](docs/play/evidence/readme/settings.jpg)

| Category | What you can change or inspect |
| --- | --- |
| **General** | Language, ambient motion, control prompts, and lesson playback. |
| **Controls** | Keyboard bindings and controller guidance. |
| **Input** | Keyboard and gamepad diagrams with the available actions. |
| **Video** | Quality, render scale, frame limit, and fullscreen where the browser allows it. |
| **Audio** | Master volume, music, effects, sound test, and voice subtitles. |
| **Credits** | Project and asset credits, licenses, and opening and credits films. |

Settings apply as you change them and save in browser storage. The in-game motion setting and the operating system’s reduced-motion preference are respected by menu transitions.

## Run from source

Use **Node.js 24** for desktop and Devvit together. The desktop build also supports Node.js 20.19 or newer. Start from the directory where you want to keep your checkout.

```sh
git clone https://github.com/mylife-as-miles/Crownfall-Aethelgard.git
cd Crownfall-Aethelgard
npm run setup
node scripts/install-look-release.mjs
node scripts/prepare-devvit-desktop.mjs
```

The asset installers prepare the pinned arena release and checksum-verified model and audio files. Access to the original Crownfall release is required for the automatic arena download. If you already have its archive, use `node scripts/install-look-release.mjs --zip /path/to/crownfall-360-panorama-arenas.zip`. [Arena installation and release details](docs/PLAY_LOOK_PORT.md)

### Desktop

```sh
npm run dev:desktop
```

Open `http://localhost:5173` in a browser with WebGL support. Run `npm run build` for the desktop production bundle.

### Devvit Web

```sh
npm ci --prefix devvit
npm run build --prefix devvit
npm run preview --prefix devvit
```

Open `http://127.0.0.1:4174/splash.html` for the local launcher preview. The build packages the desktop renderer, assets, and Reddit server into `devvit/dist/`. For Reddit sign-in, invites, Realtime, and saved matches, playtest in a subreddit where you have moderator access. [Devvit build and playtest guide](devvit/README.md)

From `devvit/`, a moderator with access to the private app can install the uploaded version with `npx devvit install r/YOUR_TEST_SUBREDDIT crownfall-aethel@0.0.1`. Then use **Create a Crownfall post** from the subreddit’s moderator menu. Open that post to launch the game. Its Reddit URL is the playable test-post link.

### Project layout and checks

React and TypeScript drive the menus and match interface. Three.js renders the battlefield, chess.js validates moves, and Vite bundles the desktop and Devvit clients.

| Path | Contents |
| --- | --- |
| [`main game/`](main%20game/) | Desktop menus, settings, match HUD, renderer entry, and input handling. |
| [`shared/`](shared/) | Shared chess rules and data, daily puzzles, lessons, settings, and multiplayer contracts. |
| [`web/`](web/) | 3D match engine, animation, camera, visual effects, and audio. |
| [`devvit/`](devvit/) | Reddit post entrypoints, build packaging, and the server for invites, live updates, and saves. |
| [`docs/play/evidence/`](docs/play/evidence/) | Screenshots, the walkthrough, and play verification captures. |

```sh
npm run check:sync
npm run test:play
npm run test:settings
npm test --prefix devvit
```

The project software is available under the MIT License. The in-game Credits and repository notices list third-party assets and their licenses. [License](LICENSE) · [Asset notices](licenses/)
