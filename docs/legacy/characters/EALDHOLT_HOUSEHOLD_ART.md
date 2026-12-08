# Ealdholt household art: sources, pipeline and casting

*Working placeholder, 6 to 7 November 2026. Claude's character-art branch. Role labels only; no names,
lore or private canon. Nothing here is integrated, spawned or saved. All four members of the proposed
smithy household are built and published under `main game/public/assets/legacy/environment/aethelgard/characters/`
(`village-smith-v1`, `smithy-spinner-v1`, `smithy-child-v1`, `smithy-elder-v1`; see sections 11 and 12).
The data contract is `shared/legacy/aethelgard/characters/household-casting.ts`; the typed file, clip and prop
lookup for the actor owner is `shared/legacy/aethelgard/characters/household-art-sets.ts`.*

## 1. Decision in brief

| Area | Decision | Why |
| --- | --- | --- |
| Body and face base | MakeHuman hm08 CC0 data (base mesh, macro and detail targets, rig and weights, system assets), read by our own headless-Blender scripts | CC0 at asset level, parametric unique faces and bodies including real child and elder proportions, separable layered clothing, face joints and CC0 facial morphs |
| Face rig, tier A | 64-bone CC0 rig with dedicated jaw, eye and upper/lower eyelid joints | Blink, gaze and jaw are plain transform clips, which today's actor owner already accepts |
| Face rig, tier B | 52 ARKit face units plus 15 Meta visemes as morph targets (CC0) | Lip shapes and expressions at close range; needs a small Codex change because the actor owner rejects morphs |
| Realism | Authored skin detail, hair and beard cards, layered period garments and wear; Poly Haven CC0 fabrics and props | The probe shows MakeHuman's system hair, brows, lashes and diffuse-only skin read as CG |
| Locomotion | 100STYLE (CC BY 4.0), retargeted, with consequence gaits (limp, low mood, walking stick) | Real captured walks with measurable foot contacts and low loop seams |
| Work loops | Original keyframed loops by default; CMU clips (hammering, carrying) only if the creator approves CMU's terms | CMU is "free for all uses" but forbids resale even in converted form, which conflicts with the repository MIT grant |
| Rejected | Rocketbox as base; Quaternius as realism base; Mixamo, MetaHuman, SMPL family, Fab, non-commercial datasets | See section 2 |

MPFB2's program code (GPL-3.0) is not used: installing and running the add-on was denied by this session's
permission classifier, and the pipeline does not need it. Our scripts read only the CC0 data files.

## 2. Sources compared (verified 6 November 2026)

| Source | Licence and asset-level evidence | Sample actually inspected | Findings | Verdict |
| --- | --- | --- | --- | --- |
| MakeHuman / MPFB2 data, commit `6ff1eb3` | Assets CC0 (`LICENSE.ASSETS.md`); system-assets pack manifest 94/94 CC0; 209/209 asset files carry the CC0 release header; faceunits01 52/52, visemes01 22/22, visemes02 15/15 targets CC0 (Mika Suominen); rig weights JSON `license: CC0`. Community clothing packs mix CC0 and CC-BY per asset. The legacy PHP asset repository closed on 21 Oct 2026; static packs and GitHub remain | System assets zip (sha256 `b542127a…`), face packs, rigs, targets; two probes built and rendered | Default rig 163 bones with 55 face bones (jaw, eyes, lids, lips, brows, tongue); compact rig 64 bones with jaw, eyes, upper and lower lids; body 26,756 triangles; ready proxies of 3,140/3,168 and 1,460 triangles for LODs; skins 2k diffuse only; no beards; clothing mostly modern | **Chosen base** |
| Microsoft Rocketbox, commit `0943055` | MIT (repository `LICENSE.md`; avatars relicensed MIT in Nov 2020); facial FBX variants live in the same repository | `Male_Adult_01` and `_facial` FBX, colour maps, thumbnails; rendered through the same harness | 7,440 triangles in one clothed mesh, 3 materials, 80-bone Biped rig with 26 face bones, 176 blendshapes (15 visemes, 52 ARKit, FACS). Head texture and hair read more realistic than MakeHuman out of the box | Rejected as base: modern clothing baked into one mesh, no layer separation. Kept as a shading and weighting reference |
| Quaternius free Standard packs | CC0 (creator-approved; archives verified privately per `CODEX_HANDOFF.md` §4) | Not in this container (itch.io returned HTTP 429) | Stylized proportions, no child body in free tiers, current private prototype has no face morphs or face joints | Not a realism base; CC0 clip candidates only |
| 100STYLE (Zenodo 8127870) | CC BY 4.0 at record level; attribution in section 10 | Neutral walk/idle/transition; Old, WalkingStickLeft, LimpLeft, Depressed, Rushed, Heavyset, Sweep walks (range-read from the 1.47 GB archive) | 23 joints, no fingers, 60 fps. Best loopable cycles: Neutral 1.40 s, 0.84 m/s, max joint seam 3.98°; LimpLeft 3.9°; Depressed 3.4°; Old 1.79° but a hunched caricature; WalkingStickLeft 13.7° needs blending | **Chosen for locomotion** |
| CMU Graphics Lab mocap | Custom terms: "free for all uses", may be included in sold products, "may not resell this data directly, even in converted form"; acknowledgement requested. Not CC BY | 62_07 hammering, 79_01 chopping wood, 70_03 heavy carry, 143_28 push broom | Real work motion; 31-joint ASF skeleton, 60/120 fps; needs an ASF/AMC converter | Conditional on creator approval, with an original fallback |
| Poly Haven | CC0; per-asset `api.polyhaven.com/info` read for every listed asset | 13 props and fabrics listed in the contract | Hammer, mallet, buckets, basket, spoon, bowl, stool; linen, fulled wool, herringbone wool, leather, sheepskin, hessian | **Chosen for props and fabric maps** |

Excluded on terms: Mixamo (no raw redistribution), MetaHuman (Unreal-only), SMPL family (non-commercial),
Fab (distribution restricted), Bandai Namco motion (CC BY-NC), LAFAN1 (CC BY-NC-ND), AMASS (non-commercial).

## 3. What the probes demonstrated, and what they did not

Two unclothed MakeHuman probes (an older man and an adult woman) were rebuilt from CC0 data in headless
Blender 5.2.3 LTS, exported as GLB and rendered by three.js r185 in headless Chromium with SwiftShader.
Captures are head-and-shoulders only.

Demonstrated in actual renders, with zero page or console errors:

- **Blink** by morph (50% and 100%) and by eyelid joints; lashes follow through propagated morphs.
- **Gaze** left, right and up by morph and by eye joints. Joint clips needed armature-space rotation axes
  converted to each bone's local frame: the first attempt opened the lids wider instead of closing them
  and barely moved the eyes, because the eye and lid bones carry a roll.
- **Jaw and visemes**: jawOpen, aa, O, E, PP and FF by morph; jaw open by joint.
- **Expressions**: smile, concern and anger from ARKit channel mixes; readable but modest at default weights.

Measured (probe A / B): 40,268 / 42,442 triangles (body 26,756, teeth 7,120, eyes 2,040, hair 3,344 /
5,518); 64 bones; 67 morph targets on the body; 7 materials; 9.36 / 8.67 MB GLB with WebP maps; about
99 MiB of maps if decoded to RGBA8 with mips.

Not demonstrated: any household resident, clothing, hair cards, skin detail, motion on a body, Quest
rendering or performance. Defects found: helmet-like system hair with a hard alpha hairline, crude
single-card brows and heavy lashes, CG-looking diffuse-only skin, wasteful teeth, and an eye cornea that
renders as a black shell if exported as JPEG or drawn with depth writes. The cornea must be alpha-tested
or split into its own mesh.

## 4. Pipeline

| Stage | Input | Work | Output |
| --- | --- | --- | --- |
| 1. Shape | MakeHuman macro sliders and detail targets per resident (`makehuman` recipe in the contract) | Our Blender script applies ethnic-gender-age, universal, height and proportion targets with MakeHuman's macro weighting, then the face targets | Unique neutral body and face |
| 2. Rig | CC0 64-bone rig and weights | Joints placed from the shaped joint cubes; bones renamed to neutral Crownfall names (the source names are only a convention) | Skinned body with jaw, eye and eyelid joints |
| 3. Face morphs | faceunits01, visemes02 | Targets added as shape keys; propagated to brows, lashes, teeth and tongue through the fitting map; curated per LOD | Morph set for close range |
| 4. Fitted parts | System eyes, teeth, tongue | Fitted with MakeHuman's three-vertex offset rule; the CC0 teeth only place authored dental arches (section 13); cornea and the never-visible eyeball backs removed | Eyes and mouth parts |
| 5. Skin | CC0 2k diffuse | Authored detail normal and roughness maps (pores, age lines), weathering layers (wind-burn, soot, freckles, stubble, scars) baked per resident | Per-resident head atlas |
| 6. Hair | Blender hair curves (original) | Cards with original strand textures for hair, brows, lashes and beards | Hair-card meshes plus one shared strand atlas |
| 7. Clothing | MakeHuman helper tights and skirt shells (CC0), Poly Haven fabrics | Original garments per layer; hidden body faces deleted per layer; weights transferred from the body; dye tint and wear masks | Layered garments; shared garment atlases |
| 8. Props | Poly Haven models, original small props | Decimated, scaled, socketed to hand or belt joints | Prop GLBs with grip sockets |
| 9. Motion | 100STYLE BVH; original keyframes; CMU only if approved | Retarget, extract a cycle between same-foot contacts, blend the seam, lock planted feet, author finger poses, add work loops at prop heights | Named clips per resident |
| 10. Export | Stages 1-9 | glTF per LOD (not quantised: gltfpack is not used and Blender's exporter has no Draco or meshopt library here; decision recorded in section 13); props baked into one atlas per platform; provenance beside every file | Assets under `main game/public/assets/legacy/environment/aethelgard/characters/<set>/`, mirrored to Quest by `scripts/sync-legacy-environment-assets.mjs` |

The pipeline now lives in `scripts/characters/` (see its README); the research probe scripts remain
outside the repository. Every committed set follows the grass-leafy-v1 pattern:
`SOURCES.md`, `provenance.json` (source URL, author, licence or SPDX id, download date, modifications,
SHA-256), licence texts and `manifest.json`.

## 5. Integration interfaces for Codex

Codex keeps simulation, saves, navigation, route presentation and animation integration. Claude will
supply small patches under `docs/legacy/claude-integration/`, never edits to the owned files.

1. **Tier A works today.** Face clips are position/quaternion/scale tracks on uniquely named joints, the
   only kind `qualifyTracks` in `resident-actors.ts` accepts. Proposed stable names: `face_jaw`,
   `face_eye_l`, `face_eye_r`, `face_lid_upper_l/r`, `face_lid_lower_l/r`. Blink and gaze are short
   clips or procedural joint offsets applied after the mixer.
2. **Tier B needs a small change.** `geometrySupport` throws on morph targets. Proposed: accept morphs on
   templates, pad the animation envelope by each morph's maximum displacement, and add an optional face
   channel to the frame state, for example `face?: { blink?: number; gaze?: readonly [yaw, pitch];
   viseme?: { id: string; weight: number }; expression?: Readonly<Record<string, number>> }`, applied as
   `morphTargetInfluences` after the mixer. Desktop LOD0 only; Quest stays on tier A.
3. **Data seams.** The registry and event model in the contract pass `validatePeopleLifeRegistry` and
   `createPeopleLifeEventsSnapshot` unchanged. Codex may adopt the residents into its private household
   seed, keep or replace the proposed facts and care rules, and decide how events set them. Art profiles
   are keyed by resident ID; consequence visuals read facts (own) or beliefs (known), never routines.
4. **Tests.** `npm run test:legacy` does not glob `shared/legacy/aethelgard/characters/`. Please add
   `shared/legacy/aethelgard/characters/*.test.ts` to that script; until then run the test directly.

## 6. Household casting (working placeholder)

**The smithy household:** the village smith, the smith's partner (a spinner and dyer), their child of about
ten, and the smith's mother. The smith keeps the existing `ealdholt-village-smith` ID, so its recorded
inherited decision still reads, and it has exactly the same capabilities as everyone else.

| Member | Age, build | Face and hair | Layered clothing and wear | Equipment and possessions | Reads at distance |
| --- | --- | --- | --- | --- | --- |
| Village smith | 44, average height, broad | Square jaw, crooked nose, forge squint, burn spots; cropped receding dark hair, short beard grey at the chin | Linen undershirt, wool trousers with leg wraps, short wool tunic with rolled sleeves, scorched leather apron, one glove, thick turnshoes | Cross-pein hammer, tongs, whetstone; iron ring on a cord, water bucket | Broad trapezoid with a long apron |
| Spinner and dyer | 38, tall, lean | Long oval face, high cheekbones, dense freckles; auburn braid under a linen head-cloth | Linen underdress, faded madder wool overdress with patched elbows, grey shawl, dye-blotched apron, woven belt | Drop spindle, wool basket, rinsing bucket; knife and keys, dyed skeins | Tall column with shawl, head-cloth and basket |
| Household child | 10, short, slight; child proportions | Round face, upturned nose, missing milk tooth, scraped chin; tousled sandy hair with a ribbon | Linen shirt, wool leggings muddy at the knees, cut-down adult tunic, sheepskin vest, cord belt | Small bucket, kindling bundle; carved whistle, pond stones | Small figure in an oversized tunic carrying something |
| Household elder | 71, short, stooped | Narrow face, hooded eyes, thin lips, hooked nose, brow scar; white bun under head-cloth and hood | Linen shift, faded blue kirtle with mended hem, heavy hooded cloak, wool mitts | Walking stick, whittling knife, mallet, stool; half-carved spoon, wooden bowl | Stooped hooded figure with a stick |

**Family and relationships.** Every member is kin to every other member, reciprocally, and every member
has authored social ties to the other three: the smith teaches the child sternly and argues old forge
practice with the elder; the spinner worries about forge burns and guards their own way of running the
house; the child prefers pond trips to the spindle and walks the elder to the churchyard; the elder leans
on the child's arm more than admitted. Proposed outside ties to the steward and messenger stay explicit
unregistered proposals until those residents are authored.

**Day outline.** Shared breakfast, midday and evening meals at home; the smith works the forge with the
child at the bellows from 10:00 to 11:30 and goes to the well in the late afternoon; the spinner spins at
the doorway, rinses wool at the riverbank and washes fleece at the pond with the child; the child fetches
water, gathers kindling at the woodland edge and runs errands; the elder carves at the doorstep, sits at
the well, watches the forge and visits the churchyard with the child. Every slot uses a registered place
and companions agree about place and time, as the kernel requires.

**Preferences** (art layer, because the registry has no preference field): for example the smith likes a
clean ringing strike and dislikes hurried work; the child likes sparks and the pond and dislikes the
spindle.

**Lasting consequences** (proposed facts; nothing is assumed to have happened):

| Fact | Who shows it | Visible change | Motion or face |
| --- | --- | --- | --- |
| Smith's forearm burned | Smith (own); spinner (known) | Bandage, glove off; spinner carries linen strips | Guarded lighter strikes, wince; spinner glances at the forge |
| Burn healed into a scar | Smith | Permanent pale scar; left sleeve no longer rolled | None |
| Elder's hand injured | Elder (own); child (known) | Sling, carving put aside, stick in the other hand; child carries the elder's basket | Mirrored stick walk; child matches the elder's pace |
| Child trusted at the bellows | Child | Cut-down leather apron, soot on forearms | Steady two-handed bellows rhythm |
| House colours dyed | Spinner | Fingertips stained in the banner colours, band on the apron | More satisfied half smiles |
| Smith and elder quarrel | Smith, elder | Turned shoulders, back to the doorway | Arms-folded idle, averted gaze, pressed mouth |

Three proposed care rules use the existing family-rule shape: the child helps the injured elder at home,
the spinner dresses the smith's burn, and the smith checks on the elder after hearing even a rumour.

**Unseen influence and house standing.** Sensitivity only changes how often a resident pauses: occasional
residents give a rare glance and brow raise; the persistent child pauses, turns and holds a gaze. No one
knows or gestures toward a source. Banner colours appear only as presentation (apron tag, belt band, hair
ribbon, hood edging) after the banner is confirmed, undyed before. Nothing in the casting reads or writes
house standing; only explicitly started My Legacy chess matches change it.

## 7. LOD and budget plan

| Level | Use | Face | Triangles | Materials | Morphs | Max map | Maps, uncompressed | Simultaneous at 16-20 residents |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop-lod0 | Conversation, under about 4 m | Joints and morphs | 25,000 | 4 | 45 | 2048 | about 70 MiB | 2 |
| desktop-lod1 | About 4 to 25 m | Joints | 8,000 | 2 | 0 | 1024 | about 11 MiB | 8 |
| quest-near | Quest close inspection | Joints | 6,000 | 2 | 0 | 1024 | about 11 MiB | 4 |
| quest-miniature | Quest tabletop view | None | 1,500 | 1 | 0 | 512 | about 1.4 MiB | all |
| far-impostor | Desktop overview | None | 1,500 | 1 | 0 | 512 | about 1.4 MiB | all |

Reaching LOD0 from the probe's 40k triangles: delete body faces hidden by each garment layer (about half
the body), replace the 7,120-triangle teeth, keep high-poly eyes only at LOD0, cap hair cards near 4k and
clothing near 9k, and decimate the morph-free limbs to the budget. LOD1 and Quest are built from LOD0
(section 12): inner layers under whole garments removed or sunk, weighted decimation that protects the
face, skull, skin UV seams and head cloth while keeping the LOD0 texture coordinates, and the LOD0 maps
transferred into one repacked atlas. The miniature and far levels are not built yet; MakeHuman's
1.46k-triangle proxy remains the planned start.

