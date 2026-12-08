# Crownfall UI handoff — 5–6 November 2026

This snapshot preserves the existing Legacy and match-setup work and adds the
opt-in House Ealdholt preview. It is unfinished. The last independent village
visual reviews score the well **7.4/10**, pond **6.8/10**, Riverside **6.2/10**
and overview **6.6/10**. Those reviews cover the clean coastal v5 captures with
restored crowns, balanced banks and local pond HDR. Two later material/haze
experiments scored lower and were reverted. These are not UI acceptance scores or
a 9/10 claim. `5d7035b` is the preceding published baseline; the source iteration
below has separate evidence and remains unfinished. The pre-correction Native
presentation scored **4.8/10**; sky, tilt and focal-area corrections raised the
Native presentation review to **6.6/10** after local solid-material IBL binding;
the subsequent complete-AABB R7 framing review scored **7.1/10**. A regional-water comparison
scored **6.7/10** with the optional distant coast enabled. These scopes are separate.

The 6 November environment studies remain explicit DEV opt-ins. The current-view
pond reflection scored **7.3/10**, against the unchanged 6.8 product baseline;
the later 16-sample, finite-screen GGX correction passed rendering/lifecycle
checks and scored **7.5/10**. The latest shoreline field follows measured
terrain/water contact, rather than the partly covered cap outline. One 87,380-byte
mask serves 11 owned material clones; it adds no geometry or draws. Five whole
plant clumps are selected by the CPU proof, while higher bank roots stay intact.
This is authored damp/shallow appearance, not recovered bathymetry. Actual-source
field preparation took about 764 ms once on this machine, not per frame.
Riverside stays **6.5/10**. The final conforming bank study preserves the accepted
foreground surface beneath woodland and confines relief to its exposed shore
corridor. All 192 actual-model woodland placements match the accepted baseline
within Float32 tolerance. It adds 1,800 bank triangles and 54,000 bytes; the
complete coast/foreground study costs 4,986 added triangles, two added draws and
377,564 owned buffer bytes. Source village, water contacts and scene bounds stay
fixed. The critic accepts the latest correction but finds no score increase:
the flower-lined pond edge, broad flat apron and uniform bank still need a larger
art pass. Do not treat changed-pixel counts as quality gains.
The two latest Desktop captures recorded zero
GL errors through 1,607 and 1,818 observed draws respectively; this is software
rendering evidence, not hardware timing. Forest05 coverage-mip adapters and
preview hooks pass source/CPU review. Their Native comparison is blocked: the
actual Enter VR click timed out after 27 seconds with `outcome_unknown`, then
the managed browser stopped. No new Native image or post-run save-byte check
was obtained. Native's simplified pond also has a 4.27 mm upper-face height range
against the shore qualifier's 0.1 mm tolerance. The optional shore hook reports
unsupported before allocating materials/textures and retains its existing water;
the tolerance and original model were not changed. Native remains **7.1/10**.
Both builds, synchronization, lazy-load
checks and a 15-token configured-private-input scan pass. No 9/10 or physical
Quest acceptance is claimed.

## Work included

- Desktop Classic/Local Duel setup presentation and shared setup definitions.
- Existing Legacy exploration, building-only editor and source-world collection.
- House Ealdholt introduction, unsaved banner customization and village preview
  in Desktop and native Quest UI.
- Shared Overview, Churchyard, Well, Village pond and Riverside inspection choices.
- Photographic soil/rock maps with matched normal/ORM maps, source-vegetation
  restoration tools, source-specific AO/sheen repairs, cloud coverage, pond
  ripples and an outside-only river-valley extension.
- Separate Desktop and Quest renderer adapters, owned-resource cleanup and
  generated native panels. Native staging includes the real river terrain in
  its conservative bounds; it does not move the tracked head.

The current working iteration adds owned neutral daylight material adapters,
whole source-tree woodland instances, supported shore grass/stones, and a
connected sea/inlet/river mesh. It includes a guarded offline pond-bed repair
and exterior-terrain adaptation tool. The latter preserves protected village
surfaces and reprojects only exterior foliage onto its repaired support. Imported
surrounding landforms do not establish canonical geography; reconcile them with
the creator's private map before accepting a candidate.

## Approved direction and limits

My Legacy begins with the inherited House Ealdholt in Aethelgard. Its name stays;
the banner is customizable. The first visit is a short unnamed steward
introduction followed by banner design. The village is fixed. People and
decisions come first; there is no embodied player avatar or farming loop.
Only matches explicitly started for My Legacy may change Ealdholt's standing;
ordinary Classic matches, Local Duel and replay viewing stay separate. The
creator confirmed steward, smith and messenger as the first continuing cast.
Chess determines standing; choices affect people and story. Further cast names,
history and dialogue remain open design work; keep working content replaceable
and do not promote old prototype characters into canon.

The creator has identified a wooded coastal inlet and its inland river on the
private working map. Detailed regional siting remains private. The proposed
outer landscape is a local presentation; its source-model axes do not establish
a compass bearing, exact scale or surveyed map pin. The original village pond
is a separate feature. Do not substitute the older inland siting proposal.

With the local village configured, development Home → My Legacy now opens the
inherited Ealdholt slice without a special URL in both adapters. Explicit
`?ealdholt-house=0`, `?legacy=fresh` and `?legacyPreview=...` retain access to the
preceding Legacy screen/fixtures. The visit-only
`?ealdholt-preview=1` remains zero-write and wins over the inherited flag; explicit
`?ealdholt-house=1` remains supported. The inherited slice consumes a distinct,
Web-Locks-serialized storage slot. An explicit banner confirmation creates the inherited session; earlier
Legacy/estate/experimental slots are never edited or removed. Archival preserves
an exact observed predecessor snapshot, not an atomic backup of any concurrent
original writer. Corrupt/future inherited data is refused without replacement.
Production still uses the predecessor founding flow and private village assets
remain excluded from production builds. Kingdom policy and chess standing are
not connected to this new slice; online unlock criteria remain undecided.
The configured Desktop plain-URL entry passed a real Home-tab → My Legacy click:
inherited intro, no saved session created, model ready, relevant slots byte-exact
and no save writes. The optional screenshot timed out; this is entry/storage
evidence, not a new art capture or Native XR verification.

