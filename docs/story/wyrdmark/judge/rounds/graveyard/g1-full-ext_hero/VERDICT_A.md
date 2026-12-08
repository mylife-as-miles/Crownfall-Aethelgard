# VERDICT A — g1-full-ext_hero (round 1, no previous verdict)

Images judged: target.jpg, current_full.jpg, current_road.jpg, current_tomb.jpg, current_puddle.jpg, against quality references ref1_e33-13, ref2_e33-42, ref3_skycity-30. Pixel positions are in the 1920x1080 frame.

Overall impression: the render is a recognisable block-out of the target. The main landmarks exist and sit roughly where they should (mausoleum left, ruined arch centre-left, terrace wall with a breach, cathedral behind, wall on the right, road down the middle, puddle in the foreground). It is nowhere near the target in cathedral massing, lighting, surface quality or set dressing. It reads as a grey-box level with procedural noise textures, not a finished environment.

---

## COMPOSITION (1.5 / 3)

What is right: mausoleum (x 240-470) and ruined arch (x 745-880, y 490-650) are within a few tens of pixels of the target; the terrace wall runs at about the right height (y 540-620); the horizon/eye height is close; a bare tree frames the left edge and one frames the top right.

Gaps:

1. **Cathedral is seen flat-on instead of three-quarter.** The target shows the west front from slightly left of its axis, so the south flank recedes to the right (x 1340-1620) with a slate roof, a row of buttress pinnacles and a transept, and flying buttresses show on the left (x 970-1020, y 170-330). The render shows a flat frontal elevation (x 815-1475) plus a detached box at x 1480-1680 that does not read as the same building. Rotate/reposition the cathedral (or the camera yaw relative to it) so the right flank recedes in perspective, and join the right block to the main body with a continuous roof.
2. **Cathedral is too small and too low in the frame.** Target: facade spans about x 740-1620 (880 px) and the spires run off the top of the frame; the rose window centre is at about (1120, 165), diameter ~110 px; the main portal apex is at y ~330 and the door base at y ~520. Render: facade spans x 815-1475 (660 px), fully contained under the frame top except the gable tip, rose at (1110, 180) is roughly right but the body below is squat. Scale the cathedral up about 1.3x and move it nearer so the towers crop out of the top of the frame.
3. **No tower/spire hierarchy.** The target has a tall cluster of spires: two big left spires at x 880 (top y 100) and x 955 (top y 95), flanking facade turrets at x 1040 and x 1200 running off frame, right spires at x 1305 (top y 5), x 1430 (top y 0), x 1530 and x 1580. The render has short stubby pinnacles only (tallest at x 925, y 45; x 1390, y 20). Build the full spire set with correct heights.
4. **Left distant towers are wrong shape and wrong position.** Target: a square crenellated tower with corner pinnacles at x 290-385 (top y 235) and a spired tower at x 488-582 (top y 265), both tall, dark-grey, hazed. Render: two pale pyramid-capped boxes at x 280-390 (top y 325) and x 485-590 (top y 355), about 90 px too low, and the left one should have a flat crenellated top rather than a pyramid.
5. **Right foreground monument is hugely oversized.** Target: pedestal monument with a cross at x 1575-1800, base at y ~880, cross top at y ~320, plus a second cross monument at x 1500-1590 (cross top y ~400). Render: a black stepped block with a pyramid cap filling x 1460-1900, y 140-840, which blocks the right wall and the right tree. Shrink it about 40%, move it right, replace the pyramid cap with a Latin cross on a moulded pedestal, and add the second, smaller cross monument in front-left of it.
6. **Road too wide, too regular, too long.** Target road is about 400 px wide at y 800 (x 700-1100), narrows to ~100 px at y 660, has a kerb line on the left, and dissolves into mud before the puddle at y ~860. Render road slabs sprawl from x 640 to x 1290 at y 800 and scatter loose slabs all the way to the bottom edge. Narrow the path, add the kerb, stop the paving at y ~860.
7. **Puddle shape/placement.** Target: one irregular puddle, x 560-1080, y 880-1080, centred just left of the frame centre. Render: two large water sheets (x 380-1090, y 860-1080 and x 1150-1530, y 980-1080) covering about a third of the foreground. Remove the right one, shrink the left one and shift it right.
8. **Terrace breach too small.** Target has a large dark collapsed opening at x 1020-1110, y 540-650 (about 90x110 px) with tumbled masonry on both sides, and the terrace wall is broken and stepped. Render has a small notch at x 1020-1080, y 570-610 in an otherwise perfect wall. Enlarge the breach to a cave-like hole and collapse the wall either side.
9. **Left foreground pedestal.** Target: a cracked truncated-pyramid pedestal with a moulded cap at x 0-250, y 640-960. Render: a low urn/dish-on-plinth at x 0-320, y 590-900 which is darker, lower and a different shape. Replace it with the tapered pedestal.
10. **Chest tomb.** Target: x 285-615, y 690-870, seen three-quarter with its lid visible. Render: x 290-570, y 720-860, close, but its panelled long side should face the camera more and it needs the stepped plinth slab (x 340-615, y 820-870 in the target).
11. **Right boundary wall.** Target wall on the right (x 1720-1920) has a pointed-arch gateway with an iron gate at x 1730-1800, y 470-700 and a gate pier at x 1700. Render has the wall but the arch is cut off at the frame edge (x 1810-1900) and there is no gate. Move the arch into frame and add the gate.
12. **Trees.** Target left tree has a thick trunk leaving the frame at lower-left (x 0-60, y 380-520) and a wide crown filling x 0-330, y 0-420; mid-ground trees at x 600-720 (y 330-640) and behind the mausoleum; a large right tree arching over x 1600-1920, y 0-360; dense thin trees behind the right wall at x 1620-1760. Render has a left tree (acceptable), small trees at x 400-560 and x 650-720, and a right tree, but it is missing the tree mass behind the right wall and the trees behind the left wall.
13. **Gravestone field is too sparse and too orderly.** Target has 30+ markers of mixed types between y 600 and y 720 across the whole width (chest tombs at x 650-900, small obelisks x 1130-1160, crosses x 1340-1360, headstones leaning). Render has about 15, mostly identical round-topped slabs in neat rows.

