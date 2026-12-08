# VERDICT: FULL-int_hero, round 2

Images viewed: target.jpg, ref1_cathedral-a-12.jpg, ref2_cathedral-b-30.jpg, ref3_cathedral-b-52.jpg, current_full.jpg, current_board.jpg, current_pier.jpg, current_altar.jpg, previous_full.jpg, previous_verdict.txt. All coordinates are pixel regions in the 1920x1080 frame.

Overall: this round is a real step forward in the foreground. Round 1 left the bottom third as a black void. Now there is a stair, balustrades, newel posts and a cantilevered slab, the stray bottom-left statue and bottom-right figure are gone, and the lower frame reads instead of crushing to black. Nothing changed above arcade level. The east end is still a flat brick wall inside one plain arch, there is no vault, the board is still 7 to 8 tiles wide, the axis is still about 80 px left, chandeliers are still thin orange hoops, and stained glass is still a pixel grid. The new foreground sits in a flat sepia/amber wash, and the pews turned saturated red, so the frame moved away from the video frames' high-contrast look. Net result: Composition and Details up, Lighting roughly level (less black, but flatter and more washed), Materials level.

## COMPOSITION (1.75 / 3)

Improved since round 1: the foreground stair (x 330-940, y 880-1080), the left balustrades (x 0-430, y 800-1080), the right balustrade (x 1490-1600, y 900-1080), the newel posts and a cantilevered white slab (x 1290-1450, y 905-1005) now exist. The stray statue and dark figure at the bottom corners were removed.

