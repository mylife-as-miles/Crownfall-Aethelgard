# Ealdholt resident lives

The recurring life kernel is connected to the existing 100-person roster, saved
population store, Desktop village and Native preview. It does not replace the
authored settlement or make rendering tiles own residents.

Source packages without all 100 measured home bindings retain the existing,
explicitly labelled schedule-projection presentation. They cannot attach or
reset durable physical cursors. This preserves existing v3 installations while
the full-home metadata is installed; simulated lives still persist and no
projection is promoted into a physical arrival or work proof.

## Watch and Follow

Desktop Watch offers all 100 registered residents in the shared roster's order
and labels, including the ordinary husband and garrison spearmen. The existing
row styling, scroll area, controls and raid/away activity wording are retained.
Steward, smith and messenger use the same observer availability contract.

Both population adapters expose read-only `residentAvailability(id)` facts.
The actual activity resolver and motion/site qualifier run before camera and
crowd culling. A known source point can therefore remain held for unsupported
work, an indoor intention or missing motion evidence. A source-site rejection
does not become a known location in the loaded village. Unknown residents and
qualification still awaiting its first sample are explicit states.

Qualified placement/motion, a ready body and a current submitted body frame are
separate facts. Clone-owned skinned-body callbacks record the actual renderer
frame, camera, placement and evaluated motion; selection or a pose update cannot
manufacture a draw. The adapter checks the current real camera/eye, frame and
position. A submitted body can still be obscured by scene geometry; these facts
do not prove visible pixels. Follow reports the held/preparing/unplaced state
instead of promising a visible figure. Held and unknown source points do not
move the camera. For a qualified point, Reduce Motion translates the existing
camera and target together in one normal update; ordinary Follow smooths by
elapsed real time. Both preserve the observer's offset, distance and orientation.

Native exposes the same availability API through its existing population
adapter. It adds no automatic Native head/camera movement or Watch hand
interface, and establishes no
physical headset evidence. Neither adapter advances life/navigation from an
availability read, creates a pose or place, forces presence priority, grants an
arrival, resets a save or changes source bindings. Existing patrol diagnostics
and motion rules remain owned by the patrol integration.

In a development session with `ealdholtWorldTrace=1` or
`ealdholtPopulationTrace=1`, the world host's
`[data-world-resident-follow]` attribute contains a read-only JSON snapshot
written immediately after the normal Desktop main-camera render. It identifies
`residentId`, `body`, `reason`, `sourcePosition` and `bodyReady`. A matching
clone-skinned-body submission sets `submittedResidentId`, `submittedFrame` and
`submissionCamera: "main"`; otherwise those three fields are null. For a
selected-resident capture, compare its ID with the Follow section's
`[data-observer-follow]` value, require `body: "qualified"`, `bodyReady: true`
and a finite source point, require `submittedResidentId` to equal that ID and
`submittedFrame === rendererFrame === availabilityFrame`, and require
`canvasFrame` to equal the same host's `data-render-frames`. Read them together
after the completed normal frame. Renderer frame numbers can include other
passes, so use the explicit equality rather than the aggregate resident count.
This records submission identity, not unobscured pixels or hardware acceptance.
It changes no UI wording, motion policy, simulation priority or camera control,
and is removed when the view is disposed.

## Runtime and saves

`village-life.ts` reduces the authoritative population minute into persistent
needs, intents, household duties, shared meals, care, visits, sleep and exclusive
simulation reservations. Rain, closed destinations and explicit safety reports
can interrupt work and retain its suspended intent. Every resident uses the same
rules; steward, smith and messenger have no privileged simulation exemption.

`village-population-runtime.ts` migrates v1 saves to schema v2 under the unchanged
`crownfall.ealdholt.population.v1:` key. World identity, created epoch, elapsed and
deferred time, roster, households and existing boolean facts remain intact. New
life history begins at the saved cursor rather than inventing past events.
Malformed saves are held instead of silently replaced. Persistence retains the
2 MiB guard and bounded histories. Normal saves measured about 1 MiB in Node;
loading/parsing remains synchronous and is not a guarantee of frame smoothness.

Normal polling still runs at 250 ms. Each catchup unit advances at most one world
minute; a single cancellable idle/task pump drains longer absences while yielding
between units. It uses the same clock and generation, not a second time source.
Saving occurs on the existing cadence, lifecycle exit and meaningful safety
reports. Storage failure permits an explicit in-memory fallback. Cross-tab
baseline checks are best effort, not an atomic multiplayer transaction. This is
controlled local catchup when opened, not a continuously running remote server.

Safety reports must name actual recipients, affected people/places and expiry.
They are deduplicated and persisted; villagers know what they witnessed or were
told. Classic/replay captures create no raids, canonical deaths or unseen-player
targets. The merged observer's authored bandit rules retain their own record;
their bell reports may affect observed lives without becoming canonical combat
outcomes. See [the combat and safety contract](COMBAT_REFERENCE_ADAPTATIONS.md).

