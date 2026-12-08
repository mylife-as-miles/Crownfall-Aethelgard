# Ealdholt residents: integration for the smithy household

*Proposed by the Claude character workflow, 6 November 2026; revised 7 November by the round 1 art fixer and the
round 1 motion fixer; asset facts revised by the round 2 art fixer (faces, levels, props) and motion, transition,
workstation and envelope facts by the round 2 motion fixer. NOT APPLIED. Working placeholder: role labels only, no
names, history or private canon. Codex owns household simulation, saves, navigation, route presentation and resident
animation integration; nothing here edits `resident-actors.ts`, `household-*.ts`, `people-life*.ts`,
`route-presentation.ts`, `village-view.ts` or `preview-experience.ts`. The five patches below are proposals against
Codex's commit 502057e.*

*Population (7 November): the creator's 100-resident village, its fidelity tiers, the crowd art architecture, the
presence contract, the crowd adapters with their measured runtime costs and contract patches 6 and 7 are in
`population-README.md` beside this file; the four smithy sets below are unchanged. All 96 crowd residents are now
published, and `population-art-README.md` describes the typed art registry of all 100 residents
(`village-population-art.ts`: files, clip library, motions, props and worn-prop rest attachments). The shared clip
libraries are in `clip-library-README.md`.*

## What is delivered

Four residents of one connected household (`shared/legacy/aethelgard/characters/household-casting.ts`),
each published as a set under `main game/public/assets/legacy/environment/aethelgard/characters/`
(desktop canonical, mirrored to Quest by `scripts/sync-legacy-environment-assets.mjs`):

| Resident ID | Set | Work clip and place | Other clips | Held props, rests and workstation |
| --- | --- | --- | --- | --- |
| `ealdholt-village-smith` | `village-smith-v1` | `work_hammer` at `smithy-forge` | idle, walk, walk_start, walk_stop, talk, work_enter, work_exit | hammer (hand_r), tongs with the workpiece in their jaws (hand_l); rests on the anvil: `prop_hammer_rest`, `prop_tongs_rest`, `prop_workpiece_rest`; workstation: anvil and stump |
| `ealdholt-smithy-spinner` | `smithy-spinner-v1` | `work_spindle` at `smithy-house` | idle, walk, walk_start, walk_stop, talk, work_enter, work_exit | spindle, its yarn (`prop_spindle_yarn`) and the fibre roll (all hand_l; the spindle spins and the yarn pays out by props clip); rests tucked in her apron band (hips joint): `prop_fibre_roll_rest`, `prop_spindle_rest`; workstation: basket; a loose bucket |
| `ealdholt-smithy-child` | `smithy-child-v1` | `work_bellows` at `smithy-forge` | idle, walk, walk_start, walk_stop, talk, work_enter, work_exit | none held; workstation: post, lever, bellows (top board, pleats), chain, hearth, small bucket (the lever, top board, pleats and chain move by props clip) |
| `ealdholt-smithy-elder` | `smithy-elder-v1` | `work_carving` at `smithy-house` (seated) | idle, walk, walk_start, walk_stop, talk, **sit**, sit_down, stand_up, work_enter, work_exit | stick (hand_l) in every clip but carving; knife (hand_r) and spoon blank (hand_l) while carving; rests: `prop_stick_rest` leaning on her left knee (workstation frame), `prop_knife_rest` and `prop_spoon_rest` in her girdle (hips joint); workstation: stool, bowl, mallet |

Every set has `<set>-desktop-lod0.glb`, `<set>-desktop-lod1.glb` and `<set>-quest.glb` (since round 2 every level
carries the 64 joints and the same 44 face morph targets, so every level needs patch 1), `<set>-props.glb` and
`<set>-props-quest.glb`, plus
`manifest.json` (version 2: measured budgets per level, every clip with duration and its motion facts, the
face-joint convention and LOD calibration, props by clip, mechanism clips, clip events and face cues, the
channel pruning and layer-check counts), `provenance.json` (per-file SHA-256 and per-clip origin), `SOURCES.md`
and licence texts. All levels of a set share one 64-joint skeleton and one clip set, so a resident identity can
swap levels.