Measured on the four published household sets (7 November, superseded by section 15): desktop-lod0 24,872 to 24,972 triangles, 4
materials, 64 joints, 44 morph targets, 2048 maps (about 67 MiB decoded, an RGBA8-with-mips estimate),
files of 3.9 to 5.0 MiB; desktop-lod1 6,895 to 7,715 triangles (5,985 to 6,194 opaque plus 706 to 1,730
card hair), 2 materials, 1024 albedo with 512 normal and 256 ORM (about 8.3 MiB decoded), 1.35 to 1.52
MiB; quest 5,313 to 5,814 triangles, 2 materials, the same maps, 1.1 to 1.3 MiB. Props add 2.6k to 7.0k
triangles per set; each set's props are one file, decoded as one unit (corrected in section 13, which also gives
the round-1 measurements).

For 16 to 20 residents: every resident keeps a persistent identity in data (registry entry plus art
profile, a few kilobytes) while geometry and maps load lazily per level and are disposed when a resident
drops a level. Residents share one rig, one animation library, one strand atlas and shared garment atlases
with per-resident dye and wear parameters; only the head atlas and the shape are unique. Character draws
stay near 2×4 + 8×2 + batched far figures on desktop, and at or under 12 on Quest (4 near residents at 2
draws plus batched miniatures), matching the earlier Quest budget. KTX2 compression would cut map memory
roughly four to eight times; IWSDK already configures a KTX2 decoder, while the desktop needs a creator
decision before adding transcoder files. The table rows are targets; the measured household figures above
are software exports, not runtime or headset measurements.

## 8. Evidence plan for the build step

For every resident, render the actual exported GLBs with three.js and keep evidence outside the repository:
front, three-quarter, profile and back full-body views; a head close-up; a normal-distance shot in
village-like light; facial strips (blink sequence, gaze left/right/up, jaw and visemes, one expression);
motion strips (walk cycle with a ground line and foot-contact markers, one work loop with prop contact,
a start/stop transition and a loop-seam check with measured seam angles); and LOD swaps at their switch
distances. Independent critics compare matched views and motion and score each scope without inflation.
Software-rendered captures are never headset or performance evidence.

## 9. Open problems and risks

- **Realism gap:** skin weathering, original hair, brow and beard cards and layered period garments now exist
  for all four household members (sections 11 and 12); the remaining gaps are listed at the end of section 12
  and are still the largest risk to a 9/10 result.
- **Morph support:** close-range lip and expression performance needs the tier B actor change.
- **Work motion:** no CC0 or CC BY captured hammering or carrying was found; original keyframes risk
  stiffness, CMU needs creator approval and a converter.
- **Elder walk:** 100STYLE Old is a caricature and the stick walk has a 13.7° seam; the built elder blends
  WalkingStickLeft 65% with Neutral 35% at 0.92x with a planted stick (section 12). Creator review pending.
- **Child:** MakeHuman has no child skin texture; the young adult skin was adapted (lighter tone, no age lines)
  and the adult capture plays 1.3x faster with an Elated blend. Both still need creator review.
- **Source availability:** MakeHuman's per-asset repository is offline; keep exact pack archives privately.
- **Tooling:** the bpy wheel downloaded at about 78 KB/s; this research used the official Blender 5.2.3
  build instead. MPFB2 add-on code was not run.
- **Not yet verified:** any Quest rendering, any performance figure, and the actual integration.

## 10. Attribution and terms

- 100STYLE: "100STYLE dataset by Ian Mason, Sebastian Starke and Taku Komura (2022), CC BY 4.0,
  doi:10.1145/3522618. Retargeted and trimmed." Include in every motion provenance file that uses it.
- CMU, only if approved: "The data used in this project was obtained from mocap.cs.cmu.edu. The database
  was created with funding from NSF EIA-0196217." Mark derived files as excluded from the MIT grant.
- MakeHuman data, face packs and Poly Haven assets are CC0; credit authors in `SOURCES.md` as a courtesy.

## 11. First resident built: village smith (6 November 2026)

Built by `scripts/characters/` (README there) and published to
`main game/public/assets/legacy/environment/aethelgard/characters/village-smith-v1/` with `SOURCES.md`,
`provenance.json` (every source file hashed), `manifest.json` (measured budgets and clips) and licence texts.
Integration for Codex: `docs/legacy/claude-integration/characters/` (README plus three patches that pass
`git apply --check`). Face contract and adapters: `shared/legacy/aethelgard/characters/face-performance.ts`,
`main game/src/legacy/aethelgard/characters/resident-face-rig.ts` and its Quest twin.

| Level | Triangles | Materials | Joints | Morphs | Maps decoded (estimate) | File |
| --- | --- | --- | --- | --- | --- | --- |
| desktop-lod0 | 25,000 | 4 | 64 | 44 | 67.0 MiB | 6.12 MB |
| desktop-lod1 | 7,140 | 2 | 64 | 0 | 8.3 MiB | 2.04 MB |
| quest | 5,425 | 2 | 64 | 0 | 8.3 MiB | 1.55 MB |
| props | 2,664 | 5 | 0 | 0 | 16.0 MiB | 0.37 MB |

These are the 6 November figures; the smith was rebuilt with the household fixes, and the current measured
levels for all four residents are in section 12.