## Observer integration

The latest observer UI retains its read-only contract over the saved village.
Its completed time drives the displayed lighting, residents, animations, sky
and raid visuals together. A per-visit cursor advances forward projections in
bounded steps; pending time is reported. Normal lived time follows current
canonical facts. Paused or accelerated forecasts keep their own coherent life
and physical journey state without replacing the underlying save. Canonical
mutators and serialization reject observation snapshots.

Unavailable earlier history uses an explicitly analytic schedule view with no
life journal, physical-arrival or work proof. Forecast branches do not
retroactively import later canonical facts. Native continues the canonical
clock; Desktop observer controls and raid presentation are not claimed as
Native hand interactions.

## Physical journeys and animation

`village-life-navigation.ts` keeps source-bound, persistent journeys independently
of meshes. Routes reference certified original-terrain polylines, capsule/solid
clearances and source identities. Direction changes complete or reverse the
current measured leg; they do not teleport a character to its new goal. Desktop
and Quest retain separate physical cursors because their GLBs differ. Changing
the source holds presentation until matching geometry is validated.

Fresh homes are initial placement, not evidence of a journey. Certified route
arrival, logical simulated duty completion and witnessed/animated work are
distinct fields. Indoor residents are abstract; an exterior doorway does not
prove an interior floor, bed or workstation. Queued/unavailable residents cannot
play a stationary work action. Actual clip, motion-envelope and equipment-facing
gates remain required. Unsupported actions stay held rather than using idle or
talk as a misleading substitute.

Home activity classification uses complete exterior words, with explicit indoor
wording taking priority. In particular, `Rests indoors.` is indoor; its `door`
substring cannot reserve a doorway. Existing saves are not migrated or reset:
the next normal minute decision updates that intent and navigation releases
only the resident's own stale exterior reservation. Other door/corridor leases,
source cursors, epochs and prior history remain intact.

A queued routine worker can have a separate `waitingForResource` presentation
at their reached, person-bound exterior stand. Source/profile, exact anchor
position, exclusive occupancy and reserved swept corridors are checked again.
This selects a measured ordinary idle with no work, carry, equipment-use or new
arrival claim. The logical queue, needs and work counters stay unchanged by
presentation. Missing motion evidence, changed sources, unpublished activities,
indoor/null-position queues and completed stationary travel/patrol remain held.
Sampling and observer forecasts do not write this transient flag to saves.
The follow card, Watch list and read-only population presentation label a
coherent wait as `Waits to begin work.` while retaining the canonical activity.
Raid and away overlays keep their wording. Chronicle rules, memories and saved
activity records are unchanged.

A different, presentation-only `waitingForRoute` state retains a resident who
is still physically outside while a different destination is blocked. It
requires a current certified route arrival at the exact person-bound exterior
anchor, no active route or patrol phase, the same source/profile/allocation,
and an exclusive body volume outside every other resident's whole reserved
corridor. Hidden exterior peers still count. Initial placement, stale origins,
actual indoor residents and missing motion evidence remain held. Both adapters
use the existing independently qualified ordinary idle, label it `Waits to
leave.`, and retain the blocked navigation status and intended activity. This
grants no destination arrival, work, equipment, seat or patrol completion.

The exact read-only 11 November task export (`63b432aa…`) reproduces a guard
waiting at his reached lane stand with a future `Rests indoors.` intention.
His actual `inside` flag remains false, so that intention must not erase the
qualified exterior body. The other guard is genuinely inside and remains
invisible; two pairs of overlapping exterior children also remain held. Tests
retain the original serialized bytes, source pair, arrivals, life facts and
counters, including after observer sampling. This is CPU/source/animation
qualification, not a new actual-scene capture. It does not resolve source
congestion or make missing workplaces usable. A separate ordinary one-day
canonical continuation observes the first guard moving again; it is not an
exact reconstruction of the accelerated observer's private forecast.

The private v4 regression checks use the final Desktop site (`fc60a1d4…`), the
unchanged sampled motion evidence (`09510d2c…`), and the exact read-only exported
existing save (`1ab992ca…`). Reload preserves the old values; a normal next-minute
decision corrects indoor rests without changing the source bindings or epoch.
These are source, simulation and motion checks, not a new visual capture or
physical Quest validation.

Needs, family and safety can generate destination intents that are not literal
roster routine labels. A coherent generated intent may use the resident's
qualified ordinary gait while its certified source journey is still travelling.
That grants no stationary performance at the destination and supplies no carry
or armed-patrol fallback. Both adapters distinguish actual indoor/waiting and
activity holds from downstream motion-evidence failures in diagnostics.

