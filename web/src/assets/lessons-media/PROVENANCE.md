# Lessons media: provenance

The demonstration at the top of each lesson card, Tutorials codex entry and Quest lesson plate (`shared/lessons/media.ts`).
Every file here was either **recorded from Crownfall's own screens** or **drawn in code**. No generative image or video
service was used for any of it. Nothing was recorded from, or drawn after, the Ealdholt village (it is licensed NoAI and is
not on the recording machine); its steps have diagrams drawn in code instead, as do the steps whose screens were not on the
recording machine (Mixed Reality, the hand menu, Online Duel).

Total: 4.92 MB (24 clips with posters, 21 drawn plates).

## Recorded clips

- **Source:** the desktop game (`main game`) on its Vite dev server, branch `lessons-ui`, 20 November 2026, in headless
  Chromium with software rendering (SwiftShader) at 1280 x 720, English menus, graphics quality Low.
- **Capture:** frame by frame at a fixed step of 25 frames a second. While recording, the page's time is virtual
  (`performance.now`, `requestAnimationFrame`, timers, CSS animations and transitions all advance exactly one frame per
  shot), so the slow software renderer never shows as stutter. Real clicks, keys and drags drive the screens.
- **Added in the frame, not part of the game's screens:** the gold ghost pointer with its press ring, the gold glow round
  the control being taught, and the keycap shown for a key press (F, Esc). They mark the input, as the lesson card's own
  ghost pointer does.
- **Encoding:** cropped to a 16:9 region round the action, scaled to 854 x 480, a soft vignette, the last half second
  dissolving back into the first frame so the clip loops cleanly. WebM (VP9, two-pass, constant quality), no audio track.
  The poster is one frame of the clip (WebP).
- **Tools:** `tools/` beside this file (the recorder `rec.mjs` and `overlay.js`, the clip scripts `clips.mjs`, the
  encoder `encode.mjs`); their paths are the recording machine's.

| File | Steps | Screen | Clip | Poster |
|---|---|---|---|---|
| `chapters-back` | `chapters.back` | Chapters → Back | 114 KB | 10 KB |
| `chapters-browse` | `chapters.prologue` | Chapters grid, Prologue → Chapter 01 → Prologue | 47 KB | 14 KB |
| `chronicles-back` | `chronicles.back` | Chronicles → Back | 169 KB | 31 KB |
| `chronicles-eras` | `chronicles.eras` | Chronicles, The Atlas → The Interregnum tab | 109 KB | 15 KB |
| `chronicles-record` | `chronicles.record` | Chronicles, The Interregnum → a record | 47 KB | 18 KB |
| `match-flip` | `match.flip` | A Classic match: F, then F again | 470 KB | 44 KB |
| `match-move` | `match.move` | A Local Duel after 1. e4 d5: the pawn takes on d5 and their duel opens | 519 KB | 28 KB |
| `match-pause` | `match.pause` | A Classic match: Esc opens the pause menu | 197 KB | 14 KB |
| `match-replays` | `match.replays` | A Classic match: the pause menu → Resume | 149 KB | 43 KB |
| `match-view` | `match.view` | A Classic match (scene-01): dragging the view | 456 KB | 42 KB |
| `settings-back` | `settings.back` | Settings > General → Back | 118 KB | 31 KB |
| `settings-general` | `welcome.lessons`, `settings.general` | Settings tiles → General | 125 KB | 14 KB |
| `settings-language` | `settings.language` | Settings > General, Language row: + (Español), then − (English) | 58 KB | 16 KB |
| `setup-armies` | `play-setup.armies` | Play > Local Duel setup, kingdoms | 94 KB | 27 KB |
| `setup-clock` | `play-setup.clock` | Play > Classic setup, clock | 56 KB | 23 KB |
| `setup-computer` | `play-setup.computer` | Play > Classic setup, computer strength | 60 KB | 24 KB |
| `setup-field` | `play-setup.field` | Play > Classic setup, battlefield | 126 KB | 37 KB |
| `setup-rival` | `play-setup.rival` | Play > Classic setup, opponent's kingdom | 58 KB | 21 KB |
| `setup-start` | `play-setup.start` | Play > Classic setup → Start match | 127 KB | 17 KB |
| `showcase-choose` | `showcase.choose` | Showcase overview, moving along AI Battles, Arenas, Match Replays | 99 KB | 26 KB |
| `showcase-open` | `showcase.open` | Showcase overview → Arenas | 335 KB | 38 KB |
| `welcome-home` | `welcome.home` | Menu, Play tab → Home tab | 227 KB | 41 KB |
| `welcome-play` | `welcome.play` | Menu, Settings tab → Play tab | 168 KB | 37 KB |
| `welcome-settings` | `welcome.settings` | Menu, Home tab → Settings tab | 181 KB | 31 KB |

## Drawn in code

- **Source:** SVG drawn by hand in code (`tools/plates.js`): Crownfall's palette (gold, ivory and bronze on dark stone),
  Barlow (the HUD's font, from `main-game-vr/public/fonts`), line-art hands, the HUD's tile shapes and keycaps, a
  glowing highlight on what is taught and a fine ornamental border. Rendered in Chromium at 854 x 480
  (`tools/render-plates.mjs`) and saved as WebP.
- The labels on them (Time, Sky, Watch, Views, Overview, Eagle, Walk, Vignette, Snap turn) are the English labels the
  village's own panels show in every language; the room code is an example.

| File | Steps | Poster |
|---|---|---|
| `ealdholt-comfort` | `ealdholt.comfort` | 10 KB |
| `ealdholt-eagle` | `ealdholt.eagle` | 12 KB |
| `ealdholt-eagle-seat` | `ealdholt.eagle-seat` | 19 KB |
| `ealdholt-follow` | `ealdholt.follow` | 13 KB |
| `ealdholt-map` | `ealdholt.map` | 12 KB |
| `ealdholt-overview` | `ealdholt.overview` | 15 KB |
| `ealdholt-perch` | `ealdholt.perch` | 13 KB |
| `ealdholt-teleport` | `ealdholt.teleport` | 13 KB |
| `ealdholt-time` | `ealdholt.time` | 14 KB |
| `ealdholt-tray` | `ealdholt.tray` | 20 KB |
| `ealdholt-weather` | `ealdholt.weather` | 14 KB |
| `hands-choose` | `hand-menu.choose` | 15 KB |
| `hands-close` | `hand-menu.close` | 13 KB |
| `hands-palm` | `hand-menu.palm` | 14 KB |
| `mr-enter` | `mixed-reality.enter` | 12 KB |
| `mr-place` | `mixed-reality.place` | 14 KB |
| `mr-table` | `mixed-reality.table` | 14 KB |
| `online-create` | `online-duel.create` | 10 KB |
| `online-join` | `online-duel.join` | 13 KB |
| `online-share` | `online-duel.share` | 12 KB |
| `welcome-legacy` | `welcome.legacy` | 12 KB |
