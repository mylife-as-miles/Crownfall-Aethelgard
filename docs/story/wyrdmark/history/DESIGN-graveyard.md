# Graveyard zone — design (phase 0)

World frame is the shared one: +X east (altar), +Y up, +Z south, metres, origin at the board centre, nave
floor and terrace at Y = 0, under-cathedral floor at Y = -11. The graveyard is everything west of
X = -47.5 plus the cathedral's exterior shell.

## 1. Hero camera fit (ext_hero, from targets/ext_hero.png)

- Eye C = (-162, -10.1, +41); forward f = (0.906, 0, -0.423) (25 deg north of east); right r = (0.423, 0, 0.906).
- Vertical FOV 46.5 deg, horizon at 60 % of frame height (vertical lens shift 0.10 of the frame, or 4.7 deg pitch).
- A point seen `d` metres ahead and `s` metres to the right is at C + d*f + s*r. All positions below use that.
- To be re-fitted with a 50 % overlay once the blockout exists; theta may end up 15-25 deg.

## 2. Plan (positions in world X, Z; ground Y from the terrain function)

| Object | d, s from camera | World X, Z | Size | Notes |
|---|---|---|---|---|
| Puddle (hero) | 6.9, -0.9 | -156.1, 37.3 | 3.2 x 2.0 m | reflects the west front; two smaller ones beside it |
| `graveyard.graveMound` (B.01) | 6.5, -3.2 | -157.5, 35.4 | 2.2 x 1.1 x 0.45 m | wet heaped soil, separate mesh, loose clods |
| Broken pedestal | 7.7, -5.2 | -157.2, 33.0 | 1.3 m square, 1.5 m high | cracked, tilted |
| `graveyard.nearestTomb` (K1) | 12, -5 | -153.2, 31.4 | 2.4 x 1.0 m chest on a 2.9 m plinth, lid at 1.1 m | separate mesh, lid separate |
| Tall cross monument | 9.65, +5.5 | -150.9, 41.9 | 4.2 m | pedestal, scrolled cap, cross |
| South boundary wall + iron gate | 6..14, +7.5 | about -151, 44 | 4.5 m high | arched gate opening, pier with cap |
| Fallen carved roundel | 14.8, +4.7 | -146.6, 39.0 | 1.1 m dia | leaning on broken drums |
| `graveyard.road` (B.02) | starts at 11.7, 0 | -151.4, 36.0 -> -50, -5 | 5 m wide, 110 m | flagstones with kerbs, slight S-bend |
| Mausoleum + fence | 26, -12.6 | -143.8, 18.6 | 4 x 4 m, 6 m high | hipped slate roof, iron cresting, spear fence 9 x 9 m |
| `graveyard.markerRow` (C3) | 22..40, -4.5 | -143.9, 29.6 -> -127.6, 22.0 | 7 markers, 2.6 m apart | each its own mesh, mixed headstones and crosses |
| Second cross monument | 24.7, +11.3 | -134.8, 40.8 | 6.4 m | |
| `graveyard.arch` (C3) | 58, -6.9 | -112.4, 10.2 | 6 m wide, 9 m high | free-standing, separate voussoirs |
| North boundary wall | 18, -14..-30 | about -150, 18 westward | 3 m high | ruined in places |
| Retaining wall | 118 | X = -50, Z -60..+70 | 11 m + 1 m parapet, 2.5 m thick | buttress piers every 8 m, blind niches |
| `graveyard.breachWall` (C4.3) | 121, +6 | X = -50, Z -9..-1 (layout decides) | 8 x 8.5 m hole | rubble fan 10 m out |
| South wall rising to the terrace | 60..118, +15..+30 | from (-100, 45) to (-50, 30) | 5 to 11 m | the right-hand wall with capped piers |
| Bare trees (hero) | left 10..30, right 8..25 | see tree list | 9-16 m | 3 foreground, 8 midground, tree line beyond |
| Distant towers | 250-400 | X about +60..+150, Z -150..-250 | 40-60 m | two fogged silhouettes left of the cathedral |

Filler density (seeded scatter with exclusion around the road and the named objects): about 40 tomb
chests, 140 headstones, 35 crosses, 12 pedestal monuments, 300 scan rocks, 2,000 rubble stones, 6,000 leaf
cards, 9,000 dead-grass tufts, concentrated within 60 m of the road and thinning into fog.