Remaining gaps:
1. **Stair is the wrong size, position and direction.** Target: a narrow central flight of about 7 steps running from the landing down to the board at x 420-880, y 870-1080. It sits directly in front of the board, with newels at x 360, 530, 880 and 890. Render: a wide flight of about 9 steps at x 330-940, y 880-1080 that slopes from the left, and its upper end is hidden under the board's near edge. Narrow it to the board's left half, align it with the nave axis, and cut it to 7 deeper treads with a landing at the top.
2. **Left sunken pit is missing.** Target: a square pit at x 150-520, y 780-900, with a balustrade on three sides and a dark well inside. Render: two parallel balustrade runs (x 0-250, y 830-1000 and x 0-430, y 870-1080) with no pit between them. Model the pit as a recessed square with its own balustrade ring.
3. **Collapsed floor and crypt still absent.** Target: the near right of the board has fallen into a crypt. Crypt arches and columns are visible at x 1010-1400, y 900-1080, the broken tile edge is ragged, and fallen slabs lie at x 1090-1170, y 740-800. Render: under the board (x 940-1290, y 900-1080) there is only a straight masonry wall going into darkness, and the board edge is a clean rectangle. Cut an irregular hole through the board's near-right quarter (about 2 tile columns by 2 rows), add 2-3 pointed crypt arches on columns below it, and hang the white tile off the broken edge rather than off the side (it currently floats separately at x 1290-1450).
4. **Foreground landing rail across the bottom is missing.** Target has a stone balustrade at x 900-1500, y 980-1080 closing the bottom of the frame. Render: dark stone and an empty pedestal top at x 1490-1560, y 1000-1080. Add the rail.
5. **Board tile count still wrong.** Target is about 5 large tiles wide and 12 long. Render is still 8 wide at the near edge (x 560-1430 at y 900) and 8 at the far edge (x 900-1240 at y 600), with small tiles. Rebuild the board with 5 columns of tiles about 1.6x larger, and narrow it about 15%.
6. **Axis still left.** Rose centre is at (1090, 258) in the render and (1170, 255) in the target. The altar is at x 1075 against the target's x 1140. Shift or pan the camera about 80 px right. The left arcade should occupy more of the frame than the right.
7. **East end form unchanged.** It is still one plain pointed arch (x 890-1300, y 0-370) framing a flat brick wall with a round hole. Target: a rib-vaulted choir with converging ribs (x 880-1400, y 0-200), a rose in a moulded recess, clerestory lancets on both sides, and the storeys wrapping around the apse. Rebuild it.
8. **Vault still missing.** The top band (x 0-1920, y 0-200) is black, apart from the east arch. Model quadripartite rib vaults with transverse ribs and bosses over the nave and aisles.
9. **Giant foreground piers.** Left: the target pier fills x 0-180, y 0-800, with a sconce at (135, 570). The render shows only a dark sliver at x 0-90. Right: the target pier fills x 1700-1920, y 0-900. In the render it sits at x 1580-1810 and is lost above y 250. Move the camera or add the near piers.
10. **Pier proportions unchanged.** They are still squat drums of 4-6 fat shafts with a mid-height ring and oversized octagonal plinths (x 320-490, y 680-770; x 1580-1810, y 720-800). Use 8-12 slender shafts rising to the springing, halve the plinths, and remove the shaft ring.
11. **Arcade and triforium unreadable.** The target's moulded pointed arcade arches (x 520-700, y 100-320) and its triforium balustrade with candles (x 700-1000, y 50-260) appear in the render only as thin dark lines at x 640-880, y 60-300.
12. **Left aisle window shape.** Target: a 4-light traceried window at x 205-355, y 175-545. Render: a single-light round-headed opening at x 165-270, y 190-520, which is too narrow and placed too far left. The right aisle window (target x 1660-1730, y 240-530) appears only as a thin strip at x 1795-1835.
13. **Reredos.** It is still a low, uniform band of 8 niches (x 885-1290, y 430-520). Target: x 1040-1330, y 330-510, with a tall central gabled canopy and pinnacled side bays.
14. **Altar steps.** They are still a full-width flight of about 8 steps (x 920-1240, y 555-597). Target: 3-4 shallow steps (x 1030-1220, y 538-568) with flanking balustrades at x 940-1040 and x 1225-1330.
15. **Chandeliers.** There are still 9 wide rings, at about (430,350), (660,345), (780,395), (850,380), (1250,380), (1330,395), (1400,330) and (1560,340). The rings at x 1350-1650 are far too wide. Target: 5-6 small crowns at (655,280), (735,350), (900,375), (1340,375) and (1475,300), hung on long chains.
16. **Stray items still present.** A floating candle at (1890, 20-55). Candle pedestals on the board's near edge at x 915-960, y 825-930 and x 1480-1520, y 860-900; these are not in the target, where these spots are balustrade newels without candles. A glowing point light is visible in the chandelier at (405, 345).
17. **Pew blocks too far out and too long.** Left: x 290-890 in the render against x 400-990 in the target. Right: x 1255-1690 against x 1150-1440. Move both blocks so they hug the board edges. There is also no aisle gap between the right block and its piers.
18. **Statues.** Target positions are (775,525) on a tall plinth, (1455,575) on a plinth, and (965,470) and (1280,465) flanking the altar. Render: small figures at (775,570), (840,545), (1310,560) and (1350,580), plus a row in the reredos niches. Reduce the count, raise them onto proper plinths and scale them up about 1.5x.
19. **Side shrines/tombs.** These are still missing (target x 290-400, y 490-650; x 540-600, y 440-600; x 1640-1700, y 480-620).

## LIGHTING (1.7 / 3)

Better: the foreground and side aisles no longer crush to black, and the rose window shaft (x 990-1190, y 300-600) and the warm candle pools remain.