Demonstrated in three.js renders of the exported files (software rendering): blink by morphs (LOD0) and by lid
joints (LOD1/Quest) on the deterministic schedule; rigid eyeball gaze by joints on every level; jaw opening by
joint; 14 visemes and five expressions by morphs; walk with planted-foot markers under root motion; start and
stop transitions; a two-strike hammering loop with a hand-socketed hammer and tongs at the anvil (correction, round 1: the
exported hammer was flipped, so the hand closed on the steel head and the butt met the anvil; the prop frame is
fixed in section 13, the strike contact is the motion fixer's); loop seams closed (end pose equals start pose). Measured on LOD0: walk planted-foot slide 0 to 6 cm per contact run with
the ankle at 8.4 to 10.8 cm during contact; hammer and idle feet drift under 0.1 cm.

Open problems from this build (honest, not yet fixed):

* LOD1 and Quest faces show mouth-texture bleed (red patches at the mouth and nape) and coarse faceting at close
  range; the per-part ray bake still samples interior surfaces where decimation shrinks the head. A proxy-mesh
  head (MakeHuman's CC0 low-poly proxy) is the likely fix.
* LOD0 face: under-eye and beard-edge paint still reads partly as grime; brows are acceptable but not fine.
* Walk contacts: right-foot contact detection covers about a third of the cycle and the measured slide reaches
  6 cm in one run; the stance phases need longer locks.
* The hammer strike did not land as described: the hammer was held by its head (fixed frame in section 13; the
  strike is re-solved by the motion fixer). The polished anvil face rendered too bright (anvil remodelled, section 13).
* Skirt and apron motion are procedural skirt bones, not cloth simulation; finger grips are posed.
* Nothing is verified on a Quest or for performance; the other three household members are not built.

## 12. The connected household built (7 November 2026)

The other three members of the smithy household now exist as real exported residents, built by the same
pipeline (`scripts/characters/`, recipes `smithy-spinner.json`, `smithy-child.json`, `smithy-elder.json`) and
published with `SOURCES.md`, `provenance.json` (SHA-256 of every source file), `manifest.json` (measured levels,
clips, props by clip, face calibration) and licence texts. The smith was rebuilt with the same fixes (below)
and republished in place, so all four share one rig convention, one clip convention and one evidence plan.

### Who they are on screen (individual faces, builds, hair, layers, equipment)

| Member | Body (MakeHuman CC0 macro + detail targets) | Hair and brows (original cards) | Layered clothing (original, Poly Haven CC0 fabrics) | Equipment and possessions |
| --- | --- | --- | --- | --- |
| Village smith | 44, 1.75 m, broad; square jaw, crooked nose, heavy brow | receding crop, short beard grey at the chin | undershirt, tunic with rolled cuffs, trousers, leg wraps, turnshoes, one glove, scorched leather apron, belt and pouch | Poly Haven cross-pein hammer; original tongs, workpiece, anvil, stump |
| Spinner and dyer | 38, 1.72 m, tall and lean; long oval face, high cheekbones, long straight nose, raised brow, freckles | auburn hair combed back under the head-cloth (32 detail targets incl. asymmetry) | linen underdress (shows at neckline, forearms and hem), madder wool overdress with patched elbows, grey herringbone shawl knotted at the chest, dye-blotched linen apron, woad-blue woven belt, undyed banner band, head-cloth tied at the nape, turnshoes | original drop spindle with stone whorl, yarn and fibre roll; knife sheath, keys and two dyed skeins at the belt; Poly Haven wicker basket at her workplace and a bucket |
| Household child | 10, 1.39 m (MakeHuman child macro, 6.2 heads tall); round face, upturned nose, wide mouth, winged ears | jaw-length sandy hair drawn back to a ribbon with a short tail; fine pale brows | linen shirt, brown leggings with muddy knees, cut-down green tunic with an uneven re-hemmed edge and a patch, tanned vest with fleece turned out at every edge, knotted cord belt and pouch, whistle on a cord, undyed hair ribbon, soft shoes | original bellows lever, post, bellows, chain and stone forge hearth with embers; Poly Haven bucket scaled to a child's |
| Household elder | 71, 1.54 m, short and stooped (stoop authored in every clip); narrow face, hooded eyes, thin lips, hooked nose, pale grey eyes | white hair under head-cloth and hood; sparse white brows | linen shift (shows at the wrists), faded blue herringbone kirtle with a mended hem, heavy hooded brown cloak with shoulder cape, undyed hood edging and bone toggle, head-cloth, fingerless grey mitts, shoes with wool wraps | original walking stick and whittling knife; Poly Haven wooden spoon, bowl, stool (scaled to seat height) and mallet |

Silhouettes differ at village distance (broad apron; tall column with shawl and apron; small figure in an
oversized tunic and vest; small hooded A-line cloak with a stick), which is what the casting asked for.

### Motion (walk, idle, transitions, role work, face)

* **Locomotion** from 100STYLE (CC BY 4.0), retargeted, made in-place and foot-locked as for the smith, with
  per-resident individuality: gait cycles are found automatically (best seam within each take), phase-aligned at
  the left foot's forward-most frame and blended between two styles. Spinner: Proud 50% + Neutral 50%, 25%
  narrower step. Child: Neutral 60% + Elated 40%, played 1.3x for a child's cadence. Elder: WalkingStickLeft 65% +
  Neutral 35% at 0.92x, stoop with level gaze, and a stick whose tip stays planted while the right foot is down and
  swings on a low arc in between (the hand is solved by IK from the planted tip).
* **Idle and start/stop:** Proud_ID (spinner), Neutral_ID at 1.2x (child), WalkingStickLeft_ID with the left
  hand on the stick (elder; correction, round 1: one hand, not both, and the stick is not planted in the exported
  idle: its end sits in the left shoe. The cloak now opens on the stick side so hand and stick show (section 13);
  planting and the grip are the motion fixer's; section 14 replaces walk_start, walk_stop, the idle grounding and the stick
  handling); walk_start comes from the same takes, blends from the idle's first pose and keeps
  the head within 14 degrees of the gaze target (capture actors look at the floor at the start of takes);
  walk_stop is built from the resident's own walk easing into its idle (fourth pass, below).
* **Role work loops** (original keyframes solved with IK, props riding in the hands through fixed grips):
  `work_spindle` (4.0 s: the fibre hand holds the yarn and spindle at shoulder height, the right hand drafts twice
  and reaches down to twirl the shaft), `work_bellows` (2.8 s: two pulls on the lever crossbar with the body
  leaning into each pull, looking at the fire), `work_carving` (4.0 s, seated on the stool: four strokes away from
  the body, a turn of the spoon and a blow on the shavings). The elder also has `sit` (6.0 s seated rest, left hand
  on the planted stick) and `sit_down` (2.6 s over planted feet).
* **Face:** every set has the seven face joints and the 44 morph targets at LOD0, the same Tier A clips, and its own
  calibration (`household-art-sets.ts`); blink, gaze, visemes, jaw and expressions (including each casting's two
  signature expressions) are rendered for every member.

### Measured levels (exported files)

*Superseded by the round 2 republish: current figures are generated from the manifests in section 15.*

Measured from the published GLBs (`manifest.json` of each set, fourth pass). Decoded maps are an RGBA8-with-mips
estimate; file sizes are the committed GLBs.

| Resident | Level | Triangles | Materials | Joints | Morphs | Max map | Decoded maps (est.) | File |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Village smith | desktop-lod0 | 24,879 | 4 | 64 | 44 | 2048 | 67.0 MiB | 4.89 MiB |
|  | desktop-lod1 | 7,438 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.34 MiB |
|  | quest | 5,646 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.07 MiB |
|  | props | 2,664 | 5 | 0 | 0 | 1024 | 16.0 MiB | 0.37 MiB |
| Spinner and dyer | desktop-lod0 | 24,891 | 4 | 64 | 44 | 2048 | 67.0 MiB | 4.00 MiB |
|  | desktop-lod1 | 7,380 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.28 MiB |
|  | quest | 5,623 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.06 MiB |
|  | props | 4,464 | 6 | 0 | 0 | 1024 | 32.0 MiB | 0.74 MiB |
| Household child | desktop-lod0 | 24,940 | 4 | 64 | 44 | 2048 | 67.0 MiB | 3.88 MiB |
|  | desktop-lod1 | 7,704 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.33 MiB |
|  | quest | 5,806 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.08 MiB |
|  | props | 2,612 | 7 | 0 | 0 | 1024 | 16.0 MiB | 0.41 MiB |
| Household elder | desktop-lod0 | 24,889 | 4 | 64 | 44 | 2048 | 67.0 MiB | 4.04 MiB |
|  | desktop-lod1 | 6,900 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.40 MiB |
|  | quest | 5,320 | 2 | 64 | 0 | 1024 | 8.3 MiB | 1.20 MiB |
|  | props | 7,011 | 10 | 0 | 0 | 1024 | 64.0 MiB | 1.54 MiB |

### Measured motion (three.js skinning of the exported LOD0)

| Resident | Walk | Cycle | Stride | Speed | Contact share L/R | Max planted slide L/R | Work clip | Work feet drift | Idle feet drift |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Village smith | Neutral_FW frames 4507-4591 | 1.40 s | 1.09 m | 0.78 m/s | 29% / 33% | 0.2 / 0.6 cm | work_hammer (2.4 s) | 0.00 cm | 0.07 cm |
| Spinner and dyer | Proud_FW frames 2463-2539; Neutral_FW frames 4507-4591, blended at weight 0.5 | 1.33 s | 1.15 m | 0.86 m/s | 45% / 45% | 0.5 / 0.9 cm | work_spindle (4.0 s) | 0.12 cm | 0.08 cm |
| Household child | Neutral_FW frames 4507-4591; Elated_FW frames 4182-4254, blended at weight 0.4 | 1.00 s | 1.04 m | 1.04 m/s | 43% / 40% | 0.0 / 0.2 cm | work_bellows (2.8 s) | 0.00 cm | 0.03 cm |
| Household elder | WalkingStickLeft_FW frames 2131-2223; Neutral_FW frames 4507-4591, blended at weight 0.35 | 1.60 s | 0.99 m | 0.62 m/s | 52% / 52% | 0.9 / 1.4 cm | work_carving (4.0 s) | 0.00 cm | 0.03 cm |

Contact share is the fraction of the cycle with a planted foot as detected by the pipeline; slide is the largest
horizontal travel of a planted ankle within one contact run (root motion added). The smith's walk keeps its
original single-style path and so its lower contact share.

### Pipeline defects found while building the household (fixed for all four)

* **Pelvis pitched about 41 degrees in every clip.** Retargeting matched bone directions; the CC0 rig's hips bone
  points up and back, so every retargeted pelvis was tipped forward and hips-weighted skin, skirts and aprons
  inherited the tilt (the smith's "tail kick"). The pelvis is now matched frame to frame (residual about 7 degrees).
* **Skirt bones placed at the hands** for short residents (the hip ring included the A-pose hands; the published
  smith had them about 0.57 m out). The ring is now limited to the pelvis.
* **Skirt follow read the wrong axes** and pinned the front skirt bone at its 12 degree cap; it now measures leg
  swing in a pelvis-aligned frame.
* **Long cloth weighting:** ankle-length skirts, the cloak and aprons now follow the thigh and shin of the same
  side (front more than back), with the skirt bones as secondary motion.
* **Dark spikes through every chest layer** came from the dense nipple rings of the hm08 topology (sliver faces
  with divergent normals). Garments are now built from a proxy copy of the body with those rings merged and the
  chest and ears flattened, and shells are offset along smoothed normals and smoothed along normals only.
* **Light patches around the mouth and chin:** the skin weathering masks were binary and scaled for an adult head
  (a freckle/pore mask ended across a child's chin); masks are now soft, scale with the eye spacing and use the
  real mouth corners. Overlapping inner-lip UV islands are separated before the skin atlas is packed, and the
  decimated teeth and tongue are shrunk slightly so they stay behind the lips.
* **Spine flexion sign** in the new work loops leaned bodies backward; positive flexion now leans forward.
* **LOD0 budget:** the limb decimation now fits the 25,000-triangle budget automatically.

### Second pass after the resume (7 November): defects found in the renders and fixed for all four

* **Normal-map flakes.** Bump from object-space noise over tiny compressed faces (mouth and eye corners, nose
  bridge, fold hems) baked tangent normals that point sideways or backwards; rendered, they read as light flakes
  with dark rims. Outliers are now flattened after each bake (skin below z 0.45 flat, blended up to 0.7; cloth
  0.35 to 0.55); the counts are in each build report.
* **Baked ambient occlusion in the skin.** Its rays hit the teeth, tongue and eyes and stamped grey shards and a
  grime-like ring round the mouth and under the eyes. Removed; the MakeHuman diffuse already carries cavity shading.
* **Cloth atlas cascade.** Re-projecting overlapping faces with lightmap packing on top of the existing islands
  flagged every island it landed on, so the atlas cascaded into one island per face (spinner: 6,009 islands using
  2.7% of the square, the camouflage-like cloth). The atlas is repacked after each pass (368 islands, about half
  of the square used, 0 to 2 overlapping faces). Faces added by hem and rim folds were flat shaded; cloth is
  smoothed by angle before the normal bake.
* **LOD1 and Quest rebuilt.** The selected-to-active ray bake (grey blotches, mouth texels at the nape, faceted
  lips) is replaced by a transfer that cannot miss: inner layers lying under whole garments are removed or sunk,
  coincident seam vertices welded, the decimation weighted (face, skull, skin UV seams, head cloth, eyes, mouth
  and small loose parts protected) so it keeps the LOD0 texture coordinates, triangles that still cross a seam
  are re-mapped from the nearest LOD0 triangle of the same garment piece, stray vertices snapped back to the LOD0
  surface and needle faces bridging open air deleted (a 40 cm needle from the spinner's waist to her forearm),
  then islands are rescaled (face 4x, eyes 3x the cloth density) and repacked, and albedo, normal and ORM are
  baked from the object's own material reading the LOD0 maps through the kept coordinates. The mouth-cavity cut
  is bounded by the real lip corners and depth (it punched a hole in the nape).
* **Elder hood.** A 20 cm rim spike came from the solidify modifier's even-thickness offset dividing by a nearly
  folded corner's cosine (plain clamped offsets now); nearest-point pushes over the head-cloth edge folded about
  400 hood faces (radial clearance from the head centre now); the face edging no longer folds into a tangle at
  the throat closure.
* **Child hair.** Cards rooted at the front hairline fell over the brows and eyes because the direction to the
  nape tie projects straight down the forehead; they now travel over the crown. Strand roots in the atlas are
  staggered, removing the hard horizontal card edges along every hairline.
* **Brows and collars.** The smith's painted brow base was a fixed 2.4 cm band running temple to temple; every
  member's brow paint now follows its own brow span and height. The smith's collar spikes (fold-band inward
  direction at boundary corners) are fixed the way the household's hems already were.
* **Spinner.** The bust printed through every layer as two points because the garment proxy's smoothing kept the
  apex; forward bulges are now compressed column by column. Her fibre hand moved forward and down so the spindle
  no longer hides her face.
* **Transitions.** The 100STYLE idle takes behind walk_start and walk_stop contain the actors' own gestures (an
  arm raised forward as if pointing, the head thrown back); arms and head are pulled toward the idle pose in the
  still parts of each transition.
* **Review harness.** The grass-textured ground is gone: residents are shown on a neutral studio backdrop or in
  daylight over a plain untextured plane, with no stand-in terrain, village or scene geometry.

### Third pass (7 November, after the second resume): defects found in the renders and fixed

* **The elder's shoulder cape tore into shards.** The cape was part of the hood: a shell of body faces down to
  20 cm below the shoulder, upper arms included, decimated to 42 percent. Its hem followed the body topology,
  and once the arms left the A-pose the offset shell folded over itself across the shoulder joints into dark
  flat shards, with the toggle floating in front of the chest. The hood now ends at the neck, and the cape is
  generated (`capelet` in `outfits.py`): one grid of quads from a ring at the neck down to a clean hem, short at
  the front and deeper at the back. Each ring clears the hood, cloak and body over the whole band to its
  neighbours, because horizontal rays see the shoulder tops edge-on. The cape is weighted like the body at the
  collar and like the cloak below it, so the two move together. Cloak faces lying wholly under the cape are
  deleted, and the toggle closes the cape at the throat.
* **The elder's kirtle showed through the cloak.** The cloak's back followed the thighs and shins with a
  12 percent share against the kirtle skirt's 25 percent, so the stooped idle and the walk pushed the skirt out
  through the cloak above its hem. The back now follows at 30 percent, with the front and shins at 45.
* **The spinner's shawl front.** The body-shell shawl kept its front bands only a few faces wide, and the
  boundary clean-up deleted them, so the knot and its ends floated on the bodice. The straps added just before the
  restart read as pasted-on ribbons. The shawl is now one generated piece over the shoulders, with a V opening
  from the neck to the knot and a point down the back; the knot is fuller and the two ends hang longer.
* **Brows read as broken dashes and the smith's beard as dirt.** On the rest pose, about 40 percent of brow-card
  corners and a third of beard-card corners lay under the skin, so the skin hid most of each card. Every card
  corner is now moved out along the skin normal to at least 0.6 mm above the skin, and brow cards lie flatter.
  The moved corners are counted in each build report (`cardCornersLiftedOutOfSkin`).
* **Brown "eyeshadow" when blinking.** MakeHuman's CC0 diffuse paints the upper lids darker and redder than the
  skin round the eye: the elder's lids average sRGB 0.74/0.46/0.39 against 0.81/0.60/0.51 round them. When the
  blink morph closed the lid, it stretched that colour into a brown band on every resident. The blink morphs now
  mark the lids, and the bake multiplied them by a gain measured from each resident's diffuse (`lidGain` in the
  build report; replaced in the fourth pass, below).
* **Pale blotches on the LOD1 and Quest garments.** Just before the restart, the seam-crossing repair had been
  changed to an island test alone. That flagged about half of every decimated garment (1,300 to 1,600 cloth
  triangles per level) and re-mapped those triangles into atlas fill, which showed as pale patches on the tunics.
  A triangle is now repaired only when it both spans two UV islands and stretches far in texture space.
* **The elder's forehead lines** read as regular corrugation at close range; their strength is lower.

### Fourth pass (7 November, after the third resume): rebuilt from the body stage and checked again

The third-pass fixes had been written but never built: the published files still came from the second pass.
All four residents were rebuilt from the body stage, rendered, and these defects fixed before publishing:

* **The elder's hood collar cut through the new cape.** The hood ended at the neck only in name: relaxing and
  pushing had slid its lower edge up to 19 cm down over the shoulders, still weighted to the head and neck where
  its vertices started, so the stooped idle swung it out through the cape in long strips down the chest and arms
  (the torn, shard-like cape front at LOD0). Hood faces wholly below the neck are now trimmed, and the rest of the
  collar takes the cape's weights below the cape's top ring (blended back into its own weights 9 cm above the
  neck), so the two deform together; the bone toggle is weighted like the cape it closes (it floated in front of
  it). The trim runs after the face edging is built: trimmed first, the cut joined the throat of the face opening
  to the collar edge in one boundary loop, which was then relaxed as the face opening and dragged the edging over
  the forehead in jagged flaps.
* **The lid gain over-corrected.** The per-channel gain of the third pass turned the light lid margins and the
  eye-opening texels into a pale yellow-green crescent (the spinner's lids looked grey at rest), and it did not
  touch hue variation inside the lids. The skin bake now recolours the lids instead: each texel keeps its
  luminance relative to the lids' mean (clamped to 0.55 to 1.1 of it) and takes the colour of the still skin
  round the eyes, both measured per resident from the CC0 diffuse (`lidTone` in the build report).
* **The spinner's LOD0 went over budget** (25,407 triangles) with the generated shawl; its grid is now 40 by 14
  quads and the level measures 24,891.
* **The child's loose temple strands** read as straight streaks beside the eye at close range; there are now two
  per side, 3.5 to 5.5 cm long, ending above the cheekbone.
* **The elder's cape rendered as a patchwork of face-sized blocks at LOD0.** The generated cape's clearance radii
  jumped wherever the surfaces beneath did (hood corners, the cloak's front edge, the toggle): 102 grid edges were
  creased past 55 degrees, and smoothing by angle shaded those faces flat. `capelet` now relaxes the radii over the
  grid (never below the clearance) before the folds are added, which leaves 7 such edges on the cape and 4 on the
  spinner's shawl, and the texture stage keeps every edge inside a generated grid smooth
  (`clothGridEdgesSmoothed`). Rendering without normal maps and without shadow maps ruled out the bakes and
  shadow acne first.
* **The capes were scattered over the cloth atlas.** Smart projection split each curved grid into islands that
  folded over themselves, and the overlap pass gave every folded face its own island. `capelet` now writes its own
  UVs, laid out as a developed cone (rows as arcs, columns as radial lines, so no cell turns over), the faces are
  flagged `crownfall_keep_uv`, and the cloth unwrap projects only the other faces before packing everything
  (`clothGridUvFaces`: 720 on the elder's cape, 507 on the spinner's shawl; 0 overlapping faces).
* **The spinner's overdress showed through holes in her shawl at LOD1 and Quest.** Decimated like everything
  else, the shawl cut chords through the curve of her back. Vertices of generated grids now take a decimation
  weight of 0.3 (`gridWeight`); the shawl keeps its shape at both levels, with one small sliver left at the right
  shoulder.
* **Grey atlas fill between islands.** After each albedo bake (skin and cloth) the atlas outside the islands and
  the bake margin is now filled from the nearest islands by push-pull (`skinGutterTexelsFilled`,
  `clothGutterTexelsFilled`), so mip levels and decimated triangles that span two islands read skin or cloth
  colour instead of grey. It did not remove the pale streak under each eye at LOD1 and Quest: that comes from the
  decimated lower lid stretching the light lid-margin texels down onto the cheek, and it remains (see the limits
  below).
* **Every walk_stop began facing backward.** None of the 100STYLE stand-still takes contains a straight stop: each
  actor turns about 180 degrees while slowing. The stops were taken from those turns with one yaw, the standing
  facing, so the walking part of every stop faced away from the path, its root travel ran backward, and the
  clip could not meet the walk cycle (the smith's strip showed the body swinging round mid-stop). `walk_stop` is
  now built from each resident's own walk cycle easing into its idle (`synth_stop`): the walk plays from its first
  frame while every bone eases into the idle's first pose and the root decelerates with the same weight (1.6 s;
  the smith travels 0.57 m), the planted feet are then locked from the motion, and the end matches the idle.
  `walk_start` stays captured (the start takes are straight, within 12 degrees) with its heading eased from the
  standing facing to the travel direction.
* **Feet snapped sideways at lift-off and at the walk's loop seam.** Measured from the exported walks, the
  spinner's right foot jumped 5.5 cm between the last and first frame of the cycle and both feet moved up to
  5.3 cm sideways in one frame. Three causes: the foot lock blended over only two frames inside each contact (the
  planted foot slid in early contact and snapped at lift-off); a contact running through the cycle's seam was
  split into two contacts with two anchors; and the spinner's narrower step moved only the locked targets, so the
  swing stayed at the capture's width. Now each contact (one, through the seam) is planted at full weight on one
  anchor and the lock eases in and out over four frames while the foot is in the air (`make_lock_fn`), the
  narrowing moves the whole foot path before contacts are found (`narrow_stance`), and the last frame of every
  walk repeats the first exactly. Seam deltas are 0.00 cm for both feet of all four residents, the largest
  one-frame sideways step is 1.8 to 3.8 cm, in the swing, and the largest planted slide fell from 3.0 to 6.0 cm
  to 0.03 to 1.4 cm (table above).

### Evidence (outside the repository)

`/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/character-evidence/household/`,
rendered from the published files: per member (`smith/`, `spinner/`, `child/`, `elder/`) the full matched set
(01 to 15: front, three-quarter, profile and back at LOD0, LOD1 and Quest; head close-ups; normal-distance views
in daylight over a plain ground plane; blink by morphs and by joints; gaze; visemes; jaw on joints; expressions
with the two signature expressions; walk with planted-foot markers; work loop; work close-up; start/stop; loop
seams; the elder adds 16, sit and sit-down), MP4/GIF of walk, work and blink-talk, a three-times walk loop,
`motion-metrics.json` and `exports-measured.json`; for the household `group-normal-distance.png` (the four at 9
and 15 m at LOD1 in daylight, at 5 m at LOD0, and from behind), `interaction-forge.png` plus
`forge-interaction.mp4` (the smith striking at the anvil while the child pumps the bellows into the same hearth)
and `interaction-home.png` plus `home-interaction.mp4` (the spinner spinning beside her basket while the elder
whittles on her stool, both at the house). The fourth pass re-rendered all of it from the rebuilt files.
Backdrops are neutral: studio grey or daylight sky over an untextured plane, with no stand-in terrain, buildings or
scene geometry (environment work is paused). All renders are three.js r185 in headless Chromium with SwiftShader;
they are not headset or performance evidence.

### Honest limits after this step

(Several of these were addressed in section 13: dedicated LOD heads, teeth, brows and the eye area, the elder's
cloak and stick, shin penetration and the props atlas. Section 13 ends with the limits that remain.)

* LOD1 and Quest faces are for their distances (about 4 m and beyond on desktop, Quest near view), not for
  conversation: at eye level the decimated lids and lips are jagged, the eyes look sunken, and a pale streak runs
  down from each lower lid (the decimated lid stretches the light lid-margin texels onto the cheek). Use LOD0 for
  close range.
* Closed by the blink morph, the LOD0 upper lids are skin-toned but smeared: the lid is a few texels tall in the
  MakeHuman layout and stretches over the eye with fine vertical streaks. Between the lids and the brows the CC0
  diffuse is warmer and darker than the forehead (measured: the baked lids now match the skin round them, 0.77/
  0.55/0.46 against 0.79/0.58/0.48 sRGB, but that whole orbital area is orange-brown); on the elder and the smith
  it still reads a little like eyeshadow at close range. Looking down, a light lower-lid margin shows under each
  iris.
* The elder's cape is smooth now, but in the stooped idle a few cloak and kirtle faces still show at its hem and
  the toggle sits a little proud; mid sit_down her kirtle shows through the cloak at the hip; the spinner's shawl
  keeps one small sliver at the right shoulder at LOD1 and Quest.
* Decimated long skirts still show a few thin light facets at grazing angles at LOD1 and Quest, and the elder's
  hood and cloak keep faint creases; nothing reads at the intended distances, but they are visible in close renders.
* Brows are fine card clusters over a light painted base and still read as stippled, drawn strokes at close range;
  the smith's stubble reads as specks; the spinner's and elder's hair is mostly under head-cloths, and the child's
  crown cards read as strips up close.
* Work loops are keyframed IK and finger grips are posed; there is no cloth simulation, so a fast stride can still
  push a shin through a long hem for a frame or two. The smith's walk keeps its lower measured contact share.
  `walk_stop` is a blend of each resident's walk into its idle, not captured deceleration: the steps shorten
  evenly rather than with a real braking step.
* The spinner's planned riverbank rinsing loop, the child's kindling and water-carrying loops and the burn,
  injury, bellows-trust, dye and quarrel variants are not built; the bandage, sling, apron and stained-hand
  presentations remain proposals for Codex to trigger from facts.
* Props for the elder carry 1k Poly Haven maps (about 64 MiB decoded); KTX2 or smaller maps are a later decision.
* Nothing is verified on a Quest or for performance, and nothing is integrated into the village; independent
  critic scoring did not run in this step, and the self-assessed scores in the handoff are estimates.

## 13. Round 1 critic fixes: character art (7 November 2026)

Three independent critics (character art, motion, engineering) reviewed the fourth pass. This section is the art
fixer's work on the findings it owns: heads and faces at every level, garments, prop models and materials, likeness
and casting drift, licences, provenance and budgets. Clip, rig-behaviour, transition and integration findings went
to the motion fixer, who runs next on these files. All four residents were rebuilt from the body stage and
republished; evidence is outside the repository under
`/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/character-evidence/revise-r1-art/`
(per-resident standard renders and sequences; `matched/` re-renders the round-1 character critic's own plans on the
republished files; `compare/` stacks each critic render above its re-render).

### What changed

* **Smith's hammer (blocker).** The Poly Haven hammer's frame was chosen by the spread of the outermost 15 percent
  of its vertices; the steel head holds 60 percent of them, so the test flipped the hammer and the hand closed on the
  head. Both ends are now judged by geometry (width across the handle within 10 percent of each end; the striking
  face is the square end, the cross pein the wedge). Frame: butt at the origin, handle along +Y, face toward -Z
  (face centre at 0.286 m along the handle, 4.9 cm below its axis; `hammerFaceLocal` in the manifest). The same test
  now orients the elder's spoon and mallet. The hand holds the handle in every frame of `work_hammer`; the strike is
  not yet re-solved for the corrected frame (the face sinks about 2 cm into the work at impact): motion fixer.
  *(Resolved in section 14: the face meets the workpiece at 19/30 and 49/30 s.)*
* **Elder's stick (blocker, art side).** The cloak was a closed bell around the stick arm. Its front opening now
  widens on the stick side (26 degrees more at the top to 44 at the hem), so the left hand and the stick are outside
  the cloak from the front, three-quarter and profile views in idle and walk. *(Round 2: false for about 40 percent of the walk, where the stick
  passes through the cloak panel, and the right hand came out through the back of the cloak in idle; see section 15.)* The stick is still not planted (its end
  sits in or near the left shoe) and the grip is the open relaxed hand: motion fixer.
  *(Resolved in section 14: planted outside the left foot, fist closed 2 cm below the top.)*
* **LOD1 and Quest heads.** Decimating the dense MakeHuman head collapsed the lid and lip rings (pale streaks under
  the lids, coral beak lips, faceted lids) and the eyeball's iris ring (iris texels stretched over the whole eye: the
  black voids). The head of both levels is now MakeHuman's CC0 low-poly proxy (`female1605` or `male1591`, about
  1k triangles with authored eye, nose and mouth loops) fitted to the same shaped body, skinned from the same base-mesh
  weights, its atlas coordinates projected onto the LOD0 skin (faces that span an atlas seam take one colour from
  their centre), and welded to the decimated body at a neck seam by splitting edges (no new faces). Eyeballs keep
  their iris and limbus cap whole; the head island gets face texel density (the classification threshold was 30
  percent and the scalp kept it from ever applying); a low set of the authored teeth and a dark throat occluder is
  kept so a jaw-joint opening shows a mouth. Brow and lash cards are dropped at these levels (the painted brow and
  lash line carry them); scalp and beard cards are alpha-tested with a coverage-preserving downsized strand map,
  long ribbons keep their count with halved segments, and the smith's crop is paint only on Quest.
* **Teeth.** The 7,120-triangle CC0 teeth decimated to about 900 triangles read as grey spikes and fangs. They now only
  place authored arches: the arch curves, heights and depth are measured from the fitted CC0 teeth, and each tooth is a
  rounded crown with its own proportions (spade incisors, pointed canines, broad premolars and molars) in a scalloped
  gum band, with a drawn texture (ivory crowns, darker gaps, translucent edges, a shade toward the back) and a dark
  throat panel. Morphs move each arch rigidly (best-fit rigid motion of the matching CC0 arch per morph; nearest-
  triangle binding mixed the arches where the incisors overlap and stretched the lower crowns into bars). Per
  resident: the child's missing upper lateral incisor, one turned front tooth for the spinner, two missing back teeth
  and a yellower ivory for the elder. The tongue is lowered and shaded so the lower incisors show in front of it.
* **Brows and the eye area.** Brows are two to three layers of small hair-clump cards (narrow atlas cells of four to
  six tapered hairs) that follow the growth pattern (standing at the head, lower hairs up and out, upper hairs down
  and out, the tail flat), end at the bony rim above the outer eye corner and take a colour from the resident's own
  hair. The brow base is painted per texel from a baked position map (a vertex-colour mask on the hm08 brow ridge
  peaked at 0.36 and the painted brow vanished at LOD1 and Quest). The whole lid-to-brow area now takes the
  forehead's tone with its own shading kept (recolouring only the lids toward "the skin round the eye" kept the
  orange-brown band that read as eyeshadow), with a soft lid crease, a lash line and a toned-down waterline (the white
  lower-lid margin when looking down). Groom cards draw blended at LOD0, ordered from the head outward.
* **Eyes.** Pupils widened (about 12 percent) in the CC0 eye textures and the sclera shaded away from the iris; the
  child's irises desaturated (0.6 to 0.4) and dimmed (0.9 to 0.75); the elder's eyes are light brown (the CC0 brown
  read black once desaturated; the casting now says the same).
* **Elder's likeness and casting drift.** The recipe used `head-triangular`, which widens the jaw (+0.85 cm at
  weight 0.3, measured). It is replaced by inverted-triangular, diamond, lean-head and chin-bone targets (jaw about
  2 cm narrower), a higher nose bridge and hooked tip, thinner lips with a defined bow, higher brows, smaller ears and
  hooded lids, with a wider band of white hair shown under the head-cloth. The casting's MakeHuman blocks now mirror
  the build recipes (macro sliders, skin, eye texture, signature targets) and a test keeps them equal.
* **Garments.** Under the spinner's ankle-length skirts the shin skin is gone (it came out through both skirts at
  every stride) and wool leg wraps close what a long stride shows above the shoe; her underdress hem and apron take
  the overdress skirt's weights (they moved on their own and the skirt tore through the apron in a V). The elder's
  cloak, the spinner's apron and shawl are settled with Blender's cloth solver in the rest pose and kept as geometry
  (`garments.drape`; the procedural shells hung as a rigid bell and boards); the smith's leather apron has a real bib
  to the upper chest with its straps and bends a little with the thighs (a cloth settle pushed the stiff leather
  forward off the thighs, so it is not used there). Head-cloths stand off the skull toward the crown with gathered
  folds running back to the knot and a rolled edge; the elder's hood edging is thicker and rounder. The elder's stool
  is 2.5 cm lower so its seat stays under the thighs. Wear is stronger (mud at hems and knees, soot on the smith's
  forge side, a wider scorch on the apron bib), and the smith's glove is matte worn brown leather.
