# Original-source emergency route and finite-fire CPU evidence

14 November 2026. Runtime under test: `4c429ae7`; the source test harness was
still uncommitted. This is CPU evidence, not a live capture, visible-body
acceptance, physical Quest test, or successful firefighting/rebuilding claim.

## Source and navigation qualification

The unchanged Desktop village GLB is SHA-256
`3b02834505642a5a9e7535e92812df8e565b99005e9921d41be83be4f5da3b28`.
Its verified site/motion artifact is
`fc60a1d43098bdb633b696fc92ea4751120f5741e671a699384bf39f7b676475`.
The original 157 anchors/457 routes remain unchanged. An independent expanded
source audit accepted all 157 anchors and 6,122 segments of those 457 routes.

The separate swineherd carry capability uses 20 measured points over 70.9227569 m,
between the existing home anchor `candidate-v1-door-3-positive-1005` and water
anchor `candidate-v1-well-0-320-6`. It requires the pinned published
`carry_bucket_walk` body/clip/bucket files, zero unmeasured transitions, and
fresh original-triangle/whole-footprint validation. Its radius 0.6231633376 m and
height 1.9020472485 m include an additional 5 cm beyond the already padded published
motion evidence; rigid margin remains 5 mm. The original 0.85 m/3.5 m site capsule
is retained for ordinary navigation. Only original BlackAlder branches cover
this route; the audited padded-head clearance exceeds 1.20 m. It crosses no
original house/well roof footprint.

The full private audit is pinned by
`c3588eff53b533293cb410451401933c2e82d5a13f1c5d4dea25350cd962cbb0`.
Only compact measured path/asset identities are in
[the candidate module](../../../../shared/legacy/aethelgard/characters/ealdholt-emergency-route-candidate.ts).
No source GLB, triangle corpus, raw save, replacement world, or new scene asset
is included here. Runtime qualification preserves original geometry/index/
instance buffers. Changed artifact identity, carry bounds, or endpoint data
holds the capability. Quest's separate source admits no unmeasured fallback.

## Full causal fixture: completed through minute 720

The fresh deterministic fixture world is
`actual-source-causal-burning-fixture-v1-1792`. The public `startRaid`/raid
resolver, normal source-bound alarm and affected-home frame, finite fire, physical
navigation, and receipt reducers run together. The fixture selects a test seed;
it does not override the resolver's outcome, residents' positions, or receipts.
Clear weather is an ordinary public weather command. Pace is 4,000 ms per world
minute with walking speed 1 m/s. Canonical 100-resident state is bound to the
original site first; source bindings and canonical registry remain intact.
Public save serialization and strict reload occur at 560 and 625.

`raid-540-0`, seed 802774829, is the Ashfen Cutthroats, 10 strong, with a manned
watch. The actual target is source building 6, the west farmstead.

| Event | Completed world minute |
| --- | ---: |
| Target ignition | 620 |
| Target collapse | 639 |
| Target exhausts finite fuel and becomes charred | 649 |
| Spread ignitions at source buildings 10, 15, 3 | 649,659,678 |
| All four fires have exhausted their fuel | 707 |
| Bounded replay ends | 720 |

The alarm reaches 100 source-bound residents and identifies 15 affected
householders. This does **not** mean 15 physical evacuations. The saved navigation
cursors establish two completed evacuation trips after ignition:

| Resident | Actual departure → certified arrival | Source destination |
| --- | --- | --- |
| Baker | 621 → 621.3406664 | `village-well`, `[12.85801867,1,35.12098818]` |
| East daughter | 622 → 623.5533655 | `proposed-lanes`, `[13.68483993,1,37.32486508]` |

At 625 these two residents are sheltered; 12 other evacuation duties are held for
shelter capacity. By 640 all 15 evacuation duties are held. One further resident
leaves the abstract indoor state at its existing doorway without earning a new
route arrival; that is not counted as a completed evacuation trip.

Both completed evacuees physically occupy the proposed carry corridor. Their
minimum distances are 0.9084298 m and 0.8971251 m, below even the correct mixed
carry/ordinary-body separation 1.4781633 m. The baker occupies the exact qualified
fire-operation stand. These are real stationary bodies, not stale past route
reservations. At 720 the priest additionally starts a conflicting ordinary route;
its current body is 5.92 m away while its reserved future arc intersects the carry
path. No blocker was removed or granted a clearance exception.

The swineherd receives a water duty at 621 but never departs its original home.
The duty remains corridor-held through 649; the target then ceases to burn.
There are **zero water receipts and no responder round trip**. The replay's 1/1
pass establishes a valid finite causal projection, not successful emergency
response. Burn-to-ruin is established in this CPU fixture; rebuilding is not.

## Preserved failed isolated response fixture

