# VERDICT A: FULL-int_hero, round 2

Images viewed: target.jpg, ref1_cathedral-a-12.jpg, ref2_cathedral-b-30.jpg, ref3_cathedral-b-52.jpg, current_full.jpg, current_board.jpg, current_altar.jpg, current_pier.jpg, previous_full.jpg, previous_verdict.txt. All pixel regions refer to the 1920x1080 frame unless a close-up is named.

## Overall

This is a real improvement on round 1, but not a large one. The camera axis is now correct: the rose sits at about (1157, 255) against the target's (1170, 255). A foreground now exists, with a central stair, a left diagonal balustrade, newel posts and a right rail. The bottom-left statue, bottom-right figure and floating candle are gone. A left foreground pier has been added. The faults that set the ceiling are unchanged:
- the upper architecture is still a flat brick box under one big arch, with no vault;
- the board still has far too many small tiles;
- the collapsed corner is a black block rather than a hole onto a crypt;
- the props are still primitives (ring chandeliers, flat orange stands, pixel-grid glass, red-edged pews);
- about a third of the frame is still crushed to black.

The video refs set a bar for density and richness of carved, warm, candle-lit surfaces that this render does not approach.

## COMPOSITION (1.7 / 3)

Fixed since round 1: the axis now lands at x ~1150-1160. The foreground stair (x 430-960, y 880-1080) and left balustrade (x 0-520, y 860-1060) exist. A left foreground pier (x 0-170, y 350-900) exists. The stray objects are removed.

Remaining gaps:
1. **Vault still missing (x 0-940 and x 1350-1920, y 0-300, all black).** The target's converging rib vault over the nave and choir (x 880-1420, y 0-180) and the aisle vaults (x 100-520, y 0-250) do not exist or do not read. Model the quadripartite rib vaults with transverse and diagonal ribs and bosses, springing from the pier shafts.
2. **East end is still one plain pointed arch framing a flat brick wall (x 940-1350, y 0-370).** Target: a rib-vaulted choir with stacked arcade, triforium and clerestory storeys, and the rose set in a deep moulded recess with wall shafts. There are faint lancet outlines at x 1000-1040 and x 1260-1310 (y 230-300), but they are only decals. Rebuild the east bay in 3D: a moulded rose surround, clerestory lancets either side, and wall shafts running down to the reredos.
3. **Chessboard tile count is still wrong.** At the near edge (y ~830, x 640-1340) the board is about 7 tiles wide, and at the far edge (y ~590, x 990-1270) about 9 small tiles. It also runs about 15 rows. The target is 5 columns of large tiles, about 12 rows. Rebuild with 5 columns: tile width about 155 px at the near edge, about 42 px at the far edge.
4. **Collapsed corner and crypt not built.** Target: a hole at x 1000-1450, y 830-1080, crypt arches and columns visible below it (x 1010-1400, y 900-1080), broken slabs at x 1090-1170, y 740-800. Render: a solid black box under the board's near edge (x 960-1340, y 880-1080) with thick slab tiles sitting on it. Only the split white tile at x 1240-1340, y 850-920 hints at the cantilevered piece. Cut the hole, model the fractured board edge and build a lit crypt arcade beneath.
5. **Left sunken pit missing.** The target's square pit with balustrade (x 150-520, y 780-900) does not exist; the render shows a diagonal balustrade running into the stair instead. The landing should be a flat gallery with the pit inset, and the stair should descend between newels at about x 360/530 and x 880/890.
6. **Right foreground balustrade wrong.** Target: a diagonal balustrade with balusters (x 1450-1660, y 800-1080) and a foreground rail across the bottom (x 900-1500, y 980-1080). Render: only a dark rail stub at x 1370-1420, y 860-1080 and a black mass. Build both rails and light them.
7. **Pier form still squat and fat.** Mid piers (x 400-570, x 1500-1640) and the right foreground pier (x 1640-1890, y 400-990) are 4-6 thick drums with a mid-height shaft ring, on large octagonal plinths (x 400-580, y 700-790; x 1620-1870, y 860-990). Target piers are slender clusters of 8-12 thin shafts rising unbroken to moulded capitals, on modest bases. Remove the shaft rings, thin the shafts, roughly halve the plinths, and add capitals at the arcade springing.
8. **Right foreground pier position.** Target fills x 1700-1920, y 0-900. Render: x 1640-1890, and black above y 380, so it reads as a short column rather than a wall-height mass. The left foreground pier in the target fills x 0-180, y 0-800. Render: lit only from y 350 down. Both must rise to the frame top and read.
9. **Arcade and triforium unreadable.** The target's moulded pointed arches (x 520-700, y 100-320; x 720-860, y 170-330) and the triforium balustrade with candles (x 700-1000, y 50-260; x 1380-1500, y 60-250) are dark lines or absent. The render shows a column of tiny lit windows at x 740-960, y 30-200 and nothing on the right. Build and light the triforium arcade.
10. **Aisle windows.** The left window (x 200-360, y 230-550) is about the right place and size but reads as a dark plain arch. The target's (x 205-355, y 175-545) is a bright 4-light traceried window rising higher. The right window (target x 1660-1730, y 240-530) is barely visible at x 1650-1700.
11. **Reredos still a low band of identical niches (x 975-1340, y 430-505).** Target: x 1040-1330, y 330-510, with a tall central gabled canopy reaching y 330 and pinnacled side bays. Add the central tower canopy and narrow the composition.
12. **Altar steps.** Render: about 6-7 full-width steps (x 990-1270, y 545-580). Target: 3-4 shallow steps (x 1030-1220, y 538-568) with short flanking balustrades (x 940-1040 and x 1225-1330, y 515-560). There is a balustrade stub at x 955-1010 but none on the right that reads.
13. **Chandeliers.** Render: 7+ thin rings at about (490,425), (725,380), (850,415), (985,400), (1340,380), (1435,420), and an oversized ring at x 1505-1770, y 290-360. Target: 5-6 small, tall wrought-iron crowns hanging low on long chains at about (655,280), (735,350), (900,375), (1340,375) and (1475,300). Match count, positions, diameter (about 60-90 px), and the hanging drop.
14. **Pew blocks.** The left block (x 380-980) spreads under the left pier and out to x 380. The target block hugs the board (x 400-990, with the near rows angled), and the right block runs x 1150-1440 immediately against the board. Render right block: x 1290-1530. Tighten both blocks to the board and use about 11 rows each, some broken or tilted.
15. **Statues.** The target places statues at (775,525) and (1455,575) on plinths beside the nave, plus (965,470) and (1280,465) flanking the altar. The render has figures at (860,565), (1340,540) and (1360,570), and none at (775,525) or (1455,575). Relocate them.
16. **Wall tombs and shrines missing.** Gabled wall tomb at x 290-400, y 490-650; niches at x 540-600, y 440-600 and x 1640-1700, y 480-620. Render: low plain boxes only (x 360-430, y 690-720).

