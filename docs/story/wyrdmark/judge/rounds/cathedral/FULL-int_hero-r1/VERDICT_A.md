# VERDICT A — FULL-int_hero — round 1

Judged from: target.jpg, ref1_cathedral-a-12, ref2_cathedral-b-30, ref3_cathedral-b-52, current_full, current_pier, current_altar, current_board. No previous verdict (round 1). Pixel regions are in the 1920x1080 frame of current_full / target unless a close-up is named.

Overall: the broad idea is right (elevated view down a nave, checkerboard, pews, black altar, rose window, candles, cool shaft), and the night mood is in the right family. But the architecture is a simplified box version of the target, the foreground third of the target is missing, and the close-ups show game-prototype materials (plain cylinders, flat orange metal, line-drawn reredos, pixel-grid glass) that do not hold up beside the target or the video frames.

---

## COMPOSITION (gaps)

1. **Foreground is missing.** In the target the bottom third is the strongest structure in the frame: a balustraded stone staircase descending at (0-900, 690-1080) with newel posts at (365,740), (530,800), (885,900), a second balustrade run at (880-1500, 960-1080), and a right-hand balustrade at (1450-1640, 790-1080). In the current frame, y > 950 is almost solid black with only a 80 px balustrade fragment at (30-110, 890-960) and unexplained bright blocks at (1840-1920, 1010-1080). Build the stair, its landing walls and all three balustrade runs, and light them enough to read.
2. **Collapsed floor / undercroft pit missing.** Target has a broken hole at (1000-1400, 760-1080) with a cracked white slab overhanging at (1175-1340, 830-910), and undercroft columns and arches visible below at (1010-1400, 900-1080). The current board just ends in a stepped edge at (600-1430, 830-960) over black. Model the pit, the broken slab edges and the undercroft arcade.
3. **East end is the wrong shape.** Target: polygonal apse with tall lancet bays and a ribbed semi-dome converging above the rose window (900-1400, 0-330). Current: a flat end wall under a plain pointed barrel (890-1300, 0-330), with flat blind lancets drawn on it at (920-1260, 215-370). Rebuild as a polygonal apse with wall shafts and vault ribs.
4. **Rose window position.** Target centre about (1172, 255), diameter about 165 px. Current centre about (1090, 255), diameter about 150 px. The whole east-end axis sits about 80 px too far left, so the camera yaw/position is off: the target looks slightly from left of the axis so that the vanishing point sits right of frame centre. Shift/yaw camera until rose, altar and board axis land on x about 1140-1170.
5. **Altar too small and too low.** Target slab (1065-1215, 465-535), about 150 x 70 px, on a broad stepped dais (1030-1220, 535-570) with balustrades left (940-1040, 515-560) and right (1225-1330, 520-560). Current slab (1010-1140, 505-550), about 130 x 45 px, and it sinks into the haze. Raise the dais, enlarge the altar about 1.3x.
6. **Checkerboard tile count and scale.** Target: about 6 tiles across and about 10-11 rows, large slabs (front tiles about 180 px wide). Current: about 9 across and about 14 rows, front tiles about 120 px. Reduce to 6 columns of larger tiles; the board should run from (560-1340, 900) to the altar steps at y about 565 (current far edge y about 595).
7. **Pew blocks.** Target: about 10 pews each side, set close against the board edge, left block (400-985, 555-760) and right block (1150-1440, 565-830), with several knocked askew. Current: pews are a dark mass, left block (300-890, 575-800) barely separable, right block (1255-1560, 580-800) pushed further from the board and starting further back. Match count, spacing and offsets; break the regularity.
8. **Pier rhythm and bulk.** Target near-left pier (400-530, 235-690), near-right pier (1500-1650, 200-720) and a huge cropped pier at far right (1700-1920, 0-900) and far left (0-180, 0-800). Current near-left (335-470, 250-740) is close; near-right pair (1480-1560) and (1620-1790) are reasonable; the far-left foreground pier is only a sliver (0-85, 430-800) and the far-right one is lost in black (1800-1920). Bring the two framing piers into the frame edges as in the target.
9. **Triforium and clerestory.** Target shows a balustraded triforium gallery on both sides (600-1000, 60-260) and (1340-1500, 40-330) with clerestory lancets above (820-990, 0-200). Current upper walls (480-890, 0-400) are near-black with only arch outlines; no gallery balustrade, no readable clerestory glass. Add the gallery level with balustrade and lit clerestory windows.
10. **Left aisle.** Target left aisle bay shows a large four-light traceried window (205-355, 175-545), a gabled wall tomb/shrine (285-400, 480-680), a second window (615-650, 310-505) and a second shrine (530-610, 430-600). Current has one dark window (165-290, 190-520), blank ashlar below, and no shrines. Add both shrines and the second window.
11. **Right aisle.** Target shows a tall window (1665-1730, 240-530) and a shrine at (1640-1690, 480-650). Current right aisle (1790-1920, 300-700) is blank wall plus one dark slit window (1795-1840, 300-510).
12. **Extra object not in the target:** large statue at lower-left (55-225, 695-875) and a dark figure/shape at lower-right (1760-1900, 790-1000). Remove or relocate; the target statues stand on plinths at (775,520), (1455,575), (968,480), (1280,465).
13. **Chandeliers:** target has about 7 tiered iron chandeliers on long visible chains at (655,285), (737,360), (900,378), (840,380), (1470,305), (1340,378), (1300,410). Current has about 10 wide flat hoops, e.g. (360-510, 335-375), (610-710, 330-355), (1350-1460, 315-345), (1470-1650, 325-360), which are much wider than the target fixtures (target largest about 95 px wide; current largest about 180 px) and have no visible chains.

