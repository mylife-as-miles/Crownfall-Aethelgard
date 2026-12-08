# Ealdholt population integration — 8 November 2026

This supersedes the integration status in the unchanged
[Claude handover](../claude-integration/CLAUDE_HANDOFF_2026-11-08.md), not its art limitations.
Files were selectively adopted from `83257189d5d844d5f4a37be538d0a9d894426219`;
the source branch was neither merged nor squashed. All eight actor patches were
applied, followed by integrity, lifetime, motion and presentation fixes.

## Current behavior

- One persistent roster contains 100 residents in 25 households: 96 crowd art
  assignments and the four more detailed smithy household members. The 20 major
  and 80 scheduled labels do not imply that deep character AI is implemented.
- A shared clock advances routine intentions independently of camera visibility.
  It supports bounded elapsed-time catch-up, not a server that remains running
  after the browser closes. Births, deaths, fires, wars and economic consequences
  are not inferred from the passing clock.
- Population saves are isolated by the inherited house entry. Corrupt or
  incompatible saves are held rather than silently replaced. Storage failures
  are explicit; the stale-value guard is not atomic cross-tab coordination.
- Desktop and Native have population presenters. Raw character bytes are checked
  against pinned hashes before use. Missing activity clips, source routes or
  motion qualifications hold the presentation instead of substituting idle work.
- Source-specific navigation, standing positions and sampled body/prop evidence
  come from private configuration. These files and the licensed village GLBs are
  not embedded in the repository. The integration currently uses developer
  configuration; no production asset configuration or deployment was changed.
- Desktop uses the actual view camera. Native uses the actual head/eye frusta,
  with a 12-resident miniature presentation limit. Its physical headset behavior
  and performance have not been measured.
- The existing UI and environment remain in place. Population starts only after
  an inherited entry is confirmed. Pond-probe authoring excludes transient NPCs.

## Captured evidence and checks

[Overview and well screenshots](../evidence/population-2026-11-08/README.md)
were captured through the normal Desktop menu and Views controls. The real scene
registered 100 residents and 25 households, loaded eight crowd models without
asset failures, and rendered four residents in the overview and three at the
well. The inherited session was preserved and no browser errors were recorded.
These are reduced-motion captures, not proof of a fully active population.

`npm run test:characters` passed 231 tests. The focused actor, reduced-motion
paint and Native camera tests passed 81 tests. Both builds, including their
typechecks, and `npm run check:sync` passed. Sync checked 389 byte-identical
Quest asset copies and 127 platform-free shared modules. The final reduced-motion
replan and zero-selection repaint fixes have CPU regression coverage; the
screenshots preceded those two later fixes.

## Remaining work

Only ten current routine intentions had mapped physical placement in the
captured starting period; eight passed presentation gates. The roster is not
100 physically active characters. Additional workplaces, indoor locations,
seating, beds and routes remain to be authored and qualified. The 25 household
assignments do not create 25 distinct buildings or usable interiors.

Workstation footprint and motion qualification remain incomplete. Sampled
envelopes do not establish continuous articulated collision avoidance. Crossfades
are currently disabled in the population callers pending qualification. Failed
prop grounding and oversized tool clips remain held. Original cape deformation,
similar outfits and setup-frame issues are not declared fixed. No new visual
score or physical Quest performance score has been awarded.

The endpoint projection helper is now connected to both presenters. A resident
who has never appeared, or has been out of view for two seconds, may occupy a
separately measured exterior destination even when the incoming route is missing.
This is explicitly an abstract schedule projection, not proof of travel, arrival
or completed work. Visible residents cannot jump to a different destination;
equipment work still needs qualified orientation.

The workspace restart lost the earlier local placement artifacts. A new private
courtyard candidate was measured against the recovered, hash-verified release
models. It qualifies 11 Desktop and six Quest presentation plans at the starting
period; it does not replace complete village navigation or supply missing homes
and workplaces. [The new well capture](../evidence/population-visible-2026-11-08/README.md)
visibly shows residents: 11 models loaded and three drawn. Cloak deformation
remains visible. The final single-view capture passed; this is still not finished
100-resident behavior. Current checks pass: 237 character tests, 24 focused
admission/presentation/Native camera tests, both builds/typechecks and sync.

The new courtyard placement archive remains local under
`/workspace/private-assets/crownfall/population-visible-r2/`. The attempted upload
to the existing private asset release returned HTTP 401 from `uploads.github.com`;
readback found no matching new assets. Code and screenshots are pushed, but do
not assume the new placement inputs are recoverable from that release yet.

Mistreevous, Yuka and XState have been evaluated in scratch code but are not
application dependencies or the current population brain. Recast supplies the
private navigation authoring evidence. The additional A-Life, Agentshire,
Smallville, HTN, GOAP and OpenNPC links were researched, not installed. In
particular, an unbounded synchronous planner must not be placed on the render
thread, and generated dialogue must not directly mutate permanent village facts.
