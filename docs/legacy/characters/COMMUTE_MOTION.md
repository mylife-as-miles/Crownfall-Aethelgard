# Rebuilding resident commute motion evidence

The two offline tools consume Crownfall's real, already published character
files and certified source-site metadata. They download nothing, create no
demonstration scene, change no models, and never update a saved village or active
asset configuration. Outputs must stay outside the checkout and character asset
tree. An existing output requires an explicit `--overwrite`; source inputs still
cannot be overwritten.

The canonical character integrity registry remains authoritative. Each used
body, metadata manifest, shared animation library and prop kit must match its raw
SHA-256. Changing a published asset requires an intentional registry update;
these tools do not repair mismatches by accepting different bytes.

When rebuilding the v5 public/home allocation from the original v4 source-site
files, run this step before motion integration:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/characters/reassign-village-public-sites.mts \
  --desktop /PRIVATE/desktop-v4-site.json \
  --quest /PRIVATE/quest-v4-site.json \
  --desktop-inventory /PRIVATE/desktop-source-inventory.json \
  --desktop-inventory-sha256 EXPECTED_DESKTOP_INVENTORY_SHA256 \
  --quest-inventory /PRIVATE/quest-source-inventory.json \
  --quest-inventory-sha256 EXPECTED_QUEST_INVENTORY_SHA256 \
  --output-dir /PRIVATE/public-sites-v5
```

The approved inventory bytes and both source profiles/certificates must match.
This consumes the original source extraction's functional inventory rather than
inventing wells or rescanning meshes. Public anchors retain their original well,
courtyard or lane category; well service points must remain within eight metres
horizontally of actual source-named well centres. The named smithy-house doorway
is preserved. Only proposed household allocations may move to improve legitimate
family routes. Every old/revised binding is recorded; geometry, certificates,
motion evidence and workplace poses stay unchanged.

The tool reproduces the tested v5 allocation byte-for-byte: all 100 home
bindings, 54 known home/work connections and 16 distinct commutes per profile.
These are source-backed allocations, not observed trips. The current result has
17 unique public slots, nine shared, with up to 40 residents assigned to one
slot across their routines. Each slot still has simultaneous capacity one, so
reservations and remaining route/standing bottlenecks remain real constraints.
Do not describe this as 100 unique or simultaneously usable public stands.

Use the emitted `ealdholt-population-desktop-life-sites-v5.json` and Quest
counterpart as the source manifests for the motion-integration command below.
`public-sites-report.json` records input/output hashes and explicit capacity
limits. It changes no active asset configuration or saved physical cursor.

Run from the repository root, replacing the example private paths and
`EXPECTED_SHA256` with the actual prior evidence file's SHA-256:

```sh
node --max-old-space-size=1536 main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/characters/bake-village-commute-motion.mts \
  --assets-root /PRIVATE/characters \
  --source-evidence /PRIVATE/prior-motion-evidence.json \
  --source-evidence-sha256 EXPECTED_SHA256 \
  --output-dir /PRIVATE/commute-bake
```

The bake samples actual skinned vertices and relevant held/resting props at
60 Hz, preserving existing evidence for other clips. It checks the optimized
sampler against Three.js skinning at first, middle and final frames, including
morph targets. Radius and height include the existing five-centimetre padding;
body-floor and placed-prop-floor results are retained. In-memory texture removal
avoids image decoding while preserving geometry, skin, morph and animation data.

Default limits are one sequential worker, ten minutes, 1,536 MiB observed JS heap,
128 MiB raw-byte cache and 128 MiB per source asset. `--max-ms`,
`--max-heap-mib`, `--max-cache-mib` and `--max-asset-mib` accept bounded overrides.
The Node heap flag adds the process-level V8 limit; the script's checks alone do
not promise a hard RSS ceiling. Partial checkpoints retain explicit errors.
`--only resident-id` and `--levels crowd` support an actual-asset pilot; a
completed selected pilot is not a completed full population bake.

Outputs are `commute-motion-evidence.json` and `commute-motion-report.json`.
The report records source evidence identity, generator identity, per-level clip
measurements, actual-skinning cross-checks, limits and completion. These are
caller-supplied measurements with traceable inputs, not signed attestations.

Integrate a completed full-population bake with both matching site manifests:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/characters/integrate-village-commute-motion.mts \
  --assets-root /PRIVATE/characters \
  --source-evidence /PRIVATE/prior-motion-evidence.json \
  --source-evidence-sha256 EXPECTED_SHA256 \
  --motion /PRIVATE/commute-bake/commute-motion-evidence.json \
  --motion-report /PRIVATE/commute-bake/commute-motion-report.json \
  --desktop /PRIVATE/desktop-life-sites.json \
  --quest /PRIVATE/quest-life-sites.json \
  --output-dir /PRIVATE/commute-sites
```

