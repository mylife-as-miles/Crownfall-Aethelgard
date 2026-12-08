# Audit detail: chess match rules, clock, computer opponent, lifecycle

Part of `docs/GAME_AUDIT_FIX_PLAN.md`. Severity and evidence labels are defined there.

Short names used below:

- `GC` = `web/src/core/gameController.ts`
- `SE` = `web/src/scene/sceneEngine.ts`
- `ME` = `main game/src/play/MatchExperience.tsx`
- `tsx` = `main-game-vr/node_modules/.bin/tsx`, run from the repository root

Line numbers are for commit `d04073b`.

**Later fix status:** see [Play quality review](../play/QUALITY_REVIEW_2026-11-10.md).
M-01–M-06 and M-13 now have code fixes and targeted regressions on the Codex
branch. M-06 recovers through an explicit paused retry at the same difficulty,
rather than choosing a weaker fallback move. M-07's expensive position rebuild
is fixed; clock-driven React updates remain. M-21's reply identity/validation
is improved; the remaining worker/search findings still need rechecking.
The evidence below describes the earlier audited revision.

## P0

### M-01 · Undo leaves the 3D board out of step with the game

- **Evidence (read, re-checked).** `ME:157` calls only `controller.current?.undo()`. `SE:593-602` rebuilds the
  figures only on the `"reset"` event; `onState` updates the check highlight and sound and nothing else.
  `GC:421-439` `undo()` only publishes state. The old shell does the missing step:
  `web/src/ui/GameShell.tsx:418-420` calls `engineRef.current?.resync()` after `undo()`. Nothing under
  `main game/src` calls `resync()`.
- **What the player sees.** Play e4, press Undo. The rules are back at the start, but the pawn figure stays on e4
  and cannot be selected. Later moves hit `if (!piece) return;` at `SE:1014-1015`, so figures go missing or stay
  behind until a rematch.
- **Fix.** Make `undo()` emit an `"undo"` event. `SceneEngine` subscribes and calls `resync()`, and closes an open
  promotion picker. The smallest change is `if (controller.current?.undo()) engine.current?.resync()` at `ME:157`.
- **Done when.** A test plays a move, calls undo, and finds a figure on every occupied square of
  `controller.getBoard()` and none elsewhere. By hand: e4, Undo, e4 again works.

### M-02 · Undo after the computer's first move leaves a game nobody can move in

- **Evidence (reproduced, re-checked).** `tsx scripts/audit/match/undo.mts`, scenario S1: Classic as Obsidian, the
  computer plays `a3`, Undo. Output: `sanList [] turn w thinking false status playing isHumanTurn false`, unchanged
  1.5 s later.
- **Cause.** `GC:429-438` takes back one or two plies and publishes, but never calls `maybeRunEngine()`. `canUndo`
  is true with a single ply even when that ply is the computer's.
- **Fix.** End `undo()` with `void this.maybeRunEngine()`. Make `canUndo` and `undo()` false when the history holds
  no ply played by `playerColor`.
- **Done when.** A unit test with a stub Worker starts `{mode:"ai", playerColor:"b"}`, waits for ply 1, calls
  `undo()`, and sees either a new computer move or `canUndo === false`.

## P1

### M-03 · The clock runs during move animations; a stalemate was scored as a timeout

- **Evidence (reproduced, re-checked).** `tsx scripts/audit/match/clock-during-animation.mts`: a stalemating move
  with a 2 s animation and 1.2 s on Black's clock ends as `{"winner":"w","reason":"timeout"}`.
- **Cause.** `GC:506-521` `tickClock` charges whoever `this.chess.turn()` names, with no check of `busy`. The move
  is applied before the animation is awaited (`GC:268`, `GC:306-308`). A hot-seat game adds a 1.15 s camera swing
  (`SE:1150`), and a capture scene can wait 2.4 s (`SE:1169`).
- **What the player sees.** Every capture scene and camera swing spends the opponent's time while input is locked.
- **Fix.** In `tickClock`: `if (this.busy) { this.lastTickAt = now; return; }`.
- **Done when.** The script becomes a unit test that expects `reason: "stalemate"` and an unchanged `blackMs` while
  `busy` is true.

