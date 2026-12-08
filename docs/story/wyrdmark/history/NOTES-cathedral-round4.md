# wm-cathedral notes (cathedral agent, round 2)

S = /tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad
Worktree $S/wm-cathedral-wt (branch wm-cathedral, from wyrdmark-env 97feb69). Port 5342.

## 2026-11-17 01:40 start
- Read AGENT_RULES, prompt 1/3/5/6/7/9/10/14, NOTES-cathedral HANDOFF, r1 verdicts, target, r1 frame, cathedral-a/b refs, leyndell refs (sheet: look/refs_sheet.jpg).
- Fitted pose checked on screen (shots/base/pose_pose.jpg, look/s1.jpg, look/o1.jpg overlay): rose lands at x 0.605 W (target 0.61);
  with shiftX 0 it would be at 0.47, so POSITIVE shiftX = picture moves right is the correct sign. Overlay matches rose, altar, board near edge, left aisle window.
- A/B flags: ?ct=a,b (Node: CT=a,b), shared/story/wyrdmark/zones/cathedral/flags.ts. Geometry flags (cam, fore) each get their own bake
  file cathedral/bake/gi.<flags>.bin (ZoneModule.bakeFile, wyrdmarkBakeFile, stage loads it).
- Flags: cam (item 1), fore (item 2), look (item 3a), refl (item 3b).

## Tools (scratch)
- tools/proj.mjs '[[x,y,z],...]' projects world points through the fitted int_hero camera; tools/unproj.mjs px py planeY back-projects.

## Commands
- Dev server: cd "$S/wm-cathedral-wt/main game" && npx vite --config $S/wm-cathedral/vite.config.ts --port 5342 --strictPort --host 127.0.0.1
- Bake (commit first; ~17 min while the machine is shared):
  cd $S/wm-cathedral-wt && CT=cam,fore node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/bake.ts --zone cathedral --assets "$S/wm-cathedral-wt/main game/public/assets/story/wyrdmark" --out "$S/wm-cathedral-wt/main game/public/assets/story/wyrdmark/cathedral/bake/gi.cam-fore.bin" --spp 72 --low 16 --passes 3 --workers 2
- Capture: node docs/story/wyrdmark/tools/shot.mjs --base http://127.0.0.1:5342 --out <dir> --w 1920 --h 1080 --q high --extra ct=cam,fore --tag x int_hero

## 2026-11-17 02:10 (after a container restart)
- HEAD 63a53b3. Item 1 QUEUED: c2-ab-1-camera (before = shots/ab1/int_hero_before.jpg, old camera, no flags; after = shots/ab1/int_hero_after.jpg, ct=cam,
  new camera; bake gi.cam.bin committed). cam also sets Look.keySpecular 0.3 (the new view sees a blown moon glint on the marble otherwise).
- fore/look/refl code committed (cbc5aac), untested at 1080 except: look haze was too milky at first (toned down since), refl compiles and works
  (one tile showed a reflection in int_board), flames not yet seen up close.
- Running: quick fore bake (12 spp, for tuning fill levels) -> cathedral/bake/gi.cam-fore.bin, log bake-fore-q.log. Then: look at 960 low with
  ct=cam,fore, tune kit.lights fill colours in furnish.ts foreground(), commit, full bake (72/16/3), 1080 capture, pack c2-ab-2-fore
  (before = shots/ab1/int_hero_after.jpg).

## 02:35 cam WON (c2-ab-1-camera) -> default (378e2d1): layout ALTAR.roseY 24 / roseR 6.3, gi.cam.bin promoted to gi.bin. Flag list now: fore, look, refl.
- Judge's "worse in winner": crushed top-left/left window/upper arcade (fore fills address it), glare on left chandelier (~700,378), purple speck (~600,630, a floor
  candle cluster). Added a NaN/overflow sanitizer in FOG_FRAG (31001a0); recheck both in the next 1080 frame.