## LIGHTING (gaps; judged as night against the video frames)

Good: clearly night, not a tinted day render; warm candle pools against cool moon; a real focal opening with a volumetric shaft (1000-1160, 300-600) and the rose tracery projected on the floor (900-1300, 640-900), which is a strong touch; many small flames.

1. **Crushed blacks.** Bottom band y > 950 across the whole width, lower-left (0-560, 780-1080), lower-right (1440-1920, 800-1080), upper-left vault (0-620, 0-250) and upper-right (1500-1920, 0-280) are at or near pure black with no readable form. Night is not black: add low cool bounce/ambient (moonlight through clerestory and aisle windows) so the stair, pit, vault ribs and aisle vaults read at about 5-10% luminance.
2. **Black tiles are dead.** In current_board the black squares are flat #000 with no veining, no specular and no reflection, so the board reads as white tiles floating over a void. The brief asks for a floor that picks up wet-looking reflections of the lights. Add glossy/SSR or planar reflection: candle streaks, the rose window and the shaft should reflect in the black marble (target shows soft sky reflection on tiles at (700-1100, 640-900)).
3. **No candle reflections on any floor.** Aisle flagstones at (80-340, 700-760) and (1580-1900, 650-760) show diffuse pools only. Lower roughness with a wet/polished variation map.
4. **Rose window is soft and partly blown.** (1015-1165, 180-330) is a pale lavender blur; tracery is thin and low-contrast and the centre nearly clips. Reduce bloom on it, deepen the leading, keep glass colour saturation (target reads red/blue/white panes with dark stone tracery).
5. **Side windows are nearly black.** Left window (165-290, 190-520) and the aisle windows in current_pier (540-610, 380-680) show dim pixel glass with no cool spill into the aisle. As moonlit openings they should glow faintly and throw cool light onto sills, jambs and floor.
6. **Shaft is a single narrow cone.** It works, but the video frames have broad layered haze in front of the opening with several shafts; here the haze stops at about y 600 and the nave air is otherwise clear. Add wider low-density haze through the crossing and faint secondary shafts from clerestory lancets.
7. **Whole frame is soft/blurry.** Heavy bloom plus low-resolution look makes edges mushy everywhere (compare pier edges at (340-470, 250-740) with the target's crisp shafts). Lower bloom radius/intensity, render at native resolution with proper AA.
8. **Candle flames are bloom blobs.** In current_pier (720-750, 240-300) and (1290-1320, 320-380) the flame is a white capsule with a round halo, with no flame shape, no orange core gradient and no flicker falloff on the wax. Use flame sprites/meshes with HDR emissive gradient and a smaller, tighter glow.
9. **Warm pools lack shadowing.** Candle point lights light the wall evenly (e.g. (90-340, 560-720), current_pier right wall (1260-1850, 560-1000)) with no contact shadows from sconces, shafts or pews. Enable shadows on at least the nearest practicals and add AO.
10. **Palette split is too hard.** Upper nave is flat steel-blue (890-1300, 0-330), lower is orange; there is no gradient where they mix. The video frames are dominated by amber with the cool light confined to the opening. Pull the vault ambient down in saturation and let warm light climb the piers.
11. **Altar and reredos are underlit.** In current_altar the altar front (510-1450, 520-900) is a black rectangle and the reredos niches are black holes. The target's reredos is the warm bright focus under the rose window (1040-1300, 370-500). Put candle banks on and around the altar and light the reredos.

## MATERIALS (gaps)

1. **Pier stone (current_pier).** Shafts are plain smooth cylinders with a blurry, low-frequency mottled noise texture, stretched vertically, with no coursing joints, no drum joints and no normal detail. Target piers are coursed ashlar drums with tooling, chipped arrises, dark staining and deep gouges. Use a tiling ashlar/drum material with real joints, a strong normal/height map, edge wear and dirt in the recesses.
2. **Capitals and bases.** Capitals are a single torus ring (current_pier (780-1240, 70-150)); bases are a plain octagonal stack of three blocks (current_pier (570-1440, 740-1080)). Add moulded bell capitals with abacus and foliate carving, attic base mouldings (torus-scotia-torus) and a chamfered plinth.
3. **Wall ashlar.** Blocks are oversized (about 0.5 x 1 m apparent), uniform, and the pattern repeats; mortar joints are flat painted lines. Target walls are finer coursed stone with string courses, blind arcading and damage. Reduce block scale, add height-based joints, string courses, staining streaks.
4. **Black marble.** Tiles in current_board are pure black with zero visible veining or gloss. Target black marble has white veining, cracks and satin reflection. The altar sides in current_altar (1300-1450, 530-860) show gold veining but the front is flat black. Use one consistent veined black marble with roughness about 0.15-0.3.
5. **White marble.** Acceptable veining but matte and chalky, with identical texture per tile (repeat visible across current_board). Add per-tile UV offset/rotation, gloss, chips and cracks along edges.
6. **Tile slabs are unnaturally thick.** In current_board the front tiles show about 25 cm vertical faces (e.g. (630-880, 870-960), (890-1340, 980-1080)) with clean box edges. Target slabs are thinner with broken, irregular edges and bedding rubble under them.
7. **Metalwork is flat orange plastic.** Sconce backplates (current_pier (790-800, 315-410), (1232-1245, 385-485)), candelabra stands (current_altar (175-225, 720-880), (1690-1830, 720-1010)) and chandelier hoops (current_board (1390-1920, 20-110)) are saturated yellow-orange with no texture, no roughness variation and low-poly facets. Target ironwork is near-black wrought iron with scrollwork. Replace with dark forged-iron material (metallic, rough, rust/soot) and add modelled scrolls, drip pans and chains.
8. **Pews.** Maroon/red box shapes with glowing red edges (current_board (1450-1900, 560-940), (130-300, 430-530)). Target pews are brown oak with shaped bench ends, panelled backs and worn varnish. Fix albedo (dark brown, not red), add bench-end profile, panel grooves, wood grain normal.
9. **Stained glass.** Aisle windows are a pixel grid of coloured squares (current_altar (375-460, 235-590), current_pier (1240-1290, 190-530)) with no tracery. Target has four-light windows with cusped tracery heads, leading and figural panes. Replace texture and model stone mullions/tracery in relief.
10. **Rose window.** Flat textured disc with painted hairline tracery; no stone depth, no moulded surround beyond one ring. Model the tracery spokes and cusps as geometry in front of the glass.
11. **Reredos (current_altar).** A brick wall with thin dark line triangles as "gables" (540-960, 250-420) and small box finials, over flat black pointed niches. This is placeholder geometry. Target reredos is a carved, gabled, crocketed stone screen with figures in niches and a tall central canopy. Needs a full remodel.
12. **Altar sigil.** White flat line decal (cross over a square with two diagonal bars, current_altar (575-1290, 560-810)), with uniform width and no depth. Target sigil is a fine engraved/inlaid silver monogram with radiating scratches on polished black stone. Redo as an engraved normal + metallic inlay and match the target glyph.
13. **Statues.** Grey unlit-looking scans with white blown bases (current_full (60-220, 700-870); current_altar (180-400, 450-720)) that do not sit in the lighting; they look pasted in. Give them the same stone material response as the architecture, fix the white base, and put them on moulded plinths.
14. **Altar steps / chancel floor.** In current_altar the step nosing glows dark red (0-1920, 880-1010) and the chancel floor is a generic paver texture. Target steps are grey worn stone. Fix albedo.
15. **Candles.** White capsules with no wax drips, no holders on the floor ones (current_pier (1470-1530, 960-1000)); they emit from bare floor. Add wax pooling, varied heights, small dishes.
16. **No wear or damage anywhere.** Target surfaces are chipped, cracked and soot-stained; every current surface is clean and uniform.

## DETAILS (gaps: present in target, absent or wrong in current)

- Structural cracks and spalled chunks on piers: target (430-470, 380-520), (1560-1640, 300-620), (1770-1840, 250-560). None in current.
- Rubble and fallen blocks on the floor: target (180-440, 650-760), (560-700, 590-650), (1440-1720, 700-880), (1330-1420, 850-900). None in current.
- Toppled column fragments / leaning slabs: target (640-680, 570-640), (860-900, 520-565). None.
- Broken and displaced pews with debris on seats: target (1150-1440, 690-830), (1470-1720, 700-870). None.
- Stair balustrades with turned balusters and capped newels (foreground). Missing.
- Undercroft columns and arches visible through the pit. Missing.
- Triforium balustrade and its small candle lights (700-1000, 60-260). Missing.
- Vault ribs, bosses and wall shafts. Missing (plain barrel).
- Gabled wall tombs/shrines with effigy niches in both aisles. Missing.
- Statue canopies and moulded plinths; target has four robed figures flanking the nave and altar. Current statues are armoured/crowned figures of a different character and in different places.
- Altar-rail balustrades either side of the dais. Only a faint stub at (1225-1290, 540-560) and (865-900, 540-555).
- Reredos sculpture, pinnacles, central gabled canopy. Missing.
- Chandelier chains, tiered arms, drip pans. Missing; hoops only.
- Wall sconces: present, but as flat plate + stick; target has scrolled iron brackets with drip pans.
- Standing candelabra near the altar: present (good), but wrong material.
- Floor candle clusters: present and numerous (good, matches the video's density), though they are single identical capsules, never clustered banks of varied heights.
- Engraved floor pattern near left pier base in current (855-905, 175-200 in current_board) has no counterpart in the target.
- Cracks in tiles (target (690-830, 850-900), (1180-1330, 860-900)). Only one split tile in current_board (890-1080, 940-1080).
- Dust motes / cobwebs / hanging debris. None.

---

```
COMPOSITION: 1.7
LIGHTING: 1.6
MATERIALS: 0.9
DETAILS: 0.3
TOTAL: 4.5
TOP_5_FIXES: 1) Build the missing foreground third: balustraded stone stair at (0-900, 690-1080), right and bottom balustrades, and the collapsed-floor pit with broken slab edge and undercroft arches at (1000-1400, 760-1080); lift ambient so y>950 and both lower corners are readable instead of pure black. 2) Rebuild the east end and upper nave: polygonal apse with ribbed vault and wall shafts instead of the flat wall and plain barrel at (890-1300, 0-370), a carved gabled reredos with figures instead of line triangles, altar enlarged about 1.3x on a raised dais, triforium balustrade and lit clerestory, and re-aim the camera so the rose/altar axis sits at x about 1150-1170. 3) Replace placeholder materials: coursed ashlar drums with real joints, normal detail, moulded capitals and bases on the piers; dark wrought iron (not flat orange) for sconces, candelabra and chandeliers with chains and scrollwork; brown carved oak pews instead of red boxes; real traceried stained glass instead of pixel grids; engraved inlaid altar sigil. 4) Make the floor reflective: veined glossy black marble (currently flat #000) and polished/wet flagstones with SSR or planar reflections so candles, the rose window and the shaft mirror in the floor; reduce tiles to 6 larger columns with thinner, chipped slabs. 5) Add ruin detail and fix light quality: pier cracks and spalls, rubble, toppled fragments, broken pews, aisle wall shrines, statues on plinths in the target positions; cut bloom/softness, give flames real shape, enable shadows/AO on practicals, de-blow the rose window, add cool glow from aisle windows and broader haze.
```