* **Props.** Each set's props are baked into one atlas material per platform: `-props.glb` (1k) and
  `-props-quest.glb` (512 px, models over 1,500 triangles halved), with the static workplace merged into one mesh
  (`workplace_static`) and mechanisms (bellows, chain) kept as nodes. The anvil is remodelled from a side profile
  (face, waist, splayed feet, a tapering horn, a table and a hardy hole) with forge scale, rust and a dull worked face
  instead of a mirror; the stump, hearth stones (rough-cut, jittered courses) and a bed of irregular coals with glowing
  cracks use procedural wear baked into the atlas; the spinner's skeins are twisted yarn; her basket keeps 7,000 of
  its 22,276 triangles on desktop.
* **LOD head seams (found in this round's renders and fixed).** Seen from behind, the proxy heads of LOD1 and
  Quest had a grey block on the crown, a zig-zag streak down the back of the skull and a grey band round the neck.
  Each was a face lying across a seam of the LOD0 skin atlas: corners on two islands had been averaged into the
  unbaked gap between them, or flattened to one coordinate (a zero-area face that bakes nothing), and faces across
  the back seam of the head island (both corners on the same island, at its two edges) stretched over the whole
  island. Such faces are now detected by island and by atlas stretch, take the island under their centre, and
  each corner the nearest point of that island near the centre (50 to 60 faces per head).
* **LOD hair.** Card thinning at LOD1 and Quest dropped single faces at random, so every surviving card was cut
  into fragments that read as straw over the scalp; whole cards are now kept or dropped. The child's levels also
  use a lower alpha-test cutoff (0.16), 30 percent more strand coverage and colours pulled 35 percent toward their
  mean, so her pulled-back hair reads as one mass flowing to the tie, and the loose wisps beside her face are
  dropped (alpha-tested, they turned into dark marks on her temples); her card fractions are 0.64 and 0.38 to stay
  under 8,000 and 6,000 triangles. LOD1 and Quest hair is alpha-tested (glTF MASK) without the specular
  extension, so three.js gives it a depth-writing standard material.
* **Checks.** `scripts/characters/review/penetration_check.py` samples every body clip and counts skin and inner-
  garment vertices that come out through the garment covering them in the rest pose (every pose bone reset; the
  first version paired layers in whatever pose the saved file held, which inverted many pairs). The inner shell
  faces of garments are not paired, hand pairs (gloves, mitts, skin weighted to the hands) are listed apart because a
  swinging hand meets a skirt from beside, and each worst frame records where on the figure it happens. Manifests
  carry the result. `selectHouseholdArtLevels` (shared, pure, tested) assigns levels with hysteresis within
  `maxSimultaneous`.

### Measured levels (round 1 republish, 7 November)

*Superseded by the round 2 republish: current figures are generated from the manifests in section 15.*

Software exports measured from the published files (decoded sizes are the RGBA8-with-mips estimate):

| Set | desktop-lod0 | desktop-lod1 | quest | props (desktop) | props-quest |
| --- | --- | --- | --- | --- | --- |
| village-smith-v1 | 24,881 tris, 4 mats, 4.88 MiB | 7,382, 2 mats, 1.25 MiB | 5,214, 1 mat (crop painted), 0.91 MiB | 3,208, 1 mat, 0.16 MiB, 7.3 MiB decoded | 2,146, 1 mat, 0.10 MiB, 1.8 MiB decoded |
| smithy-spinner-v1 | 24,968, 4, 4.01 MiB | 7,426, 2, 1.23 MiB | 5,863, 2, 1.09 MiB | 8,865, 1, 0.49 MiB, 7.0 MiB | 5,364, 1, 0.27 MiB, 1.7 MiB |
| smithy-child-v1 | 24,883, 4, 3.85 MiB | 7,974, 2, 1.23 MiB | 5,953, 2, 1.06 MiB | 4,644, 1, 0.39 MiB, 7.3 MiB | 2,560, 1, 0.19 MiB, 1.8 MiB |
| smithy-elder-v1 | 24,992, 4, 4.06 MiB | 7,339, 2, 1.39 MiB | 5,717, 2, 1.26 MiB | 7,011, 1, 0.39 MiB, 7.0 MiB | 4,201, 1, 0.18 MiB, 1.7 MiB |

All four stay inside the section 7 targets (25,000, 8,000 and 6,000 triangles; 4, 2 and 2 materials). Every
character level keeps 64 joints; LOD0 keeps 44 morph targets and 2048 maps (about 67 MiB decoded); LOD1 and Quest
use a 1024 albedo with 512 normal and 256 ORM maps (about 8.3 MiB). Props went from 5 to 10 materials per set
to one atlas material per platform (the elder's props were about 64 MiB decoded; now 7.0 MiB on desktop and
1.7 MiB on Quest).

Layer check (worst frame per clip, LOD0, 3 mm margin; counts are vertices, the depth is capped at 28 mm):

| Set | Walk cycle | Work loop | Other |
| --- | --- | --- | --- |
| smith | tunic collar through the undershirt collar at the nape, 8; trouser front through the tunic skirt at the thigh, 6 (13 in `walk_start`) | undershirt through the tunic at the right shoulder, 11; trousers through the tunic skirt, 11 | idle: tunic skirt's top edge at the belt, 7 |
| spinner | underdress hem through the overdress skirt, 9; leg wraps and shoes through the underdress hem at the stride, 8 to 12 | shoes and wraps through the underdress hem, 15 and 11; overdress through the underdress at the waist, 9 | idle: overdress at the right side, 5 |
| child | vest's lower edge over the tunic's waist, 20; leggings through the tunic skirt, 6 | vest edge, 22; shirt through the tunic, 11 | idle: vest edge, 19 |
| elder | kirtle collar through the hood cape, 8; leg wraps through the kirtle hem, 7 | kirtle skirt through the cloak at the back hem, 7 | sit_down: kirtle skirt through the cloak, 13 |

Read with care: a count is a departure from the rest-pose layering, not always a visible fault. The child's vest
edge lies under the tunic's waist at rest and over it in every clip, which is how it reads in the renders; the
smith's belt line is similar. Hand pairs are listed apart: the elder's hand skin comes through her mitts when
the fingers close (up to 15 vertices seated, 12 carving, 12 on the stick hand in idle) and the smith's glove shows
3 skin vertices in the strike; no hand passes through a skirt. Before the art fixes the spinner's shins came out
through both skirts at every stride (round 1 critic); her shin skin is gone and the remaining counts are hem and
wrap vertices.

### Decisions

* **No mesh quantisation yet.** Quantised positions, normals and texture coordinates (KHR_mesh_quantization)
  would shrink the files by roughly a third, but the vertex data is 2 to 3 MiB of each set's GPU memory against
  67 MiB of LOD0 maps, gltfpack is not available here (no new packages), and Blender's exporter has no Draco or
  meshopt library in this environment. KTX2 textures are the larger saving and need a creator decision for the
  desktop transcoder; quantisation can follow with gltfpack once a tool dependency is approved.
* **No cloth settle on the smith's apron.** Settled with the cloth solver, the stiff leather pushed forward off the
  thighs; the procedural apron with thigh weights holds its shape better. The elder's cloak, the spinner's apron
  and shawl are settled.
* **Props per platform, not per resident level.** A set's props are one file per platform with the same node names,
  so a resident at any character level uses the platform's props file (`householdPropsFileFor`).
* **Where a critic asked for a change the art fixer did not make.** The smith's chin-down idle (finding 32) comes
  from the idle clip, not a recipe parameter, so it went to the motion fixer with the strike, stick planting and grips.

### Honest limits and open problems after the art fixes

* LOD1 and Quest heads are MakeHuman's low-poly proxy shaped to the body; they are clean at their distances but
  softer than LOD0 (less stubble and lid detail), and the jaw-joint mouth is a hinged opening with low teeth, not
  visemes.
* The child's LOD1 and Quest hair is a thinner set of alpha-tested cards over a light painted scalp: from the front
  at about a metre the crown reads paler and balder than at LOD0. Under the head-cloths the spinner's and the
  elder's LOD hair bands read as ragged strips at half a metre to a metre. A small pale face remains at the top
  of the smith's LOD skull where three atlas islands meet.
* Brows are card clumps over paint; at a hand's breadth they still read as drawn strokes. The smith's crop shows a
  faint fringe of transparent card edges round the skull silhouette at LOD0. At a wide jaw opening the child's
  tongue fills much of the mouth in front of her lower teeth.
* The layer check's remaining counts are real but small (above); the spinner's hems still meet her shoes at a long
  stride and the elder's kirtle skirt meets the cloak's back hem when she sits. There is no runtime cloth.
* Collar and hem overlaps (an inner collar or hem riding over the outer one at a stride or a turn of the head) need
  garment tailoring or skirt-bone tuning; the elder's mitts let hand skin through when the fingers close. The
  manifests carry the counts and where on the figure each worst frame happens.
* Props: the anvil, hearth and coal bed are procedural models with baked procedural wear, not scanned assets; the
  coal glow is an emission map without light.
* Nothing is verified on a Quest or for performance. All renders are three.js r185 in headless Chromium with
  SwiftShader on a neutral studio backdrop.

## 14. Round 1 critic fixes: motion, rig and integration (7 November 2026)

The round 1 motion fixer ran after the art fixer on the same files and rebuilt all four residents from the motion
stage (the art stages are the art fixer's, unchanged: LOD0 triangles, materials and map bytes are identical to its
publish). Every set was republished with manifest version 2 and per-clip provenance. Changes to the art fixer's
text above are limited to three pointers to this section.

### What changed

* **Walk facing (no crab walk).** The straightened capture path is re-aimed along its travelled chord and the clip is
  turned so the mean pelvis and shoulder facing points down the path; per-frame yaw is integrated incrementally;
  feet get a slight toe-out. Measured pelvis yaw against the path: 0.1 to 3.1 degrees (walk), at most 2.9 in the
  transitions.
* **Foot contacts.** Stance windows come from sole heights (heel band 1.2 cm, toe band 2 cm, at most 64 percent of
  the cycle); each stance is one ground anchor carried with the root travel and an authored roll: heel rocker, flat
  foot from 14 to 52 percent, then a heel rise about the ball with the toes flat, eased in and out of the air. The
  pelvis drops where a leg would over-reach (no locked knee at toe-off); swing feet clear the ground by at least
  1.8 cm with the foot pitch capped at 55 degrees. Idle, talk, work and seated clips plant both feet flat on the
  walk's stance. Both feet are down together at heel strike (double support). *(Round 2: 1.8 cm is the solver's target
  away from contact, not a measured minimum; over the middle 60 percent of each swing the published walks clear 1.6 to
  2.0 cm. See section 16.)*
