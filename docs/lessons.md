# Lessons

Crownfall teaches each part of the game where it is played. The **First Lesson** (`docs/first-lesson.md`) teaches the board
itself. Short lessons teach everything else: the menu, My Legacy, setting up a battle, the match beyond the board, Chapters,
Chronicles, Showcase and Settings. Each lesson is a few steps, spoken by George (the narrator of the opening film), in the
six menu languages. Each step waits for the player to do the thing on the real screen. Nothing is forced.

## How a lesson is offered and played

- **Offered on the first visit** to its area, once the screen has settled for 2.5 seconds: a small card says *A short
  lesson*, then the lesson's name, a line on what it teaches, **Show me** and **Not now**. The card goes away if the player
  leaves the area. Only one offer shows at a time, and none appears during a film, a dialog, the boot screen or a loading
  screen.
- **Played step by step.** The lesson card shows:
  - the narrator's medallion (a crest only, a quill over the Hollow King's open crown, which glows while George speaks),
    with a ribbon carrying the lesson's name, the step count and the step diamonds;
  - the step's **demonstration**: a short muted clip recorded from Crownfall, or a plate drawn in code (`lessonMedia`);
  - the step's title in gold, George's words with **key words lit in gold**, and a line saying how to do it, with the
    input's own **button glyphs** drawn inline (keycaps, pad buttons, mouse, headset controllers, hand gestures);
  - filigree at the foot, and prompts that work on the pad and can be clicked: **Continue** (A, Enter; once the step is
    done), **Hear it again** (Y, H), **Skip step** (X, N), **Skip lesson** (B, asks once more). Esc is left to the screen.

  While the card claims a pad button the screen beneath reads it as released (`card/pad-claim.ts`), so one press does one
  thing. The rest of the screen **dims and softly blurs** round the control to use, a gold **arrow** points from the card
  to it, and its gold frame glows. A **ghost pointer** (desktop) shows the gesture first. The card picks the place that
  covers the control least (a corner, or a centred wide card with the picture on the right). Once the action is done,
  the step's line finishes, or about 3 seconds pass, and the next step begins. *Lesson learned* closes the lesson.
