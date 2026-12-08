# Ealdholt village population: casting, crowd art architecture and presence

*Working placeholder, 7 November 2026, revised 8 November (art fixer, section 14). Claude's character-art branch. Role
labels only; no names, lore or private canon. Nothing here is integrated, spawned or saved. All 96 crowd residents, the six
clip libraries and the seven prop kits are built and published (sections 12 to 14); sections 1 to 11 are the plan the
kit and motion builders followed, with the measured figures corrected where they differ. The data is
`shared/legacy/aethelgard/characters/village-population.ts`; the presence contract is `village-presence.ts` beside it;
the notes for Codex are `docs/legacy/claude-integration/characters/population-README.md`. The smithy household is
documented in `EALDHOLT_HOUSEHOLD_ART.md`.*

## 1. Decision in brief

The creator stopped polishing the one household toward 9/10 (7 November) and asked for the villagers to be duplicated and
varied into an established banner village at AA quality, read mostly from an isometric view.

| Area | Decision | Evidence (section 3) |
| --- | --- | --- |
| Population | Exactly the creator's groups: 45 farmers, artisans and merchants; 20 children and apprentices; 15 guards and military; 12 elders and dependents; 8 leaders, clergy and specialists. 100 residents in 25 households of 3 to 6 | Data and tests |
| Fidelity tiers | 20 `major` (smithy four, all 8 leaders, clergy and specialists, 8 social hubs), 80 `persistent` | Creator model: 15 to 25 deep, 75 to 85 schedule-driven |
| Crowd level | One level per new resident, 3,500 triangles nominal (4,500 max), at most 2 materials (as built: 1 opaque double-sided material, no normal map), one 512 RGBA atlas, no morphs, face by joints; the same file on desktop and Quest | Decimation and texture probes |
| Skeletons | Six body archetypes, each with one shared 64-joint body skeleton; stature differences inside an archetype become a uniform placement scale | Joint-variation measurements |
| Animation | One clip library per archetype (planned 177 clips; published 353 clips with the enter and exit transitions, 8.1 MiB in six files); resident files carry no clips | GLB byte breakdown |
| Variety | Deterministic per-resident MakeHuman macro and face targets, hair, headwear (shape and tone) and natural-dye palettes; kits split into cut variants; families inherit looks; no two crowd residents share a visible signature (as rendered) | Tests, silhouette overlap (section 14) |
| Outfits and props | 24 outfit kits with palette slots and 2 to 5 cut variants for the kits of five or more; 7 shared prop kits (81 props, three with per-hand parts) | Data |
| Smithy four | Unchanged: their LOD0, LOD1 and Quest sets, clips and props stay as published | Household doc |
| Presence | Quest draws 12 by default (8 to 15 allowed), 8 at full rate; desktop isometric draws 40, 16 at full rate; low-rate and posed modes; a resident near and in front is never silently hidden | `village-presence.ts` and tests |
| Simulation | Proposal to Codex: Deep for `major`, Scheduled for presented `persistent`, Far for hidden `persistent` | Integration README |

## 2. Casting summary (working placeholder)

The creator's starting population sums to 100 (the brief's "over 100 residents" headline and its group counts agree at
100). Group by body archetype, and how many residents of each group are `major`:

| Group | Total | Major | Adult man | Adult woman | Adolescent | Child | Elder man | Elder woman |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Farmers, artisans and merchants | 45 | 7 | 19 | 25 | 1 | 0 | 0 | 0 |
| Children and apprentices | 20 | 2 | 0 | 0 | 7 | 13 | 0 | 0 |
| Guards and military | 15 | 2 | 14 | 1 | 0 | 0 | 0 | 0 |
| Elders and dependents | 12 | 1 | 1 | 1 | 0 | 0 | 3 | 7 |
| Leaders, clergy and specialists | 8 | 8 | 6 | 2 | 0 | 0 | 0 | 0 |
| **Total** | **100** | **20** | **40** | **29** | **8** | **13** | **3** | **7** |

How the village is composed: farm and herding households work the strips, pasture and orchard; artisan workshops sit at
home or at shared places (mill, tannery, bakehouse, riverbank); a market trades in the courtyard; guards have families
and most live at home, four guards without a household of their own lodge at a watch house; elders live with kin who
care for them; seven apprentices of 13 to 16 learn a trade, four of them placed with masters outside their birth
household and keeping their kin there; three dependents (a craftsman lamed by a fall, an aunt with failing sight, a daughter recovering from a long
fever) have real work suited to them. The steward, smith and messenger are ordinary villagers with families or authored
circumstances; the steward and messenger keep their compatibility IDs.

| # | Household | Home | Members (group, age; ★ major) |
| --- | --- | --- | --- |
| 1 | Smithy household | `smithy-house` | Village smith (F, 44 ★); Spinner and dyer (F, 38 ★); Household child (C, 10 ★); Household elder (E, 71 ★) |
| 2 | Hall household | `proposed-house-hall` | House steward (L, 51 ★); Hall cook (F, 47 ★); Hall page (C, 13); Elder of the hall (E, 76); Hall groom (F, 33); House messenger (L, 24 ★) |
| 3 | Reeve's farm household | `proposed-home-reeve-farm` | Village reeve (L, 47 ★); Dairy keeper (F, 44); Reeve's elder son (F, 21); Reeve's daughter (C, 9); Reeve's younger son (C, 6) |
| 4 | Church-house household | `proposed-home-church-house` | Parish priest (L, 56 ★); Church-house keeper (F, 51); Church ward (C, 11) |
| 5 | Clerk's household | `proposed-home-clerk` | Parish clerk (L, 36 ★); Weaver of the clerk's house (F, 33); Clerk's daughter (C, 7) |
| 6 | Healer's household | `proposed-home-healer` | Healer and herbalist (L, 50 ★); Thatcher (F, 53); Healer's apprentice (C, 15 ★) |
| 7 | Midwife's household | `proposed-home-midwife` | Midwife (L, 41 ★); Cobbler (F, 44); Cobbler's apprentice (C, 14); Midwife's mother (E, 73) |
| 8 | Mason's household | `proposed-home-mason` | Master mason (L, 46 ★); Baker (F, 41); Mason's apprentice (C, 16) |
| 9 | Guard captain's household | `proposed-home-captain` | Guard captain (G, 44 ★); Brewster and alewife (F, 40 ★); Captain's daughter (C, 10); Retired guard (E, 70) |
| 10 | Serjeant's household | `proposed-home-serjeant` | Guard serjeant (G, 38); Potter (F, 36); Serjeant's son (C, 8) |
| 11 | Gate-ward's household | `proposed-home-gate-ward` | Gate-ward (G, 51 ★); Poultry and egg seller (F, 49); Gate-ward's son (G, 24); Gate-ward's daughter (F, 19) |
| 12 | Spearman's household | `proposed-home-spearman` | Spearman of the watch (G, 29); Field worker (F, 27); Spearman's son (C, 5); Spearman's mother (E, 66) |
| 13 | Archer's household | `proposed-home-archer` | Lookout and archer (G, 31); Rope and net maker (F, 30); Archer's daughter (C, 6); Fletcher (F, 27) |
| 14 | Watch-house lodgers | `proposed-home-watch-house` | Reeve's guard son (G, 22); Spearman from the garrison town (G, 26); Widowed spearman (G, 34); Lookout of the watch (G, 28) |
| 15 | Mill household | `proposed-home-mill` | Miller (F, 48 ★); Flour and meal seller (F, 45); Miller's apprentice (C, 15); Miller's son (G, 23); Miller's mother (E, 77) |
| 16 | Carpenter's household | `proposed-home-carpenter` | Carpenter (F, 39 ★); Basket weaver (F, 37); Carpenter's apprentice (C, 13); Carpenter's lame brother (E, 42) |
| 17 | Master weaver's household | `proposed-home-weaver` | Master weaver (F, 45 ★); Fuller (F, 47); Weaver's apprentice (C, 14); Master weaver's mother (E, 80) |
| 18 | Tanner's household | `proposed-home-tanner` | Tanner (F, 40); Saddler and leatherworker (F, 38); Tanner's son (C, 9); Guard recruit (G, 19) |
| 19 | Cooper's household | `proposed-home-cooper` | Cooper (F, 50); Pedlar and market trader (F, 48); Candle maker (F, 22); Cooper's son (G, 25) |
| 20 | East farm household | `proposed-home-farm-east` | East farm farmer (F, 41); East farm farmer's partner (F, 39); East farm farmhand (F, 17); East farm daughter (C, 6); East farm grandmother (E, 68) |
| 21 | Shepherd's household | `proposed-home-shepherd` | Shepherd (F, 36); Shepherd's partner, a dairy keeper (F, 34); Shepherd's son (C, 10); Shepherd's aunt (E, 58); Shepherd's brother (G, 30) |
| 22 | West farm household | `proposed-home-farm-west` | West farm farmer (F, 45); West farm farmer's partner (F, 43); West farm ox driver (F, 19); West farm son (C, 8) |
| 23 | Orchard household | `proposed-home-orchard` | Orchard keeper and beekeeper (F, 52); Vegetable gardener (F, 50); Convalescent daughter (E, 26); Orchard son (G, 28) |
| 24 | Butcher's household | `proposed-home-butcher` | Butcher (F, 43); Sausage maker and market seller (F, 40); Swineherd (F, 20); Milkmaid (F, 18) |
| 25 | Herdsman's cottage household | `proposed-home-cottage` | Old herdsman (E, 81); Woodcutter (F, 49); Laundress (F, 46) |