`shared/legacy/aethelgard/characters/household-art-assets.test.ts` checks the published files against the typed
lookup (clips, 64 joints, morph tier, triangle/material/texture budgets, prop nodes and mechanism clips on both
platforms, calibration, events and face cues, no face channels in body clips).
`household-art-runtime.test.ts` (round 2) parses the GLBs and skins them on the CPU without a renderer: every level
closes its eyes on the morph path and on the joints-only path (eyeball vertices seen from three views 0.3 m in front;
at most 1 percent of the open-eye views may remain), every documented clip join below meets within 1 degree at every
body joint on desktop LOD0 and Quest, and every spinning props-clip node turns about its own axis with its geometry
centred on it.

## Art (round 1 art fixer; interface facts)

* **Props per platform.** `<set>-props.glb` (desktop: one 1k atlas material for every prop) and
  `<set>-props-quest.glb` (Quest: the same nodes with a 512 px atlas and the big decimated models halved).
  `householdPropsFileFor(level)` names the file for a resident level. Static workplace props are merged into one
  mesh `workplace_static` (one draw); mechanisms stay separate nodes. Each props file is decoded as one unit.
* **Smith's hammer frame:** butt at the origin, handle along +Y, striking face toward -Z (`hammerFaceLocal` in the
  manifest). The work clip is solved for this frame (see Motion).
* **LOD1 and Quest heads** (round 2) are the resident's own LOD0 head decimated with its lid, lip and atlas-seam loops
  kept, carrying the LOD0 face morphs (blink closed exactly at the lid loops) and the LOD0 brows, beard and scalp
  hair painted into the skin; same 64 joints and face joints. Their joint weights and calibration still come from
  the motion stage (see Face) and drive the face clips.
* **Level selection.** `selectHouseholdArtLevels(requests, platform)` (pure, deterministic) assigns
  `desktop-lod0` / `desktop-lod1` / `quest` / null per resident from distance and conversation, with hysteresis
  (`HOUSEHOLD_LEVEL_DISTANCES`) and the `maxSimultaneous` counts of `HOUSEHOLD_LOD_BUDGETS`. Since round 2 a
  resident over capacity is demoted to the cheapest built level and listed by `selectHouseholdArtLevelsDetailed` in
  `overCapacity`; null means only beyond the last built level's distance.
* **Layer check.** `scripts/characters/review/penetration_check.py` counts skin and inner-garment vertices that come
  out through their cover per clip; manifests carry the counts under `penetration`.

## Motion (round 1 and round 2 motion fixers)

* **Walks** face their path (re-aimed along the travelled chord and the pelvis and shoulder facing; feet turned out
  7 degrees). Stance windows come from the sole heights; an authored heel-to-toe roll (heel rocker, flat foot, heel
  rise about the ball) is locked to the ground with a double-support phase and the pelvis lowers where a leg would
  over-reach. Measured mid-swing toe clearance is in the art doc (section 16); it is about 1.4 to 1.7 cm, not the
  1.8 cm round 1 claimed. `clips.walk` in the manifest carries `stanceWindows`, `contactFrames`, `strideMetres`,
  `speedMetresPerSecond`, `toeOutDegrees`.
* **Idle and talk are per resident** (round 2): each idle has its own sway rhythm and weight shifts (the smith settles
  onto one leg, the spinner passes her weight from foot to foot, the child swaps feet three times a loop, the elder
  leans toward her stick); talk is built on the idle with the resident's own gestures (the smith hooks a thumb in his
  belt and beats with the right hand, the spinner clasps her hands at the apron, the child gestures quickly with both
  hands, the elder keeps her free hand under the cloak and talks with her head). Neither moves the feet.
