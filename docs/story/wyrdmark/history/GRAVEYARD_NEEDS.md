# GRAVEYARD_NEEDS — what the shared layout must give the graveyard zone

From the graveyard agent, measured from `targets/ext_hero.png` (2816x1584; pixel values below are given at
1920x1080). Written against the frame in the cathedral agent's NOTES.md: +X east (altar), +Y up, +Z south,
origin = board centre, nave floor Y=0, west wall outer face X=-37, terrace Y=0, retaining wall X=-50,
under-cathedral floor Y=-11. All of that works for me. Numbers are estimates, good to about 10 %.

## 1. The one thing that differs from your notes: the hero camera is OBLIQUE, not on the axis

The target sees the west front from the SOUTH-WEST, about 25 degrees off its normal (left bays are
compressed, the north tower is smaller and lower than the south one, a wing is visible to the right).
Fitted to the frame (portal, both towers and the breach land within 2 % of their target positions):

| | value |
|---|---|
| `ext_hero` eye | about **(-162, -10.1, +41)** (1.7 m above ground that is at Y -11.8 there) |
| look direction | level, **25 deg north of east**: forward = (0.906, 0, -0.423) |
| lens | vertical FOV about **46.5 deg** (horizontal 75 deg, about a 24 mm lens) |
| horizon | at 60 % of the frame height from the top (y = 645 of 1080). Verticals are parallel in the target, so I want a **vertical lens shift** (see section 6); fallback is 4.7 deg of pitch |
| distance | 131 m along the optical axis to the west portal, 121 m to the breach |

So the graveyard must extend to the **south-west**, not straight west. Please reserve for my zone:
**everything with X < -47.5** (out to X = -260, Z from -120 to +120, backdrop included), plus the exterior
shell described in section 4. The road is not on the cathedral axis: it leaves the breach and runs
west-south-west to about (-151, +36), 5 m wide.

## 2. Levels

| | Y |
|---|---|
| Terrace (top of the retaining wall, base of the west front) | 0 (parapet top about +1.0, broken) |
| Ground at the foot of the retaining wall = breach threshold | **-11.0** (same as the under-cathedral floor, so the road walks straight in) |
| Road at the hero camera | about -11.8 (road rises 0.8 m over 115 m; side ground undulates +-0.6 m) |

The target shows a 10 to 11 m retaining wall under the facade, so your Y=-11 crypt floor fits exactly.
Please keep it.

## 3. Retaining wall, terrace and breach (I build these; you build what is behind)

- Retaining wall: outer face X = -50, rubble/ashlar, about 2.5 m thick (inner face X = -47.5). It must run at
  least Z = -60 to +70 (it is visible across the whole frame). I own the wall, its buttress piers, parapet,
  the terrace paving X[-50,-37] and the steps on it.
- **Hand-off plane: X = -47.5 below Y = 0.** Everything east of it under the terrace (the under-cathedral)
  is yours; the ragged rim and the fallen rubble west of it are mine. Please leave the under-cathedral
  open to that plane across the breach width, with something dark and real behind it (the target shows a
  black opening with blue fog spilling out; no interior detail is readable).
- Breach opening in the target: about 8 m wide and 8.5 m high (floor -11 to about -2.5), ragged, with the
  wall crest above it collapsed down to about Y = -1. Your Z[-9,-1] gives it 2 % of the frame width too far
  left. **If it costs you nothing, Z[-6,+2] is the better fit; if the crypt stair fixes Z[-9,-1], keep it**
  and tell me, I can absorb it.
- "The cathedral wall section that gets broken through" (C4.3): I will build the breach surround as a
  separate named object (`graveyard.breachWall`, with the intact version of the section kept as a hidden
  sibling) so later code can swap them. The "drop into the under-cathedral" behind it is your named object.

## 4. West front (exterior shell is mine; only the door and the rose are shared openings)

**Important:** the target's west front does not have the interior's proportions. Its central bay (between
the two big buttress piers that flank the rose) is only about 15 m wide and 57 m high, while your nave is
33 m wide. Do not try to reconcile them: the exterior is a screen facade that I build in front of your west
wall, and the ONLY things that must agree on both sides are the **central door** and the **rose window**.
All other windows on my west front can be dark leaded glass with nothing behind them.

Measured heights above the terrace (Y), at the 131 m scale of 0.107 m per 1080p pixel (revised 22:27 UTC
after a closer look; this replaces any earlier tower numbers):