Every resident has: an ID (`ealdholt-<role key>`; the smithy four, steward and messenger keep theirs), a unique role
label and purpose, group, age and age band, sex and build, household, home and work place, family ties (340 kin ties,
every one reciprocal with compatible kinds) or an authored circumstance (3 residents), social ties (440, every one
reciprocal; the village forms one connected social graph and every household has ties beyond its walls), a full-day
routine from 22 role templates (household meals list household companions; night-watch spearmen sleep by day), a
fidelity tier, an influence sensitivity (8 persistent, 92 occasional) and an appearance recipe. Places: the eight
household-casting places are reused; 34 more are `proposed-placeholder` with `proposed-` IDs and no implied coordinates.
`EALDHOLT_VILLAGE_POPULATION.registry` passes Codex's `validatePeopleLifeRegistry` unchanged.

## 3. What was measured

All measurements are outside the repository under
`/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/population-evidence/population-architect/`.
Renders are three.js r185 in headless Chromium with SwiftShader on a plain ground plane (no stand-in terrain); they are
not headset, comfort or performance evidence.

**Where the bytes of a resident go** (`glb-breakdown.json`, published Quest files, 5.4k to 5.8k triangles, about
1.0 to 1.2 MiB each): clips 0.16 to 0.18 MiB (8 to 41 KB a clip, about 20 KB on average), morph targets 0.24 to
0.25 MiB, images 0.11 to 0.24 MiB (a 1024 albedo about 100 KB, the strand atlas about 140 KB), geometry 0.28 to
0.32 MiB. So a crowd file without clips and morphs is mostly geometry plus one small atlas, and clips are worth sharing.

**How far a shared skeleton sits from each body** (`joint-variation*.json`, `crowd-resident-residuals.json`: numpy over
the CC0 base mesh and the 64-joint rig's joint definitions, the same rules `scripts/characters/lib/body.py` uses):

* MakeHuman weight and muscle move body joints by at most 0.5 cm (elder man at muscle 0.85: 1.2 cm); face detail targets
  move no body joint. These can vary freely on one skeleton.
* Height and the family mix change stature: a uniform scale about the ground point absorbs them, leaving at most 1.3 cm
  within +-0.1 of the height macro. Age inside an archetype behaves the same way.
* Men and women cannot share a skeleton (4.3 cm after scaling); children of both sexes can (1.3 cm), adolescents of both
  sexes can (1.5 cm at the hips at the sex extremes).
* For the 96 actual crowd residents, the largest body-joint residual (fingers excluded) is 1.61 cm for adult men (mean
  0.90), 2.55 cm for adult women (mean 1.26; the five residents over 2 cm are tall women of 45 to 51, at the head
  joint), 1.61 for adolescents, 1.40 for children, 1.55 for elder men and 1.25 for elder women. Placement scales run
  0.91 to 1.09 for adults, 0.95 to 1.15 for adolescents, 0.73 to 1.23 for children and 0.97 to 1.04 for elders.
  The corner-case spans per archetype are in `POPULATION_ARCHETYPE_SPECS` (section 4).
* Feet stay exactly planted under a shared skeleton and a uniform scale; the residual shows only as a slightly misplaced
  bend at the knee, hip or neck of the skinned mesh.
* MakeHuman's growth model is short for the age (an 8-year-old measures 110 cm at the default height, a 17-year-old woman
  141 cm against 160 cm at 30). The child and adolescent skeletons use height 0.6, and adults under 22 take a macro age of
  22, so the village's children are 90 to 144 cm, adolescents 144 to 172 cm and young adults stand at adult height.

**How many triangles the isometric view needs** (`crowd-probe/`): the published Quest smith (5,815) and spinner (5,430)
decimated to 4.5k, 3.5k and 2.5k with the head protected (decimated about a quarter as hard in the first pass), rendered walking from isometric 12 m and
25 m, at Quest standing distance (2.5 m) and head close-ups (1 m). At 12 m and 25 m all four levels read the same; at
2.5 m 3.5k and 4.5k hold up while 2.5k loses the lips and rounds the arms into polygons; decimated hair cards spike, so
the crowd build keeps or drops whole cards. Uncompressed skinned geometry measured 0.18 MiB at 3.5k and 0.23 MiB at 4.5k.

**How large the atlas needs to be** (`crowd-probe/renders/tex-*.png`): a 512 albedo is indistinguishable from 1024 at
2.5 m and slightly softer in the beard and brows at 1 m; 27 to 28 KB WebP against about 100 KB.

## 4. Crowd art architecture

**One crowd level per new resident.** 3,500 triangles nominal, 4,500 maximum, at least 900 on the head (eyes and lips
keep their loops, as in `lib/lod_head.py`); built purposely at that density (generated garments at crowd resolution, hair
as an opaque mass with whole edge cards), not decimated from a LOD0. The same file serves the desktop isometric view and
Quest (one file, no per-platform copy; the Quest mirror is git-ignored).

