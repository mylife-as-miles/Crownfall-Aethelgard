# Wyrdmark — Tooling and asset audit, 17 November 2026

**Status: completed static/tooling pass, not a visual judging round.** No Wyrdmark scene or shader changes; no new screenshots or scores; no merging or deployment.

## Repository state

- Branch: `wyrdmark-env`, not `main`.
- Existing judged scores are unchanged: `int_hero` 4.45/10 night, `ext_hero` 3.6/10 daylight. The graveyard night state still needs its first full assessment.
- Neither the full private checkout nor real-GPU rendering is available in the current execution environment. Anonymous GitHub access from the container fails; authenticated source inspection and text edits use the connected GitHub integration.
- The repository's recent GitHub Actions runs on this branch report `startup_failure` with zero jobs; a commit status also reports a blocked Vercel deployment. Neither path can currently substitute for local rendering and tests.

## GitHub-tree asset inventory (actual blob sizes)

| Folder | Stored MB | Selected runtime-shipping MB |
|---|---:|---:|
| Cathedral | 21.259 | 21.259 |
| Graveyard | 239.897 | 42.282 |
| Shared | 71.907 | 28.996 |
| **Total** | **333.062** | **92.536** |

The proposed staged selection excludes 19 unreferenced graveyard texture sets, the extra `graveyard/bake/gi_night.bin` (exact Git blob match to the loaded `gi.bin`), and shared source JPEG copies while preserving the five shared KTX2 sets. Static reference checks found **10 active graveyard sets** and **five active shared KTX2 sets**, with all expected diffuse, normal and ARM/roughness assets present. The projected 72.2% file-size saving is NOT a demonstrated runtime speedup or proof of a finished artifact.

## Work actually committed

- `docs/story/wyrdmark/tools/stage_assets.py`: portable, non-destructive runtime asset audit/staging. Runs read-only unless the operator supplies `--output`, and never edits the original assets. Generates optional JSON inventory; refuses missing referenced textures and nonempty output directories; skips experimental graveyard KTX2 files until they have passed visual review. It deliberately errors if the graveyard runtime changes to KTX2, rather than silently shipping the wrong textures.
- `docs/story/wyrdmark/tools/pack_textures.py`: portable KTX-Software adapter with `--dry-run`, `--only-active`, `--toktx` and atomic file replacement. New KTX2 files are candidates only; original JPEGs are preserved unless `--move-sources` is explicitly chosen AFTER visual approval. Actual graveyard KTX2 conversion has not been executed.
- `docs/story/wyrdmark/tools/fetch_assets.py`: provenance/SOURCES path corrected to real repo asset tree.
- `docs/story/wyrdmark/tools/test_stage_assets.py`: five offline regression tests for runtime selection, no original deletions, missing-file failure, stale output rejection, prepared-KTX2 isolation, and refusal of an unreviewed KTX2 runtime switch.

## Verification

- Five Python staging-tool tests passed in a matching local fixture. The KTX2 packer's dry-run and conversion flow passed a separate fixture with a *mock* toktx binary. Neither constitutes real KTX texture validation.
- GitHub source read-back verified the committed files.
- The complete production checkout, browser captures, full game test suite, both production builds, real GPU timings and separate-context A/B or full-round judges were NOT run. Therefore no new visual change has been accepted.

## Commands for the actual dev host

```bash
# From the full checked-out wyrdmark-env branch:
python3 -m unittest discover -s docs/story/wyrdmark/tools -p 'test_stage_assets.py' -v
python3 docs/story/wyrdmark/tools/stage_assets.py --strict
python3 docs/story/wyrdmark/tools/stage_assets.py --output /tmp/wyrdmark-stage --manifest /tmp/wyrdmark-asset-manifest.json --strict
python3 docs/story/wyrdmark/tools/pack_textures.py graveyard --only-active --dry-run
# Once KTX-Software toktx is installed, preparation only (does not activate the textures):
python3 docs/story/wyrdmark/tools/pack_textures.py graveyard --only-active --toktx /path/to/toktx
```

## Next visual steps

1. Obtain a full authenticated checkout on a host where Chromium can run the game's preview. Reproduce the current 1080p `int_hero` and `ext_hero` views with both zones and fixed clock, plus a screenshot of the connection route. Test the capture and judge-packet tools.
2. First judge current graveyard night vs daylight with the specified blind X/Y A/B, then get TWO fresh full-round judges for the graveyard night hero. Test fog, mass and ground2 individually with their matching bakes.
3. Test the unrendered cathedral camera shift, then foreground lighting and broken board corner, architecture and reflective floor individually (each change needs an independent fresh X/Y judge).
4. Prepare the active graveyard KTX2 textures, switch runtime to use them only in a separately judged variant, and add format-aware staging after that switch wins. Measure GPU texture memory and frame time, not just archive bytes.
5. Preserve the creator's reference imagery, architecture, religious details, actual 8x8 board and current night direction pending creator decisions. Keep environment-only scope and never push or merge to main without permission.