Integration requires fresh records for all 100 residents and all 108 published
LOD entries. It verifies report/evidence identities, prior evidence provenance,
original character bytes and both complete rigid-source certificates. It changes
only `motionEvidence`; hashes prove every other site field remains unchanged.
Existing source, motion, floor, height and equipment-facing gates stay active.

Outputs are `desktop-commute-sites.json`, `quest-commute-sites.json` and
`commute-integration-report.json`, with exact sizes and hashes. The report
separates ordinary-gait capability, authored moving-role capability and actual
CPU navigation samples. Its default four-hour fresh-runtime audit uses the same
world clock and navigation reducers; `--sweep-minutes 0` omits that audit.
It does not change an existing player's clock or establish rendered NPC counts.

The measured existing asset batch qualified ordinary walking for 100 residents,
up from 21, on both platforms. Thirty of forty carry/patrol plans qualified.
Ten upright-weapon patrol plans measured approximately 2.70–3.40 m high and
remain held by the existing 2.1 m source proxy. A taller certified profile or a
properly authored lowered-weapon clip is needed; an idle fallback or relaxed
clearance would hide the problem. Missing workplaces, disconnected journeys,
crossfades and pose/contact evidence remain separate requirements.

Source binding changes also remain separate from motion updates. Preserve the
old physical cursor when household/public bindings change; a new metadata file
does not authorize resetting lives or teleporting residents.

Focused tests run without a renderer:

```sh
node main-game-vr/node_modules/tsx/dist/cli.mjs --test \
  scripts/characters/commute-motion-assets.test.ts
```

To include actual private source/motion integration assertions, set
`CROWNFALL_COMMUTE_MOTION_FIXTURE` to a completed integration output directory.
That optional test is explicitly skipped when those private inputs are absent.
Set `CROWNFALL_PUBLIC_SITE_FIXTURE` to a completed public-site output directory
to additionally verify exact v5 reproduction, category preservation, well
proximity, source-certificate rejection and unchanged named-house geometry.
Tests and CPU reports do not establish physical Quest behavior, continuous
collision, visible village activity or an AAA art score.

## Fresh measurements without prior evidence

`--fresh` begins with an empty motion-evidence record. It rejects prior-evidence
arguments and defaults to the declared routine clips, including published
social/work/seated transitions. It never invents evidence for missing clips.
Joint-centre trajectories are diagnostics, not foot-contact or biomechanical
proof. Sampling a work clip does not certify its workplace or equipment contact.

```sh
node --max-old-space-size=1536 main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/characters/bake-village-commute-motion.mts --fresh \
  --assets-root /PRIVATE/characters --output-dir /PRIVATE/fresh-motion

main-game-vr/node_modules/.bin/tsx scripts/characters/integrate-village-commute-motion.mts \
  --fresh-candidate --profile desktop --assets-root /PRIVATE/characters \
  --site-candidate /PRIVATE/new-candidate.json \
  --site-candidate-sha256 EXPECTED_CANDIDATE_SHA256 \
  --source-model /PRIVATE/released-desktop.glb \
  --source-model-sha256 EXPECTED_MODEL_SHA256 \
  --motion /PRIVATE/fresh-motion/commute-motion-evidence.json \
  --motion-sha256 EXPECTED_MOTION_SHA256 \
  --motion-report /PRIVATE/fresh-motion/commute-motion-report.json \
  --motion-report-sha256 EXPECTED_REPORT_SHA256 \
  --output-dir /PRIVATE/fresh-integration
```