* **Transitions meet exactly:** `walk_start` begins on `idle` at time 0 and ends on `walk` at time 0 (real steps from
  the idle stance); `walk_stop` begins on `walk` at time 0 and ends on `idle` at time 0 (planted last step, closing
  step). Round 2 eases their first and last six frames into the frames of the clip they join, so the joins are exact
  and their velocity carries across (they met within 3 degrees before), and low-passes their hips and knees (the
  child's start knee stopped dead from about 900 degrees a second); the feet blend by position and rotation (solved
  by IK, carried with the root travel) and no sole point is left below the ground. Both carry per-frame
  `rootTravelMetres`. The
  elder's `sit_down` runs idle to sit and `stand_up` sit to idle, feet and stick planted.
* **Work entry and exit (round 2):** every resident has `work_enter` (from `idle`, the elder from `sit`, to the work
  loop's frame 0) and `work_exit` (from the work loop's frame 0 back), each exact at both ends; the hands take each
  held prop from its resting copy and put it back (`workTransitions.swaps` in the lookup and manifest: at the listed
  second the held prop and its rest coincide, measured 0.0 to 0.65 cm and 0 degrees apart, `clips.work_enter.propSwaps`).
  Smith: steps into his striking stance, takes the tongs (0.62 s) and the hammer (0.78 s) from the anvil; the exit
  lays the hammer (0.45 s) and tongs (0.6 s) back. Spinner: draws roll and spindle from her apron band (0.55 s); the
  spindle drops on its yarn, which pays out (`prop_spindle_yarn` scales in the props clip); the exit winds it up and
  tucks both back (1.35 s). Child: steps back into the pumping stance and takes the crossbar from above. Elder,
  seated: leans the stick against her left knee (0.85 s), draws the knife (1.25 s) and the spoon blank (1.55 s) from her
  girdle, sitting upright while her hands are at the girdle, then leans into the carving pose; the exit sits up first,
  tucks spoon (0.55 s) and knife (0.8 s) back and takes the stick (1.35 s). Neither hand crosses her cloak or shoulder
  cape in any frame of either clip (posed-hand test).
* **Work loops.** Smith: the hammer face meets the workpiece on the anvil at `impactSeconds` 19/30 and 49/30 s
  (face-to-strike 0.0 and 0.44 cm, palm 8 cm from the butt); the tongs' quarter turn returns over 0.32 s so the loop
  seam carries no turn. Child: both hands stay on the lever crossbar; the lever turns about its post pivot and the
  chain lifts the bellows' top board, pleats stretching. Spinner: the spindle hangs plumb and spins 9 turns per loop;
  the twirl (round 2) keeps her head up: she turns 40 degrees toward the spindle, leans 20 degrees forward with a 6 cm
  knee bend and flicks the shaft at hip height (pinch 0.1 to 2.5 cm from the shaft); the fibre wrist peaks 5.3 cm above
  the shoulder joint, the head stays at least 9.3 cm from the fibre forearm and 10.6 cm from the roll (manifest
  `work_spindle`). Elder: seated carving with the blade on the spoon surface through each cut and a blow at 2.85 to
  3.35 s; `strokeSeconds` mark the end of each cut (the blade rides the spoon for the 0.35 s before each).
* **Elder's stick (round 2):** 0.84 m from the grip origin to the tip, fist 2 cm below the top; the solver now uses the
  mesh's own length (round 1 used 2 cm less, burying every planted tip 2 cm). In the walk the tip lands 24 cm ahead of
  the right heel as that heel strikes, 19 cm outside the left ankle, comes down vertically (no forward skid), stays
  planted with the ground and lifts straight up before the shaft can reach the cloak (`stick.liftAtYBlender`); the
  hand stays in front of the cloak's opening. A planted tip's rim rests on the ground (lowest stick vertex 0.00 to
  0.01 cm in idle, walk, walk_start, walk_stop, talk, sit, sit_down and stand_up). Shaft inside cloth: 0 frames over
  5 cm in those clips (`scripts/characters/review/penetration_check.py`, `heldStick`). The free right hand stays in
  the room her cloak leaves for it (its walk swing is 15 percent of the capture).
