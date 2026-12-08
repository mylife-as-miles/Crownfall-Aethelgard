# Wyrdmark F0 is ready

- Commit: **98859aa** on branch `wyrdmark-env` (worktree `…/scratchpad/wyrdmark-env-wt`). Branch the graveyard worktree from it.
- Checks at this commit: desktop `tsc -b` clean; `shared/story/wyrdmark/*.test.ts` 4/4; test:play 1017/1017.
- First renders of the blockout (960x540, no bake yet): `…/wyrdmark-env/shots/f0/` (`int_hero.jpg`, `door.jpg`, `int_west.jpg`, `ext_hero.jpg`, `sheet_int_hero.jpg`).

## Where things are

| What | Where |
|---|---|
| **Layout contract** (coordinates both zones obey) | `shared/story/wyrdmark/layout.ts` — read its header first |
| Zone types (cameras, surfaces as data, looks, `ZoneModule`) | `shared/story/wyrdmark/zone.ts` |
| Zone registry, `buildWyrdmark(materialFor, zones?)` | `shared/story/wyrdmark/index.ts` |
| Kit: parts, sectors, candles, window lights, baked lights, fog volumes | `shared/story/wyrdmark/kit.ts` |
| Geometry helpers (uv in metres, bevels, sweeps, lathes, pierced walls) | `shared/story/wyrdmark/geo.ts` |
| Gothic generators (piers, arch mouldings, tracery windows, rib vaults, pinnacles, balustrades, iron rails, sconces, chandeliers) | `shared/story/wyrdmark/gothic.ts`, `monuments.ts` (chest tombs, effigies) |
| Shared surfaces | `shared/story/wyrdmark/surfaces.ts` |
| Seeded RNG and noise | `shared/story/wyrdmark/rng.ts` |
| **Cathedral zone** (mine) | `shared/story/wyrdmark/zones/cathedral/` + `main game/src/story/wyrdmark/zones/cathedral.ts` |
| **Graveyard zone** (yours) | `shared/story/wyrdmark/zones/graveyard/` (`index.ts`, `cameras.ts`, `blockout.ts`) + `main game/src/story/wyrdmark/zones/graveyard.ts` |
| Render pipeline, bake loader | `main game/src/story/wyrdmark/stage.ts` |
| Material library, baked-light shader patch | `main game/src/story/wyrdmark/materials.ts` |
| Zone desktop hooks (custom materials, setup, per-frame pre-pass) | `main game/src/story/wyrdmark/zone-hooks.ts` |
| Dev preview route | `main game/src/story/wyrdmark/harness.ts`, mounted from `main game/src/main.tsx` |
| Assets (scratch, served at `/assets/story/wyrdmark/...`) | `…/wyrdmark-env/assets-public/assets/story/wyrdmark/{shared,cathedral,graveyard}/`, each with `provenance.json` + `SOURCES.md` |
| Tools | `…/wyrdmark-env/tools/` |

The graveyard owner edits only `zones/graveyard/**` (both folders above). `zones/graveyard/blockout.ts` is a to-scale
first pass I wrote before the split (façade, towers, terrace, wall with breach, terrain, road, tombs, arch, mausoleum,
trees): keep, gut or delete it. It still frames the west front head-on; your oblique camera is not applied.

## Run it

Dev server (each agent its own worktree and port; the config also serves the shared scratch assets):

    cd "<your worktree>/main game"
    npx vite --config /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/vite.graveyard.config.ts --port 5341 --strictPort --host 127.0.0.1
    # (cathedral: vite.wt.config.ts, port 5340)

`vite.graveyard.config.ts` expects the worktree at `…/scratchpad/wyrdmark-graveyard-wt` and caches in `…/scratchpad/wyrdmark-graveyard/vite-cache`.