The fresh integrator requires an explicitly marked new candidate, the exact
source/model identities, and a complete fresh report accounting for all stored
clips across 100 residents and 108 published levels. It verifies 231 pinned
character files. Existing source, capsule, height and stationary-action gates
remain unchanged; all non-motion candidate fields must remain byte-equivalent
under serialization. Configuration and saves are never written by these tools.

The 11 November batch measured 1,713 actual clips, 318,961 frames and
1,186,775,309 skinned-vertex samples. All 65,226 comparisons with Three.js
skinning matched. The 295.3-second bake used producer SHA `03ab059e…`; its exact
executed source snapshot is retained with the private evidence. The current
producer additionally hardens output-path containment; the report is not
relabelled as having been produced by that later source revision.

Integrated Desktop candidate `746b7e23…` retains source candidate `a4009cec…`
unchanged except for motion evidence. All 100 ordinary gaits qualify, and 30 of
40 moving role plans qualify. The ten oversized guard patrols remain held.
A four-hour CPU audit observed 11 distinct movers, nine motion-qualified;
these are not counts of rendered people or completed jobs.

Set `CROWNFALL_FRESH_COMMUTE_FIXTURE` to a completed fresh integration directory
for its optional actual-input regression. Historical-fixture skips do not
invalidate the fresh test, and must be reported separately.

## Taller fresh source clearance

The new source authoring path accepts `--clearance-height` from 2.1 to 3.5 metres,
defaulting to 2.1. The override is available only with `--bootstrap-candidate`;
it cannot relabel a previous source-bound site. It keeps the existing 0.85 m
radius, ground support, floor, water, rigid-source and exterior-overhead checks.

```sh
node --max-old-space-size=2304 main-game-vr/node_modules/tsx/dist/cli.mjs \
  scripts/characters/build-village-life-sites.mts --bootstrap-candidate \
  --source-model /PRIVATE/released-desktop.glb --profile desktop \
  --source-sha256 EXPECTED_RELEASED_DESKTOP_SHA256 \
  --recast-root /PRIVATE/site-authoring/node_modules \
  --candidate-id fresh-exterior-v4-tall --clearance-height 3.5 \
  --output-dir /PRIVATE/new-tall-source
```

This reloads the original source geometry, remeasures every emitted standing
point and route, and rebuilds Recast using 140 height cells at 0.025 m per cell.
The measured proxy is recorded with source provenance; binding, certificate and
rigid-source height must agree. The runtime permits at most 3.5 m and still
rejects inconsistent evidence. A taller budget alone certifies no geometry.

The existing fresh motion batch can then be integrated with the new candidate's
exact SHA-256 through `--fresh-candidate`, without resampling or editing actors.
Old metadata, existing physical cursors, family identities and active
configuration remain untouched. This new allocation is for fresh, unbound
worlds only. Workstations, interiors, beds and contact poses retain their
separate evidence requirements.

The separate 11 November Desktop tall candidate retains 25 families, 100 home
bindings, 157 anchors and 457 routes. All 100 ordinary gaits and all 40 authored
moving-role envelopes fit its measured 3.5 m profile, including the ten guard
patrols held by the 2.1 m profile. The four-hour CPU audit observed 11 distinct
movers and qualified their motion; this is not a count of rendered people.
There are still 15 unmapped workplaces, no certified work poses or interiors,
and 55 connected home/work allocations. Ten actual exterior doors and fourteen
public stands are shared, with capacity one per stand. This work does not
complete those remaining jobs or establish a visual or hardware score.

For independent full original-source remeasurement, set
`CROWNFALL_SOURCE_SITE_MODEL` to the exact original Desktop GLB and
`CROWNFALL_SOURCE_SITE_CANDIDATE` to the new source-only candidate, then run
`scripts/characters/village-source-authoring.test.ts`. The actual-input test
checks every emitted anchor and route, not only a sample of the graph.

## Opt-in source-authored lane patrols

`build-village-lane-patrols.mts` authors a fresh private allocation for two
ordinary spearmen. It reads the unchanged released GLB and final source site,
uses existing non-door graph stands, and rechecks full ground footprints,
rigid solids, overhead architecture and reversibility. Recurring legs retain
at least one metre between the expanded body and original door footprints.
Desktop also measures one explicit longer lane with Recast, including a fully
rechecked interior turn before an existing shared stand. Its complete path and
two subpaths retain exact source-height samples and complete Recast corridors.

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/build-village-lane-patrols.mts \
  --profile desktop --source-model /PRIVATE/ORIGINAL-DESKTOP.glb \
  --base-site /PRIVATE/FINAL-V4-DESKTOP-SITE.json \
  --recast-root /PRIVATE/site-authoring/node_modules \
  --output-dir /PRIVATE/UNUSED-PATROL-CANDIDATE --max-ms 180000