## 3. Terrain and road

- One heightfield function `groundY(x, z)` (pure, seeded, shared by scatter and cameras): base slope -11.8 at
  the camera to -11.0 at the wall, fbm undulation +-0.4 m, grave mounds, road bed cut, puddle hollows, a
  rise to the south wall.
- Mesh: three rings (0.25 m cells within 35 m of the hero foreground and along the road, 1 m to 120 m, 4 m
  beyond), about 220 k triangles, skirts hidden under the walls.
- Material: one splat shader. Layers: wet mud (brown_mud_03), dark soil (brown_mud_02), stony mud
  (brown_mud_rocks_01), leaf litter (forest_leaves_03), rubble near the breach. Weights from noise +
  slope + distance to road/puddles, height-blended with each set's displacement map. World-space UVs at two
  scales (2 m and 7 m) mixed to break tiling. A wetness field (0..1) darkens albedo and lowers roughness.
- Road: about 1,100 individual flagstones (0.5-1.6 m, 12 cm thick, 1.5 cm bevel, tilt +-1.5 deg, some
  sunk, cracked, missing or pulled out and lying loose), kerb stones both sides. One merged mesh, one
  material: world-space stone (rock_01 + dirty_concrete), per-slab tint and UV offset, wet tops.
  The road stays a separate named object with the slab transforms kept in userData.

## 4. Models built in code (all bevelled, chipped, seeded)

