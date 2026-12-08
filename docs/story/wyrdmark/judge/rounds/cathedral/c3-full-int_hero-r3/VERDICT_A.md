# VERDICT A: FULL-int_hero, round 3

Images viewed: target.jpg, ref1_cathedral-a-12.jpg, ref2_cathedral-b-30.jpg, ref3_cathedral-b-52.jpg, current_full.jpg, current_board.jpg, current_altar.jpg, current_pier.jpg, previous_full.jpg, previous_verdict.txt. All pixel regions are in the 1920x1080 frame unless a close-up is named.

Overall: a moderate step forward from round 2. The piers are now slender shaft clusters with no mid-height ring and smaller round bases, and they read from floor to near the top of the frame (left foreground pier x 0-200, y 70-950; right foreground pier x 1660-1900, y 20-950; nave piers x 400-560, y 190-750 and x 1510-1600, y 190-780). The east end now has visible vault ribs (x 940-1350, y 0-110) and blind traceried panels flanking the rose (x 960-1040 and x 1270-1345, y 90-370). The triforium arcades are readable again (x 680-960, y 0-230; x 1370-1480, y 0-230). The foreground now has a narrower central stair between newels, a multi-tier left balustrade, a right diagonal balustrade and a bottom rail, and a lit crypt arch is visible below the board (x 1120-1310, y 950-1020). The red pews in the left aisle, the candle on the board post and the orange stand on the right are gone. Still unresolved: the board is 8 tiles wide, the floor collapse is a solid dark mass rather than a hole, the outer vaults and right aisle are black, the projected tracery is still a decal, and almost every prop and surface is still a primitive with a generic texture. The rubble from round 2 has disappeared from view (regression in details).

## COMPOSITION (1.9 / 3)

Fixed since round 2: pier proportions (no mid ring, smaller bases, full-height shafts); foreground piers now fill their target zones; the east end has ribs and a recessed rose; the triforium is visible; the stair is narrower (x 590-880, y 900-1080, about 7 steps) between newels at x 430-530 and x 880-940; a bottom rail exists (x 960-1340, y 1020-1080); a right diagonal balustrade exists (x 1480-1570, y 790-960); a crypt arch shows under the board.

Remaining gaps:
1. **Board still 8 tiles wide.** Near row at y 870 spans x 640-1340 (about 8 tiles of about 85 px); far row at y 585 spans x 1000-1270 with about 8 tiles. Target: about 5 tiles across (near x 560-1340 at y 880; far x 990-1200 at y 572), about 12 long. Rebuild with 5 columns of larger tiles and extend the near-left corner from x 640 to x 560.
2. **Floor collapse still a solid block (x 960-1340, y 880-1020).** Only a small lit arch at the bottom (x 1120-1310, y 950-1020) hints at the crypt. Target: open hole at x 1000-1450, y 830-1080 with jagged slab edges, broken slabs at x 1090-1170, y 740-800, crypt arches and a column at x 1010-1400, y 900-1080, debris spilling over the right lip x 1340-1450, y 830-900. Remove the dark mass, cut the hole into the board's near-right section, and model the fractured edges.
3. **Left pit not matching.** Target has a square sunken pit with its own balustrade (x 150-520, y 780-900) and a visible pit floor. Render has stacked parallel balustrades (x 180-640, y 750-1080) that read as terraced rails with no pit void. Model the pit as a recess with a dark interior and one balustrade around three sides.
4. **Right foreground mass unreadable (x 1340-1660, y 790-1080).** The target's right diagonal balustrade (x 1450-1660, y 790-1080) has a heavy coping and the landing beyond (x 1500-1920, y 850-1080) with flagstones and rubble. In the render this is a near-black area with a thin rail.
5. **Bottom-left landing (target x 0-450, y 980-1080, large flagstones)** is still balusters and coping in the render.
6. **Outer vaults missing (x 0-400, y 0-200; x 1480-1920, y 0-200).** The target shows aisle vault webs and arches (x 100-520, y 0-250; x 1500-1800, y 0-250). Render: black.
7. **Arcade arches between piers** not legible: target x 520-700, y 100-320 and x 720-860, y 170-330 show moulded pointed arches; render shows only dark verticals.
8. **Reredos still a low band of niches** (x 970-1340, y 420-510). Target: x 1040-1330, y 330-510, with a tall central gabled canopy up to y 330 and pinnacled flanks.
9. **Chancel steps** still a wide flight (x 1000-1270, y 545-580). Target 3-4 shallow steps x 1030-1220, y 538-568.
10. **Chandeliers unchanged and wrong.** Render rings at about (490,425), (725,380), (850,415), (920,395), (1000,400), (1310,385), (1440,420) and an oversized ring at x 1505-1765, y 290-360. Target: 5-6 small crowns on long chains at (655,280), (735,350), (900,375), (1340,375), (1475,300). Reduce count, scale down the right one by about 3x, raise and place on chains.
11. **Aisle windows.** Left window x 200-360, y 230-550 is dim and smaller than the target's bright four-light window (x 205-355, y 175-545). Right window (target x 1660-1730, y 240-530) is a dark slot at x 1650-1700, y 350-510.
12. **Side tombs and shrines** (target x 290-400, y 490-650; x 540-600, y 440-600; x 1640-1700, y 480-620) still missing; only plain boxes at x 360-420, y 690-720.
13. **Pew blocks.** Left block reads as dark rows x 640-970, y 560-760; target starts at x 400 with the nearest pews at x 400-650, y 690-760. Right block x 1290-1500 is a dark mass; target x 1150-1440 with broken pews.
14. **Statues.** Left plinth statue (target 775,525) and right plinth statue (target 1455,575) still missing; render has small dark figures at (860,560) and (1360,570).