The replaceable cast currently uses role labels only: steward, smith and
messenger. Each has one recorded decision and a returning greeting. These are
working dialogue, not approved history or a simulated village population. No
NPC models are installed in the village yet. The separately acquired, internally
verified CC0 character sources and private prototype work are outside this slice.

Desktop actual-input evidence: the initial saved flow passes ten checks plus
one separate rejected-lock check. Five later focused checks cover conversation
focus, one verified response, dismissal/Escape, orbit suppression, reload and
landscape readability. Those runs use declared Low/Quest geometry on SwiftShader;
they do not rescore High environment art. The last reviewed UI scores are 7.5/10
and 7.0/10 for conversation presentation before correction; the corrected screen
scores 8.2/10 and 8.0/10 respectively. Recognizable cast presence and continuing
interaction remain the next gaps; these are not full-RPG acceptance scores.

Native saved-route and complete-AABB pose framing are undergoing actual-input
qualification. The accepted r6 comparison uses 74 owned solid clones at local
IBL gain 1 while global IBL/exposure and every water/probe gain remain unchanged;
Home/re-entry and original store preservation pass. It scored 6.6/10. The next
framing retains every solid bound but uses the actual interpolated pose, rather
than a sphere for all possible future rotations. R7 actual-renderer evidence
confirms default depth 3.8m, elevation .494657m and about 1.25m nearest-Z clearance.
Its matched overview scored 7.1/10. That visual acceptance does not establish
physical comfort, performance or passing all later hand-input gates.

## UI ownership

Start with:

- `main game/src/legacy/aethelgard/AethelgardPreview.tsx` and its CSS.
- `scripts/generate-ealdholt-preview-ui.ts` for the native panel.
- `shared/legacy/aethelgard/copy.ts`, `typography.ts` and `village-views.ts`.

Regenerate native UIKitML; do not edit generated files by hand. Coordinate before
editing `village-view.ts` or `preview-experience.ts`, which also own environment
integration. Preserve Home, Play, Back, Pause, Resume, Retry, Exit VR, keyboard
access and controller-free hand operation. Follow all root/scoped instructions.

## Local preview assets

The Elderbloom GLB and its optimized derivatives are private local inputs, not
repository assets. The creator identified Fab as the source; an exact listing
and distribution scope have not been recorded. Supply your own authorized local
copies through a loopback static server, then set
`VITE_ELDERBLOOM_PREVIEW_URL` to its directory URL for each dev process.

Current filenames:

- `elderbloom-village-desktop-coastal-full-woodland-candidate-v5.glb`
- `elderbloom-village-quest-coastal-pond-foliage-candidate-v2-normal16.glb`

The working renderer adds up to 192 Desktop or 76 Native woodland trees in
supported source-belt and near/far-bank locations. Desktop uses the original
complete 9,883-triangle tree rather than the earlier 525-triangle derivative;
it has 1,897,536 potential woodland triangles in three draws and adds about
80 MiB of decoded source maps. Native retains the cheaper exterior prototype.
The Low/Medium/High density helper is integrated in both adapters and preserves
allocated High buffers and bounds. The selected Native foliage candidate adds
source trees, grass and flowers, with 156/310/618 total foliage actors. Its
source-preservation and CPU lifecycle checks pass; actual Native replay remains
required. Crown intake now recognizes all 128 source trees in that candidate.
The ownership repair preserved the woodland matrices byte-for-byte, so it did
not change the baked assembly. Its generated woodland distribution is 58 source,
13 near-bank and 5 far-bank trees. CPU geometry proofs do not establish Core/XR
rendering or device performance.
Its 327,993/368,836/450,541 model triangles exceed the earlier 250k target;
63.43 MiB is an estimated steady allocation with listed runtime resources and
the pond resources, excluding at least 1.5 MiB of temporary filtering and
other renderer/UI/global lighting costs. This is an art-review candidate,
not a Quest performance pass.

For the configured local build, open Home → My Legacy. Use `?ealdholt-preview=1`
for explicit unsaved inspection, or `?ealdholt-house=0` for the preserved old
screen. Production still uses its prior route; the full private village models,
pond HDRs and local configuration are not in GitHub. Source-processing tools are in
`scripts/`; preserve original inputs and use separate output files.

The portable LAAS work currently covers terrain surface blending. The full LAAS
WebGPU renderer, lighting and vegetation pipeline is not integrated. Clouds are
lightweight drifting coverage, without volumetric marching or cloud shadows.
Water has analytic ripples. Optional private, source-hash/lighting-version-matched
HDR captures of each assembled geometry profile now bind only to the pond,
before neutral fill. They include actual local trees and shore, but the current
pond image still lacks sufficiently readable canopy structure. A successful HDR
load is not a visual acceptance. Single-probe parallax, static lighting/clouds
and differences from the Native world lighting remain limitations. Trough,
river, sea and global lighting keep their own bindings.

The public combined estate uses original Crownfall water. The earlier local
Alpine shader adaptation is preserved privately and excluded from publication
pending a recorded redistribution grant. The three MIT source kits remain
attributed; their source directories retain notices. Photographic ground maps
are Poly Haven CC0 and the display font is OFL, with provenance beside the files.

## Verification and remaining work

Run from the root:

```sh
npm run build
npm run check:sync
npm run check:legacy:lazy
npm run test:quest
npm run test:legacy:desktop
npm run test:play
```

