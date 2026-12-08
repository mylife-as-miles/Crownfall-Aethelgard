# VERDICT: FULL-int_hero, round 2

Images viewed: target.jpg, ref1_cathedral-a-12.jpg, ref2_cathedral-b-30.jpg, ref3_cathedral-b-52.jpg, current_full.jpg, current_board.jpg, current_pier.jpg, current_altar.jpg, previous_full.jpg, previous_verdict.txt. All pixel coordinates refer to the 1920x1080 frame.

Overall: this round fixed some things. The foreground is no longer a black void. There is now a left stair flight (x 330-950, y 880-1080), a left balustrade (x 0-430, y 820-1000), newel posts with candles (x 410-470, y 790-860; x 915-960, y 830-930; x 1475-1525, y 860-900) and a cantilevered white slab at the near right (x 1290-1455, y 900-1005). The board now reaches the near edge, and the stray bottom-left statue and bottom-right figure are gone. The foreground is readable instead of crushed. But the core structure has not changed. The board is still 7 to 8 tiles wide and the axis still sits 80 px left. The east end is still a flat brick wall with a hole in it, and there is still no vault. The piers are still squat drums, the chandeliers are still thin rings, and the glass is still pixel grids. The crypt hole is still missing. The new foreground and pews brought new material problems: a smooth sepia stair, saturated red pews, and a board that reads as a raised platform of thick slabs. Net improvement is small.

## COMPOSITION (1.6 / 3)

1. **The board is still too wide, with too many small tiles.** At the near edge (y about 830-900) the render has about 7 tiles across x 555-1365. At the far edge (y 600) there are about 8 tiles across x 935-1225. The target has about 5 large tiles across (x 560-1340 at y 880) and about 12 rows. Rebuild the board as 5 columns of tiles about 1.5 times larger. Keep the near width but narrow the far end so the perspective converges like the target.
2. **The vanishing axis is still 80 px left.** The rose centre is at about (1090, 255) in the render and about (1170, 255) in the target. The altar centre is at x about 1075 in the render and x about 1140 in the target. Pan or shift the camera right so the rose and altar land at x 1150-1170. The left arcade should then take up more of the frame than the right.
3. **The foreground layout does not match the target.**
   - The target's central stair (about 7 steps, x 430-900, y 880-1080) descends toward the viewer, directly below the board's near-left corner, with newels at about x 360, 530, 880 and 890. The render's stair is a wide, flat-lit flight that fills x 330-950, y 880-1080 and runs straight into the board edge. It has no landing and no flanking walls with balustrade on both sides.
   - Add the square sunken pit with its own balustrade on the left (target x 150-520, y 780-900). The render has only a single diagonal rail.
   - Add the right diagonal balustrade (target x 1450-1660, y 800-1080). The render has only a faint rail at x 1490-1600, y 900-1080.
   - Add the foreground rail across the bottom centre (target x 900-1500, y 980-1080).
4. **The collapsed floor and crypt are still missing.** In the target, the near-right part of the board (x 1000-1450, y 830-1080) has fallen into a void, with crypt arches and columns visible below (x 1010-1400, y 900-1080). In the render, the area under and right of x 1000 between y 900 and 1080 is a dark masonry wall (x 950-1290, y 920-1080) with no opening. Cut the hole, model the broken tile edges, and build the crypt arcade underneath. The cantilevered tile exists now, but it lies flat on a solid surface instead of overhanging the void.
5. **The east end is the wrong form (unchanged).** The render shows a single giant plain pointed arch framing a flat brick wall (x 890-1300, y 0-380). The target has a rib-vaulted choir: converging ribs (x 880-1400, y 0-200), the rose set in a moulded recess, clerestory lancets (x 820-1000 left, x 1330-1390 right), and stacked triforium and clerestory storeys.
6. **The vault is still absent.** The top band (y 0-150, x 0-880 and x 1300-1920) is black or plain arches with no ribs, bosses or webbing. The target's ribbed nave and aisle vaults fill this area.
7. **The foreground piers are missing or misplaced.**
   - Target: a massive left pier at x 0-180, y 0-800. Render: a half-cylinder at x 0-90, y 280-820. Widen it and bring it into frame to x 180.
   - Target: a right pier at x 1700-1920, y 0-900. Render: a pier at x 1600-1810, y 0-800, plus a lit wall at x 1800-1920.
