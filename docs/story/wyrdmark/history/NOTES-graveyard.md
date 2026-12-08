# Graveyard agent — running notes (recover from here)

## Fixed facts
- Brief: wyrdmark-env/BRIEF.md, my part: wyrdmark-env/GRAVEYARD_AGENT.md, rules: scratchpad/lead/AGENT_RULES.md
- My scratch: scratchpad/wyrdmark-graveyard/ (<1 GB). Port 5341. Worktree (after F0): scratchpad/wyrdmark-graveyard-wt, branch wyrdmark-graveyard; edit only zones/graveyard/**.
- Assets: wyrdmark-env/assets-public/assets/story/wyrdmark/graveyard/ (own provenance.json + SOURCES.md). CC0 only, no generative services.
- Captures under flock scratchpad/capture.lock. Judged frames 1920x1080. Lead rule change: no 100% crops; give 2-3 close-up cameras instead.
- Judges: never self-judge. No Agent tool here -> queue requests in wyrdmark-env/judge/queue/<id>/REQUEST.md and hand back.
- rm "$VAR/.." blocked (literal paths / unlink); no foreground sleep.
- Shared frame (cathedral agent NOTES.md): +X east, +Y up, +Z south, origin board centre, nave floor Y=0, west wall outer X=-37, terrace Y=0 X[-50,-37], retaining wall X=-50, breach Z[-9,-1], crypt floor Y=-11.

## Log
- 22:16 start. 22:22 wrote wyrdmark-env/GRAVEYARD_NEEDS.md + SHARED_REQUESTS.md entry.
- ext_hero fit: eye (-162,-10.1,+41), forward 25 deg north of east, vfov 46.5, horizon at 60% from top (lens shift), 131 m to portal.

## State after F0 (22:36) — working in the worktree now
- Worktree: scratchpad/wyrdmark-graveyard-wt (branch wyrdmark-graveyard, from F0 98859aa). I edit only:
  shared/story/wyrdmark/zones/graveyard/{plan,cameras,westfront,yard,index}.ts and main game/src/story/wyrdmark/zones/graveyard.ts
- Dev server: cd "<wt>/main game" && npx vite --config scratchpad/wyrdmark-env/vite.graveyard.config.ts --port 5341 --strictPort --host 127.0.0.1  (log: wyrdmark-graveyard/vite-wt.log)
- Shots: cd wyrdmark-env/tools && node shot.mjs --base http://127.0.0.1:5341 --out <dir> [--w 960 --h 540 --q low] --zones graveyard ext_hero ...   (takes the capture lock itself; can wait on the other agent)
- Sheet/overlay: python3 sheet.py ../targets/ext_hero.png <render> <sheet.jpg> --overlay <overlay.jpg>
- Judge packs: node judge-pack.mjs full|pair ... ; queue requests in wyrdmark-graveyard/judge/queue/<id>/REQUEST.md ; log in wyrdmark-graveyard/judge/LOG.md ; mappings in wyrdmark-graveyard/judge/maps (never shown to judges)
- Checks: cd "<wt>/main game" && npx tsc -b ; cd <wt> && node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs --test shared/story/wyrdmark/*.test.ts ; test:play per AGENT_RULES
- Texture variants: wyrdmark-graveyard/tools/mk_variant.py (resize + desaturate, records provenance). Raw model downloads: wyrdmark-graveyard/intake/raw (15 Poly Haven glTFs, NOT yet processed/used). Prototype (scratch-only) in wyrdmark-graveyard/proto.

## Layout facts (final in F0 layout.ts)
- Screen facade built WEST of X=-37 (cathedral owns the west wall X[-37,-34], door leaves, rose). Door 6.8x7.6, rose Y 38.5 r 5.5. Retaining wall X[-50,-47.5], breach Z[-6,2] h 8.5. SW wing detached (|Z|<31 clear). SKY.keyDir = (0.44,0.64,-0.63).
- Exterior cameras draw only ["facade","yard"] (ext_breach also "under"); stand-ins named wyrdmark.facade.standIn / graveyard.breachBacking are hidden when nave/under are drawn (desktop frame hook).

## G1 decisions
- plan.ts: HERO eye (-162,-10.08,41), f=(0.906,-0.423), fov 46.5, shiftY 0.1; at(d,s) = camera-relative placement; roadZ(x) bears WSW 23 deg; yardHeight().
- Lighting is INTERIM (INTERIM_FIRST_LIGHT in zones/graveyard.ts: analytic sky irradiance per vertex from the normal, no shadows). Turn it off when the foundation's bake tool writes graveyard/bake/gi.bin.
- Bug fixed in the inherited blockout: aisle lean-to roof extruded 80 m west over the graveyard (wallShape origin swapped).
- Known gaps (to do next): bake; planar reflection for puddles; proper tree generator + twig cards; scan rocks/statues (instancing, GLB) not yet in; monuments are crude blocks; breach rim is a flat cut-out; facade statues are placeholders; texture memory 528 MB (zone alone) -> needs KTX2/1K; road/retaining wall detail; leaves, grass.

## Hand-back 1 (23:06): G1 committed 93452ab; FULL request queued: judge/queue/g1-full-ext_hero (verdicts will be VERDICT_A.md / VERDICT_B.md there)
- Dev server stopped at hand-back; restart it on resume.
- Next (in order): read verdicts; then (1) light: real bake when the tool lands, else own sky-occlusion bake; (2) planar reflection for the puddle + darker wet ground; (3) west front richness (spires on the north side, pinnacle count, deeper relief, statues from gothic_statue scan), darker stone; (4) monuments rebuilt (slender cross monuments, chest tombs with lids, broken pedestal), rubble + scan rocks; (5) trees (generator + twig cards); (6) retaining wall/breach rim geometry; (7) leaves, grass, mist cards; (8) texture memory.
- SHARED_REQUESTS.md has my 23:05 entry (instancing/GLB through the Kit, a colour attribute through clean(), envMapIntensity, sat, sector for the west wall face, bake needs, public folder for tests).

## 23:30 after container restart — state
- G1 FULL verdicts: A 3.5, B 4.2 -> round 3.5 (judge/queue/g1-full-ext_hero/VERDICT_*.md). Order of work: (1) three-quarter cathedral + spire forest [FULL], then A/B: (2) tone, (3) ground/road/puddle, (4) props, (5) weathering/mist/trees.
- Done + committed: HERO re-posed to eye (-149.3,-10,67.5), view 38 deg N of E (portal bears 31 deg, 131 m); roadZ slope 0.8; spire forest; flank dressing; SW wing removed.
- A/B flags: plan.ts flag(name) reads ?gy=a,b (browser) or env GY (Node). Flags now: tone (look), ground (road/puddle/mud), props (cross monuments, pedestal, coped tomb, far towers). Use my shot copy: wyrdmark-graveyard/tools/shot.mjs --extra "gy=tone".
- Bake: node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out <assets>/graveyard/bake/gi.bin --rays 49 --procs 3   (GY=... env to bake a flagged geometry). Interim light skips itself when the ground mesh carries baked gd.
- Ground looked black from the new pose: its albedo is very dark (was hidden by sky specular before); the "ground" flag raises the tint.

## Hand-back 2 (about 00:00): queued g2-full-ext_hero (FULL, new baseline) + g2-ab-1..4 (tone, ground, props, bake). Mappings in judge/maps, log in judge/LOG.md.
- On resume: read VERDICT.md of each pair; for wins/ties make the flag the default (remove flag() branches), for losses delete the flagged branch. If bake wins: rebake for the kept geometry (GY env = kept flags while they are still flags), save as graveyard/bake/gi.bin (currently only gi_base.bin exists; gi.bin deliberately absent).
- Renders of this round: shots/g2/*_base|tone|ground|props|bake.jpg.
- Still open from the verdicts: planar puddle reflection + feathered shore, breach enlarged/collapsed with rubble, marker field density/variety, roundel in rubble, boulders (scan rocks need instancing/GLB route), grass/leaves, mist cards, mausoleum detail, trees with twigs, weathering shader (streaks/moss), facade statues from the gothic_statue scan, N-side flying arches, gate visible in right wall, texture memory.

## G3 in progress (after G2 verdicts: full 3.6; tone/props/bake kept, ground reverted)
- Commits 5e47f82 + next: kept state is the default (no flags). New flags: mass, ground2. tools/g3.sh bakes gi_kept/gi_mass/gi_ground2.bin and renders shots/g3/*_kept|mass|ground2.jpg, then leaves gi.bin = gi_kept.bin (log: g3.log, ends with G3_DONE).
- After it finishes: pack g3-full-ext_hero (kept) + g3-ab-1 (mass) + g3-ab-2 (ground2) with judge-pack (out dir = judge/queue, maps = judge/maps), prev = shots/g2/ext_hero_base.jpg + g2 VERDICT_B.md. LOG.md rows are already written as pending.
- Planar reflection lives in zones/graveyard.ts (updateMirror, ground2 only): 1280x720 half-float target, frustum 1.7x wider; doubles triangles/draws drawn (1.72 M / 91 at ext_hero) -> needs a layer mask / quality switch later.

## 00:40 STOP POINT — creator updates 1 (NIGHT) and 2 (skill pack) arrived; nothing for them is implemented yet
Read first on resume: BRIEF.md sections "CREATOR UPDATE ... NIGHT" and "CREATOR UPDATE 2"; then /home/user/scottstts/Threejs-Awesome-Graphics-Agent-Skills/skills/threejs-skill-router/SKILL.md and the skills listed for the graveyard (procedural-architecture, procedural-geometry, parallax-occlusion-mapping, procedural-materials, procedural-fields, precipitation-surfaces, water-optics, procedural-vegetation, volumetric-clouds, atmosphere-aerial-perspective, shadow-systems, visual-validation). Note here what is taken from each.

### Code state (all committed, HEAD = last commit on wyrdmark-graveyard; worktree clean)
- Default (no flags) = kept state from G2: neutral "tone" look, props, right wall + gate facing camera, bake tool with buried-vertex fill, facade stone tess 1.7.
- Flags ready but NOT yet rendered or judged: `mass` (north stepped bays, flying arches, heavier rose, blind side arcades) and `ground2` (small worn cobbles, one irregular puddle with wet rim + planar reflection via updateMirror, quieter mud, grey rocks). Low-res look: shots/g3/lowres.jpg (interim light, day).
- Bake files: only gi_base.bin (G2 baseline geometry, STALE). No gi.bin. tools/g3.sh is the day batch script (obsolete as is; reuse its structure).
- Dev server stopped.

### Night plan (not started) — order from the lead: night sky + moon key + rebake FIRST, then mass, then ground2
1. bake-sky.ts night mode: moon = SKY.keyDir (0.44,0.64,-0.63): from ext_hero it is 17 deg left of the view axis and 40 deg up, i.e. above the frame behind-left of the cathedral -> rims the spires; NO change request needed. Add: directional moon term n.L * visibility (4 jittered shadow rays), dim blue sky fill through the existing hemisphere rays (about 4:1 key:fill), warm practicals from built.lights and built.candles (inverse square + one visibility ray). gd weighted to the moon.
2. Practicals in yard.ts: kit.candle() at graves (nearest tomb plinth, marker row, a few mid-ground tombs), kit.lights.push for a lantern on the gate pier and at the mausoleum door, a warm glow light at the west door (-38.5, 3, 0); small unlit warm lantern meshes for bloom; faint warm emissive on graveyard.glass (SurfaceSpec.emissive).
3. Sky: adapt My Legacy's celestial shader (shared/legacy/aethelgard/environment/world-celestial.ts + world-celestial-shader.ts, driven in main game/src/legacy/aethelgard/world-environment.ts) into zones/graveyard with an origin line + licence header: moon disc, stars, Milky Way; broken moonlit cloud (volumetric-clouds skill, or a night-graded derivative of the CC0 overcast backdrop as a stop-gap). looks.exterior night grade: dark blue fog, bloom up, no crushed blacks; my setup() override of envMapIntensity must drop (about 0.15) for night.
4. Mist volumes recoloured to catch moonlight; puddle/wet road reflect moon + windows (planar mirror already exists under ground2).
5. A/B: night vs kept day state (formal), then FULL on night, then `mass` and `ground2` each against night with their own night bakes. Commit before each bake.

### room-at-dawn audit (what I use / lack)
- USE: baked per-vertex irradiance + dominant direction instead of real-time lights (own sky-occlusion bake, CPU, three-mesh-bvh, multi-process); bevelled blocks nearly everywhere (bevelBlock); metre-true scale from a measured camera fit; seeded determinism (Rng, fbm2, flags only switch variants); contact AO + bloom + filmic grade from the shared stage; named cameras + shot tool; tessellation where light needs vertices (facade tess 1.7, fine terrain grid).
- LACK: true path-traced multi-bounce (mine is one approximate bounce, no final gather); bake noise control (49 rays, no smoothing pass); box-projected/captured reflections (exterior uses the sky PMREM only; planar mirror only for the puddle); translucent/two-sided light (not needed yet); authored imperfection: chips, cracks, stains, moss, rain streaks are almost absent (needs a weathering field shared by all stone materials); per-material bake albedo from real texture means; instanced giInstanced props (no instancing route through the Kit yet); asset discipline on texture memory (528 MB decoded, needs KTX2/1K); sub-frame accumulation AA (not applicable to the game renderer).

### Open items from the G2 verdicts (still valid under night for geometry/materials)
Cathedral: petalled rose, deeper portals, statues from the gothic_statue scan, break the block-texture repeat. Ground: as ground2 + pebbles, grass tufts, leaves, ledger slabs. Set dressing: roundel in angular rubble, boulders (scan rocks), enlarged cave-like breach with collapsed stepped wall top, arched recesses, denser mixed grave field. Mist layers, weathering, Gothic mausoleum, bark trees with twig cards, ruined arch with ragged top + second pier.

## 17 Nov — G3 resumed by a new agent (night, merge, fluid fog). READ THIS SECTION FIRST ON RESUME
### State of the code
- Branch wyrdmark-graveyard now CONTAINS wyrdmark-env f58794f (merged on the lead's instruction, commit 61cc7ab). The
  foundation gives: Look.key (shadow-mapped real-time moon with volumetric shafts), DesktopZone.passes (full-screen
  zone passes with scene colour + depth), kit.instances / kit.model, colour attribute, KTX2 sets, SurfaceSpec.sat,
  Look.ambient / giScale, stage.quality. SKY.keyDir = (0.9123, 0.4067, -0.0478) is the moon (fixed by the interior).
- NIGHT is the default (plan.ts: NIGHT = !flag("day"); `?gy=day` / GY=day keeps the old overcast state only for the
  before/after frames; delete the day branches once g3-ab-night is judged).
- Files (all mine): zones/graveyard/plan.ts (NIGHT, MOON_DIR = SKY.keyDir, NIGHT_LIGHT levels), index.ts (night look with
  key = MOON_KEY, ambient floor; surfaces graveyard.lamp / doorGlow / glass custom), yard.ts (practicals(): 80-odd grave
  candles in clusters, 9 lanterns as BakedLights, night mist volumes; FOOTPRINTS export), westfront.ts (south leaf of the
  main door ajar -> glow panel + light), night-sky.ts (sky GLSL adapted from My Legacy's celestial shader),
  groundfog.ts (fluid sim + ray march), tools/bake-sky.ts (night mode), main game/.../zones/graveyard.ts (sky dome +
  PMREM environment from it, lit glass, door glow, fog pass, puddle mirror with a mask and a quality tier).
- Light model at night: moon direct = the stage's real-time key (NIGHT_LIGHT.moon * PI * tint); my bake (bake-sky.ts,
  2.5 min at 49 rays, 3 processes) writes sky fill (NIGHT_LIGHT.sky, glow towards the moon) + the moon's first bounce
  (one shadow ray per hit) + warm practicals (inverse square, windowed, one visibility ray). The shared bake.ts (path
  traced, final gather) also supports --zone graveyard but was not tried (untested with my zone; slower).
- Flags: day (old state), fog (fluid ground fog; drops my low mist volumes), mass, ground2. Bake files in
  assets-public/.../graveyard/bake: only gi_night.bin exists (see HANDOFF STATE at the end; day, mass and ground2 were
  never baked); gi.bin = the one in use (must be gi_night.bin when you stop). Batch: tools/g3n.sh (log g3n.log; it was
  stopped after its night stage), frames in shots/g3n/.
### Moon geometry (important for every lighting decision)
- From ext_hero the moon is 35 deg right of the view axis, 24 deg up: about 1.6 deg above the top-right corner, so
  the disc is never in the hero frame (halo and lit cloud are). It is behind the building: the west front and the
  south flank get no direct moon; the middle of the yard lies in the cathedral's 100+ m shadow; the foreground is
  shadowed by the south boundary wall and the gate. The picture is carried by sky fill, the practicals, lit windows,
  shafts beside the towers, the mist and wet speculars. (I asked for a lower moon in SHARED_REQUESTS; the lead answered
  that the direction is fixed by the interior.)
### Ground fog (CREATOR UPDATE 3) — groundfog.ts
- createGroundFog(renderer, opts) -> { reset, step, stepTo(seconds), splat(pos, vel, radius, carve, deposit),
  burst(pos, strength), material, state, steps, dispose }. desktop zone: `groundFog()` returns it for the fight code.
- Sim 256^2 (128 on low), dt 1/30, 19 passes a step (advect+relax+wind+splats, curl, vorticity, divergence, 14 Jacobi,
  project), domain 68 m square centred at(24, -1). Deterministic: stepTo(t) = reset + 240 warm-up steps + t*30.
- March: 20 steps (14 low), slab on the terrain via a 512^2 half-float field texture (rgb = practical light at fog
  height, a = ground height, 300 m square), analytic slab-overlap per step (robust for thin slabs seen edge-on),
  resting field outside the domain, moon through the stage's key shadow map, HG forward scattering, relief from the
  density gradient. Tuning that mattered: extinction must be LOW for our near-horizontal cameras (uSigma 0.75/m at
  density 1; the recipe's top-down camera would take 1.5+), lamps weak (uLamp 0.2) or the road turns beige.
- Not done: soft contact shadows of tombs other than through the moon shadow map; debug views; a clip (3 frames at
  t = 0, 4, 8 instead).
### Skills read and what was taken (CREATOR UPDATE 2)
- threejs-skill-router: order (masks read without post, light/atmosphere after, pipeline last); acceptance gate
  (deterministic inputs, quality tier, no-post baseline) applied to the fog (tiers) and the mirror (tier + mask).
- threejs-precipitation-surfaces (wet puddle contract): roughness collapses inside the wet mask, separate bands for
  wetness and ripples -> matches wetPatch(); ripple normals NOT added yet.
- threejs-procedural-fields (field-stack recipes): one stable world-space domain owns related channels; never write
  smoothstep with edge0 > edge1 (fixed two such calls in the fog shader). The shared weathering field is still TO DO.
- threejs-procedural-materials (hybrid soil/moss): moss gated by the upward normal component (threshold 0.35) and
  cavity: the rule to use for the weathering field. Not implemented yet.
- threejs-volumetric-clouds / atmosphere-aerial-perspective: only the lighting idea (forward scatter, bright thin
  edges, dark cores) reduced to a 2D deck in night-sky.ts; a ray-marched deck is too slow for SwiftShader captures.
- Not read in depth (budget): procedural-architecture, procedural-geometry, parallax-occlusion-mapping,
  procedural-vegetation, water-optics, shadow-systems, visual-validation, vfx. Read them before the geometry work.
### Reuse of the game's own code
- My Legacy night sky: shared/legacy/aethelgard/environment/world-celestial-shader.ts -> zones/graveyard/night-sky.ts
  (moon disc + phase, stars, Milky Way; origin line + Solstice MIT notice in the header).
- Arena/Legacy surface shaders: nothing copied yet (candidate: arena-surface wetness/stain masks for the weathering field).
### room-at-dawn: gaps closed / still open
- Closed: a real key with shadows (stage key), bounce of the key in the bake, practical lights baked, reflections of
  the actual sky (PMREM of my night dome). Open: multi-bounce + final gather (use shared bake.ts), authored
  imperfection (weathering field), instanced props with per-instance GI, KTX2 texture sets (516 MB decoded now).
### AnyScene / AnyKit / AnyShot craft (CREATOR UPDATE 4): read the brief's summary only, not the repos
- Taken so far: practicals first, fill weak (ambient floor 0.011-0.023); haze. TO DO: raycast drop + floater check
  (my props are placed by yardHeight(), which is exact for the terrain but not for plinths/steps), per-instance tint,
  a scale-bar lineup of markers/tombs, lens/focus/clearance per camera, dressing big -> small and denser.
### Open work (in order)
1. Read verdicts of g3-ab-night, g3-ab-fog, g3-full-ext_hero, g3-ab-mass, g3-ab-ground2 and keep/revert.
2. Biggest gaps from the G2 verdicts, untouched this session: deeper multi-order portals + petalled rose, weathering
   field on all stone, denser mixed grave field (use kit.instances), breach + rubble, scan rocks via model packs,
   KTX2 sets, right-hand foreground monument/gate reads as one black mass at night (needs a practical or re-posing).

## HANDOFF STATE 17 Nov 00:20 UTC (work paused by the creator; a different agent continues)
**HEAD: cd3be7a on branch wyrdmark-graveyard. Worktree clean (git status empty, no untracked files), nothing under public.
Nothing of mine is running: dev server, batch, bake and captures were killed at 00:16.**

### What changed since 305dee5 (commits 21671c1, 4cb829f, 61cc7ab merge, a9a63b1, cd3be7a) and whether it runs
| part | where | state |
|---|---|---|
| Merge of wyrdmark-env f58794f | commit 61cc7ab | FINISHED and committed (merged cleanly, no conflicts). tsc and the tests pass after it. Rendered with zones=graveyard only; a both-zones capture was NOT done. |
| Night look + moon key | zones/graveyard/index.ts (`MOON_KEY` = Look.key, `ambient`, fog, bloom), plan.ts (`NIGHT`, `MOON_DIR = SKY.keyDir`, `NIGHT_LIGHT`) | RUNS. Moon is the stage's shadow-mapped key with shafts (scatter 0.00004). |
| Night bake mode | zones/graveyard/tools/bake-sky.ts | RUNS (178 s at 49 rays, 3 procs, mean gi 0.070). Bakes sky fill + the moon's first bounce + practicals; the moon's direct light is real-time. `GY=day` bakes the old overcast state (code path kept, NOT re-run since the merge). |
| Night sky | zones/graveyard/night-sky.ts + `setupNight` in main game/.../zones/graveyard.ts | RUNS: dome with stars, Milky Way, moon disc (never inside the ext_hero frame: 1.6 deg above the top-right corner), 2D broken cloud; PMREM of the dome is the exterior reflection environment. |
| Practicals | yard.ts `practicals()`, `lantern()`; westfront.ts (door ajar) | RUN: grave candles (flames are the shared instanced flame mesh), 9 lanterns, glow panel in the south leaf of the main door, lit leaded glass (custom `graveyard.glass`). Floater check in graveyard.test.ts passes. |
| Fluid-sim fog: sim | zones/graveyard/groundfog.ts | RUNS behind flag `fog` (deterministic stepTo; splat/burst implemented but NEVER exercised). |
| Fluid-sim fog: ray march | same file, wired as `fogPass` (DesktopZone.passes) | RUNS behind flag `fog`; seen only at 960x540 low tier (128^2 sim, 14 steps) from ext_hero and ext_road_low. Not seen at 1080p/high (256^2, 20 steps), no frames at t = 4, 8, no A/B. Tuning is first-pass (uSigma 0.75, uLamp 0.2): patchy and thin from the hero camera, heavier from the low road camera. |
| flag `mass` | westfront.ts / yard.ts | Code unchanged since 305dee5. NOT built, baked or rendered under night or since the merge. |
| flag `ground2` | plan.ts / yard.ts / index.ts / desktop zone | Geometry unchanged. The puddle mirror now skips ground, road, rocks, rubble, irons, flames (regex `MIRRORED`) and uses a 640x360 target below quality "high". NOT rendered since that change, nor under night, nor since the merge: treat the mirror edit as untested. |
| Zone tests | zones/graveyard/graveyard.test.ts | PASS (3 tests). |
Known weak or unverified: (1) the earlier artefacts (kite-shaped patches by the side-portal gables, black tomb-lid
gable end) were NOT re-checked under night; (2) the right-hand foreground (gate pier + cross monument) and the bottom
foreground are close to black; (3) candle flames bloom as large blobs; (4) `firstLight()` (interim light when no bake
file loads) is only roughly dimmed for night; (5) texture memory is 541 MB decoded (KTX2 not done); (6) the day
code paths (`flag("day")`) are kept only for a before/after frame and have not been run since the merge.

### Judging: NOTHING is queued
No g3 judge folder exists (judge/queue holds only g1/g2). judge/LOG.md has the five planned rows marked NOT QUEUED.
Frames that exist for packing: shots/g3n/{ext_hero,ext_road_low,ext_c1,ext_c2}_night.jpg (1080p, high, HEAD code,
gi_night.bin). Missing: fog frames (t 0/4/8), the day reference, mass, ground2.
Measured at ext_hero, night, zones=graveyard, 1080p high: 772,977 triangles, 62 draws, 541 MB textures (decoded),
bake applied 45 / missing 0. With flag fog at low tier: 772,979 triangles, 63 draws (sim passes are not in that count).

### Bake files (assets-public/assets/story/wyrdmark/graveyard/bake/)
- gi_night.bin: CURRENT (00:15, 49 rays, HEAD geometry without flags). gi.bin = a copy of it (what the stage loads).
- gi_base.bin: STALE (G2 day baseline); safe to delete. gi_day / gi_mass / gi_ground2: do not exist.
- Any geometry flag (mass, ground2) needs its own bake copied over gi.bin, then gi.bin restored to gi_night.bin.

### Commands (S = the scratchpad root, W = $S/wyrdmark-graveyard-wt)
- Dev server: `cd "$W/main game" && npx vite --config $S/wyrdmark-env/vite.graveyard.config.ts --port 5341 --strictPort --host 127.0.0.1` (background; log wyrdmark-graveyard/vite-wt.log). Do NOT edit zone code while a capture batch runs (the server serves live code).
- Capture: `cd $S/wyrdmark-graveyard/tools && node shot.mjs --base http://127.0.0.1:5341 --out <dir> --zones graveyard [--extra gy=fog|mass|ground2|day] [--t 4] [--w 960 --h 540 --q low] --tag <tag> ext_hero ext_road_low ext_c1 ext_c2` (takes the capture lock itself).
- Bake: `cd $W && GY=<flags or empty> node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out <bake dir>/gi_<name>.bin --rays 49 --procs 3`, then `cp` it to gi.bin.
- The whole G3 batch (night, fog x3 times, day, mass, ground2; about 30 min): `$S/wyrdmark-graveyard/tools/g3n.sh > $S/wyrdmark-graveyard/g3n.log` (stopped after its STAGE_NIGHT; comment out what exists).
- tsc: `cd "$W/main game" && npx tsc -b`. Tests: `cd $W && node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs --test shared/story/wyrdmark/*.test.ts shared/story/wyrdmark/zones/graveyard/graveyard.test.ts`.
- Judge packs: `node $S/wyrdmark-env/tools/judge-pack.mjs pair|full ... --out $S/wyrdmark-graveyard/judge/queue --maps $S/wyrdmark-graveyard/judge/maps` (usage in its header).

### Next three steps
1. Run the rest of g3n.sh (fog t 0/4/8, day reference with its bake, mass, ground2), look at each frame, then pack and
   queue g3-ab-night (day vs night), g3-full-ext_hero (night), g3-ab-fog, g3-ab-mass, g3-ab-ground2; one capture with
   both zones loaded as the lead asked.
2. Fog: view it at 1080p/high, tune density and patchiness from both cameras, exercise splat()/burst() once, add the
   debug views; then the foreground readability (a practical by the right-hand monument, ambient, flame bloom).
3. Start the largest gaps of the G2 verdicts, unchanged this session: deeper portals and a petalled rose, one shared
   weathering field on all stone, a denser mixed grave field through kit.instances, the breach and rubble; KTX2 sets.

## 17 Nov (g3, second agent) — night round 4.2; fog, foreground, mirror. READ THIS SECTION FIRST ON RESUME
Branch wm-graveyard (worktree $S/wm-graveyard-wt, dev config $S/wm-graveyard/vite.config.ts, port 5341).
Night full round g3-full-ext_hero-night: 4.2 (A 4.35, B 4.2). Lead's priorities from it: foreground readability,
reflective puddle, moonlit cloud break upper left (NO moon disc there: creator decision pending), layered fog,
remove lamp posts and the floating blue dots.

### Judged
- g3-ab-2-fore WON (high): now the DEFAULT (8735572). practicals.ts picks the 10 candle clusters nearest the hero eye
  (within 42 m), the yard lanterns within 42 m and every facade light (door glow, west-door lanterns) and makes them
  real-time PointLights (intensity = PI x bake units, the bake's inverse square + window); bake-sky.ts leaves exactly
  those out. Also: a western afterglow lobe in the night sky fill (NIGHT_LIGHT.afterglow 0.42, behind the hero camera:
  decision 3.1), no street-lamp posts (ground lanterns at the road edge), a ground lantern at the right monument,
  slimmer and dimmer flames (yard flames material clone x0.55, instance scale 0.8/1.45/0.8), no stars in the PMREM
  capture (they were the "floating blue dots" on the puddle), vignette 0.12, ambient floor 0.015/0.018/0.024.
  Measured at ext_hero 1080p: bottom band y 870-1080 mean display luminance 2.4% -> 7.1%; right block 0.7% -> 4.8%.
  Judge's "worse in winner": the chest tomb's candle-facing front and pediment near clipping, flat and over-warm in the
  close-up; some ground glints by the left candles slightly hot. NOT fixed yet.
- g3-ab-1-fog LOST (medium): milky sheet over the near foreground, flagstones washed out, puddle reflection and glints
  killed, an odd bright blob by the right candles. Redo committed 10cd876 (flag fog): near 9-20 m almost clear (floor
  0.12), mid-distance art-directed banks only, fades out 60-105 m (keeps far wall, gate and lower facade), keeps the
  kit.fog mist sheets the judge liked. Being A/B'd against the new default as g3-ab-4-fog2.
### Bakes (main game/public/assets/story/wyrdmark/graveyard/bake, tracked in git)
- gi_night.bin = gi.bin = the kept bake for the CURRENT default (fore). gi_mass.bin: mass variant (if present).
### Fog tools
- Debug: gy=fog,fogdbg (opacity), fogdbg2 (in-scatter x8), fogdbg3 (sim density r vs resting field g on the surface hit;
  use a top-down --pose, e.g. --pose -137.2,25,61.6,-137.1,-11.6,61.5,60).
- Demo: gy=fog,fogdemo: scripted blade trench 2.0-2.6 s and a burst ring at 2.65 s through opts.script (deterministic).
  At t = 2.8 the ring is clear in the fogdbg3 map; the trench is faint (refills fast at relaxation 0.6/s). From the low
  hero camera a trench is hidden behind fog along the ray. API: burst(pos, strength, radius?).
- Finding: from a 1.8 m eye every ray crosses the 0.9 m slab over 5-20 m, so any non-zero density saturates and patches
  average into a sheet. Banks now stand as mounds (column height from density, threshold), grazing thinning uFlat.
### Queued and awaiting verdicts (all vs the new default = fore kept, bake gi_night.bin)
- g3-ab-3-mirror: flag `mirror` = planar reflection on the existing puddles (no geometry change, no bake). Mirror pass
  keeps sky, trees, tombs, walls, monuments, arch, gate, lamps, flames, wax, iron, glass, door glow (MIRRORED regex) and
  the facade/cathedral sectors; stars x0.3 in that pass. Quality tier verified: 1280x720 target on high, 640x360 below
  (both rendered, both reflect). Cost at ext_hero: 1.98 M tris, 124 draws (default 1.53 M, 97). Known: the water is an
  unlit ShaderMaterial, so the point-light glints the fore judge praised are replaced by the mirrored flames.
- g3-ab-4-fog2: the fog redo (10cd876) at t 0/4/8 from ext_hero and ext_road_low.
- g3-ab-5-mass: flag `mass` with its own bake gi_mass.bin (committed). Captured with gi_mass copied over gi.bin, then
  gi.bin restored to gi_night.bin.
### HANDOFF STATE (end of this agent's session)
- HEAD: see git log (last commits: fore default 8735572, fog redo 10cd876, mass bake). Worktree clean. gi.bin = gi_night.bin.
- Not done: tomb front over-warm/clipping and hot glints (fore "worse in winner"); moonlit cloud break upper left with
  denser stars (no disc); ground2 (narrow cobbles) not rendered since the mirror split; KTX2: toktx v4.4.2 runs
  (LD_LIBRARY_PATH=$S/wyrdmark-env/tools/ktx/usr/lib), pack_textures.py --only-active --dry-run plans 30 files from 10
  sets, nothing encoded yet; the round-2 geometry list untouched.
- Commands: dev server `cd "$W/main game" && npx vite --config $S/wm-graveyard/vite.config.ts --port 5341 --strictPort
  --host 127.0.0.1` (background with a long timeout: the default 30 min limit killed it once). Capture helper
  $S/wm-graveyard/bin/cap.sh <out> <tag> <gyflags|-> <t> <width> cams... ; variant bake: commit, then
  `GY=<flag> node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs
  shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out "<bake dir>/gi_<flag>.bin" --rays 49 --procs 2` (about 4 min),
  capture with it copied over gi.bin, restore gi.bin from gi_night.bin ($S/wm-graveyard/bin/mass.sh does this with a trap).
- When a flag wins: mirror -> drop the MIRROR const condition; mass -> make the westfront/yard `mass` branches default and
  copy gi_mass.bin to gi_night.bin and gi.bin; fog2 -> NIGHT default for the fog pass and drop the flag in yard.ts/plan.
### Verdicts after hand-back
- g3-ab-3-mirror WON (high): MIRROR is now always on (default). Fix next, own A/B: reflected tomb/slabs at the left edge
  read as bright, sharply cut floating blocks (the mirror pass hides the ground, so nothing occludes them: render ground
  and road into the mirror, or clip by a depth/height test); aliased tower and spire edges in the reflection (MSAA or
  a larger target on high); dark spire reflections bleed past the lower-right puddle edge onto the ground (the second
  puddle shares the first one's plane: give the far puddles a PMREM fallback or a per-puddle edge fade). Check cost:
  1.98 M tris, 124 draws at ext_hero (budget about 1.5 M).
- g3-ab-4-fog2 LOST (low): the before's denser mid-distance mist was preferred. Fog stays off by default; any fog redo
  should keep or thicken the current mid-distance mist sheets and work only on the near ground and lamp halos.
- g3-ab-5-mass WON (medium): the fuller massing is now the default (westfront.ts branches unflagged); gi_mass.bin
  became gi_night.bin and gi.bin (gi_mass.bin removed). Worse in winner: most warm lit lancets beside the rose are gone,
  upper facade darker. Next: tiers of NARROW lit lancets in the new massing (judges dislike only the one wide lit group
  on the left). Then: cheaper mirror pass back near 1.5 M tris (skip what cannot be seen in the puddle, lower
  resolution) plus the floating-block / aliasing / bleed fixes, own A/B; then KTX2; then tomb over-warm / hot glints.
  NOT re-rendered after making mass + mirror default: render ext_hero first thing on resume.

## 17 Nov (g4, third agent) — lancets, puddle SSR, tomb light. READ THIS SECTION FIRST ON RESUME
Base 948968c (defaults fore + mirror + mass). Combined default rendered first (shots/g4/ext_hero_base.jpg): matches the
lead's merge1 frame; all 111 graveyard meshes take the bake (the 59 "missing" are the cathedral's, and vice versa).
### Measuring triangles (important)
- The number shot.mjs prints for the FIRST camera of a session includes the moon key's shadow-map pass (rendered only on a
  family change, about 0.62 M tris at ext_hero). Steady frame at ext_hero with the planar mirror: 1.43 M tris / 97 draws =
  main pass 0.795 M / 47 + mirror pass about 0.63 M / 50. Probe: `$S/wm-graveyard/bin/probe.mjs <gy flags|->` (per-sector
  and per-mesh counts, second frame, unbaked mesh list; run under `flock /tmp/crownfall-wyrdmark-capture.lock`).
  Biggest meshes: trees 228 k, facade trim 204 k, tombs 97 k, ground 69 k, ashlar 56 k (all merged: frustum culling cannot
  split them, so a cheaper planar pass was not possible without re-merging the kit).
### Flags built this session (all queued, none default yet)
- `lancets` (westfront.ts): tiers of narrow lit lancets beside the rose: per side five 0.56 m lights in the side-bay arcade,
  a pair flanking the roundel, two slits on the main buttress pier. One separate mesh `graveyard.litLancets` with
  userData.gi = false (no bake needed, every baked mesh keeps its vertex count). Pack g4-ab-1-lancets.
- `mirror2` (puddle-ssr.ts + desktop zone pass `graveyard.puddleSsr`): screen-space puddle reflection instead of the planar
  mirror pass. Water pixels found from depth (each puddle's own level, ellipse with a noisy feathered shore; the water
  sheet material fades with the same mask); the reflected ray is marched in screen space with perspective-correct depth
  (96 steps high / 56 low, bisection), hit test = scene depth inside the ray's depth interval over the step; the stage's
  height fog and mist volumes are added along the reflected path (the pass runs before the stage fog); misses that leave
  the frame or reach the sky read a sky-only planar pass (the dome alone, 480x270, no stars). Debug: gy=mirror2,ssrdbg
  (mask / hit / confidence), ssrdbg2 (hit distance). ext_hero: 1.577 M tris / 99 draws first frame (was 2.047 M / 124),
  steady 0.797 M / 64 (was 1.43 M / 97). Pack g4-ab-2-mirror2 (close-up ext_c2). Known limit: things outside the frame
  (spire tips in the low close-up) are missing from the reflection; the sky fills in.
- `tomb` (desktop livePractical): candles x0.9, lanterns x0.95, tint 30 % towards warm white; the practicals within 2.6 m
  of PLACE.nearestTomb (two candle clusters, the lantern) x0.7 and moved 0.5 m away from the tomb (+0.1 m up).
  ext_hero tomb front 32 % -> 12 % display luminance, bottom band 2.7 % -> 2.2 % (partly its darker reflection), left
  glints 6.8 -> 6.0; ext_c1 gable 19 % -> 12 %, peak 247 -> 211. No bake change (live lights are out of the bake).
  Pack g4-ab-3-tomb (close-up ext_c1).
- When a flag wins: lancets -> drop the `if (flag("lancets"))`; mirror2 -> SSR = true (the planar code then only draws the
  sky); tomb -> `const tomb = true`.
### Frames: $S/wm-graveyard/shots/g4 (ext_hero_base, _lan, _m2, _tomb7; ext_c1/_c2 base and variants; pose_fac_* = facade
  close-up `--pose -98,-4,30,-37,29,0,40`, all sectors drawn, so the cathedral's unlit rose shows in both).
### Verdicts and state after the first g4 hand-back
- g4-ab-1-lancets WON (medium) -> default (ae5ee6c). Worse in winner: in the facade close-up some lancets look scattered and
  isolated (two lone high ones on the right, an uneven two-level group on the left), floating slits without tracery:
  NEXT group them in regular tiers with arch heads and a tracery/mullion frame (frame meshes: keep them separate and unbaked
  or rebake).
- g4-ab-2-mirror2 WON (low) -> default (SSR = true). Worse in winner: the distant cathedral and spires barely show in the
  puddle; NEXT let the spires read (moonlit rim / glass glow on them, or less air on the reflected path). The judge saw
  dark horizontal streaks beside the lantern in the OLD planar close-up; SSR frame ext_c2_m2 shows none at half size.
- g4-ab-3-tomb LOST (medium) -> reverted (9000fba). Keep the side pool; later fix only the light on the front face and
  gable (move that one cluster lower/behind or add a small occluder). Low priority.
- Flag `clouds` (night-sky.ts uBreak/uBreakDir, desktop uniform): ragged clear gap about 12-17 degrees round
  (0.525, 0.342, -0.779) (upper left of ext_hero, 18 deg left, 20 up), moonlit silver-edged masses in a ring round it,
  stars x2.4 and a denser star band in the gap, no disc, key unchanged. Pack g4-ab-4-clouds (before = new default
  shots/g4/ext_hero_def.jpg, after ext_hero_cl3.jpg). When it wins: uBreak value 1.
### HANDOFF STATE (g4)
- HEAD after this note; worktree clean; gi.bin unchanged (= gi_night.bin, the mass bake); no rebake was needed this session.
- Default now: fore + mirror(SSR) + mass + lancets. Steady ext_hero 0.80 M tris / 64 draws; first frame 1.578 M / 101.
- Not started: KTX2 (item 5): toktx at $S/wyrdmark-env/tools/ktx/usr/bin/toktx with LD_LIBRARY_PATH=.../usr/lib,
  `python3 docs/story/wyrdmark/tools/pack_textures.py graveyard --only-active --toktx ...`; then switch the runtime as an
  A/B and report decoded texture memory (stage textureBytes 650 MB both zones now; 541 MB graveyard per the brief).
- Next: KTX2, lancet tiers with tracery frames, spires in the puddle, tomb front-face-only fix, then the round-2 geometry list.
### HANDOFF STATE (g4, final)
- g4-ab-4-clouds WON (medium) -> default (d8778d7, uBreak = 1). Worse in winner (later, not now): the cloud streaks
  behind the left towers are a little bright and painterly; the busier sky cuts the silhouette contrast behind the left
  tower group (dim the ring's rim term or move the masses off the tower tops).
- Default now: fore + mirror (SSR) + mass + lancets + clouds; gi.bin = gi_night.bin (mass bake), unchanged this session.
- Full round queued: g4-full-ext_hero (frames $S/wm-graveyard/shots/round4: ext_hero, ext_road_low, ext_c1, ext_c2;
  1920x1080 high, both zones, t 0). ext_hero 1.578 M tris / 101 draws first frame, steady about 0.80 M / 64; textures
  650 MB (stage textureBytes, both zones).
- tsc and the 7 Wyrdmark tests pass at this state. Dev server stopped.
- Fix list for the next agent, in order: KTX2 (item 5, memory before/after); lancets grouped in regular tiers with arch
  heads and tracery/mullion frames; spires readable in the puddle; tomb front-face-only light fix (keep the side pool);
  cloud rims behind the left towers; then the round-2 geometry list.

## 17 Nov (g5, fourth agent) — structural round: tq, ground3, dress. READ THIS SECTION FIRST ON RESUME
Round 4 full: 4.8 (A 4.85, B 4.8). Stall rule: both judges name the same structural gaps a third time, so no more light
tuning; three large changes, each behind a geometry flag with its own bake. Base = 2c37f22 (defaults fore, ssr puddle,
mass, lancets, clouds). The "before" frames for every g5 A/B are $S/wm-graveyard/shots/round4/* (1920x1080 high, both
zones, t 0 at 2c37f22).
### Contract findings (why tq is a fake, not a rotation)
- The west front plane X = -37, door at Z = 0 and the rose (Y 38.5, r 5.5) are contract; the camera already sees the
  front 31 degrees off its normal (portal bearing), which reads frontal because the 67 m screen hid the south flank.
- The real flank (Z = 29, aisle eaves 25, clerestory 17.2, eaves 46, ridge 58) only shows right of x ~1415 in ext_hero
  and the right foreground hides most of it. So tq ends the screen at the south side bay (Z 19) and puts tower A there
  (Z 19..25.4), the aisle's west end (Z 25.4..29) with a corner buttress, tower B on the flank behind (X -21..-14,
  Z 20.9..27.4, rising from Y 18 above the aisle roof) and a transept gable over the aisle at bay X -1..10 (walls from
  Y 24.6, gable to 56.5, face at Z 29). Nothing touches |Z| 29..31 below the aisle eaves east of X = -37; tower B and
  the transept stand over the aisle above its eaves and would shade a clerestory window if the cathedral baked them
  (it does not: facade sector, exterior cameras only). Flank pinnacles cut from 17 m to 7.5 m so the towers dominate.
### Flag `tq` (westfront.ts `TQ`, yard.ts flanks) — bake gi_tq.bin — pack g5-ab-1-tq (close-up "facade")
- South end of the screen replaced (`southFlank()`): tower A = `squareTower()` on the front plane at Z 19..25.4 (clasping
  buttresses, blind lancets, louvred belfry pairs, corbelled cornice, corner pinnacles, octagonal lantern + crocketed
  spire to Y 53; lands at x ~1310 in ext_hero, target 1305); aisle west end Z 25.4..29 with lean-to gable, blind window and
  corner buttress; tower B on the flank (spire to Y 61, x ~1405, target 1430); transept gable over the aisle at X -1..10
  (hidden by the right-hand foreground block until `dress`). Outer south bay, its turret and the P3 pier are gone.
- South clerestory (yard.ts flanks, tq + side > 0): buttress strips with pinnacles at every bay boundary, corbelled eaves
  parapet, dark glass with mullions and transom (the lit shell glass is skipped there). Flank pinnacles 17 m -> 7.5 m.
- North stepped aisle set back 1.2 / 3.4 / 5.6 m, each bay deepened to X -21 with its own slate roof running east, and
  flying buttresses from piers on the lower roofs up to the next taller bay (bays 2 and 3).
- Central: gallery lancets and the side bays' five-light arcade group are dark glass (`graveyard.glassDark`, new surface);
  the lit roundel pairs and pier slits stay. Main portal 5.2 m deep, 8 orders, steeper gable, jamb statues on corbels with
  canopies. Rose: outer band of 24 cusped petals to R + 1.85 in a big moulded frame, dark recess behind (glazed radius
  unchanged = contract).
- Frames: shots/g5/ext_hero_tq.jpg; facade close-up pose `-149.3,-10,67.5,-37,22,5,28` (pose_fac_base / pose_fac_tq,
  then cropped (0,108)-(1728,1080) and scaled back to 1920x1080 as *_c.jpg so the moon disc corner is out of frame).
- ext_hero: 1.699 M tris / 103 draws first frame (default 1.578 M / 101); steady about +0.12 M.
### Flag `ground3` (plan.ts `G3`, yard.ts road3/litter, index.ts, desktop wetPatch) — bake gi_ground3.bin — pack g5-ab-2-ground3
- Ground set brown_mud_rocks_01 (CC0, already in provenance), tile 2.4, normal 0.75; wetPatch "gy-ground-3": dry
  roughness 0.97, wet patches only at high noise (0.8..0.88) plus the puddle rim.
- Road: ROAD_HALF 1.5; `road3()` lays 0.3-0.46 m setts (bigger with distance: `grow`), dirt joints, top 0.4-2.6 cm proud
  of the bed, kerb on the north (left) edge only; the road thins and ends at camera depth ~8.3 m on a ragged noise edge;
  no loose slabs, two flat ledger slabs sunk at d 4.6-4.75, s -2.0/-1.15.
- One puddle at at(6.1, -0.45), rx 1.12, rz 0.92 (the SSR pass and water sheet follow PUDDLES automatically); hollow
  2.6 q-radius with noise; terrain grid 0.21 m round it.
- Grave mound: a heap in yardHeight (0.3 m, ellipse 1.7 x 1.0 m along the old mound axis); the named object
  `graveyard.graveMound` is now 16 clods of turned earth on it (the dark lathe dome was the judges' "black curved arc").
- Litter: `graveyard.grassTufts` (9-blade tufts, ~550 instances, along road edges and at the target's tuft spots),
  `graveyard.leaves` / `leaves2` (2600 + 1600 leaf instances within 26 m). Near rocks angular (flattened facets).
- The grave field keeps the default layout (its offset uses 2.5, not ROAD_HALF; otherwise the rng sequence changed and
  the urn pedestals vanished by accident, a confound).
- Bake tool (0cb3c30): bake-sky.ts now bakes one sample per instance for giInstanced InstancedMeshes in yard/facade (the
  litter); before that they got the stage placeholder gi 0.356 (5x the scene mean) and glowed.

## HANDOFF STATE (g5, final; work stopped by the coordinator: the creator handed the environment to another agent)
- Branch wm-graveyard, HEAD = the commit carrying this section. Worktree clean. Nothing of mine is running (dev server,
  captures, bakes all stopped). gi.bin = gi_night.bin = the bake of the committed DEFAULT (2c37f22 geometry; verified cmp).
- Default unchanged since 2c37f22: fore + SSR puddle + mass + lancets + clouds. All g5 work is behind flags.
- Flag `tq` (three-quarter cathedral; details above). Bake gi_tq.bin (committed, current for tq at 1faa8f0+). PACKED:
  g5-ab-1-tq (before shots/round4/ext_hero.jpg, after shots/g5/ext_hero_tq.jpg, close-up "facade" =
  pose_fac_base_c / pose_fac_tq_c). Awaiting verdict. If it wins: drop `TQ` / `flag("tq")` branches (westfront.ts,
  yard.ts flanks), copy gi_tq.bin to gi_night.bin and gi.bin. Known: tower B's foot starts at Y 18 inside the aisle volume
  (shared request 2026-11-17); the transept is hidden by the right-hand foreground block until that is rebuilt.
- Flag `ground3` (mud, sett road, one puddle, litter, mound in the ground). Bake gi_ground3.bin (committed; made with the
  instance-aware bake at 0cb3c30). PACKED: g5-ab-2-ground3 (re-packed once at 05:37 with the instance-baked frames;
  before round4 ext_hero / ext_road_low / ext_c2, after shots/g5/ext_hero_g3, ext_road_low_g3, ext_c2_g3). Awaiting
  verdict. If it wins: G3 = true in plan.ts (or remove the branches), copy gi_ground3.bin over gi_night.bin and gi.bin.
- gi_best.bin (committed) = bake of tq + ground3 together (GY=tq,ground3, instance-aware). Use it when both win. The
  only frame of the combination, shots/g5/ext_hero_best.jpg, was made BEFORE the instance bake fix (tufts too bright);
  the re-capture with gi_best.bin was killed by the stop order: NOT verified.
- Flag `dress` (right foreground pedestal + cross monuments, gated arch, carved medallion in rubble, obelisks/crosses
  instead of urn pedestals, denser instanced grave field, no frosty tree) and the wax candles / shorter candle falloff:
  NOT STARTED.
- Checks at 0cb3c30: `npx tsc -b` (main game) clean; Wyrdmark tests 7/7 pass with no flags and with GY=tq,ground3.
- Measured ext_hero tq+ground3 (gi_best, 960x540 probe, earlier bake): 1.775 M tris / 104 draws first frame (includes
  the moon shadow pass), steady 0.912 M / 67 (main pass 0.910 M / 50); default steady about 0.80 M / 64. Textures
  620 MB stage total (both zones), unchanged (ground3 swaps one 2K set for another).
- Commands: dev server `cd "$W/main game" && npx vite --config $S/wm-graveyard/vite.config.ts --port 5341 --strictPort
  --host 127.0.0.1`; flag capture with its bake `$S/wm-graveyard/bin/flagcap.sh <tq|ground3|best> <outdir> <tag>
  <gyflags> <t> <width> <cams...>` (copies gi_<name>.bin over gi.bin and restores gi_night.bin on exit); flag bake
  (commit first; never edit zone code while it runs: its child processes re-import the code) `cd $W && GY=<flags> node
  --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs
  shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out "main game/public/assets/story/wyrdmark/graveyard/bake/gi_<name>.bin"
  --rays 49 --procs 2` (about 3.5-5 min); facade pose `--pose -149.3,-10,67.5,-37,22,5,28` then crop (0,108)-(1728,1080).
