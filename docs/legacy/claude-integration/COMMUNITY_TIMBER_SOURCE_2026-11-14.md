# Source-qualified community timber preparation

This integration adds one working, finite source-provider slice to the existing
Ealdholt world. It does not declare every occupation physically complete.

The Master Mason can temporarily prepare communal reserve timber at a qualified
woodland-edge workcell. His profession, household, home and ordinary workplace
stay unchanged. The population owner decides whether this temporary task is
eligible; family duties, danger, weather and emergency work take precedence.

## Source and physical evidence

- Original village: `elderbloom-village-desktop-coastal-full-woodland-candidate-v5.glb`,
  SHA-256 `3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28`.
- Original exterior site artifact SHA-256:
  `fc60a1d43098bdb633b696fc92ea4751120f5741e671a699384bf39f7b676475`.
- Finite input: original actor
  `S_Chopped_Wood_Pile_rlCaz_lod3_Var1_cell_-1_0`, source ordinal `0`.
  Raw source-matrix SHA-256:
  `49c9df5bdd594fdc781f53304479bbb016123033f91d8309d43da8ca05d68ae8`.
- Final work certificate (complete contract, including recovery approach):
  `aa887cde72e0dd89c6e3db7878f8b20a8c4295d4263b2b4b032ea7d0db831ad6`.
- The retained original-source oracle admitted the 169-point route from existing
  `candidate-v1-grid-19-14` to `[-1.8, 1, 28.2]` (full precision in the candidate).
  Original graph traversal confirms that the Mason's original home connects to
  that route origin. The source graph is not rewritten.
- The private route capsule is radius 0.65 m, height 2 m, with zero animation
  crossfade, 0.005 m clearance margin and 0.02 m lift. The neutral-motion evidence
  covers this resident's actual idle, walk, start and stop clips.
- Actual Mason skin, axe, block and finite-input mesh were sampled at 60 Hz for
  `work_chop_wood`, its enter and its exit. The separately qualified stationary
  work volume is radius 1.2995946346693779 m, height 2.5067386833713874 m.
  None of those samples falls below the source ground.
- The existing published axe meets the existing kindling-bundle triangles at
  the authored 1.12 s impact marker. The bundle is scaled onto the published
  chopping block to the clip's 0.73 m log-top target. Its presence creates no
  inventory. It represents input allocated from the finite original pile.

The recipe is explicitly authored gameplay capacity: one source allocation
yields twelve timber units. It is not a measured assertion about log mass.
Registering the source yields zero timber. Only the completed saved queue,
including qualified contacts and equipment release, can debit that allocation.
Source depletion hides the original pile and the allocated workpiece; disposal
restores the original scene visibility.

## Ownership and clocks

`resident-workstations.ts` owns exclusive equipment leases, stable facing proof,
deduplicated actual clip contacts and release receipts. The saved ordinary queue
owns command order and work progress. Neither reads wall-clock time or grants
work from a schedule. Allocation-only updates preserve current same-minute
proof; the observation pass removes proof when the actual observation is absent.

`ordinary-work-animation.ts` evaluates the same pinned clips, rig, clock and prop
contract used by visible presentation. Source work uses the presenter's explicit
absolute clip seconds, without the personal variation rate used by free-running
routines. Entry and exit use one-shot clips clamped at their actual terminal pose.
It samples axe/input contact at the
actual emitted marker time. The saved owner includes phase and phase-start
clocks so entry, work and exit share the authoritative world timeline.

`communityWoodCrowdMeta()` derives a temporary rendering capability for this
Mason only. It preserves original roles and adds the pinned compatible axe,
block, three animation contracts and measured envelopes. It does not mutate
published files or change the resident's registered profession.

## Verification and limits

On 14 November 2026:

- Eight physical-owner tests and four published presentation/source-pin tests
  passed. Both application typechecks passed.
- A fresh original-source preparation completed against 24,358 original source
  instances, with route, support, rigid-triangle and architectural clearance.
- A CPU integration probe loaded the actual verified Mason/library/prop bytes
  and completed enter, two distinct authored contacts, one qualified work minute
  and actual exit/release at 4,000 real milliseconds per world minute. Duplicate
  same-minute polling retained the same contact without adding work.

The small CPU lifecycle probe uses an explicitly labelled arrival protocol
fixture. A separate complete 100-resident source run then advanced the unchanged
roster from minute 540 to 660 at 4,000 ms/world minute, using actual source
navigation and the public observer's explicit clear-weather command. It made no
fabricated arrival or material grant:

