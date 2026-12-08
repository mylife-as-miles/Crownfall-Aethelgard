# Crownfall: Aethelgard

<p align="center">
  <img src="docs/readme/hero.jpg" alt="Crownfall: Aethelgard key art" width="100%">
</p>


**Crownfall: Aethelgard** is a cinematic 3D chess game for the browser and Meta Quest. Four
kingdoms — **Aethelgard**, **Solforiz**, **Korvenia** and **Kwind-09** — field rigged, animated figures, and every
capture is fought out on the board: a directed duel, a spell, a volley or a Queen's summons. Around the chess sit a
Story mode built on narrated films, **My Legacy** (House Ealdholt, a living village you watch over unseen in God mode,
in builds with the licensed village installed), **Chronicles** (an atlas and archive of the world) and **Showcase** (computer exhibitions,
arenas and replays).

The repository holds three applications and the code they share:

| Folder | What it is |
| --- | --- |
| `main game/` | The desktop and landscape-phone game: menu, films, Play, Story, My Legacy, Chronicles, Showcase and Settings. React 19, Vite and three.js r186 (`three` 0.186.0). |
| `main-game-vr/` | The Meta Quest version, hands first, on the Immersive Web SDK (IWSDK 1.1.0-rc.2, which pins its own `super-three` 0.185 fork). Its Play runs the desktop match inside the same VR session. |
| `web/` | The match engine: rules, computer opponent, board, figures, fights, effects and the match mixer. Desktop and Quest import it; it still runs on its own as the original standalone shell. |
| `shared/` | Platform-free rules, content and data used by both menus: `menu`, `play`, `legacy`, `chronicles`, `showcase` and `story`. |

There is no backend and no account. Settings, story progress, the Legacy house and saved replays stay in the browser
on that device.

```sh
npm run setup          # root, desktop and Quest dependencies
npm run dev:desktop    # http://localhost:5173
```

## Table of contents

