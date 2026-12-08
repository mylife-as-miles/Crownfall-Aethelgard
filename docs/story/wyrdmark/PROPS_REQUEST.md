# Wyrdmark: props for the creator to generate

The creator generates these props on their own accounts (17 Nov 2026: "Yh I'll do that") and hands the files over.
Agents never call a generative service. The list comes from what both judges named as missing or placeholder in
the latest rounds (`judge/rounds/graveyard/g3-full-ext_hero-night/`, `judge/rounds/cathedral/FULL-int_hero-r1/`),
and the order is the order of score impact. Use the target images (`refs/targets/ext_hero.png`,
`refs/targets/int_hero.png`) as the look. Do not feed in any frame or model from the Elderbloom village pack.

## Hand-over spec (every prop)

- Format: `.glb`, one prop per file, named as in the list (for example `pew_oak.glb`).
- Scale: real metres, +Y up, origin at the centre of the base where it touches the ground, front facing +Z.
- Triangles: up to about 40k for a one-off hero piece, up to about 12k for anything repeated (pews, headstones,
  candle stands). Send the high version if that is all the tool gives; we decimate.
- Textures: PBR, 2048 px at most: base colour, normal, and roughness/metalness (ambient occlusion optional). No
  lighting or shadows painted into the base colour: it must look flat-lit. Night lighting is added in the game.
- Weathering: old, worn and dirty, never new or shiny. Stone with chips, grime and moss in the cracks. Iron dark and
  rusted. Oak dark brown and scuffed.
- Breakable props (marked BREAK): keep the parts that break as separate meshes inside the GLB, named (for example
  `leg_fl`, `leg_fr`, `seat`, `back`), because the fight script breaks them later.
- For each file, add one line to a note: the tool, the date, and what you gave it (the prompt or the reference
  image). That goes into the asset provenance. Check that the tool's terms let you use the output in a commercial
  game.
- Put the files anywhere I can fetch them (attach them in chat, or commit them to
  `main game/public/assets/story/wyrdmark/incoming/`). We handle conversion, KTX2 textures, lighting bake and
  placement.

## Graveyard (exterior, `ext_hero`)

| # | File | What | Notes |
|---|---|---|---|
| 1 | `cross_monument.glb` | Slim stone Latin cross on a tapered stepped pedestal, about 4.5 m tall | Two stand at the right foreground of the target. Code-built stand-in in progress. |
| 2 | `mausoleum_gothic.glb` | Small Gothic mausoleum: pointed-arch door, steep slate roof, iron cresting, about 4 x 5 x 6 m | Replaces the box mausoleum on the left. |
| 3 | `chest_tomb_a.glb`, `chest_tomb_b.glb` | Two carved stone chest tombs, one with a gabled lid, about 2.2 x 1 x 1.1 m | One is "the nearest tomb" that gets destroyed: BREAK (`lid`, `body`, `plinth`). |
| 4 | `headstones_set.glb` | 6 to 8 different worn headstones and small crosses (0.6 to 1.4 m), as separate meshes in one file | Scattered by instancing; variety matters more than detail. |
| 5 | `roundel_rubble.glb` | A carved stone medallion (about 1.4 m across) lying in a pile of rubble | Target foreground. |
| 6 | `gate_arch.glb` | Stone gateway arch with a wrought-iron gate, about 3 m wide x 4.5 m | In the boundary wall behind the cross monuments. |
| 7 | `lantern_post.glb` | Iron graveyard lantern on a post, about 2.4 m | Glass panes as a separate mesh named `glass`. |
| 8 | `grave_candles.glb` | A cluster of 5 to 9 melted pillar candles with wax drips, as separate meshes | Flames are added in the game: no flame in the model. |

## Cathedral interior (`int_hero`)

| # | File | What | Notes |
|---|---|---|---|
| 9 | `pew_oak.glb` | Dark carved oak pew with end panels, about 4.5 m long | BREAK: legs, seat and back as separate meshes ("pew legs splinter"). |
| 10 | `pew_oak_broken.glb` | The same pew, broken and tipped | For the ruined rows. |
| 11 | `chandelier_iron.glb` | Tiered dark wrought-iron chandelier with candle cups, about 2.5 m across, plus a chain | No flames in the model. |
| 12 | `sconce_iron.glb`, `candle_stand_iron.glb` | Wall sconce (3 candles) and a floor candelabrum about 1.8 m | Candles as separate meshes, no flames. |
| 13 | `reredos_gothic.glb` | Carved stone reredos behind the altar: gabled canopy, pinnacles, niches with figures, about 6 m wide x 9 m | Hero piece: up to about 60k triangles is fine. |
| 14 | `altar_stone.glb` | Large stone altar on a stepped dais, about 3 x 1.4 x 1.1 m, with a carved front | |
| 15 | `wall_tomb.glb` | Gothic wall tomb: an effigy on a chest under a pointed canopy, about 3 m wide | For the aisle walls. |
| 16 | `saint_statue_plinth.glb` | Robed stone saint on a moulded plinth, about 2.6 m in total | Two or three variants welcome. |
| 17 | `rubble_set.glb` | Fallen masonry: broken voussoirs, a column drum, a shattered capital, slabs, as separate meshes | Used in both zones. |