```

Run separately for `quest` with its own exact original model and site. These
outputs are unpaired offline preparations: no runtime source can bind them.
Finalize both exact certified inputs into a new private pair:

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/pair-village-lane-patrols.mts \
  --desktop-site /PRIVATE/DESKTOP-PATROL.json --desktop-sha256 EXACT_DESKTOP_SHA256 \
  --quest-site /PRIVATE/QUEST-PATROL.json --quest-sha256 EXACT_QUEST_SHA256 \
  --output-dir /PRIVATE/UNUSED-PAIRED-CANDIDATE
```

The finalizer verifies both input file digests and source contracts, then adds
only the shared pairing identity and its provenance. Stripping those added
fields must reproduce the complete original input data. Original geometry
measurements remain valid and unchanged; this step does not pretend to rebake
them. Per-profile content revisions exclude pairing. The shared generation is
SHA-256 of the UTF-8 `JSON.stringify` result for this ordered object:

```ts
{ schemaVersion: 1, kind: 'paired-lane-patrol-allocation-v1',
  desktopRevision, questRevision }
```

Final artifact digests are computed afterward and never fed into that hash.
The resulting `{generation, desktopRevision, questRevision}` appears identically
in both bindings/certificates. Each profile's current content revision must
equal its declared member, so copying a generation label alone grants nothing.

Both tools write private candidates and reports; neither selects
them in configuration, writes a saved world or moves an existing body. The
Quest candidate changes only this spearman's fresh lane-entry allocation to an
unused certified stand. His home and all other residents' allocations remain
unchanged. The inherited base authoring summaries remain historical provenance;
`freshPatrolProvenance` records the additional graph, turns and entry change.

Binding and certificate must agree on the typed patrol plans, per-profile
`navigationRevision` and complete `navigationAllocation` pair. The first eligible
binding persists that exact pair. Every bound source record must agree before
another profile can bind: legacy worlds accept legacy sites; paired worlds
accept only the exact pair and the requested profile's declared revision.
Mixed or unpaired records hold every physical cursor. Missing, foreign or
future pairs cannot bootstrap another profile or downgrade into legacy data.
Read-only history retains the canonical world's allocation policy even when
its analytic navigation has no source binding, so it cannot bypass this rule.
Abstract life and time continue during physical holds. Legacy saves retain
their exact old shape and source identity. Holds report `source-site-changed`;
they never migrate, reset or rebind a journey or fall back to schedule placement.

The existing journey owner starts a patrol only after certified arrival at its
ordinary routine goal. It then reserves the same source corridors and endpoint
capacity as every other resident. Reaching a declared turn starts a one-world-
minute dwell; the next decision boundary starts the next certified leg.
`completedLegs` counts actual declared-turn arrivals, including entry to the
first turn. It is separate from abstract life duty counters. Interruptions use
the existing continuous route/reversal rules; no source path is replaced by a
teleport. Simulation needs source metadata, not rendered actors. Without the
matching metadata, an existing certified leg can finish but no new leg is
invented.

The private v3 measurements are local lane circuits:

| Profile | Spearman leg / return circuit | Garrison leg / return circuit |
| --- | --- | --- |
| Desktop | 3.649 m / 7.298 m, explicitly limited by a shared stand | 7.2 m / 14.4 m |
| Quest | 5.4 m / 10.8 m | 5.400 m / 10.800 m |

These do not implement a complete well/courtyard watch. Ordinary movement uses
the already published `guard_patrol_walk`, qualified by unchanged sampled rig
evidence. Standing-watch transition envelopes exceed the current 0.85 m source
capsule, so dwell bodies remain held; they never borrow idle or an unowned clip.
Both adapters report the physical phase separately from canonical intent and
`simulated-routine` counters. The player-facing description is limited to the
lane actually traversed. No errand, roof-work, workplace or indoor pose gains a
new animation permission.