8. **The pier proportions are unchanged.** The piers are fat bundles of 4 to 6 thick drums on oversized octagonal plinths (x 320-490, y 680-770; x 1580-1810, y 720-800) with a mid-height shaft ring. Target piers are tall, slender clusters of 8 to 12 thin shafts with modest bases. Slim the shafts, raise the shaft count, halve the plinth size and remove the shaft rings.
9. **The arcade and triforium are unreadable.** Target arches have several moulding orders (x 520-700, y 100-320), and the triforium has a balustrade and candles (x 700-1000, y 50-260). The render shows thin dark arches (x 620-880, y 80-300) and isolated lit slots (x 680-695, y 20-70; x 755-765, y 80-130).
10. **The aisle windows are the wrong size and shape.** The left window (x 165-265, y 195-515) is narrower than the target's 4-light window (x 205-355, y 175-545) and has no tracery. The right window (x 1795-1830, y 220-510) is a thin sliver. In the target it is a full lancet at x 1660-1730, y 240-530 and sits further left.
11. **The reredos is the wrong shape (unchanged).** The render has a low, even band of 8 niches (x 885-1295, y 430-520) with no central canopy. The target's reredos is narrower (x 1040-1330) and rises to a tall gabled central canopy at y 330, with pinnacled side bays.
12. **The chancel steps are too tall (unchanged).** The render has a full-width flight of about 8 steps (x 920-1240, y 555-597). Reduce it to 3-4 shallow steps between short flanking balustrades (target x 940-1040 and x 1225-1330, y 515-560).
13. **The chandeliers are in the wrong number and positions (unchanged).** The render has 8 or more wide rings: (430,350), (660,345), (780,395), (850,380), (1250,380), (1330,395), (1400,330) and (1560,340). The target has 5 to 6 small crowns at about (655,280), (735,350), (900,375), (1340,375) and (1475,300). Remove the wide right rings at x 1350-1650.
14. **Stray objects.**
    - A floating candle is still at x 1885-1900, y 15-55.
    - Candle pedestals stand on the board edge (x 915-960, y 825-930; x 1475-1525, y 860-900) and at x 410-470, y 790-860. None of them are in the target.
    - The candelabra at x 160-210, y 790-830 and x 1580-1630, y 890-1010 are not in the target. Remove them.
15. **The pew blocks are in the wrong place.** The render's pews spread wider than the target's, with left rows reaching x 290 and right rows reaching x 1690. The target blocks hug the board (left x 400-990, right x 1150-1440). The near left rows (x 290-520, y 760-860) and right rows (x 1470-1690, y 780-940) are past the target's extents. Pull both blocks in toward the board.
16. **Side shrines and tombs are missing.** The target has a gabled wall tomb (x 290-400, y 490-650), niches (x 540-600, y 440-600; x 1640-1700, y 480-620) and a floor candelabrum (x 215-240, y 620-690). The render has only low boxes (x 270-330, y 650-700).
17. **Statue placement is wrong.** The target has one large statue on a plinth on each side, at (775,525) and (1455,575), plus a pair flanking the altar. The render has small armoured figures at (775,565), (1305,555) and (1350,580), and a row of tiny statues in every reredos niche. Scale the side statues up and set them on proper plinths at the target positions.

## LIGHTING (1.7 / 3)

Improved: the foreground and lower aisles are no longer crushed, the board reads end to end, and the cool rose shaft and floor projection remain. Regressed: the lower third is now a flat, warm sepia wash, which costs contrast and mood against the video frames.

1. **The foreground is evenly lit sepia.**
   - The stair (x 330-950, y 880-1080), the left balustrade and the floor around the pews are one uniform warm orange-tan value with no light source and no falloff. current_board.jpg shows the same at x 0-520, y 600-1080. It reads like a global warm fill or tonemapping tint, not candle pools.
   - Replace it with low, cool moonlit ambient (5-10% luminance). Add discrete warm pools only where real candles are, with inverse-square falloff and shadowed steps between them.
2. **The upper frame is still crushed black.**
   - x 0-560, y 0-200 and x 1300-1920, y 0-280 are pure black.
   - The upper halves of the piers (x 330-470, y 100-300; x 1640-1780, y 0-250) and the whole vault are black.
   - Add cool bounce from the clerestory and rose so ribs and shafts read faintly.
