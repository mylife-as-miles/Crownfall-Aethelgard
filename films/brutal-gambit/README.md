# The brutal Gambit: a gameplay reveal

A vertical short (1080×1920) of the creator's reference film's game, played in the real desktop match: one side makes the
other's army disappear. **Solforiz** (White) fields one Knight, the one from b1, that takes all fifteen of **Korvenia**'s
pieces by 35. Nxa7, forking King and Rook (14. Ng6+) and King and Queen (26. Nb7+) on the way. Solforiz then crowns eight
Pawns Knights, gives its Queen, both Bishops and both Rooks to the lone King, and 108. Ndc6 leaves the King with ten Knights
round him in stalemate.

- The game: `game.json`, read move by move off the reference film (`REFERENCE.md`; `tools/read-boards.py`,
  `tools/track-game.mjs`, `tools/fit-game.mjs`). It is the same game as the Knight's Harrow lesson
  (`shared/play/tutorial/knights.ts`). `tools/find-game.mjs` is the earlier staged search, kept for the record.
- The match: the desktop game, with the 39 element spells of the `elements` work. You get the Knight's capture spells,
  an Aegis on every check and an Aurora Veil on every crowning. The pieces speak in their own voices (the board's people).
- Violence: the game's default ("cinematic").

## Capture (on a Windows PC with a GPU and the arena installed)

```sh
git fetch origin films/brutal-gambit && git checkout films/brutal-gambit
cd "main game" && npm ci && cd ..
node scripts/install-gameport-release.mjs            # once: the Eclipse battlefield
node films/brutal-gambit/tools/capture.mjs --probe   # a minute: the opening and two moves, to check the picture
node films/brutal-gambit/tools/capture.mjs           # the whole game
```

It starts its own dev server, plays the game by the keyboard on the game's own clock, and writes
`films/brutal-gambit/out/raw/`: the frames, `frames.jsonl`, `sounds.json` (every sound the game started, to rebuild the
soundtrack), `trace.json` (the engine's record of each capture, spell and spoken line) and `take.json`.
Playwright's Chromium is used; `--chrome` uses the installed Google Chrome instead.

## Edit

`tools/edit.mjs` (after the capture) cuts the short from the frames and the game's own sounds.
