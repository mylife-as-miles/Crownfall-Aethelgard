# Ealdholt village population: integration notes and simulation-tier proposal for Codex

*Proposed by Claude's character-art branch, 7 November 2026 (population architect; runtime builder for the presence
application, the crowd adapters, the measured costs and patches 6 and 7). NOT APPLIED. Working placeholder: role labels
only, no names, history or private canon. Codex owns household simulation, persistence, navigation, route presentation
and resident animation integration; nothing here edits `resident-actors.ts`, `household-*.ts`, `people-life*.ts`,
`route-presentation.ts`, `village-view.ts` or `preview-experience.ts`. Art decisions and budgets are in
`docs/legacy/characters/EALDHOLT_POPULATION_ART.md`.*

## What is delivered (shared, pure, tested)

| File | What it is |
| --- | --- |
| `shared/legacy/aethelgard/characters/village-population.ts` | The creator's 100 residents in 25 households (45 farmers, artisans and merchants; 20 children and apprentices; 15 guards and military; 12 elders and dependents; 8 leaders, clergy and specialists). Every resident has a role and purpose, group, age band, sex and build, household, home and work place, reciprocal family ties or an authored family circumstance, social ties, a full-day routine, a `fidelityTier` and an art recipe. `EALDHOLT_VILLAGE_POPULATION.registry` is a `PeopleLifeRegistry` that `validatePeopleLifeRegistry` accepts unchanged. |
| `shared/legacy/aethelgard/characters/village-presence.ts` | `selectVillagePresence(viewer, requests)`: which residents are drawn and how (`animated`, `low-rate`, `posed`, `hidden`), with a Quest cap of 12 (8 to 15 allowed) and an omnidirectional 6 m near ring, a desktop isometric cap of 100 (every presentable resident in the frustum), hysteresis, and the guarantee that a resident near the viewer is never silently hidden (`isGuaranteedPresence`; `presenceRefreshDue` asks for a fresh decision after a 10 degree head turn). Applying it: `presenceCadenceSeconds` (the owner's `animationUpdateIntervalSeconds`), `lowRateDue` (phase-staggered low-rate frames), `selectVillageArtLevels` (`crowd` or the household level), `estimatePresentationCost` (budgeted triangles, draws, textures), `proposedSimulationLevel` (the tier proposal below, as data). |
| `shared/legacy/aethelgard/characters/crowd-presentation.ts` | The crowd prop contract (8 November): `parseCrowdPresentation` and `parseCrowdPublishedEnvelopes` read the blocks `scripts/characters/crowd_motion_publish.ts` writes into every resident JSON; `planCrowdProps` turns a clip plan into kit-node attachments (held grips under bones, workplace props, goods and stools in the root frame, worn props at rest) with the attachments each owner motion shows. |
| `shared/legacy/aethelgard/characters/crowd-binding.ts` | The crowd binding contract: `parseCrowdResidentMeta` (the publisher's resident JSON, checked), `planCrowdClips` (owner motions to library clip names for one activity; carries replace walk; role loops are `work` with `_enter`/`_exit`; a missing loop is reported `unpresentable`, never replaced by idle or talk), `crowdFaceCalibration`, `CODEX_OWNER_MOTIONS` (`current`: idle, talk, walk, sit; `patched`: the eleven motions of patches 2, 4 and 5). |
| `main game/src/legacy/aethelgard/characters/crowd-residents.ts` and its Quest twin `main-game-vr/src/legacy/aethelgard/characters/crowd-residents.ts` | The crowd adapters (below): lazy reference-counted loading, shared clip-library binding with checks, conservative per-clip envelopes, presence applied to actor sets, full disposal. The twins differ only in imports and the default loader (desktop `GLTFLoader` with disposal; Quest one IWSDK `GLTFLoadTransaction` per file, rolled back on release). |
| `*.test.ts` beside each | population 17, presence 16 (one runs presence over the real routines), binding 4, desktop adapter 12 (four on the published files with Codex's owner, one of them with props), Quest adapter 10, crowd assets 6. `npm run test:legacy` and the Quest test script do not glob the characters folders yet; patch `characters-03-test-globs.patch` adds them (land it first, on its own: it applies cleanly). Until then run them by hand: `main-game-vr/node_modules/.bin/tsx --test shared/legacy/aethelgard/characters/*.test.ts scripts/characters/crowd-assets.test.ts`, then `cd "main game" && ../main-game-vr/node_modules/.bin/tsx --test src/legacy/aethelgard/characters/*.test.ts` and `cd main-game-vr && node_modules/.bin/tsx --test src/legacy/aethelgard/characters/*.test.ts`. `crowd_publish.py` runs the first set after every republish. |

Data seams, unchanged from the household proposal:

* The four built smithy residents keep their IDs, routines and family entries exactly; the population only adds their
  village social ties (the household casting's three external relationship proposals become registered ties).
* The steward (`ealdholt-house-steward`), messenger (`ealdholt-house-messenger`) and smith keep their compatibility IDs, so
  inherited decisions still read. They are ordinary villagers with roles and families.
* Places from the household casting are reused; every other place is `proposed-placeholder` and its ID starts with
  `proposed-` (homes, fields, pasture, mill, tannery, bakehouse, herb garden, watch post, guard yard, the road beyond).
  No coordinates are implied: map them to Elderbloom anchors in your place catalogue, rename or merge them freely.
* Routines are role templates with authored text. Household meals list household companions; nothing else lists
  companions, so the kernel's agreement rule cannot be violated by the templates. Night-watch spearmen sleep by day.
* No outdoor place holds more than 12 residents at once (`OUTDOOR_PLACE_CAP`, 8 November): the templates sent up to 31
  residents to the well at 18:00 and 26 to the courtyard at 13:00, more than the Quest view draws. A deterministic pass
  (`spreadCrowdedPlaces`) moves whole slots, in time order, from an over-full place to its spill places (the lanes, the
  green, the hedgerows, the river bank, the watch post; home only if all of those are full), keeping first the residents
  whose workplace it is (market sellers, keepers). Times, meals and companions do not change. Three proposed places were
  added (`proposed-lanes`, `proposed-green`, `proposed-hedgerows`). Tested from a Quest viewpoint at every busy place,
  every hour.
* Nothing reads or writes house standing; there are no currencies, loot, experience or health values.

## Proposal: simulation tiers (Codex implements them)

The creator's model: deeply simulated major characters 15 to 25, other persistent schedule-driven residents 75 to 85, 8 to
15 visible at once on Quest, all 100 keeping identity and persistent state, with simplified simulation far from the
player. The population marks 20 residents `major` (the smithy four, all 8 leaders, clergy and specialists, and 8 others
chosen as social hubs: guard captain, gate-ward, brewster, hall cook, miller, carpenter, master weaver, healer's
apprentice) and 80 `persistent`. Tier is simulation depth only; it grants no capability, rank or source knowledge.
`proposedSimulationLevel(tier, decision)` in `village-presence.ts` returns the level below for any resident and presence
decision, so the data is in one place; it is not simulation code.

| Level | Who (`proposedSimulationLevel`) | Proposed behaviour | Cost shape |
| --- | --- | --- | --- |
| **Deep** | every `major` resident, always, drawn or hidden (20) | Your existing household kernel: tasks with routes, reservations and work progress; occurred events, witnesses, reports and rumours; facts and beliefs; care rules; bounded catch-up on return. | At most 25 residents; per-minute stepping as today. |
| **Scheduled** | a `persistent` resident while presence draws it or keeps it loaded (`mode !== 'hidden'` or `keepLoaded`: drawn, just drawn, or inside the prefetch ring and outdoors) | Routine slot by clock (`getPeopleLifeRoutine`); route presentation between slot places; may take part in a deep resident's task or event as a companion or witness when co-present; exclusive resources reserved only while presented. | O(1) per slot change: keep a queue of next slot boundaries rather than stepping every minute. |
| **Far** | every other `persistent` resident (hidden and not kept loaded, including indoors or away) | No path following, animation or per-minute evaluation. Abstract endpoint = current slot's place; facts change only through authored events that name them (for example a household fact a deep resident sets). On becoming presented, place them along the route implied by slot start and travel time, then hand over to Scheduled. | Constant memory per resident (identity, facts, beliefs, relationships); no per-frame cost. |

Rules worth keeping:

* **Promotion is presentation, not depth.** A persistent resident who walks into view becomes Scheduled, never Deep. A
  major resident stays Deep when hidden. (Tested: the whole village always yields 20 deep and 80 scheduled or far.)
* **Presentation follows simulation, never the reverse.** Presence chooses how a resident is drawn; it never moves a
  resident, starts an activity or decides what a resident witnessed. The crowd presenter draws what the caller's state says.
* **No catch-up storms.** Far residents need no catch-up beyond reading the current slot; Deep residents keep your
  bounded catch-up.
* **Knowledge stays honest.** A Far resident witnesses nothing. A Scheduled resident witnesses what happens at its
  presented place. Reports reach persistent residents only through a co-present Deep or Scheduled resident.
* **Saves.** Persist all 100 identities and their facts and beliefs; Far and Scheduled residents need no task state.
* **Cost decoupling (measured below).** Draw and animation cost scale with presence (8 to 15 drawn on Quest, up to 40 on
  desktop), not with the 100 residents; simulation cost scales with the 20 deep residents plus slot changes.

## Presence applied (caller side)

```ts
import { selectVillagePresence, selectVillageArtLevels, estimatedStatureMetres } from 'shared/.../characters/village-presence';
import { EALDHOLT_VILLAGE_POPULATION as POP } from 'shared/.../characters/village-population';

// once per decision tick (4 to 10 Hz), not every frame
// and every frame on Quest: if (presenceRefreshDue(lastViewer, viewer)) decide now (a head turn of 10 degrees, 0.75 m moved)
const requests = POP.residents.map(r => ({
  residentId: r.id, tier: r.fidelityTier, position: feetPositionOf(r.id), heightMetres: estimatedStatureMetres(r),
  presentable: !isIndoorsOrAway(r.id), moving: isTravelling(r.id), interaction: interactionOf(r.id),
  current: lastModeOf(r.id), inFrustum: desktop ? frustum.intersectsSphere(midHeightSphereOf(r.id)) : undefined,
}));
const selection = selectVillagePresence({ platform, position: eye, forward: [fx, fz], halfFovDegrees, pixelsPerDegree }, requests);
const levels = selectVillageArtLevels(selection, POP.residents.map(r => ({ residentId: r.id, kind: r.appearance.kind,
  inConversation: inConversation(r.id), current: lastLevelOf(r.id) })));
// levels: 'crowd' for drawn crowd residents, 'desktop-lod0' | 'desktop-lod1' | 'quest' for the smithy four, null when hidden
```

How a mode reaches the actor owner (Codex's `resident-actors.ts` since ef1f901 has a per-actor cadence; no change needed):

| Presence mode | Owner frame state | Drawn | Notes |
| --- | --- | --- | --- |
| `animated` | `animationUpdateIntervalSeconds: 0` | yes | every frame |
| `low-rate` | `1 / updateHz` (`presenceCadenceSeconds`), or 0 on `lowRateDue` frames and `null` between | yes | the second form spreads low-rate residents across frames by their phase (the crowd presenter uses it) |
| `posed` | `null` | yes | the pose holds; logical clip time keeps running, so leaving `posed` resumes without a phase jump (patch 6 tests it). Presence never poses a travelling resident. |
| `hidden` | not updated | no | hide the set; dispose it and release its files when `keepLoaded` is false |

* `overCapacity` lists residents drawn past the cap because they were engaged or inside the near ring. Count them; never
  hide them. On Quest the near ring is omnidirectional (6 m): a resident behind the player inside it is drawn at the low
  rate (`near-out-of-view`) after the residents in view have filled the cap, so a quick head turn never reveals a pop-in.
  Re-run presence whenever `presenceRefreshDue(lastViewer, viewer)` says so, not only at the tick.
* Desktop isometric draws every presentable resident in the frustum (cap 100): 16 at full rate, the rest low-rate or
  posed. The cap of 40 hid more than half of the outdoor village in the overview.
* The smithy four keep `selectHouseholdArtLevels` for their level (now inside `selectVillageArtLevels`, which falls back
  to the cheapest built level of the platform when presence draws a smithy resident beyond the household table's last
  distance). Count them in the same presence call so the Quest cap covers everyone.

## Crowd adapters (desktop and Quest)

`createCrowdPresenter` presents the 96 crowd residents; the smithy four stay on the household path. Import it lazily (it is
only needed once the village view is live):

```ts
const { createCrowdPresenter } = await import('./characters/crowd-residents');      // desktop; Quest: the twin
const crowd = createCrowdPresenter({
  root: new URL('assets/legacy/environment/aethelgard/characters/', new URL(import.meta.env.BASE_URL, document.baseURI)).href,
  parent: villageGroup,
  createActors: createEaldholtResidentActors,            // resident-actors.ts as it is
  ownerMotions: CODEX_OWNER_MOTIONS.current,            // CODEX_OWNER_MOTIONS.patched once patches 2, 4 and 5 are in
  faceDistanceMetres: platform === 'quest' ? 8 : 0,     // joints-only blink, gaze drift and babble nearer than this
  onError: (residentId, error) => reportResidentError(residentId, error),
});
const { unpresentable } = crowd.sync(selection, activities);   // at the decision tick; activities: Map<id, { roleClip, seated }>
// residents whose role loop cannot be shown (not built, or the owner lacks `work`): keep them walking between places, or
// pass presentable: false for them at the next presence decision so the slot goes to someone else
crowd.update(delta, { clockSeconds, paused, reducedMotion, residents: statesById });   // every frame
crowd.dispose();                      // on teardown: actor sets, face rigs, every file reference
```

* **Lazy loading.** A resident's JSON and GLB load when presence first keeps it loaded (drawn or prefetch ring); its
  archetype library (six files, 0.6 to 2.2 MiB) loads once and is shared by every resident of that archetype. Files are
  reference counted and released when nobody uses them: desktop disposes geometry, materials, textures and image bitmaps;
  Quest rolls back the file's own IWSDK `GLTFLoadTransaction` (the SDK's shared cache is never used for crowd files, so
  they can be unloaded). Libraries stay loaded for the presenter's lifetime.
* **Binding checks** (`bindCrowdTemplate`): every library track names exactly one resident node; no track keys a face
  joint or `root`; the resident carries no morphs; every body joint rests within 2 mm and 0.5 degrees of the library
  skeleton (the published files: 0 mm). The template is `{ scene: resident.scene, animations: library.animations }`, which
  the owner's `qualifyTracks` accepts unchanged.
* **Envelopes** (`crowdClipEnvelope`): a conservative animated box per clip, from each joint's sampled position range and
  the ranges of its rotation entries over the clip (computed once per archetype and clip on the library skeleton) applied to
  the resident's own per-joint vertex boxes (linear blend skinning keeps every vertex in their hull), widened by the rest
  difference to the library. Measured on every archetype of the published files: it contains every skinned pose sampled
  at 30 frames a second, 0.1 to 0.5 m larger per side. Passed as the owner's `envelopes` option (patch 5); an owner
  without that option ignores it and measures as before.
* **Clip plans** (`planCrowdClips`): idle, talk and walk are the resident's variants; `<walk>_start` / `_stop` join when
  the library has them; a carry or the patrol walk replaces walk (switch at matching phase, no start or stop); a role loop
  is `work` with `<loop>_enter` / `_exit`; the seated set (`sit`, `sit_down`, `stand_up`) only when the slot seats the
  resident or the loop is seated, because each planned clip costs the owner setup time. A new activity with a different
  clip set builds a new actor set (at most `maxSetupsPerFrame` per frame, default 1) before the old one is disposed.
* **Presence applied**: one actor set per drawn resident (each resident has its own mesh); see the table above. A resident
  asked for a motion its set lacks is hidden that frame and counted in `metrics.unpresentableFrames`, except when presence
  guarantees it (engaged or inside the near ring, `isGuaranteedPresence`): then it keeps its last shown motion, or idles,
  and is counted in `metrics.fallbackFrames`, so a resident 2 m in front of a Quest player never vanishes. `sync()` returns
  the unpresentable residents first, so the caller can avoid both. **Do not ship the crowd presenter on Codex's owner as it
  is**: without patches 2, 4 and 5 it has no `work`, so every working resident would be reported unpresentable.
* **Props** (8 November): clones of the prop-kit nodes in the resident JSON's `presentation` (`crowd-presentation.ts`):
  the clip's grips under their bones while it plays (the hoe while hoeing, the spear on patrol, part nodes for the
  carding cards, mortar and pestle and the beetle, the fletcher's shafts in place of the linen bundle), workplace props and
  the resident's goods on them in the root frame while working (also through enter and exit), the stool under seated
  clips, and worn props at rest (shield, seed bag, keys, quiver) unless the playing clip holds them or hides them. Kit GLBs
  load with the resident through the same reference-counted cache and are released with it. `metrics.propsDrawn`,
  `propTrianglesDrawn` and `propDrawCallsDrawn` count them (one draw per prop).
* **Set-up budget** (8 November): sets are created against `setupBudgetMilliseconds` (default 8) a frame: a drawn resident
  without its set always gets one per frame, highest presence priority first; further sets, and sets for residents in the
  prefetch ring (kept loaded, not drawn yet), only while the measured set-up cost fits what is left of the budget.
  Envelopes come from the resident JSON (`crowd_motion_publish.ts` computes them once and checks each against the skinned
  mesh sampled at 60 frames a second, `envelopeGate`), so the adapter samples nothing; it passes them with
  `trustEnvelopes: true` when every planned clip has one and the gate passed (patch 8 honours it; older owners ignore it).
* **Per frame** the presenter allocates nothing: it reuses each set's frame object, scales the delta by the resident's
  `motion.rate` (0.94 to 1.06, so no two residents of an archetype step in unison) and gives each set a deterministic phase.
* **Not done by the adapter:** shadows (the caller sets `castShadow`) and culling beyond presence (the owner disables
  per-mesh culling; desktop callers pass `inFrustum`). Props are ordinary meshes and keep three's own frustum culling.

## Measured runtime cost (relative figures)

**8 November (motion and runtime fixer): props on, publisher envelopes, patch 8.** Same harness (headless Chromium,
SwiftShader, three 0.185.1, a plain ground plane, all 96 published files over HTTP; evidence outside the repository in
`scratchpad/population-evidence/revise-r1-motion/runtime/`), the desktop crowd adapter with props and Codex's owner at
be83840 with patches 1 to 8. Relative CPU and draw-structure figures, not Quest GPU, frame-rate or comfort evidence.

| Scenario | Drawn (animated / low-rate / posed) | Resident draws (bodies + props) | Resident triangles | Set-up per set (max) | Worst set-up frame | Envelope samples at set-up |
| --- | --- | --- | --- | --- | --- | --- |
| Quest-like, 14 placed, cap 12, trusted publisher envelopes | 12 (4 / 8 / 0) | 25 (12 + 13) | 43,476 | 9.9 ms (30.5) | 33.5 ms | 0 |
| Same, envelopes checked at 9 times (no trust) | 12 (4 / 8 / 0) | 25 (12 + 13) | 43,476 | 132.9 ms (251.8) | 252.4 ms | 846 |
| Quest-like, 14 other residents, trusted | 12 (4 / 8 / 0) | 28 (12 + 16) | 43,243 | 9.6 ms (36.9) | 39.1 ms | 0 |
| Desktop overview (90 m up, 65 m back), 96 placed, cap 100, trusted | 96 (0 / 24 / 72) | 231 (96 + 135) | 347,203 | 7.0 ms (37.7) | 38.2 ms | 0 |
| Desktop closer isometric, 96 placed (60 in the frustum), trusted | 60 (0 / 53 / 7) | 144 (60 + 84) | 216,878 | 6.3 ms (22.5) | 23.7 ms | 0 |

* Trusted publisher envelopes make a set about 13 times cheaper (9.9 against 132.9 ms). What remains is the owner's
  clone, geometry support and track qualification (a Node probe: about 3 ms geometry support, 2 ms tracks, 2 ms clones).
  The worst frames (23 to 39 ms) are the first set of an archetype (first clip actions and JIT); later sets cost 5 to
  10 ms. At one set a frame that is still a dropped frame at 72 Hz whenever a new resident appears, but no longer a
  quarter-second hitch; on a Quest CPU expect several times these numbers: measure there. The budget then also lets
  residents in the prefetch ring get their sets before they are drawn (2 per Quest scene, 30 in the close isometric view).
* Props add one draw each and 120 to 130 triangles on average (13 to 16 on the Quest scenes, 1.6 to 2.2 thousand
  triangles); `estimatePresentationCost` now counts them, the household morph textures and one atlas per prop kit.
* Disposal returns the renderer's geometry and texture counts to the empty scene's and releases every file (resident,
  library and kit) in every scenario.

The 7 November figures below (no props, adapter envelopes checked by the owner, desktop cap 40) are kept for reference.

Headless Chromium with SwiftShader (software WebGL) on this container, three 0.185.1, the 96 published crowd files over
HTTP with their WebP atlases (final publication, 7 November), a plain ground plane only. These are relative CPU and
draw-structure figures; they are not Quest GPU, frame-rate, thermal or comfort evidence. An earlier run with only 14
published residents (the rest borrowing a file of their archetype) agreed within about 15 percent. Evidence and the
harness: `scratchpad/population-evidence/population-runtime/chromium/` (outside the repository).

| Scenario | Drawn (animated / low-rate / posed) | Resident draws | Resident triangles | Actor set setup per resident | Presenter update per frame |
| --- | --- | --- | --- | --- | --- |
| Quest-like (1.6 m eye, 90 degree view), 15 placed, cap raised to 15, owner with patches 1 to 5 and the adapter's envelopes | 15 (4 / 11 / 0) | 15 | 52,175 | 89 ms (max 208) | 0.4 ms |
| Same, Codex's owner as it is (499535b; no envelopes, so it measures every key) | 15 (4 / 11 / 0) | 15 | 52,175 | 1,057 ms (max 1,273) | 0.4 ms |
| Same as the first, every drawn resident forced to full rate | 15 (15 / 0 / 0) | 15 | 52,175 | 94 ms | 0.7 ms |
| Quest-like, 20 placed, default cap 12 | 12 (6 / 6 / 0) | 12 | 41,758 | 88 ms | 0.4 ms |
| Desktop overview (90 m up, 65 m back, 45 degrees), 96 placed, cap 40 | 40 (0 / 11 / 29) | 40 | 139,472 | 85 ms (max 216) | 0.4 ms |
| Same with the sun's shadow map and residents casting | 40 (0 / 11 / 29) | 80 | 278,944 | 80 ms | 0.3 ms |
| Same, Codex's owner as it is | 40 (0 / 11 / 29) | 40 | 139,472 | 1,095 ms (max 1,204) | 0.3 ms |
| Desktop closer isometric (22 m up, 24 m back), cap 40 | 40 (0 / 38 / 2) | 40 | 139,515 | 85 ms | 0.4 ms |
| Same, every drawn resident forced to full rate | 40 (40 / 0 / 0) | 40 | 139,515 | 84 ms | 1.2 ms |

* **One draw per drawn crowd resident** (one material); shadows add one per caster. The budget estimate
  (`estimatePresentationCost`) said 15 to 45 draws and 52,500 nominal triangles for 15 Quest residents; measured 15 draws
  and 52,175 triangles without props. Held props, when attached, add at most one draw each.
* **Setup is the cost to manage, not drawing.** With the adapter's envelopes an actor set costs 80 to 95 ms here (9 checks
  per clip, about 6 clips per resident) against 1,060 to 1,100 ms when the owner measures every key and midpoint itself
  (about 52 against 725 to 745 envelope samples per resident: 12 to 13 times faster). The first sets of each archetype
  and clip also sample the library skeleton (15 to 105 ms extra on the frame that first needs them, once). Node figures
  agree: 164 ms against 2,214 ms per resident with all eleven motions planned. Keep creation at one set per frame (the
  default), create sets for the prefetch ring before residents enter view where a frame budget allows, and plan only the
  clips the slot needs. On a Quest CPU expect these numbers several times larger: measure there.
* **Presence pays**: the presenter's per-frame update (owner mixers and bounds for every drawn set) is about three times
  cheaper with low-rate and posed residents than with everyone at full rate (0.3 to 0.4 ms against 1.2 ms for 40; 0.4
  against 0.7 ms for 15).
* **Memory**: per drawn resident one geometry, one 512 atlas (about 1.3 MiB decoded with mipmaps) and one 64-bone texture;
  after `dispose()` the renderer's geometry and texture counts return to the empty scene's and every file is released
  (checked in every scenario).
* **Binding** a resident (checks and skin boxes) costs 2 to 5 ms; loading 15 residents with their libraries over local
  HTTP takes about 0.35 to 0.42 s, 40 residents about 1.06 s.

## Patches 6 and 7 (actor owner contract; no owner code change)

The owner needs no code change for the crowd beyond the pending patches 1 to 5 (patch 8 below is an optional set-up
speed-up). Two contract patches add tests to both
apps so the pairing stays supported; both only add files, so `git apply --check` passes on the current Codex files:

1. `characters-06-crowd-shared-library-presence.patch` (base: the current Codex files, independent of 1 to 5): a
   clips-only library binds by node name to residents with their own face rests, unused clips are ignored, placement scale
   carries stature, and the presence modes ride on the per-actor cadence (animated 0, low-rate interval, posed null with
   no phase jump on resume). Passes on the owner as it is: 25 of 25 per app.
2. `characters-07-crowd-role-loops-envelopes.patch` (needs 1 to 5 to pass): library role loops as `work` with
   `_enter`/`_exit`, walk `_start`/`_stop`, supplied envelopes checked at 9 times instead of re-measured, and a too-small
   envelope refused. With 1 to 7 applied: 37 of 37 per app.

Verified on 7 November 2026 on clean exports of codex/play-baked-arenas 499535b (resident-actors.ts unchanged since
502057e): patches 1 to 7 apply in sequence with `git apply --check` before each, the tests pass in both apps (tsx), and
the patched twins typecheck (tsc --strict; desktop ES2022 + DOM, Quest ES2020).

## Patch 8 (trusted publisher envelopes; owner code change)

`characters-08-actor-trusted-envelopes.patch` (needs 1 to 7): `createEaldholtResidentActors` options gain
`trustEnvelopes?: boolean`; with it a supplied envelope is used as given (no skinning at set-up) and only the track scan
that bounds crossfades runs. Without it nothing changes; motions without a supplied envelope are still measured.
Verified 8 November 2026: patches 1 to 8 apply in sequence with `git apply --check` on a clean export of
codex/play-baked-arenas be83840; resident-actors*.test.ts 38 of 38 in each app. The crowd adapters pass the flag only when
every planned clip has a publisher envelope whose gate passed.

## Not covered here

* Per-loop layer penetration of the crowd cuts in stooping and carry loops (`review/penetration_check.py` reads a build's
  pre-merge layers, which the crowd builds delete; it was not run this round).
* The village callers: `village-view.ts` and `preview-experience.ts` are yours; the snippets above are the wiring.
* Presence caps, the decision-tick rate and the setup budget are starting points, not device measurements.
* The registry is a proposal for your private household seed: keep, replace or trim the roles, ties and routines.

## Crowd files now published (all 96, 7 November)

`main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/` (mirrored to Quest by the existing legacy
environment sync) now holds all 96 crowd residents, the six clip libraries and the seven prop kits, so every one of the
100 residents is drawable. The typed art registry of all 100 (files, hashes, budgets, clip library, motions, props and
worn-prop rest attachments) is `village-population-art.ts`, described in `population-art-README.md`. Nothing is wired:
no Codex file was edited.

* `residents/<resident-id>.glb`: one skinned mesh (`Crowd`) under the armature (`Rig`, 64 joints, body joints identical
  for every resident of an archetype), one material, one 512 WebP atlas, no morphs, no clips.
* `residents/<resident-id>.json`: `placementScale` (pass it as the actor placement scale), `clipLibrary` (the archetype
  library file), `faceCalibration` (joints-only lid and jaw angles in radians: `upperLidClosed`, `lowerLidClosed`,
  `jawOpen`), `faceTier: face-joints-only`, `envelopeMarginMetres` (an estimate from the rest-pose radius, not a
  per-clip envelope), `props` (id, socket and kit from the population data), `motion` (walk, idle and talk variants,
  rate, role clips), measured budgets and build gates.
* `residents/index.json`: every published resident with archetype, group, tier, household, file, scale and size.
* `props/crowd-props-<kit>-v1.glb` and `props/kits.json`: one node per prop (`prop_<id>`), one material per kit. Hand
  props have their origin at the grip with the shaft along +Y (glTF), worn props at the hanging point, workplace props
  at the base centre with the working side toward +Z (glTF), where the resident stands; per-clip grip transforms belong to the clip libraries.
* `manifest.json` and `provenance.json` are shared with the motion builder's `clips/` entries (merged, not replaced).

Loading is the pattern above: `{ scene: resident.scene, animations: library.animations }`. The crowd file has no
`talk`/`work` clips of its own, so the actor owner's clip map comes entirely from the library names in
`resident.json` `motion` (`planCrowdClips` builds it).