Interaction scripts are `main game/scripts/verify-ealdholt-preview.mjs` and
`main-game-vr/scripts/verify-ealdholt-preview.mjs`. Desktop's ten-check actual-input
flow passes source-matched HDR loading, model failure/Retry, banner keyboard
controls, all five views, explicit Resume, Home/Play and exact predecessor-save
preservation. Its large/landscape layouts have no horizontal overflow and at
least 44px targets. That flow used experimental water parameters before their
visual reversion. A later actual-renderer pixel replay passes visible cloud/pond
motion, frozen pause and reduced-motion output on the selected source.

The full Native nine-scope attempt passed eight scopes before a screenshot
command timed out and its browser closed. It remains incomplete. A separate
recovery passed rendering and exact-string predecessor preservation. Later
bounded Native runs verify the corrected sky, miniature tilt and elevated focal
area through active XR and ordinary emulated hand input. Pause/Resume and browser
reduced-motion freeze both clocks; orbit/tilt/zoom keep the sky upright; Home
hides the preview sky and restores the unchanged global environment; real re-entry
and exact predecessor strings pass. All solid geometry remains in the conservative
bounds with at least .75m clearance. The latest unchanged-quality frame is
800×800, Medium Overview, fixed tilt .5, elevation .75m seated, user delta/yaw 0
and zoom 1 at an established 12-degree downward emulated head pose. It is a fresh
visit without a chosen banner, not the failed customized-visit screenshot.

Native shader compile/link logs are empty. Startup texture/deprecation warnings
and navigation-aborted model requests remain recorded; do not call its console
clean. One pre-input CDP timeout required a single same-browser retry. None of
these runs proves physical hand reach, tracking, comfort or headset frame rate.
The independent Native score progressed 4.8→5.8→6.1→6.4→6.6; shaded miniature detail,
text legibility and the bounded setting remain visual gaps. No combined full-suite
or 9/10 acceptance follows from those separate checks.

Standalone Desktop reflection calibration passes six cardinals and
model/camera quarter turns, including the synthetic cube capture, RGBE encoding,
HDR loading and material-binding path. The authoring hook is wired into the
Desktop renderer; real private village HDRs for both geometry profiles are now
baked, finite/varied and source-qualified. Native's actual registered AssetManager
HDR loader also passes eight GPU cardinal/quarter-turn samples using the original
synthetic calibration HDR, with the cached texture preserved and no borrowed
texture disposal. That calibration is separate from actual village appearance.
Reflection and integrated foliage-density helpers have focused CPU tests.
Both application builds pass. The latest full Quest/shared suite passes 674
checks; Desktop Legacy passes 56, followed by focused correction checks. The offline tools pass 7 checks and the private
input guard passes 2. Shared/generated sync and lazy-loading checks pass. The
latest Native placement passes 25 focused geometry/ownership tests and a fresh
Native build; the actual-renderer cloud/pond motion, pause and reduced-motion
pixel replay passes. The new inherited-session contract passes 14 focused tests,
including 187 malformed-array cases, and independent review. Its separate
DEV-only persistence/adapter integration is described above; the production
replacement remains unfinished. The three original-water lighting regressions also
pass with the source-world alias loader. These are not headset evidence.

The first coastal v4 capture failed its console gate because shore-colour GLSL
emitted an integer literal into a float overload. Float formatting and its shader
cache key were corrected, six focused tests pass, and the fresh four-view
`coastal-v4-water-fix` capture passes with zero recorded errors per pose. This
does not itself resolve visual defects. The subsequent Desktop v5 restores the
complete original prototype; a corrected sampler now genuinely attempts both
banks instead of overwriting the far-bank attempts. Later roughness/normal and
coastal-fog experiments were rejected by the critic and reverted. An isolated
DEV-only flat-normal pond control renders without console errors and isolates
the ridging as normal-driven, but scores only 6.6/10 at roughness .24. The same
flat control at .10 reveals more cloudy reflection detail and scores 6.8/10;
neither is selected by gameplay. Reflections still lack grounded canopy shapes.
A separate, off-by-default Desktop distant-coast diagnostic adds two owned meshes
from the actual existing surface boundary. CPU seam, source-conservation and
ownership checks pass. Its first clean render scores 6.3/10: the triangular
cutoff disappears but broad flat terrain and a straight distant band remain.
A refined 1,270-triangle version remains 6.3/10 from the same view: most distant
relief contributes little. The separate regional water gain correction, .16→1,
removes the dark sea band and scores 6.7/10 in that diagnostic context. It is kept
in both adapters; pond/trough fallback and local-probe gains remain separate.
The distant extension itself stays off by default. A lower pond-angle control
was obstructed by the fence and rejected; a nearer-shore optical control remains
diagnostic, with no product camera or surface change.
Do not reuse earlier captures as final evidence.

Configured production builds must also exclude operator-only
`VITE_ELDERBLOOM_*` inputs. A bundle scan caught a local URL in Desktop and a
serialized preview configuration in Native; neither build was published.
The build-only environment scrub now passes its focused tests. Both configured
production builds pass, and scans of their JS, maps and markup find no tested
local URL, selected source hash, lighting revision or extra private-prefix canary.
Local preview inputs remain available during development. Repeat the configured
scan after any final source rebuild; the guard preserves dotenv inputs for serve
and clears private-prefix values only for production builds.

MuTracer was inspected at upstream commit
`97acdc25db7a86c6cd29a8831ab751e60777b6d9`. A private, isolated source-tree smoke
uses explicit authored UV-channel adaptation and raw linear HDR qualification.
The first two attempts failed before renderer initialization because of harness
guards: a required shader module was blocked, then a texture-object count was
confused with glTF reference count. The pinned fixture has 15 texture references
and 18 loaded material roles; those checks are corrected and source preservation
is CPU-qualified. The corrected run timed out at the fixed 180-second result
wait and its stalled browser shutdown required cleanup. It produced no qualified
image, completed sample count, actual backend or timing result. MuTracer is not
integrated into either game renderer. It remains a candidate for offline
reference/baking work; custom shader, environment conversion and immersive stereo
integration remain open. This host result does not establish an upstream defect.