**Six archetypes, one shared body skeleton each** (`POPULATION_ARCHETYPE_SPECS`):

| Archetype | Ages | Reference macro (gender, age, muscle, weight, height) | Reference stature | Residents | Measured residual, span all / core; residents core max / mean (cm) | Placement scale, span; residents |
| --- | --- | --- | --- | --- | --- | --- |
| adult-male | 18 to 56 | 1, 34, 0.55, 0.5, 0.5 | 173.5 cm | 39 crowd + smith | 2.85 / 2.58; 1.61 / 0.90 | 0.82 to 1.10; 0.92 to 1.08 |
| adult-female | 17 to 51 | 0, 30, 0.45, 0.5, 0.5 | 159.7 cm | 28 + spinner | 2.96 / 2.87; 2.55 / 1.26 | 0.81 to 1.11; 0.91 to 1.09 |
| adolescent | 12 to 17 | 0.5, 14, 0.45, 0.45, 0.6 | 150.7 cm | 8 | 2.34 / 2.34; 1.61 / 1.31 | 0.84 to 1.20; 0.95 to 1.15 |
| child | 5 to 11 | 0.5, 8, 0.45, 0.45, 0.6 | 119.5 cm | 12 + child | 2.72 / 2.72; 1.40 / 0.94 | 0.70 to 1.36; 0.73 to 1.23 |
| elder-male | 58 to 90 | 1, 70, 0.4, 0.5, 0.45 | 168.2 cm | 3 | 2.45 / 2.34; 1.55 / 1.24 | 0.93 to 1.08; 0.97 to 1.03 |
| elder-female | 58 to 90 | 0, 70, 0.35, 0.5, 0.4 | 151.6 cm | 6 + elder | 2.42 / 2.27; 1.25 / 0.71 | 0.93 to 1.07; 0.97 to 1.04 |

How a crowd resident is built on its archetype: shape the hm08 base mesh with the resident's own macro values and face
targets; measure the best uniform scale `s` of its joints against the archetype reference; scale the shaped mesh by
`1/s` about the ground point so it fits the reference body joints; bind it to the reference skeleton with the base-mesh
weights; place the face joints (jaw, eyes, lids) from the resident's own head, since only the face rig drives them;
record `placementScale = s` and the residual in the resident manifest. At runtime the actor owner's existing
`placement.scale` restores the stature, and every library clip plays exactly.

**Clip libraries per archetype.** `crowd-clips-<archetype>-v1.glb` holds the archetype skeleton (nodes only) and every
clip its residents use: planned as 46 for adult men, 46 for adult women, 29 for adolescents, 18 for children, 19 for each
elder archetype (177 clips, 75 distinct clip IDs, `EALDHOLT_VILLAGE_POPULATION.clipLibraries`); published with every
role loop's enter and exit transitions as 353 clips in 8.1 MiB (`crowd-v1/clips/manifest.json`). Library clips key body-joint
rotations plus the hips translation only, never face joints or other translations, and are pruned like the household
clips (`lib/glb_prune.py`). The caller builds the actor template as `{ scene: resident.scene, animations: library.animations }`,
which the actor owner's `qualifyTracks` accepts unchanged. Per-resident variety: a walk variant (`walk`, `walk_b`, `walk_c`,
`walk_stick`, `walk_crutch`), an idle and a talk variant, and a playback rate of 0.94 to 1.06, all deterministic.

**Face.** No morph targets at the crowd level: blink, gaze and jaw by the seven face joints, calibrated per resident by the
existing `face_rig.calibrate` (the joints-only tier of `face-performance.ts`, already supported by both
`resident-face-rig.ts` adapters). This removes the 3.3 to 3.8 MiB morph texture each Quest household file carries and keeps
the owner's morph rejection irrelevant for crowd files.

**One atlas, one material (as built).** The plan allowed a second, alpha-tested material for hair edges and a 256 normal
map; the published files use neither: one 512 atlas (skin with the face at about four times the cloth density, garments
with the palette and wear baked in, hair masses) under one opaque, double-sided material, no normal map, no ORM.