### M-04 · A disposed match keeps playing and starts a Worker that is never stopped

- **Evidence (reproduced, re-checked).** `tsx scripts/audit/match/disposed-and-paused.mts`, scenario Z: an AI
  battle disposed during the think-time floor. Three seconds later: `plies 10 workers created 2 live 1 status
  playing`.
- **Cause.** `GC:603-609` `dispose()` does not bump `generation`, change `status` or set a disposed flag.
  `web/src/ai/aiClient.ts:77-81` nulls the worker and `ensureWorker()` (`:29-31`) makes a new one on the next
  search.
- **What it costs.** Each "New exhibition", setting change or leave can add another live worker and a game that
  keeps running unseen.
- **Fix.** In `dispose()`: `generation += 1; status = "idle"; animator = null; disposed = true`. Guard `start`,
  `play` and `maybeRunEngine` on the flag. Make `AiClient.bestMove` return `null` after dispose.
- **Done when.** A stub-Worker test sees no Worker construction and no ply change after `dispose()`.

### M-05 · Resuming a paused AI battle starts a second search and plays a stale move

- **Evidence (reproduced, re-checked).** Same script, scenario P. Log: `move b4 | illegal h2h3 | move f6`, with one
  extra post to the worker.
- **Cause.** `GC:205-209` `setPaused(false)` calls `releasePause()` and then `maybeRunEngine()`. The held
  continuation (`GC:476-481`) has already set `thinking = false`, so the guard at `GC:448` lets a second search
  start.
- **What the player sees.** The `"illegal"` event runs `rejectMove` (`SE:599`): a deny knock and a wobbling figure
  in the middle of an exhibition. Reachable from the Showcase transport button
  (`main game/src/showcase/GameplayShowcase.tsx:40`).
- **Fix.** Add a `holding` flag checked beside `thinking` in `maybeRunEngine`, or skip `maybeRunEngine()` in
  `setPaused(false)` when a resume waiter was pending.
- **Done when.** A stub-Worker test pauses after a reply, resumes, and sees one post per ply and no `"illegal"`
  event.

### M-06 · A failure in the computer opponent's worker hangs the match with no message

- **Evidence (read).** `web/src/ai/aiClient.ts:50-55`: `onerror` resolves `null` but keeps the dead worker. There
  is no timeout. `new Worker(…)` at `:31` can throw inside `bestMove`. `GC:484-488` on `null` only checks for the
  end of the game and publishes.
- **What the player sees.** If the worker file fails to load or throws, it is the computer's move for ever. Later
  searches post to the dead worker and never resolve, so `thinking` stays true.
- **Fix.** On error, terminate and null the worker. Add a watchdog (budget plus 2 s) that recycles it. Wrap
  `ensureWorker` in try/catch. On `null` with the game not over, retry once, then pick a legal move on the main
  thread and show an error.
- **Done when.** A stub Worker that fires `onerror`, or never replies, still produces a move within the watchdog
  time and `thinking === false`.

### M-07 · Every clock tick replays the whole game and redraws the match panel

- **Evidence (measured, re-checked).** `tsx scripts/audit/match/snapshot-cost.mts`: `buildSnapshot` takes 1.1 ms at
  20 plies, 4.4 ms at 60, 10.1 ms at 120 and 18.4 ms at 200. About half is `history({ verbose: true })` and half is
  `pgn()`.
- **Cause.** `GC:55` `CLOCK_TICK_MS = 100`. `tickClock` calls `publish()` (`GC:520`), which calls `buildSnapshot`
  (`GC:523+`). `ME:89` then calls `setSnapshot(snapshot)`, so React redraws the panel. `SE:3150-3154` restarts two
  sound ramps on each publish.
- **What it costs.** In a timed game at move 60, about 44 ms of main-thread work per second plus ten panel redraws
  per second. AI battles pay it about three times per ply.
- **Fix.** Cache the history-derived fields behind a position counter bumped in `start`, `play`, `undo` and
  `showReplayPosition`. Have the clock emit a light `clock` event only when the displayed second changes.