- Tests: the right command is node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs --test shared/story/wyrdmark/*.test.ts shared/story/wyrdmark/zones/*/*.test.ts  (7 pass)
- Quick fore bake (12 spp) looked right (shots/t/int_hero_foreq.jpg): vault/triforium/aisles lift, foreground reads. Its file is gi.fore.bin (copy in scratch gi.fore.quick.bin).
- RUNNING: full fore bake -> $S/wm-cathedral/gi.fore.full.bin (log bake-fore.log). When it says "wrote": mv it to "main game/public/assets/story/wyrdmark/cathedral/bake/gi.fore.bin",
  git add + commit, capture 1080 ct=fore (tag after2), pack c2-ab-2-fore with before = shots/ab1/int_hero_after.jpg (default camera, no flags; identical to current default).

## HANDOFF STATE 2026-11-17 (hand-back after items 1-3)
HEAD 5cd0c5d on wm-cathedral, worktree clean. Dev server stopped at hand-back. No bake running.
Default state = fitted camera + rose Y24/R6.3 + moved statues + keySpecular 0.3 (won c2-ab-1-camera), bake gi.bin.
Queued, all from int_hero 1920x1080 high, both zones, t=0:
- c2-ab-2-fore: before shots/ab2/int_hero_before2.jpg (default) vs after ct=fore (bake gi.fore.bin); close-up int_board.
- c2-ab-3-look: before ct=fore vs after ct=fore,look; close-up int_altar.
- c2-ab-4-refl: before ct=fore,look vs after ct=fore,look,refl; close-up int_board.
  (stacked: each assumes the previous one is kept; if one loses, re-capture the next pair without it.)
When a flag wins: make it default as done for cam (remove ct() checks; for fore also rename gi.fore.bin -> gi.bin and drop "fore" from GEOMETRY_FLAGS).
Numbers at int_hero, both zones: default 913,727 tris / 135 draws; fore 926,307 / 137; fore+look+refl 1,800,444 / 190 (the floor mirror re-renders the
scene: refl roughly doubles triangles; off on q=low). Textures 620 MB with both zones (cathedral alone 108 MB; graveyard 516 MB not KTX2 yet).
Best current frame: $S/wm-cathedral/int_hero_best.jpg (= ct=fore,look,refl).
Open: purple speck ~ (600,630) still faintly there (floor candle cluster on the north aisle, cause not found); pews red, iron orange (item 5);
architecture (item 4) not started; refl reflections are soft (GGX 16 taps over a half-res mirror), no crisp candle streaks; look haze lifts the
altar but reads milky in int_altar.