**Outfit kits and palettes** (`POPULATION_OUTFIT_KITS`, 24 kits): each kit is a recipe of garment layers generated on each
resident's body by the existing garment stage (shells, generated grids such as `capelet`, head-cloths, hoods), with three
palette slots (main, secondary, accent) drawn from 14 natural dyes (undyed cream, grey and brown, walnut, russet, ochre,
weld yellow and green, woad blue and pale, madder red and rose, lichen violet, oak-gall black). Banner colours appear only
as presentation on the kits that name a place for them (guard bands and shield faces, the captain's surcoat, hall sleeve
bands, the steward's mantle edging, the messenger's satchel badge, the archers' hood lining), undyed until the player's
banner is confirmed.

**Props.** `POPULATION_PROPS` (65 props, 62 used; about 13.5k triangles in all) in seven shared kits (`farm`, `craft`, `textile`, `guard`,
`letters-and-care`, `everyday`, `workplace`), one 512 atlas per kit, one GLB per kit. Held props attach to the household
socket convention (`hand_r`, `hand_l`, `hips`, `back`, `shoulder_r`); workplace props are scene props placed once at a
work place. Sources: the verified Poly Haven CC0 assets of the household casting (bucket, basket, bowl, stool, hammer),
household-set originals (mallet, walking stick, whittling knife, kindling bundle) and new originals.

**Variation so nobody is a clone** (in the data, deterministic from the resident ID):

* body: macro muscle from the role (labourers and guards heavier), weight from the frame, height from the height class
  within +-0.1 of the reference, proportions 0.45 to 0.55;
* face: head-region CC0 detail targets drawn from 10 slots (head shape, nose, nose tip, mouth, chin, cheeks, brows, eyes,
  ears, asymmetry), paired targets mirrored with a slight asymmetry, plus age lines from 38 (3 to 14 targets a resident);
* family: founders seed a lineage (family mix, hair colour, eye colour, skin tone shift), siblings without parents in the
  village share it, children take the mean family mix of their in-village parents and one parent's hair and eyes;
* hair, beard, headwear and palette are re-drawn until the combination (kit, three dyes, headwear, hair style and colour,
  facial hair) is unique in the village, and household members wear different main colours where the kit allows;
* motion: walk, idle and talk variants and a playback rate per resident.

**The smithy four stay as built**: their published LOD0, LOD1 and Quest files, clips, morphs and props are unchanged;
in the population they are `existing-set` residents and count toward the presence caps.

## 5. File layout, naming and budgets

```
main game/public/assets/legacy/environment/aethelgard/characters/
  village-smith-v1/  smithy-spinner-v1/  smithy-child-v1/  smithy-elder-v1/      (unchanged)
  crowd-v1/
    manifest.json            index: residents, archetypes, kits, budgets, measured figures per file
    provenance.json          per-file SHA-256, sources, licences, modifications
    SOURCES.md  CC0-1.0.txt  CC-BY-4.0.txt
    clips/crowd-clips-<archetype>-v1.glb          six files, skeleton nodes and clips only
    props/crowd-props-<kit>-v1.glb                seven files, one atlas each
    residents/<resident-id>.glb                   96 files, crowd level, no clips
    residents/<resident-id>.json                  placementScale, residual, face calibration, envelope margin, budgets
```

Names come from the data: `crowdResidentFile(resident)` and `crowdClipLibraryFile(archetype)`.

| Budget | Per crowd resident | Quest: 12 drawn (default cap) / 15 drawn (top of the creator's range) | Desktop isometric: up to 100 drawn (section 15) |
| --- | --- | --- | --- |
| Triangles | 3,500 nominal, 4,500 max, plus about 130 for props | 42k / 52.5k nominal; 67.5k with 15 at the maximum | 350k nominal for 100 (347k measured for 96 with props) |
| Draws | 1 to 2 body + its props (one draw each, about 1.4 on average) | 24 to 36 / 30 to 45 | 96 bodies + 135 props measured for 96 |
| Materials | at most 2, sharing one texture | | |
| Joints | 64 (the household rig) | | |
| Morph targets | 0 | | |
| Textures | 512 RGBA albedo (+ optional 256 normal); about 1.3 to 1.7 MiB decoded with mips | about 16 to 20 MiB / 20 to 25 MiB decoded | about 53 to 67 MiB decoded |
| Mixer updates | full rate, low rate (12 to 15 Hz) or none | 8 full rate, the rest at 15 Hz or posed | 16 full rate, the rest at 12 Hz or posed |
| File | target 0.3 MiB, max 0.45 MiB | | |

Quest's scene budget is at most 120 draws and 250k triangles in view (`CODEX_HANDOFF.md` section 7): 15 crowd residents
at the maximum stay under 30 percent of the triangles and under 40 percent of the draws. The smithy four, when drawn on
Quest, add their published Quest figures (5.4k to 5.8k triangles, 1 to 2 materials, 8.3 MiB of maps and 3.3 to 3.8 MiB of
morph texture each). Decoded sizes are RGBA8-with-mips estimates; KTX2 would cut them roughly four to eight times.

Committed size estimate: 96 residents x about 0.25 MiB (geometry 0.18 to 0.20 MiB measured at 3.5k uncompressed, atlas
about 0.03 MiB, normal and JSON about 0.02 MiB) is about 24 MiB; six libraries x about 20 KB x 177 clips is about
3.5 MiB; seven prop kits about 1.5 MiB; manifests and provenance about 1 MiB. **About 30 MiB in all; target 45 MiB, hard
cap 60 MiB** (`CROWD_LEVEL_BUDGET`), well under the 80 MB limit. Mesh quantisation (KHR_mesh_quantization, gltfpack) would
roughly halve the geometry once a tool dependency is approved.

## 6. Motion list per role group

Sources: captured locomotion from 100STYLE (CC BY 4.0, attribution as in the household doc), retargeted onto each
archetype reference with the household locomotion methods (foot-locked stance windows, synthesised `walk_stop`, exact
joins); everything else original keyframes solved by IK on the reference body with props at their real heights. CMU stays
excluded unless the creator approves its terms. Priority 1 is needed before any resident of the role is shown working;
until a role's loop exists, `household-art-sets.ts`'s rule applies: keep the resident walking between places or out of
view, never idle or talk in place of work.

| Group | Base (every archetype) | Role loops and carries (priority 1 in bold) |
| --- | --- | --- |
| Everyone | **idle**, **idle_b**, **walk**, **walk_b**, **walk_c**, **walk_start**, **walk_stop**, **talk**, talk_b, **look_around** (influence pause), **sit_down**, **sit**, **stand_up** | |
| Farmers and herders | | **work_hoe**, **work_sow**, work_reap, **carry_sack_walk**, **carry_yoke_walk**, **carry_bucket_walk**, **carry_basket_walk**, **work_herd** (leaning on a crook), work_milk, work_churn, work_dig, work_prune, work_scatter_feed, **work_chop_wood**, work_wash_linen |
| Artisans | | **work_saw**, work_plane, **work_weave**, work_card_wool, work_spin_distaff, work_hammer_bench, work_chisel, work_cobble, work_knead, work_oven_peel, **work_stir**, work_throw_pot, work_twist_rope, work_fletch, work_scrape_hide, work_stitch_leather, work_tread_cloth, work_dip_candles, work_tend_mill, work_chop_block, work_bundle_straw, work_weave_basket, carry_bundle_walk |
| Merchants | | **work_sell** (offer, haggle, hand over at the trestle), **carry_basket_walk**, carry_bundle_walk |
| Guards and military | | **guard_stand_watch** (spear grounded), **guard_patrol_walk** (spear on the shoulder over the walk), **guard_lookout** (scanning, bow held long), guard_challenge (a raised hand at the approach) |
| Children | **run** | **play_chase**, play_toss, **fetch_carry**, crouch_gather |
| Apprentices | | the master's loop at apprentice scale: **work_saw**, **work_weave**, work_card_wool, work_cobble, work_chisel, **work_grind_herbs**, work_write, **carry_sack_walk**, **work_sweep** |
| Elders and dependents | **walk_stick**, **idle_stick** (elders) | work_shell_peas, work_whittle, work_card_wool, work_spin_distaff, work_mend_seated, **walk_crutch** |
| Leaders, clergy and specialists | | **work_address** (a leader addressing people), **work_pray**, **work_read**, work_write, work_tally, **work_grind_herbs** (healer), work_gather_herbs, work_chisel (mason) |

Each clip lives once per archetype that uses it (the libraries in section 4). Seated loops need a seat prop placed at the
work place; workplace props (loom, wheel, trestle, sawhorse, block, beam, tubs) are placed once and stay, as for the
household.

## 7. Presence and fidelity

`selectVillagePresence(viewer, requests, caps)` (pure, deterministic, order-independent) returns, per resident, a mode
(`animated`, `low-rate`, `posed`, `hidden`), an update rate and a staggering phase, a reason, a `keepLoaded` flag and
whether it was drawn past the cap. Rules, in order: not presentable (indoors, asleep, away on the road) is hidden; engaged
(in conversation with or framed by the viewer) is always drawn and animated; near and in front (Quest 6 m within 75
degrees; desktop 12 m inside the caller's frustum test) is always drawn and animated, even past the cap, and then listed
in `overCapacity`, never silently hidden; beyond the draw distance (Quest 30 m in, 34 m out; desktop 160 m in, 175 m
out) is hidden; the rest are ranked by engagement, interaction, major tier, view direction, distance and a bonus for
being drawn already, and fill the cap. Among the drawn, projected height decides full rate (Quest 160 px in, 140 px
out; desktop 90 px in, 80 px out) within the full-rate cap; a travelling resident is never posed (it would slide); a
small stationary one may be posed. Caps: Quest 12 drawn (validated to stay within the creator's 8 to 15), 8 full rate,
15 Hz low rate, an omnidirectional 6 m near ring (section 15); desktop isometric 100 drawn (every presentable resident in
the frustum; it was 40), 16 full rate, 12 Hz. Desktop cameras look steeply down, so the caller passes
its own frustum result (`inFrustum`) instead of the horizontal cone. `estimatedStatureMetres` gives the projected-size
height from the archetype (within 5 percent of the measured MakeHuman statures).

Simulation tiers are Codex's to implement; the proposal (Deep for `major`, Scheduled for presented `persistent`, Far
for hidden `persistent`, promotion by presentation only) and the owner-side wiring are in
`docs/legacy/claude-integration/characters/population-README.md`. No change to `resident-actors.ts` is needed for
presence or for shared clip libraries.

## 8. Build plan in batches

Disk is tight (about 11 GB free for everything on 7 November). A household build directory with `.blend` checkpoints is
140 to 165 MB; a crowd build should be much smaller (no 2048 LOD0 maps, no LOD1 or Quest stages), but measure it in batch
0. Rules for every batch: `df -h` before starting and stop below 3 GB free; at most two builds in parallel (4 cores,
15 GB RAM) and at most four build directories on disk; after a resident is exported, checked and rendered, delete its
`work/*.blend*`, keep the GLB, the JSON report and the evidence; publish a batch only after its gates pass.

| Batch | Residents | New clips (by archetype) | Notes |
| --- | --- | --- | --- |
| 0. Foundations | pilot of 6: village reeve (adult man), brewster (adult woman), weaver's apprentice (adolescent), reeve's daughter (child), retired guard (elder man), master weaver's mother (elder woman) | the base set for all six archetypes | Crowd path in `scripts/characters` (`--level crowd`): archetype reference skeletons, shape fit with `placementScale`, kit garments at crowd resolution, hair mass plus edge cards, direct 512 bake, crowd export without clips, joints-only face calibration, per-resident JSON. Library export (skeleton nodes, body rotations and hips translation, pruning, manifest with stride, speed and envelopes). Measure build time and disk per resident. Review and fix before anything else. |
| 1. Leaders, clergy and the hall | steward, messenger, priest, clerk, healer, midwife, mason; hall cook, groom, page, elder of the hall; church keeper and ward | work_address, work_pray, work_read, work_write, work_tally, work_grind_herbs, work_gather_herbs, work_chisel, work_stir, work_knead, work_sweep | All major characters except the guards and hubs |
| 2. Guards | 15 guards and the guard prop kit | guard_stand_watch, guard_patrol_walk, guard_lookout, guard_challenge, carry_bundle_walk | Variety check across helmets, gambesons, beards and builds |
| 3. Farms and herding | reeve's farm, east and west farms, shepherd, orchard, butcher and cottage households (about 22) | work_hoe, work_sow, work_reap, carry_sack_walk, carry_yoke_walk, carry_bucket_walk, carry_basket_walk, work_herd, work_milk, work_churn, work_dig, work_prune, work_chop_wood, work_wash_linen, work_scatter_feed | Farm prop kit |
| 4. Artisans and market | mill, carpenter, weaver, tanner, cooper, cobbler, baker, potter, netmaker, fletcher, sellers (about 22) | the artisan and merchant loops of section 6 | Workplace prop kit |
| 5. Children, apprentices, elders and dependents | the remaining children, apprentices, elders and dependents (about 20) | run, play_chase, play_toss, fetch_carry, crouch_gather, the apprentice loops, the seated elder loops, walk_crutch | Child and elder libraries complete |

Each batch also republishes the population manifest and provenance and reruns the population, presence and asset tests.

## 9. Evidence plan and gates

Per batch, outside the repository under `population-evidence/<batch>/`, rendered from the published files on a neutral
plain ground plane (no stand-in terrain, village or scene geometry):

* lineups of every new resident from the isometric camera at 12 m and 25 m (village light) and at Quest standing distance
  (2.5 m: front, three-quarter, back);
* each household together at 12 m, and the same role side by side (for example all spearmen) to judge clone risk;
* silhouette sheets at 25 m with pairwise overlap of alpha silhouettes inside each household and each role, flagged above
  0.9;
* a strip of every new clip on one resident per archetype and on the smallest and largest placement scale of that
  archetype, with planted-foot markers, contact and slide figures and the loop seam (the household methods);
* the joints-only eye-closure gate (`review/eye-closure.mjs`) on every crowd file;
* bend checks (look_around, sit_down) for the five residents whose residual exceeds 2 cm;
* measured budgets from the published files (triangles, materials, joints, morphs, clips, image sizes, file sizes).

Gates for a crowd file: at most 4,500 triangles and 2 materials; 64 joints whose body joints match the archetype
skeleton exactly; no morphs and no clips; a 512 atlas; at most 0.45 MiB; blink closes on the joints-only path (at most
1 percent of the eyeball visible); placement scale inside the archetype's measured range; the visible signature unique;
renders looked at and the visible defects fixed or listed. Software renders are never headset or performance evidence;
Quest comfort, tracking and frame rate need a physical device.

## 10. Open decisions and risks

* **Composition** (creator): 14 men and 1 woman among the guards; dependents are infirm adults and elders, with no infants
  or toddlers (a carried infant could be a prop of a parent rather than a resident); the 20 major characters; every label,
  tie and routine is replaceable.
* **Places** (creator and Codex): the 34 proposed places need mapping to Elderbloom anchors, renaming or merging.
* **Adult women of 45 to 51 who are tall** reach a 2.4 to 2.6 cm head-joint residual on the shared skeleton. Accept at AA
  quality (planned), or add a seventh archetype for mature women if the bend checks show it.
* **Children's stature**: MakeHuman's growth model is short; the higher child and adolescent references are a judgement to
  confirm in the pilot renders.
* **Texture size for major crowd residents**: 512 everywhere is planned; a 1024 atlas for majors on desktop would add about
  0.07 MiB per file and 4 MiB decoded each.
* **KTX2 and mesh quantisation** need the creator's tool and transcoder decisions; the estimates above assume neither.
* **Work-motion quality**: 64 original keyframed clips (11 more come from 100STYLE) are a large motion job; the priority-1 set comes first and
  roles without their loop stay walking between places.
* **Not measured yet**: crowd build time and disk per resident, actor setup cost per crowd resident, real crowd file sizes,
  any Quest or desktop runtime figure. The presence caps and decision rate are starting points for device profiling.

## 11. Attribution

Unchanged from the household doc: MakeHuman data, face packs and Poly Haven assets are CC0 (credited as a courtesy);
100STYLE is CC BY 4.0 and its attribution goes into every library provenance file that uses it: "100STYLE dataset by Ian
Mason, Sebastian Starke and Taku Komura (2022), CC BY 4.0, doi:10.1145/3522618. Retargeted and trimmed." No Fab, Mixamo,
MetaHuman, SMPL or unclear-terms asset is used.

## 12. Crowd kit: what is built (kit builder, 7 November)

*Working placeholder. Measured from the published files; renders are three.js r185 in headless Chromium with SwiftShader
on a plain ground plane (no stand-in terrain), not headset, comfort or performance evidence. Evidence:
`population-evidence/crowd-kit/` in the scratchpad.*

**Pipeline.** `scripts/characters/crowd_recipes.ts` turns every crowd appearance recipe into a build recipe (96 files,
deterministic, refused by the build if the archetype reference differs from `lib/crowd_skeleton.py`);
`scripts/characters/crowd_build.py` builds residents (and, with `--props`, the seven prop kits);
`scripts/characters/crowd_publish.py` gates and publishes them into `crowd-v1/` with per-file SHA-256 provenance;
`scripts/characters/crowd-assets.test.ts` checks the published files against provenance, the budget and the population.
Modules and commands are in `scripts/characters/README.md` (section "Crowd level").

**Published sample (14 residents, every archetype and every group).** Village reeve (adult man, leader), east farm
farmer (adult man, hooded cape), spearman from the garrison town (gambeson, kettle helmet), guard captain (mail and
surcoat, nasal helmet, full beard), parish priest (cassock, hooded cape, tonsure), brewster (gown, veil and wimple),
pedlar (market gown, kerchief), lookout (the woman archer, padded coif), weaver's apprentice (adolescent, apron,
head-cloth), reeve's daughter (child dress, ribbon), spearman's son (child, smallest placement scale 0.736), retired
guard (elder man, cloak, full beard), master weaver's mother (elder woman, shawl, veil and wimple) and the lame
craftsman (dependent, leather apron).

| Measure (published files) | Budget | Measured |
| --- | --- | --- |
| Triangles per resident | 3,500 nominal, 4,500 max | 3,454 to 3,498 |
| Head triangles | at least 900 | 902 to 987 |
| Materials / meshes / joints / morphs / clips | at most 2 / - / 64 / 0 / 0 | 1 (double-sided) / 1 / 64 / 0 / 0 |
| Atlas | one 512 RGBA | one 512 WebP, 22 to 45 KB; about 1.33 MiB decoded with mips |
| File | target 0.3 MiB, max 0.45 MiB | 218 to 256 KB (0.21 to 0.25 MiB) |
| Blink on the joints-only path | at most 1 percent of the eyeball visible | 0 percent (face_rig ray test, both eyes, every resident) |
| Placement scale | inside the archetype range | 0.736 to 1.085, all inside |
| Body-joint residual (fingers excluded) | | 0.27 to 2.29 cm |
| Build | | 6.8 to 9.4 s per resident, 113 s for 14 in one process; about 0.7 MB on disk per resident without `--keep-blend` |
| Prop kits | 65 props in 7 kits | 7 GLBs, 501 KB, 6,142 triangles; awl, pebbles, keys and tally sticks 25 to 60 percent over their small budgets |
| crowd-v1 so far | target 45 MiB, hard cap 60 MiB | 4.0 MiB (14 residents, props, manifests); about 25 MiB projected for 96 residents and the props, before the clip libraries |

Quest at 12 drawn: about 42k triangles and 12 resident draws plus held props (one material each), about 16 MiB of
decoded atlases; at 15 drawn, about 52k triangles. These are file figures, not runtime measurements.

**What the renders showed and what was fixed.** Skin pushing through the shells built on the flattened garment proxy
(bust membrane lowered, shells pushed outside the real body, torso, upper arms and clothed legs always removed); inner
layers poking through after decimation (piece-aware culling, layers restacked); the empty atlas background bleeding into
residents at distance (gutters filled from the nearest islands); the Poly Haven wicker basket, modelled strand by strand,
falling into wires at a crowd budget (a solid original basket now carries its CC0 albedo); thin beard shells breaking
into patches (short beards and moustaches painted, full beards keep their own share); the ribbon reading as a halo
(painted band); twin braids through head-cloths (tucked); floating helmets; a NaN frame in the hair stage once the legs'
skin was gone.

**Open (art).** Knee-length tunic skirts let the hose show through in a wide sideways stride (long skirts are clean);
the captain's gambeson shows through the mail at the shoulder when the arm comes down; felt caps and hoods have jagged
rims; full beards are blocky; shawls and capelets are stiff and boxy; the faces read as AA only (glassy eyes, flat
mouths) at Quest standing distance. All residents were judged in the rest pose and a hand-set test pose: grounded motion,
foot contact and garment behaviour in real clips need the motion builder's libraries. 82 crowd residents remained to be
built (about 13 minutes in one process); all 96 are now built and published (section 13).

## 13. The full population: built, published and reviewed (population generator, 7 November)

*Working placeholder. Measured from the published files; renders are three.js r185 in headless Chromium with SwiftShader
on a plain ground plane (no stand-in terrain or village), not headset, comfort or performance evidence. Evidence:
`population-evidence/population-generator/` in the scratchpad. Integration notes: `population-art-README.md`.*

**All 100 residents are drawable.** The 96 crowd residents are built by the crowd kit in one process
(13 minutes, 7.2 to 10.0 s each, about 0.64 MB of build output each, no `.blend` kept) and
published in `crowd-v1/residents/`; the four smithy residents keep their household sets. Every crowd resident is bound to
its archetype clip library (resident JSON `clipLibrary`; the registry and its test check that every clip the resident
names is in the library and that every node the library animates is a joint of the resident).

| Measure (published files) | Budget | Measured, 96 crowd residents |
| --- | --- | --- |
| Triangles per resident | 3,500 nominal, 4,500 max | 3,207 to 3,502 (mean 3,438) |
| Head triangles | at least 900 | 900 to 1,040 |
| Materials / meshes / joints / morphs / clips | at most 2 / - / 64 / 0 / 0 | 1 / 1 / 64 / 0 / 0 |
| Atlas | one 512 RGBA | one 512 WebP, 23 to 49 KB |
| File | target 0.3 MiB, max 0.45 MiB | 219 to 260 KB; 22.17 MiB for all 96 |
| Blink on the joints-only path | at most 1 percent of the eyeball visible | 0 percent on 91 residents, 0.4 on 2, 1.6 to 3.5 on 3 (see Open); face_rig ray test |
| Placement scale | inside the archetype range | 0.736 to 1.224, all inside |
| Body-joint residual (fingers excluded) | | 0.25 to 2.52 cm |
| Shoe sole at rest | on the ground | 0 mm (was 0.6 to 9.7 mm before `ground_soles`) |
| Build gates | all | all 96 pass (the blink gate is not part of the build gates) |

**Committed size.** `crowd-v1/` is 32.29 MiB: residents 22.48 MiB (GLB and JSON), clip libraries
8.20 MiB, prop kits 0.51 MiB, manifests and provenance the rest (target 45 MiB, hard cap 60 MiB, creator
limit 80 MB). With the four household sets (29.66 MiB) the whole population is 61.9 MiB.

**Quest and isometric budgets from the files.** The 13 residents of the Quest-like scene carry 44,608 resident and 1,280 prop triangles in
13 resident draws plus at most 12 prop draws (one material per kit); at 15 drawn the crowd maximum is 52.5k
nominal and 67.5k at the per-resident maximum, inside the 250k scene budget. The 40 drawn on desktop isometric are about
140k triangles. File figures, not runtime measurements.

**What the review found and fixed** (close-ups at Quest distance, every household at 12 m, line-ups per group, role
poses, long-garment walks and six frames of every role loop):

* shoes hovering 0.6 to 9.7 mm (soles laid on the ground, `crowd_lod.ground_soles`);
* flour, stain and soot marks painted as hard 10 to 15 cm blotches over whole garments and headwear, reading as
  camouflage (now fine, soft-edged, in the working zone only, flour on the front only);
* hair masses and braids under coifs, hoods, head-cloths and veils coming through as blotches and a dark stripe down
  the veil (no hair under full covers; hoods keep their own 380-triangle share, since they collapsed into a spike once
  nothing was under them); the messenger's hood was never built with a cloak (a hood now goes with any cape);
* the kettle-helmet brim crossing the eyes (now level at the brow, the dome below it cut away);
* a child's loose hair spread over the shoulders like a stiff cape (narrower sheet down the back);
* elder women's shawls reading as white bibs (pointed at the back, longer open front ends, in the accent dye);
* cloaks and long mantles flaring into bells (flare 0.12 to 0.07 and 0.1 to 0.06);
* pale mail (a darker `mail` slot);
* in the stooping and reaching loops (hoe, reap, dig, herd, chop, sweep): hose through short skirts, tunics through
  shoulder capes, gowns and aprons through each other, the gambeson through the mail (hidden layers removed with a
  margin at the cover's edge, the hose only on the front and sides; aprons weighted from the gown beneath; weighting
  capes from the tunic was tried and dropped, since it let the tunic through the cape's back hem at rest);
* every resident of a kit sharing one cut (a deterministic per-resident cut now varies hem, ease, sleeves and flare).

**Worn props.** The registry gives each prop worn at the belt or on the back a rest attachment measured from the
resident's own mesh, so shields, swords, quivers, keys, satchels, seed bags and sickles show while residents idle, talk
and walk (renders: line-ups, households, Quest scene). Held and workplace props come from the clip library manifest.

**Silhouette clone risk** (white-on-black masks, rest pose, front and isometric, worn props included): inside households
151 pairs, median overlap 0.70, 4 over 0.9; inside one outfit kit 282 pairs, median
0.87, 102 over 0.9. Residents of one kit in the rest pose share a silhouette almost exactly (shared
skeleton per archetype, same garment kit); what separates them is colour (unique dye combination), headwear, hair,
beard, props, stature and, in motion, the walk, idle and talk variants, playback rate and role loop. A stronger
silhouette spread would need new kit variants (cut styles, layer options), a creator decision.

**Open (art).** Three residents keep 1.6 to 3.5 percent of one eyeball visible at an inner corner when the lids close
(tanner, cooper's son, orchard son; the same before this work; above the 1 percent target of section 9); faces read
as AA only at Quest standing distance; shoulder capes still crease at the shoulder in the
hoe and chop loops (sleeves kept under them); seated long gowns crumple over the stool; full beards are blocky; felt-cap
and hood rims are jagged; the `washing-board` workplace prop reads as a block; seven kit props were not reconciled with
their loops and the play_toss pebbles had no grip (all reconciled since: section 15). Envelope margins were rest-pose
estimates (the motion publisher now computes and gates per-clip envelopes: section 15).

## 14. Art fixer round 1: cuts, headwear, clipping and props (8 November)

*Working placeholder. Answers the art findings of the first independent review (visual and engineering critics, 7
November). Measured from the published files; renders are three.js in headless Chromium with SwiftShader on a plain
ground plane (no stand-in terrain), not headset, comfort or performance evidence. Evidence: `population-evidence/revise-r1-art/`
in the scratchpad (matched before and after views; the critics' own renders of the previous files are the other "before").*

**Cut variants instead of recolours.** Residents who shared a kit shared one silhouette and differed only in dye (same-kit
silhouette overlap median 0.87, 102 of 282 pairs over 0.9). Every kit of five or more residents now has three to five
cuts (`POPULATION_OUTFIT_KITS[].cuts`, built by `crowd_outfits.CUTS`): guards in a thigh, below-knee or hip-length
gambeson, a gambeson under a shoulder cape, a gambeson under a mail shirt (three guards) or a sleeveless leather jack over
a long-sleeved tunic; farm women in a long gown with a long apron, a kirtle kilted up in front over the shift (bunched at
the hips), a shoulder shawl, or a flared sleeveless overgown; workshop women and men, market women, children, elders and
apprentices likewise (bib or half aprons, long or short tunics, jerkins, overgowns, mantles, cloaks, shoulder capes). The
resolver spreads each kit's residents over its cuts and keeps household members and residents of one role apart; the
cut is in the visible signature, which now counts what renders (the headwear's shape and colour as built, hair only where
no full cover hides it). Stature is spread over each kit too (the height class is balanced by kit, cut, role and household,
plus or minus 0.085 of the height macro), and five residents are stout (MakeHuman weight about 0.8: the hall cook, miller,
butcher, cooper and east farm grandmother). The healer (dark sleeveless overgown, shawl, herb satchel, head-cloth) and the
midwife (hooded mantle to the knee) no longer share a look.

**Headwear and hair from above.** Head-cloths, veils and coifs were always one fixed linen and ~30 residents showed the
same white dome from the isometric camera. Linen headwear now takes one of four tones (bleached, unbleached, greyed,
yellowed) or, for head-cloths and coifs, the kit's accent dye; felt caps take the main or secondary dye and never a colour
near the wearer's hair; every piece is coloured by the slot `headwear` from the recipe. Shapes that read from above:
knotted head-cloth with tails, lappets, a rolled band, a chin-tied coif, a veil laid over the crown, a hood with a
liripipe, a felt cap with a rolled brim or a peak, a kerchief with nape tails, wide or narrow straw hats. Short hair has 1
to 3 cm of volume with a crown lift and, for tousled styles, a fringe; under caps, kerchiefs, hats and helmets the hair
lies flat (its volume pushed through the felt as a grey or brown mass in the first test) and shows below the rim.

**Veil and wimple fixed, with a gate.** The basket weaver's and the spearman's mother's wimple shell had non-manifold
edges, and the collapse decimation caved its crown in below the scalp (they read as bald). Headwear shells are now cleaned
of non-manifold faces before decimation, decimated with their rims kept, stripped of loose shards, and checked by the build
gate `headwearCovers` (`crowd_lod.headwear_gate`): under every full cover at least 95 percent of the scalp seen from above
and from four isometric directions must be covered, and no headwear shell may leave shard islands or stray faces. The gate
caught every wimple at about 160 faces (0.66 to 0.94 covered) and the retry at about 340 faces passes with full cover; all
43 full-cover residents pass (lowest 0.998).

**Clipping.** Garment and headwear decimation keeps every boundary loop (`crowd_lod.decimate_protected`; the plain collapse
notched hems into dark triangles and cut teeth into cap and helmet rims); small pieces such as belts stay whole. The gown or
overgown under an apron, the tunic under a jerkin or overgown, the under-tunic under a jacket and the mail under a cape are
removed with a margin band at the cover's side edges (faces reaching below an apron's hem stay whole, so no hole edge shows
under it); the linen shirt is kept only at the cuffs (its collar showed through necklines as white shards); the inner
layers are pushed outside the skin (without the arms) after decimation; cut edges of culled inner layers are relaxed into
smooth lines. Mottled mason, miller's apprentice and flour seller cloth: leather and hessian tiled larger at flatter
contrast and flour and stone dust painted as a soft gradient toward the hem and the front.

**Props.** The seven kits now hold 81 props (9.9k triangles, 0.73 MB): a hand saw, a plane, a hide scraper and a distaff
modelled in their clip contract frames; the small hammer re-framed as the household Poly Haven hammer; mortar and pestle,
the two carding combs and the washing beetle as separate part nodes (`prop_<id>_<part>`); the mill hopper, bread oven
mouth, stitching clam and tallow pot that four role loops place; a straw bundle, a rope coil and a twisting stick for the
straw and rope loops; per-trade goods for the market trestle (eggs and a hen crate, flour sacks, hanging sausages, a
pedlar's tray, cheeses and butter crocks, ale jugs and a cask; registry `placedWith`), carry goods that replace the linen
bundle for the tanner and saddler (hides), the fletcher (arrow shafts) and the basket weaver (osiers) (registry
`replaces`); a tied, sagging linen bundle, slumped hessian seed bags and sacks, a curved self bow with its string at about
twice the width, and a resting osier bundle that touches the thatcher's back. The workplace frame convention was corrected
(the resident stands on the prop's +Y side). `motion_library_manifest.KIT_ALIGN` is the identity for every reconciled prop;
the grips themselves belong to the clip libraries (see Open below).

**Measured (published files, 8 November).**

| Measure | Before (7 November) | After |
| --- | --- | --- |
| Triangles per crowd resident | 3,207 to 3,502 | 3,191 to 3,711 (mean 3,439; budget 4,500) |
| Head triangles | 900 to 1,040 | 901 to 1,173 |
| Files | 219 to 260 KB, 22.17 MiB | 227 to 268 KB, 22.48 MiB |
| Prop kits | 65 props, 6,142 triangles, 0.51 MB | 81 props, 9,928 triangles, 0.73 MB |
| `crowd-v1/` | 32.29 MiB | 32.84 MiB (hard cap 60 MiB) |
| Build gates | all pass | all pass, plus `headwearCovers` |
| Silhouette overlap, households (151 pairs) | median 0.70, 4 over 0.9 | median 0.68, none over 0.9 (max 0.88) |
| Silhouette overlap, same kit (282 pairs) | median 0.87, 102 over 0.9 | median 0.80, 25 over 0.9 |
| Silhouette overlap, same role (85 pairs) | median 0.81, 19 over 0.9 | median 0.74, 3 over 0.9 |

Silhouette overlap is the intersection over union of white-on-black masks in the idle pose at t = 0, front and
isometric, the larger counting (`scripts/characters/review/silhouette_overlap.py`; `crowd_publish.py --silhouettes`
gates on it and records the figures in `crowd-v1/manifest.json` under `silhouetteOverlap`). The critic's target (same-kit
median at most 0.80, no household or same-role pair over 0.9) is **not fully met**: the kit median is 0.802 and three
same-role pairs remain over 0.9 (the east farm farmer and the ox driver 0.904, the tanner's son and the west farm son
0.924, the spearman from the garrison town and the cooper's son 0.95; the figures were published with `--allow-failing`
and `pass: false`). Within one archetype the shared skeleton and the stature spread of plus or minus 0.1 of the height
macro (about plus or minus 5 percent) bound how far two residents of one cut can differ; the remaining pairs need a further
prop or headwear difference (a shield or quiver at rest, a hat brim) rather than another dye.

**Open (art).** The kit side of every role prop is built, but the grips are not: work_card_wool, work_spin_distaff,
work_scrape_hide, play_toss, work_wash_linen (part `beetle`), work_prune (basket at the hips), work_bundle_straw and
work_twist_rope have no grip matrix for the new nodes, and the saw, plane, small hammer and mortar and pestle get their
`kitMatrix` only when the clip manifest is regenerated with the new `KIT_ALIGN` entries (verified in the evidence with a
scratch copy of the manifest: the hand saw, plane, hammer, mortar and pestle sit in the hands of their loops). The crowd
adapters do not yet draw `parts`, `placedWith` or `replaces`. Per-loop penetration checks for the new cuts (overgowns,
kilted skirts, jerkins) in the stooping and carrying loops were not run; capes and shawls are now bound to the body
without the arms (the milkmaid's shawl no longer flares into wings in carry_yoke_walk), but stooping-loop shards of capes
and hoods remain possible. Cloaks and mantles are rounder at the shoulder and have deeper fold ridges, but the long
mantle still reads as a box from the front. The kilted skirt bunches strongly at the hips. Faces stay AA at Quest
distance; blink residue on three residents is unchanged.

## 15. Motion and runtime fixer round 1: role loops, props on the residents, presence and set-up cost (8 November)

Working placeholder; evidence outside the repository (`scratchpad/population-evidence/revise-r1-motion/`: strips before
and after, adapter renders and runtime JSON). Software rendering in headless Chromium; no headset, comfort or Quest
performance evidence.

* **Role-loop variants.** Residents sharing a role draw different loops (`ROLE_LOOP_VARIANTS`, least used first, seeded
  per resident): four guard watches (spear in the right hand with the left on the hip; grounded in front in both hands;
  sloped on the shoulder; in the left hand with the right on the belt), three chases (in place, a travelling run with
  looks back, tag), three pebble games (toss, hopscotch, skipping), two ways of addressing people, and elders' errands
  with a basket or a bundle. No loop or role-clip set is played by more than 40 percent of a group (tested). The guards'
  13 shared watches became 4, 3, 3 and 3; the children's 12 chases 4, 4 and 4.
* **Every role tool is in the hand.** All role-loop props now have a grip (`kitMatrix`): the hand saw, plane, small
  hammer and mortar and pestle through the art fixer's contract-frame models, and new grips for the carding cards, the
  distaff, the hide scraper, the washing beetle, the pebbles, the pruner's basket, the rope coil and twisting stick and
  the straw sheaf laid in front of the thatcher (whose back bundle is hidden while he ties). The lookout's bow stands on
  its lower tip beside the left foot instead of crossing the face. Crowd walks clear the ground by 3 cm at the body's toe
  in mid-swing (the turnshoe tip scuffed at about 1 cm).
* **Props on the residents at runtime.** The motion publisher (`scripts/characters/crowd_motion_publish.ts`) writes each
  resident's prop presentation (grips per clip, workplace props and the resident's goods, the stool under seated clips,
  worn props at rest) and per-clip envelopes, gated against the skin sampled at 60 frames a second, into its JSON; the
  desktop and Quest crowd adapters attach clones of the kit nodes and switch them with the playing motion.
* **Presence.** Desktop isometric draws every presentable resident in the frustum (cap 100, low-rate or posed beyond
  the 16 at full rate). The Quest near ring is omnidirectional (6 m; behind the player at the low rate, after the residents
  in view), and `presenceRefreshDue` asks for a decision after a 10 degree head turn. A resident presence guarantees is
  never hidden by the adapter. No outdoor place holds more than 12 residents at once in the routines (section 7 data,
  `spreadCrowdedPlaces`).
* **Set-up cost.** With the publisher's envelopes trusted by the owner (patch 8) a crowd actor set costs about 6 to 10 ms
  in the harness instead of about 130 ms; sets are created against an 8 ms frame budget, drawn residents first, and
  residents in the prefetch ring get theirs before they are drawn when it fits. The first set of each archetype still takes
  23 to 39 ms.
* **Open.** Per-loop layer penetration of the new cuts in stooping and carry loops was not measured (the crowd builds
  delete the pre-merge layers the check reads). The archer patrols with the patrol clip's spear. Quest CPU timings,
  comfort and GPU cost remain unmeasured on a device.