- **Done when.** The script shows a flat cost under 0.1 ms per tick, and the React profiler shows one panel redraw
  per second in a timed game.

### M-08 · The search is slow: Hard takes 3.2 s for depth 2 to 4 and ignores the clock

- **Evidence (measured, re-checked).** `tsx scripts/audit/match/search-cost.mts`:

  | Position | Medium | Hard |
  | --- | --- | --- |
  | Start | 158 ms, depth 3 | 3,250 ms, depth 4 |
  | Middlegame | 801 ms, depth 2 | 3,477 ms, depth 2 |
  | Tactical | 462 ms, depth 3 | 3,332 ms, depth 3 |

  One call to `moves({ verbose: true })` costs 1.93 ms. The plain form costs 0.099 ms and the internal generator
  0.036 ms.
- **Cause.** `web/src/ai/engine.worker.ts:138` generates verbose moves at every node. The deadline is polled only
  every 512 nodes (`:131`), so Medium ran 801 ms on a 700 ms budget. The budgets are fixed (`:267-268`), so Hard
  spends about 3.3 s per move whatever time is left on its clock.
- **Fix.** Search on the plain generator behind a small adapter (chess.js is pinned at 1.4.0) and keep verbose
  moves at the root only. Check the deadline every 16 nodes. Pass the remaining clock time in the request and use
  `min(budget, remaining / 30)`.
- **Done when.** The script reports depth 4 or more inside the budget in the middlegame position, and no overshoot
  above 50 ms.

### M-09 · Replay playback rebuilds all 32 figures on every move

- **Evidence (read).** `main game/src/showcase/GameplayStage.tsx:47` calls `showReplayPosition(frame.fen)` for each
  frame. `GC:183-190` stops the game, publishes and emits `"reset"`. `SE:594-595` then runs `rebuildPieces()`
  (`SE:926-963`), which disposes every figure and clones each one again (`web/src/scene/pieces.ts:1482`).
- **What it costs.** At 4× playback the full teardown runs every 0.3 s, and on every drag of the timeline. At load
  the board is built three times (`SE:611`, `GameplayStage.tsx:38`, then `:47`).
- **Fix.** Add `SceneEngine.syncPieces()`: compare `controller.getBoard()` with the current figures and move,
  create or dispose only the squares that changed. Skip when the position is unchanged.
- **Done when.** A counter on `factory.create` shows at most one call per ply during playback.

## P2

### M-10 · After the graphics context is lost, the match keeps running under the error screen

- **Evidence (read, re-checked for `ME:101`).** `ME:101` only sets an error message. `SE:3544-3549` stops the frame
  loop, so tweens in flight never finish. `SE:3551-3555` restarts rendering when the context returns, but nothing
  clears the error, and it calls `postfx.setPreset(this.preset)`, which drops the baked-arena override from
  `SE:3173`.
- **What the player sees.** The clock and the computer keep going behind "Retry the match". The player can lose on
  time there. A loss the browser could recover from becomes a full reload of the arena.
- **Fix.** On loss call `game.stop()` or pause the clock. Add an `onContextRestored` callback that clears the
  error, resyncs the board and re-applies the baked preset. Or treat a loss as final and say so.
- **Done when.** `WEBGL_lose_context.loseContext()` in the console stops the clocks; `restoreContext()` brings the
  match back without a reload.

### M-11 · The match sound mixer is never suspended or released

- **Evidence (read).** Unmount only calls `audio.setMuted(true)` (`ME:127`). `AudioManager.dispose()`
  (`web/src/audio/audioManager.ts:1026`) has no caller. `warmAll()` (`:379-392`) decodes every clip on the first
  unlock.
- **What it costs (estimate).** 115 clips, 424 s, 13 of them stereo: roughly 110 MB of decoded sound held for the
  life of the page, plus a running AudioContext with four loops and a reverb while the player is back in the menu.
- **Fix.** `ctx.suspend()` when the last match unmounts and resume in `unlock()`. Dispose after an idle period.
  Decode voices and effects on first use, keep the beds warm.