* **Transitions.** `walk_start` and `walk_stop` are synthesized from each resident's own walk and idle with real steps
  and begin and end exactly on the poses they join (`walk_start`: idle frame 0 to walk frame 0; `walk_stop`: walk
  frame 0 to idle frame 0), with per-frame `rootTravelMetres`. The elder gains `stand_up` (2.2 s, seated rest to
  idle, leaning forward and pushing off the right knee); `sit_down` and `stand_up` keep the feet and the stick
  planted. Patch 4 lets the actor owner play them once, hold the last frame and crossfade.
* **Smith's strike.** Impacts sit on frames 19 and 49 (0.633 and 1.633 s, `impactSeconds`); at each, the hammer is
  placed so its face centre (`hammerFaceLocal`) is on the strike point with the handle in the fist: face to strike
  0.0 and 0.4 cm, palm 8 cm from the butt. The downswing covers about 25 cm in the last frame (about 7.5 m/s) and
  rebounds about 8 cm. Backswings are smoothed; feet stay planted.
* **Elder's stick.** The recipe's 0.74 m stick was too short for her reach (her wrist cannot come below about 0.79 m;
  the planted tip hung 3 to 5 cm in the air), so it is 0.84 m with the fist 2 cm below the top. Every plant is a
  ground point 15 cm outside the left ankle and 20 cm ahead of the right heel; the stick lands and lifts with the
  right foot, is carried with the ground through that stance and swings on a 5 cm arc between plants. The hand turns
  about the stick from one canonical grip (no flips), the arm is solved, smoothed over time and solved again, and the
  fingers close round the shaft. Planted tip height: 0.0 cm in idle, walk, walk_start and walk_stop. While she carves,
  a resting stick (`prop_stick_rest`) leans by the stool. *(Superseded by section 16: the solver used 0.82 m against
  the 0.84 m mesh, so the planted tip sat 2.1 to 2.2 cm under the ground and skidded on landing, and the shaft passed
  through the cloak in the walk; the plants, the swing and the resting stick, now against her knee and handed over in
  `work_enter` and `work_exit`, were redone.)*
