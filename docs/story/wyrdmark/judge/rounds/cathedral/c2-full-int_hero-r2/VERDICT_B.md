# VERDICT B: FULL-int_hero, round 2

Images viewed: target.jpg, ref1_cathedral-a-12.jpg, ref2_cathedral-b-30.jpg, ref3_cathedral-b-52.jpg, current_full.jpg, current_board.jpg, current_altar.jpg, current_pier.jpg, previous_full.jpg, previous_verdict.txt. All pixel regions are in the 1920x1080 frame unless a close-up is named.

Overall: real progress on layout. The camera axis is now correct (rose centre about x 1155, y 255, against x 1170 in the target), a central descending stair and a left balustrade now fill the foreground, a cantilevered cracked white tile appears at the near right of the board, and the black tiles now pick up some reflections. But the upper half of the frame got darker and less readable than last round (the arcades, triforium and vault on both sides are now almost pure black), the board is still 7 to 8 tiles wide, the collapsed floor and crypt are still missing (replaced by a solid dark block), the east end is still a flat brick wall with a hole, and nearly every prop and surface is still a primitive with a generic texture. Net: composition up a little, lighting down a little, materials and details about the same.

## COMPOSITION (1.7 / 3)

Fixed since round 1: the axis offset (rose and altar now at about x 1155 and x 1140); a central stair now descends from the viewer (x 430-960, y 890-1080); a left balustrade with newel posts runs diagonally (x 0-560, y 820-1080); the left foreground pier is now present and lit (x 0-170, y 380-900); the stray bottom-left statue and bottom-right figure are gone; the board is narrower at its near edge.

Remaining gaps:
1. **Collapsed floor and crypt still missing (x 960-1450, y 880-1080).** The render has a solid dark rectangular mass under the near right of the board. The target has a hole through the floor at x 1000-1450, y 830-1080 with crypt arches and a column (x 1010-1400, y 900-1080) visible below, broken slabs at x 1090-1170, y 740-800, and debris tumbling down the right lip (x 1340-1450, y 830-900). Cut the hole, model the jagged slab edge, and build the lower arcade inside it with faint light so it reads.
2. **Board tile count still wrong.** Near row (y 870) spans x 670-1340 with about 7 tiles; the far row (y 585) spans x 1000-1270 with about 8 tiles. The target is about 5 tiles across (near edge x 560-1340 at y 880, far x 990-1200 at y 572) and about 12 long. Go to 5 columns of larger tiles. The board's near left corner also stops at x 640 while the target's runs to x 560; the board's far end at y 580 is about 10 px lower than the target.
3. **Foreground does not match the target's shape.** (a) The stair in the target is about 7 deep worn stone steps in a narrower flight (x 420-880, y 880-1080) between two heavy newels at x 520-560 and x 860-900, coming down from the landing; the render's stair is a wider ramp of 12+ thin plank-like treads that read as one sloped surface. (b) The square sunken pit with its own balustrade on the left (target x 150-520, y 780-900) is missing; the render has only the diagonal rail. (c) The target's right-hand diagonal balustrade (x 1450-1660, y 790-1080) with balusters and a heavy coping is missing; the render shows only a thin dark rail at x 1365-1420, y 860-1080. (d) The foreground rail across the bottom (target x 900-1500, y 980-1080) is absent. (e) The bottom-left landing floor (target x 0-450, y 980-1080, large flagstones) is a baluster row in the render.
4. **East end still the wrong form (x 960-1350, y 0-380).** One giant plain pointed arch frames a flat brick wall with a round hole. The target has a rib-vaulted choir (ribs converging at x 1000-1350, y 0-180), a rose set in a moulded recess, and clerestory lancets either side. Rebuild with ribs, wall shafts, and the moulded rose surround.
5. **Nave vault and aisle vaults invisible (x 0-1920, y 0-200).** The top quarter of the frame is black apart from the east wall. The target's vault webs and ribs, plus aisle vaults at x 100-520, y 0-250, need to exist and read.
6. **Pier proportions still wrong.** Piers remain squat bundles of 4-6 fat cylinders with a mid-height ring and huge octagonal plinths (x 400-575, y 690-790; x 1490-1640, y 690-790; x 1620-1880, y 840-1000). The target's piers are slender 8-12-shaft clusters with no ring and modest bases (e.g. x 400-530, y 240-680). The right foreground pier should fill x 1700-1920, y 0-900 and the left x 0-180, y 0-800; in the render they sit lower and stop in darkness about y 380.
7. **Arcade, triforium and clerestory unreadable.** Target arcade arches (x 520-700, y 100-320; x 720-860, y 170-330), triforium balustrades with candles (x 700-1000, y 50-260; x 1380-1500, y 60-250). Render: only faint shapes at x 700-960, y 0-300 and nothing on the right above y 300. This regressed from round 1, where these storeys were at least visible.
8. **Reredos is a low band of uniform niches** (x 970-1340, y 420-510) with no tall central gabled canopy. Target reredos x 1040-1330, y 330-510, with a central canopy peaking near y 330 and pinnacled flanks.
9. **Chancel steps still a wide flight** (x 1000-1270, y 545-580, about 7 steps). Target: 3-4 shallow steps (x 1030-1220, y 538-568) with short flanking balustrades (x 940-1040 and 1225-1330, y 515-560). The flanking balustrades are present but small and low.
10. **Chandeliers.** Render: thin rings at about (490,425), (725,380), (850,415), (920,395), (1000,400), (1310,385), (1440,420), and a huge one at (1630,330) spanning x 1505-1765. Target: 5-6 small iron crowns on long chains at (655,280), (735,350), (900,375), (1340,375), (1475,300). Too many, and the right one is about 3x too wide and too close to camera.
11. **Left aisle window** now visible but smaller and lower (x 200-360, y 230-550, dim) than the target's bright four-light window (x 205-355, y 175-545). The right aisle window (target x 1660-1730, y 240-530) is a dark slot.
12. **Side tombs and shrines missing**: target gabled wall tomb x 290-400, y 490-650; niches x 540-600, y 440-600 and x 1640-1700, y 480-620. Render: plain low boxes at x 360-420, y 690-720.
13. **Pew blocks.** Left block reads only as dark rows (x 640-980, y 560-770) plus a separate cluster of red pews (x 380-590, y 800-870) out in the aisle where the target has none. The target's left block runs x 400-990 tight to the board, with the nearest pews at x 400-650, y 690-760. Right block (x 1290-1530) is a dark mass; target x 1150-1440.
14. **Statue placement.** Target statues: left on plinth at (775,525), right on plinth at (1455,575), and flanking the altar at (965,470) and (1280,465). Render: small dark figures at (860,560) and (1360,560) plus several in reredos niches. The left and right aisle statues on tall plinths are missing.

