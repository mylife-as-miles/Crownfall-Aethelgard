# The Chronicles Library — engineering

The encyclopedia inside Chronicles, named by the creator "The Chronicles Library" and built as a library: 227 bundled articles (about 270,000 words) over
the four powers, their shared history and the in-world sources, each one a cloth-bound book on its
shelf. A book taken down opens two ways: the **full page**, with numbered paragraphs, marks and notes,
or the **book**, whose leaves turn. A notebook keeps every mark and note. It reads on desktop, on the
desktop screen Quest projects in a headset, and on Quest's native panel. 21 November 2026, branch
`chronicles/encyclopedia-reader`.

**Canon.** Every encyclopedia article except the eleven approved records is an agent-written *working
proposal* (`docs/chronicles/encyclopedia-drafts/`). They show only while
`CHRONICLES_CONTENT_POLICY.showUnapproved` is `true` (the draft build), each beside its "Working proposal"
marker: on the cover, the first page, the full page, the book and the exported notebook. With the switch
off the encyclopedia holds the approved records alone. Nothing here approves anything.

**Where the design comes from.** The library, the book in the hands, the full and book reading modes, the
marks and the notebook follow the creator's own reading app, Proofline: cloth spines in runs on planks,
a book that flies from the shelf and opens on a bookplate, a parchment page with ¶ numbers and a
highlighter, leaves measured in the real type. The code here is written for Crownfall, with one exception
made at the creator's request: the book whose leaves turn is Proofline's flip book. `library/FlipBook.tsx`,
`FlipPage.tsx`, `paginate.ts`, `Flip.css` and `flip-art.ts` are adapted from Proofline's
`src/components/flip/FlipBook.tsx`, `FlipPage.tsx`, `src/lib/flipPages.ts`, `src/styles/flip.css` and
`src/lib/art.ts`, original work by Osita Miles under the MIT licence Proofline grants to his own contributions
(`licenses/Proofline-Contributions-MIT.txt`, copied here; each file names it at its head), and the desktop app
depends on `react-pageflip` 2.0.3 (MIT), which wraps `page-flip` (MIT); the Quest app does not. Nothing else of
Proofline's source is used: its material derived from Gloss (third-party, licence not identified), including its
shelf, book and open-book components, stays excluded. Proofline's AI features (the lens, Investigate, briefs), importing, sign-in and read-aloud
are left out: an encyclopedia of canon must never show words the archive does not hold, and the game has
no AI service and must read offline.

## 1. Pipeline

```
docs/chronicles/encyclopedia-drafts/<shelf>/<id>.md      Markdown source, front matter per article (README there)
        │  scripts/build-chronicles-encyclopedia.ts       npm run chronicles:encyclopedia   (--check in check:sync)
        ▼
shared/chronicles/encyclopedia/generated/                 generated, never edited
  catalogue.ts      every article without its text (summary, headings, timeline, relations): in memory
  links.ts          each article's body links, so backlinks are known before any text loads
  chunk-<shelf>.ts  the text, one lazily imported chunk per shelf (six chunks, 46–410 kB, 16–127 kB gzipped)
```

The build parses Markdown into structured blocks (paragraphs, labelled claims, quotes, lists, tables) with
inline emphasis and links, and fails on:

- an id that repeats or shadows an approved record; a creator-granted status (it runs the registry's own
  `validateChronicleProposal` on every article); a category, subcategory, collection, label or spoiler class
  that differs from the manifest;
- a link, related id, source id or claim source that does not resolve; unparsed markup;
- a timeline span that runs backwards or past Year 33; an unknown chronology anchor;
- an article nothing links to (orphan) or a shelf with no articles;
- any of the hashed spoiler-guard phrases from `shared/chronicles/content.test.ts` in anything generated.

Approved records are never copied: `catalogue.ts` takes them from the registry with their own string objects.

## 2. Spoiler safety and the Prologue gate

Articles classed `spoiler: adjacent` (seven: six on Aethelgard's Year 12 and the source
`src-seven-that-remained`) are **gated on the story**. The creator chose (approval queue, answered) that they
unlock after a story point; the only story point the game records is the watched Prologue
(`shared/menu/story-progress.ts`), which is where the public record of Year 12 is told, so they unlock there.

- The build writes them to two modules of their own, `generated/restricted.ts` (their summaries, their links
  and the public articles that mention them) and `generated/chunk-restricted.ts` (their text). The public
  modules are unchanged: no id, title, link, related entry or backlink of theirs, and 70 links to them
  drawn as plain text. The spoiler guard covers the gated modules too.
- `catalogue.ts` imports them only on demand, through `unlockEncyclopedia(access)`, and only when
  `access.prologue` is true. `getEncyclopedia(policy, access)` adds them to the catalogue once loaded: on
  their shelves, in search, in the chronology, and with their "Mentioned in" complete. Approved-only search
  leaves the gated modules unloaded. A test proves no other
  module imports them.