## LIGHTING (1.6 / 3)

Better than round 2: piers are now lit warm up most of their height; triforium arcades catch candle light; east wall now has some modelling (darker panels around the rose); black tiles reflect the rose and candles.

Gaps:
1. **Remaining crushed blacks:** x 0-400, y 0-200; x 1480-1920, y 0-200; right aisle x 1600-1700, y 300-800; right foreground x 1340-1660, y 790-1080; under-board mass x 960-1340, y 880-1020; pew blocks (x 640-970, y 560-760; x 1290-1500, y 560-800) read as flat black. Add low cool fill from the rose and clerestory and warm bounce from the candle field so these hold 5-10% luminance.
2. **Pier lighting is uniform and flat-warm.** All piers glow the same tan-orange from base to top (e.g. x 1660-1900, y 20-950), with no falloff with height or distance from candles; reads as an ambient warm tint rather than candle pools. Make pier lighting fall off upward and between sources, as in ref3, where piers go dark above the candle racks.
3. **Light shaft unchanged:** single hard-edged wedge (x 1040-1250, y 300-560) that stops at the chancel. Soften edges, break into tracery beams, carry to the board, add dust motes.
4. **Projected tracery is still a decal** (current_board.jpg x 560-1620, y 360-930): brown line loops on every tile, including black tiles, with no brightness pool. Replace with a cool light pool falling off with distance, tracery as soft shadow gaps, tinted with glass colour.
5. **Too little nave haze.** Distant piers (x 680-960, x 1290-1460) are as contrasty as near ones. Add height fog that scatters around chandeliers and candle clusters (ref1, ref3).
6. **Candle flames** are white capsules with round halos (current_altar.jpg x 1250-1265, y 350-415; x 1680-1820, y 640-720; current_pier.jpg x 770-790, y 270-320; x 1250-1265, y 340-395). Use teardrop flame sprites with hot core and orange rim; reduce halo size.
7. **Uniform candle colour/intensity.** All practicals are the same pale yellow; refs are deep amber with varied intensity and visible pools on floor.
8. **Over-bright areas.** Near white tiles x 1040-1340, y 830-920 near clipping; the cream balustrade (x 0-640, y 750-1080) and stair treads (x 590-880, y 900-1080) are brighter than anything except the rose, pulling the eye to the foreground. Darken the near foreground or grade it down.
9. **Aisle windows give no moonlight shaft or floor patch.**
10. **Altar** in full frame (x 1080-1200, y 495-540) is still a dark box with no rim light.
11. **No contact shadows/AO** under pews, plinths and statues.

## MATERIALS (1.05 / 3)