* **Channels:** clips are exported densely, then pruned (`scripts/characters/lib/glb_prune.py`): rest-constant
  channels removed, keys reproduced by interpolation within 0.03 degrees / 0.1 mm dropped (first and last kept).
  Body clips never key face joints and face clips key only face joints, so a face clip never pulls the body.
* **Activities (round 2):** `activityPresentation` in the lookup maps every routine slot of every resident to `work`
  (the role loop, only at the work place), a clip with a stated reason (`talk`/`idle` for conversation or waiting,
  `sit` for rest or conversation, `walk` for travel), `indoors` (asleep, meals, the hearth) or `unpresentable` with the
  planned loop. Keep an unpresentable resident walking between places or out of view: never play idle or talk in
  place of rinsing wool, fetching water, gathering kindling, quenching, sharpening or mending.

## Face

* **Every level** blinks, speaks and emotes with morphs since round 2: the face-rig adapters switch any mesh with
  `eyeBlink` morphs to the joints-and-morphs tier (no adapter change), and the joints aim the eyes with the lids
  following. The lid and jaw joint weights (used by the face clips and by any consumer that drops the morphs) are
  authored from the LOD head's eye and mouth loops (`scripts/characters/lib/face_rig.py`) and calibrated per export:
  `upperLidClosed` brings the upper margin 0.6 mm past the raised lower margin (`lowerLidClosed`, -0.15 rad) and,
  since round 2, rays from three views 0.3 m in front must no longer reach the eyeball (where they did, at the smith's
  inner corners, the lid weights of the skin the eyeball poked through were raised); `jawOpen` parts the lips 18 mm at
  full opening (15 mm on the child). Both paths are checked on every published level by
  `household-art-runtime.test.ts` (round 1's joint blink left the elder's eye 31 percent open). The values are in each
  manifest (`faceRig.lodCalibration`, with `eyeballVisibleAtBlink`) and in the lookup's `faceCalibration`.
* **Talking without authored lines:** `evaluateFacePose({ ..., talking: true })` (or 0..1) drives seeded babble
  visemes from `babbleVisemesAt(seed, time)` (deterministic phrases and pauses, constant time); explicit visemes win.
  No body clip keys the jaw, so talk animation and babble never fight.