---

## LIGHTING (1.0 / 3)

1. **Foreground is crushed to black.** The left pedestal, the chest tomb sides, the right monument and the ground in the lower corners are near-black silhouettes (current_tomb: the tomb side is essentially 0-10 luminance). In the target every one of these surfaces is a readable mid-grey with soft overcast fill. Raise ambient/sky fill a lot (hemisphere or sky light roughly 2-3x) and lift the shadow floor; nothing in the foreground should drop below about 8-10% luminance.
2. **Road slabs are blown out.** The paving at x 780-1250, y 690-800 is near-white while everything around it is black, giving an unnatural contrast. In the target the road is a mid-dark grey with only a slight wet sheen. Lower the slab albedo and remove whatever direct light or specular is hitting only the road.
3. **Palette is cold monochrome blue-grey.** The target is a neutral grey with warm notes: brown earth, ochre dry grass, orange-yellow fallen leaves, warm-grey stone on the lit faces of the cathedral. The render has no warm colours at all. Reduce the blue tint in the grade/fog, and give the ground, grass and leaves warm albedo.
4. **Fog is a single blue blob.** A saturated pale-blue glow sits at x 900-1080, y 560-640 in front of the breach and looks like a sprite. The target has layered low ground mist: thin wisps between the graves across the whole mid-ground (y 600-720), a blue-white bank spilling out of the breach and across the path at x 950-1150, and drifting mist in the foreground right at x 1100-1700, y 850-950. Replace the blob with several soft, low, desaturated mist layers/cards with depth-fade, and add the foreground mist.
5. **No aerial perspective on the cathedral.** The target cathedral darkens upward and is hazed at its base (pale mist at y 440-540 behind the terrace), with a brighter rim on the left-facing surfaces from the bright sky patch. The render cathedral is a uniform flat mid-grey from top to bottom with no light direction. Add a soft directional key from upper-left, height fog at the cathedral base, and darker contact shadows under buttresses and in the portals.
6. **Left towers are fogged to a flat pale blue**, lighter than the sky behind them. In the target they are dark grey silhouettes with visible detail, only slightly hazed. Reduce distance fog density/colour so they stay darker than the sky.
7. **Sky.** The target has a dramatic overcast: a bright, almost white break at upper-left-centre (x 300-750, y 100-450), heavy dark cloud at top centre and upper right, and visible streaking. The render sky is an even grey with soft uniform blotches. Use a sky with a clear bright zone on the left and dark cloud on the right, and make the bright zone the key light direction.
8. **No shadow shaping or ambient occlusion.** Graves, kerbs and rocks in the target sit in the ground with soft contact shadows. In the render objects either float in black or have no contact shadow (current_road: headstones at x 90-240 have no grounding). Add SSAO/contact shadows.
9. **Puddle reflection.** The target puddle reflects the bright sky and the dark cathedral spires (reflected verticals at x 760-880, y 900-1000). The render puddle reflects only a generic cloudy gradient. Use planar or screen-space reflection so the cathedral and tombs show in the water.
10. **Vignette/grade.** The render has heavy corner darkening and a harsh sharpened look (halos on high-contrast edges, for example around the left tree and the tomb edges). The target is soft and filmic. Reduce sharpening and vignette.

