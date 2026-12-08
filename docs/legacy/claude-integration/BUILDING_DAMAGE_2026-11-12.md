# Persistent raid damage and rebuilding

`shared/legacy/aethelgard/observer/building-damage.ts` adds saved source-bound
building conditions. A new identified burning leaves a building `burned` until
an explicit funded repair completes. Fire/smoke ending, a later visit, history
trimming, a clock pause or a duplicate raid receipt cannot restore it.

New raid choices carry an optional `BuildingDamageBinding`: catalogue revision,
original model SHA, profile, source-owned building ID and matching target index.
The actual world key is retained on new raids and records. Old rank-only raids
and old history stay unbound; no label, compass bearing, nearest door, house or
source association is guessed. Source-affine records remain distinct across
Desktop/Quest or catalogue changes. The visual owner must only consume matching
bindings; no cross-profile building equivalence is implied.

The existing friendly-neighbour “hands and timber” event now returns a bounded
`rebuildingAid` receipt for a new source-bound burned raid:12 timber and a named
house's2-hand party with240 worker-minutes. Starting a repair explicitly spends
12 timber and exclusively assigns180 worker-minutes. Stock starts at0; old story
entries and unbound raids cannot mint supplies. Repeated receipts/clicks do not
duplicate them. The party works08:00–18:00 on the shared integer world clock,
so90 working minutes finish one repair. Pause/night add no labour. Interrupted
rebuilding loses committed timber and spent labour; another burning releases
the party but leaves the building burned. Remaining aid capacity is finite.

This is the already narrated visiting repair party, recorded as abstract neighbour
labour. It does not appropriate a registered resident, change the100-person roster,
invent a worker body, perform a physical work clip or override family/rest/safety
decisions. Weather/physical crew movement are not simulated by this first ledger.

Time advancement uses an analytic work-calendar integral and exact completion
minute. Bulk/sliced/save-restored catchup agrees, including generation. Settled
outcomes are applied chronologically before repair catchup. Raid serial
watermarks survive the six-entry narrative history limit; late *new* outcomes
cannot retroactively rewrite already advanced rebuilding history. The raid's
night/day decision now uses its authored clash minute, avoiding sunrise poll
timing changing the outcome. Existing weather input still belongs to the raid
owner; this module never rerolls an outcome or invents missed raids.

Observer saves keep the existing version/key. `buildingDamage` is optional;
missing old data stays missing until the owner initializes it. A valid field
restores as `{status:'valid',state}`. Invalid/foreign data restores as
`{status:'invalid',raw,error}` and must block commands. Serialization preserves
that raw field for recovery instead of replacing damage with an empty/sound
village. Unknown fields, invalid clocks/stock, double-booked crews, duplicate
conditions, inconsistent progress and accessors are rejected.

Rejected JSON is transported separately from the active damage schema: future
arrays/deeper records retain their raw value through a whole observer save,
without applying the current schema's array/depth limits. This does not make
that field usable by damage commands. The shared iterative JSON copier still
rejects accessors, cycles and non-JSON instances; source hashes must be actual
strings, never values accepted through regular-expression coercion.

## Root wiring

No `village-view.ts`, `preview-experience.ts`, ObserverHud or population caller
is changed by this slice. The Desktop owner must complete these connections:

1. Read `parseObserverSave(json,worldKey)` and retain the whole optional
   `buildingDamage` restore envelope in **every** persist, including pagehide.
   Never turn `status:'invalid'` into `EMPTY_OBSERVER_SAVE` or a fresh ledger.
2. At the first genuine sample, if the field was absent, initialize once with
   `createVillageBuildingDamage(worldKey,at,saved.raidSerial)`. Seed from the saved
   issued-raid count, before creating any new raid. Do not reconstruct old losses.
3. Use the visual source owner's new `.sites()` choices for new raids; the exact
   same binding/index must reach new raid FX. Unbound old targets cannot gain the
   new catalogue's building identity by index.
4. Preserve the existing `advanceRaid` and `afterRaid` events/memories/realm flow.
   Pass the **whole** `step.record` to `afterRaid` so its world/binding/id survive.
   On each owner poll, before discarding the ended raid, advance the ledger:

   ```ts
   damage = stepVillageBuildingDamage(damage, {
     absoluteMinute: at,
     damageOutcome: step?.damageOutcome ?? null,
     rebuildingAid: word?.rebuildingAid ?? null,
   });
   ```

   Without an event, call the same function with only `absoluteMinute`. Keep the
   old state and expose an error on a rejected chronology; do not reset it.
5. Feed `damage.buildings` to the source-matching visual owner. The saved
   `label`, `condition`, `rebuild.labourDone/labourRequired`, timber and named
   party budget can drive a compact existing observer panel. Use shared
   `buildingRebuildAvailability(damage,key,crewId)` for cost/disabled reason and
   `startBuildingRebuild` on explicit UI input. Advance to the actual completed
   world minute first, update the owner ref, and persist burn/aid/start changes
   immediately, not only on a later periodic poll.

`unavailableDamagedBuildingBindings` deliberately returns source-building
bindings, **not place IDs**. Disable a home/job only after a separate exact
source-building/place certificate exists. Bounds containment, a nearby entrance,
an actor's label and a raid bearing do not establish that association. Existing
population identities, source allocations, journeys, reservations, collision and
indoor/roof authorities are untouched.

The pre-existing Desktop nightly poll only examines a short current/previous-day
window. Full long-offline generation of new nightly raids needs the separate
bounded chronological cursor/planner; this ledger does not claim that work.
Native currently lacks the Desktop raid/observer HUD, so shared rules alone do
not establish Native command/visual parity. Its separate adapter must use the
same authoritative clock/save and preserve source-affinity/invalid-data holds.

## Verification and limits

Focused strict ES2020 checks cover the four production modules and new tests.
The focused suites cover permanent burns, real raid→neighbour delivery→repair,
finite stock/labour, pause/night, exclusive crews, repeated receipts after history
eviction, reburning, whole/sliced/offline restoration, old/unbound saves, source/
world identity, malformed data, raw invalid-field preservation and the clash-time
catchup regression. Commands/logs are retained privately at
`/workspace/scratch/building-damage-simulation-checks-2026-11-12-02/`.
The rejected-future-JSON and source-hash regressions, plus those original
focused suites, are recorded separately at
`/workspace/scratch/building-damage-simulation-checks-2026-11-12-03/`.

No browser, source GLB, actor transform, generated asset, profile, configuration
or source metadata was changed. Source-mesh char/collapse, actual UI, Native
adapter, global app builds/sync and in-game visual/device verification are
separate integration steps. No destroyed navigation opening, worker animation,
physical debris, resource-production economy or AAA score is claimed here.