* **Clip cues:** `faceCues` (for example the elder's carving blow) through `faceCueAt(cues, clipTime)` gives an
  expression to pass to `evaluateFacePose`.

## Typed lookup

`shared/legacy/aethelgard/characters/household-art-sets.ts` (pure, ES2020) gives per resident ID: set folder and
file names (`householdArtFolder`, `householdArtFile`, `householdPropsFileFor`), `actorMotions` (`idle`, `walk`,
`talk`, `sit`, `work`, and `extra`: `start`, `stop`, `workEnter`, `workExit`, and for the elder `sitDown`, `standUp`),
`propsByClip` (held props), `restingProps`, `workstation`, `workTransitions` (enter, exit, from, swaps),
`activityPresentation`, `workPlaceId`, `faceCalibration`, `propClips` (mechanism clips in the props file), `faceCues`
and `events` (`impactSeconds`, `pullSeconds`, `draftSeconds`, `twirlSeconds`, `strokeSeconds`).
`validateHouseholdArtSets()` checks it against the household casting, including that every prop that changes between
the starting clip and the work loop changes over exactly once each way and that every routine slot is presented.

## Wiring with the actor owner

```ts
const art = getHouseholdArtSet(resident.id)!;                       // shared, pure
const pick = selectHouseholdArtLevels(requests, platform)[resident.id];   // 'desktop-lod1', 'quest', ... or null
if (pick === null) return;                                          // beyond the last built level: draw nothing
const level = pick;
const folder = `${root}/${householdArtFolder(art)}`;
const gltf = await loader.loadAsync(`${folder}/${householdArtFile(art, level)}`);
const manifest = await (await fetch(`${folder}/manifest.json`)).json();  // envelopes, clip facts (cache per set)
const clip = (n: string) => gltf.animations.find(c => c.name === n)!;
const m = art.actorMotions, x = m.extra;
const names: Record<string, string> = { idle: m.idle, walk: m.walk, talk: m.talk, work: m.work, start: x.start, stop: x.stop,
  workEnter: x.workEnter, workExit: x.workExit, ...(m.sit ? { sit: m.sit } : {}),
  ...(x.sitDown ? { sitDown: x.sitDown, standUp: x.standUp } : {}) };
const clips = Object.fromEntries(Object.entries(names).map(([motion, n]) => [motion, clip(n)]));
const envelopes = Object.fromEntries(Object.entries(names).map(([motion, n]) => [motion, manifest.envelopes[level][n]]));
const actors = createEaldholtResidentActors({ scene: gltf.scene, animations: gltf.animations },
  [{ residentId: resident.id, position, yawRadians }], { clips, envelopes });   // patches 2, 4, 5
const face = bindResidentFaceRig(actors.actors[0].model);            // per actor clone
const pose = createFacePose();                                       // allocate once
// each frame, after actors.update(delta, frame):
const cue = faceCueAt(art.faceCues[activeClipName] ?? [], clipTime);
evaluateFacePose({ timeSeconds: frame.clockSeconds, seed: faceSeed(resident.id), sensitivity: resident.influenceSensitivity,
  reducedMotion: frame.reducedMotion, gaze, expression: cue ?? expression, talking: inConversation }, art.faceCalibration, pose);
face.apply(pose);
```

On Quest load through IWSDK's `AssetManager` instead of a `GLTFLoader` and release the asset when no actor uses it;
`resident-face-rig.ts` has a Quest twin importing `@iwsdk/core`.

**Setup cost (round 2, patch 5).** Measured with the published files, all of a set's clips, in headless Chromium with
SwiftShader on this container while other jobs ran (relative figures, not headset timings): the owner's own
measurement of every key and midpoint took 20 to 35 s per desktop LOD0 resident, 9 to 15 s per LOD1 and 7 to 11 s per
Quest level; with the manifest envelopes (checked at 9 times per clip) 1.5 to 1.9 s, 0.65 to 0.96 s and 0.52 to
0.77 s. Pass the envelopes, and keep one actor set per (set, level) alive while a resident is near a level boundary
(create the next level's actors before the swap distance is reached rather than at it).

**Sequencing with patches 4 and 5** (the owner emits no events; the caller selects motions from its own clock and the
clip durations it passed in):

* idle -> `start` (pass `fadeSeconds: 0.25` unless the idle is at time 0) -> after `start`'s duration, `walk` at
  `animationTimeSeconds` 0 with no fade (exact match) -> `stop` when the walk timeline wraps to 0 (no fade), or with
  `fadeSeconds: 0.2` from anywhere -> after `stop`'s duration, `idle` at time 0 (exact match).
* Work: the resident stands (the elder sits) at the workstation anchor; idle at time 0 (the elder: `sit` at time 0) ->
  `workEnter` -> after its duration, `work` at time 0 (exact) -> to leave, wait until the work timeline wraps to 0,
  then `workExit` with no fade -> after its duration, idle (`sit`) at time 0. Entering from another idle time or
  leaving mid-loop needs `fadeSeconds` 0.25 to 0.4.
* Elder: idle -> `sitDown` -> `sit` -> (`workEnter` -> `work` -> `workExit` ->) `sit` -> `standUp` -> idle; each join is
  exact (checked by `household-art-runtime.test.ts` on the published files).
* Root motion: while `start` or `stop` plays, move the placement by the clip's `rootTravelMetres[frame]` along the
  path; during `walk` by `speedMetresPerSecond`. Gait-matched walking: `time = (distance / strideMetres * seconds) %
  seconds`. Work, sit and the work transitions have no root motion.
* Reduced motion: transitions cut (the owner does this); skip `start`/`stop` entirely if preferred, and show the held
  props from the first frame of `workEnter`.

**Level swap:** create the new level's actor with `animationTimeSeconds` set to the current timeline time, bind its
face rig, dispose the old actor, then release the old template (desktop: dispose geometry, materials, textures and
morph textures once no actor uses them, reference counted; Quest: `AssetManager` release). Levels share joint order,
rest pose, clip names and durations.

## Props

Load a set's props file once per platform (`householdPropsFileFor(level)`).

* **Workstation (round 2):** clone the `workplace` node once at the work place's anchor (the resident root transform
  the work clips play at) and leave it there, whatever the resident does; clone any `loose` prop (the spinner's
  bucket) where Codex wants it. Mechanisms inside the workstation (the bellows' lever, top board, pleats and chain)
  play their `propClips` animation on the workstation's own mixer at the work clip's time while the work clip plays,
  and hold time 0 otherwise (the child's `work_enter` ends with her hands on the crossbar at its time-0 height).
* **Held props:** while a clip plays, show each `propsByClip[clip]` node cloned under its hand joint, keeping its local
  transform (its GLB parent is a `socket_<joint>_<name>` node), except inside the work transitions: a held prop shows
  from its `to: 'hand'` swap time in `workEnter` and until its `to: 'rest'` swap time in `workExit`. Hide held props in
  clips that do not list them.
* **Resting copies:** `restingProps[prop]` shows exactly when that held prop does not: on the workstation (bone null,
  cloned at the workstation anchor in the resident root frame: the smith's hammer, tongs and workpiece on the anvil,
  the elder's stick at her knee) or tucked in a girdle under the `hips` joint (the elder's knife and spoon, the
  spinner's roll and spindle), which rides on the resident in every clip.
* **Mechanism clips** (`propClips`): play that animation from the props file at the body clip's time, never on its own
  clock, on a mixer at the resident's placement root (hand sockets and workplace nodes both resolve). The spinner's
  `work_enter`, `work_spindle` and `work_exit` drive the spindle and its yarn (bind the action only once those nodes
  are attached, or three.js warns about missing targets).
* Props are not part of the actor envelope: pad bounds by about 0.35 m (1.4 m for the child's bellows workplace).

**Shared forge:** the smith's anvil and the child's hearth are separate workplaces. The evidence places the child root
1.85 m to the smith's right and 0.4 m behind him (three.js `[-1.85, 0, -0.4]`, same yaw). Codex decides the real
forge placement.

## Patches (apply in order on 502057e; checked with `git apply`, see each header)

1. `characters-01-actor-morph-support.patch`: the owner accepts relative morph targets (every level since round 2).
   Adds a morph test to both apps.
2. `characters-02-actor-work-motion.patch`: optional `work` motion and clip.
3. `characters-03-test-globs.patch`: the test scripts run the character tests (including
   `household-art-runtime.test.ts`) and `check:sync` applies the shared hygiene rules to the shared resident modules
   (Claude may not edit package.json or shared config).
4. `characters-04-actor-transitions.patch`: one-shot `start`, `stop`, `sitDown`, `standUp` (play once, hold the last
   frame, clamped timelines), optional `fadeSeconds` crossfades with explicit weights, `fadingFrom`, a conservative
   reach-box envelope while fading; reduced motion cuts. Tests in both apps.
5. `characters-05-actor-work-transitions-envelopes.patch` (round 2): one-shot `workEnter` and `workExit`; morph padding
   only on the vertices a morph can move, each by the sum of its 16 largest deltas, per envelope sample (patch 1 grew
   the whole-body box on every side by up to 19 cm); `envelopes` option: offline per-clip boxes from the manifest,
   checked at 9 times instead of re-measured. Tests in both apps.
6. `characters-06-crowd-shared-library-presence.patch` (population, tests only, base: the current Codex files): crowd
   residents with a shared clips-only library, placement scale and the presence modes on the per-actor cadence.
7. `characters-07-crowd-role-loops-envelopes.patch` (population, tests only, passes after 1 to 5): library role loops,
   transitions and supplied envelopes. Details and verification in `population-README.md`.
8. `characters-08-actor-trusted-envelopes.patch` (population, owner change, needs 1 to 7; 8 November): `trustEnvelopes`
   uses the crowd publisher's gated per-clip envelopes as given, so an actor set costs about 10 ms instead of about
   130 ms in the measurement harness. Patches 1 to 8 apply in sequence on be83840 (the current Codex tip); 38 of 38
   owner tests per app. Details in `population-README.md`.

Verified on 7 November 2026 on a clean export of 502057e: the five apply in sequence and Codex's resident-actors tests
plus the new ones pass in both apps (34/34 each); both patched twins typecheck (tsc --strict, ES2022, DOM). Not run
inside the apps' builds.

## Household data seam

`household-casting.ts` proposes the smithy household (smith keeps `ealdholt-village-smith` and the same
capabilities as everyone), routines at registered places, preferences and lasting-consequence facts. Art reads
facts only: burn bandage and later scar, elder hand injury, child trusted at the bellows, house colours dyed,
quarrel posture; banner colours are presentation only (undyed before the banner is confirmed). No art reads or
writes house standing; only explicitly started My Legacy chess matches change it.

## Attribution in the app

The walks, idles and the clips built on them (start, stop, talk, and the work and seated base poses) contain 100STYLE
motion (CC BY 4.0). When these clips ship, the app's credits must carry: "100STYLE dataset by Ian Mason, Sebastian
Starke and Taku Komura (2022), CC BY 4.0, doi:10.1145/3522618; retargeted and modified." (also in each set's
SOURCES.md and provenance.json). MakeHuman and Poly Haven sources are CC0 and need no credit, though one is welcome.

## Known limits (honest)

* Software-rendered captures only; nothing verified on a Quest, nor any performance figure.
* No cloth simulation: skirts, cloak, aprons and the elder's shoulder cape follow bones and weights. Long skirts
  swing out in front of the forward thigh in the walk, the smith's apron moves as one panel, and the elder's cape
  stands out from her back and her kirtle peaks over the knees when she sits down or stands up.
* Work loops, work transitions, seated clips and stand-up are original keyframed IK, not captured motion; finger
  grips are posed. The spinner's twirl needs a forward lean: no placement of the fibre hand at or below the shoulder
  lets her reach the shaft of a spindle on a 46 cm yarn without one.
* The elder's hands still meet her cloak in some frames of `sit_down` (right hand, 5 of 27 sampled frames) and
  `stand_up` (left hand 8 and right hand 1 of 23, where her shoulder cape swings over the stick hand as she leans), and
  at the top of each cut in `work_carving` the knife hand's wrist rises just under the cape's front hem (8 of 41). The
  posed-hand test in `penetration_check.py` counts them (manifest `penetration.posedHands`); the walking, idle, talk,
  seated-rest and work-transition clips and the held stick are clear.
* The child's bellows mechanism is nine separate nodes (Quest draws, round 2 critic finding 21): not merged.
* Only four routine slots per resident have a work loop; the others are `unpresentable` until their loops exist
  (water carrying and kindling first).
* LOD1/Quest heads are decimated LOD0 heads (about 2,000 and 1,550 triangles): a closed lid shows a few large flat
  facets at close range, and the morph texture costs memory on every level (`morphTextureBytesEstimate`).
* Layer check: a few vertices per clip still come through their cover (manifest `penetration`).
* Morph targets add file size (LOD0 about 4 to 5 MB); meshopt/KTX2 compression is a later, separate decision.