| World minute | Actual source-run result |
| --- | --- |
| 540–631 | Mason waits for a reserved corridor at his original home. |
| 632 | Mason begins the certified journey. |
| 645.0332774212228 | Navigation records real certified arrival at the workcell. |
| 646–647 | Equipment is leased and the authored entry/facing phase runs. |
| 648 | The actual work loop begins. |
| 649, 650 | Two distinct authored contacts are accepted; one work minute is earned. |
| 651 | Exit/release completes; finite input is debited once and twelve timber are earned. |
| 651–660 | Mason's original churchyard work resumes as his life intent; return navigation waits for a reserved corridor. |

The finite ledger round-tripped exactly. Only the original single non-instanced
pile's visibility changed; every other original source node retained its
visibility. Canonical serialization correctly refused the read-only commanded
forecast. An initial uncommanded scenario instead kept the Mason indoors during
rain from minute 541 and produced zero timber, demonstrating weather interruption.

This establishes source-navigation and actual-animation execution on the CPU.
It is not visual evidence of walking. Visible arrival/chopping, material delivery,
firefighting and rebuilding still need the integrated village replay before
claiming that whole loop complete. The dry scenario's long traffic wait and
post-work return wait remain observable limitations; no reservation is waived.

The exact live presenter gates were also exercised for every Mason sample in the
dry run using the original motion evidence and source identity. All fourteen
walking samples, two entry samples, two work samples and one exit sample passed
`resolvePopulationPresentation()`, `qualifyPopulationMotion()` and the qualified
body gate. Those checks do not assert a loaded actor or submitted draw.

For recovery after a real evacuation, the same private work capability now has
an independently source-qualified approach from the Mason's existing reached
refuge `source-refuge-3-stand` at `[-8.5, 1.0490930002450511, 30.1]`. It pins refuge
certificate `3c9a845158746bbc86b8cdd19558ec385a6bd752c06c4d17ffa04764db5536f9`.
Its 58 knots follow exact original terrain triangle-edge crossings to the same
woodstand; its complete 0.65 m / 2 m route body and existing stationary work body
passed fresh original triangle, support, slope and architectural clearance.
The original home and graph remain unchanged. Admission still requires an
actual owned refuge arrival and the population owner's explicit safe recovery
work permit. This source proof alone does not release a resident from danger or
claim that the combined fire/recovery/rebuilding replay has completed.

A read-only audit of all fifteen actual source-qualified refuge parking slots
found a separate dynamic blocker in the original parking layout. At the actual
minute-700 checkpoint the baker and east farmer's partner were parked inside
the full timber operation volume; the guard recruit and serjeant also obstructed
the recovery approach. All four were actual parked residents. The static source
route proof does not authorize walking through them. Future parking authoring
must keep their complete bodies outside the work volume and approach corridor
before an incident begins; existing actors must not be relocated to manufacture
success. Exact fifteen-slot measurements are recorded in
`/workspace/scratch/mason-workplace-refuge-parking-audit-2026-11-14.json`.

The current factory admits only the exact qualified Desktop village and site
artifact. Other sources and Quest return an explicit unsupported result; the
paired Native code typechecks but does not invent source clearance. The saved
queue currently needs contacts on successive world-minute boundaries, so a
faster world clock can hold progress when a full chop takes longer than one
world minute. It must not generate substitute impacts to conceal that limit.

Private verification artifacts are in `/workspace/scratch/`:
`mason-workplace-actual-source-2026-11-14.{mts,json,log}` and
`mason-wood-actual-animation-queue-2026-11-14.{mts,log}`. The full dry source run is
`mason-100resident-clear-source-journey-2026-11-14.{mts,json,log}` (89,968-byte
bounded JSON timeline). They contain no stand-in world and do not modify the
original source asset bytes.

## Integrated result

The parent completed the actual-source burn/collapse/recovery/work/rebuild loop:
12 timber produced and committed at656; reconstruction completed at852. Active
work checkpoints now roundtrip with their exact transitive source declarations.
See [the integration report](../WORKPLACE_FIRE_REBUILD_2026-11-14.md) and its
compact evidence for final scope, persistence checks and source coverage.
Rendered verification is recorded separately; the earlier CPU probes do not
establish visible animation by themselves.