## LIGHTING (1.5 / 3)

Better than round 1: the black tiles now carry specular reflections (current_board.jpg: candle reflections at x 1400-1440, y 230-250 and x 1700-1780, y 280-300; rose highlight on full frame at x 1150-1240, y 780-880); the left aisle wall and the left foreground pier read under candle pools; some haze sits in the chancel.

Gaps:
1. **Crushed blacks got worse.** About half the frame is near-black: x 0-700, y 0-400 (left arcade, triforium, aisle vault); x 1360-1920, y 0-300 (right arcade and vault); upper halves of every pier (e.g. x 1500-1640, y 300-560; x 1640-1880, y 0-380); the right aisle x 1640-1920, y 380-850; the block under the board x 960-1360, y 900-1080; the right foreground x 1380-1640, y 850-1080. The video frames are dark but every plane holds a value. Add cool low fill from the clerestory and rose and a warm bounce from the candle field so ribs, shafts and arcades sit at about 5-10% luminance.
2. **East wall is flat and evenly lit** (x 970-1340, y 0-380): a uniform grey-blue wash showing the brick texture tiled at large scale, brighter than the rest of the nave. It should fall into deep shadow around the glowing rose (as in ref2).
3. **The light shaft is a single hard-edged wedge** (x 1040-1250, y 300-560) and stops at the chancel. Give it soft edges, broken beams from the tracery, and carry it down onto the board where the projected pattern lands; add dust motes.
4. **Projected tracery on the board reads as a decal.** In current_board.jpg it is brown/grey line work painted on every tile (x 700-1550, y 360-930), including over the black tiles, with no change in brightness inside vs outside the projection. It should be a pool of cool light with the tracery as soft-edged shadow gaps, tinted with glass colour, falling off with distance.
5. **Not enough haze in the nave.** Distant piers (x 680-960, x 1290-1460) are as contrasty as near ones. Add height fog with scattering around chandeliers and candle clusters, as in ref1 and ref3.
6. **Candle flames are still white capsules with a round halo** (current_altar.jpg x 1250-1265, y 350-415; x 1680-1820, y 640-720; current_pier.jpg x 730-745, y 250-300; x 1300-1310, y 325-380). Use teardrop flame sprites with hot core and orange rim; shorten bloom.
7. **Candle colour and intensity uniform.** Every practical has the same pale yellow; the refs are deep amber-gold with varied intensity. Chandeliers throw no visible light pool on piers or floor.
8. **Aisle windows give no moonlight.** The left window (x 200-360, y 230-550) is a dim pixel grid with no shaft and no floor patch; the right window gives nothing.
9. **Altar barely reads in the full frame** (x 1080-1200, y 495-540): a dark box against the reredos. The close-up shows veining and a top rim highlight, but the full frame needs rim light from the shaft and candle spill on the front face.
10. **Over-bright patches.** White tiles at the near edge (x 1040-1340, y 830-920) and the lit stair treads are close to clipping, while the area around them is black; contrast is extreme rather than graded.
11. **No contact shadows or AO** under pews, plinths, statues and rubble (e.g. rubble at x 1430-1600, y 880-970 floats).