- **In the headset** (the First Lesson's match): the piece to move wears a light aura and a gold 3D arrow hovers over its
  destination (`play/tutorial/board-guide.ts`). In VR the far world darkens round the board. In Mixed Reality nothing is
  ever darkened: the card is a self-contained glass panel and the board itself carries the light.
- **Reduced motion** (the menu's Ambient Motion off, or the system setting): no card animation, no blur, a still
  spotlight and arrow, a still poster instead of the clip, a steady medallion glow, and no ghost pointer.
- **Remembered on the device.** One key, `crownfall.lessons`, holds each lesson's status: started, completed, skipped, or
  dismissed with Not now. A completed lesson is never downgraded. The First Lesson keeps its own key,
  `crownfall.firstLesson`, with the meaning it always had. Every read and write is wrapped in try/catch. Without storage,
  the lessons still work and remember for that visit only.
- **The Tutorials codex** looks any lesson up at any time. It opens from **Settings > General > Tutorials**, from the
  match's **pause menu** (at In the battle), and from a lesson area's **?** (the cancelable `crownfall:open-tutorials`
  event). Tabs run across the top (Q / E, LB / RB), each step is an entry down the left with a gold dot until seen, and the
  right shows the step's demonstration, title, George's line and the how-to line. **Show me** (Space, X) plays the live
  lesson from that step (`replayLesson(id, step)`; held back inside a match, since it would leave it). **Hear it** (H, Y)
  plays George's take. Tabs follow the lessons' own rules: no My Legacy tab where House Ealdholt is not installed, and
  Headset only on Quest. While the codex is open it holds the keys and every pad button; App's menu loop, the pause menu
  and the match's pad loop leave them to it. Seen state lives in `crownfall.lessons` under `codex`. Inside the Quest app
  the codex has a solid veil and larger targets; in Mixed Reality it is a framed glass panel with no veil round it. The
  First Lesson keeps its own Replay row.
- **Automation.** Under WebDriver, lessons do not offer themselves unless the link has `?lessons=offer`. This keeps
  existing checks undisturbed and follows the Ealdholt opening's rule. Replays always work.

## The lessons

Real names are as the menus show them. Gates are read from the screen's own attributes or from the player's own events
(`main game/src/lessons/bindings.ts`). On Quest, they come from the Quest screens' signals (`shared/lessons/signals.ts`).

| Lesson | Area | Steps (gate) |
| --- | --- | --- |
| **Welcome** | the menu, first start, after the opening film | Home (opens the Home tab), My Legacy, described as House Ealdholt (watch the village unseen, time and weather, follow its people; points at My Legacy or moves along the tiles), Play (opens Play), Settings (opens Settings: language, comfort, sound; Showcase named), Lessons (opens General; desktop only, because on Quest the Settings page is the embedded desktop one) |
| **House Ealdholt** | My Legacy, with the full village installed | Desktop — change time speed in God mode, choose weather under Sky, pick a villager in Watch, choose Views > Overview, use Eagle or G to take flight and return, and open the large map with M or its expand button. Quest — open Views on the near-hand tray, open Eagle and pick a perch (village, western fort, temple, riverside or whole land). Where Walk is available, teleport at life size, then turn or try a comfort control on the tray. |
| **Setting up a battle** | Play > Classic or Local Duel setup | battlefield, clock, computer strength and the opponent's kingdom (Classic) or each player's kingdom (Local Duel), Start match. The last line points to the First Lesson for the board |
| **In the battle** | a match on desktop (not during the First Lesson) | turn the view (drag, Shift+arrows, wheel, right stick), make a move (duels named), Flip board (F), Pause (Esc), resume (Match Replays in Showcase named) |
| **Chapters** | Chapters | move along the chapters, then watch the Prologue or leave |
| **Chronicles** | Chronicles | another era, a record, leave |
| **Showcase** | Showcase | move along the choices, open one |
| **Settings** | the Settings tiles | General, Language, leave |
| Mixed Reality (milestone 2) | vr-mr's table placement | enter, find a table, place the board. Needs `immersive-ar` and `mr-table` |
| The hand menu (milestone 2) | vr-hands' palm menu | open, choose, close. Needs `hand-menu` and `hands` |
| Online Duel (milestone 2) | vr-online's rooms | create a room, show the code, join. Needs `online` |

**Capability checks** (`shared/lessons/plan.ts`) hide what the build or device lacks:
- No full village means no My Legacy lesson at all (the House Ealdholt lesson needs the village).
- Classic or Local Duel decides the setup's middle steps.
- No hand tracking means no hands-only lesson.
- No `immersive-ar` means no Mixed Reality lesson.
- On desktop, a step whose gate has no binding on the page is dropped.

**Milestone 2** only needs:
- the screen reports its capability: `reportLessonCapability('mr-table', true)`;
- the screen emits each gate's signal: `emitLessonSignal('mr.placed')`.

The lessons, words and gates are already in the registry.

## How it is built

- `shared/lessons/`:
  - `registry.ts`: every lesson as data (area, platforms, requirements, steps with gate signal, target and demonstration).
  - `lines.ts`: every word in six languages, in the First Lesson's tuple form. It holds the spoken lines, titles,
    summaries, buttons, how-to templates filled with the control's own menu name, and per-step how-to lines.
  - `machine.ts`: the First Lesson's step machine made general.
  - `memory.ts`: one key, plus a per-visit fallback.
  - `plan.ts`: the capability checks.
  - `signals.ts`: the signal line for screens that are not read through the page.
  - `rich-text.ts`: the line tokens (`{in:select}`, `{key:G}`, `{pad:A}`, `{hand:pinch}`, `{mouse:wheel}`, `*keyword*`).
    `plainText` gives the spoken sentence, and a test checks it against every recorded take in six languages.
  - `codex.ts`: the codex's tabs, entries and seen state. `media.ts` (with `media-manifest.ts`, and `media-poster.ts` for
    the Quest, which carries posters only): each step's demonstration.
  - Tested in `lessons.test.ts`.
- The menus' translation table (`shared/menu/localization.ts`, `pidgin.ts`, marked `[game-lessons]`) takes the lessons'
  menu words, so the Quest panel's translate() and font atlas know them. Rows the menus already had keep their wording.
- Desktop, `main game/src/lessons/`:
  - `LessonHost.tsx`: one host over every screen, mounted in `App.tsx` outside the menu content.
  - `bindings.ts`: areas, blockers, gate probes, target selectors.
  - `probes.ts`: reads probes against the page and the player's events.
  - `narrator.ts`: plays a line in the player's language, else in English under their captions, else shows the caption
    alone for its reading time.
  - `lessons-list.ts`: the lessons the codex lists.
  - `card/`: the lesson card, the medallion, the spotlight and arrow (`placement.ts`, tested), the prompts and the pad
    claim; `glyphs/`: the inline button glyphs and `RichText`; `codex/`: the Tutorials codex.
  - `lessons.css`.
  - Hooks: `App.tsx` (host, replay navigation), `SettingsDetail.tsx` (the Lessons rows, absent inside a match's pause),
    `LegacyLayer.tsx` (`ealdholtInstalled`), and Ealdholt's observer and camera controls. Eagle records entry and then
    return during the same step. A replay requested from Settings waits through Ealdholt's load.
- The desktop screens the Quest app embeds (Play setup, Chapters, Chronicles, Settings, the First Lesson's match) get their
  lessons from the same host: their DOM is drawn on the Quest panel and presses reach the real buttons.
- Quest, `main-game-vr/src/lessons/`:
  - `quest-lessons.ts`: a pure runner, tested.
  - `quest-lesson-plate.ts`: a canvas plate in the desktop card's language (dark glass, medallion, ribbon, poster, gold
    key words, the same glyph paths), so every language draws with the browser's fonts. It is wide (text left, picture
    right) below the menu panel and tall (picture on top) in My Legacy, keeps 1 to 1.4 m away and scales with distance.
    In VR a soft dark halo sits behind it; in Mixed Reality it has a denser backing and a light rim instead. It redraws
    only when its content changes (the speaking glow is a separate sprite). Its buttons take hand rays and fingertip
    presses. Layout is tested in `quest-lesson-plate-layout.test.ts`.
    With tracked hands and motion enabled, a ghost hand demonstrates the press or pinch. The village tray outlines
    the controls for the current step.
  - Hooks (`[game-lessons]`): `crownfall-system.ts` (area, signals from tab changes and the Chronicles hover, George's
    voice, the replay), `legacy/aethelgard/preview-experience.ts` (inherited village readiness, Views, Eagle, a valid perch, and the walk's teleport and comfort
    gates, and the `ealdholt-walk` capability while the village is up), `legacy/legacy-experience.ts` and nothing else in
    My Legacy.
- Demonstrations, `web/src/assets/lessons-media/`: 24 clips (854x480 VP9 WebM, about 4.5 s, looping) recorded frame by
  frame from the desktop game, and 21 plates drawn in code (House Ealdholt, Mixed Reality, the hand menu, Online Duel).
  Nothing is drawn from or recorded in the village. 4.9 MB in all; `PROVENANCE.md` lists every file and its tool.
- Narration, `web/src/assets/audio/lessons/`:
  - George (`JBFqnCBsd6RMkjVDRZzb`, `eleven_v4`, the First Lesson's settings).
  - Made by the First Lesson's tool, extended: `make-voice.py --set lessons --budget 15000 --only <prefixes>`. It does the
    same Scribe check, levels to -19 LUFS with true peak at most -1.5 dBTP, and writes the same MP3.
  - A line is listed in its language as soon as it passes. `PROVENANCE.md` and `takes.json` record every take.
  - Every line of every lesson is voiced in all six languages: the first pass (15,000-character cap) did Welcome through
    Showcase; a second pass (its own 6,000-character cap, 2,642 used) did House Ealdholt's two walk steps and the
    milestone-2 lessons, each on its first take.

## Verified, and not

Nothing here was tried on a physical Quest. What ran on 20 November 2026:

- **Unit tests** (`tsx --test`, 143 pass across the suite run):
  - the registry, the six-language lint (every line, title, summary, button and how-to line, placeholders intact), and
    short lessons;
  - a how-to line for every step and input;
  - the capability checks (no Ealdholt means no My Legacy lesson; the Classic and Local Duel steps; no
    `immersive-ar` means no Mixed Reality; no hand menu or hands means no hand-menu lesson; no online means no Online Duel);
  - the step machine, the device memory (one key, the First Lesson's own key kept, damaged data and refused storage), and
    the per-visit fallback;
  - the signal line, and the menus' table carrying the lessons' words;
  - the desktop bindings (every played step has a gate read from the page and a named target; areas read as they stand);
  - the Lessons list per build, and the narration fallback;
  - the Quest runner (offer, Not now, Show me, gates, Skip, leaving, replay, the village's lesson, and none without the village) and the
    plate's line breaking;
  - the First Lesson's own tests, localization, Quest state, localization and font atlas, and the ghost hand.
- **Typechecks:** `main game` `tsc -b` and `main-game-vr` `tsc --noEmit` pass.
- **`npm run check:sync`** passes, after `main-game-vr/public/ui/menu.uikitml` was regenerated (it lacked the First Lesson's
  Play row).
- **Desktop dev server** (Chromium, SwiftShader, 1280 x 720), driven by real clicks, hovers and keys; frames kept with the
  lead (the scratch folder `game-lessons/proof/`):
  - **Welcome**, end to end: the offer, each step's card with the spotlight on its tab or tile, each gate passing,
    *Lesson learned*, `crownfall.lessons` written as completed, and the Lessons list in Settings > General.
  - **Setting up a battle** (Classic), end to end: battlefield, clock, computer, opponent and Start match. The match then
    loads.
  - **Chapters, Showcase, Settings**: the offer, the first card with its spotlight, and the first gate passing.
  - **In the battle** and **Chronicles** were not captured. Their bindings are unit-tested only.
  - The ghost pointer and the voice ran in these sessions, but the captures were muted. No sound was judged.
- **House Ealdholt, full desktop village** (1280 × 720, Low, SwiftShader): the first offer appeared after closing
  Ealdholt's opening film and after the village rendered. Real clicks changed time speed and weather, picked a
  villager and selected Overview. Clicking Eagle and pressing G verified both sides of the flight gate. Opening the
  large map with M finished the lesson and stored its completion. The spotlight followed each target without overlap
  from the caption. Hear it again played the same recording a second time. Settings > General > Lessons replayed the
  full village lesson with the reduced-motion ghost disabled. Skip step advanced one stage and Skip lesson closed the
  replay while preserving the earlier completion.
- **House Ealdholt, Quest 3 emulator**: an immersive run entered the actual village directly and created an inherited
  Ealdholt save. The managed browser did not sustain a lesson run, so there is no Quest lesson capture or live
  certification of its tray, teleport or vignette gates. The live village's Walk landing and the plate's placement
  still need verification in a headset.
- **Ealdholt checks**: 41 focused lesson and walk tests passed, along with both typechecks and `npm run check:sync`.
  Both Vite production bundles compiled in memory. The broader suites also ran and reported failures in inherited
  settings, walking, resident save fixtures, emergency stations and the pond-probe revision check.

The Ealdholt gates and targets changed. The recorded captions in all six languages still match their instructions,
so this pass has no lines awaiting re-voicing.

## Native review

The Simplified Chinese, Japanese and Nigerian Pidgin lines are the author's own and need a native speaker's review, of the
words and of George's reading. George is an English voice, and his Pidgin is read with an English accent. They passed the
transcript check, which proves the words are said, not that they sound native.