## LIGHTING (1.75 / 3)

What works: the night key is clear. The cool rose window is the focal opening, a visible shaft runs x 1040-1260, y 290-560, the tracery projects onto the board, warm candle pools sit on the pier bases and walls, and there is some haze at the choir end. The foreground is now partly readable through warm candle-lit balusters. The black tiles show a little gloss, with candle reflections at board close-up x 1380-1460, y 230-300.

Gaps:
1. **Crushed blacks over about 35% of the frame:**
   - top-left x 0-940, y 0-400 (except a few dots);
   - top-right x 1350-1920, y 0-300;
   - upper halves of every pier (e.g. x 400-560, y 0-420; x 1640-1890, y 0-400);
   - bottom centre x 960-1340, y 900-1080;
   - bottom right x 1420-1650, y 850-1080;
   - the stair treads x 430-960, y 920-1080, which are very dark brown.

   Add cool moon fill or bounce from the clerestory and rose so vault ribs, pier shafts and arcade mouldings read at about 5-10% luminance. Put sconces and candles on the foreground landing and pit rail.
2. **East wall is still a flat, evenly lit grey-blue brick field (x 940-1350, y 0-370).** It has no falloff, so the tiled brick is fully exposed. Darken it into shadow around the rose (ref2 shows the rose glowing out of darkness) and keep only a soft halo.
3. **Projected tracery is still a decal.** Dark brown line drawing on the white tiles (x 900-1290, y 600-900; board close-up x 560-1560, y 360-920), crisp everywhere, untinted, and not falling off. Soften it with distance, tint it with the glass colours, and lower its contrast.
4. **Hot specular blob at (1190, 820)** on a white tile reads as a blown highlight rather than a reflection of the rose. Reduce the specular intensity and make it a soft streak along the shaft axis.
5. **Floor wetness still weak.** Only a few black tiles reflect. The stone floor around the board (x 160-640, y 600-800 and board close-up x 0-700, y 200-460) shows faint sparkle noise but no candle streaks. The video refs have long reflected streaks of candle light on the floor. Lower roughness on the floor stone and the black marble and enable planar/SSR reflections of the chandeliers and rose.
6. **Candle flames are still white capsules with round bloom** (altar close-up x 1680-1820, y 640-720; pier close-up x 730-745, y 255-300; full frame candles along the nave). Use teardrop flame sprites with an orange edge and a hot core, and tighten the bloom.
7. **Candle colour too yellow-white and uniform.** The wall pools (x 160-430, y 560-760; x 1840-1920, y 650-770) are same-intensity blobs. The video refs are deep amber-gold with strong variation. Deepen the colour temperature to about 1800-2200K and vary intensity. Let the chandeliers drop pools on the board and pews.
8. **Aisle windows give no moonlight.** The left window (x 200-360, y 230-550) shows dim blue squares with no glow, shaft or floor patch. Make it a secondary cool key with a faint shaft into the aisle.
9. **Altar still under-lit (x 1085-1205, y 495-540)**; only the glyph reads. Give it a rim from the shaft and candle spill on its top and front faces.
10. **Haze depth.** The mid piers (x 640-760, x 1300-1460) are as contrasty as the near ones. Add a distance/height fog gradient so far bays step back in value, with stronger scattering around the chandeliers.
11. **No readable contact shadows** under the pews, plinths, statues or newels. Add AO and practical-light shadowing.