* **Mechanisms.** The child's lever turns about its post pivot with both hands solved on its crossbar (palm to bar
  0.0 cm); the chain runs from the lever's back end to the bellows' top board, which hinges at the nozzle end (up to
  13 degrees) while the leather pleats stretch. The spinner's spindle hangs plumb from the yarn and spins 9 whole
  turns per loop (1.65 to 3.89 rev/s, faster after the twirl). Both are props-file animations named like the body
  clip (`propClips`). The twirl was reworked after the review renders: the fibre hand now lifts the spindle 6 cm (not
  17) and tips the fibre roll forward and out, she bends 28 degrees and dips 7 cm, and the pinch lands within 1.6 cm
  of the shaft; the earlier version stood the roll against her cap (it now passes close to her cheek). *(Round 2
  critics found her face against the raised forearm; the twirl and the yarn were reworked again, section 16.)*
* **Carving.** The knife edge is solved onto the spoon's surface on each stroke (blade to surface 0.0 cm) and a
  `blow` face cue (2.85 to 3.35 s) is exported with the clip. *(`strokeSeconds` marks the end of each cut; the blade
  rides the spoon for the 0.35 s before it.)*
* **Face on LOD1 and Quest.** The proxy heads' lid and jaw weights are authored from their eye and mouth loops
  (`scripts/characters/lib/face_rig.py`); per export the upper-lid angle that closes the eyes (0.6 mm overlap at
  every point, lower lid at -0.15 rad) and the jaw angle for an 18 mm lip gap (15 mm on the child) are measured and
  written to `faceRig.lodCalibration` and the lookup (smith 0.399/0.187, spinner 0.520/0.206, child 0.629/0.172,
  elder 0.463/0.212 rad). The face clips use the same values. Renders show closed lids and an open mouth with teeth
  on both levels. *(Round 2 critics measured the elder's and the spinner's eyes 31 and 11 percent open at this angle on the proxy
  heads; superseded by section 15: the LOD heads are LOD0-derived and close by morph, measured 0 percent open.)*
* **Clip channels.** Body clips never key face joints and face clips key only face joints; the export prunes
  rest-constant channels and interpolation-redundant keys (192 channels per clip before, 52 to 58 after for body
  clips, 1 to 4 for face clips). A float32 normalisation slip had kept 0.01 to 0.03 degree lower-lid channels in some
  body clips; the prune now normalises before comparing and drops any face channel from a body clip.
* **Talk and babble.** `talk` is built on the idle (lean, nods, head turns, open-hand gestures, feet planted); the
  shared face contract gains seeded babble visemes (`talking`), clip face cues and the `blow` expression, with tests;
  the desktop and Quest face-rig adapters clear their bindings on dispose.

### Measured (independent three.js pass over the published desktop LOD0s)

Root moved by `speedMetresPerSecond` (walk) or `rootTravelMetres` (transitions), 30 samples a second; a sole point
touches when within 1.2 cm of the ground. "Travel" is the largest horizontal movement of a touching heel or toe point
within one contact run, which includes the contact point rolling along the heel and the ball (a few centimetres in
any real roll). One-shot clips leave out their final sample: a looping three.js action sampled at exactly its duration
wraps to frame 0, which would read as a one-frame pop that the clip does not have.

| Resident | Walk contact L/R | Walk travel L/R | Lowest sole (all clips) | Scuff frames (walk/start/stop) | Pelvis yaw (walk) | Idle, talk, work, seated travel |
| --- | --- | --- | --- | --- | --- | --- |
| Village smith | 53% / 65% | 2.3 / 3.8 cm | -0.16 cm | 1 / 1 / 0 | 1.7 deg | at most 0.1 cm |
| Spinner and dyer | 59% / 54% | 3.9 / 2.7 cm | -0.49 cm | 0 / 0 / 0 | 1.3 deg | at most 0.1 cm |
| Household child | 58% / 65% | 1.8 / 2.6 cm | -0.39 cm | 0 / 0 / 0 | 0.1 deg | at most 0.1 cm |
| Household elder | 61% / 65% | 1.8 / 2.5 cm | -0.38 cm | 0 / 0 / 0 | 3.1 deg | at most 0.1 cm |

Contact shares above 50 percent per foot mean both feet are down together around each heel strike. Toe-out measured
from the sole points while flat: 0 to 9 degrees. Layer check after the rebuild (`penetration` in each manifest):
15 to 76 of 1,275 to 3,109 paired vertices come through their cover in the worst frame of a clip, deepest about
28 mm; transitions dropped (smith walk_start 55 to 30, elder walk 47 to 29), the elder's carving rose (26 to 39) and
her new stand_up has 55.

### Integration (patches, all proposals against Codex's 502057e)

`docs/legacy/claude-integration/characters/`: patch 1 (morph targets; envelope padded by each vertex's summed
deltas), patch 2 (optional `work`), patch 3 (test scripts run the character tests; `check:sync` scans the shared
resident modules; Claude may not edit package.json), patch 4 (one-shot `start`, `stop`, `sitDown`, `standUp`,
`fadeSeconds` crossfades with a conservative reach box while fading, reduced motion cuts). Verified on a clean export
of 502057e: they apply in sequence and Codex's resident-actors tests plus the new ones pass in both apps (31/31
each). `shared/legacy/aethelgard/characters/household-art-assets.test.ts` checks the published files against the
lookup. The README there describes sequencing, root motion, props clips, the level swap and face wiring.

### Honest limits and open problems after the motion fixes

* No cloth simulation: the long skirts swing out in front of the forward thigh in the walk and the elder's shoulder
  cape stands out from her back when she leans forward to sit down or stand up (both visible in the evidence).
* The spinner's twirl raises her left elbow high and the tipped fibre roll still passes close to her cheek from the
  front (no longer against her cap); a proper fix wants a softer fibre supply or a thigh-roll twirl.
* The smith's backswing raises the forearm across his brow; the child's walk keeps the captured style's wide arm
  swing. Finger grips are posed, not simulated, and the work, seated and stand-up clips are keyframed IK.
* Nothing is wired into the village (Codex owns it). Nothing is verified on a Quest or for performance; all
  evidence is three.js r185 in headless Chromium with SwiftShader on a neutral studio backdrop.

## 15. Round 2 critic fixes: character art (7 November 2026)

The round 2 critics (character, motion, engineering) found two blockers in the faces of the light levels: LOD1 and
Quest residents never finished a blink, and at Quest's ordinary standing distance each proxy head looked like a
different person from its LOD0 head. This section is the art fixer's work on the findings it owns (heads and faces
at every level, mouths, eyes, brows, hair and headwear, garments, prop models and materials, likeness, licences,
provenance, budgets). Clips, grips, the stick swing, mechanisms, transitions, joint weights and calibration,
adapters, tests of runtime behaviour and the integration patches stay with the round 2 motion fixer, who runs next on
these files. All four residents were rebuilt from the body stage and republished. Evidence is outside the
repository under
`/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/character-evidence/revise-r2-art/`.

### What changed