- **Done when.** `audio.ctx.state === "suspended"` after leaving a match; a heap snapshot shows the buffers gone
  after the idle period.

### M-12 · Closing the promotion picker deletes geometry shared with every figure

- **Evidence (read, re-checked).** `SE:2831-2837`: `promotionGroup.traverse(...)` disposes every mesh geometry in
  the group before `view.dispose()`. The group holds cloned figures, so the traversal reaches shared sculpts, the
  shared disc geometry, colliders and weapons (`web/src/scene/pieces.ts:357`, `:398`).
- **What it costs.** The GPU buffers for four figure kinds are deleted and uploaded again on the next frame, a
  hitch as the promoted figure appears.
- **Fix.** Dispose only the pedestal geometry and the pedestal material.
- **Done when.** `renderer.info.memory.geometries` does not dip and recover after a promotion.

### M-13 · `undo()` changes state before its checks and never restarts the clock

- **Evidence (reproduced, re-checked).** `undo.mts` scenarios S2 and S3. After a resignation with no moves,
  `undo()` returns false, yet `isHumanTurn()` is true and `tryMove("e2","e4")` succeeds with the result cleared.
  After checkmate in a timed game, `undo()` succeeds and the clock stays frozen.
- **Cause.** `GC:421-426` sets `status = "playing"` and `result = null` before the guards, and there is no
  `startClock()`.
- **Reach.** The main game disables its Undo button once there is a result, so this needs the old shell or a
  future change to reach. Fix it with M-01 and M-02.
- **Fix.** Run the guards first, then restore the status, call `startClock()` and publish.
- **Done when.** S2 and S3 are unit tests.

### M-14 · `crypto.randomUUID()` runs on every render and fails on plain http

- **Evidence (read, re-checked).** `ME:39`: the argument of `useRef(...)` is evaluated on every render.
  `crypto.randomUUID` does not exist outside a secure origin.
- **What the player sees.** Opening the game over `http://<lan address>` (testing on a phone or headset) throws
  during render and the error boundary replaces the match.
- **Fix.** Initialise the ref lazily and use the fallback already written at `shared/showcase/records.ts:9`.
- **Done when.** The match mounts over plain http on a LAN address.

### M-15 · Arrow keys move the board cursor the wrong way from Obsidian's side

- **Evidence (read, re-checked).** `ME:142` uses a fixed map (`ArrowUp: [0, 1]`, `ArrowLeft: [-1, 0]`) on file and
  rank. `ME:114` sets the `"black"` camera for an Obsidian player, and a hot-seat game swings the camera 180° each
  move.