---

## MATERIALS (0.8 / 3)

Judged against the reference frames, which show dense, hand-finished surfaces with real geometric break-up; the render is far below that bar.

1. **Ground is glossy black noise.** The earth (current_puddle x 1000-1900, y 500-900; current_tomb all ground) is a dark, shiny, high-frequency normal-mapped sheet that reads as wet tar or crumpled plastic. Target: matte-to-damp brown mud with embedded pebbles, grit, patches of dry grass and leaves, only locally wet near the puddle. Replace with a mud/soil PBR set (brown albedo, roughness 0.7-0.9, wetness mask near the puddle), blended with gravel and grass by a mask.
2. **Road slabs are clean bevelled boxes.** current_road shows perfectly flat, thick rectangular slabs with crisp machined chamfers, big open gaps and a uniform fine-noise texture. Target: worn irregular cobbles and flags of mixed sizes, rounded edges, tight dirt-filled joints, moss and mud creeping over, some sunk or tilted. Rebuild the road as a displaced/parallax cobble material or smaller modelled setts with worn edges and filled joints.
3. **Puddle is a hard-edged mirror polygon.** Straight, angular edges are visible (current_puddle x 380-560, y 430-520 and the straight boundary at x 950-1420, y 440-640); the surface is a featureless mirror at a visibly different height from the ground. Target: shallow water with an irregular, feathered shoreline, wet darkened mud rim, pebbles and leaves breaking the surface, slight ripples. Drive the puddle from a height/wetness mask in the ground shader rather than a separate plane, or give the plane a noise-eroded alpha edge.
4. **Tomb stone is uniform procedural speckle.** current_tomb: the lid and mouldings carry one even granite-noise texture with sharp, perfect edges, no cracks, chips, staining, lichen, rain streaks or dirt in recesses. Target tombs are heavily weathered limestone with black water streaks, moss in the joints, broken corners and cracked lids. Add edge wear, cavity dirt, vertical streak masks and moss, and break the silhouettes with chipped geometry.
5. **Cathedral facade is a flat textured elevation.** Tracery, niches and arcades appear painted or very shallow on planar walls (current_road x 730-1540); block coursing is a visible repeating tile; windows are flat blue-grey panels. Target has deep relief: recessed portals with multiple orders of mouldings, projecting buttresses with offsets, open tracery, gabled niches with statues, crocketed pinnacles, dark recessed glazing. Model the depth for portals, buttresses, gables and pinnacles, and use dark, slightly reflective glass.
6. **Left towers are untextured.** Flat pale shapes with no masonry, windows or mouldings. Give them the same stone material and belfry openings as in the target.
7. **Boundary and terrace wall.** The rubble-stone texture is the best surface in the render but it tiles visibly, is uniformly lit and has perfect, straight copings and identical pyramid-capped piers. Target walls are irregular, partly collapsed, with dark staining, missing coping stones and vegetation at the base. Break up the top edge, vary the piers, add staining and decals.
8. **Mausoleum.** A box with a bright checker-like tiled pyramid roof and a black rectangular hole. Target: a small Gothic tomb house with a dark lead/slate hipped roof, iron cresting and finials on the ridge, cornice mouldings, a pointed-arch doorway with a gate, and corner pilasters. Rework the model and give the roof a dark slate/lead material.
9. **Trees.** Branches are smooth tubes with visible segment joints and uniform thickness (left tree at x 30-130, y 400-560 looks like bamboo), with no bark texture and few fine twigs. Target trees have gnarled trunks, tapered limbs and dense fine twig canopies. Use tapered, bark-textured meshes plus twig alpha cards.
10. **Rocks are half-buried smooth domes** (current_puddle x 880-1200, y 500-620) with a noisy dark texture. Target rubble is angular broken masonry and fieldstone with flat fractured faces. Replace with angular rock/rubble meshes.
11. **Iron fence.** Thin, uniform black lines with no rust, bent bars or stone kerb. Add rusted metal roughness variation, a few bent or missing bars and a plinth.
12. **Headstones.** Identical extruded round-top slabs with one flat texture, no inscriptions, mouldings or lean variation. Add 6-8 distinct designs with carved relief and weathering.

