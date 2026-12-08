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

## 17 Nov (later) — graveyard agent turn on branch wy-graveyard (worktree scratchpad/wt-graveyard, port 5175)
- Read: ORCHESTRATOR_PROMPT.md, AGENT_PROTOCOL.md, these notes, g3-full-ext_hero-night VERDICT_A/B (4.25 both), LOG-graveyard.md,
  g3-ab-mass VERDICT (mass WON, medium; worse in winner: lit facade lancets dropped, arch top flatter).
- Step 0 DONE, commit 063ca2a: `mass` is the default (flag removed from westfront.ts); gi.bin and gi_night.bin = the old
  gi_mass.bin (gi_mass.bin kept). Verified: ext_hero at HEAD is pixel-identical to judge/maps/g3-ab-mass/after_ext_hero.jpg;
  bake applied 45 graveyard meshes. tsc clean, 7 tests pass.
- Change 1 CODED, NOT COMMITTED (git commit was refused by this session's permission classifier; the step-0 commit had gone
  through): westfront.ts darkLancet writes per-window glass coordinates in uv (u = offset + 100 x width in dm, v = height
  above sill); side-bay lancet arcades glazed again behind 2-light blindTracery; central lancets get a mullion + foiled
  head; outer-bay large windows glazed in front of the bay wall; openDoor(): oak boards + ledges + strap hinges + studs + ring,
  swung 55 deg inward on the south jamb, threshold + step, lit interior stand-in (floor, side walls, far doorGlow wall, iron
  candle stand with 3 candles), two warm lights inside the doorway, warm porch haze volume. Desktop zone: litGlass shader
  rewritten (border, saddle bars, medallions with ruby rim and radial leads, grisaille quarries; rose leaded in rings and
  petals by world position; quarries elsewhere). Rebake gi_next.bin started under flock /tmp/wyrdmark-bake.lock.
- Known for change 1: the stand-in candle flames (facade sector) stay when the nave sector is drawn (only the stand-in
  meshes hide); check from the `door` camera later.

## HANDOFF STATE 17 Nov (graveyard agent, wy-graveyard, worktree scratchpad/wt-graveyard, port 5175)
**HEAD: 063ca2a (step 0, `mass` promoted). Change 1 is DONE BUT UNCOMMITTED: every `git commit` after 063ca2a was refused
by the session's permission classifier. Commit it first (files listed below), then judge g4-ab-glassdoor.**

### Uncommitted in the worktree (all belong to change 1 unless noted)
- shared/story/wyrdmark/zones/graveyard/westfront.ts: GLASS_UV_STEP + per-window uv in darkLancet; blindTracery(glassX);
  side-bay lancets via blindTracery (2 lights, glass at f.x-0.04); central lancets get blindTracery bars at f.x+0.12;
  outer-bay large windows glazed (bars f.x-0.2, glass f.x-0.03); openDoor() (leaf swung -0.96 rad on the south jamb,
  threshold + step, stand-in interior named wyrdmark.facade.standIn, candle stand with 3 candles, 3 baked lights:
  inside 2.6 and 2.0, spill just in the porch 3.4 at (f.x-0.4, 1.8, zc+1.6), porch haze fog volume).
- main game/src/story/wyrdmark/zones/graveyard.ts: litGlass rewritten (GLASS_FNS: gLead / coverage-aware gLeadP, quarries,
  medallions, border, saddle bars; rose by world position; emissive x0.8); doorGlow() is now a far church wall with
  candle clusters and dark pier shafts.
- bake: gi.bin = gi_night.bin = gi_next.bin (untracked), baked from the final change-1 code (49 rays, 3 procs, 199 s,
  mean gi 0.069). gi_mass.bin kept (older, = the 063ca2a bake).
- judge pack docs/story/wyrdmark/judge/rounds/graveyard/g4-ab-glassdoor (+ maps/g4-ab-glassdoor.json, not read), LOG row
  PENDING, this notes file.
- tsc clean, 7 tests pass on the uncommitted state.

### Frames (scratchpad/gy): s0/ = 063ca2a (ext_hero identical to g3-ab-mass after); c1b/ = change 1 AFTER (packed).
Measured at ext_hero, all zones loaded, 1080p high: 1,622,002 triangles, 106 draws, 620 MB textures (decoded). Not
measured on a GPU (SwiftShader).

### Commands
- Dev server: cd "<wt>/main game" && npx vite --port 5175 --strictPort --host 127.0.0.1 (background); WYRDMARK_BASE=http://127.0.0.1:5175
- Capture: node scripts/wyrdmark/shot.mjs --out <dir> --t 0 ext_hero ext_c3 (all zones, as the judged rounds)
- Bake: flock /tmp/wyrdmark-bake.lock node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import
  ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/zones/graveyard/tools/bake-sky.ts --out
  "main game/public/assets/story/wyrdmark/graveyard/bake/gi_next.bin" --rays 49 --procs 3 ; then cp to gi.bin and gi_night.bin

### Next three steps (changes 2 and 3 of this turn, NOT started)
1. Night readability without exposure: raise NIGHT_LIGHT.sky fill in the bake and add a faint blue afterglow lobe from
   behind the camera (south-west, low) in bake-sky.ts's sky(); moon rim on spires/pinnacles/tomb edges/slab tops
   (desktop: rim term from MOON_DIR on trim/tomb/road materials, or raise key on upward-facing edges); grave candles:
   wax not self-luminous (shared "wax" material is the foundation's: ask in SHARED_REQUESTS or override in this zone),
   contact light pools (already baked; strengthen candle radius/power near the base). Target: stone at 6-10 % luminance
   in y 900-1080, the right monument and the facade (ext_c3 is nearly black at normal exposure).
2. Right foreground x 1530-1920: replace the gate piers' pyramid-capped black mass (structures(): gate at at(13.3, 7.38),
   wall run [8.2,6.3]-[10.85,6.86]) with two slim Latin-cross monuments on tapered pedestals in front of the boundary
   wall with a gated pointed arch (target: cross tops y ~320 and ~400, gate x 1730-1800, y 470-700); raycast-drop them.
3. Fix list: arch top flatter under mass (g3-ab-mass worse-in-winner); stand-in candle flames in the doorway stay
   visible when the nave sector is drawn (check from the `door` camera); outer-bay windows may read too bright.
