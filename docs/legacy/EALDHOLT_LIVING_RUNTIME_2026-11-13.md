# Ealdholt living runtime — 13 November 2026

This integrates independently written animation execution, resident presentation budgeting,
certified-route alternatives and regional presentation ownership into the existing Desktop
and Native My Legacy implementations. It builds on the visible-resident readiness changes
from PR #9 and preserves the latest main-branch opening film and loading progress.

It does **not** establish that all 100 residents are finished. Registration, a simulated
schedule, a qualified source location, an animation-ready body, a submitted draw and a
visible completed journey are different claims. The last one remains an acceptance gate.

## Integration and ownership

| System | Implementation | Runtime connection |
| --- | --- | --- |
| Animation execution | `shared/legacy/aethelgard/characters/resident-animation-execution.ts` | Both `resident-actors.ts`, crowd and household owners |
| Bounded presentation work | `shared/legacy/aethelgard/characters/resident-processing-budget.ts` | Both `village-population-view.ts`; selected resident priority and Desktop renderer wake |
| Certified route selection | `shared/legacy/aethelgard/characters/village-life-navigation.ts` | Existing persistent life/navigation advancement |
| Regional request/residency lifecycle | `shared/legacy/aethelgard/environment/region-lifecycle.ts` | Both `regional-landmarks.ts`; existing fort/temple assets |
| Observer recovery | `shared/legacy/aethelgard/characters/village-population-runtime.ts` | Existing read-only population observation pump |
| Observer ownership at initial preparation | Desktop `AethelgardPreview.tsx`, `ObserverHud.tsx`, `village-view.ts` | The actual view handle connects before graphics readiness; commands requiring physical sites remain source-gated |

The [FNV audit](FNV_ARCHITECTURE_REVIEW_2026-11-13.md) records the architectural research.
The reference's licence grants no reuse rights; no reference implementation or game assets
were copied. Persistent lives and certified journeys remain authoritative. Rendering,
cosmetic markers and regional attachment cannot manufacture an arrival, completed job,
damage event or canonical save.

## Animation

Owners expose requested, ready, playing, finishing, completed, failed and cancelled states.
Bounded cosmetic event queues dispatch newly crossed authored markers, with explicit loop,
seek and replay behaviour. Household impact/attachment markers come from shipped,
hash-checked manifests. Crowd clips currently have no authored contact markers.

Unsafe travel root translation or a missing requested clip retains an evaluated held pose
and an explicit reason. It does not silently substitute an idle work pose. A newly prepared
body evaluates its qualified initial pose once with zero time advancement; subsequent Hold
frames preserve that pose. Navigation remains the source of travel displacement.

Independent review found and fixed two mixer problems: a clamped one-shot could freeze its
outgoing fade, and a zero-weight incoming action could emit a marker before Three.js had
evaluated it. Finishing now completes the weighted pose and unevaluated markers are held.
Markers are not yet wired to new footstep audio or work VFX.

## Presentation work budgets

Defaults are 16 expensive qualifications per CPU task and a 3 ms admission budget, checked
between indivisible qualifications. This is not a hard preemption guarantee; diagnostics
report actual maximum task duration. Clock/paused/rate inputs are captured with each sample,
publication is atomic, finite in-flight queues complete, and later demand coalesces.

Complete equal source rows can reuse qualification results. Source/context changes and
clock reversal invalidate cached evidence. New safety or action facts immediately revoke
obsolete bodies; older publications cannot resurrect them. A critic reproduced that stale
publication fault on the earlier code and verified the fix on both callers.

`processing`, `processingPending`, animation metrics and follow/submission diagnostics are
read-only. Deferred visible changes wake the Desktop renderer. Unchanged cached clock ticks
do not continuously request duplicate static frames. This budgets presentation only; it does
not thin the persistent life reducer or make remote families stop progressing.

## Routes and destinations

When the first certified path is reserved, selection can inspect bounded alternatives made
from the same existing certified graph. Departure/arrival legs and arrival orientation stay
fixed. Chosen intermediate legs are stored and revalidated. An active journey is never
rerouted. Destination and whole-corridor/body reservations still apply to hidden peers.

Search limits are 512 examined edges, 20,000 segment comparisons and 128 nodes per candidate
path per update; exhaustion fails closed. The full source-bound baseline selected no new
alternative, so the existence of the feature is not evidence of better live throughput.

