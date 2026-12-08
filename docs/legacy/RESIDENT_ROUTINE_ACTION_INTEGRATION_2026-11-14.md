# Resident ordinary-action integration — 14 November 2026

The production `VillagePopulationRuntime` now consumes a saved physical-action
queue for every one of the existing 100 Ealdholt residents. This connects the
source-adapted queue to actual life decisions and source-navigation progress;
it does not establish 100 completed occupations or animated workstation use.

## Source selection and ownership

`resident-action-queue.ts` adapts OpenGothic's MIT saved deque / retained-front
retry protocol. `resident-action-wait.ts` adapts the original OpenGOAL PC
runtime's ISC wait, wake and deadline bookkeeping. Source pins and inspected
bodies are recorded in [the OpenGothic review](OPENGOTHIC_SOURCE_REVIEW_2026-11-14.md)
and [the OpenGOAL review](OPENGOAL_SOURCE_REVIEW_2026-11-14.md). Full original
notices remain inline as `@license` comments and in the adjacent licence files.
Production minification strips those module comments, so both distributions also
ship the full notices as `licenses/OpenGothic-MIT.txt` and
`licenses/OpenGOAL-ISC.txt`, generated from the canonical Desktop public copies by
the existing asset synchronization workflow.
No native engines, commercial game assets, reconstructed GOAL game logic,
GemRB/OpenMW GPL implementation or BOTW game code is a dependency of this slice.

`resident-routine-actions.ts` is Crownfall's bridge. The existing population
clock, `VillageLifeState`, source navigation and building-emergency FSM remain
their respective authorities. No timer, new roster, LLM decision loop, mesh or
rendering tile owns a villager's job. Desktop and Quest import the same shared
runtime; this slice changes no UI, renderer, asset file or package dependency.

## Production behavior

Each ordinary interaction retains one current command and its remaining ordered
commands: approach → reserve → face → perform → release. A missing destination,
source, physical station, lease, facing proof, authored contact or release holds
the same command with an explicit reason. A timer or wake only makes that command
eligible for another guard check; it never supplies the missing proof.

The adapter resolves the active site's exact profile, model SHA and navigation
identity against either `navigation` or `navigationOther`. Approach advances only
from the resident's actual, currently owned, person-bound exterior arrival, with
its exact fractional arrival time preserved. Initial placement, an indoor logical
position, a target label or a schedule projection does not qualify. Source changes
hold explicitly rather than transfer old contacts between profiles. Returning to
the bound source may resume its cursor; an explicit source migration remains a
separate future feature.

Ordinary work has a read-only physical-provider interface. That provider must
supply a matching original-source station certificate, exclusive physical lease,
facing evidence, consecutive authored clip/contact events and actual release.
It cannot replace navigation arrival. Provider contexts and identities are frozen.
The default provider is absent: existing `VillageLifeReservation` values are
simulation-only and deliberately cannot supply physical work. `performedWorldMinutes`
is guarded job execution progress, separate from the existing abstract life
counters and from canonical disaster water/repair receipts.

A pinned station binding retains the exact certificate, clip, source actor, source
identity, place, anchor and operation duration. Changing any binding invalidates
the prior operational progress and requires physical qualification again. A
zero-time loss of station/lease/facing qualification breaks contact continuity
without spending world time. Saved progress also requires a reachable phase, a
matching pinned duration and sufficient accepted contact sequence/history.

An expired wait retires only that wait cursor and token. It retries the retained
command against its actual physical guards; a missing guard creates a fresh wait,
and expiry alone earns no approach, work or completion.

Every real building duty and safety, household-protection or weather interruption
suspends the ordinary job before querying a physical provider. The saved job ID,
current command, pending commands, original wait/deadline/token and accumulated
progress survive. Resumption
revalidates the physical prerequisites, discarding old lease/facing/contact
continuity. Authored slot/day identity prevents a resumed routine's newly issued
intent timestamp from replacing its interrupted job. A genuinely changed scheduled
goal creates a new job with no transferred proof or work. Nonroutine care retains
its full intent lineage, including family companions. An authoritative
`duty-resumed` event may alias a reissued intent to the same job; a later independent
care obligation to the same child/home receives a new job. Missing resume evidence
or an intervening interruption episode cannot be guessed into continuity.