## MATERIALS (1.15 / 3)

1. **Pier stone (current_pier.jpg).** Mottled brown noise wrapped around smooth cylinders, with no coursing, drum joints, chips or cracks. The capital is a plain torus (x 770-1250, y 70-150) and the plinth is a plain block (x 600-1430, y 740-1030). The target is cool grey coursed limestone with spalls, cracks and moulded capitals and bases. Replace it with a coursed stone material with normal/height detail, cool the albedo to grey, and add damage geometry.
2. **Wall ashlar** is one tiled block texture at one scale everywhere (pier close-up x 1260-1820, y 280-1000; altar close-up x 540-1900, y 100-560; east wall). The joints are painted rather than recessed and repeat visibly. Add parallax/normal relief, varied block sizes, damp streaks, soot above the candles and string-course mouldings.
3. **Stair treads read as brown planked wood** (board close-up x 0-560, y 600-1080; full frame x 430-960, y 880-1080). The target stair is worn grey stone with chipped nosings. Use grey stone with worn, rounded nosings.
4. **Board marble.** The white tiles are chalky with faint grey veins. The black tiles now have some veining and slight gloss, but most are near-flat black (board close-up x 560-1500, y 560-900). Tiles are thick slabs with clean box sides and bevels (board close-up x 630-870, y 780-960; x 1120-1340, y 750-930). The target marble is polished with strong white veins in the black and cracks running across the tiles. Thin the tiles flush to the floor, add crack decals, and boost black-marble vein contrast and gloss.
5. **Pews** are near-black boxes with saturated red edges (board close-up x 130-330, y 430-560 bright red; full frame x 380-590, y 800-870). The target is worn brown oak with carved ends. Remove the red, use an oak albedo with grain normals, and model the carved pew ends.
6. **Candle stands and sconces are flat orange-gold** (altar close-up x 170-240, y 690-880; x 1690-1830, y 650-1010; sconce plates on pier close-up x 790-805, y 315-410; x 1232-1248, y 385-490). They have no metallic response. Use dark wrought iron or aged brass with proper metal roughness.
7. **Chandeliers** are thin hoops on single wires (altar close-up x 515-680, y 210-290; board close-up x 1390-1920, y 20-110) with no tiers, scrollwork, drip pans or chain links. Remodel them as black iron crowns.
8. **Stained glass** is still a pixel grid of coloured squares (altar close-up x 370-465, y 230-590; pier close-up x 1240-1290, y 200-540). The altar close-up now shows a single mullion and a small head shape, but the panes are still squares. Use leaded figurative/geometric glass with stone tracery and translucent emissive response.
9. **Rose window** is a flat image with thin tracery lines and a plain ring surround (x 1080-1235, y 175-330). Model the tracery with depth and a moulded multi-order surround.
10. **Altar (altar close-up).** Black marble with gold veining is fine, but it is a plain box with a thin top lip. The glyph is flat white bars (x 575-1290, y 560-810) with no inlay depth. The target has a moulded top and base with the glyph in a bordered incised panel. Add the moulding and an inset, recessed glyph.
11. **Reredos (altar close-up x 540-1900, y 80-700)** is a flat wall with shallow niches and thin line gables with stub finials. The target is deeply carved warm stone with crockets, canopies and figures. It needs real geometry.
12. **Statue bases** still have white frosting patches (altar close-up x 300-400, y 695-710; x 1850-1920, y 680-710; pier close-up x 490-650, y 845-860). The statue surfaces are noisy and chrome-like (pier close-up x 530-660, y 550-860). Use matte carved stone with a lower specular response.
13. **Plinth trim** is pale cream bands (x 400-580, y 700-790; x 1620-1870, y 860-990) that clash with the pier stone. Unify the material.
14. **Floor outside the board** is near-black with sparkle noise (board close-up x 0-700, y 200-460; x 1500-1920, y 450-1080). The target has large worn grey flagstones with cracks and dust.

