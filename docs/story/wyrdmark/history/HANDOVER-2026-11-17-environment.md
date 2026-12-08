# Wyrdmark environment: hand-over, 17 November 2026

The creator moved this environment to another coding agent. This session stopped its environment work here and moved
to the boss-fight gameplay (branch `two-bells`). Everything below is on GitHub.

## Branches

| Branch | State |
|---|---|
| `wyrdmark-env` | Integrated, judged state of both zones. `tsc -b` clean, 7 Wyrdmark tests pass. All verdicts in `docs/story/wyrdmark/judge/rounds/`, X/Y mappings in `judge/maps/`. |
| `wm-cathedral` | Cathedral work beyond `wyrdmark-env`. Notes: `docs/story/wyrdmark/history/NOTES-cathedral-round4.md` (HANDOFF STATE 6). |
| `wm-graveyard` | Graveyard work beyond `wyrdmark-env`. Notes: last section of `docs/story/wyrdmark/history/NOTES-graveyard.md`. |

## Scores (lower of two fresh judges, out of 10; target 9)

- Cathedral `int_hero`: r1 4.45, r2 4.5, r3 **4.82** (Composition 1.9, Lighting 1.55, Materials 1.1, Details 0.27).
- Graveyard `ext_hero`: G1 3.5 (day), G2 3.6 (day), G3 night 4.2, G4 **4.8** (Composition 1.7, Lighting 1.9, Materials 1.0, Details 0.2).

## Kept (won or tied its A/B), already the default on `wyrdmark-env`

- Cathedral: fitted camera and larger rose; lit foreground; haze, shaped flames, de-blown rose; floor mirror (with
  near-floor culling); flame glow halos; rebuilt piers, arcades, vault ribs, triforium candles, rose in a deep recess;
  rebuilt foreground (worn steps, crypt hole, pit, no newel candles); centroid sampling of baked light (fixed an MSAA speck).
- Graveyard: practical point lights; screen-space puddle reflection; fuller massing; narrow lit lancet tiers; moonlit
  cloud break (no moon disc).
- Lost and reverted: two fog reworks, cathedral "night" contrast, cheaper cathedral mirror v1, calmer tomb lighting.

## In flight on the work branches (NOT judged)

- `wm-cathedral` (on top of the r3 default): flag `stone` (cool limestone, pooled sconce light, darker east wall), packed
  for an A/B but not judged; flag `props` (oak pews at 16k tris, iron crowns, statues on plinths, wall tomb, rubble;
  brings int_hero to about 1.51 M tris) needs a FULL bake before judging (its committed gi.props.bin is a 12-sample test);
  `glass` and `crypt` not started.
- `wm-graveyard` (on top of the G4 default): flags `tq` (three-quarter cathedral read: south flank, slate roof, transept,
  two right towers, deeper portal, petalled rose band) and `ground3` (matte mud, narrow sunk setts with kerb, one feathered
  puddle, grass and leaves) each have a committed bake; `gi_best.bin` is both together. Both were packed for A/B but not
  judged. `dress` (right-foreground monuments) not started. Shared request dated 2026-11-17 in SHARED_REQUESTS.md (tower B
  and transept gable over the south aisle).

## Open creator decisions

Board width (8x8 for the ritual vs the target's 5-wide strip; every judge marks it down); a visible moon disc in the
upper-left cloud break (judges ask; the key light stays fixed by the interior); generated or purchased props.
