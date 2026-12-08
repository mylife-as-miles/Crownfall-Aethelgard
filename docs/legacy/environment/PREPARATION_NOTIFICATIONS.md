# Environment preparation notifications

The environment owner distinguishes a completed preparation operation from a
visible scene publication. Desktop routes `preparation` to the existing bounded
queue/RAF service wake without setting the world dirty. `visual`, `ready` and
legacy notifications keep the normal render request. Native retains its SDK
frame ownership and the same material-publication semantics.

A compiled colour material remains private until a bounded clock-free scan
publishes its cohort. A ready-only live scan selects at most32 unique target
materials, less already admitted colour work. The normal admission pass still
allows at most2 total compile jobs; colour/shadow owner caps remain384/128.
The cohort publishes when32 candidates are ready or admitted colour work drains.
Unadmitted rows, terminal failures, held budgets, shadows and unrelated global
queue work cannot postpone a ready partial cohort. Existing valid materials stay
assigned between publications, including multi-material and sharing consumers.

Each publication emits one visual wake if active bindings change, or the single
`ready` wake if the previously unresolved graph also settles. Dormant cohorts
continue through preparation-only wakes. Cached-ready tails and full cohorts
invalidate the5second scan throttle for one necessary continuation; they do not
need a clock tick or another queue job. `colourMaterialsStaged` is the bounded
next cohort; `colourReadyUnpublished` separately reports all currently applicable
ready cached targets that remain unassigned. Private program readiness never
inflates actual assigned wind coverage or material records.

An enqueue refusal gets a no-admission drain/flush scan. A genuine partial
publication with a current eligible skipped row buys one subsequent preparation
turn, even if the queue became empty. Refusal without new ready progress buys
no further turn. The old wholly refused, zero-ready case still uses the existing
5second scan policy and requires a later real wake; general automatic recovery
of that existing limitation is not claimed. Compile completion is reported after
pending counters drop, including errors. A settled graph does not repeatedly
redraw.

Candidate meshes are rederived each scan. Publication checks the current source
geometry, material binding and root membership. Retiring private geometry is
rejected before cached lookup or clone admission; ordinary borrowed geometry
retains its existing global lifetime barrier. Related compile readers still join
the near owner's ordered retirement before its view/ref/credit cleanup. New
Desktop material records apply the latest already sampled IBL contribution;
Native retains its ambient fallback. Live shader uniform objects stay shared,
without a preparation-time clock read or program rebuild.

For an already presented Desktop world, the material scan runs after the
existing GPU-ready gate and before the observer completion-only render gate.
It reads no world clock, advances no simulation, and submits no world render.
An actual material publication or final-ready notification can therefore dirty
a paused world even while observation backlog suppresses automatic redraws.
This prevents completed programs from remaining unassigned indefinitely.

Successful shadow compiles are also preparation-only. A scan stages current
ready depth/distance pairs and commits them together after admitted shadow work
drains. Unadmitted or terminally failed colour/shadow variants retain their valid
fallbacks and do not block a successful shadow cohort. Publication invalidates
the real cached shadow map (`needsUpdate=true`) and requests a visual draw, or
uses the one global `ready` wake if the complete graph also settles. Shadow
failures retain their explicit visual/fallback wake. Detached casters are never
held in a persistent staging collection. Cloud upload retry status is
preparation-only; actual cloud texture publication and fallback retain their
visual wake. Queue/pump scheduling, GPU flush/fence progression,
loading preparation, all vegetation/terrain/LOD publication notifications,
manual camera/UI input, and the one-shot near-detail admission wake are unchanged.
Disposal prevents late owner notifications. Shader, cache, placement, occupancy,
world-clock, navigation and saved-world identities are unchanged.

## Evidence and limits

The accepted source-673 Riverside report recorded 2,506 queue jobs and 58 world
frames over roughly 14 minutes in the software renderer. Those counters do not
identify notification reasons, and do not establish how many frames this change
could avoid. The new bounded `notifications` counters distinguish reasons for a
subsequent real capture; `materialGraphPending` reports unresolved preparation.

A deterministic CPU replay of the actual old owner at source 52cd224 compiled
six dormant wind variants. Each emitted a legacy visual notification although
the one visible material did not change. The focused regressions also reproduce
the paused readiness gap (compiled/ready programs, zero pending work, but old
active assignments and `surfaceWeather=compiling`), then verify one final scan,
complete active assignments and one ready wake without a clock read or render.
Tests cover shared active consumers, multiple batches, repeated settled scans,
new graph publication, disposal, real cloud retry/publication paths, and the
unchanged queue/pump lifecycle. They run against both Three adapters. The old
owner is a negative control for the new behavior.

The later paired actual-adapter CPU regression compiles70 visible variants and
observes exactly32/32/6 assignments and3 visual/ready wakes. The olde1f owner
fails at the first premature assignment; that early negative is not a measured
total old-frame count. Additional regressions cover dormant empty-queue
continuations, cached-ready overflow, shared/multi-slot accounting, final-job
failure, partial pressure recovery and permanent-refusal quiescence, the real384
colour cap, unrelated queue work, source replacement/removal, quality/wind
disable, cached-state IBL/live uniforms, retired views and disposal. The retained
shadow cohort and queue/reader/owner tests also pass. This does not establish the
duration or render count of a subsequent real High-quality scene.

This is source/mock evidence, not a visual, FPS, hardware or warm-cache
acceptance result. The next matched real Crownfall capture must verify full
active wind coverage and a clean completed frame. No scene geometry is omitted.