- **What the player sees.** Playing Obsidian, Up moves the highlight down the screen and Left moves it right.
- **Fix.** Have `SceneEngine` report which side the camera is on (sign of the camera's z relative to its target)
  and negate both deltas on Black's side.
- **Done when.** As Obsidian, Up from e7 moves the highlight up the screen.

### M-16 · A gamepad stops working once a match starts

- **Evidence (read, re-checked).** `main game/src/App.tsx:561`: the pad loop returns when `screen === "match"`.
  `MatchExperience` has no gamepad code.
- **What the player sees.** A pad can press "Start match" and then cannot move the cursor, select or leave.
- **Fix.** A match gamepad hook: d-pad drives the keyboard cursor, A activates, B opens the leave confirmation.
- **Done when.** One move is played and the match left using only a pad.

### M-17 · A promotion cannot be cancelled, and the picker outlives the end of the game

- **Evidence (read).** `SE:2846-2855` resolves only with a piece. While the picker is open, pointer input
  (`SE:2962-2981`) and keys (`ME:134-137`) do nothing else. `rebuildPieces()` and `"gameover"` never close it.
- **What the player sees.** A mis-tap on the last rank forces a promotion. If time runs out with the picker open,
  it sits over the result panel.
- **Fix.** Escape or a click away resolves `null` and `commitMove` aborts. Close the picker on game over, reset and
  resync.
- **Done when.** Escape restores the selection; a timeout with the picker open closes it.

### M-18 · If the hall or dirge loop fails to load once, it stays silent all session

- **Evidence (read).** `web/src/audio/audioManager.ts:318-322` caches the load promise. `startBeds()` (`:431-440`)
  marks a bed started with no source. `warmAll` re-attaches only `bed_heart` and `bed_souls` (`:387-388`).
- **Fix.** After any bed clip loads, call `attachLateBed` for that bed.
- **Done when.** With `bed_hall.mp3` blocked once and then allowed, the ambience starts on the next click.

## P3

### M-19 · The replay is built in one block at the moment the game ends

- **Evidence (measured, re-checked).** `tsx scripts/audit/match/replay-capture-cost.mts`: 17 ms at 80 plies, 38 ms
  at 200, 65 ms at 299. `ME:93` calls `captureCompletedMatch`, which parses the PGN twice
  (`shared/play/replay.ts:9`, `:18`).
- **Fix.** Defer it with `requestIdleCallback` or run it in the replay worker.
- **Done when.** No long task in the frame where the end scene starts.

### M-20 · A capture scene keeps acting after a reset (old `web/` shell paths)

- **Evidence (read).** `SE:1040-1062` checks `isStale` once, after the whole scene, so `SE:1384-1544` keeps firing
  effects, camera shake, `this.deaths += 1` (`SE:2010`) and `audio.soulRelease` (`SE:2072`) into the new game.
  `GC:309-311` swallows animator errors without a resync. The five `controller.on(...)` listeners at `SE:593-602`
  are never removed in `dispose()`.
- **Fix.** Check `isStale(revision)` after each await in both scenes. Call `rebuildPieces()` in the `animateMove`
  catch path. Store and call the unsubscribers.
- **Done when.** Restarting mid-capture in the web shell gives no strike sound or soul count on the new board.

### M-21 · Gaps in the worker protocol

- **Evidence (measured and read).** `search-cost.mts` prints `terminal reply: null`: the worker posts a bare
  `null` with no id (`web/src/ai/engine.worker.ts:252`, `:272`, `:286`). `web/src/ai/aiClient.ts:36` checks the id
  only when the data is truthy, so a stale `null` can settle a newer request. `GC:459-462` clears `thinking` in a
  superseded continuation after `start()` has begun a new search.
- **Fix.** Always reply `{ id, move: null }`. Clear `thinking` only when `generation` still matches.
- **Done when.** A unit test with two queued requests, where the first returns null, settles each request once.

### M-22 · Smaller items

- **Suspected.** `orbitBy` captures `wasEnabled` while `moveCameraTo` has the controls disabled (`SE:2670`,
  `SE:2684` against `SE:2445`, `SE:2460`). "Flip board" within about 1.1 s of the start can leave orbit controls
  off for the match.
- **Suspected.** Sounds scheduled while the AudioContext is suspended (`web/src/audio/audioManager.ts:531-554` has
  no state check) all play at once on resume.
- `saveMatchReplay` calls `session.load(entry)` (`main game/src/showcase/match-replays.ts:8`) and replaces whatever
  replay the Showcase had open.
- `main game/src/play/useSetupGamepad.ts:97-99` polls `getGamepads()` every frame with no pad connected.
- The `[config, quality]` effect (`ME:129`) re-runs without resetting `ready`, `error` or `completed.current`. It
  cannot be reached today because Settings is closed during a match.

## Checked and found sound

- Loading never spends clock time: `game.start` runs after the assets.
- Cancellation flags and world disposal in the `MatchExperience` and `GameplayStage` loaders; the error Retry
  path.
- Listener, timer and animation-frame cleanup in `SceneEngine`, the controller clock and rematch timers,
  `useSetupGamepad` and `useShowcaseSession`. Replay jobs terminate their Worker.
- Rules mapping: promotion default, en passant capture square, castling rook moves, order of end reasons, resign,
  fifty-move rule. PGN capture round-trips zero-move, resigned and timed-out games.
- Storage: the replay archive read and write are guarded, with a concurrency check and size limits.
- `boardRevision` and `isStale` at the `runMove` level; stale computer replies are dropped by id and generation.