Life, navigation and commands consume the same world-minute boundaries, including
while offscreen. Continuous observation and a bounded away-time catchup yield the
same front jobs and waits. Source-unavailable jobs hold while the pre-existing
abstract household lives, relationships and needs continue.

## Save, observation and disaster integration

Schema-2 runtime saves include schema-2 `routineActions`; existing schema-1 and schema-2
saves without that field gain pending jobs at their existing saved life minute.
Their epochs, generation, pending time, homes, families, needs, counters, personal
facts and physical journeys are preserved. No historical physical work is created.
Queue world, all100 identities, cursor time, command order, waits, source bindings
and receipt shapes are validated. Foreign/future or malformed data is rejected.
The existing 2 MiB UTF-8 runtime/checkpoint budgets remain enforced.

The queue-only schema transition does not change the outer runtime schema.
Schema-1 pending queues retain their job IDs, goals, proven approach, cursor and
original waits/deadlines. Legacy active station phases did not pin a certificate:
they explicitly reacquire at reserve with zero unproven operational progress and
a `legacy-station-requalification` reason. Their destination, proven approach,
consumed-event IDs and original wait/deadline remain available; changed wait
identity receives a fresh token. A legacy completed physical job has no safe proof
for replay or completion and is explicitly rejected for supported migration, with
its raw save preserved by the existing restore boundary. The current production
ordinary queues never completed such occupational work; no canonical life,
disaster water or repair receipt is reset by this queue migration.

Disaster branch checkpoints capture and restore the interrupted ordinary queues
alongside the existing emergency duties and actual physical cursors. Older
checkpoints acquire pending queues at their own saved minute. Canonical population
facts stay read-only during an observer disaster projection. Ordinary work and
emergency repair/water accounting never process the same receipt.

`VillagePopulationResidentState.routineAction` exposes a read-only job summary
(step, status, explicit blocker and progress). It grants no animation permission.
Analytic unavailable-history projections omit it so later proofs do not appear in
the past. Repeated identical zero-time polls preserve the snapshot generation.

## Verification and remaining limitations

The combined queue, wait, adapter, runtime-integration and existing runtime suites
pass **64 tests, with one existing optional private-v3 artifact test skipped**,
including the outer-save nested queue migration regression.
The new integration tests use actual production reducers and the real 100-person
roster, with explicitly synthetic source-shaped route/interaction fixtures. They
cover source admission at zero elapsed time, fractional physical approach, missing
workstation holds, exact profile selection, resident-local raid interruption and
resumption, old saves, checkpoints, offscreen subdivision, strict rejection and
reload determinism. Additional adversarial regressions cover expired waits,
changed station certificates/clips/contact actors/durations, same-minute
qualification loss, fabricated progress, legacy pending/active/completed queue
handling, stale selected navigation revisions/clocks, and resumed versus newly
issued family care. Strict ES2020 module and new-test typechecking passes. These totals overlap broader
character-suite runs and must not be added together.

The runtime does **not** have a source-certified ordinary workstation catalogue,
physical resource owner, authored occupational contact markers and complete
interaction-provider wiring for all100 residents. A real approach can therefore
reach `reserve` and truthfully hold `workstation-unqualified`; door arrival and
simulated duty counters do not prove hammering, cooking, sleeping on furniture or
other visible work. Existing emergency repair providers remain separate.

Real-source refuge/collision acceptance, actual normal-speed moving-body footage,
complete occupations, GPU frame time and physical Quest acceptance are separate
checks. This source/runtime implementation alone provides no screenshot, art score,
AAA/9-out-of-10 claim, or proof that all100 villagers are visibly working. Large
away advances remain bounded by the existing caller-provided minute budget; the
extra command bookkeeping has not been benchmarked on target hardware.
