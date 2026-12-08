# Wyrdmark env — running notes (recover from here after compaction)

## Fixed facts
- Brief: wyrdmark-env/BRIEF.md ; rules: scratchpad/lead/AGENT_RULES.md ; judge prompts: wyrdmark-env/judge/JUDGE_AB.md, JUDGE_FULL.md
- Worktree: scratchpad/wyrdmark-env-wt (branch wyrdmark-env). Scratch: scratchpad/wyrdmark-env/. Port 5340.
- Dev server: cd "<wt>/main game" && npx vite --config <scratch>/vite.wt.config.ts --port 5340 --strictPort --host 127.0.0.1 (background, outside flock)
- Captures: flock scratchpad/capture.lock <cmd>
- No generative services. CC0 only. No package.json edits. `rm "$VAR/.."` blocked -> literal paths/unlink. No foreground sleep.
- Targets 2816x1584 (16:9): int_hero, ext_hero; alt: int_alt_ruined (rose window -> WEST wall), ext_alt_wide (2496x1664).
- Script read (script.txt in scratch). Board: files a-h across nave (a = north), ranks 1-8 west->east, e5 = black altar stone w/ seams.

## Log
- [start] read brief, rules, targets, 4 quality refs, script.

## Design decisions (M1)
- NO Agent tool here -> judge requests are queued in judge/queue/<id>/REQUEST.md and handed to the lead.
- Axes: +X east (altar), +Y up, +Z south. Origin = board centre at nave floor (Y=0). Board top Y=+0.30.
- Board: SQ=2.4 m, X,Z in [-9.6,9.6]; file a = north (-Z), rank 1 = west (-X). e5 centre = (+1.2, +1.2).
- Nave: pier centres Z=+-16.6 (r 1.6), PIER_X=[-23,-12,-1,10,21,32], bay 11 m, west wall inner X=-34 (outer -37), apse centre X=43 r 15.6 (7 facets).
- Heights: capital top 17, arcade apex ~23.6, string 24.5, triforium 24.8-28.6, vault springing 28.6, crown 45. Aisle wall inner Z=+-27.2, aisle crown 23.
- Altar steps X 26.8->31 (10 x 0.16), dais Y=1.6, altar X=36.5, angels X=34 Z=+-7, canopy X=40.
- Pit under the board X[-16.5,9.9] Z[-9.9,9.9] (west ext only Z>-0.5), medallion landing X[-15,-9.9] Z[-8.5,-0.5], crypt stair slot Z[-8.5,-4] descending WEST from X=-15 (Y=0) to X~-38.8 (Y=-11). Tribune (west gallery) X[-34,-26] top Y=5.4.
- Under-cathedral floor Y=-11. Terrace Y=0 X[-50,-37]. Retaining wall X=-50, breach Z[-9,-1]. Graveyard terrain X[-210,-50], road from breach to ext_hero camera (~X=-168).
- Lighting: Node path-traced bake (three-mesh-bvh, worker_threads) -> per-vertex irradiance (gi,gd) file; HDRI env for exterior specular; captured cube for interior; flames emissive + bloom; post = fog + bloom + grade.
- Code: shared/story/wyrdmark/* (pure builders, Node+browser), main game/src/story/wyrdmark/* (renderer, materials, harness), route ?storyPreview=wyrdmark&cam=<name>.
- Assets: scratch assets-public/assets/story/wyrdmark/{tex,sky,models,bake}; tools/fetch_assets.py (provenance.json + SOURCES.md). Raw 2K JPGs = 111 MB -> must re-encode (WebP/KTX2) before ship (budget 100 MB).
- Textures chosen: medieval_blocks_03 (ashlar), stone_block_wall, plastered_stone_wall, granite_tile, wood_table_worn, mud_forest, stony_dirt_path, rock_wall_08, roof_slates_02, rusty_metal_02, HDRI kloofendal_overcast_puresky; ambientCG Marble012 (ivory), Marble016 (black).
- Poly Haven model candidates (not yet fetched): Chandelier_01/02/03, gothic_statue, marble_bust_01, large_iron_gate, large_castle_door, dead_tree_trunk(_02), rock_07/09, stone_01, boulder_01, rock_moss_set_01/02, brass_candleholders, tree_stump_01, grass_medium_01.

## RULE CHANGE from the lead (supersedes BRIEF "3840x2160"/"4K")
- Judged frames are 1920x1080 (16:9), no tiling. shot/pair/full rounds all 1080p. Targets downsized to 1920x1080 for the judge.
- No 100% crops. Instead give 2-3 close-up CAMERAS (e.g. int_pier, ext_road_low) where a wide shot cannot show a surface.
- Own working previews: 1280x720 or smaller. All other judging rules unchanged. Judge prompt files already say 1920x1080.

## Code written so far (shared/story/wyrdmark): rng.ts layout.ts geo.ts kit.ts gothic.ts nave.ts furnish.ts exterior.ts
- next: index.ts (build), desktop materials/renderer/harness, main.tsx route, tools (shot/pair/sheet), Node bake.

## PLAN CHANGE from the lead (separate agents)
- I am now FOUNDATION + CATHEDRAL agent. A graveyard agent works in parallel in its own worktree (owns zones/graveyard/**, ext_* cameras, exterior west front, towers, buttresses, outside of breach, terrain, sky, fog).
- FIRST land F0 (shared foundation) on branch wyrdmark-env, write SHA + how-to to scratch/wyrdmark-env/F0_READY.md, hand back "F0 ready, SHA ...". Then resumed.
- F0 contents: module skeleton + lazy preview route (cam, fly, fixed clock, quality, zones= switch); ONE shared layout file (contract); shared kit (loader, material library entry points, RNG, geo helpers, render pipeline, lighting/bake interface; zones register meshes/lights/fog/bake inputs without editing shared files); zone registry with zones/cathedral (mine) and zones/graveyard (stub + cameras file); asset subfolders wyrdmark/{shared,cathedral,graveyard}; capture tools (shot, pair, sheet) taking URL/port + out dir; cameras split per zone.
- Read scratch/wyrdmark-env/GRAVEYARD_NEEDS.md before fixing layout; later requests in SHARED_REQUESTS.md.
- After F0: my milestones are cathedral-only. M1 = interior blockout, int_hero matched, first lighting, first full-round for int_hero. Don't edit zones/graveyard/** after F0.

## F0 status (22:30)
- Restructured: shared/story/wyrdmark/{layout,zone,kit,geo,gothic,monuments,surfaces,rng,index}.ts + zones/cathedral/{index,cameras,nave,furnish}.ts + zones/graveyard/{index,cameras,blockout}.ts
- Desktop: main game/src/story/wyrdmark/{stage,materials,glass,harness,zone-hooks}.ts + zones/{cathedral,graveyard}.ts ; route in main.tsx (?storyPreview=wyrdmark)
- Kit "sectors": nave, under (cathedral) / facade, yard (graveyard). Family interior/exterior.
- Assets: assets-public/assets/story/wyrdmark/{shared,cathedral,graveyard}/ each with provenance.json + SOURCES.md; tools/fetch_assets.py <group> <kind> <id> <res> "<use>"
- Tools: tools/shot.mjs (self-locking, --base --out --w --h --q --zones --tag --pose), three-resolve.mjs + stats.mts (Node build stats). Dev server running on 5340 (vite.wt.config.ts; vite.graveyard.config.ts for the other agent).
- First render works (shots/f0). Known: int_hero camera sits behind tribune parapet; shafts too strong; haze thick.
- GRAVEYARD_NEEDS reconciliation decided: retaining wall X[-50,-47.5] (hand-off plane -47.5 below Y=0); breach Z[-6,+2] h 8.5; cathedral owns whole west wall X[-37,-34] incl door leaves + rose (tracery+glass both sides); door = rectangle 6.8 x 7.6; rose centre Y=38.5 r=5.5; SW wing must stay detached (Z>=31); sky key dir TO light (0.44,0.64,-0.63) (exterior measured; interior shafts authored separately: targets disagree); CameraSpec.shiftY + draw sectors; instanced GI via InstancedBufferAttribute gi/gd (userData.giInstanced); patchGi extra onCompile hook; zone frame hook = pre-pass.
- TODO for F0: apply those to layout+code, pair/full/sheet tools, F0_READY.md, tsc + tests, commit, hand back "F0 ready, SHA".
- After F0: baker (Node, three-mesh-bvh) -> <zone>/bake/gi.bin; int_hero camera match; M1.

## F0 DONE: commit 98859aa (22:45). F0_READY.md written. Handed back "F0 ready".
- Next (after resume): (1) Node baker -> <zone>/bake/gi.bin; (2) int_hero camera match by overlay (tools/sheet.py); fix apse brightness, pier look, shafts; (3) M1 = first full round int_hero via judge/queue (no Agent tool: queue REQUEST.md, hand to lead).
- Texture GPU memory 863 MB (all groups, 2K RGBA + mips) -> needs KTX2 or smaller ARM maps.
- Dev server on 5340 may still be running (pkill -f "vite --config .*vite.wt.config.ts" to stop).

## Resumed as CATHEDRAL agent (after F0 accepted). Lead instructions:
- Judges: queue judge/queue/<id>/REQUEST.md (kind AB|FULL, camera, folder, exact file list; never say what changed). Batch 3-6 independent AB changes or one FULL per hand-back; short hand-back listing queue ids. Verdicts arrive in judge/queue/<id>/VERDICT.md (FULL: VERDICT_A.md, VERDICT_B.md). Log in judge/LOG.md.
- Priorities: (1) int_hero composition (camera lower/closer, board fills lower-centre to altar steps, piers tall+close, apse small); (2) darker, contrasty mood + bake; (3) geometry detail; (4) texture memory fix (KTX2/packed) and report number.
- CREATOR: the VIDEO frames (quality-refs/cathedral-a/b-*, vid3/vid4 sheets) are PRIMARY for interior mood: dark warm high-contrast nave, hundreds of small flames, ONE bright cool focal opening at the far end (traceried arch, statue silhouette) with long shafts raking down the floor, dark wet-looking floor with streak reflections, massive carved piers with warm rim light, dense ironwork, hanging lanterns, clutter. Where target and video differ in mood, video wins. Include 2-3 cathedral-a/b frames in every interior judge folder. Do not let fog flatten it.
- PDF beats to stage and list in hand-over doc: E1 stairs (long flight), E5 pews + roll to pillar, F1 pin pier with clear floor, F3-F4 altar sightline + "below" (under-cathedral under altar and board), F4 candle flames tilt, G1 crosier floor, pew legs, slabs rise, G2 stone seam, G3 overhead with mourners round the rim (clear walkway round the board), cross-crown diagonal shadow (strong directional light from focal end), G4 three-quarter, H slab behind d2 drops, e5 seams glow / Veyr sinks.
- Plan: baker written (shared/story/wyrdmark/tools/bake.ts). Add ONE real-time directional key from the apse (shadow-mapped, static) + volumetric shafts raymarched against a light depth map in the fog pass; bake includes the key's bounce only.

## TARGET CHANGE (creator): int_hero.png is now the RUINED NAVE with EAST ROSE WINDOW over altar (old apse image = targets/int_alt_apse.png, secondary)
New target content: flat east wall, big rose (petal tracery, pale violet/blue/pink) above carved reredos with niches/statues; long black altar with carved mark on stepped dais with low balustrades; cracked clustered piers with single-candle sconces; small iron ring chandeliers on long chains; triforium gallery with balustrade + candles; clerestory; rib vault; aisles with tall 3-light windows, wall tombs/aedicules, statues on pedestals at pier feet, floor candelabrum; checker floor from near edge to altar steps; dark pews both sides (some broken/tilted) + rubble; near end: stone balustrades with square newels, stair (~7 steps) on left descending toward camera, square balustraded pit left, broken board corner (white slab cracked) over dark drop on right with arches below.
MY ANALYSIS: target's checker is 4 cells wide x ~10.5 long (cell ~2.4 m by pew scale). Script needs 8x8. Decision: my world = target architecture x ~1.75: keep F0 shell (nave clear 30 m, crown 45, pierZ 16.6), SQ=2.2 (board 17.6), board = first 8 ranks X[-8.8,8.8]; static checker paving of same module continues 11 more ranks to altar steps at X=33.2 (so the strip reads like the target's long strip). Camera ~ on the west tribune (X~-25.5,Y~7.4). Flag this in hand-back (lead may prefer otherwise).
NEW EAST END: nave 8 bays, piers X=-23..43, east wall inner X=54 outer 56 (apse removed; keep NAVE.apse* fields as deprecated so graveyard code compiles). East rose centre Y~23 R~5.6. Reredos full width X~51-53.5, top ~13, centre gable ~19. Steps X 33.2->37.4 (10 steps, dais Y=1.7). Altar X=40.5, 8.4w x 3.2h x 3d black. UNDER.x1 -> 48 (under altar, for the bell "below").
NEW WEST END: door level Y=0 under tribune X[-34,-27]; 12 steps down east to sunken landing Y=-2.0 X[-22.7,-13.1] Z[-9.6,9.6]; stair 12 steps up to board edge on north half Z[-9.6,0.6]; DROP (void) X[-13.1,-8.8] Z[0.6,9.6]; E1 crypt stair in slot Z[-13.6,-9.8], top X=-9.2 Y=0, 66 steps run 0.34 descending WEST (open pit X[-17,-9.2] with balustrades); arcade under board west edge visible in the drop. h1 = cracked white corner slab.
LIGHT: real-time key from east rose direction ~(-1,-0.42,-0.05), shadow-mapped, + volumetric shafts in fog pass (sampler2DShadow on light.shadow.map.depthTexture, light.shadow.matrix). Bake = sky via glass + candles + key bounce.
BAKER WORKS: shared/story/wyrdmark/tools/bake.ts; quick run (12/12/48 spp, 3 workers) took 7.6 min, mean gi 0.029, output cathedral/bake/gi.bin (stale now: geometry changing).
  cmd: cd <wt> && node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/bake.ts --zone cathedral --out <scratch>/assets-public/assets/story/wyrdmark/cathedral/bake/gi.bin --spp 48 --low 12 --passes 2
KTX: toktx 4.4.2 extracted to tools/ktx/usr/bin/toktx (needs LD_LIBRARY_PATH=tools/ktx/usr/lib). Repo has public/decoders/basis for KTX2Loader. Not converted yet.
Contract change to report to lead: east end (apse -> flat wall X 54/56), everything west/door/breach/levels unchanged.

## 23:05 progress (cathedral M1 work)
- nave.ts/furnish.ts rewritten for the rose-window target (8 bays, east wall + rose, reredos, altar, pews w/ broken ones, rubble, statues, wall tombs, ring chandeliers, west sunken landing/stair/drop/well, crypt arcade). tsc clean.
- int_hero camera now position [-27, 8.6, 3.7], target [22.3, 4.1, -4.55], fov 55: composition roughly matches (rose at 0.57W vs 0.6, board near-centre 0.48 vs 0.47). Sheets in shots/m1/.
- Key light + volumetric shafts implemented (Look.key; stage: DirectionalLight + PCF shadow map static; fog pass marches 40 steps with sampler2DShadow). Current key color [0.2,0.225,0.27], scatter 0.0005 (was far too strong at 0.5 / 0.0032).
- Bake running in background (log: scratch bake.log; 64 spp final, 16 low, 3 passes, 2 workers) -> cathedral/bake/gi.bin. Bake includes key bounce.
- KTX2: materials.ts loads .ktx2 via KTX2Loader (+/decoders/basis/) when SurfaceSpec.format === "ktx2" (default stays "jpg" so the graveyard worktree keeps working). shared + cathedral surfaces set to ktx2. tools/pack_textures.py <group> [--keep]; running for cathedral (moves JPEGs to scratch texture-sources/) and shared --keep (JPEGs stay because the graveyard worktree at F0 loads them). log: pack.log.
- TODO next: view baked render, tune exposure/mood (dark, warm candles, bright rose), measure texture bytes, test+commit, full round request FULL-int_hero-r1 with close-ups (int_pier, int_altar) + refs cathedral-a-12, cathedral-b-30, cathedral-b-52; LOG.md; hand back listing ids + say layout changed (east end only).
- PENDING shared requests (graveyard, SHARED_REQUESTS.md 23:05 entry) to do at a natural break as a SEPARATE small commit, then write the SHA under each item in SHARED_REQUESTS.md: (1) instancing + GLB models through the Kit; (2) one colour vertex attribute surviving clean(); (3) setEnvironment must honour look.sky.intensity; (4) albedo saturation in SurfaceSpec; (5) west wall exterior face + door + west rose in their own sector/tag so exterior cameras can draw them without the nave; (6) bake tool needs for exterior (see entry), keep gi.bin format stable. Also check my side for the "aisle roof extruded 80 m west" blockout bug (it was in zones/graveyard/blockout.ts flanks(): wallShape with dir -Z; not in cathedral code).
- [after restart] committed WIP: 2d7b6c2 Wyrdmark cathedral: rebuild the interior for the rose-window target; light bake, key light and shafts, KTX2 textures
- bake #3 started 23:22 -> cathedral/bake/gi_next.bin (128 spp, low 20, 3 passes, smoothing 2; neutral glass tint). When done: mv gi_next.bin gi.bin
- committed 2826f49 Wyrdmark cathedral: baked-light scale per look, blur. NEXT: shared requests commit (front sector, kit.instances, model packs .wygm via kit.model + tools/model_pack.mjs, color attribute, env intensity, bake --sky hdr + instanced), then M1 full round after bake #3 (gi_next.bin).
- 23:30 killed bake #3 (geometry changing: statues via model pack, front sector). Repacking all cathedral+shared KTX2 with --lower_left_maps_to_s0t0 (orientation fix) in background (pack.log). gothic_statue (Poly Haven CC0) -> cathedral/models/gothic_statue.wygm + tex/gothic_statue; sources moved to scratch model-sources/.
- shared requests answered in SHARED_REQUESTS.md (commit 1020496)
- bake #4 started 23:32 -> gi_next.bin (96 spp; with statues, front sector, more west candles). When 'wrote' appears in bake.log: mv gi_next.bin gi.bin, shoot 1080p high int_hero/int_pier/int_altar, judge-pack full.
- committed 2ec215f Wyrdmark cathedral: scanned statues as instances, west-end can

## CREATOR UPDATE: NIGHT (23:50). Read BRIEF.md end section. Key points:
- Whole place at NIGHT. Interior = the dark-cathedral video look: candle pools, hundreds of flames, deep shadow, EAST ROSE as cool MOONLIT focal with weak cool shafts; candles carry exposure; not crushed blacks (stone grain readable).
- Shared: SKY.keyDir = MOON direction (one value both zones). Add night sky to shared kit (moon disc w/ phase, stars, Milky Way adapted from shared/legacy/aethelgard/environment/world-celestial.ts + world-celestial-shader.ts; driver main game/src/legacy/aethelgard/world-environment.ts) + broken cloud. Graveyard may request moon position in SHARED_REQUESTS.md (rim spires from upper-left in ext_hero); choose one that also gives a shaft through the rose. Tell lead what I set.
- Reuse allowed (copy+adapt with origin line + licence header; no imports from play/legacy; don't edit them): arena-surface.ts, arena-surface-bake.ts, arena-air.ts, battlefield-look.ts; Legacy static-pbr-hooks, ground-albedo-detail, village-fire (flames), village-atmosphere, pond-planar-reflection (wet floor), voxel-gi. Textures from main game/public/assets only with credit entry. Nothing from Elderbloom village pack.
- Re-read room-at-dawn and write in NOTES which techniques used/lacking; close gaps.
- DO NOT WAIT: queue M1 full round on int_hero (with close-ups) asap after night lighting + one bake; hand back. Commit before each long bake.
- CREATOR UPDATE 2 (skill pack, MUST use): /home/user/scottstts/Threejs-Awesome-Graphics-Agent-Skills/skills/ (MIT, read-only). Read BRIEF.md "CREATOR UPDATE 2". Start with threejs-skill-router/SKILL.md, follow its order (silhouette + material masks read with post OFF first; image pipeline last). For the nave read examples+references of: procedural-architecture, procedural-geometry (run its geometry audits: coplanar flicker, interpenetration), parallax-occlusion-mapping, procedural-materials, procedural-fields (one shared dirt/wear/soot field), procedural-vfx (flames, haze, moon shafts as volume integration), screen-space-ambient-occlusion, bloom, exposure-color-grading, image-pipeline, shadow-systems, visual-validation. Port TSL/WebGPU mechanisms to WebGL2 with origin line + MIT notice; no renderer switch; don't run its scripts; no binary assets without licence check. Note in NOTES what I took from each skill. Shared pipeline upgrades must keep graveyard working; tell lead what changed.
- 23:46 killed day bake #4. Switching to NIGHT: moon dir chosen (to moon) = (0.9123, 0.4067, -0.0478) [az 3 deg N of E, el 24 deg] so the east rose throws a shaft down the board; SKY night values; candles carry exposure. Then commit, night bake, M1 FULL request, hand back. AFTER M1: night sky kit (moon/stars/Milky Way from Legacy world-celestial*), skill pack reading, room-at-dawn gap list, planar reflection for the board.
- night commit 05a36a3 ; night bake #5 started 23:47 -> gi_next.bin (72 spp). Then: mv gi_next.bin gi.bin; shots 1080p high; judge-pack full id FULL-int_hero-r1
- Skill pack read so far: threejs-skill-router/SKILL.md only. Taken: execution order (subject geometry -> fields -> lighting/atmosphere -> image pipeline last -> validation) and its acceptance gate (deterministic seeds [have], debug modes for controlling fields [TODO: add preview params post=0 and view=albedo|gi|normal|ao|shafts], parameters grouped by role [Look], no-post baseline that still reads [TODO check]). Other skills NOT read yet (do after M1): procedural-architecture, procedural-geometry (audits), parallax-occlusion-mapping, procedural-materials, procedural-fields, procedural-vfx, SSAO(GTAO), bloom, exposure-color-grading, image-pipeline, shadow-systems, visual-validation.
- zone pass hook committed 6f8be1e, documented in SHARED_REQUESTS.md

## M1 QUEUED (00:15, 17 Nov): judge/queue/FULL-int_hero-r1 (render shots/m1/int_hero_r1.jpg + close-ups pier/altar/board; sheet judge/sheet_int_hero_r1.jpg). HEAD f58794f. Handed back.
State: night nave, bake #5 applied (cathedral/bake/gi.bin, 72 spp), look: exposure 30, giScale 11, giSoft 1.1, ambient [0.0026,0.0033,0.0047], key (moon) color [0.075,0.098,0.15] scatter 0.0003, glass gains east 0.085 / others ~0.012.
Measured at int_hero 1080p high, cathedral only: 912k triangles, 134 draws, 113 MB textures (KTX2), 54 textures.
Verdicts will arrive as judge/queue/FULL-int_hero-r1/VERDICT_A.md and VERDICT_B.md.
OWED NEXT (in this order unless the lead says otherwise):
 1. Shared NIGHT SKY kit (moon disc with phase, stars, Milky Way adapted from shared/legacy/aethelgard/environment/world-celestial.ts + world-celestial-shader.ts, driver main game/src/legacy/aethelgard/world-environment.ts; broken cloud) usable by both zones; SKY.keyDir already = moon (0.9123,0.4067,-0.0478), SKY.moonPhase 0.56.
 2. Skill pack reading + NOTES of what was taken (procedural-architecture/geometry audits, POM, materials, fields, vfx, GTAO, bloom, grading, image-pipeline, shadow-systems, visual-validation); add preview debug views (post=0, view=albedo|gi|normal|ao|shafts).
 3. room-at-dawn gap list: USE: baked path-traced per-vertex irradiance + dominant direction, env for specular only, contact AO, bloom, filmic grade, deterministic seeds, bevelBlock on most blocks. LACK: box-projected reflections (interior cube is not parallax-corrected), bevels on swept/extruded parts (wallShape walls, tracery), authored imperfection (chips, cracks, soot, wax, dirt decals), denser tessellation where light changes fast (candle pools are per-vertex blobs), subsample AA accumulation, a proper reflection for the board (planar; adapt Legacy pond-planar-reflection).
 4. Judges' list from r1. Known gaps I already see: west foreground (stair, balustrades, landing, drop) too dark and crude; candle wax/newel tops burn out; board is 8 squares wide vs the target's 4-wide strip (script needs 8x8: decision flagged to lead); pews too sparse/dark; no cracks/chips on piers; vault and triforium detail; glass still schematic; statues' per-instance light uneven; int_pier camera framing.
Dev server: stopped at hand-back (restart with the vite command at the top of these notes).

## HANDOFF STATE 2026-11-17 00:17 (cathedral + foundation; paused by the creator before any round-2 change was rendered)
HEAD: bebc816 on wyrdmark-env (worktree clean, nothing untracked). Previous HEAD f58794f = the judged round-1 state.
Nothing queued for judges since FULL-int_hero-r1 (4.45). No bake was run; cathedral/bake/gi.bin is still bake #5 and still
matches the geometry (no geometry was changed). No dev server, bake or capture of mine is running.

### Changed since f58794f (one commit, bebc816, WIP)
- shared/story/wyrdmark/zone.ts: CameraSpec.shiftX (horizontal lens shift, fraction of frame width, positive moves the
  picture right). Type only; no camera uses it yet.
- main game/src/story/wyrdmark/stage.ts: setPose(position, target, fov, family?, shiftY = 0, shiftX = 0) writes
  projectionMatrix.elements[8] -= shiftX * 2 (elements[9] += shiftY * 2 as before); setCamera passes spec.shiftX;
  resize() now preserves both shifts.
- main game/src/story/wyrdmark/harness.ts: pose=x,y,z,tx,ty,tz,fov[,shiftX,shiftY].
- Runs? Desktop `tsc -b` passes (exit 0). NOT rendered: the one capture with the shifted pose was stopped by the pause,
  so the sign of shiftX is unverified on screen. Wyrdmark tests not re-run. Graveyard zone not re-captured (the change
  is additive: default 0, existing cameras unaffected).
- Nothing is half-edited. cameras.ts, nave.ts, furnish.ts, layout.ts, materials, looks: untouched.
- Scratch only (not in git): tools/camfit.mjs (camera fit, below), shots/w/pose_wide.jpg (a fov-74 test, exp x6).

### Findings worth keeping (read: both verdicts, the target, nave.ts, furnish.ts, layout.ts, stage.ts, materials.ts, glass.ts)
- The "missing foreground" in r1 is mostly LIGHT, not missing geometry. The sunken landing, the stair up to the board,
  the drop, the well, the balustrades and newels, the crypt arcade under the board, the rib vaults, the triforium with
  balustrade and the clerestory all exist (nave.ts floors/arcades/naveVault, furnish.ts westRails) but render black.
  shots/w/pose_wide.jpg shows them at exposure x6.
- Camera: tools/camfit.mjs fits a pose to anchors read off the target (rose centre and top, board near corners, paving
  far corners, stair foot). Best fit square to the nave with a lens shift (rms 23 px):
  position [-29.43, 10.82, 6.47], target [19.85, 2.36, 5.77], fov 58.7, shiftX 0.135, shiftY 0.036, with the east rose
  at Y 24, glazed radius 6.3 (ALTAR.roseY 23 -> 24, roseR 5.6 -> 6.3). With yaw instead of shift (old style) the near
  board edge slopes (left corner y 840, right y 930); the target's is level, hence the shift. A pinhole camera cannot
  hit every anchor: the target's perspective is not self-consistent (board is off the rose axis in it).
- Moon shaft with the rose at Y 24 still lands on the board (centre X about +1).
- Stray objects the judges want gone: the pier-foot statues at X = -12 (furnish.ts lights(): `for (const x of [-12, 21, 32]) statue(...)`),
  which are the bottom-left statue and the bottom-right figure. Target statues: left about (775,520), right (1455,575),
  two flanking the altar.
- "stoneDark" (stone_block_wall) reads as red-brown brick in the drop and under-cathedral; pews read red because of the
  wood tint [0.3,0.2,0.15] at sat 0.8 under warm light; iron reads orange because its albedo is near black and only the
  warm specular shows.
- Bake hooks for a shaped cool fill instead of flat ambient: kit.lights (BakedLight: position, color, radius) are
  traced with shadow rays in bake.ts; candles use CANDLE = { color [1.0,0.6,0.26], intensity 0.055, radius 11 }.
- Skill pack and room-at-dawn: NOT read in this session (only the router notes above from the previous agent stand).
  Shared night sky: NOT started (graveyard's adaptation is at 21671c1 on wyrdmark-graveyard, zones/graveyard).
  Prop float/intersection check: NOT written.

### Commands
- Dev server: cd "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env-wt/main game" && npx vite --config /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/vite.wt.config.ts --port 5340 --strictPort --host 127.0.0.1
  (background, outside flock; stop with: pkill -f "vite --config .*vite.wt.config.ts")
- Capture (takes the shared lock itself): cd /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env && node tools/shot.mjs --out shots/<dir> --w 1920 --h 1080 --q high --zones cathedral int_hero
  working preview: --w 960 --h 540 --q low [--exp 6] [--tag name] [--pose x,y,z,tx,ty,tz,fov,shiftX,shiftY]  (write "--pose <value>", not "--pose=<value>")
- Camera fit: cd /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env && node tools/camfit.mjs [stairFootX]
- Bake (about 8 min at these settings, commit first): cd /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env-wt && node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/bake.ts --zone cathedral --assets /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/assets-public/assets/story/wyrdmark --out /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/assets-public/assets/story/wyrdmark/cathedral/bake/gi_next.bin --spp 72 --low 16 --passes 3 --workers 2   (then mv gi_next.bin gi.bin)
- Typecheck: cd "/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env-wt/main game" && npx tsc -b
- Wyrdmark tests: cd /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env-wt && node main-game-vr/node_modules/tsx/dist/cli.mjs --test shared/story/wyrdmark/*.test.ts
- Judge packs: node tools/judge-pack.mjs (see its header); sheet: python3 tools/sheet.py

### Next three steps I would take
1. Set int_hero to the fitted pose (cameras.ts, with shiftX/shiftY) and ALTAR.roseY 24 / roseR 6.3 (also the ENVELOPE
   comment in layout.ts), capture at 960x540 with --exp 6 to confirm the shift sign and framing against the target
   (tools/sheet.py overlay), move the X = -12 statues to the target positions.
2. Make the foreground read, then bake: sconces on the two west piers, candelabra and newel candles on the landing and
   round the well, cool baked fill lights (kit.lights) inside the clerestory and aisle windows so vault, triforium and
   aisles lift without flat ambient; replace stoneDark's brick look in the drop; break the board's near-right corner
   (h1 cantilevered, broken slab edges, rubble on the crypt arcade). Commit, bake, capture 1080p, queue the first A/B
   (before = shots/m1/int_hero_r1.jpg).
3. Light and image pass without rebake (stage.ts and the interior look): nave-wide haze with depth falloff, lower bloom
   radius, flame shapes in deeper amber (flame tint [4.2,2.5,0.85] is what clips to white), de-blow the east glass
   (gain 0.085), then the planar or screen-space floor reflection (adapt Legacy pond-planar-reflection). After that the
   architecture pass (slimmer many-shaft piers, moulded capitals and bases, the rose in a moulded recess under the
   vault, reredos, iron chandeliers) and the owed shared night sky, each as its own A/B.