---

## DETAILS (0.2 / 1)

Present but simplified: mausoleum with fence, ruined arch, terrace wall with piers, a few statues in facade niches, rose window, headstones, a couple of crosses, scattered stones.

Missing or wrong:

1. Carved circular medallion/boss with a cross relief lying in the rubble at x 1310-1420, y 740-840.
2. Large angular rubble pile around that medallion (x 1200-1560, y 700-850) and the big foreground boulders/broken blocks at bottom right (x 1300-1920, y 900-1080).
3. Latin crosses on the right-hand monuments (cross tops at y 320 and y 400).
4. Dry grass tufts along the path edges and in the foreground (x 580-700, y 800-850; x 1040-1220, y 800-840; x 1230-1300, y 920-980; x 1450-1500, y 900-950).
5. Fallen autumn leaves scattered over the mud (orange/yellow specks across y 900-1080).
6. Small pebbles and gravel throughout the mud; wet mud rim around the puddle.
7. Kerb stones along the left edge of the path (x 640-900, y 700-800).
8. Flat ledger slabs set into the mud at bottom centre (x 430-700, y 980-1020).
9. Flying buttresses on the cathedral's left side and the buttress pinnacle row on the right flank.
10. Crockets and finials on spires; gabled portal canopies (central gable apex at about (1100, 290)); statues in tiered niches on the facade buttresses (x 1020-1030, x 1180-1190, x 1310, y 150-450); blind arcading and the gallery band under the rose window.
11. Slate roof with ridge on the right flank (x 1340-1540, y 160-230).
12. Side portals: the target has a second gabled portal at x 1220-1290, y 400-530 and a smaller one further right at x 1300-1340.
13. Iron cresting and finials on the mausoleum roof; arched doorway and gate; fence piers with caps at x 440-510, y 590-660.
14. Iron gate in the right wall archway (x 1740-1800, y 480-690) and the short iron railing at x 1590-1625, y 590-660.
15. Variety of grave types in the mid-ground: table tombs, obelisks, small crosses, leaning and broken stones, niches/arched recesses in the terrace wall (x 1220-1440, y 590-640).
16. Collapsed masonry and rubble slopes either side of the terrace breach; broken, stepped wall top.
17. Cracks on the left pedestal; chipped corners on tombs; inscriptions/panels on the right monument.
18. Ground mist wisps in the foreground right.
19. Trees behind the right wall and behind the left wall; fine twig detail everywhere.
20. Sky cloud structure (bright break, dark streaks).

---

```
COMPOSITION: 1.5
LIGHTING: 1.0
MATERIALS: 0.8
DETAILS: 0.2
TOTAL: 3.5
TOP_5_FIXES: 1) Rebuild and re-pose the cathedral: three-quarter view with the right flank and slate roof receding, about 1.3x larger so the spires crop off the top of the frame, with real modelled depth (deep portals with gables, projecting buttresses, flying buttresses, tall crocketed spire cluster, niche statues) instead of a flat textured elevation, and replace the two untextured pale left towers with dark, detailed, taller ones (one crenellated, one spired). 2) Fix exposure and palette: lift the crushed-black foreground with much stronger sky/ambient fill and contact shadows, darken the blown-out white road slabs, add a soft key from the bright upper-left sky, remove the cold blue monochrome grade and bring in warm brown earth, ochre grass and leaf colours. 3) Replace the ground, road and puddle: matte brown mud with pebbles, grass tufts and leaves instead of glossy black noise; a narrower path of small worn irregular cobbles with dirt-filled joints and a kerb instead of clean bevelled slabs; one smaller irregular puddle with a feathered muddy shoreline that reflects the cathedral instead of two hard-edged mirror polygons. 4) Correct the right foreground and fill the missing set dressing: shrink the oversized black stepped monument about 40% and turn it into a moulded pedestal with a Latin cross, add the second cross monument, the carved round medallion in a rubble pile, foreground boulders, the gated arch in the right wall, an enlarged collapsed terrace breach, and a denser, more varied gravestone field. 5) Replace the single blue fog blob with layered low desaturated ground mist across the mid-ground and foreground right plus base haze on the cathedral, and weather every stone surface (cracks, chipped edges, moss, rain streaks, cavity dirt), with a detailed Gothic mausoleum (dark slate roof, iron cresting) and bark-textured tapered trees with fine twigs.
```