The offline pond-bed repair tool now requires explicit operator-supplied input
and reference SHA-256 values, through its API or `--input-sha256` and
`--reference-sha256`. Private source fingerprints are not embedded in public
source. Exact identity, structural and conservation guards remain enforced.

Remaining visual gaps include ground lighting, canopy density at distant views,
water reflections and integration of the surrounding landscape. No physical
Quest frame rate, tracking quality or comfort has been established.

Local captures, recordings and private inspection data are excluded from Git.
Do not publish private canon or source assets. The creator has authorized this
snapshot push, not a merge, pull request, release or deployment.

Publication checks on `5d7035b` only: both production builds, shared/generated
asset sync and lazy-loading checks pass. Quest/shared tests pass (526), Desktop
Legacy tests pass (22), Play tests pass (5), and offline asset-tool tests pass
(7). Source-world CPU tests and the corrected original-water lighting regression
also pass. These checks do not replace the outstanding runtime/visual checks above.

## 6 November: soundtrack and inherited-interface checkpoint

The creator supplied six MP3s, including Slay the Iron Slave. Both apps now use
the same manifest, original upload bytes, shuffled streaming player and separate
Master/Music/Effects buses. Next track and persistent playback information live
in Audio Settings. A noninteractive Now Playing card announces a genuinely new
audible track; paused or obscured sequences cannot reappear as fresh notices.
See `CROWNFALL_SOUNDTRACK.md` for the asset and control contract.

Both production builds, generated/shared sync (83 identical menu assets), lazy
checks and the configured private-input bundle scan pass. The audio command now
registers all 34 shared and adapter checks. After the hand-selection correction,
the complete registered Quest/shared run passes 698 tests; Desktop Legacy passes
56. These counts overlap the focused audio command and must not be summed into a
distinct-tests total.

Actual Desktop checks cover all six decoded tracks, complete shuffled cycles,
natural ended advancement, Next, five-second cards at desktop and landscape
sizes, mute/volume/effects routing, village navigation and Pause/Resume continuity.
An intentionally missing track produces the expected network error and recovers;
ordinary playback has no recorded browser errors. The headless blank-tab test
did not make `document.hidden` true, so real visibility suspension remains
unexercised. Desktop's scoped soundtrack UI score is 9.0/10, including the calm
village card. This does not change the village, conversation or overall RPG score.

Native has actual active-session evidence of trusted-gesture playback, advancing
media time, decoded and output PCM, one active stream, Next and persistent
title/credit information. Its first screenshot missed the brief card; visibility
metadata before a screenshot is not visual proof. A subsequent capture attempt
stopped before seeking because an app reload had discarded its test observer.
The R6 image visibly contains the Native card after genuine ended advancement.
Independent appearance review scores it 8.6/10, separate from overall Legacy.
Capture began 3.461 seconds after playing and completed at 5.613 seconds, so its
strict five-second capture deadline remains failed despite the visible pixels.
No physical headset readability or full visible-duration pass follows from it.

The fresh test also records the app's intended hand-loss pause during emulator
input setup. Configuring hand inputs after real XR entry and selecting the actual
Resume control restores playback. This is harness setup, not production
auto-resume. Pre-dispatch connection failures and earlier missing observations
remain retained; they must not be presented as passing runs.

The actual fixed-body touch-tray R8 run reached the new confirmation Back target
but did not activate it. Both SDK contact durations exceeded its default 800 ms
click window; the app did not save an entry or change existing Legacy/estate
bytes. The hand-only release policy now applies the existing five-second
deliberate-selection window to both ray and touch pointers through the public SDK
API, retaining same-target and cancellation checks and restoring original options
for other input sources and teardown. Six real SDK pointer tests pass. The
single-button runtime smoke now records real touch pointerdown, pointerup and
click, and Back closes confirmation without saving. Contact lasted 4,565.3 ms;
SDK-reported contact was 4,565.5 ms. Its nominal fixed-body/fixed-gaze command
also produced small uncommanded headset drift (about 1.71 mm and 1.095 degrees),
so the strict exact-pose invariant failed. Functional held-touch success is
separate from that failed gate. All nine near targets remain unqualified for the
unchanged sub-800 ms responsiveness gate; longer functional holds must not be
reported as a responsiveness pass. No physical headset performance, comfort or
tracking claim follows from emulator evidence.

The inherited Aethelgard adapters remain DEV routes. The production founding
route is preserved; the separate inherited save, immutable confirmed banner and
read-only continuing responses are not a finished story campaign. Only matches
explicitly launched for My Legacy should change House Ealdholt's standing; the
new inherited standing-to-chess bridge remains unfinished.

Character work remains private and outside the village runtime. The steward's
Quaternius outfit/head/hair assembly has a reviewed atlas-row correction and
retains its existing talking clip. A single neutral idle from the creator's
100STYLE link has been privately retargeted with CC-BY attribution and CPU pose
checks; visual grounding and runtime loading remain unqualified. Do not publish
private character binaries or describe the village as populated by these previews.

## 6 November: terrain and resident data checkpoint

The configured local Ealdholt route now uses photographic outer-ground colour,
aligned earth/rock PBR layers, protected clearing relief and sparse original
outcrop groups. Woodland is placed on its baseline surface first; its complete
support footprints guard the relief. Margin objects sample the resulting land.
The older opt-in distant-coast study remains separate. Source village geometry,
regional water outlines and existing cameras are preserved.

Both app builds, content sync and lazy-loading checks pass. The terrain tests
cover both adapters, source preservation, support, bounds and ownership. The
actual Desktop Riverside capture has clean shader/GL observations. A later
matched capture raises its critic score from **6.4 to 6.8/10** after the finite
outside land/water continuation fills the missing foreground coverage.
The broad tan ground, sparse understory and weak bank variation remain below
the requested visual target. Do not describe the environment as 9/10.
This is not a strict comparison with the older coast-enabled study. Overview
readback timed out, so there is no new Overview, pond or Native visual score.