A separate, explicitly single-recipient report fixture kept the incident active
and notified only the swineherd. It earned its first physical water receipt at 623
after a long corridor wait, then failed its strict return assertion through720.
That failure is retained. It is not a live raid or finite-fire acceptance test.
Its unaware household blockers differ from the normal full-alarm fixture above.
Neither guard nor child may be sent back into door 54: their original home is
the burning source building 6.

## Cost, checks, and private diagnostic artifacts

The finite causal test took 334.8 s in Node. A 5 s CPU profile (4,401samples) attributes
95.30% inclusive time to exact `groundHeight`,94.48% to Three terrain triangle
intersection. It exposes an acceleration requirement, not a device FPS result.
An exact 2,048-query/result corpus was retained privately for differential tests;
no height approximation or query rounding was used.

Focused shared/paired source fixtures pass 22 tests with one optional actual-source
skip. Enabled Desktop source qualification, tamper/buffer controls and original
100-resident/checkpoint seams pass. Enabled Quest source qualification passes
with zero invented carry/fire fallback. Both app typechecks passed. The separate
single-recipient response opt-in remains a documented failure.

Private artifacts remain in the execution workspace, outside Git:

| Artifact | SHA-256 |
| --- | --- |
| `actual-source-causal-burning-response.json` | `5392dd6b3adfc9b4595ba9b045b26ffa3c05ca9263b07e42d706b7da4476b5fa` |
| `actual-source-causal-burn-blocker-analysis.json` | `48f5096fd0517311aa2e300e096fb677ed36b3f36397be74b19e8b203a82ae57` |
| Failed `actual-source-carry-response.json` | `55f30313c425f99f4ecc67b729962077cf3d6bcf5f7bce2875a881df179cd727` |
| `actual-source-collapse-ground-baseline-samples.json` | `f5cd6ee9c817d23c8d0e50a605b07cd449a40772efc2b9b5bfcb011bbb3f4fbf` |

Reproduce the bounded causal fixture from the repository root with the private
original inputs available:

```sh
CROWNFALL_BUILDING_EMERGENCY_SOURCE_GLB=/workspace/private-assets/crownfall/recovered-2026-11-11/elderbloom-village-desktop-coastal-full-woodland-candidate-v5.glb \
CROWNFALL_BUILDING_EMERGENCY_SITE_JSON=/workspace/private-assets/crownfall/recovered-2026-11-11/ealdholt-population-desktop-fresh-exterior-v4-tall-commuting.json \
CROWNFALL_BUILDING_EMERGENCY_CAUSAL=1 \
CROWNFALL_BUILDING_EMERGENCY_CAUSAL_REPORT=/workspace/scratch/actual-source-causal-burning-response.json \
CROWNFALL_BUILDING_EMERGENCY_CAUSAL_CHECKPOINT_PREFIX=/workspace/scratch/actual-source-causal-burn-checkpoint \
./main-game-vr/node_modules/.bin/tsx --test --test-name-pattern='actual pinned village' \
  'main game/src/legacy/aethelgard/building-emergency-sites.test.ts'
```

Use `CROWNFALL_BUILDING_EMERGENCY_RESPONSE=1` instead of the causal flag to run
the preserved strict isolated round-trip fixture. It is expected to fail with
the unmodified reservation/refuge behavior described above.

## Exact terrain acceleration follow-up

The paired private triangle-index acceleration preserves Three's original ray,
attributes, source frame, material, triangle order and exact query coordinates.
The actual 2,048-query collapse corpus matches every baseline height with
`Object.is`; an unsupported outside query remains `NaN`. The complete 181-row
causal report is byte-identical to the baseline (`5392dd6b…6b5fa`). All six full
checkpoint/save/frame/canonical payloads at 605, 610, 625, 640, 700 and 720 are strictly
equal, including all 100 physical navigation cursors and life/duty/fire state.
The accelerated Node workload took 47.7 s including the differential check,
versus 334.8 s for the baseline. This is not an FPS or hardware result; the
unfinished evacuation capacity and zero-water outcome remain unchanged.

The small opt-in `CROWNFALL_BUILDING_EMERGENCY_GROUND_SAMPLES` accepts the private
baseline query corpus. The verification used separate report and checkpoint
filenames ending in `-accelerated`; original baseline artifacts were retained.
The parity report is `actual-source-terrain-acceleration-causal-parity.json`.

The final enabled Quest smoke passes with its own unchanged source SHA
`71ed6b23e363e26369164aec387d68e6178850a861eadd8d9b5482f1e50f8e67`:
1,397 source instances,37 associations,17 water stations,0 fire stations,4 repair
stations and 0 emergency traversals, with no invented source fallback. It also
retains the original 100-resident/checkpoint seams. This is CPU source
qualification, not XR or physical-device acceptance.