## MATERIALS (1.05 / 3)

1. **Pier stone (current_pier.jpg).** Still a blurry orange-brown mottled texture wrapped on smooth cylinders; no coursing or drum joints, no chips, no carved capitals (just a torus ring at x 770-1250, y 70-160), plinth is a plain box (x 600-1420, y 740-1040). Target: coursed cool-grey limestone with joints, cracks, spalls and moulded capitals. Replace the material and add damage geometry.
2. **Wall ashlar** (current_pier.jpg x 1260-1900, y 280-1000; current_full.jpg x 140-420, y 560-760): one block texture tiled at one scale, painted joints, no relief, same pattern on the east wall at giant scale. Add normal/parallax, vary block size, add damp streaks, soot above candles, string courses.
3. **Stair treads (x 430-960, y 890-1080)** look like brown wooden planks with a soft gradient, not worn stone steps. Use the same grey stone as the landing with chipped nosings, worn centres and dust.
4. **Board marble (current_board.jpg).** White tiles have faint grey veining; black tiles now have some gloss but still no veining. Edges are clean thick box slabs with sharp corners (x 290-480, y 570-690; x 630-870, y 780-970), and the board floats above the stone floor as a raised platform. Target: polished marble with white veins in the black, grey veins in the white, cracks, and tiles flush with the floor. The one cracked cantilevered tile (current_full.jpg x 1240-1340, y 850-920) is a good start but the crack is a single straight line.
5. **Pews** still near-black boxes with saturated red faces (current_full.jpg x 380-590, y 800-870; current_board.jpg x 130-340, y 430-560 and x 1450-1900, y 540-930). Target: worn brown oak with carved ends and grain.
6. **Sconces, stands, candelabra** are flat untextured orange (current_pier.jpg x 790-805, y 315-410; x 1232-1248, y 385-490; current_altar.jpg x 170-230, y 690-880; x 1690-1830, y 700-1010). Make them dark wrought iron or aged brass with proper metallic response.
7. **Chandeliers** are thin orange hoops with tiny pennant shapes (current_board.jpg x 1390-1920, y 20-110; current_full.jpg x 1505-1765, y 290-370). Target: black wrought-iron crowns with scrolls, drip pans and chains.
8. **Stained glass** is still a regular pixel grid of squares (current_altar.jpg x 370-460, y 240-590; current_pier.jpg x 1240-1320, y 200-540; current_full.jpg x 200-360, y 230-550). Needs leaded panels and stone tracery.
9. **Rose window**: flat image, thin line tracery, plain ring surround (x 1080-1230, y 180-330). Model the tracery as geometry with depth.
10. **Altar (current_altar.jpg)**: black marble with veining reads now, but the glyph is still flat white bars (x 575-1290, y 560-810) with no inlay border or incision depth; the slab's top moulding is a simple bevel.
11. **Reredos (current_altar.jpg x 540-1920, y 100-560)**: flat wall, shallow arched niches, thin triangular line gables with pyramid finials. Target: deeply carved canopies, crockets, figures, warm stone/gilt. Rebuild.
12. **Statues**: white frosted patches on bases (current_altar.jpg x 230-400, y 690-710; x 1850-1920, y 685-710) and a noisy chrome-like surface (current_pier.jpg x 495-660, y 550-860: bright silver-white, unlike stone). Use a matte weathered stone.
13. **Floor around the board** is near-black with faint grid (current_altar.jpg x 1200-1900, y 830-1000; current_full.jpg x 1290-1620, y 780-1000). Target: large worn grey flagstones with cracks and dust.
14. **Balustrade (x 0-560, y 820-1080)**: balusters are smooth cream lathe shapes with no wear; coping and newels are clean cream boxes. Target balustrade is weathered dark grey stone with chips.

