# Wyrdmark — Orchestrator first-pass handoff (17 November 2026)

## HANDOFF STATE

Repository: `mylife-as-miles/Crownfall`, private. Work branch: `wyrdmark-env`. Last tooling commit before this report: `68704c3`.
The environment's geometry, materials, shaders, bakes, assets, cameras, and judge scores **were not changed** during this pass.
No work was pushed to `main` or `ccr-4d3989a0-txe83y`, and no pull request was opened.

### Read and verified

- Read `ORCHESTRATOR_PROMPT.md`, `shared/story/wyrdmark/layout.ts`, both zone agents' final HANDOFF STATE entries, the cathedral and graveyard round verdicts, and both judge prompts.
- Access to the private branch through the repository connector is working, but a clean clone cannot be acquired in this execution environment. It has no access to a live Wyrdmark server or a real GPU.
- The *recorded*, non-current scores remain cathedral 4.45/10 at night (first full round); graveyard 3.6/10 in daylight (second full round). There is still **no independent full-round judge result for the night graveyard**.
- Prior integrated performance measurements in the handover: about 1.79 M triangles / 253 draws from `int_hero`, 1.53 M / 97 from `ext_hero`, and 620 MB combined texture memory. These were not remeasured.
- Existing judge packs require freshly isolated judges; a judge must never read development notes, mapping files or implementation code.

### Step 0 tooling work committed to wyrdmark-env

1. `docs/story/wyrdmark/tools/shot.mjs` (`684a2ab`): removed previous-machine paths; resolves root dependencies, the capture lock, and default Vite URL by location; added environment-selected Chrome (`WYRDMARK_CHROME` / `CHROME_BIN` / `CHROMIUM_PATH`), optional `WYRDMARK_RENDERER=gpu`, and preserved `--extra gy=...` variants.
2. `docs/story/wyrdmark/tools/judge-pack.mjs` (`89d8a79`): repo-relative judge prompt directory and root Sharp resolution.
3. `docs/story/wyrdmark/tools/graveyard/shot.mjs` (`683fe0a`): delegates to the central capture tool instead of maintaining an out-of-sync duplicate.
4. `docs/story/wyrdmark/tools/graveyard/g3n.sh` (`68704c3`): repo-relative night/day/fog/mass/ground2 batch and an EXIT trap that restores `gi.bin` even after failure.

**Verification level:** each updated file was read back from the branch, and all three JavaScript entrypoints passed a syntax-only parse (module imports removed for the parse). No actual capture, judge pack, TypeScript build, full test suite, native shell syntax check, or GPU performance test was run here. Do not mark them green.

### Exact next steps in an authenticated development host

1. Clone `wyrdmark-env`; install dependencies at repo root, `main game`, and `main-game-vr`. Install Chromium for Playwright if needed. Run the ordinary Vite preview from `main game` and capture `int_hero` and `ext_hero` at 1920x1080, fixed `t=0`, with both zones loaded. Confirm `shot.mjs`, the screenshot JSON, `judge-pack.mjs`, and the judge-only file whitelist all work. Recheck the two connections (`door`, `ext_breach`). Record GPU status and measured frame time; software rendering cannot establish real-GPU budgets.
2. Reproduce `tsc -b` and the seven Wyrdmark tests; then run the full game suites and builds when the environment is ready. If the new scripts fail, fix portability first, without changing art or loosening tests.
3. Graveyard: first judge the existing night state against the day baseline as specified, run the night full round with two fresh judges, then separate A/B tests for fog, `mass`, and `ground2` with matching bakes. Examine fog at `t=0/4/8` from `ext_hero` and `ext_road_low` and exercise `splat()` / `burst()`. Record verdicts verbatim.
4. Cathedral: test the unrendered shifted camera, verify the shift sign and rose placement, then separately fix foreground lighting, board/drop edge, architecture, wet floor reflections, and materials. Each art change needs a controlled A/B; losers are reverted.
5. Shared: KTX2 graveyard texture conversion, per-camera zone culling, connection continuity, physically grounded surface weathering, and a measured three-nanite trial with fallback. No asset generation until separately authorized.

### Open creator decisions (do not assume)

- Keep an actual 8x8 board or find a different way to match the narrower target strip?
- May new props be generated, or use CC0 scans / authored models only? Until approval: **no generation**.
- Confirm full moon, early night, with faint blue afterglow rather than true dusk?
- Is 8/10 the standard for gameplay cameras (the hero cameras stay 9/10)?
- Adopt or drop three-nanite after the measured in-scene trial?
- Which real GPU can be used to measure production performance?

### Guardrails

Use only the creator's approved target/quality images. Keep religious imagery shown in them. Preserve the 8x8 board and current night direction pending confirmation. No character, QTE, combat, cutscene or loading-stage work. No image/3D generation or transfer to generative services without permission; respect the Elderbloom NoAI exclusion. Never claim 9/10 without TWO genuinely fresh judges for EACH hero camera, and never merge or deploy without approval.