* **LOD1 and Quest heads are the resident's own LOD0 head** (`scripts/characters/lib/lod_head.py`, body stage).
  MakeHuman's low-poly proxy had 8-vertex eye openings and its own face proportions. The new head is the LOD0 hm08
  head decimated to 2,100 triangles (Quest: a further pass to 1,600) with its lid margins plus two rings, its lip
  edge plus four rings and its atlas seams at decimation weight 0. Blender's collapse decimator never collapses an
  edge that touches a weight-0 vertex (tested: 104 of 104 protected ring vertices survive a 0.05 ratio), so those
  loops are the LOD0 vertices themselves. The eye sockets behind the lid margins are removed, which leaves one
  boundary loop per eye resting on the eyeball. The mouth bag (flagged `crownfall_mouth_bag` on the body, flooded
  from the pharynx wall with the outward-facing lip skin as the barrier) is removed too, which leaves the lip edge as
  the mouth loop. `face_rig.py` (the motion fixer's) authors its joint weights and calibration from those loops
  unchanged.
* **Face morphs on every level.** The LOD body and hair carry the 44 LOD0 morph targets, transferred by nearest
  surface point with a normal check (`lod_head.transfer_face_morphs`). The low arches and a light tongue follow the
  LOD0 arches rigidly. Because the LOD0 blink closes the eye by bringing the inner lid surfaces together, and the LOD
  head ends at the lid margin, each eyeBlink key is then closed exactly at the LOD eye loop
  (`close_lid_loops`: every upper-margin vertex 0.7 mm below the lower margin, with the next two rings above
  following). The shared adapters switch a mesh with eyeBlink morphs to the joints-and-morphs tier, so LOD1 and Quest
  now blink, speak (visemes) and show expressions by morph without any adapter change. The cost is recorded per level
  in the manifests (`morphTextureBytesEstimate`). Codex's owner needs patch 1 for every level now, not only LOD0.
* **Likeness at the light levels.** The LOD0 brow, beard and scalp cards are rasterised, in their own draw order,
  into the LOD skin atlas (`groom_bake.py`, `textures/skin_albedo_lod.png`): the smith keeps his beard and dark
  brows, the child's crown is hair-coloured under its cards, and the cropped scalp reads as hair rather than paint.
  A dark cavity piece (the LOD0 mouth bag, inner lip rings kept whole) and a light tongue close the open mouth.
* **Mouth interior.** MakeHuman's teeth sat 3 to 6 mm too high in every shaped mouth: the smith's upper incisal edge
  was 3.6 mm above his relaxed upper-lip line. Both arches are now lowered from that line (upper edge `upperShowMm`
  below it, lower edge `overbiteMm` above the upper edge). Lower crowns are shorter and canine cusps smaller. The
  black throat card is gone; instead the mouth bag's texels darken with depth toward the throat. The tongue follows
  the lower arch down, sits further back, is narrower and darker.
* **Eyes.** The recessed iris disc (1.8 mm inside the eyeball sphere once the cornea was removed) is lifted onto the
  sphere; the step wall had shown as a bright ring whenever the eyes looked up. The sclera is lifted and warmed and
  has a soft limbal ring. The lid-to-brow area takes a per-channel gain toward a slightly lighter, less saturated
  forehead-and-cheek tone. The gain is re-measured until the value and chroma differences pass a gate, and both are
  recorded in `report.json`. The upper-lid texels that stretch over a closed eye are evened toward that tone.
* **Brows and beard.** Brow cells hold five finer hairs (3.6 px roots instead of six 5 px hairs), with 1.4 times
  the cards. The smith's beard has 760 flatter cards, greyer at the chin.
* **Headwear and hair.** Every knot (head-cloths, the spinner's shawl, belts, the child's ribbon) is now two folded
  lobes over a wrapped band (`cloth_knot`), and every hanging end is a tapered lens-section strip that sags and twists
  (`cloth_tail`); before, each knot was a lumpy ball with two flat box strips. Head-cloths have deeper folds, more
  ease at the back and a thicker rim, and the spinner's and elder's head-cloths a rolled hem. The elder's hood face
  edge is pulled 12 mm toward the head and rolled as a round hem (`rolled_edge`) instead of a folded paper band. The
  elder's hair band is denser and lower (5.0 to 7.2 cm above the eyes) and the hood opening larger, so her white hair
  and the edge of her linen cap show. The spinner has a wider band and the cloth sides lowered over her temples; the
  child's hair is more tousled with three loose strands a side.
* **Garments.** The elder's cloak gets hand room: a 5.5 cm bulge at the right back and 3 cm at the right front, where
  her right hand came out through it in every idle frame. The spinner's leg wraps reach the knee as close wool hose;
  before, a stride showed a floating shoe with an open wrap stub and no shin.
* **Props and possessions.** The spinner's fibre roll is its own prop (`prop_fibre_roll`, same grip as the spindle),
  so the spindle's spin clip no longer whirls it, and it is fibrous and streaked rather than a smooth foam sausage.
  The elder's mallet is an original round wooden mallet; Poly Haven `wooden_hammer_01` was a modern claw hammer. The
  hearth has five uneven courses of smaller, turned stones with single chamfers, and the coal bed 64 small angular
  charcoal lumps that glow only in thin cracks in the middle. The stone backs inside the fill block and the
  undersides on the ground are culled, so the hearth is 4,376 triangles with its coals (2,832 in round 1; the first
  build of this pass, with double chamfers and six courses, reached 9,900). Skeins are thick three-strand twisted
  hanks. The child carries a kindling bundle on her back (11 barked sticks, two cords, a strap over the right
  shoulder) in every clip.
* **Level selection.** `selectHouseholdArtLevelsDetailed` demotes a resident to the cheapest built level when every
  level it may use is full, and lists it in `overCapacity`. A resident inside the last built level's distance is never
  dropped. `selectHouseholdArtLevels` keeps its signature and returns the levels. A test covers crowds of 1 to 20.
* **Checks.** `penetration_check.py` adds a posed-hand test: per frame, each hand's skin and mitt vertices are tested
  against the outer garments with a horizontal ray from the body axis, and a hand with at least three vertices on each
  side crosses the cloth. `scripts/characters/review/eye-closure.mjs` is an eye-ID render gate. It draws eye-joint
  vertices white over black occluders and measures the visible eyeball at blink 1 against rest (fail above 2 percent).
* **Budgets.** The new knots, rolled hems, kindling bundle, denser brows and beard pushed the spinner, elder and child
  LOD0 over 25,000 triangles (25,742, 25,422 and 25,159, with the body limbs already at the decimation floor). Garment
  decimation brought them back: spinner shawl 0.75, overdress skirt 0.8, underdress hem 0.7, apron 0.85; elder kirtle
  skirt 0.7, mitts 0.3 and a 44-segment shoulder cape; child tunic skirt 0.8 and vest fleece 0.75. The loose temple
  strands on the spinner were dropped again: lying close to the skin they rendered as two dark scratches on her temple.
  The eye-area target is now 8 percent desaturated and 4 percent lighter than the forehead-and-cheek tone; the first
  pass (25 and 7 percent) rendered as a grey band at close range.

### Measured levels (published manifests)

Generated by `python3 scripts/characters/review/doc_tables.py` from the published manifests; rerun it after any
republish instead of copying figures by hand. Morph texture is three.js's float morph texture (vertices x targets x
16 bytes). The morphs carry positions only at every level (no normal morphs), so shading normals do not follow blink
or jaw. Every LOD1 and Quest material is double-sided (one or two per resident), as are two of the four LOD0
materials and the props atlas; the counts are in the manifests (`doubleSidedMaterials`).

| Set | desktop-lod0 | desktop-lod1 | quest | props (desktop / Quest) |
| --- | --- | --- | --- | --- |
| village-smith-v1 | 24,889 tris, 4 mat, 44 morphs, 4.87 MiB file, 8.76 MiB morph texture | 7,655 tris, 1 mat, 44 morphs, 1.17 MiB file, 4.57 MiB morph texture | 5,815 tris, 1 mat, 44 morphs, 1.01 MiB file, 3.43 MiB morph texture | 5,556 / 3,432 tris, 0.25 / 0.15 MiB |
| smithy-spinner-v1 | 24,884 tris, 4 mat, 44 morphs, 3.91 MiB file, 5.36 MiB morph texture | 7,461 tris, 2 mat, 44 morphs, 1.33 MiB file, 4.47 MiB morph texture | 5,430 tris, 2 mat, 44 morphs, 1.13 MiB file, 3.29 MiB morph texture | 10,029 / 6,528 tris, 0.56 / 0.33 MiB |
| smithy-child-v1 | 24,885 tris, 4 mat, 44 morphs, 3.83 MiB file, 7.32 MiB morph texture | 7,823 tris, 2 mat, 44 morphs, 1.40 MiB file, 5.06 MiB morph texture | 5,770 tris, 2 mat, 44 morphs, 1.19 MiB file, 3.78 MiB morph texture | 6,180 / 3,326 tris, 0.60 / 0.31 MiB |
| smithy-elder-v1 | 24,887 tris, 4 mat, 44 morphs, 3.86 MiB file, 5.03 MiB morph texture | 7,507 tris, 2 mat, 44 morphs, 1.51 MiB file, 4.49 MiB morph texture | 5,554 tris, 2 mat, 44 morphs, 1.20 MiB file, 3.31 MiB morph texture | 7,024 / 4,904 tris, 0.38 / 0.19 MiB |

*(Regenerated after the round 2 motion republish (section 16): the files carry the work transition clips and the props
files the resting copies of the hand props; LOD rebuilds differ by a few triangles.)*

### Gates on the published files

* **Eye closure** (`eye-closure.mjs`, front view at 0.3 m, eye-joint vertices drawn white over black occluders,
  visible eyeball at blink 1 against blink 0): 0 percent at LOD0, LOD1 and Quest for all four residents (12 files: the closed lids leave no eyeball pixel; at blink 0.5 between 6 and 36 percent stays visible). Round 1 as published: the critics measured the joint
  blink at 31.3 percent (elder), 11.4 (spinner), 4.0 (child) and 1.7 (smith) on LOD1 and Quest, and the Quest files
  had no blink morph at all.