## DETAILS (0.25 / 1)

Present: stair, left balustrade, cracked cantilevered tile, a few rubble blocks (x 1430-1600, y 880-970), statues, sconces, many candles, pews, altar with glyph, chancel balustrades, ring chandeliers, shaft.

Missing or wrong versus the target:
1. Collapsed floor, crypt arches and column, broken slabs.
2. Left sunken pit and its balustrade; right diagonal balustrade; foreground rail along the bottom edge.
3. Rubble and fallen masonry: x 200-430, y 660-760; x 590-700, y 570-640; x 1440-1720, y 700-900; the large fallen block on a pew at x 1560-1700, y 720-790.
4. Broken and tilted pews (target right block rows x 1150-1440, y 740-830; fallen pew x 1480-1700, y 700-860).
5. Cracks and spalled chunks on piers (target x 60-110, y 400-480; x 430-470, y 390-440; x 1560-1620, y 400-470; x 1770-1850, y 280-400).
6. Vault ribs and bosses; clerestory windows; triforium arcade with balustrade and candles.
7. Wrought-iron chandelier design and chains.
8. Gabled wall tombs/shrines (x 290-400, y 490-650; x 540-600, y 440-600; x 1640-1700, y 480-620); floor candelabrum at x 215-240, y 620-690.
9. Carved reredos with central canopy, pinnacles and figures.
10. Window tracery in aisle windows and the rose.
11. Moulded capitals and base mouldings on the piers.
12. Flagstone floor, dust, debris scatter.
13. Set-dressing density is still below the video frames, which show hundreds of small flames on tiered ironwork stands and carved surfaces everywhere.
14. Elements not in the target: candles on the balustrade newels (x 320-560, y 800-900; x 380-430, y 1000-1080; x 890-950, y 1010-1080); candle on the board edge post (x 940-975, y 825-900); a tall orange candle stand at x 1405-1430, y 840-920; red pews in the left aisle (x 380-590, y 800-870).

```
COMPOSITION: 1.7
LIGHTING: 1.5
MATERIALS: 1.05
DETAILS: 0.25
TOTAL: 4.5
TOP_5_FIXES: (1) Lift the crushed blacks that regressed this round: add cool clerestory/rose fill and warm candle bounce so the vault, arcades, triforium, upper piers, right aisle and foreground (x 0-700 y 0-400; x 1360-1920 y 0-850; x 960-1640 y 850-1080) read at 5-10% luminance, darken the flat grey east wall around the rose, add nave-wide haze, and turn the projected tracery into a soft coloured light pool instead of lines painted on every tile. (2) Finish the foreground: cut the collapsed hole at x 1000-1450 y 830-1080 with crypt arches below instead of the solid dark block, add the left sunken pit with balustrade, the right diagonal balustrade and the bottom rail, rebuild the stair as about 7 deep stone steps between heavy newels, and remove the candles on newels and board posts. (3) Rebuild the upper architecture: rib vaults over nave, aisles and choir, moulded arcade arches, triforium with balustrade and candles, clerestory lancets, rose in a moulded recess; slim the piers into 8-12-shaft clusters with no mid ring and smaller bases. (4) Fix the board: 5 large tiles wide instead of 7-8, flush with the floor, veined polished marble on the black tiles, fractured edges. (5) Replace primitive props and textures: wrought-iron chandeliers on chains (5-6, smaller, at target positions), iron sconces and stands instead of flat orange, leaded traceried glass instead of the pixel grid, coursed grey stone with joints and damage, grey stone stairs and balustrade, brown oak pews without red, carved reredos with central canopy, matte stone statues, plus rubble, broken pews and wall tombs.
```