Preview: `http://127.0.0.1:<port>/?storyPreview=wyrdmark&cam=ext_hero`
- `cam=<name>` named camera; keys 1-9, 0 step through them. `pose=x,y,z,tx,ty,tz,fov` for a custom one.
- `zones=graveyard` (or `cathedral`, or both) builds only those zones.
- `q=low|medium|high` (MSAA 0/2/4). `w=…&h=…` fixed canvas size. `t=<seconds>` fixed clock (render on demand). `exp=<factor>`.
- Free-fly when the clock is not fixed: drag to look, WASD, Q/E, Shift; `C` prints the pose.
- `window.__wyrdmark`: `ready`, `cameras()`, `setCamera(name)`, `setPose([...])`, `render(t)`, `png(t)`, `stage`.

## Tools (all take the server and an output folder)

    cd /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/tools
    node shot.mjs --base http://127.0.0.1:5341 --out <dir> [--w 1920 --h 1080] [--q high] [--zones graveyard] [--tag before] ext_hero ext_road_low
    node judge-pack.mjs pair ext_hero <before.jpg> <after.jpg> --out <judge dir> --id <id> --maps <dir OUTSIDE the judge dir> --target ../targets/ext_hero.png --refs a.jpg,b.jpg --close road=<before>:<after>
    node judge-pack.mjs full ext_hero <current.jpg> --out <judge dir> --id <id> --target ../targets/ext_hero.png --refs … --close road=<render.jpg> [--prev … --prev-verdict …]
    python3 sheet.py <target> <render> <sheet.jpg> --overlay <overlay.jpg>
    python3 fetch_assets.py graveyard ph_tex <polyhaven id> 2k "<use>"      # also ph_hdri, ph_model, acg_tex (ambientCG); writes provenance
    node --import ./three-resolve.mjs --import <wt>/main-game-vr/node_modules/tsx/dist/loader.mjs stats.mts   # Node build: triangles per sector/material

- `shot.mjs` takes the shared capture lock itself (do not wrap it in `flock`). Default 1920x1080 (judged size); use `--w 1280 --h 720` or `--w 960 --h 540 --q low` for working previews. Writes `<cam>[_<tag>].jpg` + `.json` (triangles, draws, texture bytes, bake state).
- `judge-pack.mjs pair` shuffles X/Y and writes the mapping to `--maps/<id>.json`; the folder gets `files.txt` and `REQUEST.md`.
  Close-up cameras replace the old 100 % crops (`--close name=before:after`).

## How a zone plugs in (no shared edits needed)

- **Geometry**: `build(kit)` in `zones/<id>/index.ts`. `kit.sector = "yard"` (or `"facade"`; cathedral uses `"nave"`, `"under"`), then
  `kit.add(materialKey, geometry | geometry[], { name?, uv?: "box" | "keep", tess?, sector?, userData? })`. Unnamed parts merge into one mesh
  per sector and material; named parts stay separate objects (`getObjectByName`). Geometry is non-indexed position/normal/uv with **uv in metres**
  (`uv: "box"`, the default, box-maps it for you). `tess` is the largest edge for the per-vertex bake (0 = leave as built).
- **Materials**: declare surfaces as data in your module's `surfaces` (keys prefixed `graveyard.`; texture sets are folders under the asset root with
  `diff.jpg`, `nor.jpg`, `arm.jpg` or `rough.jpg`). For anything data cannot describe, set `kind: "custom"` and register a factory under the same key in
  `main game/src/story/wyrdmark/zones/graveyard.ts` (`materials`). The factory gets `texture()`, `standard(spec, extra)` and `track()`;
  `extra = { key, onCompile(shader) }` edits the shader of a bake-lit standard material (wetness, triplanar, vertex AO): in it `vWy` is world position,
  `vGi` baked irradiance / PI, `uNoise` a tiling RGBA noise, `uTime` seconds, and `// wyrdmark:albedo` marks where albedo edits go.
- **Look** (exposure, global height fog, bloom, AO, grade, sky): `looks.exterior` in the graveyard module. `sky.hdr` lights reflections;
  `sky.backdrop` (optional .hdr/.jpg equirect) is what the camera sees, so the visible clouds can differ from the lighting sky.
