# Ealdholt burn-to-rebuild visual verification attempt

The exact original Desktop village GLB and population site were replayed with
the public raid, resident, fire, timber and repair owners. The replay passed and
saved seven unmodified world checkpoints at minutes 620, 630, 640, 649, 656,
673 and 852. Each checkpoint passed the ordinary inherited-session, population
and observer-save decoders in a separate QA profile. The compact state and file
hashes are in [source-sequence-summary.json](source-sequence-summary.json).

The stages record burning, a real water response, collapse, extinguishing,
finite timber production and allocation, repair labour, and a sound building.
The checkpoint files and browser profiles remain private under
`/workspace/scratch/ealdholt-visual-rebuild-2026-11-15/` and
`/workspace/private-assets/crownfall/`; original user saves were not modified.

The High75 and Medium50 Mesa software browser sessions did not produce an
accepted village frame. The Medium50 session entered the real My Legacy
village with the correct source and site hashes, but after four minutes still
reported `load=loading`, `modelReady=false`, two canvas frames, and zero
drawn residents; the building-damage renderer had not applied the saved fire
state. The browser session was stopped without taking a screenshot. A CPU
replay and save decoder cannot establish a visible fire, walking workers, a smooth animation, or a
continuous burn-to-rebuilt sequence. No new visual result is claimed here.

The loading gate in `initialWoodlandReadiness()` requires all authored tree
cells and the regional forest to finish their full impostor preparation before
the first complete village draw. At the last Medium50 sample, 19 of 100
authored tree cells were ready; 81 remained pending, and the regional canopy
captures had not completed. This explains the observed loading state, but does
not establish how long the same scene takes on a supported GPU. A revised
handoff needs to keep forest coverage safe while allowing resident and
building frames to publish.

A subsequent Desktop experiment allows first presentation once each tree has
its source and compiled simplified 3D level and the regional forest has its
normal far draws. The remaining atlases continue in the background. With this
change, the same software browser reported a clean first village frame and four
residents submitted, with 81 authored tree cells still preparing. Its overview
reported approximately 16.4 million submitted triangles. The attempt reached
the saved burning state, but the distant overview does not verify visible fire,
resident motion, or the complete rebuilding sequence. It was run before a
follow-up correction preserving per-actor batch preparation; the final code
needs another real-scene capture and performance measurement.

To repeat the isolated capture, use the authenticated local village setup,
set `CROWNFALL_BUILDING_EMERGENCY_VISUAL_SEQUENCE_DIR` to a new private
directory, and run `building-emergency-sites.test.ts` with the pinned original
GLB, site JSON, causal workplace and rebuild flags. The capture switch only
writes genuine replay saves; normal game Resume and a clean rendered frame are
required before accepting any screenshot.