Shared building blocks (zone-local until F0's kit is known): bevelled block, moulding-profile sweep
(straight and around a rectangle), lathe, pointed-arch extrusion, damage pass (corner chips, vertex noise,
crack decals), triplanar stone material.

1. Tomb chests: 3 body types x 3 lid types (flat ledger, coped ridge, moulded slab), panelled sides,
   stepped plinth; states: intact, lid shifted, broken end.
2. Headstones: round, shouldered, pointed-gothic, cross-headed, small footstones; engraved-line normal
   map; lean and sink variation.
3. Crosses: plain Latin, trefoil-ended, ring cross; on stepped bases.
4. Pedestal monuments: die + cornice + urn or cross; the two hero cross monuments; the broken pedestal.
5. Mausoleum, its roof, cresting, door grille; spear fence and stone posts (instanced bars).
6. Ruined arch: clustered piers with bases and capitals, arch ring of separate voussoirs, ragged rubble
   crown.
7. Walls: boundary wall segments with coping, capped piers, ruined ends; arched gateway; the retaining
   wall with battered base, buttress piers, blind niches, string course, broken parapet.
8. Breach: wall face rebuilt from individually displaced blocks around a noise outline, exposed rubble
   core, fallen blocks, plus the intact twin of the section (hidden).
9. West front (largest job; prototype started in scratch/proto/facade.js): central portal with stepped
   jambs, colonnettes, 5 archivolt orders, trumeau, blind-tracery tympanum, crocketed gable with rosette;
   two major buttress piers with gabled statue niches and pinnacles; lancet gallery; rose with real bar
   tracery (12 petals, two rings); balustrades; main gable with traceried window, crockets and cross;
   recessed side bays with superposed arches, side portals, flying arches; turret towers with spirelets;
   the south-west wing with slate roof and cresting. Built from a small set of instanced parts (pinnacle,
   crocket, niche, statue, colonnette, baluster, lancet tracery, ashlar wall panels).
10. Bare trees: skeleton generator (trunk + recursive forks with gravity/phototropism and crooked
    segments), swept tapered tubes down to 2 cm, bark material; the finest twigs as alpha-tested cards
    rendered from the same generator (no hand-painted or generated images). 5 unique trees, instanced.
11. Dead grass tufts and leaves: instanced crossed blade cards and single leaf cards (procedural shapes).

## 5. CC0 scans (Poly Haven; see intake list in NOTES.md and assets-public/.../graveyard/provenance.json)

Rocks and rubble: rock_07, rock_09, stone_01, boulder_01, rock_moss_set_01/02, namaqualand_stones_01,
moon_rock_01. Wood: tree_stump_01, dead_tree_trunk, dry_branches_medium_01, root_cluster_01. Statues on the
west front niches: gothic_statue. Gate: large_iron_gate. Grass: grass_medium_02 (a few tufts kept).
Effigies / angels for the alt target: look at Smithsonian Open Access and threedscans.com later; shrouded
figures in code if nothing fits.

## 6. Lighting for an overcast exterior

- Baked, per vertex (F0's bake): sky irradiance from the HDRI with full occlusion + one bounce, stored as
  irradiance and dominant direction so normal maps still shade. Instanced props get one sample per instance
  plus a baked per-vertex AO in the shared geometry (AO in object space survives instancing).
- A weak directional bias toward (0.44, 0.64, -0.63) comes from the HDRI itself (rotated so its brightest
  band sits north-east). No real-time lights. No real-time shadows: contact AO in post + baked AO.
- Specular: PMREM of the same sky; wet surfaces read it directly, so the road picks up the pale sky sheen.
- Tone: the target is low-key (deep shadow 22, facade 70, sky 220 sRGB). Grade in the shared post.

## 7. Fog and sky

- Sky: visible backdrop from the tone-mapped 8k of the chosen HDRI (kloppenheim_07_puresky or
  overcast_soil_puresky), cropped to the upper hemisphere, rotated to put the bright break upper-left;
  a darkening gradient toward the zenith as in the target.
- Analytic fog in the material/post path: exponential distance haze (visibility about 350 m, blue-grey
  0.32, 0.35, 0.38 linear-ish) + height fog (dense below Y = -8, e-folding 3 m) integrated along the view
  ray, so the facade lifts toward grey and the ground mist pools.
- Ground mist structure: 40-60 large soft camera-facing cards with a noise texture, depth-faded (soft
  particles), drifting slowly on the fixed clock; thicker at the breach (blue spill) and in the hollows.
- Light bloom on the bright sky only; no god rays outside.

## 8. Wetness and puddles in real time

- Wet ground and stone: wetness mask -> albedo x0.6, roughness down to 0.12-0.3, normal flattened a little;
  reflections from the sky PMREM. Cheap and view-independent.
- Puddles: flat water quads slightly above the hollows. Fresnel reflection from ONE planar reflection
  target (512-1024 px, scene mirrored about the puddle plane, only layers: sky, west front, trees, big
  monuments), depth-based edge fade to wet mud, dark tint for depth, faint ripple normal. All puddles share
  the plane height where possible so one pass serves them; puddles off that plane fall back to the PMREM.
- The wet road uses the same planar target at grazing angles when the quality switch allows, else PMREM.

## 9. Budget plan for ext_hero (interior culled)

| part | triangles | draws |
|---|---|---|
| West front + wing + roofs | 450 k | 45 |
| Terrain + road + walls + breach | 380 k | 25 |
| Monuments, tombs, markers (instanced kits) | 200 k | 40 |
| Scan rocks and rubble (instanced, decimated to 1-6 k each) | 180 k | 20 |
| Trees (5 unique x instances) + twig cards | 220 k | 12 |
| Grass, leaves, fog cards, puddles, sky | 60 k | 12 |
| Total | about 1.5 M | about 155 (+ reflection pass about 40) |

Textures: 15 graveyard sets at 2K (diff + nor + arm; displacement only for 3 terrain sets), re-encoded
before ship (WebP now, KTX2 if F0 supports it). Target under 45 MB shipped for this zone.

## 10. Named objects for the script

`graveyard.graveMound`, `graveyard.road`, `graveyard.markerRow` (children `marker_0..6`),
`graveyard.nearestTomb` (children `chest`, `lid`), `graveyard.arch` (children `pier_n`, `pier_s`,
`voussoir_0..n`, `crown`), `graveyard.breachWall` (children `broken`, `intact` hidden, `rubble`).

## 11. Gameplay cameras

- `ext_road_low`: on the road at about (-149, 35), 0.35 m above the flags, looking up the road at the
  breach and the west front, the grave mound in the left foreground.
- `ext_breach`: at about (-64, -3), eye 1.6 m, looking into the breach, wall rubble filling the frame.
- Close-up cameras for judging surfaces (instead of crops): `ext_c1` tomb chest at 2 m, `ext_c2` road and
  puddle at 1.5 m, `ext_c3` portal from the terrace.