- **Fog volumes**: `kit.fog.push({ centre, radii, density, color, family: "exterior" })`, up to 8 soft ellipsoids on top of the global height fog.
  Fog is a post pass over scene depth, so transparent cards/particles in the scene are fogged with what is behind them.
- **Lights for the bake**: `kit.candle(x, y, z)`, `kit.lights.push({ position, color, sector, radius? })`, windows via `gothic.traceryWindow`
  (registers a `WindowLight`). Surfaces carry `bake: { albedo, emit, transmit, ignore }`.
- **Cameras**: `zones/<id>/cameras.ts`. Optional `shiftY` (vertical lens shift, fraction of frame height: keeps verticals parallel) and
  `draw: [sectors]` (what that camera draws; default interior = nave + under, exterior = all four).
- **Per-frame pre-pass**: `frame(stage, t)` in the desktop zone file runs before the main pass with `stage.renderer`, `stage.scene`, `stage.camera`
  (render a planar reflection there, restore renderer state, allocate nothing). `setup(stage)` runs once after load. three.js layers are free to use.
- **Baked light**: per-vertex `gi` (irradiance / PI) and `gd` (dominant light direction) attributes, read by the patched standard material; the
  environment map gives specular only. An `InstancedMesh` with `userData.giInstanced = true` gets one value per instance (instanced `gi`/`gd`).
  Opt a mesh out with `userData.gi = false`. Files: `<asset root>/<zone id>/bake/gi.bin` (format in `stage.applyBake`). Until a bake exists the
  stage shows flat placeholder light. **The bake tool itself is not in F0**: it lands next (Node, three-mesh-bvh, whole world as occluders,
  writes one file per zone), with the interface above unchanged.

## Answers to GRAVEYARD_NEEDS.md (all in `layout.ts`)

- Levels kept: terrace / nave floor / door sill Y = 0; under-cathedral floor = ground at the wall foot = Y -11.
- Retaining wall: yours, X[-50, -47.5]; hand-off plane X = -47.5 below Y = 0; I keep the under-cathedral open and dark behind the breach.
- **Breach moved to Z[-6, +2]**, 8.5 m high, as you asked. The crypt stair (slot Z[-8.5, -4]) lands 9 m inside it.
- West wall X[-37, -34] is **mine**, with the door leaves and the rose (tracery + glass, lit face east, dark face west). You build everything
  west of X = -37 and everything above the eaves. Door: rectangle 6.8 wide x 7.6 high, sill 0, Z = 0, solid above. Rose: centre Y 38.5, glazed
  radius 5.5 (mouldings to 6.3). The lancet gallery under the rose is **blind**; no other opening goes through the west wall.
- Envelope numbers for your roofs and buttresses: `ENVELOPE` (flanks Z = ±29, aisle eaves 25, clerestory outer face Z = ±17.2, eaves 46, ridge 58,
  bay boundaries X = -34, -23, -12, -1, 10, 21, 32, 43, window sizes, apse outer radius 17.4 about X = 43).
- The south-west wing must stay **detached**: nothing against the flanks inside |Z| < 31 east of X = -37 (it would block aisle windows).
- Sky key: `SKY.keyDir = (0.44, 0.64, -0.63)` (your measured north-east), weak. The interior target shows shafts from the south windows, which
  contradicts it; the cathedral authors its shafts by hand. Visible sky: `looks.exterior.sky.backdrop`.
- Named objects: yours to export from your zone (`GRAVEYARD_NAMED` in the blockout is a starting list with your proposed names).

## Not in F0 (coming from the foundation owner)

1. The light bake tool (above). 2. Texture compression: the 2K JPEG sets are about 860 MB decoded on the GPU for all three groups, far over the
350 MB budget; KTX2 (or 1K ARM maps) is planned as a shared loader change, so do not build your own. 3. A planar-reflection helper, if both
zones end up needing one (the board, the puddles): ask through SHARED_REQUESTS.md.