3. **The east wall is still flatly lit.** x 890-1300, y 0-380 is a uniform grey-blue wash that shows the tiled brick texture. In ref2 the rose glows inside deep shadow. Darken the wall with falloff away from the rose and let the haze carry the light.
4. **Haze is weak.** Only the shaft has volume (x 990-1190, y 330-600). The distant piers (x 680-880, x 1300-1460) have nearly the same contrast as the near ones. Add nave-wide height fog with depth falloff and candle-lit scattering, as in ref3, where the far end glows through haze.
5. **The floor shows only one reflection.** The board has one specular patch on the white tiles under the shaft (x 1040-1170, y 820-900). The black tiles are dead flat black in current_board.jpg (for example x 560-760, y 460-560 and x 1000-1180, y 820-940), with no reflection of candles, chandeliers or the rose. The flagstones beside the board show no reflected light. The video frames show wet-looking streaks under every light. Lower roughness on the marble, darken the albedo but keep the specular, and enable SSR or planar reflection.
6. **Candle flames are blown capsules (unchanged).** Examples are current_altar.jpg x 1680-1820, y 640-720 and current_pier.jpg x 730-745, y 250-300. They are white rods with round halos. Use teardrop flame sprites with a hot core and orange rim, and give them small, varied bloom.
7. **Candle colour and intensity are uniform.** Every practical has the same pale yellow-white colour. The references are deep amber-gold. Vary intensities, and have the chandeliers throw pools onto the piers and floor below them.
8. **The aisle windows are now bright pixel panels instead of moonlit sources.** The left window (x 165-265, y 195-515) is a saturated emissive grid with no shaft and no floor patch. In the target it is a soft secondary cool light. Lower its emission, add a faint shaft and a floor splash.
9. **The rose is over-exposed at its centre.** x 1040-1140, y 210-300 is washed white-lilac. Pull exposure so the glass colours hold.
10. **The altar is unlit.** In current_altar.jpg the slab front (x 510-1450, y 520-940) is black apart from the white glyph. Add rim light from the shaft above and candle spill on the top edge and front so the veining reads.
11. **The tracery projection is still a decal.** It is a crisp dark line drawing on a bright disc (current_board.jpg x 700-1550, y 330-940). It also lands on top of the thick slab edges. Soften it, tint it with glass colours and fade it with distance.
12. **Contact shadows are missing.** Pews, plinths and statues show no shadows or AO, and the pews are black silhouettes with red rims. Add AO and practical-light shadows.

## MATERIALS (1.0 / 3)

1. **The board marble reads as a raised platform of thick slabs.**
   - In current_board.jpg the whole board is a raised platform about one tile-depth high, with a dark box edge (x 230-640, y 540-880; x 1500-1600, y 520-640).
   - Individual tiles show thick bevelled sides (x 630-870, y 780-960; x 1120-1340, y 760-930), as if each tile were a separate slab.
   - The black tiles have no veining and no gloss. The white tiles are chalky, with faint grey mottling and no cracks.
   - The target board is flush with the floor, polished, and has bold veining in both colours plus cracks. Make the board flush, keep only the broken edges thick, add vein textures, and lower roughness.
2. **The stair has no stone detail.** In current_board.jpg x 0-520, y 600-1080 the treads are smooth, untextured tan boxes with sharp edges. There are no worn nosings, chips, joints, dust, or the dark grey stone the target has. Use a coursed grey limestone with wear on the tread centres and chipped nosings.
3. **The pews are bright red (worse than last round).** Examples are current_full.jpg x 290-560, y 760-860 and x 1470-1690, y 780-940, and current_board.jpg x 130-520, y 430-560 and x 1460-1900, y 520-940. They show saturated red faces and red rims. The target's pews are worn brown oak with carved bench ends. Fix the albedo, add wood grain and normal detail, and model the bench ends.
4. **The balustrades are plain.** The balusters are smooth cream lathe shapes (x 0-430, y 820-1000) with uniform repetition and no weathering, and the newel posts are clean boxes. Add grey stone, damage, missing balusters and moss or grime.
5. **The pier stone is the wrong material (unchanged).** In current_pier.jpg it is a blurry, mottled orange-brown noise texture stretched over smooth cylinders, with no coursing or drum joints and no spalls. Replace it with coursed grey limestone with normal and height detail, joints, and damage geometry.
6. **The wall ashlar is one texture everywhere (unchanged).** One block texture repeats at one scale (current_pier.jpg x 1260-1900, y 280-1000), and the east wall uses it scaled up. The joints are painted on, not recessed. Vary block sizes, add normal or parallax relief, damp streaks and string courses.
7. **The sconces and stands are flat orange (unchanged).** Examples are current_pier.jpg x 790-805, y 315-410 and x 1232-1248, y 385-490, and current_altar.jpg x 170-230, y 690-880 and x 1690-1830, y 700-1010. They should be dark wrought iron or aged brass.
8. **The chandeliers are thin hoops (unchanged).** Example: current_board.jpg x 1390-1920, y 20-110 is a single orange ring with rods. Rebuild them as tiered black iron crowns with scrollwork, drip pans and chains.
9. **The stained glass is a pixel grid (unchanged).** Examples are current_pier.jpg x 1230-1310, y 50-540 and x 1750-1920, y 0-430, and current_altar.jpg x 370-460, y 240-590. Replace it with leaded figurative panels inside stone tracery that has real thickness.
10. **The rose tracery is flat.** It is drawn onto a plane with a plain ring surround. Model it as stone geometry with a moulded recess.
11. **The altar is flat.** The glyph is painted-on white bars (current_altar.jpg x 575-1290, y 560-810), and the slab is a plain box. Inlay the glyph inside a bordered panel, and add a moulded top and plinth.
12. **The reredos is flat.** It is flat wall with thin line gables and pyramidal finials (current_altar.jpg x 540-1100, y 230-530). Needs carved canopies, crockets and gilded warm stone.
13. **The statues have frosted bases and noisy surfaces.** The bases have white frosting patches (current_altar.jpg x 230-400, y 690-710; x 1850-1920, y 685-710), and the surfaces show chrome-like specular noise. Fix both.
14. **The floor beside the board is near-black.** Off the board it has a faint grid (current_altar.jpg x 1200-1900, y 830-1000; current_board.jpg x 1600-1920, y 600-1080). Replace it with worn grey flagstones with cracks and dust.
15. **The plinth bands clash.** The cream trim bands on the pier plinths (current_full.jpg x 320-490, y 720-770; x 550-660, y 640-670) clash with the pier stone. Unify the material.