Worse or unchanged:
1. **Flat sepia wash over the lower half.** The stair (x 330-940, y 880-1080), the left aisle wall (x 90-330, y 520-730), the floor around the board and the right aisle (x 1560-1920, y 650-1000) all sit at one even amber value, with no pools and no falloff. This is the "evenly lit, washed out" look the video frames forbid. Replace the ambient warm fill with discrete candle pools (sharp inverse-square falloff around each sconce or stand), and keep cool, dark fill between them.
2. **Upper frame still crushed.** The vault, upper piers (x 330-490, y 100-450; x 1620-1800, y 0-300) and the corners x 0-560, y 0-200 and x 1300-1920, y 0-200 are pure black. Add cool moonlight bounce from the clerestory and rose so the ribs and shafts read at about 5-10% luminance.
3. **East wall still flat and evenly lit.** x 890-1300, y 0-380 is a uniform grey-blue showing the tiled brick. Let it fall into shadow around a glowing rose, as in ref2.
4. **Haze too weak and only in the shaft.** Distant piers (x 680-880, x 1300-1460) hold the same contrast as the near ones. Add depth fog with scattering around chandeliers and candles, and stronger scattering in front of the rose.
5. **Floor reflections minimal.** There is a faint sheen near (1060, 830), but in current_board.jpg the black tiles are dead matte black and the white tiles are chalky diffuse. Lower the roughness and add SSR/planar reflections so the rose, chandeliers and candles streak across the board, as in the video frames.
6. **Tracery projection still reads as a decal.** The pattern at x 930-1300, y 640-880, and across the board in current_board.jpg, is crisp grey line art on a white disc. Soften it, tint it with glass colour, and fade it with distance from the window.
7. **Candle flames are still white capsules** with round bloom halos (current_altar.jpg x 1680-1820, y 640-720; current_pier.jpg x 730-745, y 250-300). Use teardrop flame sprites with an orange edge and hot core, plus flicker, and reduce the bloom radius.
8. **Uniform practical intensity and colour.** Every candle has the same brightness. Wall sconces cast identical blobs (x 1740-1800, y 640-700; current_pier.jpg x 410-440, x 1410-1440). Vary their intensity and push the colour deeper amber.
9. **Aisle windows are not acting as moonlit sources.** The left window is now bright, but it is self-emissive pixel colour with no shaft, no spill on the sill and no floor patch. Add a cool shaft and a floor pool.
10. **Altar still lost.** In current_altar.jpg the front face (x 500-1450, y 520-940) is unlit black, and only the white glyph bars read. Add rim light from the rose shaft and warm candle spill on the top edge and front so the veining shows.
11. **No contact shadows or AO.** Pews read as dark silhouettes with red edges; plinths and statues float. Add AO and shadows cast by the nearby practicals.
12. **Stair lighting.** The steps have no shadow on the riser below each tread and no candle pool. The light reads as if from an invisible overhead fill. Light them from the newel candles so treads glow and risers stay dark.

## MATERIALS (1.1 / 3)

1. **Pews are now saturated red** (current_full.jpg x 290-890, y 570-860 and x 1255-1690, y 575-930; current_board.jpg x 130-520, y 340-560 and x 1450-1900, y 540-930). Target pews are worn dark-brown oak. Desaturate to brown, add plank grain and a normal map, and carve the end panels.
2. **New stair and balustrades are plain extruded primitives.** In current_board.jpg (x 0-520, y 600-1080) the steps are clean bevelled boxes with one stretched stone texture: no wear dips on the treads, no chipped nosings, no joint lines between blocks. The balusters (current_full.jpg x 0-250, y 830-1000) are identical smooth lathe shapes in a pale cream that does not match the grey stone. Add tread wear, chipped edges and block joints, and use the same cool grey stone as the target.
3. **Pier stone unchanged** (current_pier.jpg): blurry orange-brown mottled noise on smooth cylinders, with no coursing, drum joints, capitals, cracks or spalls. Replace it with cool grey coursed limestone that has normal/height detail and damage geometry.
4. **Wall ashlar.** One block texture is tiled at one scale everywhere, with painted joints and no relief (current_pier.jpg x 1260-1900, y 280-1000). The same texture appears at giant scale on the east wall. Vary the block scale, recess the joints, and add damp streaks and grime.
5. **Board marble.** The white tiles are chalky; the black tiles have no veining and no gloss (current_board.jpg whole board). The edge tiles are thick floating slabs with clean box sides (current_board.jpg x 290-480, y 580-690; x 630-870, y 780-970; x 1060-1340, y 780-930). Add white veining in the black tiles, polish, cracks, and fractured edges.
6. **Sconces, stands and chandeliers are still flat orange.** Examples: current_pier.jpg backplates at x 790-805, y 315-410; current_altar.jpg stands at x 170-230, y 690-880 and x 1690-1830, y 700-1010; current_board.jpg chandelier hoop at x 1390-1920, y 20-110. Make them dark wrought iron or aged brass with a metallic response, scrollwork, drip pans and chains.
7. **Stained glass is still a pixel grid** (current_pier.jpg x 1220-1320, y 50-540 and x 1750-1920, y 0-430; current_altar.jpg x 370-460, y 240-590; current_full.jpg left window). Use leaded figurative panels with stone mullions and tracery heads.
8. **Rose window tracery is flat**, with no stone depth, and the surround is a plain ring. Model the tracery and a moulded recess.
9. **Altar glyph** is flat white bars painted onto the slab (current_altar.jpg x 575-1290, y 560-810). There is no moulded top or base and no bordered panel. Inlay the glyph and add mouldings.
10. **Reredos** is flat wall with line-drawn gables and pyramid finials (current_altar.jpg x 540-1100, y 250-530). It needs deep carved canopies, crockets and figures.
11. **Statues** still show white frosting patches at their bases (current_altar.jpg x 230-400, y 690-710) and a noisy chrome-like surface. Use a carved stone material with low specular.
12. **Floor outside the board** is dark and nearly featureless, or a uniform amber glow. Add large worn grey flagstones with cracks and dust.
13. **Pier plinth trim** is a bright cream band that clashes with the shafts above (current_full.jpg x 320-490, y 720-770). Unify the stone.