The new shared resident registry validates complete identities, households,
reciprocal relationships, routines and decision-memory references. Every role
uses the same capabilities. Its active-visit clock is a presentation helper,
not authority for persistent world time. These modules supply no resident roster,
spawned characters, save migration or finished simulation. Existing Legacy and
inherited saves are unchanged.

A separate versioned event snapshot now retains world time, bounded catch-up and
deferred elapsed time, explicit occurrences and each resident's knowledge. The
household coordinator combines abstract travel, exclusive place use, interrupted
work, completion and report history with generation checks. Continuous stepping
and save/reload catch-up agree in the synthetic household tests. These are shared
domain proofs, not an always-running server, actual village navigation or
rendered activity. The new tests run in `npm run test:legacy`.

The opt-in inherited DEV hosts now connect a separately loaded private household
seed to an origin-local sidecar. Set `VITE_ELDERBLOOM_HOUSEHOLD_FILE` to a JSON
basename inside the operator's existing private preview asset folder. Preview,
unconfirmed entry, absent configuration and production do not load that content.
The streaming loader caps content at 1MiB. The seed is not bundled or committed.
Its registry/model/definition must pass the runtime parser; it is not a scene or
navigation certificate.

The sidecar uses the real browser Web Lock shared with inherited-entry writers,
rechecks entry identity and generation, writes the entire household aggregate
atomically and verifies readback. Invalid, future, changed-content or mismatched
entry data stays untouched. The optional live runtime owns one bounded foreground
timer, stops on hidden/pause/disposal/error, and calculates missed time on return.
The People panel shows a shared **Household prototype** activity counter. Its
existing dialogue cards remain the separate authored dialogue cast. This is a
finite exterior service/standing-meeting experiment, not a complete resident
population, recurring planner, physical workstation or moving character.
An isolated browser check reached Web Locks and shared-module imports, then
the browser denied the private seed fetch with a loopback-network permission
error. Browser CAS/timer/restore checks did not run; do not count them as passed.
No browser permissions or security flags were changed. The ordinary served
Desktop environment capture succeeded separately; it does not establish this
household check or Native behavior.

Paired resident actor owners also exist for an already-loaded template: independent
skeletons and mixers, protected placement roots, borrowed source resources and
cached animated envelopes. They remain unimported by the village. The private
2,985-triangle candidate passes CPU deformation checks; its walking retarget is
not qualified for planted locomotion. Do not describe the village as inhabited
until model, route, action and runtime integration is verified.

The paired actor frame can now accept optional `animationTimeSeconds`. This
sets the exact selected-clip pose independently of frame delta and placement
phase, so a future route can match gait to travelled distance. Pause and reduced
motion ignore phase changes; unsupported motion never applies its requested
phase to a neutral fallback. Both adapters share the contract and its tests.
This supplies pose timing only and does not emit loop events or qualify a walk.
The envelope setup now uses the renderer's skin-bind refresh when a common
mesh/bone parent is animated. A regression checks translation, rotation and
nonuniform scale against actual deformed vertices, preserving borrowed source
geometry and bind data.

The current collaboration split gives Claude environment and character art on
a separate feature branch; Codex retains household simulation, persistence,
navigation and actor integration. Coordinate changes to the two village caller
files before editing them. A character's face, clothing, hair and silhouette
need their own visual review: the current prototype has no facial morphs or
dedicated eye/jaw/eyelid rig. An animated body and a higher triangle count do not
establish facial performance or realistic residents.
The copyable collaboration brief is `docs/CLAUDE_EALDHOLT_PROMPT.txt`.

Selected CC0 3D source assets from Poly Haven's Verdant Trail and Namaqualand have
been downloaded and privately packaged with provenance. They are not integrated
into the village yet. The privately prepared character packages likewise remain
outside the runtime; their CPU geometry/pose checks are not visual or physical
Quest acceptance. Keep all source assets, private canon and local evidence out
of source commits.

A separate Poly Haven CC0 `leafy_grass` tile is now canonical, with actual
untinted RGB, OpenGL normals and packed surface data. The Desktop uses 1k maps,
Native 512px; the Native loader owns configured wrappers and preserves SDK
cached images. The outer valley borrows these maps and has a fallback if the
optional load fails. Their presence is verified in the new Desktop capture,
but the grass/forest floor still reads too tan and flat.

The outside continuation adds 244 triangles/2 draws on Desktop and 256/2 on
Native, using existing land/water materials. Source village buffers, existing
coast/inlet/channel geometry and woodland support remain unchanged. All added
solids participate in Native's complete placement bounds. Actual Native pixels
and headset comfort/performance remain unverified after this bounds change.
The final checks passed both builds, 661 shared/Desktop/Native/offline tests,
content sync, lazy loading and a 249-file production private-input scan.

The private asset prerelease is published at
https://github.com/mylife-as-miles/Crownfall/releases/tag/elderbloom-village-2026-11-06.
All 12 uploaded files were independently downloaded and matched both prepared
SHA-256 hashes and GitHub's reported bytes/digests (237,778,412 bytes total).
The tag targets 7bd201a; the manifest retains the earlier bake provenance. This
verified backup/distribution release is not an unauthenticated game asset CDN.

## Parallel WIP review and r187 investigation — 6 November

Claude's latest reported scope includes customs, feuds, activity performance,
near/far presentation and an asset-candidate manifest on
`ccr-4d3989a0-txe83y`. Read-only reviews cover `ab437eb` and `7b27e12`, without
merging either snapshot. All 62 authored tests in the latter pass together.
The modules remain unwired. `docs/CLAUDE_AETHELGARD_WIP_REVIEW.txt` records the
remaining farming conflict, trusted My Legacy match boundary, unapproved feud
rules, actor playback/fidelity adapters and source-level licence limitations.
It is not a finished two-critic 9/10 loop or an application integration pass.