- They stay working proposals: with the content switch off they never show, Prologue or not.
- Desktop passes the Prologue's state from `App` through `Chronicles` to `useEncyclopedia`; Quest reads it from
  `QuestState.storyProgress`, in the browsing reducer and the panel. Both load the gated modules when the
  Chronicles Library opens after the Prologue.
- In the public articles, their mentions stay plain text even after unlocking; the gated articles' own
  links, related reading and sources are live. The public articles that mention them also gain a Related
  link after unlocking. Notebook counts use the visible catalogue on both platforms.

Proposal text is never baked into the generated Quest panel (check:sync asserts it), so the content policy
alone decides what Quest shows. The reader's marks quote only words the article holds; a mark whose words
are no longer in the article is *detached*: listed with its quotation, never drawn over other words.

## 3. Shared domain (`shared/chronicles/encyclopedia/`)

Pure TypeScript, ES2020, no renderer, DOM, storage or clock.

| Module | Purpose |
| --- | --- |
| `types.ts` | `EncyclopediaSummary`, `EncyclopediaArticle`, blocks and inline text, spans, chunks |
| `catalogue.ts` | `getEncyclopedia(policy, access)`: visible articles, shelves, categories, related, sources, backlinks, articles around a year. `loadEncyclopediaArticle` and `loadEncyclopediaCorpus` load text by chunk, once; `unlockEncyclopedia` loads the Year 12 articles after the Prologue |
| `passages.ts` | An article as numbered passages (paragraphs, claims, quotations, list items with ¶ numbers; headings; tables), each with a stable key. `inlineRuns` cuts a passage, or a slice of one, at emphasis, links and marks; `resolveAnchor` finds a mark's words again or detaches it; `trimSelection`, `breakPoints` |
| `books.ts` | The library: each book's cloth (four per shelf), spine style, width by reading time and height from its id; sorting by subject, title (filed without "The"), era or length, and the label under each run; filters (reading now, bookmarked, marked, read through, not opened); `notebookMarkdown` |
| `search.ts` | An inverted index built once per document set: every query word must match, the last also as a prefix; title, heading, summary and body weights; accent folding (Wæl-Tafel finds `wael`); excerpts |
| `navigation.ts` | The browsing reducer: portal (a shelf), category, article (section, page, and `mode: "book"`), search, chronology, notebook; `go` pushes history, `replace` moves within a page (a page turn, a switch between the full page and the book), `back` pops or closes, `forward`; 50 pages each way; hidden pages are refused and skipped |
| `library.ts` | The reader's record, on both platforms: bookmarks, read times, recent articles, progress through each article and those read through, marks (words, colour, note, time; 200 per article, 2,000 in all), and the page settings (Parchment or Night, three type sizes, two facing leaves). Tolerant parsing; storage injected; key `crownfall.chronicles.encyclopedia.v1`, and version 1 records still load |
| `text.ts` | Plain text, reading time, years ("310 BF"), `paginateArticle` (Quest's pages by character budget) and `asciiFold` for Quest's ASCII text atlases |
| `keypad.ts` | The on-screen keypad's keys and rule, shared by the projected reader and the Quest panel |
| `interface.ts` | Interface wording (controls and headings, not lore), shelf titles and descriptions, category titles, eras |
| `replays.ts` | Games an article can play on the board. An article names one in its front matter (`replay: knights-harrow`), the build refuses any other name, and the summary carries it. One game today: the Knight's Harrow, whose moves live with the lesson of that name (`shared/play/tutorial/knights.ts`) |

Why not the registry's proposal list: `CHRONICLE_PROPOSALS` feeds the three exhibits' fixed controls on both
platforms (`ARCHITECTURE.md` §4.1). 227 long articles there would flood the Laws and Interregnum exhibits and
wake the dormant Contested Record. The encyclopedia keeps one canon by reading approved text from the registry
and validating proposals with the registry's own rules.

## The entrance

Opening the Chronicles Library is walking into a library. One sequence for every picture of it, on one clock:
`shared/chronicles/encyclopedia/entrance.ts` gives the phases (doors, open, hall, arrive), their timings by style,
the doors' heavy swing and the order the lamps light, and chooses the style:

| Style | When | What is seen |
| --- | --- | --- |
| `full` (6.8–9 s, by the section's distance) | The first opening in a session, on the desktop | Drawn in WebGL: the carved doors under the gilded lintel reading "The Chronicles Library" (moonlight on the stone, a warm light grazing the name) swing in on lamplight and dust after a latch hold, folding into the reveals; the view walks through them and down the hall at no more than 4 m/s as its candles light bay by bay and the rose window throws a violet shaft across the runner, turning only in the second half of the hall (under about 75°/s) to stop 2.4 m from the section asked for, 18° off its axis, its brass plaque between two candles. The visitor is then standing in the walkable hall (below) |
| `short` (about 1.5 s) | Later openings, on the desktop | The doors open, then a 150 ms white-gold flare and a cut to standing at the section: no flight through the hall |
| `gentle` | In a headset (the projected reader; the Quest native panel) | The doors open and the lamps light; the view never travels, so nothing comes toward the visitor. In XR the Quest app draws this around the visitor (§5) |
| `still` | Reduced motion | A cross-fade |

The hall phase of `full` lasts `hallLength(distance)` (`HALL_WALK`: 4 m/s, at most 6 s), passed to the clock as a run
(`entranceAt(style, elapsed, run)`); callers that pass none get the fixed `ENTRANCE_TIMING`, as the Quest does. The
doors ease with smootherstep after a 90 ms latch hold (`LATCH_HOLD`), the right leaf 40 ms behind the left. The
full and short styles are drawn in real time (`library/hall/`, three.js, loaded in its own chunk) when the hall was
built ahead of the click (on idle, or when the doorway is hovered or focused): the click never waits for one. The CSS
3D doors and inline SVG (`LibraryEntrance.tsx`, `entrance-art.ts`, `Entrance.css`) draw the gentle and still
styles, and are the fallback for full and short when the hall is not built yet, WebGL is refused or lost, or the
reader is projected. Any key, click, pinch or confirm goes straight in ("Go straight in" is shown under the doors);
leaving closes the doors over the hall. Quest native panel: `Enc_Entrance` (a wall, lintel, lamps and two leaves
that narrow to their hinges) driven by the pure `main-game-vr/src/chronicles/encyclopedia-entrance.ts`; Back to the
archive closes the doors first, and any press skips. It plays only where the immersive room (§5) is not built.

### The hall

After a full or short entrance the visitor stands in the real-time hall (`library/LibraryWalk.tsx` over
`library/hall/LibraryHall.ts`), before the section of the shelf asked for. The six sections (the four powers,
Between the Powers, Sources) stand in bays down the hall, each case carrying that shelf's own books, spines drawn
from the catalogue. **Walking:** W A S D or the arrows (Shift to hurry), the mouse to look (dragged, or held by
pointer lock after a click on the hall; Escape lets it go), a gamepad's sticks, or a click on the floor to walk
there; R/F or PageUp/PageDown pitch the view, with a row aim assist for keys and sticks. Changing shelf
blinks the visitor to its section (a glide for moves under 4 m), with a lower-third title ("AETHELGARD · 40
volumes"). **Finding a book:** "Show on the shelf" on search results, chronology rows and the notebook's Recent
list blinks to the book, pulls its spine out and marks it; gilt section banners hang across the aisle; the reticle
is a gold dot over an article and a ring over the hall's unlettered volumes. **The screen while walking:** the
reader's bar and shelves fade away and come back on Tab or Start, or faintly when the visitor stands still; the hints
at the foot of the screen show the keys or the gamepad's own glyphs, and fade while moving; the music toast stays
quiet. **Taking a book:** the reticle (or the
pointer) over a book names it, its reliability and any proposal marker; E, a click or the gamepad's A takes it
down (a second press skips the motion), it comes to the visitor and opens on the bookplate and title page, and is
read there, in the hall, with no card over it: it comes nearer, and the article's own pages (`shared/chronicles/encyclopedia/book-pages.ts`, set
on canvas from the same passages as the reader) turn on a leaf of the book itself (→, D, Space, Page Down, E, a click on
the right half or the gamepad's right shoulder on; ←, A, Page Up, Q, the left half or the left shoulder back), the
reader's place kept as they turn; Esc or B puts it back and the book returns to its place. A book taken from the
list (or anywhere outside the hall) still opens as the reader's book in the hands (`BookInHand.tsx`). "List view" shows the reader's
bookcase instead; "Walk the library" returns to the hall. **Fallbacks:** with no hall (still building, WebGL refused
or lost, or the projected reader) the library is the reader's bookcase behind the CSS doors, as before.
**Light:** a cool moon key outside and a cooler fill inside against the candles, brass sconces 2.3 m up on the cases
in place of eye-level candles, and eye adaptation (centre-weighted, 0.5 s, within ±0.7 EV) inside, so the gallery and
the floor sit at one exposure. **Reduced motion:** the doors cross-fade onto the bookcase; the hall is never entered by itself, but "Walk the
library" opts in, and it is then walked without easing or bob.

### Sound

The library's sound is data in `shared/chronicles/encyclopedia/entrance-cues.ts` and is played by one Web Audio
runner, `entrance-sound.ts`, on both platforms. **Cues:** each style's entrance and exit has a sheet (the latch, the
doors' creak where the first leaf starts to swing, the air from the hall, footsteps where the view travels, the
settle as the visitor arrives, the room tone; leaving, the thud where the leaves meet), every time worked out from
the run's own timing (`entranceCues(style, mode, run)`): the creak follows the latch hold (`swingStart`), footsteps
fall evenly until the view comes to rest, the last of them the halt, and none play through the short style's cut;
closing, the leaves meet at 0.62 of the exit (`SHUT_AT`). In the
library: footsteps paced to walking speed, a book taken, opened, put back, a very quiet tick for a book pointed at,
and the hall's ambience (room tone, candles, a page turned far off now and then). **Sources:** clips cut from
Kenney's "RPG Audio" (CC0) by `scripts/chronicles/audio/make-entrance-sounds.mjs` under `audio/chronicles/`, with
their provenance; the room tone, air, tick and crackle are synthesized. **The effects bus:** the runner borrows the
menu's sound-effects bus (`effectsOutput()` from `shared/menu/audio.ts`), so Master and Effects volume, the Sound
Effects switch and every suspension apply; it never creates or resumes an AudioContext, so nothing sounds before a
gesture has unlocked the menu's audio, and nothing new starts while the page is hidden or the visit paused.

Desktop (`library/entrance-audio.ts`, used by `LibraryEntrance.tsx`): `App.tsx` passes `useMenuAudio().effectsOutput`
through `Chronicles` to the entrance. The clips are fetched when the Chronicles screen shows; each run starts its
sheet (`start(style, enter | exit)`), a press that goes straight in cancels what has not begun (`skip()`); the
ambience plays while the reader is open and the menu is not paused; the hall's cues (`crownfall:library-cue`: a
step with its speed in metres a second, made a pace by `walkPace`, hover, take-book, book-open, book-return) drive
the footsteps (stopping 650 ms after the last step) and the books. Quest: the native reader's doors and ambience
play on the Quest's own bus; the immersive room's books are placed where the book is (an HRTF panner relative to
the head). The Quest visitor stands still, so it plays no footsteps.

## 4. Desktop (`main game/src/chronicles/`)

`Encyclopedia.tsx` holds the frame (Back and Forward, breadcrumb, search, Chronology, Notebook, Return to the
Atlas; shelves on the left) and the pages. `library/` holds the parts:

- **The bookcase** (`Bookcase.tsx`). A shelf's books stand on planks in runs under a label, placed absolutely
  so a new sort moves them. Shelve by Subject, Title, Era or Length; show All, Reading now, Bookmarked,
  Marked, Read through or Not opened. A spine carries its title, its shelf's device, bands, a paper label or a
  foil ornament, and a red ribbon while it is being read. Its tooltip gives the subject, reading time, progress,
  marks and any proposal marker. A category's page stands its books in runs by subcategory.
- **The book in the hands** (`BookInHand.tsx`). Pressed, a book flies from its place spine first, turns its
  cover to the reader and opens: inside the cover a bookplate (the shelf's device and a three-digit shelf
  mark), on the first page the subject, title, reliability label, proposal marker, years, reading time,
  summary, progress and marks, and the ways in: Start reading (or Continue, or Read again), Turn the pages,
  Bookmark, Put it back. Escape or Back puts it back where it stood. Reduced motion skips the flight.
- **The full page** (`Encyclopedia.tsx`, `Passage.tsx`). The article on a parchment sheet with a drop capital,
  a ¶ number beside every paragraph, labelled claims, quotations, lists and tables, and internal links. The
  margin holds the contents, the years, the reader's marks with their notes, related reading, sources and the
  articles that mention this one (under the article on narrower windows). Reading progress follows the scroll,
  and an article reopens where the reader stopped.
- **Marks and notes** (`MarkTools.tsx`). Selecting words shows a pen with four colours and Add a note; pressing
  a paragraph's number marks the whole paragraph. A mark's card changes its colour, keeps or edits a note, or
  removes it. Marks are stored as passage key and character offsets plus the words themselves.
- **The book** (`FlipBook.tsx`, `paginate.ts`). A cover in the book's cloth with its engraved plate
  (`art.ts`, drawn as SVG, nothing fetched), leaves of text measured in the real type in a hidden probe
  (a paragraph splits between words where it fills the leaf; a heading is never left at a leaf's foot; a long
  table continues with its heading row), running heads, folios, and an end page with related reading and Read in
  full. Two leaves face each other when each can hold a comfortable measure, one otherwise. A leaf turns over
  the spine for the turn buttons, a click on a page's outer half, the arrow keys, or the shoulder buttons;
  reduced motion turns without the movement. Links open the next book at its cover; marks show on the leaves
  and words selected there can be marked. Each turn records progress.
- **The notebook**. Bookmarked books on their own plank, then every mark grouped by article with its ¶ number
  and note, Show it on the page, Remove; Export the notebook downloads Markdown. Recently read below.
- **The page settings**. Parchment or Night, three type sizes, two facing leaves or one; kept in the record.

The 3D stage stops drawing while the reader is open. The menu's handle routes the gamepad and keys: on shelves,
in the notebook and in the book, arrows move by where things are drawn (left and right turn the book's leaves);
on the full page they move through links and scroll long text; LB/RB or Q/E change shelf (or turn the book);
Back and Escape close a card or the book in the hands, then walk the history, then return to the Atlas.

**Projected** (in a headset, `projected` is true): the Quest app draws this page onto a panel that a ray or
pinch presses. Shelves, the notebook and the full page turn a screen at a time with Previous and Next page;
the book turns its leaves with large buttons; search has an on-screen keypad (the field is read-only); a
paragraph is marked by pressing its number (selecting words and writing notes need a pointer and a keyboard,
so the card offers colours and removal only, and export is not offered); type is larger, and every control is
at least 30 px tall on the 1280-wide panel.

**An article's game** (`shared-knights-harrow`). The full page's tools and the book in the hands offer **Watch
the Gambit** for an article whose summary names a replay. It opens Showcase's replays with the exact record (the
seed and both kingdoms, built on demand by `src/chronicles/replays.ts` so the menu does not carry chess.js until
then). Back from the replay returns straight to the article. In a headset the same control is on the projected
reader, hand-sized, and the replay plays in the packaged desktop app on the Quest's desktop screen.

## 5. Quest

**In XR** Quest shows the desktop library projected (above). **In the browser preview, and wherever the
desktop screen is not used,** the native menu panel has its own reader, `View_Encyclopedia`
(`scripts/generate-quest-ui.ts`, ids in `main-game-vr/src/ui-contract.ts`). Lists on the left: shelves, index,
contents, links on the page, related reading, **marks**, search keypad, **notebook**; six slots with paging. The
article on the right a page at a time (640 characters at 17-unit type) with Previous and Next page and
Bookmark. Back walks the history, then returns to the archive. The archive room is dismissed while reading.

The native panel reads and writes the same record as desktop (`library.ts`): an article opened at its start
reopens at the page where the reader stopped, each page turn records progress, the lists show "42% read" or
"Read through", and the Marks list shows the marks made on the desktop reader, each leading to the page that
holds its words (a detached mark is listed but not followed). Making marks needs the projected reader: the
panel's fixed text slots cannot select words. An article with a game shows **Watch the Gambit** (`Enc_Watch`) at
the right of the title row, and the title narrows to clear it. The native reader shows only where the desktop
screen is not used, so the game cannot play there: the control says so (enter VR and open the article, or, in a
build without the desktop screen, that the game needs it). In the headset the projected reader's control plays it. Article text is folded to ASCII for the panel's text atlas.

The browsing state is part of `QuestState` (`encyclopedia`), reduced by the shared reducer. The panel's view
is computed by the pure `main-game-vr/src/chronicles/encyclopedia-view.ts`, so Node tests check exactly what
the panel draws.

**The immersive room** (`main-game-vr/src/chronicles/library-entrance/`, `createImmersiveLibraryEntrance`) is the
library drawn around the visitor in a headset: the doors in front of them (they open away from the visitor on their
hinges), then, through one brief fade, a round reading room with the six sections on its sides, and a desk within
reach carrying the sections, List, Bring this shelf to the desk, Return to the Atlas and Exit VR (Exit VR is honoured
whatever the room is doing). The visitor is never moved: the room is placed from the recentred
anchor (`place()` in `recenter()` and before every entrance, on the floor in XR) and only changes place while the
view is faded. `crownfall-system.ts` loads it as its own chunk when Chronicles first opens and builds it; until it is
built (or if it cannot be) the doors stay on the reader. While it is shown, the menu's sorcerer and atmosphere stand
down and the menu's dim follows its dark; the rules are pure, in `chronicles/library-wiring.ts`.

**Taking a book.** The cases stand 2.5 m from the stationary visitor, beyond any fingertip: a shelved book is taken by
a hand ray and a pinch, never by touch. At that distance a spine (3.8 to 8.6 cm) is 0.9 to 2 degrees wide, about what
a tracked hand's ray wanders by, so three things keep the pick on the book meant (`library-entrance/targeting.ts`,
pure and tested): the book pointed at slides 4 cm out of its row and its hit box widens 1.5 cm on each side, so a small
wander keeps it and a neighbour must be pointed at squarely to take over; a pinch takes the book that was pointed at
100 ms before it began (each pointer keeps a short hover history), and while the pinch is held the pointed-at book
stays the one it latched, so the pull of closing fingers does not change it; and **Bring this shelf to the desk**, a
plate on the desk, sets a page of the books of the section last looked at (looking down at the desk faces the section
behind it, so the room remembers the shelf the visitor looked at before; List means the same shelf) upright in a tray
on the desk's front: as many as stand in the trough, at most 12, in shelf order (so a page keeps to a subject group or
two), opening on the page of the book last pointed at there, every spine within 0.6 m of the reaching shoulder. The desk
stands at a standing lectern's height (1.0 m; 0.64 m seated), turned about 38 degrees toward the visitor's front so its
whole width lies ahead of the reaching (right) shoulder, and its controls are set close: every one of them (the six
section devices, List, the tray's plate, Return to the Atlas, Exit VR and the tray's two page turners) is within 0.6 m
of that shoulder and ahead of its plane, the farthest the turners at 0.589 m standing (the Previous turner was 0.68 m
before), each still at least 6 cm across (the section devices 8.8 cm with a centimetre between them). A book read while
the tray is out is held just off the desk's near-left corner. Those books leave their shelf while they are on the desk. Each tray book is a target of at least 4 cm and
3 degrees (the cells tile the trough, so no fingertip falls between books), taken by touch or by ray in the same way;
the tray's caption reads "Aethelgard · 1–12 of 40", and page turners at the two ends of its lip show the next and
previous books. The plate then reads Put the books back, which returns them. While the tray is out the section devices
stand aside (the tray stands where they were), and a book taken from it is read held a little lower and toward the
desk, below the reader's screen, then goes back to its place in the tray. The tray's wording is the module's own
(`DEFAULT_LABELS` in `materials.ts`): there is no desktop counterpart, since the desktop visitor walks up to a shelf.

