# Graveyard agent: your part of Wyrdmark

Read `BRIEF.md` in this folder first: it is the full brief for the whole environment (targets, quality
bar, photoreal method, assets, judging rules, budgets). Everything in it applies to you except where this
file says otherwise. Judged frames are 1920x1080.

Two agents build Wyrdmark in parallel:
- The **cathedral agent** owns the shared foundation (module, layout contract, shared kit, render
  pipeline, capture tools) and the cathedral INTERIOR.
- **You** own the GRAVEYARD and everything seen from it: terrain, the wet burial road, grave mounds, tomb
  chests, headstones and crosses, the mausoleum with its iron fence, the ruined free-standing arch, walls,
  bare trees, ground cover, leaves, puddles, rubble, fog, the overcast sky, and the cathedral's EXTERIOR
  west front (portal, rose window from outside, towers, spires, flying buttresses, pinnacles) and the
  outside of the breach. Your hero camera is `ext_hero` (target `targets/ext_hero.png`); your gameplay
  cameras are `ext_road_low` and `ext_breach`. `targets/ext_alt_wide.png` is your secondary reference.
  The 9/10 target applies to `ext_hero`.

## Places and files

- Your scratch folder: `/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-graveyard/` (create it). Dev port 5341.
- Your worktree does not exist yet. The cathedral agent is landing the shared foundation ("F0"). When
  `/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/F0_READY.md`
  exists, the lead creates your worktree
  (`/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-graveyard-wt`, branch
  `wyrdmark-graveyard`, from the F0 commit) and resumes you.
- In that worktree you edit ONLY `zones/graveyard/**` (wherever F0 puts the zone folder) and your own tests
  and docs. Never edit shared/foundation files or `zones/cathedral/**`. If you need a shared change (a new
  material hook, a pipeline feature, a layout value), write it in
  `/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/SHARED_REQUESTS.md`
  (dated entry: what, why, proposed API) and tell the lead in your next hand-back; the lead passes it on.
- Your assets go under `…/wyrdmark-env/assets-public/<public path>/graveyard/` (the same shared
  `assets-public` tree, your own subfolder), with your own `provenance.json` and `SOURCES.md` there.
- Use the shared capture tools in `…/wyrdmark-env/tools/` with your port and your output folder. Captures
  run under the shared capture lock.
- The layout contract (world coordinates, where the road meets the west door, the breach, ground levels,
  sun direction) is in F0's shared layout file. Obey it exactly so the two zones line up.

## Phase 0 (now, before F0 exists): prepare, in scratch only

1. Read `BRIEF.md`, the script PDF's exterior scenes (A, B, C, D), look at both exterior targets and the
   quality refs, and read the reference repos the brief lists.
2. Within your first 20 minutes write
   `/tmp/claude-0/-home-user/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/wyrdmark-env/GRAVEYARD_NEEDS.md`:
   what the layout contract must give you, measured from `ext_hero.png` (estimated camera height, lens and
   distance to the façade; the façade's width and height; where the door, the rose window, the breach and
   the retaining wall sit; the road's width and slope; how far the graveyard extends). The cathedral agent
   reads this when fixing the shared layout, so be concrete and brief.
3. Design the graveyard on paper (`DESIGN.md` in your scratch): a plan with coordinates, the list of
   models to build in code and the list to source as CC0 scans, the texture sets, the lighting and fog
   approach for an overcast exterior, how wetness and puddle reflections will be done in real time, how
   the bare trees are made, and the named objects the script needs (grave mound, road, the row of grave
   markers, the nearest tomb, the collapsing arch, the wall section and breach).
4. Start the asset intake: Poly Haven CC0 scans and PBR sets for rocks, boulders, rubble, stone walls,
   paving, mud/wet ground, dead leaves, roots, bark, moss, iron, urns/pots (and any tree or branch scans
   that fit); download, decimate/resize to budget, record provenance.
5. Prototype risky pieces standalone in your scratch if useful (a bare-tree generator, a tombstone and
   cross kit, the wet-ground shader, the façade's tracery), in plain three.js modules you can move into the
   zone folder later. Do not build a second engine: anything shared comes from F0.
6. Hand back to the lead when phase 0 is done or F0 is ready, whichever comes first, with: the needs file,
   the design, the intake list with sizes and licences, and prototype images.

## After F0

Milestone G1: the graveyard blocked out to scale with `ext_hero` matched to its target, first lighting and
fog, and the first full-round scores for `ext_hero`. Then one hand-back per full round, following the
brief's loop and judging rules exactly (every change: before/after from the same camera to a fresh judge
as shuffled X/Y, keep only wins or ties; full rounds: two fresh judges, lower score counts, target 9).
Keep a running `NOTES.md` in your scratch so you can recover after context compaction.