The private first-resident preparation now includes two exterior WAIT/MEET
stance candidates per geometry profile. Complete idle/walk-envelope clearance
passes along the one-way trimmed routes and at the stances. Desktop's 7.7655 m
route matches the measured flat-floor gait baseline. Native's 8.1745 m route
still requires contact review: its worst sampled sole penetration is 1.122 mm.
These are unsaved preview positions, not registered doors, seats, water points
or completed chore endpoints. No caller, seed, save or old certificate changed;
arrival, transitions, crowds and actual Quest remain unqualified. The private
bundle is pinned to `b9e1044`, the v4 actor, source models and geometry modules.

Official Three r187 meshlet addons were verified and an isolated, pinned
architecture comparison was prepared. CPU meshlet preprocessing succeeds,
but default/high-performance/low-power WebGPU adapter requests all returned
null in the tested stock browser. No actual GPU comparison or speedup exists.
The normal WebXR ArrayCamera path falls back in the official addon; current
Crownfall GLSL repairs also require a separate WebGPU port. Working app engines,
dependencies and the private release remain unchanged. See
`docs/EALDHOLT_R187_MESHLET_REVIEW.txt` for evidence, exact limits and the next
bounded comparison. The last Riverside art score remains 6.8/10.

Verification for this documentation/handoff update: both current Codex app
builds and `npm run check:sync` pass. These current-branch checks are separate
from the 62 authored tests run on Claude's detached `7b27e12` snapshot.

The paired actor owner now supports per-resident
`animationUpdateIntervalSeconds`: omitted/0 evaluates each frame, positive
intervals throttle, and null suspends evaluation. All residents retain placement
and conservative bounds; a deferred activity keeps the last evaluated pose's
envelope until its next evaluation. Logical clip phase continues while skipped,
including the latest explicit route phase, so resuming does not restart a step.
Pause/reduced motion do not accrue their animation delta. Looping pose debt is
bounded; it emits no activity completion events or persistent world-time change.

Two independent critics scored this bounded renderer contract 9/10 with no
blocking findings. The 46 paired actor tests pass, with nine new cadence
regressions per engine. An independent 10,000-frame irregular-delta CPU probe
matched an every-frame control at 1,902 evaluations (maximum coordinate error
2.35e-13). This does not establish GPU savings, smooth visible transitions,
village integration, route qualification or Quest performance. Claude's fidelity
module is not imported, and no residents are placed in either application.
Both app builds, content synchronization and lazy-loading checks pass after
the cadence change. The untouched Native review JPEG remains outside this commit.


## Optional standing resident in the DEV previews — 6 November

This supersedes the earlier statement that neither application imports or places
residents. Both actual village callers now accept one optional, ordinary standing
resident through `VITE_ELDERBLOOM_RESIDENT_PREVIEW`. It is private DEV input,
independent of the household seed and inherited save. Without it, the existing
preview behavior remains unchanged. The user is still an unseen influence, with
no embodied player avatar. No household identity, route, job, chore, family,
standing rule or saved activity is assigned to this visual inspection body.

The shared parser checks both source profiles, exact asset identities and sizes,
usage, source-frame stance and complete idle-envelope provenance. A bounded
transfer verifies SHA-256 and self-contained GLB structure; each parser receives
those same verified bytes. Required declared material textures must decode before
readiness. The actual idle envelope must match the private proof and remain
inside the unchanged source model. The proof hash is provenance, not a live
collision certificate. Native preserves its SDK cache ownership and creates the
actor entity beneath the existing source-model entity, inheriting the miniature
transform once. Desktop attaches after environment collection and disposes its
owned templates; neither path repaints the character as vegetation. Pause,
inactivity and reduced motion do not add unseen presentation-time debt.

The configured actual Desktop Home -> My Legacy -> banner -> village path now
passes with one resident, decoded textures and qualified placed bounds. Home and
re-entry leave exactly one resident. Synthetic predecessor save strings remain
byte-identical in a fresh test browser, and the preview creates no inherited
save. This is synthetic preservation evidence, not a migration of real saves.
The Low/Quest-geometry well capture is genuine product output but does not
clearly frame the actor; it does not establish visual character acceptance.
The initial runner attempt failed only on a wrong Home-button test selector;
the original failed receipt and corrected successful attempt are both private.

Two independent final code reviews score this bounded integration 9.0/10 and
9.2/10, with no blocker for the pinned standing-preview assets. All 70 focused
input, texture, paired actor, Desktop ownership and Native cache/root tests pass.
Both production builds, content synchronization and lazy-loading checks pass.
A valid-format synthetic private input was supplied only to build subprocesses;
all 694 output files were scanned, with zero literal, Base64 or URL-encoded
matches for its marker or full configuration. Private model files, input,
licences, proof coordinates and runtime evidence remain outside source. The
preexisting dirty Native review JPEG remains excluded from this change.

The source-village diagnostic separately confirms textured static placement at
one exterior stance, not the full product lighting or nine-point art acceptance.
Its recorded walk contains only three actual animation frames and is rejected
as continuous-gait evidence. The earlier bilateral walk/contact work remains an
isolated prototype; walking, arrivals and occupational animation are not enabled.
Neutral idle comes from Ian Mason's 100STYLE under CC BY 4.0; the separate walk
and talking sources are Quaternius CC0. The five notices remain with the private
actor package. The prototype lacks facial morphs and a dedicated face rig.

The finite household same-origin browser proof also passed 15 checks: controlled
foreground callbacks, bounded hidden-return catch-up, persistence/reload,
same-generation writer exclusion, stale-entry refusal and released Web Locks.
Its old-save fixtures and elapsed clock are controlled test inputs. It does not
prove a browser-closed server simulation, natural background scheduling, a
complete village day or visual chores. The runner's actual sandbox launch flag
is disclosed in a private addendum; the original receipt is preserved.

