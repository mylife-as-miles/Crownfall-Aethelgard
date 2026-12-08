# Hands in the headset match (vr-hands)

What a player's hands do in the VR match, how it is built, what was checked in an emulator and what still needs a
physical Quest. Code: `web/src/scene/xr/hands/`; hooks in `web/src/scene/sceneEngine.ts` are marked `// [vr-hands]`.

## What the player sees and feels

- **Hands of light.** Both tracked hands are drawn from the 25 WebXR joints as "gauntlets of light": dark bronze glass
  that dims what is behind it a little (so a hand reads over pale marble), gold light at its rims (the board's
  select-marker gold) and ivory-hot fingertips (so it reads in the dark). A hand that loses tracking fades out over a
  quarter of a second where it was last seen. Controllers keep their gold ray; a hand's ray dims while the hand plays
  at the board or works the palm menu. In Mixed Reality (`session.environmentBlendMode === "alpha-blend"`) the real
  hands are seen, so only the fingertip glows and the pinch spark are drawn.
- **Before the pinch.** While a hand is near the board (its pinch point up to about 27 cm above the tabletop at the
  starting scale, well above the tallest figure), the square under its pinch point lights with the board's own cursor marker (light cut into the tile), and the figure there glows if the
  player may pick it up. Both hold at a square's borders (a hand must go a sixth of a square past the edge before the
  next square lights), so nothing flickers. The figure's floating crest (shown on the desktop under the pointer) stays down while a hand is
  over it or carries it, since it would hang at the fingertips; a controller's ray still calls it up. A small ring between the thumb and index tips closes as the pinch tightens
  and burns when it is about to land; a spark marks the moment it lands. A controller's ray lights squares and figures
  the same way.