## DETAILS (0.3 / 1)

Present: a foreground stair and left balustrade (new), newel posts, the cantilevered tile, statues, sconces, many candles, pews, the altar and glyph, a chancel balustrade, ring chandeliers, the light shaft and the floor projection.

Missing or wrong compared with the target:
1. Sunken pit with balustrade (left), right diagonal balustrade, bottom foreground rail.
2. Collapsed board corner, crypt arches and columns, broken slab debris around the hole (target x 1090-1170, y 740-800).
3. Rubble and fallen masonry: x 200-430, y 660-760; x 590-700, y 570-640; x 1440-1720, y 700-900; a large fallen block on a pew at x 1560-1700, y 720-790. The render has only a few tiny cubes (current_board.jpg x 120-170, y 390-410; x 270-290, y 290-300).
4. Broken and tilted pews (target right block, x 1150-1440, y 740-830; fallen pew at x 1480-1700, y 700-860).
5. Cracks and spalls on the piers (target x 60-110, y 400-480; x 430-470, y 390-440; x 1560-1620, y 400-470; x 1770-1850, y 280-400).
6. Vault ribs and bosses, clerestory windows, triforium balustrade with its candle row.
7. Wrought-iron chandelier design and chains.
8. Wall tombs and shrines with gabled canopies, and the floor candelabrum at x 215-240.
9. Carved reredos with a central canopy, pinnacles and properly scaled figures.
10. Tracery in the aisle windows and the rose.
11. Moulded capitals at the arcade springing.
12. Flagstone pattern, dust and debris scatter.
13. Set-dressing density is well below the video frames, which show hundreds of flames on tiered stands, ornate ironwork and carving everywhere.
14. Stray items that are not in the target: the floating candle at top right, candle pedestals on the board edge and newels, extra candelabra at x 160-210 and x 1580-1630, and the row of tiny statues in every reredos niche.

```
COMPOSITION: 1.6
LIGHTING: 1.7
MATERIALS: 1.0
DETAILS: 0.3
TOTAL: 4.6
TOP_5_FIXES: (1) Rebuild the near foreground to match the target: cut the collapsed near-right corner of the board into a void with the crypt arcade visible below and the white tile cantilevered over it, add the left sunken pit with its balustrade, the right diagonal balustrade and the bottom rail, and make the central stair a narrower worn grey-stone flight; remove the floating candle and the board-edge candle pedestals. (2) Rebuild the upper architecture: rib-vaulted nave and choir with visible ribs, moulded multi-order arcade arches, triforium with balustrade and candles, clerestory lancets, the rose in a moulded recess instead of a flat brick wall; slim the piers into tall clusters of 8-12 shafts on small bases and bring the giant left foreground pier out to x 180. (3) Fix the board and the axis: 5 large tiles wide instead of 7-8, flush with the floor instead of thick raised slabs, polished veined marble with glossy black tiles reflecting the rose and candles; shift the camera so the rose and altar sit at x 1150-1170. (4) Replace the flat sepia foreground fill with dark, cool moonlit ambient plus discrete amber candle pools; lift the black vault and pier tops with faint cool bounce; add nave-wide depth haze, wet floor reflections and real flame sprites; darken the east wall around the rose; rim-light the altar. (5) Replace primitive props and generic materials: brown oak pews with carved ends (no red), wrought-iron tiered chandeliers on chains at the target positions, iron sconces and stands, leaded traceried glass instead of pixel grids, carved reredos with central canopy, coursed grey stone with joints, cracks and spalls, plus rubble, broken pews and wall tombs.
```
