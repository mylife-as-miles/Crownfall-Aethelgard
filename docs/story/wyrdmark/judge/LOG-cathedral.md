# Wyrdmark judge log (cathedral agent)

Every judgement: id, camera, what changed (never shown to a judge), the X/Y mapping, the verdict, kept or reverted.
Full rounds: both judges' scores and lists; the LOWER total counts.

| id | kind | camera | what changed / what was judged | mapping | verdict | kept? |
|---|---|---|---|---|---|---|
| FULL-int_hero-r1 | FULL | int_hero (+ close-ups int_pier, int_altar, int_board) | First full round (M1 baseline) of the rose-window nave at night: blockout geometry, first night bake (72 spp), moon key through the east rose with shafts, candles, KTX2 textures. Commit after 6f8be1e. Render shots/m1/int_hero_r1.jpg | n/a | pending (lead runs two judges) | baseline |

Backfilled 17 Nov 2026 by the new orchestrator from the verdict files, `judge/maps/` and `history/HANDOVER-2026-11-17-environment.md` (the previous session did not log these rows). The frames of these rounds stayed on the previous machine; only REQUEST and VERDICT files exist.

| id | kind | camera | what changed | mapping | verdict | kept? |
|---|---|---|---|---|---|---|
| c2-ab-1-camera | AB | int_hero | fitted int_hero camera (lens shift), larger rose | maps/c2-ab-1-camera.json (X=after) | WINNER X = after, medium. Worse in winner: X crushes more of the frame to black: the top-left vaulting, the left stained-glass window and the upper arcade are much darker than in Y or the target. X also  | kept |
| c2-ab-2-fore | AB | int_hero | lit foreground (west landing, stair, well) | maps/c2-ab-2-fore.json (X=after) | WINNER X = after, high. Worse in winner: X's foreground stairs and stone floor look a little flat and evenly lit compared with the target's textured, worn stone. | kept |
| c2-ab-3-look | AB | int_hero | nave haze, shaped flames, de-blown rose, smaller bloom | maps/c2-ab-3-look.json (X=after) | WINNER X = after, low. Worse in winner: X is flatter and warmer overall: its candles barely glow, the haze is uniform, it has less cool moon/warm practical contrast, and it is less nocturnal than Y in | kept |
| c2-ab-4-refl | AB | int_hero | floor reflection (planar mirror) | maps/c2-ab-4-refl.json (X=before) | WINNER Y = after, medium. Worse in winner: Faint sparkly speckle or noise on the stone floor beside the pews (left and right aisles), seen most clearly in the close board view. | kept |
| c2-ab-5-mirror | AB | int_hero | cheaper floor mirror v1 | maps/c2-ab-5-mirror.json (X=after) | WINNER Y = before, medium. Worse in winner: Some fine glittery speckles show up on the stone floor beside the left pews and in the right aisle. They may be reflection noise or sparkle. | LOST, reverted |
| c2-ab-6-night | AB | int_hero | cathedral night contrast pass | maps/c2-ab-6-night.json (X=after) | WINNER Y = before, medium. Worse in winner: Slightly lower contrast and a touch more warm haze/lifted blacks (most visible on the altar close-up wall), so it is a little less punchy than X. | LOST, reverted |
| c2-ab-7-mirror2 | AB | int_hero | mirror culls meshes it cannot show | maps/c2-ab-7-mirror2.json (X=before) | WINNER TIE = TIE, medium. Worse in winner: none | kept (tie) |
| c2-ab-8-glow | AB | int_hero | flame glow halos (glow cards only) | maps/c2-ab-8-glow.json (X=before) | WINNER Y = after, medium. Worse in winner: Halos are a bit uniform and sprite-like on the distant small candles, and they add little real light to the surrounding stone. | kept |
| c2-full-int_hero-r2 | FULL | int_hero | full round | n/a | A 4.87 (1.7/1.75/1.15/0.27), B 4.5 (1.7/1.5/1.05/0.25). ROUND SCORE 4.5 | round |
| c3-ab-1-arch | AB | int_hero | flag arch: twelve-shaft piers, moulded arcades, ribs, triforium candles, rose in a stepped recess | maps/c3-ab-1-arch.json (X=before) | WINNER Y = after, medium. Worse in winner: In the full view, the near piers at the left and right edges crowd the frame more. A small purple/orange glowing speck at left mid-ground (around x=600, y=628)  | kept |
| c3-ab-2-front | AB | int_hero | flag front: worn steps, crypt hole, pit, rails, light in the hole | maps/c3-ab-2-front.json (X=after) | WINNER X = after, medium. Worse in winner: X has less scattered rubble and fewer fallen pews than the target's ruined look; Y suggests that ruin a little better. | kept |
| c3-full-int_hero-r3 | FULL | int_hero | full round | n/a | A 4.83 (1.9/1.6/1.05/0.28), B 4.82 (1.9/1.55/1.1/0.27). ROUND SCORE 4.82 | round |
| c4-ab-1-stone | AB | int_hero (+int_pier c1, int_altar c2) | flag `stone`: coursed cool-grey limestone (lime.ts), cracks/spalls/soot, sconce light pools on vertical stone, darker east wall. Rebuilt on this machine from one commit (a7732b7), both zones | maps/c4-ab-1-stone.json (X=after) | WINNER Y = before, medium. Worse in winner (the default): warmer olive/sepia cast and lower contrast, the shaft stands out less; pier drum joints and cracks invisible, piers read as single blotchy shafts; sanctuary floor round the altar darker and flatter. Why the after lost: it crushes the upper nave, vault ribs, triforium and arcading round the rose to black, and its stone reads clean, pale and even | LOST (flag stays off; direction still wanted: redo with readable upper architecture) |