Claude's latest read-only reviewed tip is d1d805e. It retains asset vetting and
hands the four logic families back as historical proposals; those modules are
not active features here. The current sourcing files also copy precise private
brief information and need that removed before adoption. See the updated
`docs/CLAUDE_AETHELGARD_WIP_REVIEW.txt`. Claude retains environment/character art;
Codex retains simulation, persistence, navigation and actor integration. No
branch merge, dependency upgrade, release change or deployment occurred. The
last independently reviewed Riverside art score remains 6.8/10.


Native actual-runtime verification now passes the selected entry, banner Back,
and storage scopes in an active IWER immersive session with hand input. Both
templates decode and the one standing resident reports ready with its actor,
Quest-source and proof identities matched. A separate public ECS query finds
exactly one resident entity; the final selected menu interaction still reports
one ready resident. The configured preview remains unsaved and existing test
browser predecessor save bytes remain unchanged. This is a bounded regression,
not the full Native suite or a physical headset/visual performance pass. An
initial CDP attachment timeout is preserved in its failed receipt; the supported
read bridge later attached, and the same affected path passed in a separate
attempt. No browser flags or scene quality were changed to force acceptance.
No new Native screenshot was taken or visually accepted in this pass.


A subsequent actual Desktop High/full-source capture pass also passes resident
readiness and unchanged synthetic predecessor strings. Fresh 600px JPEGs of the
menu, overview, well and churchyard are retained privately. These are normal
product views with the configured one idle resident; they do not clearly frame
that resident for character-art acceptance. The first High capture timed out on
an input acknowledgement after the button had taken effect. A known-bad helper
wait argument in the next attempt was stopped and corrected before accepting
village images. The successful pass waits for the first rendered frame and uses
longer input/capture deadlines, with no renderer, model, camera or quality bypass.
All failed/interrupted evidence remains private. The browser closed cleanly with
zero captured page/console errors; these stills imply no hardware frame rate.

The creator also supplied voyager-so/vork. Its README, animation/limits help and
Preview License were reviewed: a native Rust/Slang Vulkan/Metal renderer for
scene authoring, cinematics and offline lighting/material studies. It imports
glTF and animation; its flocking example is not a household-life system. The
current preview permits own commercial rendering but is source-available rather
than open source. No compatible NVIDIA/Apple GPU is exposed in this workspace;
software rendering is unsupported by its documented limits. Nothing was
installed or benchmarked, and Crownfall's live Three/IWSDK renderer is unchanged.
Sources: https://github.com/voyager-so/vork/blob/main/README.md,
https://github.com/voyager-so/vork/blob/main/docs/help/limits.md,
https://github.com/voyager-so/vork/blob/main/LICENSE.


## Retained daylight and ground-normal correction — 6 November

The actual High/Desktop well baseline was independently scored 6.4 and 6.5/10
against the supplied Elderbloom references. Unit photographic normal strength
alone gave negligible visible benefit. Changing the authored sun direction,
without changing exposure, energy, model, camera or shadow budget, produced a
clearer sunlit courtyard and canopy shadows: the same well-only reviews rose to
7.1 and approximately 7.0/10. Church plaster, timber and doorway detail also
improved. These view scores do not revise the separate 6.8 Riverside baseline
or establish a 9/10 environment. A further coarse soil-filter candidate had no
clear accepted gain; it was reverted, with its private evidence retained.

Both ground adapters now use unit normal magnitude only when an actual
photographic replacement normal exists, preserving source-axis signs. Procedural
and missing-normal fallbacks retain their authored magnitude. Only owned material
clones change; cached/source materials, UVs, images, ground geometry, grass
coverage and roughness remain unchanged. Native final live readback verifies all
four adapted ground materials at unit magnitude, including inherited negative Y
signs. The source textures do not have a gross UV stretch: the measured earth
tile is approximately four metres in both geometry profiles.

Shared source-frame daylight drives Desktop's existing key and matching panorama
hotspot. Native adds one shadow-free directional-light child below its existing
village model entity. Source scale, centring and miniature tilt/yaw/zoom apply
once. No extra hemisphere is added; existing menu key/rim/fill and IBL objects
remain unchanged. The added sun illuminates visible same-layer lit meshes while
the preview is active. Its ancestor visibility excludes it on Home and Play;
this is lifecycle scope, not a per-object lighting mask. Native photometry and
shadow policy remain an adaptation, with no physical Quest acceptance.

Both static local pond HDRs have been newly baked for the retained rig and each
exact target-profile geometry. Their new lighting identity, format, dimensions,
finite varied radiance and unchanged served model hashes pass. Four new HDR/
metadata files have exact HTTP size/SHA readbacks; the ignored private inputs
now select them. Old bakes and every prior model/actor/seed route remain intact.
A frozen renderer-source digest record and publication package remain private.
The baker can now reuse an owned HTTP loopback app origin through
EALDHOLT_POND_PROBE_APP_ORIGIN, retaining its 5173 default. Its browser launch
uses no explicit graphics-backend selection and reports requested arguments
separately from Playwright defaults. These are separate Desktop authoring bakes,
not proof of exact Native-world photometry or real-time reflection updates.

Both production builds, synchronization and lazy-loading checks pass, as do
14 ground/daylight and five baker tests. The production scan covers all 694
files with zero matches across 39 private-input patterns per build. Native actual
IWER hand navigation passes Home/My Legacy, Return to Play and repeated re-entry,
with old save strings unchanged and exactly one model, daylight entity and
resident. The light is visible in the village and hidden on both return paths.
Final public SDK readback verifies the new Quest-sized HDR identity/dimensions
and one ready resident. No new Native image was inspected; the preexisting dirty
review JPEG remains untouched and excluded. No Play/chess code, dependency,
regional geometry, save migration, branch merge or deployment changed.