## DETAILS (0.27 / 1)

Present now: stair, newels with candles, left balustrade, a little rubble at the bottom right (x 1420-1600, y 880-980), statues, sconces, many candles, chandeliers (wrong design), altar with glyph, steps, a reredos band, the shaft and the tracery projection.

Missing or wrong versus the target:
1. Sunken pit with balustrade (x 150-520, y 780-900). Right diagonal balustrade and foreground rail.
2. Collapsed board corner, crypt arches and columns, broken slabs (x 1000-1450, y 740-1080).
3. Fallen masonry and rubble at x 200-430, y 660-760; x 590-700, y 570-640; x 1440-1720, y 700-900. Large fallen block on a pew at x 1560-1700, y 720-790.
4. Broken and tilted pews (x 1150-1440, y 740-830). Fallen pew at x 1480-1700, y 700-860.
5. Cracks and spalled chunks on piers (x 60-110, y 400-480; x 430-470, y 390-440; x 1560-1620, y 400-470; x 1770-1850, y 280-400).
6. Vault ribs and bosses, clerestory windows, triforium arcade with balustrade and its candle row.
7. Wrought-iron chandelier design and chains.
8. Wall tombs with gabled canopies and the floor candelabrum at x 215-240, y 620-690.
9. Carved reredos with central canopy, pinnacles and niche figures.
10. Tracery in the aisle windows and in the rose.
11. Moulded capitals and base mouldings.
12. Flagstone pattern, dust and debris scatter.
13. Set-dressing density is well below the video refs, which show tiered candle stands with dozens of flames, ornate ironwork and carving on every surface.
14. Stray items not in the target: candle pedestals on the board edge and the landing (x 940-975, y 830-900; x 1365-1395, y 830-870; x 495-555, y 820-900; x 880-945, y 1015-1080; x 370-430, y 1000-1080). The target's newels carry no candles, and the board edge has none.

```
COMPOSITION: 1.7
LIGHTING: 1.75
MATERIALS: 1.15
DETAILS: 0.27
TOTAL: 4.87
TOP_5_FIXES: (1) Rebuild the upper architecture: rib vaults over nave, aisles and choir; moulded arcade arches; triforium with balustrade and candles; clerestory lancets; rose set in a deep moulded recess instead of the flat brick east wall under one arch; slim the piers into 8-12-shaft clusters rising to moulded capitals, with no mid rings and half-size plinths. (2) Rebuild the chessboard as 5 large columns by about 12 rows, flush polished veined marble with cracks, and cut the collapsed near-right corner open onto a lit crypt arcade with a fractured edge and the cantilevered tile; add the left sunken pit and the right diagonal balustrade and foreground rail; make the stair grey worn stone. (3) Lift the crushed blacks with cool moon fill or bounce so vault, pier tops, arcade, stair and right foreground read; shadow the east wall around the rose; make the left aisle window a moonlit secondary key with a shaft; add depth haze and planar/SSR wet reflections of candles and rose on the floor; soften and tint the tracery projection and kill the specular hotspot. (4) Replace primitive props: tiered wrought-iron chandeliers on chains at the 5-6 target positions, iron or brass stands and sconces (no flat orange), brown oak pews with carved ends and no red, leaded traceried glass instead of pixel grids, and a carved reredos with central canopy; remove the candle pedestals on the board edge and newels. (5) Replace the generic stone materials with cool grey coursed limestone with joint relief, cracks, spalls and soot, and add the missing set dressing: rubble, fallen blocks, broken and tilted pews, wall tombs with gables, floor candelabra, and real flame sprites in deeper amber.
```