The private-source commute regression follows the serjeant home → lane duty → home at
0.8 m/s, including quarter-second samples, animation qualification and full save/reload
equality. This is CPU/navigation evidence, not a rendered walking video.

## Regional presentation

The fixed four-entry fort/temple inventory distinguishes loading, prepared, attached,
detached, evictable, evicted, failed and cancelled states. Only the current owner/generation
may attach. Existing far presentation stays until a full replacement is ready. Desktop
keeps at most one inactive full preparation, evicting idle detached preparations after
15 seconds. Native keeps its existing far-only path.

Failed requests use 1-second/2-second backoff with a three-failure limit and an explicit
retry. A bounded template-promise cache avoids reparsing on retreat/return. Cancellation
invalidates presentation requests; it does not abort a shared underlying asset fetch.
Borrowed GLB geometry/materials/textures remain root-cache-owned. Eviction releases only
owned preparations and never deletes resident records or their route progress.

## Observer restoration

Graphics readiness previously delayed observer ownership, allowing the first presentation
to use a different clock. The view now receives its observer link before preparation ends.
Raid-lure UI and handler still require current source readiness and real building bindings.

Another live failure left residents permanently in `analytic-history-unavailable` after
viewing the past. Historical samples remain honestly analytic. At a settled canonical
frontier the observer now discards the analytic reconstruction and rejoins the **known
canonical** life/navigation records before projecting forward. Pending catch-up cannot
masquerade as that boundary. Projected copies remain forbidden as canonical saves.

## Source and remaining acceptance

The live Desktop check uses the original coastal-woodland GLB SHA-256
`3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28`
and existing exterior navigation SHA-256
`fc60a1d43098bdb633b696fc92ea4751120f5741e671a699384bf39f7b676475`.
No source geometry, map position, canonical save or navigation binding was replaced.

- The current source leaves 45 residents / 15 workplace mappings unqualified. A stored
  workplace name is not a physical working location.
- Measured smith access is obstructed by a source stone wall. The actual hammer face at its
  authored impact is approximately 21–22 cm below the anvil top. Opening one gate alone does
  not connect the complete home-to-forge journey. These require authored access and motion
  correction; this branch does not install a false forge binding or weaken clearance.
- High live recovery produced full life records and resident draw submissions after the
  observer fix. Submission counts are not proof of visible walking.
- The actual High 1× rain command subsequently produced a brewster travel submission at
  minute 1925.29425 and source position `[25.0415885, 1, 34.1292057]`, with animation playing.
  Its completed GPU frame was clean. Certified home arrival followed at 1933.566741783;
  the source route is 30.613573706 m, requiring 38.266967133 seconds at 0.8 m/s. Only one
  intermediate travel frame was obtained, so this is not a smooth complete journey reel.
- After the ordinary Clear command, the return to market remained `corridor-reserved`.
  Read-only review found the captain's daughter physically occupying a reached lane stand:
  route distance 0.407 m and destination separation 1.600 m, versus required 1.700 m. No stale
  moving lock or self-reservation was demonstrated. Alternate middle legs cannot fix an
  overlapping terminal volume. This needs additional source-qualified circulation/standing
  space rather than a reservation bypass.
- Final acceptance requires normal 1× journeys from real homes to real workplaces and back,
  with selected-body source/submission evidence and completed actual application frames.
  Do not count a paused waiting body, accelerated approach or CPU-only commute as this proof.
- This environment has no hardware GPU. SwiftShader High is too slow for a performance
  claim. Physical Quest, complete household-day visual review and target-GPU timings remain
  outstanding. No AAA/9-out-of-10 claim is made.

## Verification

The character regression run passed 436 tests with six optional skips (442 total). The
additional final observer/navigation/presenter batch passed 40 with one existing private-v3
skip (41 total). Region/navigation focused coverage passed 61/61; merged loading readiness
coverage passed 23/23. These suites overlap and must not be added into a unique test total.
After integrating main through `3346b4e9`, the Desktop build and all 966 Play regressions
also passed; its only additional change is the match-loading audio correction.
Both Desktop and Native production builds, strict typechecks and the shared-asset/UI sync
check pass. A comment containing `window.` initially tripped the platform-access regex;
the comment was reworded without changing executable code. Independent final
review found no unresolved P1/P2 in the reviewed paths; one nonblocking diagnostic attribute
remains set on a disposed view. This is not visual or physical hardware certification.

Exact live and build evidence is summarized in
[`evidence/living-runtime-2026-11-13/results.json`](evidence/living-runtime-2026-11-13/results.json).