## HANDOFF STATE 2 (after round-2 pack, mirror and night A/Bs)
HEAD 335ba84, clean. Dev server stopped. fore, look, refl are default (d322aae; fore bake is now gi.bin; GEOMETRY_FLAGS empty).
Queued: c2-full-int_hero-r2 (shots/r2/*, READY written); c2-ab-5-mirror (r2/int_hero.jpg vs ab3/int_hero_a.jpg: mirror skips statues, plinths,
pews, tombs, rubble, iron, wax, under-cathedral; wet patches softer; applied directly in 68fe498, NOT behind a flag: revert that commit if it loses);
c2-ab-6-night (ab3/int_hero_a vs ab3/int_hero_b, flag ct=night: flame glow cards in flame.ts, Look.giHeightTint cool upper walls, shafts 1.2,
thinner warm haze; close-up int_altar).
Numbers int_hero both zones: default now 1,466,263 tris / 158 draws; night 1,469,411 / 161. Textures 620 MB (cathedral 108).
Next: if night wins make it default (remove ct("night") branches in index.ts/furnish.ts/zones/cathedral.ts); item 4 architecture not started.

## HANDOFF STATE 3
HEAD = see git log (mir/glow flags commit after d31552e revert). Default = full mirror, no night (c2-ab-5 and c2-ab-6 lost; 68fe498 reverted).
Queued: c2-ab-7-mirror2 (ab4/int_hero_d vs ct=mir; 1,800,444 -> 1,609,993 tris, still over 1.5 M; speckle beside the left pews NOT clearly fixed:
cause unproven, may not be the mirror at all - check key specular/normal-map aliasing on cathedral.floor next), c2-ab-8-glow (ct=glow: halos only).
Round 2 = 4.5 (stall rule). NEXT (lead's order): ONE structural change: 1 upper architecture rebuild, 2 foreground (real hole at near-right corner onto a lit
crypt arcade, ~7 deep worn steps between heavy newels, remove newel candles and board-edge candle pedestals), 3 materials/props; soften the rose
projection into a coloured pool and kill the specular hotspot. Read $S/orch/judge/queue/c2-full-int_hero-r2/VERDICT_A.md, VERDICT_B.md first. Not started.

## 2026-11-17 round 3 (new cathedral agent) - structural change
- 8406f4d: mir (tie) and glow (won) made default; lost `night` flag code removed. tsc + 7 tests pass.
- Diagnosis (shots/c3/int_hero_exp8.jpg = default at --exp 8): the vaults, arcade, triforium and clerestory all EXIST; at
  exposure 1 they sit ~3 stops under the candlelit floor, so judges read "no vault". The east end is a 33x45 m flat wall
  with the last vault bay's wall rib as "one big arch". The "black block" under the near board edge is the 5 m spandrel
  wall of the under-board arcade (arches spring at Y -5.2, the frame's bottom row only reaches Y -5 through the drop).
  The target's hole is OUR drop (X -13.1..-8.8, Z 0.6..9.6); its right balustrade is at Z ~12.7, bottom rail X ~-12.5.
- New tool: shared/story/wyrdmark/tools/tris.ts (per-mesh tris; CAM=int_hero gives main + mirror per mesh, matches the
  browser to ~2%; ATTR=1 tallies Kit.add per builder). Default int_hero: main 907k + mirror 668k (cathedral only).
- Floor mirror now culls meshes wholly nearer than the nearest visible floor point (exact, no visual change); kit.chunker
  splits statics so the west end (box max x < -18) merges apart and gets culled (only under arch, names change).
- arch flag (3aa1b79, 4930772): slenderPier (12 shafts, own capitals, octagonal abacus, plinth ~half; west pair r 1.7,
  others 1.35), soffit roll + second roll + hood on arcade arches, ridge ribs + formerets in all vaults, 2 candles on every
  triforium rail (128), rose recess screen X 51..54 (3 stepped orders, rolls, shafts, hood, blind lancets), east bay
  clerestory narrowed, clerestory fill x1.7. int_hero (cathedral) arch 1.577 M vs default 1.574 M.
- front flag (18d77a2, aecb21a; geometry, bake gi.arch-front.bin, always tested ON TOP of arch): STAIR 7 worn DARK steps
  (rise 0.25, run 0.62, Z -7.2..0.4) on a bed, heavy newels (heavyNewel) at head and foot, filled ground either side at Y 0;
  hole widened: DROP_Z1 12.9 and DROP_EAST X[-9.1,-5.4] Z[9.1,12.9] (cutRects() splits the floor slabs round holes);
  under-board arcade springs at -4.2 (was -5.2) with rolls, so the hole shows arches not a 5 m spandrel; crypt lit by 5
  candle clusters + 3 warm baked lights; right balustrade at Z 13.15 + return at X -5.15; bottom rail = low parapet on the
  landing (Y -1.4) then floor level; PIT X[-9.2,-3.4] Z[-17.2,-10.8] floor -2.6 with balustrade, rubble, candles; first
  pew rows removed where the hole/pit are; no newel candles, no board-edge candelabra; overHole() keeps candles/rubble
  off the openings. Tris int_hero (cathedral) arch+front 1.622 M.
- Checks: tsc clean, 7 tests pass (4 shared tests also pass with CT=arch,front). Graveyard-only ext_hero builds (shots/c3/ext_hero_gy.jpg).
- 04:25 QUEUED c3-ab-1-arch: before shots/ab1/int_hero_before.jpg (default, 1,602,395 tris / 170 draws) vs after
  shots/ab1/int_hero_after.jpg (ct=arch, bake gi.arch.bin committed ed23de6; 1,617,589 tris / 180 draws); close int_pier.
  Bug found and fixed in ed23de6: the chunker leaked into the graveyard build (graveyard bake applied 25 instead of 40);
  kit.chunker is reset after the cathedral build. The old purple speck near (600,628) is still there, small.

## HANDOFF STATE 4 (round 3, after queueing c3-ab-1-arch and c3-ab-2-front)
Branch wm-cathedral, worktree clean except as noted below. Flags: arch, front (both geometry flags, GEOMETRY_FLAGS
["arch","front"]: bake gi.arch.bin for ct=arch, gi.arch-front.bin for ct=arch,front; front is only built/judged on top of arch).
Default = mir + glow (8406f4d). Queued (stacked):
- c3-ab-1-arch: shots/ab1/int_hero_before.jpg (default) vs shots/ab1/int_hero_after.jpg (ct=arch); close int_pier.
- c3-ab-2-front: shots/ab2/int_hero_before.jpg (= ab1 after, ct=arch) vs shots/ab2/int_hero_after.jpg (ct=arch,front); close int_board.
When arch wins: remove the ARCH branches (nave.ts ARCH const, furnish.ts uses), git mv gi.arch.bin -> gi.bin, drop "arch"
from GEOMETRY_FLAGS (then the front bake file becomes gi.front.bin: rename gi.arch-front.bin). If arch loses but front is
wanted, front must be rebaked alone (CT=front -> gi.front.bin) and re-judged.
Commands:
- tris per mesh at a camera: CT=arch,front CAM=int_hero N=20 node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/tris.ts
- quick bake for tuning (6 min): same bake command as above with --spp 12 --low 4 --passes 2; full = --spp 72 --low 16 --passes 3 (~23 min shared machine).
- wait without foreground sleep: timeout 590 bash -c "until grep -q X file; do timeout 10 tail -f /dev/null; done"
Next (item 3, flag mat): pews (91k tris + mirror: rebuild cheaper and brown oak with carved ends, tess 1.4 triples them),
tiered iron chandeliers at the 5-6 target positions (remove the ring chandeliers; the big near-right one is 3x too wide),
leaded glass texture, reredos central canopy, coursed grey limestone + weathering field, rose projection as a soft tinted
pool (it is the real shadow of the rose tracery in the key's shadow map: needs a projector/cookie on the receivers) and
the key specular hotspot on the near white tile (keySpecular 0.3). Budget: arch+front int_hero ~1.66 M in the browser;
cut pews/flames/balusters in mat to get under 1.5 M. Purple speck at ~(600,628) still unexplained.
- 05:15 QUEUED c3-ab-2-front (bake gi.arch-front.bin committed 3c02aff): int_hero 1,664,787 tris / 183 draws; int_board close.
  Best frame for the creator: $S/wm-cathedral/int_hero_best.jpg (= ct=arch,front). HEAD 3c02aff. Dev server stopped.
  Foreground still weak: right foreground (X 1350-1650, Y 850-1080) and the hole left of the lit arch are near black.

## HANDOFF STATE 5 (after c3-ab-1-arch and c3-ab-2-front WON; full round r3 queued)
HEAD 37d18ee on wm-cathedral, worktree clean, dev server stopped, no bake running.
- f068e41: arch + front are the default (ARCH/FRONT_ON branches removed, gi.arch-front.bin -> gi.bin, gi.arch.bin deleted,
  GEOMETRY_FLAGS empty, no cathedral flags left). tsc clean, 7 tests pass, graveyard-only ext_hero builds (shots/c3/ext_hero_gy2.jpg),
  bake applies to the same 132 meshes as under the flags.
- 37d18ee: the purple/orange speck at int_hero (600,628) is FIXED. Cause: MSAA (high tier only, 4 samples). Sub-pixel
  candle-top triangles under floor-level flames were shaded at the pixel centre outside the triangle; the extrapolated baked
  light ran huge; one sample resolved and bloomed into a blue-ringed blob. Not the mirror, not the flames or glow cards
  (both tested by skipping them in the mirror: speck stayed; with samples 0 it vanished). Fix: vGi/vGd are `centroid`
  varyings in materials.ts. Verified on a high-tier capture (shots/c3/speck5.jpg = after, speck4 = no MSAA, speck3 = before).
- QUEUED c3-full-int_hero-r3: shots/r3/int_hero.jpg + int_board, int_altar, int_pier (1920x1080 high, both zones, t 0);
  prev = r2 frame + VERDICT_B. int_hero 1,664,787 tris / 183 draws; textures 620 MB (cathedral 108 MB).
- Best frame for the creator: $S/wm-cathedral/int_hero_best.jpg (= shots/r3/int_hero.jpg).
Next: item 3 `mat` (not started): see HANDOFF STATE 4 list, plus "less rubble and fewer fallen pews than the target"
(front winner note) and "near piers at the frame edges crowd the frame more" (arch winner note: the west pair is r 1.7,
pierRadius() in nave.ts; consider 1.5). Budget 1.66 M -> 1.5 M: pews (tess 1.4, 85k + mirror) first.

## 2026-11-17 round 4 (new cathedral agent, c4)
- Read rules, HANDOFF 5, prompt 1/3/6/7/9/10/14, r3 verdicts A/B, target, r3 shots, refs; skills: procedural-fields field-stack-recipes
  (one world-space coordinate domain owns every channel; fade detail with distance) used for the limestone.
- 4f14575 flag `stone` (material only, no bake): main game/src/story/wyrdmark/lime.ts. Interior-family factories for stone,
  stoneTrim, cathedral.stoneDeep, cathedral.floor (floor keeps the planar receiver) in zones/cathedral.ts; exterior untouched.
  World-space courses/drums/flagstones, per-block tone, chipped arrises, spalls, cracks, damp streaks, soot above sconces; bump
  from the height field (dFdx), faded by fwidth; grain from plastered_stone_wall (mean lin lum 0.062). Albedos are LOW on purpose
  (0.045..0.08): the scene's exposure was tuned for the old ~0.07 albedos (first try at 0.2 blew everything out).
  Light: after giSoft, gi desaturated 30% on stone, and vertical stone y -0.6..17 gets lLight = max(near-floor, 0.34 + 1.7*pool),
  pool = sum w/(1+1.5 r^2) over sconce groups (candles 2.5<y<9.5, |z|>13.5, merged per sconce; uniform array of 96); back to 1
  above y 17..25. East wall x>50.5, y 15.5..34 x0.3 outside r 7.2..10 of the rose.
- QUEUED c4-ab-1-stone: before shots/r3/int_hero.jpg (default) vs after shots/ab1/int_hero_stone.jpg (ct=stone);
  close int_pier, int_altar (r3 vs ab1/*_stone). Tris unchanged 1,664,787 / 183 draws.
- 27ff527 flag `props` (geometry; GEOMETRY_FLAGS ["props"] -> bake gi.props.bin): furnish.ts PROPS const. oakPew() ~190 tris
  (tess 0; pews 84.6k -> 16.1k per pass), north block intact, south block's 4 front rows tilted/broken, toppled pew + block in
  the south aisle at (2.3, 20.4), rubble heaps both aisles; no votive candles on pew ends; ironCrown() x7 (5 fitted to the
  target's crowns with tools/proj.mjs grid search, 2 far) instead of the 16 ring chandeliers; ironSconce() (wallLight wrapper)
  replaces gothic sconce() in lights()/foreground(); statue() tall moulded plinth 2.3 m; north bay b=3 gets a gabled wallTomb.
  Desktop (zones/cathedral.ts): interiorProps factories for iron (dark, metal 0.35), wood (brown oak, sat 0.32), wax, statue
  (matte); shapedFlameMaterial(amber) + smaller halos; interior flames swapped to flameGeometry(5) (kit.ts takes segments).
  tris tool CT=props int_hero: 1,508,675 (default 1,625,843) before the flame swap.

## HANDOFF STATE 6 (2026-11-17, stopped by the coordinator: the environment goes to a different agent)
Branch wm-cathedral, worktree $S/wm-cathedral-wt. Dev server and the full props bake were killed (bake was in pass 1/4, ~20%;
no half-written file kept). Default unchanged from HANDOFF 5 (r3 state, gi.bin). Checks at c60bd1a: `npx tsc -b` clean, 7 Wyrdmark
tests pass (4 shared tests also pass with CT=props). No shared requests.
Flags (?ct=a,b in the preview URL; CT=a,b for Node tools):
- `stone` (material only, no bake; lime.ts + factories in zones/cathedral.ts): coursed cool-grey limestone, cracks/spalls/soot,
  sconce light pools on vertical stone, darker east wall. PACKED: c4-ab-1-stone (before shots/r3/int_hero.jpg = default, after
  shots/ab1/int_hero_stone.jpg; close-ups int_pier, int_altar). Tris unchanged 1,664,787 / 183 draws.
- `props` (geometry, GEOMETRY_FLAGS ["props"], bake file cathedral/bake/gi.props.bin): oak pews (84.6k -> 16.1k tris), 7 iron
  crowns instead of ring chandeliers, iron sconces, tall statue plinths, north b=3 wall tomb, rubble, iron/oak/wax/statue
  materials, amber flames, 5-sided flames. NOT PACKED, NOT JUDGED. Its committed gi.props.bin is only a 12-spp TUNING bake made
  from 27ff527 geometry (the rubble mesh changed in c60bd1a, so 1 mesh shows "missing" and renders unbaked/white): rebake at full
  quality before judging. Browser int_hero with props: 1,508,347 tris / 183 draws (quick-bake capture, both zones).
  Seen at 1080 with the quick bake (shots/c4/int_hero_p1.jpg, int_board_p2.jpg): crowns sit at the target's positions; pews
  still dark (oak lightened after); not yet checked combined with stone.
- Not started: glass (leaded aisle glass, soft rose pool, haze), crypt (hole read, newel candles).
Commands (from the worktree root):
- Dev server: cd "main game" && npx vite --config $S/wm-cathedral/vite.config.ts --port 5342 --strictPort --host 127.0.0.1
- Full props bake (commit first, ~25 min): CT=props node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/bake.ts --zone cathedral --assets "$S/wm-cathedral-wt/main game/public/assets/story/wyrdmark" --out "$S/wm-cathedral-wt/main game/public/assets/story/wyrdmark/cathedral/bake/gi.props.bin" --spp 72 --low 16 --passes 3 --workers 2
- Capture: node docs/story/wyrdmark/tools/shot.mjs --base http://127.0.0.1:5342 --out <dir> --q high --t 0 --extra ct=props --tag x int_hero int_board
- Pack props: judge-pack.mjs pair int_hero shots/r3/int_hero.jpg <ct=props frame> --id c4-ab-2-props (refs/target as c4-ab-1), close int_board.
- Tris: CT=props CAM=int_hero N=20 node --import ./shared/story/wyrdmark/tools/three-resolve.mjs --import ./main-game-vr/node_modules/tsx/dist/loader.mjs shared/story/wyrdmark/tools/tris.ts