Both presentation adapters consume this navigation authority, and publish the
100 residents' household, kin, intent and physical evidence through existing
diagnostics. Large immutable life diagnostic segments are cached. Platform
presence/animation budgets remain unchanged; 100 persistent people does not mean
100 full-detail skeletons rendered on Quest.

## Private source authoring

The new offline tools read the actual GLBs without modifying their buffers:

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/build-village-life-sites.mts \
  --source-model /PRIVATE/matching.glb --profile desktop \
  --base-site /PRIVATE/source-public-site.json --output-dir /PRIVATE/candidate \
  --recast-root /PRIVATE/node_modules
```

Run the equivalent `quest` bake against its own compact source, then finalize:

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/assign-village-life-sites.mts \
  --desktop /PRIVATE/desktop-candidate.json --quest /PRIVATE/quest-candidate.json \
  --output-dir /PRIVATE/stable
```

Keep source-derived output private. The tools produce source hashes, route
proofs, a reviewable family allocation and explicit coverage reports. Configure
the matching JSON URL/bytes/SHA in each existing
`VITE_ELDERBLOOM_POPULATION_SITE_INPUT` profile; the model SHA stays the model's
identity. Do not put local paths or credentials into committed configuration.

The stable 10 November source-authoring v4 outputs bind all 100 residents' homes,
keeping 25 households together, against 30 matching measured doorway locations.
They bind 55 residents to a physically identified home/public work destination;
only 43 Desktop and 39 Quest home/work pairs have a connected certified path.
These totals include residents working at home; they are not counts of distinct
commutes. The first Quest audit found only one connected distinct-point commute
in that candidate, alongside 38 same-point home/work allocations.
Fifteen occupation sites remain unmapped, including a fully reachable forge.
Finding a named anvil alone did not certify the entire approach or work pose.
These are working allocations, not a claim that the scene contains 25 certified
furnished interiors or that all 100 residents can physically perform their jobs.

Unmapped occupations, disconnected routes, missing motion evidence and remaining
stationary-route conflicts are explicit remaining authoring/runtime limits. The
life simulation runs for those residents, but metadata and successful builds do
not establish a visibly complete village. Actual-scene evidence and hardware
validation are recorded separately from deterministic CPU tests.

The subsequent v5 allocation keeps public goals in their original categories
and well goals beside the actual well, preserving the named smithy household's
door. It has 54 source-bound work destinations, all connected, including 16
distinct home/public-duty commutes. Home-based work remains separately counted.
These revised bindings require a fresh physical profile or explicit migration;
changing metadata does not authorize teleporting existing bound residents.

The verified commuting evidence then qualifies ordinary gaits for all 100
residents on both source profiles, compared with 21 before. Thirty of 40 moving
role plans qualify; ten tall-weapon patrols remain held. The actual four-hour
CPU sweep observed nine motion-qualified movers on Desktop and ten on Quest,
not 100 rendered workers. Rebuild instructions and remaining limits are in
[COMMUTE_MOTION.md](COMMUTE_MOTION.md).

Source-immutable endpoint/proof indexes avoid repeatedly scanning the large
site during fractional updates. On the stable Desktop site's CPU audit,
120 fractional advances had a 0.84 ms median after indexing, compared with a
24.2 ms profiled median before; source-site validation fell from about 7.1 to
1.1 seconds. These are container measurements, not browser/GPU frame rates.

## New measured source candidate — 11 November

The original Desktop GLB and paired pond reflection have been recovered from
the private release. The historical v5-commuting metadata (`afde62c9…`) has not.
Its absence still holds worlds bound to that identity; it no longer prevents
authoring a separate, explicitly new candidate for fresh or unbound worlds.
Nothing in the new authoring path migrates, resets or unbinds an existing save.

`build-village-life-sites.mts --bootstrap-candidate` reads the exact released
source without a previous certificate. It verifies raw POSITION values and
source transforms, tests the complete standing footprint against original
terrain, water and rigid triangles, rejects duplicate/non-manifold terrain,
and projects routes at actual triangle crossings. Use the existing `--base-site`
mode when extending a known prior package; the two origins cannot be mixed.

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/build-village-life-sites.mts \
  --bootstrap-candidate --profile desktop \
  --source-model /PRIVATE/released-desktop.glb \
  --source-sha256 EXPECTED_RELEASED_MODEL_SHA256 \
  --candidate-id fresh-exterior-v3 --output-dir /PRIVATE/new-candidate \
  --recast-root /PRIVATE/node_modules