- **Carry and place.** Pinching a figure picks it up through the board's own press: the real figure stands at the
  ready on its square (the engine's selection) and its legal squares light as on the desktop. A ghost of the figure,
  drawn in gold light from the figure's own meshes and skeleton (its very pose), hangs from the pinch and follows it.
  A placement arc runs from the figure's square to where it would land: gold, snapped to the centre of a legal square,
  or a dim ember red when the move is not legal there (the ghost takes the same tint). Opening the hand over a legal
  square plays the move through the existing path (and the ghost settles there as the figure walks); over any other
  square the figure stays in hand and the ghost eases home, with a refusal if the square was not a move; opening the
  hand away from the board puts the figure down. A pinch on the figure already in hand lifts it without letting it go,
  and a quick pinch there is the click that lets it go, as the desktop's mouse drag does. With a figure in hand, a
  hand or ray over one of its legal squares shows the arc too, so a pinch at the destination commands the move.
- **Feel.** Controllers pulse (`gamepad.hapticActuators[0].pulse`, falling back to `vibrationActuator`) on a new
  square, a figure answering, a pick, a placement and a refusal. Sounds are the board's own: the hover blip as a figure
  answers, the pick's wooden tick and the move's sounds, the refusal's deny; no new sound files. Hands get the light
  instead: the closing ring, the spark, the ghost's settle and the arc.
- **Palm menu.** Turning a palm to the face (held about a quarter of a second, with hysteresis, the hand open and
  within reach) blooms a small menu above the palm in the match HUD's look. The other hand's index fingertip pokes a
  row (a press counts only from in front; it must back out before pressing again). Rows: Reset view
  (`resetXRView`), Undo (only when the desktop HUD would allow it: no result, `canUndo`, not busy, not thinking), Menu
  hand (Either, Left or Right, saved on this device: a left-handed player chooses Right, or keeps Either, where
  whichever palm turns first opens it), and whatever other parts of the game register.

## Milestone 2

- **Holding the world.** While a hand (or controller) holds the world (the existing one-hand drag, two-hand scale and
  twist), a faint grid of gold light appears round the board, like a tray lifted in the hands, and a holding hand's ring
  stays closed. While two hands resize it, the scale is read out between them: "1 : 9" is the god's-eye tabletop,
  "1 : 1" life-size.
- **Magnetism.** A carried figure lands on the nearest legal square whose centre is within about two thirds of a
  square of the hand, even if the hand has drifted over a neighbour, so a shaky hand on a border lands where it meant.
- **Inspect.** A pinch held still on a figure for 0.8 s lifts its ghost up to the player (about 30 cm ahead of and
  17 cm below the eyes, grown to some 15 cm tall) with a plate naming it and its number of legal moves; its legal
  squares stay lit on the board. Moving the hand on carries it again; opening the hand sends it home, still in hand.

## For other threads: the palm menu registry

```ts
import { registerXRHandMenuAction } from "web/src/scene/xr/hands/handMenuRegistry";
const unregister = registerXRHandMenuAction({
  id: "move-board", label: "Move board", order: 30,
  run: () => placeBoardAgain(), visible: () => isMixedReality(),
  // optional: enabled(), confirm: "Leave the match?" (asks for a second press), icon: SVG path (24x24)
});
```

The registry lives on `globalThis[Symbol.for("crownfall.xr.handMenu")]`, so the Quest app's bundle and the desktop
match's bundle in the same page share it, and a capability check needs no import. `onXRHandMenuEvent` reports
`open` / `close` / `run` (vr-tutorial can gate a step on it); `isXRHandMenuLive()` and `isXRHandMenuOpen()` say whether
it is in a session and open.

**Leave match** needs the match's own `onBack` and confirm dialog, which the engine cannot reach. It is registered by
the match (MatchExperience), e.g.
`useEffect(() => xrActive ? registerXRHandMenuAction({ id: "leave", label: "Leave match", confirm: "Leave the match?", icon: LEAVE_GLYPH, order: 90, run: () => hudActions.ask("leave") }) : undefined, [xrActive]);`
(see the hand-back for the exact snippet; vr-hands does not own MatchExperience).

## Cost

Per scene pass: both hands are two instanced draws (50 joints at 80 triangles, 54 bones at 16 triangles), the pinch
rings and sparks one more (4 instances): 3 draws, 5,442 triangles. The placement arc adds one draw of 128 triangles
while shown, the palm menu two (panel, fingertip mark) while open, the held-world grid one and the scale readout one
while held, the inspect plate one while shown; the carried ghost one draw per mesh of the carried figure while carried
(a Pawn: 5 draws, 8,473 triangles), sharing that figure's geometry and skeleton (no extra skinning or bone upload).

Measured in the emulator with `renderer.info` over whole headset frames (mono view, Setting 1, both hands tracked,
nothing carried): 1,339 draw calls and 5.59 M triangles per frame without the hand objects, 1,345 and 5.60 M with
them: **+6 draw calls (+0.45 %) and +10.5 k triangles (+0.19 %)**, i.e. the 3 draws counted above in each of the
arena's two scene passes. In stereo without multiview three draws each object once per eye. Nothing is allocated per
frame in the hand, ring, arc, ghost, grid or menu updates (the menu's row list is rebuilt at most four times a second
while it is open; a ghost's few mesh objects are made once per pick-up).

## Verification

- Unit tests (node's test runner through tsx): `handMath.test.ts` (pinch strength and latch, palm normal for either
  hand, palm-facing dwell and hysteresis, sticky squares, near band, arc maths, drop resolution and snapping),
  `carryPlan.test.ts` (what a pinch start and end mean), `handMenu.test.ts` (registry, events, menu hand preference,
  row layout, fingertip poke, confirm window).
  `main-game-vr/node_modules/.bin/tsx --test web/src/scene/xr/hands/*.test.ts`
- Typecheck: `npx tsc -b` in `main game` (the engine and these modules are in that program, strict).
- Emulator: the desktop dev server in Playwright's Chromium (SwiftShader, no GPU) with IWER 2.7.0 emulating a Quest 3
  with tracked hands, injected before the page loads, so the match's own Enter VR path runs. Hands and head were posed
  through IWER's remote control (`set_transform` with the grasp, wrist or index-tip anchor, `set_select_value` for the
  pinch). Mono view, 1280x720 frames (the clip 960x540). What ran there, in order, in a Local Duel in Setting 1:
  both hands tracked and drawn; Mixed Reality's fingertip-only drawing (the session told it is `alpha-blend`); the
  square and figure under a hand lit; a pinch picking a figure (the platform's `selectstart`), its ghost carried, the
  arc gold over a legal square and ember over an illegal one; opening the hand over the legal square playing the move
  (the match's ply count rising); the left palm turned to the face opening the palm menu; the right index fingertip
  pressing Undo (the move taken back); a stand-in "Leave match" registered through the public registry asking on the
  first press and running on the second; a pinch held still raising the inspect plate (seen in the clip). The kit's
  state and each pinch point's projected screen position were recorded with every frame (`capture.json`).
  The emulator draws a frame every few seconds here, so timing (the 0.8 s inspect hold, dwell, easing) is not
  representative.

Proof frames and records are kept outside the repository (the thread's scratch folder, listed in the hand-back):
the final run's frames (Knight g1 to f3: hover, gold arc, ember arc, placed; palm menu, Undo, Leave asking and
confirmed; inspect, magnetism, holding the world; controller ray), the earlier runs' frames, a before/after pair of
the same view without and with the hands, the Mixed Reality fingertip frame, and a 6 s clip of a carry.

Milestone 2 in the emulator: the held-world grid and "1 : 5.2" readout with two hands resizing; a landing with the
hand drifted a third of a square towards d4 snapped to e4 and was played; the inspect plate ("Pawn, legal moves 2") is
seen in the clip. A controller's ray lit the squares it pointed at (with the figure's crest), but a trigger press on a
figure was not achieved in the emulator (the harness aimed IWER's controller with `look_at`, which did not put its
target ray on the intended square), so controller selection and its haptics are unverified here; the controller path
itself is the engine's unchanged `onXRSelect`.

**Not verified:** anything on a physical Quest 3: tracking quality and jitter of real hands (the hysteresis values are
reasoned, not tuned on a headset), the feel of the haptic pulses, the palm menu's comfort, frame rate on the headset,
and stereo rendering (the emulator ran mono). Controllers were not exercised in the emulator.