**Show on the shelf.** The reader's "Show on the shelf" (on search results, chronology rows and the notebook's Recent
list) shows the book in the room when the room is shown: the room turns under the same short fade as the desk's section
devices so the book's section stands ahead (the visitor is never moved), the reader's screen stands aside, and the book
slides 4 cm out of its row with a warm (about 2700 K) light over it, brightest at its spine's edges, that pulses three
times over 3.6 s and then stays lit (lit steadily, without the pulse, with motion reduced); its label stands over it,
high enough to leave the book in view. A book hard to point at (more than 12 degrees above the eyes or 20 below, on the
gallery, or a spine narrower than 1 degree from where the visitor stands: `targeting.ts` `hardToPoint`) is also brought
to the desk: the tray opens for its section on the page that holds it, the book marked there in the same way. Asked for
while the doors are still opening, it is shown on arrival. Asking for the reader again (List, a book taken, a page
changed) brings the screen back and ends it, the book back in its row and its label gone; so does leaving. In XR the projected reader asks over the bridge (below); the native panel (the browser preview)
has the same action in its title row, where Watch stands on an article: "Show on the shelf" arms the next book row
pressed (the control then reads "Pick a book", outlined), since the panel's rows are fixed and one press opens a book.
With the room shown it does the same in the room (the panel stands aside); without it, the panel opens the book's
category on its shelf with the book's row marked, as the desktop's own bookcase does. "Pick a book" is the panel's own
wording (`QUEST_SHELF_COPY`), proposed 22 November 2026 and awaiting approval.