```

The measured Desktop v3 candidate (`a4009cec…`) contains 157 anchors and 457
routes. All 100 residents have exterior home bindings, with 25 families sharing
10 measured door approaches. Fifty-five home/work pairs are connected, including
38 home-based allocations. Public routines have 130 allocations sharing only
14 exclusive stands; one stand serves 62 bindings across schedules. These are
capacity constraints, not 130 simultaneously usable positions.

Fifteen occupation destinations remain unmapped. Named anvils exist, but their
approaches do not yet connect to the measured public network. Interiors, beds,
stationary equipment poses and observed job performance remain unqualified.
Fresh full-roster motion evidence has been integrated without changing any
non-motion site field; see [the fresh bake instructions](COMMUTE_MOTION.md#fresh-measurements-without-prior-evidence).
The resulting Desktop site (`746b7e23…`, 2,093,244 bytes) is a new candidate,
not a replacement for the missing historical package or an approved canonical
household allocation. Quest requires its own source measurement and validation.

## Occupied lane-patrol entry

An exact source-authored routine patrol can wait for three continuous world
minutes at ordinary decision boundaries, then choose a clear entrance from the
plan's existing person-bound lane waypoints. The original life goal, priority,
needs and logical resources remain unchanged. Waypoint order is deterministic.
The complete nonzero certified path is rechecked against the current source,
all exterior bodies (including hidden peers) and whole reserved corridors.
The original doorway/body claim is released only when real travel starts.
No free alternative means the original hold remains. Missing watch-post work,
generic errands and sources without the explicit paired patrol plan do not
acquire this behavior.

The optional `patrolEntry` save cursor records the current duty, the start of
its continuous source-qualified wait and, after actual departure, its chosen
existing waypoint. Older saved shapes still round-trip unchanged. A source gap,
changed duty/priority, family obligation, weather or safety interruption cancels
the waiting choice; an already active certified leg retains its physical point
and uses the existing interruption/reversal rules. The recurring `patrol`
cursor starts only after real certified arrival at the selected entry. Entry
travel earns zero circuit legs; the guard dwells before a recurring leg begins.
The current actual source plans describe only short lane-post circuits, not a
complete well/courtyard or kingdom patrol. Standing/idle/work motion gates are
unchanged, and no missing lookout, seat or equipment pose is manufactured.

## Village life layer (presentation only) — 16 November 2026

The certified population above shows a villager only on a source-certified journey to a mapped destination, so with
today's site data most of Ealdholt stood empty. `shared/legacy/aethelgard/characters/village-ambient-life.ts` fills
the day for the villagers it cannot show, on Desktop and Native alike:

- From their own measured doorstep (all 100 have one on the v4 site), a villager walks the existing certified route
  network of their part of the village to the well, a neighbour's door or a lane point, pauses there, and walks home.
  Two pausing within 2.2 m face each other and talk (idle when the talk clip is not qualified).
- About half the waking villagers are out at any hour between 06:30 and 20:30, on their own outings (a pure function
  of world key, villager, day and source, so a return visit shows the same errands). Nobody is out at night, while
  sheltering from weather or danger, or while the population already shows them (working, waiting, patrolling or on a
  real journey: the layer steps aside at once).
- Walks follow the certified polylines, at most 0.35 m to the side so two people can pass (inside the routes' 0.85 m
  capsule clearance); pauses stand within 0.45 m of a measured anchor. Walkers move every frame between the 4 Hz
  samples. Speech bubbles follow their speaker's body.
- Only the sampled frame changes (`ambient` on the resident state, "Walks through the village." on the follow card).
  Saves, life facts, journeys, arrivals, counters and chronicle rules are untouched. It is not a certified journey,
  does not resolve route conflicts, and does not perform any job. Two errands can pass through each other.

## Births, deaths and newcomers — 16 November 2026

`shared/legacy/aethelgard/characters/village-demography.ts` gives Ealdholt a saved history of deaths and
repopulation, per world (`crownfall.ealdholt.demography.v1:<world>`, beside the observer save). The life runtime
still keeps exactly 100 residents, one per authored place, so demography works on those places:

- Once a world day each villager may die: old age for elders (0.8% a day), a fever for anyone (0.03–0.12%), and an
  extra 0.05% accident risk for those who cut wood. About one death a week of world time.
- The dead are no longer seen (not drawn, not observed by the chronicle, not voiced, not in the Watch list). Their
  household mourns at home for two days (no errands).
- Three to eight days later the place is filled: a household with an adult aged 18–42 has a child (cared for indoors,
  not yet seen), otherwise a newcomer arrives and is seen about the village again, wearing the place's existing
  appearance because the roster has no other figure.
- The chronicle records each death, birth and arrival as a life entry. Every roll is a pure function of the world key,
  day and villager, so a world reloads to the same history.

This sits beside the life runtime: its own routines, counters and saves still include the dead place's resident. The
desktop observer runs it before any held building recovery, so births and deaths continue even while recovery waits.
Native (Quest) has no observer chronicle or population pack yet, so it shows none of this.