* **Posed hands** (`penetration_check.py`, elder hands against the cloak and shoulder cape, every third frame):
  the elder's hands no longer cross the cloak in idle (0 of 61 sampled frames; round 1: the right hand in 61 of
  61) or in sit (0 of 61). Still crossing: walk (left hand in 10 of 17 frames, right in 8), walk_start (left 3 of
  8), walk_stop (left 5 of 12), work_carving (right 8 of 41), sit_down (right 5 of 27), stand_up (left 8 and right
  1 of 23) and talk (right 8 of 61). The walk and transition crossings are the stick hand and its swing (#13, #14);
  the others are clip poses (motion fixer). The smith's, spinner's and child's hands cross none of their outer
  garments in any clip. *(After the motion fixes, section 16: walk, walk_start, walk_stop, talk and the new work
  transitions are clear; work_carving, sit_down and stand_up are unchanged.)*
* **Layers** (garment pairs on every third frame, same script): through-vertex totals over all clips and pairs
  are unchanged from round 1 (smith 200 against 195, spinner 262 and 262, child 199 against 181 with the kindling
  cords, elder 264 against 262). The largest single pairs are 11 to 16 vertices at up to 28 mm (smith trousers
  through the tunic skirt in work_hammer, child vest through tunic in talk, elder kirtle skirt through the cloak
  in sit_down). The manifests carry the per-clip figures.
* Software rendering in headless Chromium: these are geometry checks, not headset, comfort or performance evidence.

### Where this pass differs from the critics' suggestions

* **Hair at LOD (#3).** No separate hair shell: the LOD0 cards are rasterised into the LOD skin atlas and the levels
  keep a reduced set of cards for the silhouette. The painted band carries the hairline under the head-cloths.
* **Quest expressions (#17, #20).** All 44 LOD0 morph targets travel to LOD1 and Quest rather than 6 to 8, so the
  shared adapters, clips and face contract work unchanged at every level. The cost is recorded per level in the
  manifests: 4.5 to 5.1 MiB of morph texture per resident on LOD1 and 3.3 to 3.8 MiB on Quest, against the
  critics' 0.1 to 0.3 MiB estimate for 6 to 8 targets. If device profiling shows the cost matters, the Quest list can
  be trimmed to the targets the face contract drives.
* **Spinner lower lid (#10).** No `lowerLidClosed` change: the eyes close by morph at every level, and the joint
  calibration (re-measured on the new heads and synced to `household-art-sets.ts`) now drives only the face clips
  and joints-only consumers.

### Not fixed in this pass

* **Rigid garments (#8).** Not rebuilt. The smith's apron hangs from the flared tunic skirt (3.2 cm of ease plus folds
  at the hem, then the apron's own clearance) and 62 percent of its lower weight is on `skirt_front`, so it stands
  off the legs in profile and swings as one panel in the walk. The spinner's shawl still has a stiff point at the
  back, the child's vest is still two shells with a fleece trim, and the elder's shoulder cape still juts when she
  leans and her kirtle lap still peaks in `sit`. These need baked per-clip cloth or extra skirt and apron bones,
  which overlaps the motion fixer's cloth finding (#29).
* **Headwear and hair (#7).** The head-cloths have rolled hems and real knots but still read as smooth shells from
  behind, with notched corners near the ears. The spinner has no braid; the elder's bun does not show inside the
  hood; her hood still crumples into small dark shards over the temples in profile (seen in round 1 as well; the
  cause is not yet isolated: the hood's 0.5 decimation or its pushes against the cap). At LOD1 and Quest the hair
  bands under the head-cloths read as a ragged comb of cards at 0.8 m, and the child's hair reads as shredded straw
  from behind (thinning her LOD cards to 0.3 and 0.2 was tried and made it patchier, so the round 1 values stay).
  The child's LOD0 hair still reads slicked back, with a dark band along the top edge of the hairline.
* **LOD collars (#3).** Garment boundary loops are not protected in the LOD decimation, so the necklines at LOD1
  and Quest still break into small pale zig-zag shards (worst on the child and spinner), and the child's kindling
  sticks thin to needles on Quest.
* **Faces (#9, #24).** The spinner's cheek line is not repainted. Closed LOD lids show a crease line, and the LOD
  heads keep some facets (both normal bakes I tried drew artefacts, so `headNormals` is `none`).
* **Props (#25).** The stool atlas seam and pink cast are not re-baked. The hearth's smaller turned stones still
  read as regular light grey blocks at 4 to 6 m; a darker, sooted stone and less regular courses are next.
* **Possessions (#26).** The smith's forearms and route sleeves are unchanged.
* **Repeatability.** Two LOD builds from the same checkpoint differ by 10 to 20 triangles on LOD1 and Quest (set
  ordering in the pipeline), so a rebuild changes the GLB bytes even without a recipe change.
* **Not mine:** Quest draws with props (#21; the bellows merge is a mechanism), platform packaging (#33), owner
  setup cost and envelope padding (#19, #30: with morphs on every level, patch 1's padding and the qualification
  cost now apply to LOD1 and Quest too), the elder's stick swing through the cloak (#13, #14).

## 16. Round 2 critic fixes: motion, rig and integration (7 November 2026)

The round 2 motion fixer ran after the art fixer (section 15) on the same files and owns clips, grips, the stick,
mechanisms, transitions, joint weights and calibration, the runtime tests and the integration patches. All four
residents were rebuilt from the motion stage (the art stages are the art fixer's, unchanged) and republished with
manifest version 2. Evidence is outside the repository under
`/tmp/claude-0/-home-user-Crownfall/fe077ac9-b24c-5c40-9625-a19fe342999a/scratchpad/character-evidence/revise-r2-motion/`
(`final/` holds the renders and measurements of the published files).

### What changed

* **Blink at every level (blockers 1 and 2).** The real path (the shared adapters bind the joints-and-morphs tier
  because every level now carries eyeBlink morphs) closes the eyes completely at LOD0, LOD1 and Quest for all four
  residents: 0.00 percent of the eyeball visible at blink 1 in eye-ID renders of the 12 published files (three.js
  r185, the adapter bundled from the repository). The joints-only path (the `face_blink` clip and any consumer that
  strips morphs) is calibrated per export: `face_rig.calibrate` now ray-tests the eyeball through the posed head from
  three views and strengthens the lid weights of the margin and of the skin face the eyeball pokes through, until no
  ray sees it. Before this the smith's LOD1 and Quest heads kept 2.4 and 1.2 percent of the eyeball at their inner
  lower corners (the eyeball surface sat 0.28 mm in front of the closed lower lid there). Measured on the published
  files: 0.00 percent on 10 of the 12 files; the smith's LOD1 and Quest keep 0.48 and 0.23 percent (a few pixels at the inner lower corners). `shared/legacy/aethelgard/characters/household-art-runtime.test.ts` skins every published
  level on the CPU (sparse accessors, four influences, morph deltas) and fails if more than 1 percent of the eyeball
  views stay open on either path. The comments in `face-performance.ts` and both `resident-face-rig.ts` adapters now
  say that every level has morphs and that joints-only is the fallback.
* **The elder's stick (#13, #14, #4).** Round 1's solver used 0.82 m against the 0.84 m mesh, so the planted tip sat
  2.1 to 2.2 cm under the ground, and it skidded about 7 cm forward while landing. The stick now uses the mesh's own
  grip-to-tip length; each plant is 19 cm outside the left ankle and 24 cm ahead of the right heel as that heel
  strikes; the tip comes straight down (no horizontal speed at the plant) and lifts straight up 12 cm before the
  shaft would reach the cloak's front edge, which the motion stage measures from the cloak; the tip's rim, not its
  axis point, rests on the ground; start and stop swings run across their joins. The free arm keeps 15 percent of the
  captured swing (more crossed the cloak), and her talk leans 1.2 degrees (4 degrees took the hidden hand through the
  cloak). `penetration_check.py` gains a held-stick test (the shaft sampled every centimetre against every posed
  garment): no sampled frame of idle, walk, walk_start, walk_stop, talk, sit, sit_down or stand_up has any shaft inside cloth (round 1 files, round 2 critic: 12 to 36 cm inside in 38 percent of the walk cycle, 29 percent of walk_start and 55 percent of walk_stop); planted tip height 0.0 cm in idle, walk, walk_start and walk_stop; and her hands cross her outer garments in none of the walking, idle or talk frames (section 15: walk 10 and 8 of 17 sampled frames, walk_start 3 of 8, walk_stop 5 of 12, talk 8 of 61).
* **The spinner's twirl (#12).** The fibre hand stays at its drafting place (2 cm up, 2 cm forward), the roll is tipped
  away from her face, and she turns 40 degrees toward the spindle with a 20 degree forward lean and a 6 cm knee bend,
  neck lifted against the lean. Pinch to shaft 0.07 to 2.49 cm; head at least 9.3 cm from the fibre forearm and
  10.6 cm from the roll (round 1: her face against the forearm). A search of 288 placements found none that reaches
  the shaft of a spindle on a 46 cm yarn with the fibre wrist at or below the shoulder joint without a lean; the
  chosen one peaks 5.3 cm above it. Metrics are in the manifest (`work_spindle`).
* **Spindle and yarn (#11).** The yarn is its own props node (`prop_spindle_yarn`) beside the spindle, paid out by
  scale in the props clip and turned by the smallest rotation from the plumb line, so it never appears to spin; the
  runtime test checks that every spinning props-clip node turns about its own geometry's axis.
* **Work entry and exit (#15, #23).** `scripts/characters/lib/transitions.py` builds `work_enter` (from the idle, the
  elder from her seated rest) and `work_exit` for each resident: exact at both joins, feet stepping between the idle
  and work stances, hands taking each hand prop from a resting copy and putting it back. At each swap second listed
  in the manifest (`workTransitions`, `clips.work_enter.propSwaps`) the held prop lies on its rest within 0.0 to 0.65 cm
  and 0 degrees. Smith: tongs (0.62 s) and hammer (0.78 s) from the anvil face. Spinner: roll and spindle from her
  apron band (a hips socket), the spindle dropping on its paying-out yarn. Child: steps back and takes the lever's
  crossbar from above. Elder: leans her stick against her left knee (23 degrees, its top low in front of her lap),
  draws the knife and the spoon blank from her girdle while sitting upright, then leans into the carving pose; the
  exit sits up first. Her first version leaned before reaching, which dropped the shoulder cape's hem over the girdle:
  both hands crossed the cape or cloak in 13 to 15 of 37 sampled frames; the final clips cross in none (every frame
  checked). The workstation (`workplace`) is placed once and stays; `restingProps` names each copy and the bone it
  rides. A seated knife or spoon at the girdle's right front put the grasping hand through the cloak's right edge, so
  both tools sit left of the front centre.
* **Activities (#16).** `household-art-sets.ts` presents every routine slot of every resident as work, a named clip
  with a reason, indoors, or unpresentable with the work clip planned; idle, talk and a seat cannot stand in for work,
  and the validator checks every slot against the casting.
* **Per-resident idle and talk (#28).** Each idle has its own sway rhythm and weight shifts (manifest `swayCm`,
  `swayCycles`); talk is built on it with the resident's own gestures: the smith's thumb in his belt and two beats, the
  spinner's clasped hands and a small offer, the child's quick offers and fidget, the elder leaning on her stick with
  her free hand under the cloak.
* **Joins and pops (#27).** `walk_start` and `walk_stop` ease their first and last six frames into the frames they
  join and low-pass the hips and knees (the child's start knee stopped dead from about 900 degrees a second); the feet
  blend by position, solved by IK and carried with the root travel, and no sole point is left under the ground (the
  first version of this pass blended the legs by joint angle and sank a planted foot up to 1.4 cm into the ground;
  measured and corrected before publishing). The smith's tongs turn returns over 0.32 s instead of 0.15 s. The
  runtime test checks every documented join (idle, start, walk, stop, work entry and exit, the elder's sit chain) on
  desktop LOD0 and Quest: every body joint within 1 degree.
* **Envelopes and setup cost (#19, #30, #31).** The export writes per-level, per-clip animated envelopes into each
  manifest (`envelopes[level][clip]`, glTF frame): every body clip skinned at every frame from Blender's own pose
  evaluation, face-morph vertices padded by the sum of their 16 largest deltas (the face contract drives at most 14
  channels at once), widened by half the largest per-frame vertex travel plus 5 mm. Integration patch 5 adds
  `workEnter` and `workExit` one-shots to the actor owner, replaces patch 1's all-morph pad by that per-sample subset
  pad, and lets the owner check the manifest envelope at 9 times per clip instead of skinning every key and midpoint.
  Measured with the published files in headless Chromium (relative figures on a loaded 4-core container, not headset
  timings): 20 to 29 s per desktop LOD0 resident, 9 to 10 s per LOD1 and 7 to 8 s per Quest level without envelopes;
  1.5 to 1.9 s, 0.65 to 0.72 s and 0.52 to 0.54 s with them.

### Measured on the published files

Independent three.js pass over the published desktop LOD0s (`final/feet`, the round 2 critic's sampling and analysis
scripts): runtime root motion, 60 samples a second for locomotion; a sole part touches within 1.5 cm of the ground;
the lowest sole is the lowest sole vertex over the clip; one-shot clips are played once. Hands and layers come from
`penetration_check.py` (every third frame), swaps from the manifests.

| Resident | Walk contact L/R | Mid-swing clearance (walk) L/R | Lowest sole walk / start / stop | Hands crossing outer garments | Layer through-vertices: base clips (section 15) / all clips | Swap offsets enter / exit |
| --- | --- | --- | --- | --- | --- | --- |
| Village smith | 57% / 69% | 1.56 / 1.65 cm | -0.12 / 0.16 / -0.06 cm | none | 200 (200) / 298 | tongs 0.0, hammer 0.65 cm / 0.0, 0.0 cm |
| Spinner and dyer | 64% / 56% | 1.82 / 1.71 cm | -0.01 / -0.11 / 0.06 cm | none | 260 (262) / 343 | roll with spindle 0.14 / 0.0 cm |
| Household child | 63% / 65% | 2.01 / 1.95 cm | -0.12 / -0.04 / 0.04 cm | none | 201 (199) / 294 | no props (crossbar) |
| Household elder | 65% / 66% | 1.67 / 1.66 cm | -0.07 / -0.04 / -0.03 cm | work_carving R 8 of 41, sit_down R 5 of 27, stand_up L 8 and R 1 of 23 | 259 (264) / 406 | stick 0.0, knife 0.0, spoon 0.12 / 0.0, 0.0, 0.16 cm |

* Starts and stops: round 1 files went down to -0.52 cm; the first version of this pass reached -1.37 cm (corrected
  above). Flat-foot travel while touching in walk_start and walk_stop is 0.3 to 0.7 cm (round 1: 0.2 to 0.5).
* Work transitions: feet planted or stepping with at most 0.28 cm of travel while touching; the stepping foot clears
  2.4 to 3.1 cm; every join within 1 degree at every body joint (runtime test, desktop LOD0 and Quest).
* Eye closure, eyeball visible at blink 1 (eye-ID renders, 800 x 400 at 0.3 m): real path 0.00 percent on all 12
  files; joints-only path 0.00 percent except the smith's LOD1 (0.48) and Quest (0.23).
* The new transition clips add 83 to 147 through-vertices per resident over their two clips (40 to 77 per clip, the
  range of the other clips; the elder's entry, which holds both her seated and carving layering, is the highest).
* Checks run on the final files: 54 of 54 character tests, the Quest (ES2020) and desktop (ES2022) strict
  typechecks of the shared character modules, `npm run build` (both apps) and `npm run check:sync`.

### Corrections to earlier sections

* Section 14, foot contacts: "swing feet clear the ground by at least 1.8 cm" is the solver's target away from
  contact, not a measured minimum. Over the middle 60 percent of each walk swing the lowest sole point clears
  1.6 to 2.0 cm on the published files (round 2 critic: 1.4 to 2.8 cm on the round 1 files).
* Section 14, the elder's stick: the planted tip was 2.1 to 2.2 cm under the ground in round 1, not 0.0 cm; the
  resting stick now leans against her knee and is put there and taken back in `work_enter` and `work_exit`.
* Section 14, the twirl ("passes close to her cheek"): superseded by the rework above.
* `strokeSeconds` (carving) marks the end of each cut; the blade rides the spoon for the 0.35 s before it.
* Section 15, posed hands: superseded by the figures above (walk, start, stop, talk and the new transitions are
  clear; the remaining crossings are listed below).

### Not fixed in this pass

* The elder's hands still cross her cloak in `sit_down` (right hand, 5 of 27 sampled frames, on its way to the knee)
  and `stand_up` (left hand 8 and right hand 1 of 23, as the shoulder cape swings forward over the stick hand), and at
  the top of each cut in `work_carving` the knife hand's wrist rises just under the cape's front hem (8 of 41 frames,
  9 to 19 vertices at the wrist). Moving the carving 3 cm forward did not change it; the cape needs a carving pose
  further from the chest or cloth that yields.
* The spinner's twirl still lifts the fibre wrist 5.3 cm above the shoulder joint and needs the forward lean.
* The joints-only blink leaves 0.48 and 0.23 percent of the smith's eyeball visible at the inner lower corners on LOD1 and Quest. The morph path, which the shared adapters use on every level, closes completely; the calibration's ray test no longer sees the eyeball in Blender, so the remainder comes from the export's four strongest influences or the closer camera. The runtime test allows 1 percent.
* Not done: merging the child's bellows nodes for Quest draws (#21), a per-platform packaging filter (#33), seated
  cloth correctives for the elder (#29). The actor owner still needs patches 1 to 5 (Codex's files).
* The elder's resting stick stands across the front of her left side while she carves; it is clear of her hands and
  tools (at least 7 cm) but can hide part of the carving from a camera on her left.
* LOD builds are not repeatable (10 to 20 triangles), so every motion rebuild republishes all levels.
* Software rendering in headless Chromium only: not headset, comfort or performance evidence.