**The doors at night.** The portal follows the desktop's night recipe (the independent review's #7) within Quest's
budget: no real-time light is added; each term is baked into the vertices once, when the room is built
(`library-entrance/portal-light.ts`). A cool moonlight key (#8aa3da) from the upper left over the whole front (not into
the doorway's reveal); the night's fill as a cool sky over warm stone; a narrow warm light (#ffb46b) grazing up the
frieze from just below it, which lights nothing beneath (the frieze is cut finer so the per-vertex light rakes up it);
the name gilded (a warm light of its own and the moon's glint toward the eyes); the door oak a warm bounce on its outer
faces and the bronze the moon's glint; and the wall lanterns' light on the facade cut by 30%. Measured on the harness's
doors frame (mean 8-bit luma, before and after): the wall 16 to 26, the door oak 9 to 23, the frieze and its name 23 to
81, the frame 16 to 28.

**The books' colours** are the shared look's cloths (`books.ts` `bookLook`), written to the GPU as their linear values
(`room.ts` `clothLinear`, independent of three's colour management) and lit in linear light, as before. They read
plum-black because of the light, not the conversion: the room's only light was candlelight (#ffb45f, whose blue is a
ninth of its red in linear light), which turned Korvenia's violets to dark plum-browns (measured: 112 degrees of hue
off), Kwind-09's teals to olive and the reds to orange, while the desktop lights the faced case mostly with a pale key
(#ffd2a0). The books now take that key's colour for 90% of the candlelight on them, at 1.3 times its brightness,
calibrated on the desktop's crimson (captures 29 and 30: OKLab lightness 0.41, hue 31 degrees; the Quest's crimson now
0.39 and 28.5). Violets and teals still warm toward mauve and grey-green, as a warm key makes them; that is the same
light, but no desktop capture of those sections was measured. The spines are dressed as the desktop's bookcase dresses
them: fine rules and lettering in the cloth's own ink (cream on dark cloth, dark brown on light), a paper label, a small
foil lozenge, all filtered so a thin rule fades with distance rather than stepping; the titles are a regular serif about
two fifths of the spine's width, and settle to a faint line when they are smaller than a texel a pixel. The tray's
books carry their own titles atlas.

Checked on 22 November 2026 (Quest pass after the independent review): the pure rules by `immersive-library-entrance.test.ts`
(the slide and the widened box, the latch's history, the tray's pages, reach and hit sizes, the cloth's linear value);
the look in the harness (`library-entrance/harness/`, with a per-cloth colour probe, the `swatch` shot); and, in an
emulated XR session (IWER, hands only) with a development link to the desktop build as the projected app, a hand ray
hovering a spine (it slid 4.0 cm; the articles entity carried `Hovered`), a ray 1 cm past its edge keeping it and 2.5 cm
past taking the neighbour, a pinch held while the ray drifted two books along taking the book first pinched, and by
fingertip the tray's plate, a tray book (its article opened on the screen), List, the next page, Put the books back and
Exit VR. The projected reader rendered at the emulator window's CSS viewport, 780 x 493 px: its page took the main
column's width with the pager under it, and its top bar wrapped to three rows. Not seen: a physical headset, real hand
tracking, comfort, frame time on Quest hardware, or the violet and teal cloths in a desktop capture.

Checked on 22 November 2026 (Show on the shelf, the doors at night, reach): the pure rules by
`immersive-library-entrance.test.ts` (the rim's pulse and its steady form, hard to point at, every desk control within
0.6 m and ahead of the shoulder, the held book clear of the desk, the baked night light), `library-wiring.test.ts`,
`encyclopedia-view.test.ts` and the bridge's check in `shared/chronicles/encyclopedia-bridge.test.ts`; the look in the
harness (`show`, `show-turn`, `show-still`, `show-tray`, the doors); and, in an emulated XR session (IWER, hands only)
with a development link to the desktop build as the projected app, List by fingertip, the projected reader's search,
"Show on the shelf" by a hand ray and pinch (the room turned to Korvenia under the fade, the reader's screen went down,
The Conclave of Masks stood out marked and labelled), List by fingertip bringing the reader back (the mark and its label
gone), and Exit VR by fingertip ending the session. Not seen: a physical headset, real hand tracking, comfort, frame
time on Quest hardware, and the native panel's "Pick a book" pressed in the browser preview.

- **In XR** the reader is the projected desktop app. Opening it (its doorway on the projected archive) plays the room's
  gentle entrance onto that shelf's section; the projected reader skips its own doors (the bridge below). The
  reader's screen stands where the menu panel stands, in front of the visitor: it stands aside while the doors are
  where it would be and while the visitor browses the room, and is in view while a book is read or the list is
  open. A book taken down opens its article on the screen; leaving the article puts the book back. List opens the
  faced section's list on the screen, and pressed again puts it away. Return to the Atlas closes the reader, and the
  room leaves through its fade. The room's sounds play on the desktop app's bus, the one sounding while its screen is
  used.
- **In the browser preview** the native reader's opening plays the room's entrance (the panel stands aside only while
  the doors show) and its sheet on the Quest's bus; a book taken opens the article on the panel, List the section's
  portal, Return to the Atlas closes it.

**The bridge** (`shared/play/embedded-vr-menu.ts`, `window.__crownfallVrMenu`) carries the room's wishes to the
projected desktop app, types only, so neither app takes the other's runtime (IWSDK's Three alias never reaches the
desktop renderer). The snapshot's `immersiveLibrary` flag (set while the room is built and a session is entered)
makes `LibraryEntrance` skip its doors and keep only their sound. `connect(commands)` is offered by the Quest page
and called by the desktop Chronicles screen while it is mounted: `encyclopedia({ open: articleId } | { list: shelf }
| { close: true })`, checked by `shared/chronicles/encyclopedia/embedded-commands.ts` before it reaches the reducer
(a hidden article, an unknown shelf or a malformed command does nothing, so the Prologue gate holds across the
bridge), and `librarySound({ book, place } | { skip: true })`. The Quest side (`createEmbeddedCommandChannel`) holds
the latest reader command until the desktop app connects. The other way, `library({ show: articleId })` is the
projected reader's "Show on the shelf" while `immersiveLibrary` is set: the Quest checks it against its own catalogue
(`libraryRequestArticle` in `embedded-commands.ts`: a malformed request, an unknown article or one behind the Prologue
gate does nothing) and answers true when the room took it; false, or a Quest page without the method, and the reader
opens the book's shelf in its own bookcase with the book marked, as it does with no room. Both are optional: an older page or a test's stand-in
without them keeps the reader's own doors.

## 6. Verification

See the [independent review](INDEPENDENT_REVIEW.md) for the follow-up changes and their verification.
The table below records the results for PR #26 before that review.

| Check | Result (21 November 2026) |
| --- | --- |
| Desktop `tsc -b`, Quest `tsc --noEmit` | pass |
| Desktop `vite build` | pass; the six shelf chunks and the two gated modules split out, and no other built file names a gated article |
| Quest `vite build` | pass; the packaging step after it needs private Original Play art not present here (environment) |
| `npm run test:chronicles` | 290/290: the Prologue gate (nothing gated in the default modules or imported outside the catalogue; locked, unlocked and switch-off catalogues), the encyclopedia suites, the book model (passages and runs, anchors, the record's marks, notes, progress and settings, looks, sorts and filters, the notebook's Markdown, the book mode in history), and the hashed guard over all generated and shared text |
| Quest `npm test` | 1,499/1,502 pass; 1 Legacy failure (`village-population-view.test.ts`, "disaster stations…") also fails on a clean `main`; 2 skipped. The reader's suite covers Back, paging, the keypad, the Marks list, progress, the Prologue gate and parity (every visible article reachable from the Quest shelves, unlocked too) |
| `npm run check:sync` | pass: 62 Quest reader ids, the doorway, the bundle up to date, hit sizes, no baked proposal text, and one shared reading record (both readers keep bookmarks, progress and marks through `library.ts`) |
| Desktop browser check `main game/scripts/verify-chronicles-encyclopedia.mjs` | 26/26 on a production build (SwiftShader): bookcase, sorting and filtering, the book in the hands, the full page, links and history, a mark and note by selection and by ¶ number, the notebook and its export, the book (cover, turns by button and arrow key, every leaf of a long book within its page, the end page, links between books), Night, type size and one leaf, search, bookmarks, chronology, arrow keys on the shelf, Escape to the Atlas, the record doorway, a narrow window, the six Year 12 books joining the Aethelgard shelf after the Prologue; projected: the bookcase pager and hand-sized controls, the book, ¶ marking without a keyboard, the keypad |
| Quest emulator `main-game-vr/scripts/capture-chronicles-encyclopedia.mjs` | Not rerun for the library; earlier run not completed. The IWSDK managed browser needs Chromium 1248 (not installable here); in emulated XR, Chronicles opens the projected desktop screen, which cannot load without the packaged Original Play build |

Captures are in `main game/artifacts/chronicles/encyclopedia/`. Nothing here is headset evidence: no physical
Quest, no tracking, comfort or GPU timing was observed, and the 3D book animations were seen only in a desktop
browser.

**The Knight's Harrow article (21 November 2026, branch `chronicles/knights-harrow-article`):**
`test:chronicles` 310/310, including `encyclopedia-replays.test.ts`, which plays the lesson's game and checks the
article's account against it (fifteen taken by one Knight by the 35th move, eight Knight crownings at the moves the
table gives, five pieces given to the King between moves 74 and 86, stalemate on the 108th with ten Knights); the
Quest reader suite adds the Watch control's view model and layout; check:sync passes with 63 Quest reader ids;
the desktop browser check passes 28/28, with two new checks (Watch opens Showcase's replays at 0 / 108 and Escape
returns to the article; the projected control is at least 30 px tall). The replay's battlefield did not draw in
that check because the private Eclipse arena is not installed in the session that ran it; nothing was seen in a
headset.

**The library's sound, the immersive room and the bridge (22 November 2026, branch `chronicles/library-entrance`):**
desktop `tsc -b` and Quest `tsc --noEmit` pass; `test:chronicles` adds `encyclopedia-bridge.test.ts` (the command
channel, what the projected reader does with each command, the Prologue gate across the bridge, the shared cue names
and walking pace, and the desktop's wiring lines); the Quest suite adds `library-wiring.test.ts` (the backdrop, the
dim, when the reader and the native panel are in view, run against the room's own clock; the sound route; List; the
bridge flag; the system's hook lines). In an emulated XR session (IWER, hands only, no controllers) on the IWSDK
managed browser, with a development copy of the desktop build as the projected app: a hand-ray pinch on the projected
archive's doorway opened the reader, the room entered (the projected reader drew no doors), and the screen stood
aside while browsing; a pinch on a book opened its article on the screen; the reader's Back put the book back; the
desk's List showed the shelf's list and, pressed again, put it away; Return to the Atlas closed the reader and took
the room away; the desk's Exit VR ended the session. That run found the desk's controls' hit areas below the floor (the
desk top's frame was lost when the entities were made) and they were fixed and checked again in the same way. Not
verified: the browser preview's native-reader path in a browser (only by tests), any sound heard, a physical headset,
hand-tracking quality, comfort, or GPU time.

## 7. Decisions and open items

Answered by the creator on 21 November 2026 (`APPROVAL_QUEUE.md`, Answered): historical people may be named
(A1); the Year 12 articles unlock after the Prologue (A3, A4; section 2); the name is "The Chronicles Library";
the library's interface wording is approved as written.

Open:

1. Run the Quest emulator script, and a physical headset, where the managed browser and the packaged Original
   Play build are available; check the projected library's legibility and the book's frame rate in a headset.
2. The private content verifier (A2) over `docs/chronicles/` and the generated modules, including the gated ones.
3. A line-by-line reading of the Year 12 articles (A3), and the approval queue's sections B to E.
4. If the game later records chapter completion, whether a chapter should replace the Prologue as the gate.