## DETAILS (0.3 / 1)

Present: stair, balustrades and newels (new), cantilevered slab (new), statues, sconces, many small candles, pews, altar with glyph, altar steps, a small chancel balustrade, ring chandeliers, the rose shaft, a few rubble blocks.

Missing or wrong:
1. Left sunken pit with its balustrade ring.
2. Collapsed board corner, crypt arches and columns, ragged tile edges, fallen slabs at x 1090-1170, y 740-800.
3. Bottom foreground rail (x 900-1500, y 980-1080).
4. Rubble and fallen masonry: x 200-430, y 660-760; x 590-700, y 570-640; x 1440-1720, y 700-900; a large fallen block on a pew at x 1560-1700, y 720-790. The render has only 3-4 tiny cubes.
5. Broken and tilted pews (right block rows at x 1150-1440, y 740-830) and a fallen pew (x 1480-1700, y 700-860).
6. Cracks and spalled chunks on piers (target x 60-110, y 400-480; x 430-470, y 390-440; x 1560-1620, y 400-470; x 1770-1850, y 280-400).
7. Vault ribs and bosses, clerestory lancets, triforium arcade with its candles.
8. Wrought-iron chandelier crowns on chains.
9. Wall tombs with gabled canopies, and the floor candelabrum at x 215-240, y 620-690.
10. Carved reredos with central canopy and pinnacles.
11. Window tracery (both aisle windows and the rose).
12. Moulded capitals and base mouldings on the piers.
13. Flagstone pattern and dust/debris scatter.
14. Set-dressing density still well below the video frames: no tiered candle stands, ornate ironwork or carved surfaces.
15. Stray items: the floating candle at (1890, 35), candle pedestals on the board edge (x 915-960, x 1480-1520), and an exposed point-light sprite at (405, 345).

```
COMPOSITION: 1.75
LIGHTING: 1.7
MATERIALS: 1.1
DETAILS: 0.3
TOTAL: 4.85
TOP_5_FIXES: (1) Rebuild the upper architecture: rib-vaulted nave and choir with ribs and bosses, moulded arcade arches, triforium with balustrade and candles, clerestory lancets, rose set in a moulded recess instead of the flat brick wall in a single arch; slim piers into tall 8-12 shaft clusters with half-size bases and add the giant left (x 0-180) and right (x 1700-1920) foreground piers. (2) Fix the board and axis: 5 large tiles wide instead of 8, pan the camera so the rose/altar sit at x 1150-1170, cut the collapsed near-right corner with ragged edges and crypt arches below, and hang the white tile off that broken edge; remove the board-edge candle pedestals and the floating candle. (3) Replace the flat amber wash with night contrast: discrete candle pools with sharp falloff, cool moonlit bounce so the vault and upper piers read instead of black, darker shadowed east wall around the rose, nave-wide depth haze, glossy black marble with SSR reflections of the rose and candles, teardrop flame sprites, rim light on the altar. (4) Correct the foreground layout: narrow central 7-step stair aligned with the axis, left square sunken pit with balustrade ring, bottom rail at x 900-1500, worn grey stone with chipped nosings and block joints instead of clean cream primitives. (5) Replace primitive props and textures: brown oak pews (not red) with carved ends, pew blocks moved in against the board, wrought-iron crown chandeliers on chains at the target positions, iron/brass sconces and stands, leaded traceried glass instead of the pixel grid, carved reredos with a central canopy, coursed grey stone with cracks and spalls, plus rubble, broken pews and wall tombs.
```