- [Features](#features)
- [Quick start](#quick-start)
- [Controls](#controls)
- [Game modes](#game-modes)
- [Interface (the `web/` shell)](#interface-the-web-shell)
- [Armies](#armies)
- [Arenas and battlegrounds](#arenas-and-battlegrounds)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [The computer opponent](#the-computer-opponent)
- [Graphics presets](#graphics-presets)
- [Character animation](#character-animation)
- [Swapping in your own models](#swapping-in-your-own-models)
- [Audio](#audio)
- [Testing and CI](#testing-and-ci)
- [Scripts](#scripts)
- [Documentation](#documentation)
- [Fitting the hall to the screen](#fitting-the-hall-to-the-screen)
- [Safe areas on notched phones](#safe-areas-on-notched-phones)
- [Browser support](#browser-support)
- [In development (not on main yet)](#in-development-not-on-main-yet)
- [Contributing](#contributing)
- [License](#license)

---

## Features

### Films and menu

<p align="center">
  <img src="docs/readme/menu-play.jpg" alt="The desktop menu, Play" width="32%">
  <img src="docs/readme/film-opening.jpg" alt="The opening film: the First-Born" width="32%">
  <img src="docs/readme/film-opening-board.jpg" alt="The opening film: the King's Gambit" width="32%">
</p>
<p align="center"><sub><em>The desktop menu, Play · The opening film: the First-Born · The opening film: the King's Gambit</em></sub></p>


- **The opening film** — on a player's first start, the four-minute narrated opening: the Project EON studio mark,
  the chronicle of the Seven That Remained, Year 33 and the *Crownfall: Aethelgard* title. Later starts play only its
  28-second title sequence. **Settings → Credits** replays the whole film.
- **The end-credits film** — three minutes, drawn in code and scored to *Sanguis et Terra*, from **Settings →
  Credits → Play end credits**.
- **One menu, two platforms** — Home (My Legacy, Chronicles, Herald Board), Play (Classic, Local Duel, Chapters,
  Online Duel), Showcase and Settings, with the four-armed sorcerer standing behind the cards. Content, copy, artwork
  and settings live once in `shared/menu/`; desktop and Quest draw them natively. The films live once in
  `main game/public/video/` and Quest plays verified copies ([sources](main%20game/public/video/SOURCES.md)).
- **Six languages** in the menus: English, Español, Français, 简体中文, 日本語 and Nigerian Pidgin.
- **A shuffled soundtrack** of six of the creator's tracks and the twenty Songs of the Interregnum, sung in the
  atlas's five languages, with a Now Playing card ([soundtrack](docs/CROWNFALL_SOUNDTRACK.md),
  [lyrics](docs/SONGS_OF_THE_INTERREGNUM.md)).
- **Settings** for language, controls and key bindings, controller, video (quality Low to Extra High, render scale,
  frame limit, particles, fullscreen), audio, subtitles, Violence Intensity and credits. They persist on the device.

### Story

<p align="center">
  <img src="docs/readme/film-prologue.jpg" alt="The prologue film, "The Name They Buried": Cael learns the spear" width="49%">
  <img src="docs/readme/film-prologue-fire.jpg" alt="The prologue: the fire" width="49%">
</p>
<p align="center"><sub><em>The prologue film, "The Name They Buried": Cael learns the spear · The prologue: the fire</em></sub></p>


- **The prologue film, "The Name They Buried"** — six minutes, from **Play → Chapters → Prologue**: the coup of the
  twelfth year, the curse the Seven never knew they made, Cael raised as an orphan of Ealdholt, his rise through the
  King's Gambit and his death on the road home ([story cinematics](docs/play/STORY_CINEMATICS.md)).
- **Chapter One** — watching the prologue to its end reveals *Chapter One: The Pawn Who Would Not Die* as a "Coming
  soon" overview (`shared/menu/story-progress.ts`). Chapters 02–14 are locked slots. No chapter is playable yet.

### Play: the match

<p align="center">
  <img src="docs/readme/match-board.jpg" alt="A match in the Eclipse arena" width="49%">
  <img src="docs/readme/arena-violet-night.jpg" alt="The Violet Night arena" width="49%">
</p>
<p align="center"><sub><em>A match in the Eclipse arena · The Violet Night arena</em></sub></p>


- **Classic and Local Duel** — against the computer (you lead Aethelgard against the kingdom you choose) or two
  players on one device (each side picks any kingdom). The first time Classic or Local Duel opens, the four kingdoms
  are revealed before the setup. The setup chooses the arena, the clock (none, 5, 10 or 15 minutes), the computer's strength and who opens.
- **A match opening** — a staged opening with its own titles and sound before the first move; a rematch plays a short
  one (`shared/play/match-opening.ts`).
- **The Combat Director** — Pawn-takes-Pawn captures are directed duels, and a Knight, Rook or King taking a Knight
  or Rook gets a rank duel, choreographed from retargeted combat libraries for all four kingdoms
  (`web/src/scene/combat/`, [library](docs/play/COMBAT_LIBRARY_V2.md)). Contact is solved on the real rigs
  ([contact-aware animation](docs/CONTACT_AWARE_ANIMATION.md)), each contact type has one effect
  ([contact VFX](docs/play/CONTACT_VFX.md)), and a duel camera closes in on the two fighters. Every other capture keeps
  the engine's own melee, spell and gun beats (see [Character animation](#character-animation)).
- **The Spine Proxy** — upper-body layers over the authored clips: a charging killer arrives in guard and a wary
  witness raises its own (`web/src/scene/animation/`).
- **The Knight's vault** — a signature finisher for the Knights' melee captures, about six seconds long
  (`web/src/scene/finisher/`).
- **Spells** — eight kingdom spells replace the plain bolt when a Bishop or Queen takes a piece: Korvenia's Lance and
  Unmaking, Kwind-09's Storm bolt, the Snare of Korvenia and Kwind-09, Solforiz's Sun pillar and Fire portal, and
  Aethelgard's Frost line and Glacial crown ([spell library](docs/play/SPELL_LIBRARY.md)).
- **The Queen's summons** — a Queen who takes any piece larger than a Pawn calls on what her kingdom keeps:
  Aethelgard's bonded wyvern, Solforiz's phoenix, Korvenia's shadow army and Kwind-09's undead army
  ([summons](docs/play/SUMMONS.md)).
- **Gore** — the Gore Director decides what a fight leaves visible: spray, wound masks, stains and a pool; killing
  blows can tear a limb at the joint and leave a stump, and a fatal blow can show the bones in an X-ray beat
  ([gore system](docs/play/GORE_SYSTEM.md)). **Violence Intensity** (Minimal, Cinematic, Full) changes only what is
  drawn.
- **Deaths by cause** — a body fades, falls, burns to a husk, goes down as a Jolt ragdoll or is blown apart, by what
  killed it and the violence setting ([deaths](docs/play/DEATHS.md)).
- **The Claiming** — a fallen piece is never thrown off the board: it lies where it fell, and the living four-armed
  sorcerer who stands over the arena takes it ([the Claiming](docs/play/THE_CLAIMING.md)).
- **Promotion** — a Pawn reaching the far rank is remade in a column of its kingdom's light; the choice is a moment of
  its own, with the candidate in focus lifted and named (`web/src/scene/promotion/`).
- **The checkmate downfall** — the mated side's fall is staged before the result (`web/src/scene/downfall/`).
- **Moments and flourishes** — time, lens and grade beats round the big blows ([moments](docs/play/MOMENTS.md)); light
  arcs, flakes, shards, rune glyphs and ribbons are the hit effects (`web/src/scene/vfx/flourish/`); seven flipbooks
  baked from volumetric simulations play in the captures ([VFX library](docs/play/VFX_LIBRARY.md)); explosions leave
  scorch marks; the arena's ash, embers and mist follow one wind and answer what happens on the board.
- **An emotional battlefield** — the battle memory, read from the move list alone, knows who was whose companion:
  a comrade grieves where a stranger only glances, and each army's morale rises and breaks
  ([battle memory](docs/play/BATTLE_MEMORY.md), [board reactions](docs/play/BOARD_REACTIONS.md),
  [living pieces](docs/play/LIVING_PIECES.md)).
- **Living voices** — every piece is a person held in a trance, and says so: barks as it is moved, pleas, death cries,
  whispers of the fallen and the king's lines, with subtitles (see [Audio](#audio)).
- **An adaptive score** — a sung French theme, "Tombe, couronne", and cues that follow the board from rest to the last
  stand (see [Audio](#audio)).
- **Cinematic replays** — a saved match replays as it was played, fights included ([replays](docs/PLAY_REPLAYS.md)).
- **Two arenas** — Eclipse and Violet Night, each a 360-degree panorama with depth around a baked board, with lava,
  embers, wyverns in flight and the sorcerer (see [Arenas and battlegrounds](#arenas-and-battlegrounds)).
- **Graphics that step down** — Low, Medium, High and Extra High (the former High, kept as it was); High is tuned for
  mid-range cards, matches fit integrated graphics, and a match that stops offers lower graphics instead of a bare
  retry (`shared/play/graphics-recovery.ts`).
- **Enter VR from the desktop match** — experimental, where the browser reports `immersive-vr`
  ([original Play in XR](docs/play/original-play-xr.md)).

### My Legacy

<p align="center">
  <img src="docs/readme/film-ealdholt.jpg" alt="The House Ealdholt opening film" width="32%">
  <img src="docs/readme/legacy-mason.jpg" alt="A villager of Ealdholt at work" width="32%">
  <img src="docs/readme/legacy-hud.jpg" alt="Time, sky and the village chronicle" width="32%">
</p>
<p align="center"><sub><em>The House Ealdholt opening film · A villager of Ealdholt at work · Time, sky and the village chronicle</em></sub></p>


- **House Ealdholt** — with the licensed village installed, My Legacy opens directly as House Ealdholt, with its own
  save record.
- **God mode** — the default observer view in Ealdholt: you start above the village as the unseen presence, with
  controls for time, weather and following villagers. On desktop, **My Legacy → Views → Overview** gives the overhead
  camera and `M` opens the large overhead map (see [Controls](#my-legacy-god-mode)).
- **The fallback: the Bannerhold** — builds without the village (the public preview link among them) open the
  Bannerhold instead: the founding ceremony (four nations, a banner name, arms and a motto) for a custom banner, and
  its Banner Hall, Muster Grounds, War Record and Herald's Station ([rules](shared/legacy/README.md),
  [brief](docs/legacy/BRIEF.md)). The Ealdholt God and Eagle controls are only in the build with the full village.
- **The House Ealdholt opening** — a 30-second film that plays once, on the first visit to My Legacy, then My Legacy's
  own loading screen prepares the village ([hand-over](docs/EALDHOLT_OPENING_HANDOFF.md)).
- **Ealdholt, the Elderbloom village** — with the licensed village installed, My Legacy opens the inherited House
  Ealdholt village on desktop and Quest. It is a private asset and is never committed (see
  [Quick start](#quick-start) and [License](#license)); without it My Legacy shows its fallback Legacy screen.
- **100 villagers** in 25 households, each with a saved life: home, work, schedule and journeys on certified routes
  ([resident lives](docs/legacy/characters/RESIDENT_LIVES.md),
  [population art](docs/legacy/characters/EALDHOLT_POPULATION_ART.md),
  [living runtime](docs/legacy/EALDHOLT_LIVING_RUNTIME_2026-11-13.md)). Desktop's Watch list follows any of them.
- **A living village** — between 06:30 and 20:30 about half the waking villagers are out: on errands, talking in pairs,
  cutting wood, gathering, drawing water, carrying goods home, and children playing in the lanes. Villagers die,
  households mourn, and births and newcomers fill the empty places; each death, birth and arrival is saved and written
  in the chronicle (desktop). The village's AI uses Navcat, Mistreevous and the A-Life SDK
  ([AI libraries](docs/legacy/AI_LIBRARIES.md)).
- **Sky, night and weather** — the world clock drives the sun, calendar moon phases, stars, clouds and weather; the
  sky is a WebGL port of part of the `pmndrs/sky` atmosphere ([celestial sky](docs/legacy/environment/CELESTIAL_SKY.md));
  at night the moon lights the village and awake houses glow.
- **Fire and recovery** — buildings can burn and collapse; villagers fight fires, fell finite timber and rebuild at
  their stations, and the damage and rebuilding are saved
  ([workplace, fire and rebuild](docs/legacy/WORKPLACE_FIRE_REBUILD_2026-11-14.md),
  [building damage](docs/legacy/observer/BUILDING_DAMAGE_VISUALS.md)).
- **The solstice garden** — garden flora, pond ripples, wind composed with the weather and clock-driven ambient life,
  ported from Solstice (MIT).
- **Walk mode** — on desktop, **Explore → Walk** steers a house member on foot with a follow camera; on Quest,
  **Walk** on House Ealdholt's near-hand tray grows the village to life size around you, with snap turns, teleport and a
  comfort vignette (see [Controls](#controls)).
- **Eagle mode** — on desktop, **Eagle** on the bottom bar or `G` turns you into a golden eagle over the whole loaded
  land, and `G` again returns to God mode; on Quest, **Eagle** on the near-hand tray gives seated viewpoints over the
  village, the western fort, the temple, the riverside and the whole land.

### Chronicles and Showcase

<p align="center">
  <img src="docs/readme/chronicles-map.jpg" alt="The Chronicles map of the four kingdoms" width="70%">
</p>
<p align="center"><sub><em>The Chronicles map of the four kingdoms</em></sub></p>


- **Chronicles** — the Atlas, a 3D book with the four-region map and an entry for each nation, and the Archive; a flat
  painting with the same records stands in when 3D cannot load ([architecture](docs/chronicles/ARCHITECTURE.md),
  [status](docs/chronicles/WORK_STATUS.md), [book materials](docs/CHRONICLES_BOOK_MATERIALS.md)).
- **Showcase** — AI Battles (the real engine, pieces and arenas, computer against computer), Arenas (the match
  environments to explore) and Match Replays (up to twelve matches on the device; desktop also imports and exports PGN
  and JSON) ([Showcase](shared/showcase/README.md), [stage](shared/showcase/STAGE.md)).

### Meta Quest

- **Hands first** — the same menu as native spatial panels, pinch to press, with controllers also supported; films
  play on a 3.2-metre cinema screen in a darkened room ([Quest README](main-game-vr/README.md)).
- **The desktop match in VR** — Classic and Local Duel embed the desktop game's own setup, loading and match in the
  Quest page and hand it the same immersive session. The arena is a god's-eye tabletop: grab it to move it, pinch with
  two hands to scale it between tabletop and life size, pinch a piece and open your hand over its square to move, and
  press the desktop HUD, which is drawn onto a panel ([Quest Play](docs/quest-play-arena.md)). Chronicles and Settings
  are projected from desktop. These were checked in Meta's WebXR emulator; a physical Quest check is still due.
- **My Legacy on Quest** — House Ealdholt as a tabletop, with eagle perches, and **Walk** to stand in the village at
  life size: teleport onto open ground, snap turns and a comfort vignette.
- **Mixed Reality** — on headsets that offer passthrough, place the board on your real table, slide, resize and turn it
  with your hands, and see your real hands and objects in front of it ([Quest README](main-game-vr/README.md)).
- **Hands you can see** — tracked hands drawn as gauntlets of light, a pinch ring, a gold placement arc that snaps to
  legal squares, haptics, and a palm menu (Reset view, Undo, Leave match, Move board) ([hands](docs/vr-hands.md)).
- **Lessons** — the First Lesson on the real board, then a short voiced lesson for every area of the game, narrated by
  George in six languages and replayable from Settings ([First Lesson](docs/first-lesson.md), [lessons](docs/lessons.md)).
- **Living pieces** — 535 more lines in the pieces' own voices: the fallen whisper from their graves and to their
  killers, comrades talk and pick up where a move cut them off, and every piece remembers how your hand has treated its
  kind ([match sound](web/sound-design/gambit/README.md), [piece minds](web/sound-design/gambit/NPC.md)).

### Story environment preview: the Wyrdmark

<p align="center">
  <img src="docs/readme/wyrdmark-graveyard.jpg" alt="The Wyrdmark graveyard at night (development preview)" width="49%">
  <img src="docs/readme/wyrdmark-cathedral.jpg" alt="The Wyrdmark cathedral nave and its board" width="49%">
</p>
<p align="center"><sub><em>The Wyrdmark graveyard at night (development preview) · The Wyrdmark cathedral nave and its board</em></sub></p>


- **The Wyrdmark** — a night graveyard and the gothic cathedral it leads into, the setting planned for the Story-mode
  prologue fight. It is a **development preview only**, with no characters and no UI, not reachable from the menu:
  open the desktop app with `?storyPreview=wyrdmark` (`shared/story/wyrdmark/`,
  `main game/src/story/wyrdmark/`, [rules and hand-over](docs/story/wyrdmark/ORCHESTRATOR_PROMPT.md)).

### The match engine (`web/`)

These are the engine's own features; the desktop match uses all of them unless a section above replaces one.

- **Full chess rules** — castling, en passant, promotion, check, checkmate, stalemate,
  threefold repetition, the fifty-move rule and insufficient material, all via chess.js.
- **Rigged 3D characters, not chess pieces** — twenty-four sculpts (six per kingdom), each with
  `idle`, `walk`, `attack` and `death` skeletal clips, plus weapons, shields and a floating
  rank crest.
- **The two armies are never in doubt** — every figure stands inside a band painted on its tile
  and carries a faction rim light along its silhouette: azure for the near side, ember for the
  far one. The band's *shape* differs as well as its colour (a plain double band against a
  spiked sun collar), so the two sides stay separable for a colour-blind player, on a phone, in
  the darkest map, and in a mirror match where both sides muster the same sculpts.
- **Four armies, chosen per side** — Aethelgard, Solforiz, Korvenia or Kwind-09, each with its own six sculpts, clips,
  weapon family and voices (see [Armies](#armies)).
- **Figures march, they do not slide** — a moved piece turns to face its destination, walks
  the distance on its own legs at the cadence of its rank, and squares up again on arrival.
  Knights keep the leap, running through the air and landing on both feet.
- **Footsteps on the stride clock** — every footfall is fired by the same clock
  that retimes the walk cycle, so sound, step dust and foot all land together: scuffs for
  footsoldiers, leather for the clergy, plate for the tower guardians, a slow deliberate
  tread for the crown.
- **The square changes hands** — the moment a victor's boot comes down on the tile it has just
  cleared, its own colours **close inward** over the square (every other ring on this board
  travels outward, so the reversed motion is unmistakable), the army's mark seals under it,
  chips of the old occupant's stone are thrown up, and the figure draws itself up to full
  height. Over the top of it, a short brass motif rises a perfect fifth — the one sound in the
  game that means *conquest* rather than violence. All of it is keyed to **what was taken**, so
  trading a footsoldier never sounds like felling a queen.
- **A blow that scales with rank** — the footsoldier stabs and moves on; the rider cuts on the
  charge and leaves an arc of steel hanging in the air; the tower guardian's hammer sends a
  wave rolling across the stone and the hall keeps shaking afterwards; the crown drops a
  **column of light on the condemned**, rings a bell over it, and executes it in gold. Each
  rank has its own lens punch, hitstop, swing weight and aftershock.
- **Casters kill at range** — the Queen and the Bishop never close the distance. They gather their kingdom's magic
  from their own square and cast it down the line, and only once the body is down do they walk the distance and take
  the square. Korvenia's King, Rooks and Pawns fight with powder instead (see
  [Gunpowder combat](#gunpowder-combat-pistol-rifle-musket-and-field-gun)).
- **Death cries** — every rank of every kingdom dies in its own recorded voice, panned to where the body is
  on screen, ducking the music for a beat and pitch-jittered so no two deaths sound alike.
- **The check alarm** — the instant a king falls under the sword, the hall itself reacts: a red
  lamp lights over the threatened crown, red light bleeds in from the far edges of the screen, and
  the camera picks up a faint low rumble. It is deliberately quiet: the surge is gone in under a
  second, the wash never reaches the board, and the lamp then keeps breathing at a low level for as
  long as the king stays in check.
- **Three engine strengths** running off the main thread, so the render loop never blocks.
- **Auto-detected graphics presets** with an automatic step-down if the measured frame rate stays low, plus WebGL
  context-loss recovery.
- **In the standalone shell** — four procedural battlegrounds, a 2D tactical view, AI vs AI and attract mode with a
  verdict card, chess clocks, undo, resign, flip board, copyable PGN, a captured tray and a field tally (see
  [Interface (the `web/` shell)](#interface-the-web-shell)).

## Quick start

Requires **Node 20.19 or later** (the Quest app accepts 20.19+, 22.12+ or 24+; Node 24 is recommended, CI uses
Node 22). From the repository root:

```sh
npm run setup          # npm ci in the root, main game/ and main-game-vr/
npm run dev:desktop    # desktop, http://localhost:5173
npm run dev:quest      # IWSDK-managed Quest preview, normally https://localhost:8081
npm run build          # typecheck and build both apps into main game/dist and main-game-vr/dist
npm run test:all       # every node:test suite
npm run check:sync     # Quest's copies of desktop assets and UI are current
```

`npm run setup` installs the root, desktop and Quest packages. `web/` keeps its own packages for its tests and its
standalone shell (`npm --prefix web ci`, or `cd web && bun install && bun run dev`).

### Private assets (not in Git)

Several large or licensed assets are installed from private GitHub releases and checked against pinned SHA-256
digests. They need authorised access to the repository's releases; credentials stay in the installer and are never
written into a build.

| What | Install | Needed for |
| --- | --- | --- |
| Play arena files (the baked scenes) | `node scripts/install-gameport-release.mjs` ([details](main%20game/README.md#classic-and-local-duel)) | The baked Eclipse and Violet Night scenes |
| Play look package (Eclipse and Violet Night: panoramas, depth, optimised arenas, baked board, grading LUT) | `node scripts/install-look-release.mjs` ([details](docs/quest-play-arena.md)); Quest: `npm --prefix main-game-vr run assets:play:install` | The arenas' panoramas and look, desktop and Quest |
| The Elderbloom village for My Legacy | `npm run assets:village:install` ([details](docs/legacy/environment/LOCAL_VILLAGE_SETUP.md)) | Ealdholt; without it My Legacy shows its fallback Legacy screen |

**The village in development.** After `npm run assets:village:install`, run `npm run assets:village:configure` once:
it writes ignored `.env.development.local` files for desktop and Quest. From then on the dev server starts the
village's local file service (loopback port 4188) by itself and stops it when it stops; desktop and Quest dev servers
share one service. `npm run assets:village:serve` still runs it by hand. Without an installation the village shows its
own "unavailable" notice.

**The village in a release.** `npm run assets:village:install` followed by `npm run build` copies the verified village
into each build: desktop gets the 174 MB desktop model, Quest the 36 MB Quest model, each with its pond lighting and
metadata, under `dist/legacy/elderbloom/`. A hash mismatch fails the build. Without an installation the build still
succeeds and prints `release village not installed: My Legacy will use its fallback screen`. Deploy the whole `dist`
folder to the game's own host: the GitHub release is not a runtime CDN, and the desktop model is over GitHub's 100 MB
file limit ([release use](docs/licensing/ELDERBLOOM_RELEASE_USE.md)).

The builds in `main game/dist/` and `main-game-vr/dist/` are static sites; the Quest build also carries a packaged
copy of the desktop Play app under `dist/original-play/`. WebXR needs an HTTPS origin the headset trusts.

## Controls

### Desktop menu

Arrow keys move the selection, Enter or Space activates, Escape goes back, Q/E switch sections and Home/End choose the
first or last item. A standard controller works throughout: left stick or D-pad, A to select, B to go back, LB/RB for
sections, Y to reset editable settings. **Settings → Controls** rebinds the keyboard. Films skip with Back, Escape or
B.

### Desktop match

| Action | Input |
| --- | --- |
| Select and move | Click a figure, then a highlighted square; or move the board cursor with the arrow keys and press Enter or Space |
| Orbit and zoom | Drag and mouse wheel; `+` / `-` pull in and out, Shift with an arrow turns and tilts, `R` resets the view |
| Promotion | `Q`, `R`, `B` or `N`, or the arrow keys and Enter; Escape backs out and the Pawn is in hand again |
| Undo, flip board, sound | `U`, `F`, `M` |
| Skip a fight or the ending, drop a selected piece, pause | Escape (in that order of priority) |

A standard controller drives the match too, with its button hints shown on the HUD.

### My Legacy: God mode

| Platform | Input |
| --- | --- |
| Desktop | God mode is where Ealdholt opens: the unseen presence above the village. Time, weather and following a villager are on its controls. **My Legacy → Views → Overview** for the overhead camera; **Eagle** on the bottom bar or `G` to fly, `G` again to return; `M` for the large overhead map |
| Quest | The near-hand tray: **Eagle** gives seated viewpoints over the village, the western fort, the temple, the riverside and the whole land |

The public preview link opens the Bannerhold fallback; God mode and Eagle need the build with the full village
installed (`npm run assets:village:install`).

### My Legacy: walk mode

| Platform | Input |
| --- | --- |
| Desktop | **Explore → Walk**. WASD or the arrow keys move; hold Shift or toggle `R` to run; drag, or click to capture the pointer, to look; the wheel zooms. A controller: left stick moves, right stick looks, L3 or X toggles running. Escape, B or the on-screen button leaves, and the member returns to the nearest safe point |
| Quest | **Walk** on House Ealdholt's near-hand tray grows the village to life size at a safe spot by the well. Left stick moves (click it to run); right stick snap-turns 30 degrees (smooth turning is optional), and the tray's Turn left and Turn right turn for hands; a held free pinch or a pushed right stick aims a teleport arc, gold where it can land (open ground only: never a building, a roof, the pond or a villager) and red where it cannot. A comfort vignette dims the edges while you move, turn or teleport; the tray turns it off or chooses smooth turning, and reduced motion keeps it on with snap turns. B, Y, Back or Leave walk returns to the tabletop |

### My Legacy: eagle mode

| Platform | Input |
| --- | --- |
| Desktop | The **Eagle** button in the village dock, or `G`. `W` / `S` faster and slower, `A` / `D` bank, Space / `C` climb and dive, the mouse looks and steers (click to capture), Shift stoops at full speed, `V` switches between the eagle's eyes and behind the eagle, `M` opens the large map (click it to fly there), `G` lands back into the god camera |
| Quest | The **Eagle** tool in the near-hand tray offers five perches: over the village, the temple, the western fort, the riverside and the whole land. Each re-centres the tabletop high over that place; the viewer never moves |

### Quest match

| Action | Input |
| --- | --- |
| Select and move | Point and press, or pinch a figure with your fingers, carry it and open your hand over its square |
| Move the arena | One hand (trigger, pinch on empty space or grip) drags it |
| Scale and turn the arena | Two hands scale it between the god's-eye tabletop and life size; twist to turn |
| Zoom and turn | Right thumbstick zooms about the head and flicks 45-degree turns |
| Match actions | Press the HUD panel beside the board; **Reset view** returns to the god's-eye start |

### The `web/` shell

| Action | Input |
| --- | --- |
| Orbit / zoom | Drag, mouse wheel (one-finger drag and pinch on touch) |
| Playing on a phone | Nothing to set: the framing, the lens and the orbit limits are solved for the screen (see [Fitting the hall to the screen](#fitting-the-hall-to-the-screen)) |
| Select a figure | Click it — legal squares glow green, captures red |
| Move | Click a highlighted square (click the figure again to deselect) |
| Promotion | Pick one of the four figures rotating on pedestals |
| Camera & battleground | Camera icon in the top bar — Ivory / Obsidian / Overhead / Cinematic, flip, tactical, and the four arenas |
| What a button does | Hover or focus it (tap it on touch) — every icon carries a tooltip |
| Skip the intro | Click anywhere during the opening sweep |
| Settings | Gear icon — armies, battleground, graphics preset, capture cinematics, board swing, sound |

There is no drag-and-drop: a press that travels more than 8px (16px for a finger — a tap on
glass always drifts) is read as a camera swing, so orbiting from a figure never moves it.
Selection and moves both resolve on release.

Keyboard shortcuts (ignored while typing in a field):

| Key | Action |
| --- | --- |
| `F` | Flip the camera to the other side |
| `T` | Toggle the 2D tactical view |
| `H` | Open / fold the chronicle (move record and spoils) |
| `C` | Toggle cinema mode (hide the entire interface) |
| `Space` | Pause / resume playback in showcase mode |
| `Esc` | Close the settings panel, camera menu, chronicle or an open tooltip |

## Game modes

| Mode | Where | What it is |
| --- | --- | --- |
| **Story** | Play → Chapters | The prologue film, then Chapter One's "Coming soon" overview; chapters 02–14 are locked |
| **Classic** | Play | You lead Aethelgard against the computer's kingdom; Easy, Medium or Hard; first or second move |
| **Local Duel** | Play | Two players on one device, each side any kingdom |
| **Online Duel** | Play | Two players on two devices, by room code; see [Online Duel](#online-duel). Unavailable until the online service is provisioned (a development build plays between two tabs) |
| **My Legacy** | Home | House Ealdholt in God mode (with the village installed); otherwise the Bannerhold fallback |
| **Chronicles** | Home | The Atlas and the Archive |
| **Herald Board** | Home | Unavailable in this build |
| **Showcase** | Top navigation | AI Battles, Arenas and Match Replays |

Classic, Local Duel and Online Duel matches offer **Watch Replay** and **Save Replay** at the end; a saved match opens in
Showcase → Match Replays. The desktop menu's own details (loading, Home, Settings, Chapters, verification scripts) are in
[`main game/README.md`](main%20game/README.md); Quest's are in [`main-game-vr/README.md`](main-game-vr/README.md).

### Online Duel

Play → **Online Duel** → **Create room** gives a five-letter code (no vowels, no letters mistaken for digits) to read to
the other player, who chooses **Join room** and types it on a large letter keypad (the same screen on the Quest menu's
panel, pressable by hand). The host picks the side, both kingdoms, the battlefield and the clock, and begins the duel.
Each player sees the whole match as usual: the opponent's moves enter it through the same path as every move, so each
capture's duel plays identically on both screens. On the opponent's turn the board takes no move and the HUD says so;
its online panel names the opponent, their kingdom and side, and offers a draw; Undo is off; resignation, draws and
rematches go to both players. Moves carry sequence numbers and position hashes, so a desync is caught and repaired
from the move list; a dropped player has 60 seconds to reconnect before forfeiting.

It is built on Supabase Realtime (broadcast and presence, spoken over a plain WebSocket, no SDK) and configured only by
`VITE_CROWNFALL_ONLINE_URL` and `VITE_CROWNFALL_ONLINE_KEY`. **Nothing is provisioned yet:** without them a release build
keeps Online Duel unavailable, and a development build plays between two tabs of one browser (BroadcastChannel).
What to provision, the security notes, the cost and a comparison with a Colyseus server are in
[`docs/online-play.md`](docs/online-play.md). Tests: `main-game-vr/node_modules/.bin/tsx --test shared/play/online/*.test.ts
"main game/src/play/online/"*.test.ts main-game-vr/src/play/online-availability.test.ts`.

### The `web/` shell's modes

The engine's standalone shell (`cd web && bun run dev`) keeps its own menu:

| Mode | What it is |
| --- | --- |
| **Player vs Computer** | Pick your colour, an engine strength and an optional clock |
| **Two players** | Hotseat on one screen; the camera swings round between turns (switchable) |
| **AI vs AI** | Two engines duel on their own — per-side strength, 0.5×–4× pace, auto-rematch, still / follow / orbit camera, foldable rail, verdict card at the end |
| **Attract** | Leave the menu alone for 30 seconds and an AI vs AI duel starts behind it |
| **Campaign** | The vertical slice of Chapter One, *The Pawn Who Would Not Die* (below) |

Clocks: none, 5, 10 or 15 minutes, drawn as draining hourglasses.

**The campaign vertical slice** (`web/src/campaign/`) adds a prologue, war-room hub, mission briefings, formation
choices, optional Gambits, battle objectives, persistent consequences and a chapter finale, without coupling story
state to three.js. Its three compact missions are Cael's opening sacrifice, a rook operation that can bind Garran or
Tamsin to the Oath of Ash, and Cael's promotion trial. Named-piece identity follows legal move metadata through
captures, en passant, castling, promotion and undo, and a versioned autosave in local storage resumes the same
deterministic state. Consequences are seeded from saved battle evidence and are explainable rather than hidden rolls.
It lives in the `web/` shell only; the main menu's Chapter One is not connected to it.

## Interface (the `web/` shell)

This is the overlay of the engine's standalone shell (`web/src/ui/`). The desktop match has its own HUD
(`main game/src/play/MatchHud.tsx`): turn and clock plates, an action bar (pause, undo, flip board, sound,
brightness), the move list, the promotion picker, subtitles and the result, which Quest draws onto a panel in VR.

The board owns the screen; every panel is either short, in a corner, or foldable.

| Region | What lives there |
| --- | --- |
| Top left | Whose turn it is, the thinking pulse, the check banner, the showcase duel counter — and the field tally under it |
| Top right | Clocks, then the icon rail — take back, resign, new duel, sound, fullscreen, flip, tactical, camera menu, settings |
| Right flank | The rail: spoils (both captured trays and the material score) under the bar, then the **move record** running down the rest of the flank beside the board. Desktop and tablet only — on a phone both fold into the chronicle |
| Bottom left | The chronicle sigil — a corner button with a move counter that shows or hides the record (`H`) |
| Bottom right | The showcase rail, only during a showcase duel |

- **The field tally** (`.mc-tally`) sits directly under the turn slate: one row per army with its
  crest, the number of figures it has **lost**, and how long it has **been on the field**, plus the
  battle's total length in the header. The army on the move is the lit row — full opacity, a wash
  and a hairline in its own azure/ember — so the panel says whose meter is running without a second
  label. A fresh burial swells and flares its loss count once (`mc-tally-toll`). It is read, never
  touched: the panel is `pointer-events-none`, so every tap in that corner still reaches the board.
- **Elapsed time is not the clock.** `ClockState` counts *down* and only exists when a clock was
  chosen; `ElapsedState` always accumulates, so an untimed duel still reports how long each side
  has spent. `GameController` charges wall time to whoever is on the move and re-points the meter
  on every event that changes who is thinking — a played move, a pause, an undo, the end of the
  battle — so a paused showcase charges nobody. The tally reads it **live** through
  `controller.getElapsed()` on its own 500 ms tick rather than off the snapshot: the core only
  publishes on real events, and a passing second must not re-render the whole interface.

- **Tooltips** (`src/ui/Tooltip.tsx`) replace the browser's native `title`, which appears too
  late to explain an icon. Each bubble carries the control's name, one sentence of
  explanation and a key cap when there is a shortcut. It opens after 110 ms, then **instantly**
  for the rest of a sweep along the rail, picks the screen edge that keeps it in view, flashes
  for 1.8 s on a touch press (touch has no hover), and closes on Escape, blur or scroll. The
  bubble is rendered inside its anchor rather than through a body portal, so it survives
  fullscreen.
- **The showcase rail** is a single 26px row of icons — play/pause, 0.5×–4× pace, the three
  camera behaviours, loop, restart — held at 74% opacity until hovered, and foldable down to
  one clapperboard icon. Pause is shown by a breathing play button instead of a large label.
- **Cinema mode** (`C`) removes the overlay completely and leaves one small restore button, so
  a screen capture is board-only.
- **The verdict card** (`GameOverModal.tsx`) closes every battle, a showcase included. It used to be
  **suppressed** whenever the showcase loop was armed — the most-watched mode was the only one that
  never said who won, it just silently reset. Now it rises for a showcase too, in its own framing:
  the duel number, the winning crest and how the game ended, the two engine strengths and the move
  count, the record, then **Another duel** / **Great hall**. Two things are tuned for an audience
  rather than a player: the backdrop stays **thin and unblurred** (35%, no blur) because in a
  showcase the final position *is* the picture, and the card **waits 2.2 s** so the end cinematic
  can finish its dolly onto the fallen king instead of being cut off by a panel.
- **The loop, made visible.** With auto-rematch armed the card carries a live **NEXT DUEL IN _n_s**
  bar and a **HOLD** button that disarms the loop on the spot — so the board cannot reset under a
  viewer mid-sentence, and stopping it does not mean hunting for the rail. The pause before the next
  duel was stretched from 6.5 s to **9 s** to leave time to read the result. The countdown reads the
  deadline off the controller on its **own 100 ms tick** (a running second must not push a snapshot
  through the whole overlay), and **Another duel** routes through `restartDemo()` so the two engine
  strengths, the pace and the duel counter survive — sending it through `startMatch` quietly demoted
  the duel to a game against the computer.
- **Nothing here is raised by the engine.** The marksman's rifle shot used to close a full-screen
  sight picture over the whole interface; it was removed along with its extra lens punch-in, so a
  rifle kill is watched in the hall like every other one (see
  [Gunpowder combat](#gunpowder-combat-pistol-rifle-musket-and-field-gun)).

## Armies

Each side fields one kingdom's army. On desktop and Quest the match setup chooses them: in Classic you lead Aethelgard
against Solforiz, Korvenia or Kwind-09; in Local Duel either side may field any of the four. The `web/` shell picks
them in **Settings → Armies** and remembers them between visits. An army skin is a whole civilisation: six sculpts,
their skeletal clips, a weapon family and a set of voices (`ARMY_SKINS` in `web/src/assets/generated.ts`).

| Id | Kingdom | King → Pawn | Fights with |
| --- | --- | --- | --- |
| `ivory` | **Aethelgard** — medieval Europe: plate, heater shields and witchfire | King, Queen, Mage, Knight, Guardian, Footman | Greatsword, crystal sceptre and staff, warhammer, spear, heater / tower / round shields; Frost line and Glacial crown; the Queen's wyvern |
| `sun` | **Solforiz**, the Scorched Caliphate — copper, sulfur and furnace steel | Scorched Sovereign, Ash Matriarch, Sulfur Oracle, Dune Reaver, Furnace Bastion, Ash Legionnaire | Sunblade, ash censer, alembic staff, cleaver and buckler, piston maul, ash spear; Sun pillar and Fire portal; the Queen's phoenix |
| `empire` | **Korvenia**, the Grand Duchy under the eclipse — violet, ivory and gold | Sovereign Grand Duke, Archmagistra, Astral Marksman, Eclipse Cuirassier, Battery Magister, Violet Fusilier | The King's flintlock, the Pawns' muskets and the Rook's field gun; the Knight's sabre; the Bishop and Queen cast Lance, Unmaking and Snare; the Queen's shadow army |
| `kwind` | **Kwind-09**, the Kwind Zaibatsu — soot, verdigris, sodium lamps and arc-tech | Chairman, Charter Holder, Signal Officer, Expressway Courier, Foundry Bulwark, Levy Trooper | Arc cane, charge rod, signal staff, bare-handed kicks, steam maul, shock pike; Storm bolt and Snare; the Queen's undead army |

Aethelgard keeps the original generated sculpts, streamed from remote URLs. Solforiz, Korvenia and Kwind-09 were made
for Crownfall on 10 November 2026 and are served with the game from `main game/public/models/<kingdom>/`; each folder's
README lists its figures, clips and how they were made ([Solforiz](main%20game/public/models/solforiz/README.md),
[Korvenia](main%20game/public/models/korvenia/README.md), [Kwind-09](main%20game/public/models/kwind09/README.md)).
Korvenia's six replaced the generated Grande Armée: its props, gun scenes and voices carried over, so the sections
below that describe the gun beat still use the Grande Armée's names (see the note at
[Character animation](#character-animation)). Since then Korvenia's Bishop and Queen have become casters; the rest of
its army keeps powder and steel ([spell library](docs/play/SPELL_LIBRARY.md)).

Swapping an army re-downloads its rosters, so the swap waits for any fight on screen to finish,
takes the old figures down and stands the new ones up (a second or two on a cold cache). Give
**both** sides the same army and it is downloaded once: the far side renders the very same
sculpts, re-tinted into dark livery so the two forces never become impossible to tell apart, and
sharing one set of clips with the side it borrows from.

The livery tint is not what makes a side legible, though — it cannot be. Two *different* armies
both keep their own painted textures, so the tint never runs at all in the common case. Which
side a figure belongs to is therefore said three times over, in channels that fail differently:
a **band painted on the tile it stands on**, a **rim light along its silhouette**, and its
**rank crest** — azure for the near side, ember for the far one. The band also differs in shape
(a plain double band against a spiked sun collar), so the answer survives
a colour-blind player as well as a dark hall. The band is *painted* rather than added to the
tile: the old additive glow disappeared into every lit marble square, which is most of the
board. The rim is a fresnel edge injected beside the dissolve shader and added before tone
mapping, so it is graded with the frame instead of sitting on top of it — and it is on the
weapons too, because a levelled musket is part of the silhouette.

Because the answer is given three times, **each telling can be quiet** — and has to be. Turned up
together the marks swamped the very figures they were labelling: the edge light spread off the
contour and across the uniforms, and the glow under each figure bounced colour up its legs, so a
hall of hand-painted sculpts read as blue and orange shapes. The edge light is now held to the
grazing sliver at the outline and the floor glow to a breath under the boots, while the crest
overhead — the one mark that covers no part of the model — stays bright. Colour tells you the
side; the sculpt is still what you look at.

That sharing is why army loads are **serialised**, and why asking for armies that are already
standing does nothing at all. The app remembers your armies between visits and hands them to the
board *before* the first download starts, so any non-default choice used to begin a swap and the
first load at the same moment. Both runs filled the same roster table, and with one army on both
sides the borrowing side was left holding the first run's sculpt while the side it borrowed from
had been replaced by the second run's. They stopped sharing their clips, and a borrowing roster
kept no clip addresses of its own — so that side could never fetch another stride, strike or
death. It slid across the board and killed without swinging while the other side animated
perfectly. Choosing the same army for both sides was the one way to hit it every time.

## Arenas and battlegrounds

**The match arenas (desktop and Quest).** Play offers two settings of the same ritual arena, chosen in the match
setup. Each is a baked Blender scene with its own baked board, wrapped in a 360-degree panorama with a depth panorama,
graded through a LUT, with procedural lava, embers and mist, wyverns flying clear of the board and the
four-armed sorcerer who performs the Claiming ([look port](docs/PLAY_LOOK_PORT.md),
[arena evidence](docs/evidence/chess-arenas-2026-11-09/README.md)). Their files come from private releases (see
[Private assets](#private-assets-not-in-git)).

| Id | Name | Look |
| --- | --- | --- |
| `scene-01` | **Eclipse** | The ritual arena beneath a warm eclipse |
| `scene-02` | **Violet Night** | The ritual arena beneath a violet night sky |

**The `web/` shell's battlegrounds.** The standalone shell draws its own procedural hall instead, switchable at any
time from the camera menu or Settings; each one is a complete relight.

| Id | Name | Look |
| --- | --- | --- |
| `jungle` | **Sun Temple** (default) | Rainforest clearing, jade canopy, drifting pollen, two gold-crowned step pyramids |
| `dawn` | **Dawn Court** | Golden morning light, pale sky, warm stone — highest legibility |
| `frost` | **Frostfall** | Overcast snowfield, cold flat light, hardest contrast on the sculpts |
| `dusk` | **Siege at Dusk** | The original torch-lit siege — moodiest, heaviest bloom |

## Project structure

```
.
├── package.json            root scripts (setup, dev, build, tests, village assets); chess.js for shared rules
├── main game/              desktop and landscape-phone app (React 19, Vite, three r186)
│   ├── public/             films (video/), soundtrack, army models, story and Legacy assets, fonts, decoders, licences
│   ├── scripts/            Playwright verification and capture scripts (verify-*.mjs, capture-*.mjs)
│   └── src/
│       ├── App.tsx, HomeGrid, Chapters, Showcase, Chronicles, Settings*, OpeningFilm, CreditsFilm …   the menu
│       ├── play/           match setup, kingdoms reveal, match opening, HUD, pause, arenas (lava, wyverns, sorcerer), VR panel
│       ├── legacy/         My Legacy: founding, Bannerhold, settlement editor, the Ealdholt village (legacy/aethelgard/)
│       ├── chronicles/     the Atlas book and Archive stage
│       ├── showcase/       AI battles, arenas and replay archive
│       ├── story/wyrdmark/ the Wyrdmark preview stage (?storyPreview=wyrdmark)
│       └── effects/        the sorcerer and menu atmosphere
├── main-game-vr/           Meta Quest app (IWSDK, super-three 0.185)
│   └── src/                spatial menu, films, Quest state; play/ (embedded desktop match, XR session hand-over),
│                           legacy/ (tabletop village, walk, eagle perches), chronicles/, showcase/
├── web/                    the match engine and its standalone shell (see below)
├── shared/
│   ├── menu/               menu content, settings, localisation, films, soundtrack, story progress, violence setting
│   ├── play/               match rules: setup, opening, replays, chronicle, battle memory, barks, sound and score rules,
│   │                       combat sequences, XR session lease (with node:test suites)
│   ├── legacy/             My Legacy domain: rules, persistence, heraldry, nations, environment, exploration and walk,
│   │                       worlds, the Ealdholt village (aethelgard/: residents, life, eagle, sky, fire, release village)
│   ├── chronicles/         Chronicles content, registry and archive kernel
│   ├── showcase/           Showcase sessions, records, replay worker and stage
│   └── story/wyrdmark/     the Wyrdmark's layout, kit, zones and tools
├── scripts/                asset installers and builders, sync checks, village service, character and environment
│                           pipelines (characters/, environment/, chess/, chronicles/, audit/, vfx/)
├── docs/                   design notes, hand-overs, audits and evidence (see Documentation)
├── tools/models/           model helper (phoenix GLB)
├── experiments/            a parked Chronicles landscape experiment
├── artifacts/              review captures
├── rork.json               workspace manifest (names web/ as its app)
├── Crownfall_VR_The_Ash_and_Aether_Linguistic_Atlas.pdf   the Ash and Aether linguistic atlas
└── .github/workflows/      CI (checks.yml)
```

The engine, `web/`:

```
web/
├── index.html
├── public/                 icon, favicon, robots.txt (drop local .glb models here)
├── sound-design/           how the match's voices, effects (gambit/) and score (score/) were made
└── src/
    ├── core/               chess state — never imports three.js
    │   ├── gameController.ts   owns chess.js, clocks, undo, AI turns, snapshots
    │   ├── types.ts            MoveEvent, GameSnapshot, LedgerMove, …
    │   └── emitter.ts          tiny typed event emitter
    ├── ai/
    │   ├── engine.worker.ts    negamax + alpha-beta + quiescence + iterative deepening
    │   └── aiClient.ts         main-thread handle, cancels stale searches
    ├── scene/          three.js only
    │   ├── sceneEngine.ts      renderer, camera, interaction, move animation, cinematics
    │   ├── combat/             the Combat Director: duel choice, choreography, runner, duel camera, feel
    │   ├── animation/          layered upper-body poses and the Spine Proxy
    │   ├── gore/               the Gore Director: spray, wound masks, decals, pools
    │   ├── death/, fatality/   deaths by cause (burn, ragdoll, gibs, sever) and fatal close-ups
    │   ├── finisher/           the Knight's vault
    │   ├── promotion/          the promotion sequence and choice
    │   ├── downfall/           the checkmate downfall
    │   ├── rites/              the Queen's summons (wyvern, phoenix, shadow and undead armies)
    │   ├── moments/            time, lens and grade beats
    │   ├── vfx/                spells, flourishes, flipbooks, contact effects, scorch marks, the Claiming's mystic beam
    │   ├── environment.ts      hall, lighting, torches, particles, PMREM environment
    │   ├── arena.ts            the four battleground looks and their ordering
    │   ├── battlefield.ts      siege props, camps, fires, birds
    │   ├── jungle.ts           canopy, palms, vines, pollen for the Sun Temple
    │   ├── board.ts            tiles, base, engraved labels, highlight pool
    │   ├── pieces.ts           rigged GLB loading, clips, faction materials, mixers
    │   ├── livingPieceRig.ts   secondary motion on the figures
    │   ├── weapons.ts          arms per rank: primitives, loadouts, hand/bone mounting
    │   ├── armoury.ts          fits the generated Napoleonic weapons into the prop frame
    │   ├── gltfQueue.ts        the one download window every GLB fetch shares
    │   ├── rankBadges.ts       floating heraldic crests, flat map tokens
    │   ├── effects.ts          particle bursts, flashes, dissolve, camera shake and rumble
    │   ├── alarm.ts            the red lamp that stands over a king in check
    │   ├── strikes.ts          per-rank blow visuals (slash arc, ground wave, pillar)
    │   ├── spells.ts           fireball orbs, per-army fire, the shared light pool
    │   ├── gunfire.ts          muzzle flashes, rounds in flight, powder smoke banks
    │   ├── ammunition.ts       the four rounds: pistol/musket ball, Minié bullet, iron round shot
    │   ├── boardVoices.ts      the pieces' barks
    │   ├── postfx.ts           post chain on pmndrs/postprocessing (bloom, DOF, grade, SMAA, tone mapping, moments, clarity)
    │   ├── bloom.ts            the glare: mipmap bloom set in UnrealBloomPass terms (postfx and the arena look)
    │   ├── textures.ts         procedural marble, basalt, bronze, cloth
    │   ├── quality.ts          graphics presets + auto-detection
    │   ├── viewport.ts         solves the camera framing for the screen it is drawn into
    │   ├── xrHud.ts            the VR cinema and HUD layers
    │   └── tween.ts            promise-based tween engine
    ├── ui/             React + CSS overlay of the standalone shell
    │   ├── GameShell.tsx       phases, settings, attract mode, keyboard shortcuts
    │   ├── MainMenu.tsx        mode / colour / strength / clock / muster selection
    │   ├── CampaignExperience.tsx  the campaign vertical slice
    │   ├── Hud.tsx             top bar, field tally, spoils, chronicle sigil, showcase rail
    │   ├── Tooltip.tsx         themed tooltip for the icon-only controls
    │   ├── MoveLedger.tsx      the chronicle: move list, PGN, hover preview
    │   ├── Muster.tsx          army + battleground pickers, and their locked in-match view
    │   ├── SettingsPanel.tsx   muster (out of match), graphics, picture, cinematics, sound
    │   ├── Heraldry.tsx        crests, hourglasses, piece glyphs
    │   └── medieval.css        the whole overlay's look
    ├── campaign/       the campaign controller, content, consequences and save
    ├── legacy/         the Muster bridge that records a Legacy-aware match
    ├── audio/          Web Audio mixer, the score player and the generated clip lists
    ├── assets/         army skins (model / clip / voice URLs per kingdom) and the bundled audio
    └── components/ui/  shadcn/ui primitives
```

## Architecture

Rendering is fully decoupled from the rules: **the chess core emits events and the scene
subscribes to them.** Nothing in `src/core` imports three.js, so the game logic is testable
headlessly and the renderer is replaceable.

### Move flow

1. The player (or the worker) produces a move → `GameController.tryMove`.
2. chess.js validates it and the controller builds a `MoveEvent` — captures, the castling
   rook trip, the en passant square, promotion and check flags.
3. The controller **awaits the animator the scene registered**, so the engine never moves
   while a figure is still gliding.
4. React re-renders from the immutable `GameSnapshot` published after every change.

### State

There is exactly one source of truth (`GameController`). React reads it through the
`useGameSnapshot` hook, which subscribes to the emitter and returns the latest snapshot —
no global store, no prop drilling of game state into the scene.

The desktop match (`main game/src/play/MatchExperience.tsx`) drives the same `GameController` and `SceneEngine`, lazily
loaded, with its own HUD in place of the shell's overlay; Showcase's AI Battles and Match Replays use them too, and
Quest runs the desktop match itself. The rules that do not need a renderer — the match opening, replays, the
chronicle, battle memory, barks, sound and score rules, combat sequences — live in `shared/play/` with `node:test`
suites.

## The computer opponent

| Difficulty | Search | Budget |
| --- | --- | --- |
| **Easy** — *Squire* | Random legal move, prefers captures, always takes a mate in one | instant |
| **Medium** — *Knight* | Depth 3 negamax + alpha-beta, material + piece-square tables | 0.7 s |
| **Hard** — *Warlord* | Depth 5 iterative deepening, MVV-LVA ordering, quiescence on captures | 3.2 s |

All searches run inside `engine.worker.ts`. `aiClient.ts` cancels a stale search whenever the
position changes, so undo and resign are instant. The desktop and Quest setup offer the same three as Easy, Medium and
Hard; Showcase's AI Battles set one for each side.

## Graphics presets

| Preset | Post-processing | Shadow map | Particles |
| --- | --- | --- | --- |
| Low | none (direct render; a moment is one multiplied overlay) | off | none |
| Medium | bloom, grade, SMAA, arena film grade (LUT) | 1024 | light |
| High | + light shafts (god rays, 40 samples) | 2048 | full |
| Ultra (Extra High) | + depth of field in cinematics; shafts at 60 samples | 2048 | dense |

No preset turns ambient occlusion on (`QUALITY_SETTINGS.ssao`); the chain still builds pmndrs's SSAO when one does.

The preset is auto-detected on first load from the GPU string, core count and device memory.
The engine steps down one level automatically if the measured frame rate stays under 40 FPS.
Pixel ratio is capped at 2 (1 on Low), and a lost WebGL context shows a reload prompt instead
of a black screen.

The desktop menu names the four steps Low, Medium, High and **Extra High**: Extra High is the old High kept as it was
(the engine's `ultra`), and High is tuned for mid-range cards. Its Video settings also set the render scale (50–100%),
the frame limit and particle density, and a match that stops (for example on a lost context) offers lower graphics
rather than a bare retry (`shared/play/graphics-recovery.ts`).

### Post-processing

The match is drawn by one of two pipelines, both on [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)
6.39 (zlib) where they post-process:

- **The arena's look** (`main game/src/play/battlefield-look.ts`, Settings 1 and 2): the scene into a half-float
  target with MSAA and depth, then one grade pass (exposure, saturation, the AgX LUT, split tone, haze, the eclipse,
  the setting's film grade, the moments, the cinema part's depth of field). Its glare is a mipmap `BloomEffect`
  (`web/src/scene/bloom.ts`) and its light shafts two `GodRaysEffect`s (`web/src/scene/godRays.ts`), each run on its
  own from the scene's light and depth and added by the grade wherever it reads the scene, so none has a full-screen
  pass of its own.
- **The fallback chain** (`web/src/scene/postfx.ts`: the procedural hall, the menu's board, Showcase stages, the baked
  arena when the look package is missing): an `EffectComposer` with, in order, the scene; one `EffectPass` with the
  glare, the light shafts and the grade (and SSAO, when a preset asks) on the scene's linear light; one with
  `SMAAEffect`, a `ToneMappingEffect` that follows the renderer's `toneMapping` and `toneMappingExposure`, and the
  arena's film grade (`LUT3DEffect`), converted for the screen; and the moments' grade (`MOMENT_EFFECT_GLSL`) in a pass
  of its own, enabled only while a moment shows. On Extra High the cinematic shots swap the glare-and-grade pass for a
  glare-and-shafts pass and a `DepthOfFieldEffect`-then-grade pass.

The glare keeps the looks' UnrealBloomPass numbers (`ArenaLook.bloom`, the look's `GLARE`): `glareSettings` maps
strength, radius and threshold onto the mipmap bloom: its bright pass reads the frame at half resolution as
UnrealBloomPass's does (so glints smaller than a texel stay under the threshold), seven levels, intensity 8 x strength
(UnrealBloomPass adds 9 x strength in all), radius 0.85 at the looks' usual 0.62, the same threshold and 0.01 step.
Those were fitted against UnrealBloomPass on the same held frames, in the hall's four arenas and the arena look. The grade and the moments keep their shader maths
as they were. The Ealdholt village keeps its own composer (`main game/src/legacy/environment/post.ts`).

**Light shafts (god rays), High and up.** Each pipeline streaks the arena's one strong real light with a
`GodRaysEffect` (`web/src/scene/godRays.ts` `ShaftsEffect`): in the hall, its three high windows, seen from a sun beyond
the far wall (`CastleHall.raySource`); in the arena look, a glow round the eclipse (Setting 1's corona, Setting 2's
lensed halo), whose middle the black disc covers. The source is drawn only into a half-resolution mask, depth-tested
against the frame so the ruins, the pillars and the accretion rings cut it, blurred and streaked toward the light. What
a shaft adds to a pixel is scaled by the air in front of it (`1 - e^(-distance / haze)`), so the far walls and the sky
take the shafts and the board and the figures a few metres from the camera take little: the chess stays readable. A
shaft effect does no work while its light is out of view. Colour, strength, reach (`density`), `decay`, `haze` and the
pillar's share come from the arena's look data: `ArenaLook.godRays` in `web/src/scene/arena.ts` for the hall,
`LOOK_SETTINGS[n].rays` in `main game/src/play/arena-look-settings.ts` for the look. The tier gives the sample count
(`QUALITY_SETTINGS.godRays`, the look's `QUALITY.rays`: 0 on Low and Medium, 40 on High, 60 on Extra High; the decay is
rescaled so a shaft is the same length at either count). They stay out of the headset's stereo grade.

The **sun pillar** keeps its hand-drawn column (`vfx/spells/sun/column.ts`) and gains real shafts under it: the column
reports itself as a light (`SpellState.shaft`, gathered by `SpellStage.shaft()`), a second shaft effect in each
pipeline draws a matching cylinder into its mask and streaks it from chest height while it burns and flares, and the
figures in front of it cut dark rays through the light. Real god rays could not replace the column: they are a
screen-space blur toward one point, so they cannot draw the column's falling head, its boiling silhouette or its
collapse into strands, and they do not exist on Low and Medium, where the drawn column must still read on its own.

**Arena film grade, Medium and up.** Each arena has its own 3D LUT over the medieval split tone, built in code from a
colourist's parameters (`web/src/scene/arenaGrade.ts`: white balance, a luminance-neutral split tone, a film S-curve on
luminance, saturation and a few selective hue moves): `ArenaLook.filmGrade` for the hall's four, `LOOK_SETTINGS[n].grade`
for Settings 1 and 2. It works on the frame as shown (sRGB-encoded, after the tone mapping), before the moments' colour
work, so a spell's darkness or a blow's black and white still reads on top; the title screen's profile shows none. The
LUT is built at run time from the parameters (`web/src/scene/lutTexture.ts`, 33 a side, half float; rewritten in place
when the arena changes) and nothing is fetched. `npm run luts:arena` (`scripts/build-arena-luts.ts`) writes the same
grades as 17-point `.cube` files to `web/src/scene/luts/` for a grading tool; `shared/play/arena-grade.test.ts` checks
they match the parameters, that every arena has valid shaft and grade data, that each grade is subtle (black stays
black, the grey ramp in order, a mean change under 0.055) and that the tiers switch both as above.

| Arena | Film grade | Light shafts |
| --- | --- | --- |
| Sun Temple (jungle) | greens toward jade, gold highlights, green-teal shade, crimson kept full | strongest, warm gold, long |
| Dawn Court | golden morning: warm highlights, soft blue shade, sky held azure | warm gold, long |
| Frostfall | cool, slightly bleached, the most contrast, warm hues eased | thin, short, cold |
| Siege at Dusk | amber against teal, blues toward teal, fire's orange richer | amber, short into the dark hall |
| Setting 1 Eclipse | steel-blue shadows, amber highlights, a touch of bleach, lava kept rich | warm corona light |
| Setting 2 Violet Night | violet shadows, a little warmth left in the highlights, blues toward violet | violet-blue halo light |

**Cost** (SwiftShader at 960 x 540, as step 1 measured, on a shared and heavily loaded machine, so whole-frame A/B
medians moved by ±5 % to ±40 % between rounds and only the isolated timings resolve the change). A shaft effect whose
light is in view adds 6 framebuffer passes and 7 to 8 draws, all at half resolution; out of view it adds none (the white
player's view of the hall: 20 passes, as before). Timed alone, synchronised on its own target, one shaft effect costs
about 4.5 % of a hall frame at High and 5 % at Extra High (112 to 147 ms against 2.6 to 2.8 s), and about 1 % of an arena
look frame (67 to 84 ms against 7 to 8.7 s); with a sun pillar burning in view of the windows, two effects run. The film
LUT adds no pass or draw: in the look it is one 3D lookup that made the grade pass 7 to 13 % slower (0.2 to 0.5 % of the
frame); in the hall it is merged into the output pass, and Medium's whole frame measured within noise (-5.8 % and -1.1 %).

**Tone mapping.** The fallback chain keeps ACES; the arena look already tone-maps with Blender's AgX (its baked AgX
LUT), unchanged. AgX (`ToneMappingMode.AGX`) was tried against ACES in the hall at High, Siege at Dusk and Dawn Court,
on sun pillars in three kingdoms' colours (Solforiz gold, Kwind-09 violet, Aethelgard cyan) with a spell's darkness, at
the same exposure and at the exposure that gives the plain frame ACES's mean luminance. In the spells' bright light AgX
kept a little more colour (chroma of the light a pillar adds 0.01 to 0.06 for violet, 0.02 to 0.05 for cyan, 0.25 to 0.30
for gold), but the columns are near white under both, and the overall look shifted: at the same exposure the dusk hall
came out a third brighter and a quarter greyer (mean saturation 0.34 to 0.25); matched in brightness it was still 18 %
greyer at dusk (mean change 3.6 levels at dusk, 5.6 at dawn), and the spells' light 20 to 35 % dimmer, so the spell was no
longer clearly the brightest thing on the board. ACES stays.

### Black-screen recovery

Some drivers — Mesa's software rasterisers above all, which is what a Linux box without working
hardware acceleration falls back to — draw an all-black scene under a perfectly fine interface.
Three independent causes have been seen: the post-processing composer returning an empty buffer,
the PMREM reflection probe sampling as `NaN` (which poisons every lit surface while emissive
sprites keep drawing), and the shadow maps.

The engine handles all three without being asked:

- **Probe self-test** (`scene/diagnostics.ts`) — at boot, a white sphere lit *only* by the freshly
  built probe is rendered into an 8×8 buffer and read back. Black means the probe is unusable, so
  it is dropped and an ambient skylight of the same colour takes over.
- **Frame watchdog** — the frame is sampled five times over the first eight seconds at five points
  (centre plus quadrants). All five have to come back black before anything is dropped, then each
  failed sample peels off one more layer: post-processing → reflection probe → safe rendering.
- **A notice explains what happened**, and once it falls all the way back to safe rendering the
  choice is remembered in `localStorage` so the next visit starts with a picture.

Manual controls in **Settings → Picture**:

| Control | Effect |
| --- | --- |
| Brightness | Tone-mapping exposure multiplier, 60–180% |
| Safe rendering | No composer, no reflection probe, no shadow maps, +20% exposure |

`?safe=1` in the URL forces safe rendering on from the first frame, and the driver string is
printed to the console (`[scene] gpu: …`) and shown under the graphics presets.

## Character animation

> **About the sections from here to [Swapping in your own models](#swapping-in-your-own-models).** They describe the
> `web/` engine's own capture beats: the march, the per-rank melee blow, the ranged cast and the gun. The desktop and
> Quest match still use them for every capture the Combat Director does not stage as a duel, and for the march on
> every move. They were written when the armies had their working names: the **Ivory Kingdom** is today's
> **Aethelgard**, the **Sun Empire**'s slot is **Solforiz** and the **Grande Armée**'s is **Korvenia**. Korvenia kept
> the Grande Armée's ranks, props, gun scenes and voices, so "Napoléon" below is its King, "the commander" its Queen,
> "the marshal" its Bishop, "the cuirassier" its Knight, "the artillery guard" or "the battery" its Rook and "the line
> infantry" its Pawns. Since then the Queen and Bishop of Korvenia cast spells instead of firing
> ([spell library](docs/play/SPELL_LIBRARY.md)), and the Queen of every kingdom summons when she takes anything
> larger than a Pawn ([summons](docs/play/SUMMONS.md)).


Every figure is a rigged (skinned) character with up to six skeletal clips, declared per rank
in its army's `animated` roster (`ARMY_SKINS` in `src/assets/generated.ts`):

| Clip | When it plays |
| --- | --- |
| `idle` | Looping combat stance, desynced per figure so the army does not breathe in lockstep. The Grande Armée's marshal **stands at the ready**, rifle lowered: he used to hold a kneeling stance for the entire game, which read as a man permanently stuck in cover, so the kneel moved into the one place it is worth something — his `aim` |
| `walk` | Looping in-place stride, retimed to the cadence of the move that is under way. The clip's own stride length is **measured** rather than assumed (`gaitCycle()`), because the generator hands back anything from one cycle (`spear-walk`, 1.13 s) to three (`casual-walk`, 4.23 s). It must still be a *walk*: a 0.5 s sprint cycle stretched across a single square reads as juddering on the spot, which is why the line infantry advances on the musket-across-the-body walk instead of the rifle charge that sits on the same rig |
| `run` | Looping in-place run — the knight charging through its leap (knights only) |
| `attack` | One-shot strike the moment a capture lands — sparks, shake and clash are timed to the hit frame. For the queen and the mage the same clip is the incantation, and its hit frame is the moment the fireball is released; for the Grande Armée's **standing** gunpowder ranks it is the **firing drill**, played at its own readable length with the hit frame on the shot. The marshal carries **no** `attack` at all — he fires out of his kneeling `aim` (see *Gunpowder combat*) |
| `death` | One-shot fall played by the captured figure before it dissolves into dust |
| `reload` | One-shot drill run after a shot — powder, ball, ramrod. Only the Grande Armée's four gunpowder ranks carry one; the marshal reloads still on the knee he fired from, the battery at the muzzle |
| `rise` | One-shot stance change between one knee and both feet. Authored kneeling→standing and played in **both directions**: reversed (`playKneel()`) it puts the marshal down onto the knee, forwards (`playRise()`) it brings him back up. Only he has one — measured on the hips it opens at 48 units and stands at 92 by the 70% mark, so `RISE_SPAN` runs both directions over that part and never shows the still tail |
| `aim` | Looping **sight picture** held before — and, for a kneeling gunner, *through* — a shot: the weapon comes up and stays on the body while the shooter settles. Napoléon (pistol levelled), the line infantry (musket into the shoulder, barrel tracking the man) and the marshal (on one knee, rifle up and scanning) carry one; only the battery has none — laying the gun already *is* its aim. `setAimDrift()` slows the lateral scan almost to a stop once the shot is away, so a man who has fired watches what he hit rather than going back to sweeping the board |

How it is wired (`src/scene/pieces.ts`):

- The **rigged** GLB is the visual — the plain GLB has no skeleton, so clips bound to it do
  nothing. Each animation GLB contributes one clip, renamed to `idle` / `walk` / `run` /
  `attack` / `death`.
- Every instance is cloned with `SkeletonUtils.clone` (never `Object3D.clone`) and gets its
  own `AnimationMixer`. One-shots use `LoopOnce` + `clampWhenFinished`, and the strike
  crossfades back to the stance on the mixer's `finished` event.
- Clip root motion is stripped on X/Z so a figure never walks off its square; the death clip
  keeps its motion so the fall reads properly. The locomotion clips are **in-place** cycles for
  the same reason — board travel is owned by the container tween, so a clip carrying root
  translation would double the distance.
- **The preset governs the *stance*, not animation.** `idleAnimations` (off on **Low**) is the
  ambient breath — thirty-two skeletons ticking every frame, which is the part that actually
  costs something; without it a figure holds the first frame of its stance. The **stride, strike
  and death run on every preset**: a march is one mixer for a second or two.
  `PieceView.returnToStance()` respects the preset on the way back, so a figure that is meant to
  stand still does not start breathing after its first move.
  - This flag used to be one `characterAnimations` switch gating the stance *and* the walk cycle,
    and `detectQualityPreset()` sends touch devices to **Low** — so every phone slid statues
    around the board while the same figures still swung and died in full animation.
    `navigator.deviceMemory` is Chromium-only, so iOS reported nothing, the unknown was
    defaulted to 4 GiB and then tested against `>= 6`: no iPhone could ever clear it. Unknown
    memory is now treated as unknown, and a current phone starts on **Medium**.
- **Clips load in waves, not in one burst.** Twelve rigs × five or six clips is over seventy GLBs;
  firing them at once made the browser drop requests (`TypeError: Failed to fetch`) and figures
  silently lost their strike, so a capture looked like a piece dying untouched. The rig plus its
  `idle` load first, then `PieceFactory.warmClips()` pulls
  `walk` → `run` → `attack` → `death` → `reload` → `aim` two downloads wide, and every clip that
  lands is bound onto the figures already on the board (`PieceView.installClip`). The **strides**
  are warmed before the strikes on purpose: the first thing any game does is move a piece.
- **No beat plays without its clip.** A capture calls `ensureClip` for the attacker's strike and
  the victim's death, so the fight waits (max 2.4 s) instead of skipping its animation — and
  `glide()` does the same for the stride it is about to march on through `armStride()` (max
  0.6 s). Without that second guard the opening move was staged while the walk clips were still
  in the air, and the figure crossed the square frozen in its stance: the exact symptom of "this
  rank has lost its walk animation".
- **A clip binds to every roster that wanted it.** Downloads are shared by URL, and `bindClip()`
  hands the result to *each* roster whose clip address matches rather than only the one that asked
  first — so no figure is left without a stride because its twin got there earlier. A clip URL the
  server does not have is written off after `MAX_CLIP_ATTEMPTS` requests: the Emperor's rig has no
  reload take on R2 at all, and chasing it charged every one of his shots a full round of failed
  fetches before the beat could continue. He lowers the pistol instead until one is generated.
- If a strike clip is genuinely unavailable, `SceneEngine.lunge()` performs the swing by hand —
  wind-up, twist, lean back, then the blow over the top. The tilt is held through
  `PieceView.setStrikeTilt()` and re-applied after the mixer, which otherwise owns the pose.

### Marching and footsteps

`SceneEngine.glide()` owns one stride clock per move (`src/scene/sceneEngine.ts`):

1. `GAITS[kind]` declares steps per square, cadence, boot timbre and loudness for the rank.
2. `steps = tiles × stepsPerTile`, and the move's duration is `steps / cadence` — a longer
   move takes **more steps**, not a faster slide.
3. `PieceView.startMarch(clip, stepRate)` retimes the walk cycle so one gait cycle equals two
   footfalls at exactly that rate, so the skeleton cannot drift out of the clock. The cycle
   length is **read out of the clip** by autocorrelating a leg bone's swing (`gaitCycle()`,
   cached per clip). Treating the whole clip as one cycle is what cost the heavy ranks their
   march: `casual-walk-inplace` — the king's, the queen's, the tower's and the battery's stride —
   is 4.23 s of *three* cycles, so the time scale asked for was 3-4× and saturated the ceiling.
   The legs then whirred at the same fixed blur regardless of the move, out of step with the
   footfall clock, and the tower in particular read as sliding with no animation at all.
4. `strideEasing()` gives the move a push-off, a constant-speed cruise and a settle. A fully
   eased curve would leave the feet skating at both ends against a fixed cadence.
5. Each whole step crossing fires `audio.footstep()` (panned by screen position, alternating
   feet, pitch-jittered) plus a small grit puff at the contact point.
6. The battery hauls a gun rather than carrying one, so while it marches its carriage pitches on
   the axle once per footfall and rocks wheel to wheel (`rumbleTrain()`, set back down level by
   `settleTrain()`). A field gun gliding beside a walking crew was the other half of the tower
   looking unanimated.

Footsteps are fully synthesised in `src/audio/audioManager.ts` — a low body thump for the
weight, a band-passed noise transient for the sole, and a metallic afterring for armour, one
voice per `FootstepTimbre` (`scuff` / `leather` / `plate` / `regal`). No asset, no latency.

### Strikes by rank

The hand-to-hand beat is one piece of choreography — charge, square up, strike, crumble — but
its weight is read out of `STRIKES[kind]` in `src/scene/sceneEngine.ts`, so the same code carries
a footsoldier's stab and a royal execution. The pawn's line is the original beat and is left
exactly as it was; everything above it is measured against it:

| Rank | What is added on top of the pawn's beat |
| --- | --- |
| Pawn (`p`) | The baseline: 5.5° lens punch, sparks, one camera kick |
| Knight (`n`) | Fastest charge, a crescent of steel through the body (`spawnSlash`), dust torn up along the line of the charge, a light aftershock |
| Bishop (`b`) | Safety net only — the mage fights at range |
| Rook (`r`) | Slowest wind-up, heaviest swing in the mix, a wave rolling out across the stone (`spawnGroundWave`) with a second echo, low-frequency slam, long aftershock |
| Queen (`q`) | Safety net only — the sorceress fights at range |
| King (`k`) | A column of light dropped on the condemned before the blow (`spawnPillar` + `judgementToll`), 11° lens punch, gold arc **and** gold ground wave, the longest hitstop and aftershock |

The supporting visuals live in `src/scene/strikes.ts` (`spawnSlash`, `spawnGroundWave`,
`spawnPillar`, `spawnConquestClaim`). Each one builds a throwaway object, animates it off the
caller's tween clock and disposes itself, so none of them needs a slot in the frame loop; the
textures and geometry are shared module singletons freed by `disposeStrikeAssets()`. The swing,
the slam, the bell and the claim (`bladeWhoosh`, `groundSlam`, `judgementToll`, `conquest`) are
synthesised in the mixer alongside the footsteps — no assets.

### Taking the square

All three battle beats — melee, spell and gunpowder — end the same way: the body is cleared and
the victor marches onto the square. That arrival used to be punctuated by the same generic
set-down clack a quiet move gets, and a *softer* landing than usual on top of it, so the moment
that actually wins a game of chess was the quietest thing in the fight. `claimSquare()` in
`src/scene/sceneEngine.ts` gives it its own beat, fired once from `runMove()` after `landOn()` —
which means it covers every path, including captures made with the cinematics switched off and
ones made on the flat tactical map:

1. **`audio.conquest()`** — a boot claiming the stone (dry grit over a low stamp), then a brass
   motif rising a perfect fifth, then two high inharmonic partials left ringing. Each note is
   scooped into from under pitch through a filter that opens on the attack, which is what makes
   it read as brass rather than as a sawtooth. Its root is G3, the same fundamental the
   judgement bell is struck on, so the two read as one hall speaking. Fully synthesised, so the
   full stop lands on the exact frame even on a cold cache.
2. **`spawnConquestClaim()`** — a wide loop of the victor's colour drawn **tight** around the
   tile, brightening as it converges, snapping shut into the army's own sunburst mark and
   letting go. Two throwaway discs; cheap enough for every preset.
3. **The figure draws up** — `drawUp()` leans the shoulders back off the blow and springs them
   level again on `outElastic`, driven off the runtime node rather than a clip so a rig without
   animations gets it too. A lean, not a pose: it finishes inside the pause before the reply,
   because a victory dance would read as the board hanging.

Everything scales off `CONQUEST_WEIGHT[victim.kind]` — the one weight on the board that belongs
to the **victim**. A heavier capture drops the motif's root by up to half an octave, lengthens
its tail, adds an octave as a third note, holds the ring closed longer and throws more chips. So
a queen going down is audibly a different event from a pawn trade, without either one getting
its own choreography.

### Ranged combat (queen and mage)

`RANGED_KINDS` in `src/scene/sceneEngine.ts` routes captures by the queen (`q`) and the mage
(`b`) to `playSpellCinematic()` instead of the melee beat, in this order:

1. Caster and target turn to face each other; the caster does not move off its square.
2. `gatherSpell()` grows a `SpellOrb` (`src/scene/spells.ts`) at the weapon's casting point
   for the length of the strike clip's wind-up, pulling embers inward over a rising charge.
3. `throwFireball()` flies the orb to the target's chest on a flat arc, shedding embers and
   smoke; flight time scales with the distance actually crossed.
4. `spellBurst()` lands it — flash, fire shell, ember cloud, square impact and camera kick.
5. `slay()` then `banish()` run to completion, so the target is **dead and gone** before the
   caster takes a step, and only then does `glide()` march it onto the cleared square.

How much fire is thrown is a profile too — `MAGE_SPELL` versus `QUEEN_SPELL`. The mage holds a
small orb and throws a single bolt. The sorceress gathers roughly half again as long, holds a
much larger ball, and throws a **volley of three**: two smaller leaders that come in off the
shoulder and clap on the body first, then the killing bolt behind them, whose blast is 1.75× the
mage's and rolls a ring of fire out across the square.

The casting point is a marker parented at the head of the main weapon (`focus` in
`src/scene/weapons.ts`), read out of the live pose each frame, so the fire hangs off the
crystal wherever the casting arm swings it. `SPELL_LOOK` gives each army its own fire. The three
spell voices (charge, cast, impact) are synthesised alongside the footsteps — no assets.

**The fire's light comes from a fixed pool.** `SpellLightPool` (`src/scene/spells.ts`) creates
three point lights once with the scene and lends them out per bolt. A light created per fireball
crashed the tab: three.js keys its shader programs on the scene's light counts, so every material
in the hall recompiled mid-fight. Pooled lights are never removed *or hidden* — an invisible
light is dropped from the render state, which changes the count exactly as removing it would —
they are only dimmed to zero and handed back. A fourth simultaneous bolt simply gets no light
instead of a recompile, and the pool is empty on presets without post-processing.

The capture dissolve is a shader injection: a noise field eats the body from the soles up with
a glowing burn edge, while the whole mesh fades and sheds upward-drifting motes.

### Gunpowder combat (pistol, rifle, musket and field gun)

> In a match today the gun beat serves Korvenia's King, Rooks and Pawns (`GUNPOWDER_KINDS` in
> `web/src/scene/sceneEngine.ts`). The kneeling marshal's rifle and the commander's pistol, described below, belong to
> the Bishop and Queen, who now cast spells instead.


The Grande Armée does not fight with witchfire. `attackStyle(kind, arsenal)` in
`src/scene/sceneEngine.ts` routes captures by **every rank except the cuirassier** to
`playGunCinematic()` — the witchfire beat is unreachable under this arsenal, and the cuirassier
still closes with the sabre. The beat is:

1. Both figures turn to face each other; the shooter never leaves its square. A lock, a ramrod
   or a linstock is heard (`audio.gunLock`) as the barrel comes round — that is the hammer being
   *cocked*, a beat before the trigger is anywhere near it.
2. **Down onto the knee**, for a gunner whose `GUNS[kind].stance` says he fights off the stone (the
   marshal alone). `PieceView.playKneel()` runs his `rise` clip **backwards** over `stance.drop`
   (0.85 s), so the knee is planted by an articulated motion rather than the body being blended
   downwards, and the stone is heard taking his weight on the frame he reaches it.
3. **Taking aim.** `PieceView.playAim()` loops the sight picture for `GUNS[kind].aim` seconds
   (0.3–0.55 s): the weapon is brought up and *held* on the body. A rank with no aim clip leans into
   the shot by hand instead, so a gunner is always visibly aiming before anything is fired.
4. **The drill — or the held kneel.** A **standing** gunner plays his firing clip at its own readable
   length (`GUNS[kind].drill = { seconds, impact }`), the shot leaving on the frame the hammer falls
   (`impact`, 0.5–0.64 of the clip) rather than at the swordsman's default 0.42; at the default
   *length* a firing drill was over in a third of a second and the shot read as a flash appearing out
   of a stance.

   A **kneeling** gunner plays no firing clip at all, and this is the whole point of `stance`. Every
   shooting take the generator produces starts and ends on its feet — the marshal's
   `Female_Crouch_Pick_Gun_Point_Forward` measures, on the hips, 92 units (standing) → 68 → back to 93
   by the 70% mark, so its authored ignition frame at 0.6 fires with the man **upright**. Run between
   a kneeling `aim` (hips 48) and a kneeling `reload` (42) it stood him up to shoot and dropped him
   again: three stance flips inside one shot, which is exactly what read as bobbing up and down. So
   he fires **out of the held kneel**, and `drill` becomes purely the beat — 1.02 s of held sights
   before the trigger, the longest wait on the board. Because the muzzle marker is read out of the
   live pose, the shot still leaves the barrel at the height the knee put it.
5. **The trigger breaks**, `GUNS[kind].lock` seconds before the charge lights. `audio.triggerPull()`
   plays the sear letting go, the flint raking down the frizzen and the priming charge catching — the
   mechanical half of a shot (see *Lock time*).
6. One lock time later the gun answers: `spawnMuzzleFlash()` detonates the charge at the barrel
   mouth (see *The flash at the bore*), `spawnPowderCloud()` leaves a bank of smoke hanging in front
   of the gun — soot for a smoothbore, pale ash grey for the rifle (see *The powder bank*) —
   `boreTrickle()` keeps the barrel smoking in the man's hands afterwards, and `audio.gunshot()`
   fires the report on the same frame as the flash.
7. `flyShot()` sends the round **flat and fast** — no arc, no easing; the flatness is what
   separates a gun from a lobbed spell — trailing wisps of smoke as it goes. A ball out of a
   *smoothbore* bellies off the line of sight and comes back onto the body (see below); the rifled
   round is the only one that flies a true line.
8. The hit lands: the ball's own arrival first (`audio.ballImpact()` — a ricochet whine cut short
   by a thud into the body), then flash, sparks, tile strike, camera kick, and for the field gun a
   wave rolling out across the stone plus a long aftershock. The body **breaks open** where the round
   went in — a punch ring square to the flight line, a cone of spall thrown back at the shooter and a
   field of tumbling chips made of the victim's own material (see *The moment the round arrives*).
   **Solid shot does not stop in the man**: a second short flight carries the iron a tile and a half
   past him and skips it off the stone, throwing stone chips and a ricochet spark shower.
9. `slay()` runs, then `banish()` and the **reload drill run together**, so the body is gone and
   the barrel is charged again before `glide()` walks the shooter onto the cleared square. The
   kneeling gunner's reload is served **from the knee he fired from** — `reload()` hands only a
   standing gunner back to his stance — and once the body is cleared `riseToFeet()` brings him up on
   the forward `rise` clip (~0.95 s, the boot heard taking his weight) before he marches. Between the
   knee going down and the square being empty his stance never changes once; the sight picture is
   also slowed almost to a stop at the report (`setAimDrift()`), so he holds what he shot at instead
   of sweeping the board again.

### The ammunition

**Every barrel fires its own round, and each one is a generated sculpt** — `SHOT_MODELS` names one
GLB per round, `src/scene/ammunition.ts` is the fallback foundry, and `GUNS[kind].ammo` says what is
rammed down which barrel. Nothing here is a glowing dot: black powder never fired a tracer, so a
round is read by its *shape*, its *metal* and its *motion*, and only the iron is allowed to glow.

| Round | Barrel | How it is made | How it flies |
| --- | --- | --- | --- |
| **`pistolBall`** | the Emperor, the commander | Cast lead sphere off a two-part mould: raised seam where the halves met, the nipped stub of the sprue, and a surface that is not quite round | Tumbles on the axis it left with; wanders ~0.9 calibres off the line |
| **`musketBall`** | line infantry, cuirassier | The same ball at .69 and visibly softer — twice the mould deformation, because soft lead rammed down a fouled barrel takes a beating | Tumbles; **wanders ~1.6 calibres** — the fattest, least accurate round on the board |
| **`minieBullet`** | the marshal-tirailleur | A lathed profile turned to the real drawing: long ogive nose, bearing body cut by **three grease grooves** (they carried the tallow that kept the fouling soft), and the **hollow base** whose skirt the charge blew out into the rifling | Spins hard about its own nose and stays pointing where it was sent. **Zero wander** — the only true line in the army |
| **`roundShot`** | the battery | Sand-cast iron: an icosphere **pitted** by a stable hash so one vertex in six is a real cavity, with the casting seam still round its middle | Turns slowly, glows out of the bore and **cools across the hall**, drags a bank of air behind it, and carries clean through the body |

Two metals serve the procedural fallbacks, cached and shared: unpolished **lead** (`0xb4bac2`,
`metalness 0.62`, `roughness 0.44`) and **sand-cast iron** (`0x3b3936`, `roughness 0.72`) whose
emissive is animated per shot. Both are deliberately kept *off* full mirror metal and given a floor
of self-lit grey, and `legible()` does the same to every generated sculpt's own materials on load.
The reason is blunt: a near-mirror sphere a few pixels across has nothing to reflect in a torch-lit
hall, so it renders as a black dot and the shot looks like it never happened. A heated round gets
its own material clones (`ownMetal()` for sculpts), so its glow can cool without touching another
shot still in the air.

### Making a shot visible

A true .69 ball is a fiftieth of a man's height and crosses eight squares in about a hundredth of a
second. Rendered honestly it is one pixel for one frame — which is exactly why the gunfire read as
"flash, then a corpse". Three dials fix that, and only these three are allowed to lie:

- **Gauge** (`AMMUNITION[kind].gauge`, 1.7–2.6×) — the round is *drawn* at a legible multiple of the
  bore while its flight path, wander and spin stay on the real numbers. The cannonball needs the
  least help; the Minié bullet the most.
- **Film speed** (`GUNS[kind].speed`, 0.082–0.125 s per tile, clamped to 0.17–0.58 s of flight) —
  slow enough to pick the round up as it clears the bore and follow it into the body. The order
  between barrels stays true: rifled fastest, field gun slowest.
- **Nose blur** (`tracerTexture()` on a tapered cone, `AMMUNITION[kind].streak × NOSE_BLUR`) — a cone
  of blurred metal on the nose of the round, laid along the *travel vector* rather than billboarded,
  lengthening with the round's actual pace (`haste`) and opening from a stub over the first frames,
  because a shot has no blur before it has moved. It rides *with* the round, so it says how fast the
  metal is going and nothing about where it has been — which is why it is now held to half its
  authored length and the path is drawn separately.

On top of that a small **glint** sprite carries caught torchlight so the metal registers against the
dark far wall, and the round now spawns *clear of the bore* (`min(0.42, muzzleFlare(gun) * 0.44)` down
the line of fire) instead of inside its own muzzle flash and powder bank. The orange glow sprite, the
borrowed point light and the dragged-along wake still belong to the iron alone.

### The streak along the flight path

Everything above is pinned to the round, so all of it *travelled with the metal* and none of it said
where the shot had been: you noticed the ball arriving and never saw it cross. `src/scene/tracer.ts`
is the missing half — a short 3D ribbon swept along the path the round **actually flew**, from just
clear of the bore to the body, rebuilt from its own flown samples every frame.

It is geometry, not a billboard, and that buys three things a sprite cannot:

- it **holds its shape from any camera angle** and is occluded by figures and pillars like a real
  object, instead of flipping or swimming as the shot crosses the view axis;
- it **bends where the ball bent**. A smoothbore ball bellies off the line of sight on its `sin(πt)`
  wander and comes back onto the body — that curve used to be hidden inside a straight cone and is
  now the most legible thing about a musket shot;
- it stays **short on purpose** (`StreakLook.span`, 4.2–9 rendered ball diameters ≈ one square). A
  streak reaching all the way from muzzle to victim reads as a laser, which is the one thing black
  powder never was.

The section is a **three-bladed tube** rather than a camera-facing quad: no camera to consult, no
flip, and cheap enough (12–26 rings by preset, `trailRings(captureParticles)`) to run several shots
at once. Two layers are swept along the same spine — a wide faint **sheath** of disturbed air
(`falloff 1.6`) and a thin bright **filament** at 0.42× the width that only lights the few calibres
immediately behind the metal (`falloff 4.2`). One layer alone reads as fog or as a wire; together
they read as speed. Ring radius tapers on `u^0.55` and brightness on `u^falloff`, so the tail
pinches to a needle and dissolves instead of ending on a cut edge.

Two details keep it from looking like a mesh being animated. The ring frame is **carried forward**
from sample to sample (the normal is re-projected square to each new tangent) rather than rebuilt
from a world axis, which is what stops the tube visibly twisting wherever the path turns. And the
tail is trimmed by **sliding the oldest sample along its segment** to keep the arc length exact,
never by dropping samples — popping one makes the tail stutter backwards once per step, sliding it
means the tail dissolves at the same speed the round is travelling. Buffers are allocated once at
full size and drawn through `setDrawRange`, so a streak that has not yet grown to length never
trails stale triangles.

When the round lands, `releaseStreak()` hands the ribbon to a 0.16 s fade of its own
(`(1-t)^1.7`) instead of deleting it on the frame of impact: it dies under the debris and the flash
as the afterimage of something that was moving very fast. Per round —

| Round | Span | Width | Reads as |
| --- | --- | --- | --- |
| **`pistolBall`** | 5 diameters | 0.60 | barely half a square of thin cold air |
| **`musketBall`** | 5.6 | 0.74 | fat, grey, and visibly *curved* |
| **`minieBullet`** | 9 | 0.48 | the longest, thinnest streak in the army — and the only straight one |
| **`roundShot`** | 4.2 | 1.00 | short, wide, hot: scorched air dragged behind glowing iron |

### The flash at the bore

The flame has to be **sized off the round it launches**, which is why `GUNS[kind].flare` is a *ratio*
(4.4–6.0) rather than a width in world units. `muzzleFlare(gun) = ball × AMMUNITION[ammo].gauge ×
flare` is the single source of truth for everything at the muzzle: the flash, the ember shower, the
reach of the borrowed point light, and how far clear of the bore the ball is spawned. When the flash
was authored independently of the ammunition the two drifted apart the moment the rounds became
sculpts drawn 1.7–2.6× the bore — the projectile ended up brighter and wider than the charge that
sent it, which reads as a ball being dropped rather than fired. Tying both to one number means a
change to a round's gauge can never leave its flash behind. Period flame is roughly 4–8 bore
diameters, so the clean-burning rifle sits at the bottom of the range (4.9) and the field gun at the
top (6.0).

The flash is four layers deep, because a single additive sprite is capped at opacity 1 and simply
cannot be made brighter:

1. **The star** — `muzzleFlashTexture()`, billboarded: thirteen ragged petals reaching to the sprite
   edge plus three long primary jets, over a halo that holds **flat white out to a fifth of its
   radius**. That plateau is the point: the bloom pass only takes hold of what already clips at 1, so
   a flash built as a polite gradient blooms on a handful of pixels and reads as a dull spark.
2. **The core** — a small disc of pure white stacked additively over the star's own blown-out centre.
   Additive layering is the only way past opacity 1. It is the last thing to widen and the first to
   die, which is what makes frame one read as a detonation.
3. **The jet** — the smear cone, *not* billboarded, its bright wide end on the bore and its tip
   running out along the aim. The flash therefore grows *along the barrel* instead of only swelling as
   a disc, and it tells the eye which way the round just went.
4. **The lead bloom** — a second, warmer puff a barrel's width down the line of fire.

The envelope carries as much as the size. Powder ignites in one frame, so the whole stack is **held at
full brightness for the first fifth of its life** (`IGNITION`) and only then falls away on a `(1-t)²·¹`
curve — a flash that starts decaying on frame one never registers at 60 fps. The dying beat carries a
flicker (`0.82 + 0.18·|sin|`) because a charge guts out unevenly rather than dimming on a dial, and
the borrowed light burns at `fade × 38 × flame` over a distance that grows with the charge.

The wander is not decoration. A ball rattling down an unrifled barrel leaves it turning, and a
turning sphere curves — which is exactly why a musket could not be trusted at a hundred paces.
`flyShot()` bellies the ball out along a tilted cross-axis on a `sin(πt)` curve, so it peaks
mid-flight and closes back onto the body: visibly not a straight line, still a hit.

All four rounds are flown as **generated sculpts** (`SHOT_MODELS`, each primed by
`primeShotModel()` behind the game). The generator reports every one of them as *directionless* (a
body of revolution has no intrinsic front), so the loader takes each sculpt's **measured long axis**
as the nose instead of guessing a yaw constant, normalises it to one unit nose-to-base and centres
it. Until a GLB lands, that kind is turned procedurally to the same contract: **nose along +Z,
centred, one unit long**, so a shot only ever scales it by its gauge — and the first shot of a game
is never a blank.

### The moment the round arrives

A shot that ends in a warm sprite puff is a spell, not a kill. `src/scene/shatter.ts` replaces that
beat with something that visibly **breaks**, and it is deliberately geometry rather than billboards —
the whole point of the moment is that the body came apart. Four things fire on the same frame, in the
order the eye reads them, and all of it runs inside **two instanced draw calls** on the tween clock:

1. **The punch ring** — a disc of light square to the line of flight (oriented, not billboarded),
   snapped open on the surface it struck and gone within 0.18 s. The only non-physical part; it
   exists to say *where* on the body the round went in.
2. **Sparks** — real stretched geometry, not dots. Each spark is a four-sided sliver pointed along
   its **own velocity**, so it draws a streak that turns as it flies and whose length tracks its
   speed: a long line while it is quick, a dot once it is spent. They leave in a cone thrown *back*
   at the shooter, because spall comes off the struck face; they cool white → orange → dull red on
   their own clocks through per-instance colour; they **gutter** rather than fade; they skitter off
   the flagstones with their run intact and their lift gone; and roughly one in six is given a much
   longer life so the shower never stops like a switch.
3. **Fragments** — chips of whatever the victim is made of: crushed tetrahedra with per-instance
   colour and value scatter, tumbling on their own axes under gravity, bouncing off `BOARD_TOP` with
   material-specific restitution plus tangential friction and a knocked-down tumble, coming to rest
   lying on the stone, then pulled under over the last quarter of their life so the board is never
   left littered.
4. **Dust** — the haze the caller layers on top, tinted by `impactDust(body)` so it is the colour of
   what just broke instead of the colour of the shooter's powder.

**The debris is made of the victim, not of the shot.** `impactBody()` maps army × rank onto a recipe,
because a ball into an obsidian idol cannot spray the same grit as a ball into a wool coat:

| Body | Who | What comes off |
| --- | --- | --- |
| `marble` | Ivory Kingdom ranks | Pale chips and bright dust, moderate sparks |
| `obsidian` | Sun Empire ranks | The most fragments and the widest spread — glass *flakes*, so long razor slivers (3.4× sliver), near-black with a jade fleck and a jade-green spark cool-down |
| `plate` | cuirassier + guardians of any army | Steel spall, few chips, **the brightest spark shower on the board** (30 at power 1, 10.5 m/s), almost no dust |
| `uniform` | Grande Armée coats | Navy wool, buff leather, gilt lace and shako brass; slow, absorbing, lands where it falls (0.16 restitution), barely any sparks |
| `flagstone` | the floor of the hall | Stone chips and a long ricochet shower that skitters away across the tiles |

**How hard it breaks comes from the round**, not from the rank: `AMMUNITION[kind].shatter` scales
count, speed and size together — `0.72` for a pistol ball, `1` for the musket ball, `1.24` for the
Minié (lighter, but arriving far faster and still spinning), `2.5` for six pounds of iron. And
`.through` decides whether there is exit spall as well as entry: soft lead at black-powder velocity
flattens and stops, while the spun conical bullet and the solid shot both come out the other side and
throw a second, wider, slower cone the way they were already going. The round shot's skip off the
stone a tile and a half beyond the body gets its own `flagstone` shatter aimed down into the floor.

Instance counts are capped off `captureParticles`, so the whole effect scales with the graphics
preset, and the hole throws a borrowed point light for a fifth of a second on `postFx` presets only.

**Black powder is recorded, not only synthesised.** `GUN_AUDIO_URLS` holds one take per barrel
(pistol, musket, rifle, cannon) plus the ball's impact; they stream in behind the music like the
death cries, and `GUNS[kind].voice` says which one a rank fires. Nothing is ever silent: the full
synthesised voice plays alone until the take has decoded.

Two things about a generated take cannot be taken on trust, and `analyseTake()` measures both off
the audio at decode time rather than believing the file:

- **Where the shot actually starts.** A generated sound effect is a *clip*, not an event: it opens
  with whatever room tone the model felt like. The first set of barrels was measured at **54 ms of
  silence in front of the Charleville's crack**, and the rifled barrel did not reach its peak until
  **171 ms in**. Played from sample zero on the frame the hammer fell, the report therefore landed
  three to ten frames *after* the muzzle flash — the shot was seen, then heard. Playback now starts
  at the take's own onset, so the transient lands on the requested instant. The onset is found from
  the **loudest** 4 ms window and then walked *backwards* to the foot of the attack; a plain
  threshold crossing is useless here, because it latches onto the room tone and calls a clip whose
  crack is 170 ms deep “aligned at 0 ms”.
- **How loud it happens to be.** Recording levels came back anywhere between 0.18 and 1.55
  full-scale — a 9× spread that swamped the authored per-barrel mix entirely. Every take is now
  normalised to a common peak (clamped, so a hissy one is never boosted into noise), which is what
  makes `volume` mean the same thing whichever barrel is talking.

How much synthesised voice stays underneath is then authored **per barrel** in `SHOT_VOICES`, not
derived from the calibre — “how good is this recording” is not something a bore diameter can
express. The musket's take has the hardest transient of the four and keeps only 34 % of the synth
beneath it; the flintlock's recording is mostly hall, so it keeps 60 % or the shot has no edge on
the frame it happens. A recorded cannon brings its own wall echo, so the synthesised one steps
aside. Per-shot detune is deliberately kept to a couple of per cent: a larger rate change would
drag the transient off the frame the trigger broke on, which is the one thing this must not do.

#### Lock time

A muzzle-loader is **two** sounds, not one. The sear releases, the flint rakes the frizzen, the pan
flashes — and only then does the main charge in the barrel light, 40–70 ms later on a flintlock and
longer on a gun touched off at the vent with a portfire. That gap is lock time, and it is the whole
reason a real shot sounds like a chain of events rather than a single bang.

`GUNS[kind].lock` states it per barrel and the engine plays the two halves apart: `audio.triggerPull()`
— the sear breaking, the flint scrape, then a thin hiss of priming powder running right up to the
report — fires on the frame the trigger is pulled, and `audio.gunshot()` follows one lock time behind
it, on the same frame as the muzzle flash. The marksman's hand-fitted piece is the fastest ignition
on the board (38 ms — a slow lock throws the shot off at the range he is expected to hit at), the
service musket is coarse-primed and slower (58 ms), and the field gun's vent is by far the longest
wait between the order and the boom (120 ms), with a lower, longer fuse hiss instead of a flint
scrape. Without this the report is the only thing the ear ever gets, and the moment the finger moved
is inaudible.

`GUNS[kind]` holds the bore. The Emperor's flintlock is deliberately the quietest kill on the
board — a dry crack, a puff of smoke, no spectacle. The marshal's rifle is the longest held
breath (0.62 s of aim — dropping into the kneel *is* his aim — before a 1.7 s drill) and the
flattest, fastest ball, with less flame than the line's musket: a marksman is one clean crack,
not a volley. The musket is a hard crack over a chest thump and a real bank of white smoke. The
field gun is the loudest thing in the hall, louder than the crown's judgement: a sub-bass slam
with the report coming back off the far wall.

### The powder bank

Smoke is the slowest thing a gun makes. The flash is three frames and the ball is half a second,
but the cloud is still drifting over the square long after both — so `spawnPowderCloud()` is built
as air rather than as a sprite pop. It used to be a handful of billboards that appeared on one
frame, slid outward in a straight line at constant speed and dimmed together, which read as a
single puff switching on and off. A charge actually does three distinct things, and each lobe of
the bank now carries all three on **its own clock**, integrated from its absolute age (a closed
form, so the smoke is identical at any frame rate):

1. **The vent.** Gas leaves the bore over about a tenth of a second, not at once, so the lobes are
   *born in sequence* across `vent` (0.17 s for a smoothbore, 0.10 s for the rifle's tight-patched
   charge) and the earliest gas gets the hardest shove (`push = 1 − order·0.62`). The bank visibly
   grows *out of* the barrel instead of appearing around it, and the cool late gas is left curling
   at the muzzle.
2. **The stall.** That ejection speed is eaten by the air almost immediately — each lobe travels
   `jet/drag · (1 − e^−drag·age)`, i.e. it lunges perhaps a square forward and stops. From there it
   is only buoyancy (which *builds* as `age²`, because powder smoke sags off the barrel before it
   climbs), the hall's own draft, and its own turbulent curl: a per-lobe `sin` swirl so the smoke
   rolls over itself rather than sliding rigidly, with angular drag on the sprite rotation.
3. **The dissolve.** Mass is conserved while volume is not, so opacity carries
   `(seed/width)^1.35` on top of its fade: smoke gets faint **because it is spreading**. Each lobe
   swells on `age^0.55` (fast while the gas is hot, easing off after) and holds its own lifetime,
   with roughly one in six given a longer one — the bank thins into a haze you can read the board
   through and never ends on a single frame.

Two shared touches keep it in the room: `HALL_DRAFT` (a couple of centimetres a second, the same
for both armies) is what finally carries the bank *off* the square rather than letting it dim where
it was made, and `floor` flattens anything that sags to `BOARD_TOP` instead of letting it sink
through the stone. `GUNS[kind].smokeHang` states the linger per barrel — 1.7 s for the Emperor's
flintlock up to 3.8 s for the field gun — and every one of them outlives its own shot.

**The barrel goes on smoking after the crack.** The bank is made once, where the gun was fired, and
left in the air — air does not follow a man around. But a fouled bore keeps venting for a second or
two, and *that* smoke belongs to the weapon, so `boreTrickle()` emits `GUNS[kind].boreSmoke.wisps`
threads on a clock, each one reading `PieceView.muzzleOrigin()` at the moment it is made. The
thread visibly trails the muzzle as the marksman brings his rifle down out of the kneel, and each
wisp is thinner, slower and longer-lived than the last, because the bore is cooling.

**The rifle's smoke is its own.** `GUNS[kind]` carries the character of the powder as well as the
bore (`smokeTint`, `smokeDensity`, `fineSmoke`), because a rifled barrel firing a small,
tight-patched charge burns it almost completely. The marksman's bank uses `fineSmokeTexture()`
instead of the musket's soot blob — a high-key, low-alpha, threadier bloom — tinted a fixed pale
ash grey (`0xdfe4ea`) rather than the faction livery, at **0.74 density**: sheer enough to keep
seeing the target through it. The answer to a rifle making less smoke than a musket was never to
make it *thicker*: there are **more lobes** (12 against the musket's 8), each smaller, faster off
the bore, quicker to stall, lifting harder and expanding further — and it **hangs 3.2 s** with the
bore trickling for 1.5 s after, so the shot can be watched coming apart. The wisps the ball trails
on its way over carry the same pale tint, shorter life and more rise. Every other barrel keeps the
dirty livery-tinted soot (the field gun at 1.15 density and 14 lobes, the Emperor's flintlock at
0.85 — a puff, no spectacle).

The piece is not nudged by its own charge, it is **thrown** (`gunRecoil()` →
`PieceView.setTrainRecoil(back, lift)`): the wheels leave the stone and the muzzle jumps in under
a tenth of a second, the carriage comes down while it is still running back, rolls a little
further, and only then is heaved up to the mark again over most of a second. Dust and grit are
hammered out from under the wheels on the frame it fires, the trail is heard slamming back just
behind the report with the wheels landing after it, and the hall takes the shock of the recoil a
beat *after* the shot rather than with it. Every voice is synthesised by `calibre` in one mixer
method — no assets, so a volley never waits on a download.

**The marksman is watched, not looked through.** The rifle shot used to be staged from behind a
full-screen sight picture (`SceneCallbacks.onScope` → `ScopeOverlay.tsx`, `.mc-scope`): a dark tube
around the body, a brass two-wire reticle tracking it, a per-shot hand tremor rolled from range, a
recoil that threw the picture off the mark — all of it sitting on top of the hardest lens punch-in
on the board (8.5°). All of it is gone, callbacks and CSS included, and his framing is now the
line infantry's (5.5°).

The reason is that the two effects were competing for the same moment. The overlay took the kill
*out* of the hall — you stopped watching a man on a battlefield and started watching an interface
— and the drill had to be stretched to 2.1 s to give the tube something to fill. What reads as a
marksman is far simpler: **he drops onto one knee to take the shot, and only then.** That kneel used
to be his permanent stance (a figure crouched behind cover for an entire game, which is why nothing
about the shot looked like an act of aiming), so the sequence is now
stand → kneel → level → fire → reload on the knee → up onto his feet → march, all of it in world
space where the rest of the hall is.

**And he holds that kneel for the whole shot.** Getting the kneel into the beat was only half the
job: the pose then had to survive it. Between a kneeling `aim` and a kneeling `reload` sat a *firing*
clip that measures, on the hips, standing → crouch → standing, with its ignition frame on the way
back up — so the man stood to fire and dropped twice per shot, and a beat built around one clean
kneel read as bobbing. Nothing in a clip's name tells you this; only its hip track does. The
kneeling shot therefore has **no firing clip** and is fired out of the held aim, `GUNS.b.stance`
declares the kneel so the engine knows which pose owns the shot, and the two stance changes that are
left are real motions off one generated take — `Kneel_on_One_Knee_and_Stand` reversed to go down,
forwards to come up — rather than crossfades between two heights.

**The gun goes where the arms go.** A prop parented to a hand bone at a fixed body-space angle
suits a blade at rest, but it leaves a rifle standing straight up through an aiming clip.
Firearms therefore declare `hold` in `src/scene/weapons.ts` and their angle is re-solved against
the live skeleton every frame (`AttachedArms.align()`, called right after the mixer): a `longArm`
is laid **downrange** — along the figure's own front, since a shooter has already turned to face
what he is shooting at — with the two fists supplying only the cant and the elevation, so a
levelled musket lies about 20° across the body with the butt in the firing shoulder; a `sidearm`
follows the forearm through the wrist, lifted toward the figure's front so a hanging arm carries the
pistol low instead of aiming at its own boot. Roll comes from the barrel pitched a quarter turn
about the lateral axis — trigger guard forward when upright, floorward when levelled, no flip in
between. Carried guns are exempt from the floor-clearance clamp that keeps grounded shafts out of
the board, which is what had the crouching marksman gripping his rifle by the butt plate.

**The fists do not straddle the barrel.** The long arm used to take its barrel line *straight* from
the vector between the two fists, on the assumption that a shouldered clip puts the support hand out
on the forestock. Measured on the rigs that actually shoot, it does not. The Grande Armée's aim takes
are archery clips, and in them the fists sit side by side **across the chest**: the hand line runs
0.90–1.00 along the figure's lateral axis, leaving almost nothing along its front — and the residue
that was being used as the barrel's *direction* changes sign several times per loop. The line
infantry's aim reads front = −0.24, −0.23, +0.27, +0.54, +0.40, −0.22, +0.02, −0.28 across one scan,
and its firing clip is at −0.26 on the authored ignition frame — so the musket swung between
pointing downrange and pointing back over its owner's shoulder, and **the shot was taken from the
reversed half**. The marksman's rifle marched backwards on all nine samples of its charge cycle for
the same reason. The pistols never showed it because the `sidearm` rule has always carried a front
bias; the long arm simply lacked the equivalent guarantee. It now has one, and every clip on both
rigs (stance, aim, strike, march, reload, rise, death) sits 3–22° off the front with no sign changes
anywhere.

The shot leaves the gun itself: `muzzle` markers in `src/scene/weapons.ts` are parented at each
barrel mouth (pistol, musket, gun bore) and read out of the live pose each frame, exactly like a
caster's `focus`. The **field gun is a towed prop**, not a held one: it hangs off the sculpt root
in body axes with its own wheels, carriage, trail and imperial eagle, so it travels and turns
with the guard but is untouched by the skeleton — a gun carriage must not crouch when its crew
does. Flash lights are borrowed from the same fixed `SpellLightPool`.

## The Napoleonic arms

Every other army is armed from primitives, and should be: a fantasy greatsword has no original to
be wrong about. The Grande Armée's arms do. A Charleville Model 1777, an An XI cuirassier sword and
an An XIII officer's flintlock are documented objects down to their brass furniture, and a
box-and-cylinder version of one reads as a toy in a hand that is otherwise a real sculpt — so all
six are **generated meshes**, listed in `ARM_SCULPTS` (`src/assets/generated.ts`):

| Rank | Weapon | Sculpted detail the primitives could not carry |
| --- | --- | --- |
| Line Infantry | Charleville 1777, bayonet fixed | Full walnut stock, brass butt plate and three barrel bands, lock with cock and frizzen, ramrod under the bore, socket bayonet past the muzzle |
| Marshal-Tirailleur | 1793 Versailles rifled carbine | Raised cheek piece, leaf rear sight, brass ramrod pipes, sling from butt swivel to middle band, no bayonet |
| Cuirassier | An XI heavy cavalry sword | Four-branch brass bowl guard, wire-bound grip, flat-backed blade with a wide fuller |
| Napoléon | General officer's dress sabre | Gilt bronze knuckle-bow hilt, blued and gilt-etched blade |
| Imperial Commander | Marengo presentation sword | Ivory grip under gold wire, laurel-chased bow, eagle's-head pommel |

**A sword is the length of the real one, and it is held out of the man's own silhouette.** Both are
easy to get wrong in ways that look like a broken model rather than a wrong number. The Emperor's
dress sabre was fitted at 0.72 of his height — a 1.26 m blade, longer than the trooper's An XI, on a
man who stood 1.69 m — and every Napoleonic blade rested at `(-0.05, 1, 0.14)`: straight up, leaning
a shade *toward* the spine. The fist sits at about half a figure's height, so anything longer than
half a body reaches past the crown, and the inward lean walks it up the middle of the silhouette:
that sabre crossed head height at x = 0.219, the exact edge of the bicorne, so from the board's
camera the Emperor's own blade was drawn across his face. Fixed by measurement, not by taste — the
dress sabre is 0.54 (95 cm overall, so *shorter* than the cuirassier's 0.63, which was already
right) and the court sword 0.58, while `BLADE_AT_REST` rakes all three out ≈27° and forward ≈15°.
The blade now leaves the fist heading away from the body, tops out at jaw height instead of above
the hat, and reads as a diagonal in the open half of the square. The primitive fallbacks were
shortened in the blade only, never the hilt: a hilt is the size of a hand whatever the blade does.
| Napoléon / Commander | An XIII officer's flintlock | Chequered half stock, gilt side plate and butt cap, brass fore-end cap |

The hard part is not downloading them. **A generated weapon arrives in an arbitrary pose**: the
cuirassier sword measures 0.97 × 1.00 × 0.96 because it lies along the diagonal of its own bounding
box, so nothing in the file says which way the blade runs, which end is the point, or which side the
trigger guard is on. Rather than eyeball six rotations, `src/scene/armoury.ts` **measures** each
sculpt and fits it into the exact local frame the primitives are authored in — length up `+Y`, butt
on the origin:

1. **Long axis** from the principal axes of the vertex cloud (a bounding box cannot answer this for
   a diagonal model — all three sides are equal and none of them is the blade).
2. **Which end is the point** from the cross-section at each end: muzzles, bayonets and blade tips
   taper, butt plates and bowl guards do not. The Marengo sword arrives hilt-last and the pistol
   muzzle-first; neither needs a special case.
3. **Roll** from the two remaining axes. A blade keeps its flat across the swing (`±X`, matching
   `curvedBlade`), so a sculpted sabre still swings edge-first. A firearm's lock plane stands in the
   barrel's own plane (`±Z`), with the trigger-guard side found by stepping from the **bore out to
   the stock**: the slice just behind the muzzle is bare barrel, the butt quarter is all wood and
   furniture, and a gun's stock hangs *below* its bore — so the offset between those two bands
   points at the underside, whatever else is bolted to the weapon. That is what keeps
   `gunOrientation`'s promise (guard forward when carried upright, floorward when levelled) true for
   a mesh nobody rotated by hand.

   This was read off the **centroid** until it bit: muzzle third against the middle of the whole
   vertex cloud, which is the same answer only while nothing but the gun pulls that centroid off the
   bore. The Versailles rifle does — its slack sling loops `0.34` of the weapon's length clear of
   the stock, four times the rifle's own lateral thickness (`0.087`) — and it dragged the centroid
   past the barrel. Both long arms were therefore fitted **upside down**: sling arcing over the
   barrel, lock and trigger guard turned at the sky, on every line infantryman and every marksman
   that carried one, in every clip. The flintlock pistol has no sling to fool the test and reads the
   same under either rule, which is why the Emperor's hold never looked wrong.
4. **Which way round** — the *sign* of that roll, which an eigenvector cannot give: `±narrow` both
   put the flat across the swing, so which one came back was decided by whichever way the Jacobi
   sweep happened to fall. On a straight blade that is invisible; on a curved one it is the entire
   silhouette, and it is why the Emperor was seen holding his sabre like a sickle. A blade therefore
   settles it by **the bow of its own curve**: the belly — the convex side — is put on `+X`, the side
   `curvedBlade` sweeps toward and `knuckleBow` bulges toward in the primitives these sculpts stand
   in for. A straight court blade has no curve to read (the Marengo sword bows 0.03% of its length),
   so it falls back to the hilt's own lump, which on a presentation sword is the knuckle bow.

   Which way that belly faces on a *figure* is the mount's business, not the fitter's:
   `restOrientation` projects the **body's** front, and the body's front does not mirror with the
   hand, so a prop's own `+X` lands on the body's `+X` — the figure's left — whichever fist holds it
   (measured: `(0.90, ∓0.45, 0)` for both hands). An `edged` blade is therefore rolled half a turn
   (`EDGED_FLIP`) in the fist where `+X` is the *outward* side, so the belly always bows across the
   body and the point sweeps away from its owner. Bowed the other way, on the Emperor's own rig, his
   dress sabre came to rest with the point at 0.80 out and 1.68 up on a 1.70 m figure — its tangent
   turning back in over the crown of his bicorne. Bowed across, the point carries on outward (0.85)
   and clear of him. Only the three curved Napoleonic blades are flagged `edged`; a straight sword
   rolled half a turn looks identical, so the medieval and Sun Empire arms are untouched.

Only two numbers per weapon are authored: the **fist** and the **bore**, as fractions of the
weapon's length, because no measurement finds a trigger. Both were read off each sculpt's own
cross-section profile — the bulge of the lock, the gap between pommel and guard — and land within a
couple of percent of the hand-built props they replace (the rifle's fist at 0.30 of its length
against the primitive's 0.30; the musket's bore at 0.80 against 0.77). On the musket the marker is
the bayonet **socket**, not the bayonet point: the flash has to leave the barrel, not the blade
beyond it. `src/scene/armoury.test.ts` throws a primitive-built sword and musket into a random
orientation and checks they come back standing on their butts, point up, guard forward — a **slung**
musket besides, its loop authored far enough off the underside to drag the centroid past the bore, so
the roll can never quietly regress to the centroid test — and a **swept sabre** fed in from both
halves of the roll, which has to come back belly-on-`+X` from either, so the sickle cannot come back
either.

Everything downstream is untouched by the swap. The sculpt supplies grip and muzzle; the *loadout*
still owns the rest angle, the wrist offset and the pose-driven `hold`, so the marksman still kneels
and levels, the Emperor still carries low, and `muzzleOrigin()` still finds the bore. Sculpts are
downloaded **with** the rosters (`armSculptWarmJobs`, in the shared window in
`src/scene/gltfQueue.ts`) rather than after them, because a figure is armed the instant it is built —
a weapon that lands late is a musket the rest of the game never sees. Geometry and textures are
shared across the army, only materials are per figure (the highlight, fade and dissolve write into
them), and any sculpt whose download fails falls straight back to the primitives: a plain musket
beats an unarmed soldier.

## Swapping in your own models

Every army is one entry in `ARMY_SKINS` (`src/assets/generated.ts`) — label, blurb, rank names,
weapon family, sculpt URLs, clip URLs and voices:

```ts
export const ARMY_SKINS: Record<ArmySkinId, ArmySkin> = {
  ivory: {
    label: "Aethelgard",
    arsenal: "kingdom",   // weapon family in src/scene/weapons.ts
    native: "w",          // the side it was painted for
    still: { k: "…king.glb", q: "…queen.glb", /* … */ },
    animated: { /* rigged GLB + one GLB per clip, per rank */ },
    cries: { /* one voice per rank */ },
  },
  /* sun, empire, kwind … */
};
```

A fifth army is that one entry plus a `LOADOUT` row in `src/scene/weapons.ts`; it then shows up
in the shell's **Settings → Armies** on its own (the panel renders `ARMY_SKIN_ORDER`). The desktop and Quest setup
list their armies in `shared/play/setup.ts` and `ARMY_KINGDOMS` in `shared/play/match.ts`.

Drop glTF/GLB characters into `web/public/models/` and point the entries at
`/models/your-king.glb`; the three kingdoms made for Crownfall are served from `main game/public/models/` instead
(`LOCAL_MODEL_ROOT`). Requirements:

- **Orientation** — Y-up, facing +Z, or edit `PIECE_MODEL_ORIENTATION` in the same file; the
  loader derives the correction quaternion from the declared front/up axes.
- **Scale** — any. `PieceFactory.normalize()` measures the model, rescales it to the height in
  `PIECE_HEIGHT` (`src/scene/pieces.ts`), centres it on X/Z and grounds it on Y.

`PIECE_HEIGHT` is deliberately **two tiers, not six**. The board only has to say one thing about
a figure at camera distance: is that a footsoldier, or is it somebody. So the knight, the mage
and the tower guardian stand in the royal band with the queen (0.98 / 1.00 / 0.99 against her
1.00) and only the king rises above them at 1.12; the pawn stands a tier below at 0.78. Their old
0.84-0.88 put them barely a hand over the pawn, and three officers reading as footsoldiers is a
board that lies about itself. Everything hung off a figure follows the number — the crest above
its crown, its pick collider, its held weapons, the sole line the dissolve burns up from — so
the rest of this is one edit, with two exceptions worth knowing:

- **Crests and map tokens are re-ranked with them** (`BADGE_SCALE`, `TOKEN_SCALE` in
  `src/scene/rankBadges.ts`). A minor-piece crest floating over a royal-sized figure reads as an
  undersized sticker, and the flat overhead map keeps the same two tiers so switching views does
  not silently re-rank the army.
- **The footsoldier is not a token** (0.78, up from 0.70). Sixteen of the thirty-two figures on the
  board are pawns, so they are what the hall mostly *is*; at 0.70 a man stood barely two thirds of
  the tile he occupied and read as a marker on his square rather than a soldier holding it. 0.78
  still leaves a fifth of a square of daylight up to the officer band, which is what keeps the two
  tiers separable at camera distance.
- **The battery's gun is sized against its crew, and pays for it out of its track**
  (`WeaponSpec.bulk` / `WeaponSpec.track`). A real Gribeauval 6-pounder rolls on wheels about four
  fifths of a man's height and is longer than a man is tall; at the old `bulk: 0.85` this gun's
  wheels reached barely a third of the artillery guard's height, so the rank read as an officer
  wheeling a toy. It cannot simply be scaled up either — one square is `TILE` wide, and a uniformly
  grown carriage puts a wheel down on the neighbouring piece's tile. So `bulk` rises to **1.22**
  (wheels at roughly half the guard's height, trail-to-muzzle just under a square) while
  **`track: 0.8`** squeezes the gun on its *own X* — the axle. That is the one axis the eye does not
  audit: the wheels stand in the YZ plane, so narrowing the track only thins their tyres, it never
  turns a wheel into an ellipse. With the park pulled in to `(0.2, 0, -0.04)` and the hauling yaw
  eased from 0.14 to 0.07 rad (yaw trades length for width), the bigger gun overhangs its tile by
  **0.03 units instead of the old 0.11** — half again the gun, in less of the neighbour's file.
- **Materials** are cloned per instance and tinted per faction in `applyFactionLook()`.

If a rigged model fails to download the loader falls back to the static sculpt, and if that
fails too, to a procedural primitive figure — **the game always stays playable**.

To animate your own characters, fill the army's `animated` roster with a rigged GLB plus one
GLB per clip; any missing clip is simply skipped (no `walk` clip just means that rank slides),
and a clip that fails to download is retried on demand the next time the game needs it.

For shipping, compress the GLBs instead of streaming them from a remote host:

```bash
bunx @gltf-transform/cli optimize king.glb public/models/king.glb \
  --compress draco --texture-compress webp --texture-size 1024
```

## Audio

The match sound is the King's Gambit's: every piece on the board is a person held in its trance. As its killer comes
for it, a piece may wake and plead ("What? No, no, I don't want to die!"). The blow waits for its last word, at most
1.1 s longer than it otherwise would, then cuts it off, and the same voice dies. Its soul leaves as the body falls,
and the fallen stay in the hall: a bed of their whispers grows as the board empties, and single whispers
("Who moves us?") drift past between moves. Moved pieces speak too: who moved me, it's coming for me, they were right
beside me. Check rings a bell over a rising heartbeat, and the king sometimes speaks under his breath. Checkmate tolls
the funeral bell, the mated king says his last words, then a closing cue plays.

- **Voices and effects:** 838 clips (about 23 MB of MP3), bundled from `web/src/assets/audio/gambit/` and listed in
  the generated `web/src/audio/gambit-assets.ts`. Each kingdom has a voice for every rank (two for its Pawns): pleas,
  deaths, barks, check, defeat and victory lines. Around them are the whispers of the fallen, the duels' cues (clashes,
  efforts, falls, whooshes), flesh and gore, armour and dropped weapons, footsteps, the spells' and summons' sounds,
  and the beds and stings.
- **Rules:** which voice a piece has, how often the doomed wake and how the fallen grow are in
  `shared/play/gambit-sound.ts`; who speaks after a move, and when, is in `shared/play/gambit-barks.ts`. Both have tests
  (`npm run test:play`). A bark never starts over a plea, a death cry, a whisper or a king's line.
- **The score:** a match is scored like a film. As it opens, a woman sings the leitmotif, "Tombe, couronne", in French
  over piano and harp; the cues then follow the board: rest, rising, battle, peril in check, the last stand in the
  endgame. The director, `shared/play/match-score.ts`, reads the phase, captures, threats, check and the armies'
  morale, answers quickly and settles slowly, and times the closing cue to the mated king's last word. The cues share
  one pulse and key, so a change lands on a bar line ([how it was made](web/sound-design/score/README.md);
  player: `web/src/audio/scorePlayer.ts`).
- **The opening and the kingdoms' reveal** have their own cues, keyed to each beat (`web/src/audio/opening-cues.ts`).
- **Loading:** the match is silent for its whole loading screen and is heard from the moment the loading screen goes.
- **Mixer:** `web/src/audio/audioManager.ts` has looping beds (the hall, a dirge, the heartbeat and the fallen), a
  voice bus with a stone-hall reverb and the effects bus.
- **3D sound:** every sound that happens somewhere on the board (steps, blows, deaths and falls, spells at their
  squares, summons, duels, piece voices from the piece) is placed with the browser's HRTF, heard from the camera on
  desktop and from the head in a headset; music, menus, narration and lessons stay unplaced. The rule (distance, the
  gentle placement from the high desktop camera, equal-power on the Low tier) is `shared/play/spatial-sound.ts`; a sound
  that cannot be placed keeps its old stereo pan. Settings → Audio → **3D Sound** (on by default, best with headphones),
  on desktop and Quest.
- **The arenas' reverb:** Eclipse's and Violet Night's halls are impulse responses baked offline with Steam Audio
  (Apache-2.0) from the arenas' own geometry and played by the mixer's convolvers, the synthetic halls kept as the
  fallback. How they were baked and how they measure against the old halls:
  [web/sound-design/rooms/README.md](web/sound-design/rooms/README.md).
- **Settings:** the menus' Master, Music and Effects levels, and 3D Sound, apply in matches and AI battles. The menu's
  background board stays silent, apart from steel and stone.
- **Fallbacks:** footsteps, the wooden set-down knock, the claim motif fired when a square changes hands
  (`conquest()`), body falls and UI blips are synthesised with oscillators and noise buffers until the recorded clips
  arrive. Playback starts only after the first user gesture (browser autoplay policy).
- **The menu** plays the shuffled 26-track soundtrack ([soundtrack](docs/CROWNFALL_SOUNDTRACK.md)); each film
  carries its own mix ([film sources](main%20game/public/video/SOURCES.md)).

How every match clip was made, how each was checked, and how to remake or re-level them are in
[web/sound-design/gambit/README.md](web/sound-design/gambit/README.md).

> **Note on hosted assets.** Aethelgard's figures and the older death cries are still streamed from remote URLs listed
> in `web/src/assets/generated.ts`. If you fork this for production, mirror them into the game's public folder and
> update those constants so your build does not depend on someone else's CDN. The other three kingdoms and the match
> audio ship with the game.

## Testing and CI

**CI** (`.github/workflows/checks.yml`) runs on every pull request and every push to `main`, on Node 22: `npm run setup`,
the generated Quest asset copies, `npm run typecheck` (desktop and Quest), `npm run test:all` (every `node:test`
suite), the `web/` vitest suite, `npm run check:sync` and `npm run check:legacy:lazy`.

Browser, headset and build checks stay manual: the Playwright scripts in `main game/scripts/` (`verify-*.mjs`, run
against a dev or preview server; see [`main game/README.md`](main%20game/README.md#browser-verification)), the `web/`
browser suite (`npm --prefix web run test:browser:run`) and both builds. Software WebGL in these checks does not
establish real-GPU or headset performance.

**The game audit.** [`docs/GAME_AUDIT_FIX_PLAN.md`](docs/GAME_AUDIT_FIX_PLAN.md) collects five reviews (match logic,
arena rendering, menu, My Legacy and Quest, plus tooling; in [`docs/audit/`](docs/audit/)). Their fixes covered match
rules and sound, scene cost and GPU memory, arena loading and rematch in place, the menu, the village runtime, Quest
and asset weight; [`docs/audit/FIX_STATUS.md`](docs/audit/FIX_STATUS.md) records each finding's state (at its last
count: 98 done, 12 partial, 1 open, 6 obsolete, 8 needing a decision).

## Scripts

Run from the repository root:

| Script | What it does |
| --- | --- |
| `npm run setup` | `npm ci` in the root, `main game/` and `main-game-vr/` (checks for Node 20.19+) |
| `npm run dev:desktop` | Desktop dev server, port 5173 (starts the village service when configured) |
| `npm run dev:quest` | IWSDK-managed Quest dev server and browser, HTTPS port 8081 |
| `npm run build` | `build:desktop` then `build:quest` (each typechecks; the Quest build packages the desktop Play app) |
| `npm run typecheck` | Typecheck desktop and Quest |
| `npm run test:all` | `test:play`, `test:settings`, `test:audio`, `test:showcase`, `test:quest`, `test:legacy`, `test:legacy:desktop`, `test:characters`, `test:chronicles` and `test:scripts` |
| `npm run test:legacy:engine` | The `web/` Legacy vitest suite |
| `npm run check:sync` | Quest's generated UI and copies of desktop assets and films are current and match their hashes |
| `npm run check:legacy:lazy` | The built module graph keeps My Legacy lazily loaded (run after both builds) |
| `npm run assets:village:install` | Download and verify the private Elderbloom village (`-- --verify-only` checks an installation) |
| `npm run assets:village:configure` | Write the ignored development settings for the village |
| `npm run assets:village:serve` | Run the village's local file service by hand |

In `main game/`: `npm run dev`, `build`, `preview`, `typecheck` and `test` (`scripts/verify.mjs`). In `main-game-vr/`:
`npm run dev` (with `dev:down` and `dev:status`), `build`, `preview`, `typecheck`, `test`, `generate` (the Quest UI),
`prepare:original-play` (the packaged desktop Play for the dev server) and `assets:play:install`.

In `web/`:

| Script | What it does |
| --- | --- |
| `bun run dev` | Vite dev server with HMR |
| `bun run build` | Production build into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run lint` | ESLint over the whole project |
| `bun run typecheck` | TypeScript check of the app |
| `bun run test` | Node unit tests **and** the Playwright-backed browser tests |
| `bun run test:watch` | Vitest in watch mode |
| `bun run test:browser` | Browser-mode Vitest only |

`npm run …` works in `web/` as well.

## Documentation

| Area | Start here |
| --- | --- |
| Agents' rules for this repository | [`AGENTS.md`](AGENTS.md), [`docs/CODEX_HANDOFF.md`](docs/CODEX_HANDOFF.md) |
| Desktop menu | [`main game/README.md`](main%20game/README.md), [`docs/CODEX_UI_HANDOFF_2026-11-05.md`](docs/CODEX_UI_HANDOFF_2026-11-05.md) |
| Quest | [`main-game-vr/README.md`](main-game-vr/README.md), [`docs/quest-play-arena.md`](docs/quest-play-arena.md) |
| Play | [`docs/play/`](docs/play/) (combat, gore, deaths, spells, summons, the Claiming, moments, VFX, battle memory), [`docs/PLAY_REPLAYS.md`](docs/PLAY_REPLAYS.md), [`docs/PLAY_LOOK_PORT.md`](docs/PLAY_LOOK_PORT.md) |
| Online Duel | [`docs/online-play.md`](docs/online-play.md) (protocol, provisioning, security, cost, Supabase or Colyseus) |
| Story | [`docs/play/STORY_CINEMATICS.md`](docs/play/STORY_CINEMATICS.md), [`docs/story/wyrdmark/`](docs/story/wyrdmark/) |
| My Legacy | [`shared/legacy/README.md`](shared/legacy/README.md), [`docs/legacy/`](docs/legacy/) (brief, environment, characters, performance, workflows), [`docs/legacy/MY_LEGACY_REPORT.md`](docs/legacy/MY_LEGACY_REPORT.md) |
| Chronicles | [`docs/chronicles/`](docs/chronicles/) |
| Showcase | [`shared/showcase/README.md`](shared/showcase/README.md) |
| Audit and quality | [`docs/GAME_AUDIT_FIX_PLAN.md`](docs/GAME_AUDIT_FIX_PLAN.md), [`docs/audit/`](docs/audit/), [`docs/VISUAL_CRITIC_REPORT.md`](docs/VISUAL_CRITIC_REPORT.md) |
| Rendering | [`docs/legacy/THREE_R186_UPGRADE_2026-11-15.md`](docs/legacy/THREE_R186_UPGRADE_2026-11-15.md) |
| Evidence | [`docs/EVIDENCE_ARCHIVE.md`](docs/EVIDENCE_ARCHIVE.md), `docs/evidence/` |
| Licensing | [`docs/licensing/ELDERBLOOM_RELEASE_USE.md`](docs/licensing/ELDERBLOOM_RELEASE_USE.md) |

## Fitting the hall to the screen

`scene/viewport.ts` — every camera shot in the engine was authored against a wide desktop
window, and a perspective camera's `fov` is its **vertical** angle. So the narrower the screen,
the less of the board's *width* fits in frame: on a phone held upright (aspect ≈ 0.46) a 46°
lens sees barely half the files. And the fix is never "pull straight back", because **the
colonnade stands at radius 12.5** — a shot dragged out past it puts the hall's own pillars and
curtain wall between the player and the board.

So the framing is **solved**, not authored. Given the board's reach (the eight files plus a
margin for the figures and their crests) the engine works out the distance and the lens that
put the whole board on the *narrow* axis, then takes the extra distance as **height** rather
than ground reach — the camera climbs over the colonnade instead of backing into it.

| Screen | Lens | Distance | Ground reach | Height |
| --- | --- | --- | --- | --- |
| Desktop 16:9 | 46.6° (authored) | 10.5 | 8.6 | 6.4 |
| Phone, landscape | 46.6° | 10.5 | 8.6 | 6.4 |
| Tablet, portrait | 63.6° | 10.5 | 7.7 | 7.5 |
| Phone, portrait | 68° | 14.5 | **10.6** (inside the pillars) | 10.3 |

A desktop window never reaches for any of this and keeps its authored shot exactly.

What else the solved framing carries:

- **The board can never be hidden by the hall.** `confineCamera()` runs every frame: any ground
  reach past radius 11 is converted into height, keeping the same distance to whatever is being
  framed. Orbit controls can only cap angle and distance *independently*, so a long pull-back at
  a low angle used to walk the camera straight through the pillars — that is the bug this closes.
  The intro fly-in is exempt: it deliberately comes in from outside the walls.
- **The showcase follow rig solves that wall itself, up front.** A net that corrects the *camera*
  after the smoothing has run is fine for a hand on the mouse, but it was wrong for a rig that
  asks for an illegal eye on every near-side move: each frame the chase stepped outward, the wall
  shoved it back, and the height came back through a square root. Simulating the real loop against
  a figure marching down the near file, the clamp fired on **98% of frames**, doubled the camera's
  mean frame-to-frame jerk and spiked it to **0.5% of screen height in single frames** — the
  shudder people saw in showcase mode. `solveFollowEye()` now cuts the rig's ground reach to what
  the hall has room for *before* the smoothing, paying first out of distance (18%) and only then
  out of elevation. Same intent as the clamp, but continuous: the clamp never fires while
  following, the jerk drops ~11×, and the eye settles **lower** than the old correction left it
  (7.4 rather than 9.6 on the worst corner).
- **The follow rig leans rather than chases.** Holding the figure dead centre dragged the eye a
  full board-width sideways — which is what pushed it into the wall in the first place. It now
  travels 72% of the way to the action: the figure sits a fifth of the frame off centre, the rest
  of the position stays in shot, and the camera moves noticeably less between moves.
- **A phone is never given the near-ground angle.** At eye level the board is a line and the
  screen is all hall, so a handheld view is capped at ~20° above the horizon and framed from
  higher up — which also means a tap lands on the square the finger is actually over. A pinch
  cannot come closer than 5.8 units either, so the camera can't be buried inside the front rank.
- **The 2D tactical map is solved the same way.** Its 28° overhead lens showed six files on a
  phone; it now opens to whatever the aspect needs (~50° in portrait) and keeps its distance.
- **Battle lens punches are proportions, not constants.** A 5.5–8.5° push-in barely registers
  against a 68° framing, so every punch is scaled by the framing in force. Rotating the phone
  mid-fight can no longer restore the wrong lens either — the beats read the live framing rather
  than a value captured when the strike began.
- **Rotating the device re-frames the board** (holding the side you were watching from), while a
  browser toolbar sliding away does not: the shot is only re-solved when the aspect really moved.
- **Handheld is a capability test**, not a user-agent guess: a coarse pointer on a hand-sized
  screen. A phone in desktop mode and a narrow desktop window both get the same treatment.
- **The interface tightens at the two ends** on a phone: 34px icon buttons, a compact turn slate,
  and the two controls that are either duplicated in the camera menu (flip) or ignored by the
  platform (fullscreen on iOS) give up their place in the row.
- **The notch and the home bar are respected.** The hall itself is drawn edge to edge
  (`viewport-fit=cover`), but nothing you have to read or press is: every surface pinned to a
  screen edge pays `env(safe-area-inset-*)` on that edge — see
  [Safe areas on notched phones](#safe-areas-on-notched-phones).

## Safe areas on notched phones

On an iPhone with a Dynamic Island or a notch the turn slate and the icon rail were drawn *under*
the cutout, and the chronicle sigil sat behind the home bar.

**The cause was one missing token.** The interface was laid out with plain padding
(`p-3 sm:p-4`, `bottom-0 left-0`) against the raw viewport, and the document's viewport meta had
no `viewport-fit=cover`. Without that opt-in iOS reports **every** `env(safe-area-inset-*)` as
`0px` — so even had the CSS asked for the insets, it would have been handed nothing. The screen
is also genuinely edge-to-edge for the 3D hall, which is what we want; only the interface needed
pulling in.

**The fix** — `viewport-fit=cover` in `web/index.html`, then four variables in `medieval.css`
(`--mc-safe-top/right/bottom/left`) that every edge-anchored surface spends on **its own edge and
no other**:

- **Top bar** (`.mc-hud-top`) — top inset for the cutout, plus both horizontal insets, because
  held sideways the cutout moves to a flank and the turn slate is the first thing under it. The
  bottom edge stays untouched: the bar only ever grows downwards.
- **Chronicle corner** (`.mc-hud-corner`) — bottom inset for the home bar, left inset for a side
  cutout. Its base padding still steps 0.5 → 0.75 → 1 rem with the screen, so the inset is added
  to the right number rather than replacing it.
- **AI vs AI transport, clean-capture button, frame counter, flank rail** — each shifted off the
  corner it is docked in. The transport's `max-width` subtracts the horizontal insets too, so it
  wraps instead of running under a rounded corner.
- **Full-screen panels** (menu, settings, result) use `.mc-modal-pad`. The dimmed backdrop is
  deliberately left at `inset-0`: inset it and the lit hall shows through in the band beside the
  cutout. Only the content inside is padded.
- **Tooltips** cap their width against the *safe* width, so one opening beside a landscape notch
  is not clipped by it.

All four variables resolve to `0px` on every screen without a cutout, so desktop and Android
layouts are byte-for-byte what they were. Nothing here is a user-agent check.

## Browser support

**Desktop and phone:** any browser with **WebGL 2** and **Web Audio**: current Chrome, Edge, Firefox and Safari 16+,
on phone, tablet and desktop. The desktop menu targets desktop and landscape phones. In the `web/` shell, touch orbit,
pinch zoom and tap-to-move are supported, the framing is solved for the screen it is drawn into (see
[Fitting the hall to the screen](#fitting-the-hall-to-the-screen)), and on narrow screens the move ledger leaves the
flank rail for a corner button so the board keeps the whole viewport.

**Meta Quest:** the Quest Browser with WebXR, served from an HTTPS origin the headset trusts; hand tracking is used
when it is on, and controllers work too. The desktop match's **Enter VR** appears only when the browser reports
`immersive-vr` support.

On Linux, check `chrome://gpu` / `about:support` first: without hardware acceleration the browser
falls back to llvmpipe, and the scene is then rendered by the CPU. The game still runs — see
[Black-screen recovery](#black-screen-recovery) — but expect Low preset frame rates.

## In development (not on main yet)

Active branches with substantial work that is not merged. None of this is in a build from `main`.

| Branch | What it is | Read first (on that branch) |
| --- | --- | --- |
| `two-bells` (with `tb-*` and `two-bells-wip`) | "The Two Bells of Wyrdmark": the Story-mode prologue boss fight, played after the prologue film, in the Wyrdmark graveyard and cathedral. Paused on 17 November 2026 | `docs/story/two-bells/CONTINUE.md`, `docs/story/two-bells/IMPLEMENTATION_PLAN.md` |
| `ccr-1aff8d3f-k8fhc9` | Further Wyrdmark rounds after the environment reached `main`: judged graveyard, cathedral and crypt changes and their captures | `docs/story/wyrdmark/ORCHESTRATOR_PROMPT.md`, `docs/story/wyrdmark/AGENT_RULES.md` |
| `codex/ealdholt-weather-flood-20261116` | A bounded river flood on Ealdholt's world clock, with floating timber, and a close-range volumetric hearth fire | `docs/legacy/environment/LOCAL_RIVER_FLOOD.md`, `docs/legacy/ealdholt-volumetric-hearth-fire-2026-11-17.md` |
| `ccr-f35f8eef-j0bu6t` (with `trailer-captures`) | The Meta VR Start 2026 trailer, *The King Cannot Be Captured*: treatment, edit decisions, captures and delivery reports | `films/crownfall-meta-vr-2026/README.md` |

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for the
workflow, coding conventions and the **English Conventional Commits** message format used in
this repository. Work on one menu reaches the other: [AGENTS.md](AGENTS.md) explains how desktop and Quest are kept in
step, and `npm run check:sync` catches a Quest copy that has fallen behind.

## License

The code is [MIT](LICENSE) © the Crownfall: Aethelgard contributors.

Bundled dependencies keep their own licences: three.js (MIT), chess.js (BSD-2-Clause), React (MIT), Tailwind CSS
(MIT), Radix UI / shadcn/ui (MIT), lucide (ISC), Jolt Physics (MIT), three-mesh-bvh (MIT), Navcat, Mistreevous and the
A-Life SDK (MIT), postprocessing by Raoul van Rüschen and the pmndrs contributors (zlib, the match's post-processing on
desktop), and the Immersive Web SDK in the Quest app. Licence texts for code and assets the game ships are in
[`main game/public/licenses/`](main%20game/public/licenses/) and beside the files they cover.

**Third-party assets keep their own licences**, recorded beside each asset in a `SOURCES.md`, `provenance.json` or
`*.CREDITS.md`:

- **CC0** sources include the Poly Haven textures and plants, the JangaFX volumetric sets behind the flipbooks and the
  combat clips retargeted onto the figures, among them Quaternius's Universal Animation Library
  ([combat library](docs/play/COMBAT_LIBRARY_V2.md), [VFX library](docs/play/VFX_LIBRARY.md),
  [asset sources](docs/legacy/environment/ASSET_SOURCES_2026-11.md),
  [ground sources](docs/legacy/environment/EALDHOLT_GROUND_SOURCES.md)).
- **CC BY 4.0** sources need their credit wherever they are used: the wyvern
  ([credits](main%20game/public/models/crownfall-wyvern.CREDITS.md)) and the phoenix
  ([credits](main%20game/public/models/crownfall-phoenix.CREDITS.md)) from Sketchfab, and the 100STYLE motion data
  behind some of the villagers' clips
  ([sources](main%20game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips/SOURCES.md)).
- **NVIDIA MotionBricks** (the model is licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement; its
  runtime code is Apache-2.0) regenerated some crowd walk starts and stops and the Pawns' left dodge, run offline on the
  CPU between poses of our own rigs and clips, then retargeted and baked into the ordinary libraries; the model never
  ships and nothing new runs at play time ([intake](docs/MOTIONBRICKS_INTAKE.md),
  [crowd sources](main%20game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips/SOURCES.md),
  [combat library](docs/play/COMBAT_LIBRARY_V2.md)). The retarget's frame calibration and gait measures adapt
  josh-english-2k18/3rd-person-physics-sandbox (MIT).
- **The Elderbloom village is private.** Its models are Elderbloom derivatives under the Fab Standard License with a
  NoAI restriction: they are never committed, never published outside the game's own release, and never used as input
  to a generative service. A release build may include them, served from the game's own host
  ([release use](docs/licensing/ELDERBLOOM_RELEASE_USE.md)). The Poly Haven kits in the same release are CC0.
- **The films and the soundtrack** are the creator's own work; their sources, tools and credits are in
  [`main game/public/video/SOURCES.md`](main%20game/public/video/SOURCES.md) and
  [`docs/CROWNFALL_SOUNDTRACK.md`](docs/CROWNFALL_SOUNDTRACK.md). The twenty Songs of the Interregnum were made with
  Google's Lyria 3.5 at the creator's request, from lyrics written for the game in the atlas's languages.
- **The arena packages** (the baked scenes and the 360-degree look) are private releases and are not committed.
- **Steam Audio** (Valve, Apache-2.0) was used offline to bake the arenas' reverb impulse responses
  (`web/src/assets/audio/rooms/`); none of its code ships. Its licence is in
  [`web/sound-design/rooms/STEAM-AUDIO-LICENSE.md`](web/sound-design/rooms/STEAM-AUDIO-LICENSE.md), and both versions'
  Credits pages name it.

If you replace any asset, credit the new authors beside it.