1. **Pier stone (current_pier.jpg)**: still a blurry orange-brown mottled texture on smooth cylinders (x 800-1240, y 0-1000); no drum joints, chips or cracks. The new round torus base (x 760-1250, y 880-1080) is plain. No capitals visible. Use coursed cool-grey limestone with joints, spalls and moulded capitals/bases.
2. **Wall ashlar** (current_pier.jpg x 1210-1900, y 300-1000; current_full.jpg x 140-420, y 560-760): one tiled block texture with painted joints, no relief variation. Add normal/parallax detail, size variation, damp streaks and soot above candles.
3. **Stair and balustrade** (x 0-940, y 750-1080): smooth clean cream stone, balusters are pristine lathe shapes. Target: weathered dark grey stone with chips and dirt.
4. **Board marble (current_board.jpg)**: white tiles have faint grey veining; black tiles have gloss but no white veining; tiles are thick clean box slabs with sharp edges (x 290-480, y 570-690; x 630-870, y 780-970) and the board sits proud of the floor. Target: veined polished marble with cracks, flush with the floor.
5. **Pews**: dark boxes with saturated red edges (current_board.jpg x 1450-1900, y 540-930; x 470-560, y 360-400). Target: worn brown oak with carved ends.
6. **Sconces, stands, candelabra**: flat orange (current_pier.jpg x 825-840, y 330-430; x 1190-1200, y 400-500; current_altar.jpg x 170-230, y 690-880; x 1690-1830, y 700-1010). Make dark wrought iron or aged brass.
7. **Chandeliers**: thin orange hoops with pennants (current_board.jpg x 1390-1920, y 0-110; current_full.jpg x 1505-1765, y 290-370). Target: black wrought-iron crowns with scrolls and drip pans.
8. **Stained glass**: regular pixel grid (current_altar.jpg x 370-460, y 230-590; current_pier.jpg x 1180-1320, y 30-550; current_full.jpg x 200-360, y 230-550). Needs leaded panels and stone tracery.
9. **Rose window**: flat image with thin line tracery (x 1080-1230, y 175-330). Model tracery as geometry with depth.
10. **Altar (current_altar.jpg)**: veined black marble reads, but the glyph is flat white bars (x 575-1290, y 560-810) without inlay depth; the top moulding is a simple bevel.
11. **Reredos (current_altar.jpg x 540-1920, y 100-700)**: flat wall with shallow arched niches and thin line gables. Target: deep carved canopies, crockets, figures.
12. **Statues**: frosted white bases (current_altar.jpg x 230-400, y 690-710; current_pier.jpg x 490-730, y 840-860; x 0-165, y 845-860) and a noisy metallic surface. Use matte weathered stone.
13. **Floor around the board**: near-black with faint grid (current_full.jpg x 1290-1660, y 780-1000; current_altar.jpg x 1450-1900, y 820-1000). Target: worn grey flagstones with cracks and dust.

## DETAILS (0.28 / 1)

Present: piers with clusters, triforium arcade, east-end ribs and blind tracery, stair, balustrades, bottom rail, crypt arch, cracked cantilevered tile, statues, sconces, many candles, pews, altar glyph, chancel balustrades, chandeliers, shaft.

Missing or wrong versus the target:
1. Open floor collapse with fractured slab edges and visible crypt column.
2. Rubble and fallen masonry: x 200-430, y 660-760; x 590-700, y 570-640; x 1440-1720, y 700-900; fallen block on pew x 1560-1700, y 720-790. The round-2 rubble near x 1430-1600, y 880-970 is no longer visible (regression).
3. Broken and tilted pews (target x 1150-1440, y 740-830; fallen pew x 1480-1700, y 700-860).
4. Cracks and spalls on piers (target x 60-110, y 400-480; x 430-470, y 390-440; x 1560-1620, y 400-470; x 1770-1850, y 280-400).
5. Aisle vault ribs and bosses; clerestory lancets either side of the rose; moulded arcade arches.
6. Wrought-iron chandelier design and chains.
7. Gabled wall tombs and shrines; floor candelabrum at x 215-240, y 620-690.
8. Carved reredos with central canopy and pinnacles.
9. Window tracery in the aisle windows and rose.
10. Moulded capitals on the piers.
11. Flagstone floor, dust, debris scatter.
12. Set dressing density still below the video frames (tiered iron candle racks, carved surfaces everywhere).
13. Elements not in the target: candles on balustrade newels (x 320-350, y 795-830; x 380-420, y 1035-1075; x 500-540, y 1035-1075; x 815-860, y 1035-1075).

```
COMPOSITION: 1.9
LIGHTING: 1.6
MATERIALS: 1.05
DETAILS: 0.28
TOTAL: 4.83
TOP_5_FIXES: (1) Open the floor collapse: remove the dark mass at x 960-1340 y 880-1020, cut a jagged hole at x 1000-1450 y 830-1080 with crypt arches and column lit below and debris on the lip, and rebuild the board at 5 large tiles wide (near edge x 560-1340), flush with the floor, with veined black marble and fractured edges. (2) Fix lighting values: lift the remaining black zones (outer vaults x 0-400 and x 1480-1920 y 0-200, right aisle, right foreground x 1340-1660 y 790-1080, pew blocks) with cool rose/clerestory fill, make pier light fall off upward instead of a uniform warm glow, grade down the over-bright cream foreground and near white tiles, add nave haze, and replace the tracery decal with a soft coloured light pool plus a broken, soft-edged shaft reaching the board. (3) Replace primitive props: 5-6 small wrought-iron chandeliers on chains at target positions (shrink the right ring by about 3x), iron/brass sconces and stands instead of flat orange, teardrop amber flames, leaded traceried glass instead of the pixel grid, oak pews without red, matte stone statues, and remove candles from the balustrade newels. (4) Re-texture stone: coursed cool-grey limestone with joints, cracks and spalls on piers and walls, moulded capitals, weathered grey stair and balustrade, worn flagstone floor. (5) Add the missing architecture and dressing: aisle vaults and moulded arcade arches, left sunken pit with balustrade, carved reredos with central canopy, gabled wall tombs, aisle statues on plinths, plus rubble, fallen blocks and broken pews in the right aisle.
```