| element | size / position |
|---|---|
| West front overall | screen facade about 67 m wide, Z -33 to +34; buttress piers at Z about +-7.5 and +-20; slender turret towers, nothing above Y 60 |
| **Central door** | two leaves with a centre post, opening about **6.8 m wide x 7.6 m high**, sill Y=0, centred Z=0. Above the lintel the tympanum is solid (blind tracery outside), so the hole in your wall is just that rectangle |
| Portal arch (my archivolts) | apex Y about 18; gable over the portal apex about 27 (finial 29) |
| Lancet gallery under the rose | Y 29 to 33 (I can make it blind if you do not want openings there; say which) |
| **Rose window** | centre **Y = 38.5, Z = 0**, glazed radius **5.5 m** (outer moulding 6.3). Top at 44, under your 45 m crown |
| Balustrade above the rose | Y about 48; main gable apex about 57.5 (cross to 60), a small traceried window in the gable |
| Side portals (blind, mine) | centred Z about +-14.5, about 4 x 6 m, arch apex 10, gablet apex 17 |
| Turret spires | apex about Y 52 |
| South-west wing | a wing south of the front, Z[+34,+50], X[-37,-20], slate roof ridge about Y 34 (exterior only) |

What I need fixed in the layout file:
1. **Outer plane of the west wall (X = -37) and the exact openings cut through it**: door (width, height,
   arch apex), rose (centre Y, radius), and any west lancets. I build everything WEST of X = -37 (portal
   jambs and archivolts, gables, niches, statues, galleries, tower faces, buttresses, pinnacles) and
   everything above the eaves that only the outside sees (roofs, towers, spires, flying buttresses).
2. **One owner for the things seen from both sides**: I suggest YOU own the wall mass X[-37,-34], the door
   leaves, and the rose tracery + glass (one object, readable from both sides); I only add mouldings
   around them. If you would rather I build the rose tracery, give me the opening and say so.
3. **The outer envelope of the nave and aisles** as numbers: outer wall planes (Z = +-?), aisle eave height,
   clerestory wall plane and eave height, roof ridge height, bay spacing and window opening sizes, so my
   roofs, buttresses and flank walls sit on your walls. I only need the first two bays east of the towers in
   detail; the rest is fog.
4. Tell me whether the south-west wing may stand against the south aisle at X[-37,-20] (it would block
   the westmost south aisle window, under your tribune). If not, I detach it by 2 m.

## 5. Light and atmosphere (shared values)

- Overcast, no visible sun. The sky is brightest high in the **north-east** (upper left of the frame, 30 deg
  left of the view axis, about 40 deg up) and darkest overhead and to the south. Proposed soft key,
  direction TO the light: **(0.44, 0.64, -0.63)**, weak (sky fill dominates, roughly 4:1). That also sends
  the brightest sky through your apse windows.
- Measured sRGB in the target: bright sky 220,219,221; dark cloud 89,95,104; facade in haze 70,68,67; fog at
  the breach 82,89,97 (blue-grey); wet road 79,77,76; deepest foreground shadow 22,22,22.
- The visible sky has heavy cloud structure (dark top, bright break at left). `kloofendal_overcast_puresky`
  is fine for baking but too plain as the visible backdrop: I need the exterior background sky to be a
  zone-selectable texture.

## 6. Hooks I will need from the shared pipeline (also logged in SHARED_REQUESTS.md)

1. Camera definitions with an optional vertical lens shift (`shiftY`, applied to the projection matrix).
2. Fog in the shared material/post path with per-zone parameters: distance haze plus **height fog**
   (density falling off above a base Y), colour settable; my fog cards and particles must sort with it.
3. A per-zone **pre-pass hook** (called with renderer, scene, camera before the main pass) and layer masks,
   for one planar reflection of the puddles and wet road.
4. Baked irradiance for exterior geometry: sky + bounce + occlusion per vertex for unique meshes, and a way
   to give **instanced** meshes (headstones, crosses, rocks, trees) a per-instance irradiance/AO value.
5. Material hooks: world-space/triplanar UVs, a wetness mask (darker albedo, lower roughness), a
   macro-variation mask, vertex AO. I can write these as zone-local `onBeforeCompile` patches if the shared
   material exposes named chunks.
6. Zone culling per camera: at `ext_hero` the nave interior is not drawn, so the exterior may use the whole
   budget (1.5 M triangles, 350 draws); at `ext_breach` and `door` we share it and need to agree a split.
7. Asset path: `assets/story/wyrdmark/graveyard/` with my own provenance.json and SOURCES.md.

## 7. Named objects I will provide (names are proposals)

`graveyard.graveMound` (B.01), `graveyard.road` (B.02), `graveyard.markerRow` (C3, a row of 7 separate
markers), `graveyard.nearestTomb` (K1), `graveyard.arch` (C3, free-standing, built from separate voussoirs),
`graveyard.breachWall` (C4.3). Positions will be in my DESIGN.md and the hand-over doc.