The next art step needs source-groundcover diagnosis and deliberate ground-edge
coverage, rather than more shader parameter tuning. The actual retained well
already submits 4,096 aggregate groundcover instances. All three genuine grass
maps receive Desktop's default alpha-coverage repair; sampled near-well grass
is not wholly buried. Source grass roots exist in both profiles, with matching
XZ but profile-dependent support heights. There are no complete authored
planting-bed/path masks in the inspected data, and density hulls are not bed
polygons. Private seed pools remain proposals, not placements or clearance.

One unchanged Verdant Trail Grass Medium02 variant A has also been audited as
an optional future model: 714 triangles, one masked double-sided material,
roughly 12 x 15.7 x 12 cm, CC0, olive green with some dry tips. Both profile GLBs
already exist; no download or conversion was needed. Five selected source
assets were found, not the complete collections. This candidate has not passed
isolated contact/alpha review and has not been placed. The population is still
one ordinary standing visual resident; the 16–20-person living cast, family and
routine integration remain unfinished.


Publication follow-up: source commit a981434 is pushed on codex/play-baked-arenas.
The existing private repository was verified private immediately before creation
and upload. A new private prerelease draft, ealdholt-daylight-2026-11-06 (release
ID 437045487), targets that commit. Its eight-file package contains the two new
HDRs, matching metadata, manifest, checksums and usage/install notices. The
upload endpoint returned HTTP 401 Bad credentials; a fresh release inventory
confirms zero uploaded assets and draft=true. No upload was retried, no
credentials or visibility changed, and the draft was not published. The old
asset release remains the usable published release. The new bakes are currently
local private development assets; publication and independent release-download
hash verification remain blocked on an authorized upload route.

The final actual Desktop lakeside capture passes the new 1024x512 probe identity,
one ready standing resident, unchanged synthetic predecessor strings and zero
captured browser errors. A separate critic saw no gross blank, black or missing
surface failure, but assigned no new pond score or reflection-orientation claim.
Native current-phase verification likewise remains scoped to hand navigation,
lifecycle, material/probe diagnostics and unchanged storage, not headset pixels.


## Saved household activity reader — 7 November

Both inherited development adapters now expose a separate, read-only household
activity view from the existing opt-in saved runtime. Desktop presents one
resident with wrapping/scrolling details; Native pages bounded details through
real near-hand targets. Story conversations remain separate. The current three
prototype identities are not a newly completed population, and the one standing
visual actor remains unassociated with their saved activities.

The shared immutable projection reads current recorded endpoints/action phases,
planned routine intervals and actual participant events separately. Witnessing
another resident does not become completed work. Household/family/social facts
come from the current accepted registry. Unsupported or failed runtime phases
hide stale activity. No clock, save schema, seed, story decision, chore executor,
character, geometry or map relationship changes in this slice; preview and
production remain outside the explicit private household opt-in.

Two independent source critics initially scored the slice 8.4 and 8.6/10. Native
selection now follows stable resident identity across registry reorder, and
spatial pages wrap final ASCII glyphs into four bounded lines while retaining
complete source fields. New event details append after identity fields. Bundled
font metrics and geometry checks cover the body, short headings and two-line
role/household box. Both revised source scores are 9.1/10 with no blocking source
findings. These scores do not establish pixels, headset comfort, full daily
village life or improved environment art. The earlier well view remains around
7.0–7.1/10.

Both production builds pass. Synchronization now checks the intentional 155
reader elements and 15 near-hand targets; byte-exact generation and lazy-loading
checks pass. The production privacy scan covers 694 files and 57 expanded
patterns, with no unexpected private-input hits. Two strict expanded matches are
unchanged, already tracked fallback model basenames; the private report keeps
both matches and the stricter result rather than silently suppressing them.
Private configurations and the preexisting dirty Native review JPEG remain
unchanged. No unqualified walking, continuous server, full population, physical
Quest performance, merge or deployment is claimed.


Native actual IWER hand input passes four bounded checkpoints: real banner
confirmation and bound household creation, resident/detail paging matched to
saved records, real-clock progress and pause/Home/re-entry/reload with the same
entry and world epoch. The run records twenty hand interactions with controllers
disconnected. Named UI readback also matches the final saved panel after reload.
The final screenshot command times out after 27 seconds and the managed browser
becomes unavailable; no final Native image or visual acceptance is claimed, and
the original full-run report remains failed. Recovery first exposed that SDK
restart drops the automation opt-in; a second restart restored that already
authorized flag. On the stopped host, the entry and sidecar matched their last
verified SHA-256 digests and passed the binding codec. Conditional cleanup under
the shared lock removed only the three test-created keys, including the exact
predecessor archive copy. Independent after-read verifies every original storage
digest unchanged, no remaining test saves, and the managed runtime is stopped.
No graphics backend, quality, model, scene placement or camera was changed for
capture, and no interaction mutation with unknown outcome was replayed.


Desktop actual saved-app acceptance uses isolated contexts at the real local
app origin, unchanged private seed and real wall clock. The first run passes
confirmation, saved-panel matching, circular paging, focus across foreground
ticks, unchanged story conversation access, and Pause/Resume before a QA helper
incorrectly expects the restored activity view to be closed after Home. The
helper now accepts that legitimate restored state. A focused return/reload run
passes four checkpoints: real confirmation, Home/reload with the same world
epoch, closing the reader to the separate People roster, and four uniquely
occurred finite activities with no invented recurrence. Both contexts preserve
synthetic predecessor bytes; the final run captures zero browser errors and
closes cleanly. Actual tab hiding is unavailable in the first headless context;
the rerun does not exercise it. Real Pause/Home host suspension and unit-level
visibility/cancellation evidence remain distinct from that missing browser case.

The final Desktop High screenshot is retained privately. A single compact
contact sheet comparing the previous village view and current household reader
shows no gross overlap, scene replacement or lost primary navigation. Long
household detail remains in the existing scrollable pane. No Native pixels were
inspected, since its final capture failed. The focused shared/runtime/Native
reading/tray suite totals 27 passing tests. The preexisting dirty Native review
JPEG remains byte-identical and is excluded from this change.