`village-patrol.test.ts` checks repeated arrivals, dwell, fractional observation,
save/reload, interruption, source changes and existing reservations.
`village-patrol-v4.test.ts` additionally uses the private paired candidates and
unchanged motion evidence, compares the complete life ledger against ordinary
v4 simulation, and checks both original task saves remain byte-identical.
Set `CROWNFALL_PATROL_SOURCE_FIXTURES` to a private candidate directory to run
those integration cases elsewhere. CPU qualification is not a rendered scene,
physical Quest validation or an AAA visual score.
`village-patrol-allocation.test.ts` covers both exact old exports, first use of
another profile, symmetric downgrade rejection, valid paired and legacy profile
switching, mixed/missing records, foreign/future pairs and historical observers.

## Deferred observer catch-up

The Desktop observer previously advanced at most two world minutes per owner
poll. At 16× and four real seconds per world minute, it needs a poll at least
every 500 ms. Delayed software-rendered submissions left the requested clock
far ahead of the completed life/navigation cursor. The persistent population
store already has bounded deferred catch-up; the read-only observer did not.

`village-population-observation-pump.ts` owns a deferred CPU task around that
same two-minute observation operation. It queues at most one task, reads the
live requested clock/weather/safety inputs in each task, and yields before the
next slice. It stops when caught up, inactive, cleared or disposed. Owner/site
changes invalidate queued callbacks. A site change retains the existing
projection's source-allocation provenance, so it cannot silently restart an
unbound branch and adopt another allocation. A new observer visit gets a new
read-only branch, as before. Canonical store bytes, clock rules, schedules,
navigation reservations and saved observer offsets are unchanged.

The renderer continues using the last valid sampled state. Deferred progress
updates its cache without requesting an environment redraw after every slice;
diagnostic notifications are coalesced to 250 ms, with a final completion
notification. `populationObservation` reports requested/completed/pending time;
`populationObservationPump` reports task/slice/cancellation counts and measured
maximum slice duration. The Native view uses the existing canonical store and
its deferred catch-up; it has no separate accelerated observer forecast.

Actual paired-source CPU tests verify renderer-free progress into the authored
patrol period, exact same-target life/navigation equivalence, unchanged
canonical bytes, unpersistable projections, live command reads and late
callback cancellation. This is not a hard frame-time guarantee: synchronous
WebGL can delay any main-thread task. The existing swept-corridor checks near
patrol onset produced a roughly 300 ms slice in the private Node audit, also
with a one-minute request. Their safety checks remain intact. A worker or a
separately measured exact collision optimization would need its own ownership,
freshness and replay verification before replacing them.

The first actual software-rendered continuation still starved deferred tasks:
the observed slices were short, cancellation stayed at zero, and repeated
world submissions dominated the visit. Reduced Motion now holds automatic
heartbeat/resident-paint wakes after a backlog exceeds two world minutes, until
that backlog really reaches zero. A completion-only poll returns before live
sunlight can turn it into another heavy world draw. Manual input and required
asset/preparation dirtiness remain eligible. Drain requests one final draw;
inactivity/disposal and observer replacement/removal cancel the old hold even
when no further observer callback is available. This changes rendering
admission, not any clock, schedule, journey, reservation or saved offset.

Trace diagnostics no longer call `getError()` immediately after each world
submission. Every GPU gate readiness caller resolves the actual fence first,
then drains diagnostics before granting more shared-context preparation. A
bounded non-render poll resolves a final demand frame. Pending and completed
records retain separate canvas/renderer counters. Missing/failed/null fences,
context loss, renderer exceptions and disposal are explicitly uncertified;
terminal failure retires automatic render/preparation retries, while observed
errors remain accumulated. Shader/page-error checks remain necessary:
an empty GL queue alone does not certify shader compilation or every later
asynchronous GPU job.

Actual-canvas evidence still reads pixels and freezes metadata immediately
after the existing frame, before the default drawing buffer can be discarded.
It then waits for that exact captured frame's clean fence/GL record before
returning evidence. Pending empty diagnostics and another frame's clean result
are rejected. The single explicit PNG readback can still synchronize with the
GPU; it is evidence collection rather than continuous runtime diagnostics.
