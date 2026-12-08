# Blood and gore system

Crownfall's captures are short melee duels between living warriors. The Combat Director
(`web/src/scene/combat/`) decides and plays the fight. The **Gore Director**
(`web/src/scene/gore/`) decides what that fight leaves visible: spray, wound, stains, pool.

This document covers the architecture, the decisions behind it, the budgets, the lifecycle,
the scope of Milestone 01 ("First Blood"), Milestone 03's wound masks ("Wounded Warriors") and
what later milestones add.

## The rule that stays intact: a capture is not necessarily a death

A chess capture removes a piece from the board. It does not say what happened to the person.
Ordinary matches, high-stakes Gambits, captivity and true deaths can each have a different
consequence, and that consequence is decided by the story and campaign systems, never by an
animation.

- **Classic play: blood is presentation only.** Every `GorePlan` carries
  `consequence: "presentation"` and nothing else about the character. No plan records an
  injury, a scar or a death. Everything it shows is removed by Undo and by reset.
- **A King is never captured.** Checkmate is not a kill: the Gore Director returns an empty
  plan for a King (`silent: "king"`), exactly as the Combat Director refuses to direct one.
- **Persistent scars follow story outcomes** (Milestone 05), assigned by the campaign, never
  because a bloody sequence happened to play.
- **Gore never changes chess.** It is driven by a capture that has already been decided. It
  adds no outcome, delays no move beyond the fight that was already playing, and may be
  turned down (Violence Intensity) or off (menu board) without the game changing.

## Decisions

1. **No new dependency in Milestone 01.** Droplets are a small pooled system: one
   `InstancedMesh`, shared geometry and material, fixed capacity per quality preset, no
   allocation per burst. It sits behind `ParticleBackend` (`emit`, `update`, `clear`,
   `dispose`, `object`), so three.quarks can replace it later without touching the rest.
2. **Procedural only.** Stain, pool and wound shapes are seeded noise in shaders. No image
   generators, no downloaded textures, no texture files at all.
3. **The Gore Director is pure and deterministic.** `planGore(event)` imports no three.js and
   reads no clock: the same `GoreEvent` gives the same `GorePlan`, bit for bit.
4. **Surfaces decide.** The `ImpactResolver` maps contact anchor plus rig to a surface. A
   shield never bleeds, armor without a breach never bleeds, only a killing contact breaches.
5. **Droplets do not depend on the frame rate.** Flight is the closed-form path of gravity
   with linear drag, so landings are known when the plan is made. Stains come from the plan,
   never from collision tests in the frame loop.
6. **Thin rendering modules**, each owning one shared GPU resource.
7. **One lifecycle**, a ledger keyed by ply and impact id.

## Architecture

```
Combat Director ──▶ decisive contact ──▶ GoreEvent
                                           │
                     ImpactResolver ◀──────┤   (pure)
                     GoreQuality    ◀──────┤   (pure)
                     GoreProfiles   ◀──────┤   (pure)
                                           ▼
                                    GoreDirector.planGore ──▶ GorePlan      (pure)
                                           │
                                    GoreLedger  (fight clock, ply, impact id) (pure)
                                           │ GoreSink
                                    GoreSystem  (three.js façade)
                    ┌───────────────┬──────┴────────┬────────────────┐
              BloodParticles   BloodDecals    WoundRenderer      BloodFlow
              (droplets, mist) (stains, pool) (wound, weapon)    (drips, pool start)
```

| File | three.js | What it does |
| --- | --- | --- |
| `GoreTypes.ts` | no | `GoreEvent`, `GorePlan` and their parts; `goreSeed`, `impactIdOf` |
| `GoreQuality.ts` | no | `goreBudget(quality, intensity)`, `GORE_CAPACITY` |
| `GoreProfiles.ts` | no | Injury style by weapon (Milestone 01: the Pawn's spear) |
| `ImpactResolver.ts` | no | `resolveImpact`: surface, material, breach; a region table per figure (`wp`, `bp`, `<kingdom>.<kind>`), with what each limb's cut goes through |
| `ballistics.ts` | no | `flightPosition`, `flightVelocity`, `landingTime` |
| `GoreDirector.ts` | no | `planGore`, `expandSpray` |
| `GoreBuffers.ts` | no | `ParticleBuffer` (ring), `DecalBuffer` (cap, oldest fade, removal by impact) |
| `GoreLedger.ts` | no | `begin`, `land`, `bodyGone`, `update`, `undoTo`, `cancel`, `reset`, `dispose` |
| `SkinDecal.ts` | no | `projectSkinDecal`, `raycastPosed`, `skinPoint`: projection with skin-weight transfer |
| `SurfaceDecals.ts` | yes | `woundDecal`, `splashDecal`, `weaponDecal`: decals on skinned bodies and rigid props |
| `BloodParticles.ts` | yes | Droplets stretched along velocity, mist |
| `BloodDecals.ts` | yes | Instanced quads on the board: stains and pools |
| `WoundRenderer.ts` | yes | Wound quad on the torso bone, smear on the spearhead |
| `BloodFlow.ts` | yes (types) | Drips during stagger and fall, pool start |
| `GoreSystem.ts` | yes | The one object the scene talks to; `wound` is the one place a body is wounded |
| `woundMaskPlan.ts`, `WoundMasks.ts`, `woundMaskShader.ts`, `goreTiers.ts` | some | The wound masks (Milestone 03) and the tiers: see below |

The pure half is tested by `shared/play/gore-director.test.ts` (`npm run test:play`).

### GoreEvent (input)

`impactId` and `seed` (`goreSeed(fightSeed, contactId)`, where the fight seed is the Combat
Director's `combatSeed` and the contact id is the choreography's, e.g. `"kill"`); `ply`;
`attacker` (kind, kingdom, weapon); `defender` (kind, kingdom, shield); `contact` (world
point, surface normal, blow direction, anchor `torso | head | shield | weapon | ground`);
`power` (the combat plan's) and `outcome` (`kill | blocked | glance`); `intensity` and
`quality`; `flags` (`menuBoard`, `reducedMotion`, `tactical`); optional `board` (top, tile),
`rest` (where the body is expected to lie) and `killer` (the attacker's torso, which what
flies back out of the wound is aimed at).

A fight is deterministic from the move list, so the event is too: Undo then the same capture,
or a replay, rebuilds the identical event and therefore the identical blood.

### GorePlan (output)

- `surface`: what was hit and whether it was breached.
- `sprays`: timing, origin, cone axis along the blow, half-angle, droplet and mist counts,
  speed and droplet size ranges. Ids: `spray` (at the contact), `spurt` (a weaker second
  pulse, full intensity), `drip` (single slow drops while the body staggers and falls).
  Droplets are not stored: `expandSpray(spray, top, visit)` regenerates each one from the
  spray's seed with a stateless hash, with its landing already solved, into one reused object.
- `stains`: position, radius, rotation, stretch, shape seed, and the time it appears (its
  droplet's landing). The first is always the stain under the wound.
- `wound`: anchor, offset in the contact frame and resulting world point, normal, size,
  kind (`stab`, `pierce`, `bite`, `slash`, `tear`, `crush` or `burst`: the source's, else the
  weapon's), how long it runs, and `mask`: what it paints into the figure's wound mask
  (Milestone 03), or null.
- `pool`: planned centre under the body, delay after the landing, growth time, maximum
  radius, `grooveBias` (how much further blood runs along the lines between squares).
- `weaponStain`: on the spearhead; lingers for a few seconds or until Undo.
- `splashes`: decals on the weapon (distance back from the tip) and on the attacker (the
  direction a droplet leaves the wound in); size and shape seed.
- `silent`: `menu`, `king` or `no-breach` when the plan is empty.

### ImpactResolver

| Contact | Result |
| --- | --- |
| Shield, wood | splinters, no blood |
| Shield, iron | sparks, no blood |
| Weapon (parry) | sparks, no blood |
| Torso or head, not the killing contact | stays on the surface, no blood |
| Torso or head, killing contact, weapon gets through | breach: wound and spray |
| Torso or head, killing contact, armor holds | sparks on mail or plate, no blood |

Breach is `outcome === "kill"` and `penetration(weapon) × power ≥ armor(region)`.

Region tables (`RIG_REGIONS`) are per figure: each of the four kingdoms' six, authored from studio renders of
the rigged figures (front, back and a head close-up on neutral grey) rather than from what a class "usually" wears.
The two Pawns keep the ids of the combat-v1 clip library they were first authored with, `wp` and `bp`; every other
figure is `<kingdom>.<kind>` (`sun.n`). Torso and head answer a blow; `cut` answers a limb taken off (below,
Dismemberment). A kingdom the tables do not know would resolve through a table per piece class.

#### What each figure wears

| Figure | Head | Torso | Cut at neck, shoulder, elbow, hip, knee | Shield |
| --- | --- | --- | --- | --- |
| Aethelgard Pawn (`wp`) | kettle hat, plate 0.8 | short mail shirt over a gambeson, mail 0.35 | cloth, mail, cloth, cloth, cloth | iron |
| Aethelgard Rook | great helm, plate 1.3 | full plate, 1.3 | plate throughout | wood (painted) |
| Aethelgard Knight | armet, plate 0.8 | full plate under a tabard, 0.8 | plate throughout | wood (painted) |
| Aethelgard Bishop | hood, bare face, cloth 0.15 | robe over a hauberk, cloth 0.35 | cloth, mail, cloth, cloth, cloth | none |
| Aethelgard Queen | bare under a tiara, skin 0.1 | plate cuirass, 0.8 | skin, plate, plate, cloth (skirt), plate | none |
| Aethelgard King | bare under the crown, skin 0.1 | full plate, 1.1 | skin, plate, plate, plate, plate | none |
| Solforiz Pawn (`bp`) | turban and respirator, cloth 0.2 | leather vest under a scarf, cloth 0.15 | cloth throughout | wood (leather face) |
| Solforiz Rook | sealed iron helm, plate 1.3 | heavy plate, 1.3 | plate throughout | iron (riveted steel) |
| Solforiz Knight | turban, goggles, face wrap, cloth 0.3 | leather lamellar under a mantle, cloth 0.35 | cloth throughout: no mail anywhere | wood (leather face) |
| Solforiz Bishop | hood and respirator, cloth 0.15 | robes, cloth 0.15 | cloth, cloth, cloth, cloth, plate (greaves) | none |
| Solforiz Queen | headdress and veil, cloth 0.2 | copper breastplate, plate 0.7 | cloth, cloth, plate (vambraces), cloth, plate | none |
| Solforiz King | gilded sun helm, plate 1.0 | gilded plate, 1.1 | plate throughout | none |
| Korvenia Pawn | shako, cloth 0.2 | wool coat, cloth 0.2 | cloth throughout | none |
| Korvenia Rook | fur busby, cloth 0.25 | coat and leather apron, cloth 0.3 | cloth throughout | none |
| Korvenia Knight | steel helmet, plate 0.8 | steel cuirass, plate 0.8 | cloth throughout: the steel stops at his chest | none |
| Korvenia Bishop | bicorne, cloth 0.15 | long coat, cloth 0.15 | cloth throughout | none |
| Korvenia Queen | bare under a circlet, skin 0.1 | gown, cloth 0.2 | cloth throughout | none |
| Korvenia King | bare under the crown, skin 0.1 | uniform coat, cloth 0.3 | cloth throughout | none |
| Kwind-09 Pawn | helmet and gas mask, plate 0.6 | quilted greatcoat, cloth 0.3 | cloth throughout | none |
| Kwind-09 Rook | sealed helm, plate 1.3 | powered plate, 1.3 | plate throughout | none |
| Kwind-09 Knight | visored helmet, plate 0.7 | light plates over a padded suit, plate 0.55 | cloth, cloth, cloth, cloth, plate (knee cops) | none |
| Kwind-09 Bishop | bare, a headset, skin 0.1 | long coat, cloth 0.25 | cloth throughout | none |
| Kwind-09 Queen | bare, skin 0.1 | fitted coat, cloth 0.2 | cloth, cloth, plate (gauntlets), cloth, cloth | none |
| Kwind-09 King | bare, skin 0.1 | heavy coat, cloth 0.3 | cloth throughout | none |

A killing blow finds the gaps in plate, so plate that a sword's kill can open sits at 0.7 to 0.8 (a sword at the
Knights' power 1.1 reaches 0.83); the Rooks' and the sovereigns' plate at 1.1 to 1.3, which only a point or a heavy
head gets through; a mace never opens plate. A pauldron on a cloth sleeve does not make the arm plate: the cut column
is the layer all round the limb where it comes off. A crown is not a helm.

### Droplet flight

`dv/dt = g − k·v` has the closed form

```
p(t) = p0 + (v0 − vT)(1 − e^(−kt))/k + vT·t        vT = (0, −G/k, 0)
```

`landingTime` solves `y(t) = BOARD_TOP` by bracketing and a fixed number of bisections (no
tolerance loop, so it is bit-identical for identical input). The vertex shader of
`BloodParticles` evaluates the same expression from the launch state and a clock uniform:
nothing is integrated per frame, on the CPU or the GPU. A droplet is drawn until its planned
landing time and its stain appears at that moment, at the planned point.

### Rendering

- **BloodParticles.** One `InstancedMesh`. Per instance: origin, velocity, (birth, life,
  size, drag), (kind, shape). A burst writes these once into a ring buffer. Drops are
  stretched along their screen-space velocity; mist is a soft puff that swells and fades.
- **BloodDecals.** One `InstancedMesh` of quads 4 mm above the board. The material is a
  `MeshStandardMaterial` with the mask patched in (`onBeforeCompile`), so blood takes the
  board's lights, shadows, fog and tone mapping. Fresh blood is dark red with low roughness
  (the scene's own lights and environment give the sheen); it dries to a darker, rougher
  mark (stains over about 18 s, pools long after they stop spreading). Stains are irregular
  blots with satellite specks; pools spread unevenly from the centre over about 7 s and
  gather along the square borders: the blood reaches a line, then keeps creeping along it
  after the open stone has stopped taking it, each line a different, seeded distance. So the
  marks read from the home camera, a pool has a dark, saturated core, a thinner brighter rim,
  and a wet sheen (a deep-red grazing term, a lip highlight and a soft glint towards the
  arena's key light, `setKeyLight`) that dries away with it.
- **SurfaceDecals + SkinDecal.** Blood on surfaces that are not the flat board.
  - *The wound, skin-bound.* A decal is projected onto the defender's skinned mesh as it is
    posed on the contact frame (posed vertices come from `SkinnedMesh.getVertexPosition`).
    Three's `DecalGeometry` does not report which triangle an output vertex came from, so
    `SkinDecal.ts` does the same box clipping while carrying each vertex's barycentric
    position in its source triangle. Each decal vertex takes that triangle's skin indices
    and weights blended by the barycentric weights (the four strongest, renormalised), and
    is moved back to bind space through the inverse of its own blended bone matrix. The
    result is a `SkinnedMesh` bound to the same skeleton with the same bind matrix: it lies
    on the surface and bends with the body through the stagger and the fall. Only triangles
    facing the projector are taken.
  - *Splashes on the killer.* A planned droplet thrown back from the wound is ray-cast
    against the attacker's posed skinned meshes; where it first lands, a small skin-bound
    decal. Nothing if it misses.
  - *Marks on the weapon.* `DecalGeometry` itself on the spear's rigid meshes (head, then
    shaft), moved into the mesh's frame and parented to it, facing the camera side.
  - Geometry is built once per impact, never per frame, and capped by the budget below.
    Building it means skinning the whole figure once on the CPU on the contact frame. On the
    generated Pawn sculpts, in the software-rendered test browser under load, that measured
    about 60 ms for the wound and 40 ms for a splash on the attacker; it has not been
    profiled on real hardware. If it shows as a hitch there, the next step is to skin only
    the vertices near the contact (the low preset already avoids it entirely).
- **WoundRenderer.** Owns every mark on a figure and the one material they share (it
  compiles skinned and rigid variants of the same shader). Decal meshes are adopted and
  their geometry disposed when the impact is undone, reset, or the body leaves. The
  fallback wound, used on the low preset or when the projection finds no triangles, is a
  pooled quad parented to the defender's torso bone; the fallback weapon stain is a small
  camera-facing smear on the weapon socket. A wound is a dark slit, a soaked halo, and a
  run of blood down the body. Since Milestone 03 the wound itself is painted into the
  figure's wound mask wherever the figure can wear one: the skin-bound decal and the quad
  are only the fallback where it cannot (no renderer, a figure without UVs).
- **BloodFlow.** Releases planned drips into the droplet pool and starts the pool decal.

Draw calls added: one for droplets (only while any are in the air), one for all board marks,
one per live wound, splash or weapon mark.

## Budgets

Graphics quality and Violence Intensity are independent. Quality bounds cost; intensity
chooses how much is shown. Neither changes a capture's outcome.

Cinematic intensity, blow of power 1 (`goreBudget`):

| Preset | Droplets (cap) | Stains | Drips | Pool | Particle pool | Board marks per match |
| --- | --- | --- | --- | --- | --- | --- |
| low | 8 (12), no mist | 2 | 0 | static, 0.27 sq | 48 | 24 |
| medium | 22 (32), 2 mist | 3 | 2 | spreads, 0.30 sq | 128 | 48 |
| high | 40 (60), 4 mist | 4 | 3 | spreads, 0.33 sq | 256 | 96 |
| ultra | 52 (80), 5 mist | 4 | 4 | spreads, 0.34 sq | 320 | 160 |

Decals on figures (geometry built per impact). The wound is painted into the figure's wound
mask on every preset (Milestone 03, sizes and costs below); the column says what stands in for
it where no mask can be painted:

| Preset | Wound, without a mask | Splashes per capture |
| --- | --- | --- |
| low | quad on the torso bone | none (a plain smear on the spearhead) |
| medium | skin-bound decal | 2: spearhead, attacker's armour |
| high, ultra | skin-bound decal | 3: spearhead, attacker's armour, shaft |

Splashes share the weapon stain's lifetime (6 s at cinematic, until Undo or reset at full).
At most `2 × wounds` decal meshes are alive at once; past that the oldest is released.

Intensity:

| Intensity | Shows |
| --- | --- |
| minimal | One small stain under the contact. No droplets, wound, pool or weapon stain. |
| cinematic (default) | Spray, wound, stains, pool; the weapon stain fades after 6 s. |
| full | 1.5× droplets (never over 80), twice the mist, a second pulse, one more stain (at most 5), one more drip, a pool 1.25× wider, the weapon stain lingering until Undo or reset. |

Modes:

| Mode | Result |
| --- | --- |
| Menu board (`silentBoard()`) | Nothing. |
| Reduced motion | No flying droplets, mist or drips. Stains appear at once in the same places; the pool appears at full size at the landing; the wound does not run. |
| Tactical view | Stains only. |

Droplet count scales with power (`0.55 + 0.45 × power`, clamped). The particle pool holds two
overlapping captures at full intensity. Past the board-mark cap the oldest marks fade over
2.5 s. These are starting numbers from the creator's brief (desktop high: 30 to 80 droplets
per major hit, 2 to 5 ground marks per capture) and are to be reset by profiling.

## Lifecycle

`GoreLedger` keys everything by ply and impact id and runs on the clock it is fed through
`update(delta)`: the same frame delta that drives both skeletons and the pair's
`CombatSession`. A stalled frame delays blood and fight together.

| Call | When | Effect |
| --- | --- | --- |
| `begin(event)` | the decisive contact | plans; wound, weapon stain and first spray at once; later sprays, each stain and each run of blood down the body at their planned times |
| `land(impactId, at?)` | the body lands (with the gore sound) | the pool starts, at the planned centre or the body's real resting point |
| `bodyGone(impactId)` | banish | a wound decal or quad leaves with the body; a wound mask, and the runs of blood still being painted into it, stay on the body until the figure has gone; stains and pool stay |
| `update(delta)` | every frame | fires what is due |
| `undoTo(ply)` | Undo, rewind | removes everything left by later plies, at once, including what was still waiting on the clock |
| `reset()` | new game | nothing remains |
| `dispose()` | engine disposed | frees every shared GPU resource |

`begin` for ply N first removes anything from ply N or later, so a capture replayed after an
Undo, or a replay stepping back, can never leave two sets of blood. Blood stays on the board
after the body is banished, until Undo or reset.

## Milestone 01: First Blood

Scope: a Pawn takes a Pawn, on the two rigs with authored combat clips (Aethelgard `wp`,
Solforiz `bp`). Korvenia's musket Pawn keeps today's capture and shows no blood yet.

- One synchronized, directional spray at the decisive contact.
- A puncture wound on the victim's torso that travels with the body.
- Stains on the board where droplets land.
- A pool that starts spreading under the body when it lands, in step with the existing
  landing sound (`captureLayers(...).gore`).
- Reproducible on replay, removed on Undo.
- A Violence Intensity setting (minimal, cinematic, full; default cinematic) in both menus.

### Wiring (`sceneEngine.ts`)

| Moment | Where | Call |
| --- | --- | --- |
| The killing blow lands | `playDirectedCombat`, `host.impact` → `drawBlood` | `gore.begin(event, { wound: torso bone, weapon: socket })` |
| The body reaches the stone | `slay`, at the death clip's `land` marker, with `audio.goreSplat` | `gore.land(impactId, where the torso lies)` |
| The body is banished | `host.clear`, before `banish` | `gore.bodyGone(impactId)` |
| Undo | the controller's `rewind` event, before `rebuildPieces` | `gore.undoTo(sanList.length)` |
| New game | the controller's `reset` event | `gore.reset()` |
| The fight is cut short | `playDirectedCombat`'s `finally` | `gore.cancel(impactId)` |
| Any rebuild of the figures | `rebuildPieces` | `gore.releaseFigures()` (wounds come off the bones first, and every wound mask goes) |
| Every frame | beside `combatDirector.update` | `gore.update(delta)` |
| A Pawn duel with no fight shown (reduced motion, tactical map, cinematics off) | `animateMove`'s plain capture branch | `gore.begin` with nothing to fly, then `land` and `bodyGone` at once: stains (and, outside the tactical map, a static pool) |

The ply is the length of the move list with the capture on it, so after an Undo the list is
shorter than the capture's ply and `undoTo` removes its blood. The event's seed is
`goreSeed(plan.seed, "kill")`; the contact point is the torso bone pushed out to the surface
the spear came through (`surface.surfaceOffset`), or, where the contact fit forecast the
spear meeting the torso (`sweptContact.ts`, the `kill` forecast) and the body is still where
it was read, that forecast's point and normal. `PieceView.goreAnchors()` exposes the torso
bone and the weapon socket.

**The landing.** `slay` waits to `victim.deathPlan().land` (when the body reaches the floor
in this fight: the clip starts part-way in and runs faster than authored), then plays the
gore sound, kicks up the dust and starts the pool, then lets the rest of the clip play out.
The plan's `fall.*` cue is held by `EngineCombatStage` until that same frame, at 0.6 of its
authored level so the kill stays the loudest cue; the thud, the splat and the pool are one
moment. Nothing of the blood waits on the pair's clock after the landing: the session closes
once the square is taken, and the pool runs on the frame delta.

**The flash.** A directed kill is watched from the duel camera's distance, where the old
white impact flash covered the victim on the frames the spear goes in. For Combat Director
fights only: where the blow draws blood there is no flash and no orange sparks at all (the
weapon entering and the spray are the impact), and the old red spark burst of `slay` is
dropped; where it does not (menu board, minimal intensity, a non-Pawn fight) a small flash
(`0.8 × power`, 0.1 s) follows two frames after the contact. The stone's own flash
(`strikeImpact`) takes 0.45 of its strength, also for the reduced-motion capture. Sparks on a
shield or a parry are the choreography's and are unchanged; captures the Director does not
play are unchanged.

### The setting

Violence Intensity lives in `shared/menu/violence.ts` (levels, default, copy, the settings
row) and is consumed by both menus' General page. Desktop stores it in its preferences and
hands it to the match (`SceneEngine.setViolenceIntensity`). Quest stores and shows the same
row; it has no match in this build and the row says so.

## Milestone 03: Wounded Warriors (wound masks)

Every wound a blow, a spell, a summon or a ball opens is painted into the victim's own **wound mask**, and the figure's
own materials show it. The technique is zulubo's SkinGore (MIT, from Vertigo 2), ported to three.js; the look is
procedural and Crownfall's. No texture or asset of SkinGore's is used. Its licence is
`main game/public/licenses/SkinGore-MIT.txt`, and the three files adapted from it say so in their first line.

| File | three.js | What it does |
| --- | --- | --- |
| `woundMaskPlan.ts` | no | What one wound paints (`planWoundMask`), per kind and Violence; `WOUND_MASK_BUDGET`; the channels; costs |
| `WoundMasks.ts` | yes | The masks: render targets, the bake and the dilation, each paint's pose, gates, lifetime |
| `woundMaskShader.ts` | no | The chunks the sculpt's materials show the mask with, and their uniform block |
| `goreTiers.ts` | no | The tier a kill is (`goreShow`): it sizes the mask and opens the interiors |

### How a wound is painted

1. **The plan** (`planGore` → `wound.mask`, pure): the wound's kind and its strokes in the wound's own frame, its runs
   of blood and when each comes, the tier, the mask's size, and whether the interiors open. The same event gives the
   same plan, bit for bit (`shared/play/wound-mask.test.ts`).
2. **The bake** (GPU): the figure's skinned mesh is drawn unwrapped (`gl_Position` from its UV) into a hit buffer the
   size of the mask, its vertices skinned by three's own chunks (`skinning_pars_vertex`, `skinbase_vertex`,
   `skinning_vertex`), so each texel knows where on the posed body it stands, in world space, and is lit by how near
   the stroke is there (a cone, linear in distance, so the filtered mask keeps its contours where the display cuts
   it). A stroke is a prism through the body: across the surface a blob, a capsule along a cut, or a broad ragged
   patch; along the wound's outward normal (from the anchor bone, the torso, through the wound) it reaches
   from the bone to a little in front of the wound's point. So the surface is reached wherever along the normal the
   contact point actually lies (the events place it from the torso bone or a fitted forecast, a few centimetres either
   way), and the far side of the body never is. Each covered texel is marked in alpha.
3. **The dilation**: one pass fills the texels just outside each UV island from their covered neighbours (two rings)
   and adds the result into the figure's mask (additive blending, 8 bits a channel, saturating).
4. **The display**: the sculpt's materials sample the mask (through a cubic B-spline, four bilinear taps, so a mask
   magnified on a close shot keeps round shapes). Like the char, it is uniforms on the figure's one shared
   block and lines in the one patch `installDissolve` gives the sculpt (never the props: their UVs are not the body's),
   placed before the char in every chunk, so the burn-away, the Claiming's dissolve and opacity, the rim light, the hit
   flash and the char all run on what it produces, and a burning husk chars over its wounds. The program key is
   `dissolve-char-<bias>-wound-uv` for the sculpt: one program whether or not the figure is wounded.

Each paint is two draws (one per sculpt mesh, and the dilation), drawn at the next frame's `GoreSystem.update`,
before the frame itself. Every paint keeps the pose it was made on (the bone matrices and the mesh's frames, about
1.7 KB), so a mask can be painted again exactly: when one of its impacts is taken back while others stay, or when a
wound of a higher tier needs a larger mask. Same events, same masks.

The mask's channels (for whoever deepens them; `WOUND_MASK_CHANNELS`):

| Channel | Name | What it holds |
| --- | --- | --- |
| r | open | the wound: torn flesh past about 0.35 |
| g | blood | blood on the surface: the soak round a wound and the runs down from it |
| b | deep | how deep it goes: the dark core where it is high (with the opening); with opened interiors the layers inside, the bone at the bottom, and the sink |
| a | cover | 1 wherever the bake reached (the dilation's coverage); nothing reads it for the look |

### What each wound looks like

Sizes are multiples of the wound's size (about 0.06 of a square for a blow of power 1, a seventh of a Pawn's height):

| Kind | Who opens it | Stroke | Opening, soak (radius) |
| --- | --- | --- | --- |
| stab | the spear, the lance (a Pawn's duel) | blob | 0.45, 0.70 |
| pierce | the ice spells' blades, the wyvern's talons, a ball | blob | 0.40, 0.75 |
| bite | the wyvern's jaws, some of the undead | short oval | 0.50, 0.80 |
| slash | a sword, an axe, the shadow colossus's sabre | capsule 2.6 long, diagonal | 0.20, 0.50 |
| tear | the undead, the wyvern shaking its prey | capsule 1.8 long, raking down | 0.32, 0.70 |
| crush | a mace, a staff, a fist | broad, ragged | 0.75, 1.00 |
| burst | the field gun's solid shot | broad, ragged | 0.95, 1.20 |

On the body: the paint under blood soaked dark crimson into skin and cloth round the wound, darker and wetter where
it is thick; a torn, dark rim with the cloth frayed across it (torn cloth is tier 1, so every kill has it; the figures
are single-material sculpts with no cloth flag, so it is shading over the mask, not real cloth); torn wet flesh
inside, striated by noise fixed to the sculpt's rest pose; and a near-black core. The noise gives a 64-texel mask a
torn edge at full resolution and does not swim as the body moves. Fresh blood and flesh are wet (low roughness) and
dry over about half a minute to a duller finish; blood over steel stops shining like steel; the normal is bent by a
height (the rim lifted, the flesh and core sunk) through screen-space derivatives.

Violence:

| Setting | Wound |
| --- | --- |
| Minimal | none |
| Cinematic | the strokes above; one run of blood, painted in as many steps as the preset affords (`WOUND_MASK_BUDGET.runs`) |
| Full | strokes 1.15× wider, blood 1.3× wider and fuller, deeper cores, wetter; runs 1.5× longer in one step more, and a second rivulet |
| Full, tier 2 or 3 (`goreShow(...).interiors`) | and the interiors open: a pale ring of fat inside the edge, muscle, bone glimpsed at the bottom, and the deepest part of the surface sunk in along the normal (2.5% of the figure's height at most; the rest pose is displaced before skinning, so the sink moves with the body) |

The runs follow gravity as the body then hangs: each is painted from where the wound is at that moment (it rides on
the anchor bone) straight down the surface. A body that has fallen face up does not run; one lying on its side runs
across itself. Under reduced motion the run is painted at once.

So the wounds accumulate: the Glacial crown's entry and exit wounds and their second bleed at Full each paint over the
others; the undead's tearing and biting (up to eleven wounds at Full on Ultra) build up over the body; the wyvern's
talons, bite and tears; a spear's thrust; a sabre's cut. The masks are kept per figure, so the board can hold several
wounded bodies at once.

### Sizes and costs per tier

The mask's side is the gore tier's (`goreTiers.ts` `goreBudget(tier, quality).mask`); a figure keeps the largest
tier it has been hit at (a larger mask is painted again from every paint's pose):

| Tier | Low | Medium | High | Ultra |
| --- | --- | --- | --- | --- |
| 1 ordinary combat | 64 | 64 | 128 | 128 |
| 2 executions | 64 | 128 | 128 | 256 |
| 3 fatalities | 128 | 256 | 256 | 256 |

| Preset | Masks alive at once | Run paints per rivulet (Cinematic, Full) | Dilation rings |
| --- | --- | --- | --- |
| Low | 3 | 1, 2 | 2 |
| Medium | 4 | 2, 3 | 2 |
| High | 6 | 3, 4 | 2 |
| Ultra | 8 | 4, 5 | 2 |

- **Memory**: RGBA 8-bit, no depth: 16 KB a mask at 64, 64 KB at 128, 256 KB at 256, plus one hit buffer of each size
  in use (shared by every mask) and at most two freed masks of each size kept for the next figure. A board's worst
  case on Ultra (eight masks at 256) is about 3 MB.
- **Draw calls**: two per paint (one per sculpt mesh, and the dilation), only on the frames a wound is opened or a run
  is painted; nothing per frame afterwards: the figure's own materials draw the wound. A Pawn's duel at Cinematic on
  Low is one stroke and one run: 4 draws over two and a half seconds. At Full on High: one stroke and two rivulets of
  four runs each, 18 draws over four seconds. The undead at Full on Ultra: eleven wounds, up to about 120 paints
  (240 draws) over the rite, a few a frame. Painting again (an impact taken back, a mask grown) draws every paint the
  figure keeps once more, on one frame.
- **Shading**: on a wounded figure only, the gates (twelve prisms at most) per fragment, and inside them four mask
  taps and four noise lookups; every other figure skips it on a uniform. The sink adds one vertex texture fetch
  where interiors open.
- **Time**, measured in the software-rendered test browser (SwiftShader; not profiled on real hardware), on a Solforiz
  Pawn at 128 texels: opening a wound reads the pose (the bone matrices, no skinning on the CPU) and places its
  gates in 0.7 to 0.9 ms; submitting its paint takes 0.5 to 1.6 ms on the next frame, and the software GPU finishes
  it in about 12 ms. The first paint of a session also compiles the bake and dilation programs (about 80 ms there,
  once). The skin-bound decal it replaces skinned the whole figure on the CPU on the contact frame: 22 to 47 ms for
  the wound in the same browser (86 ms under load).

### The figures' UVs

All 24 figures (Solforiz, Korvenia and Kwind-09 in `main game/public/models/`, and Aethelgard's six from the generator
in `web/src/assets/generated.ts`) are one skinned mesh with one material and one UV set (`TEXCOORD_0`, inside the unit
square), so the mask uses the first set (SkinGore uses the second where there is one; `woundUvSet`). No triangle is
flipped (mirrored) and no island overlaps another: at 256 texels at most about 1% of the covered texels (427 on
Aethelgard's Queen, none on Kwind-09's Pawn) hold surface points more than 6% of the figure's height apart. But the
generated atlases are packed tightly from many small islands: at 64 texels 9% (Kwind-09's Pawn) to 32% (Aethelgard's
Queen) of the covered texels are shared by places that far apart, at 128 under 1% to 7%, and many small parts
(fingers, beads, a headdress's feathers) own no texel centre at all. Painted naively, the seam dilation and the
bilinear filter carried a wound onto far parts: a soak painted on a Solforiz Pawn's belly showed again on its
headdress, arms and legs over another 28% of its own area at 128 texels, 47% at 64.

It bit, so it is handled: the materials show the mask only inside **gates**, prisms round each paint in the sculpt's
rest space (the same shape as the stroke, through the bone nearest it, good to a few centimetres, which their radius
covers), per fragment from the rest position. Twelve per figure; more paints are merged two by two, each merge
covering both. The gates also give the soak a round, torn outline where the mask's texels would give it facets. The
pieces of a burst body (death/gibs) wear the figure's materials but not its wounds: their vertices are no longer in
the rest space the gates are in.

### Lifetime

| What | The mask |
| --- | --- |
| A wound is opened | painted into the figure's mask, made if it has none (a pooled target of the size) |
| The body falls, is thrown, carried, held on a spell's blades | stays on it |
| `bodyGone` (the banishing begins) | stays: it is the body's own surface, and the Claiming unmakes it with the body |
| The figure stands again in the tray (`PieceView.resetPose`) | gone |
| Undo: `undoTo` removes later impacts, then the rebuild frees every figure | gone with the figures (`releaseFigures`, `PieceView.dispose`) |
| An impact taken back while others stay on the same figure (a fight cut short, a replay stepping back) | painted again from the paints that stay |
| A summon's later wounds (`follows`) | painted over the earlier ones, which stay |
| New game, quality change, engine disposed | gone; every render target and material freed |
| Past the preset's masks alive at once | the oldest figure gives its mask up |

The gore system wounds no living figure today (a non-Pawn duel's blow is a glance and draws nothing); if it did, a
mask on a living figure would last as the wound decals did: until Undo, reset or a rebuild.

### The one hook

`GoreSystem.wound` (the ledger's sink) is the one place a body is wounded. Every source reaches it through
`gore.begin`: the Pawn's duel (`drawBlood`), a spell that runs the piece through (`spellWound`, kind `pierce`), a
summon (`riteWound`: talons pierce, jaws bite, the dead tear and bite, the colossus's sabre slashes; each rite names
its wound on `RiteWound.kind`), and now Korvenia's guns (`gunWound`: a ball pierces, solid shot bursts; not where the
field gun bursts the body, whose pieces bleed instead). All of them behind the Violence setting and the tiers: no
wound at Minimal, on the map or on the menu's board. Each event now says what kind of kill it is
(`GoreEvent.moment`: steel, powder, a spell or a summon; whether it mates or takes a side's last piece) and whether
capture fights are staged, for the tier.

The old wound decal and quad: the mask now draws the wound where the figure can wear one, so neither is laid there.
The evidence: the decal skinned the whole figure on the CPU on the contact frame (22 to 47 ms against the mask's 1 to
2 ms, above), lay over the surface as a separate mesh (one more draw call a frame for every live wound, a polygon
offset against the body) and was released when the banishing began, before the body had gone; the quad on the bone
floated off the surface as the body bent. Its run of blood is painted into the mask too, down the body as it really hangs. They stay as the fallback
where no mask can be painted (no renderer, a figure without UVs). The sprays, stains, pools, drips, the splashes on
the killer and the marks on the weapon are unchanged.

### Checks

`shared/play/wound-mask.test.ts`: the strokes per kind and Violence, the runs, the tiers' sizes through `planGore`,
interiors and cloth, determinism, the budgets and costs, the stroke's reach, drying, the ledger's runs and undo, and
the uniform block and the patch's order. In a browser: `getGoreStats().masks` (masks alive, paints kept, draw calls
spent, bytes held, sizes), and `PieceView.isWounded`.

### What is left of Milestone 03

- Stained weapons that keep their blood: the weapon's marks are still decals that fade (6 s at Cinematic, until Undo
  at Full); a mask on the props would keep them.
- Cloth and armour damage beyond shading: real torn cloth (geometry, alpha), dented plate, broken mail.
- Drips that follow animated bones: the drips still fall from planned points; a drip from the wound as it moves.
- Deeper interiors (tier 2 and 3): the mask's `deep` channel is ready for layered anatomy and a real opening.

## Three tiers

The creator's design (11 November 2026): how much of a kill is shown depends on what kind of moment it is. One pure
module decides it for every system that draws gore (`web/src/scene/gore/goreTiers.ts`, `goreShow`; tested in
`shared/play/gore-tiers.test.ts`).

| Tier | The moment | What it shows | Cost |
| --- | --- | --- | --- |
| 1 Ordinary combat | every capture fight, and every soldier a summon brings | weapon cuts, blood splashes, fabric damage, body reactions, persistent stains | low: built for a board or a battlefield full of fights |
| 2 Severe wounds and executions | a heavy weapon's kill (mace, axe), the fall of a major piece (Knight, Bishop, Rook, Queen), anything a Queen casts or summons | tier 1, and detached limbs, exposed wound interiors, physical body reactions, blood trails, lingering effects | medium to high |
| 3 Cinematic fatalities | rare and directed: a capture that gives mate, a Queen taking a Queen, a side's last piece beside its King | tier 2, and custom anatomy, close-up skeletal damage, internal views, detailed fluid blood, a directed sequence | the highest |

Caps: Minimal shows no gore (tier 0). Cinematic allows tier 2's trails and lingering but nothing is severed or opened and
no fatality plays. Full allows all three. Reduced motion and capture cinematics turned off allow tier 1 at most; the map
and the menu's board show none. The quality preset scales each tier's budget (`goreBudget`: the wound mask's size,
limbs severed, trails, fluid particles); on Low a fatality plays without its fluid.

Where each part stands:

| Part | Tier | System | State |
| --- | --- | --- | --- |
| Blood splashes, stains, pools | 1 | `GoreDirector`, `BloodParticles`, `SurfaceDecals`, `BloodDecals` (Milestone 01) | built |
| Body reactions | 1 | flinches, staggers, death clips (`pieces.ts`, the Combat Director) | built |
| Weapon cuts on the body | 1 | shader wound masks after SkinGore (Milestone 03, `WoundMasks.ts`) | built |
| Fabric damage | 1 | torn cloth over the wound masks: a frayed dark rim, blood soaked into the cloth | built as shading; real torn cloth to come |
| Physical body reactions | 2 | Jolt ragdolls and bursts (`death/ragdoll`, `death/gibs`) | built |
| Detached limbs | 2 | dismemberment after SkeletalMeshDestruction (hide the limb's bones, throw a cut piece): `death/sever`, see "Dismemberment" below | built |
| Exposed wound interiors | 2 | layered flesh and bone inside an opened wound mask | a first form built (fat, muscle, bone glimpsed, the surface sunk in, at tier 2 on Full); deeper anatomy to come on the mask's `deep` channel |
| Blood trails, lingering | 2 | trails off bodies, carried bodies and limbs; drips and spreading pools after | to come |
| Fatalities | 3 | the fatality director (`fatality/`): directed sequence, anatomy, X-ray skeletal damage, the wound channel, fluid blood; see "Tier 3: cinematic fatalities" | built |

The creator's references, and what may be taken from each (code under MIT is adapted with its copyright line kept, in
the header of the file adapted from it, and its licence in `main game/public/licenses/`; a repository with no licence is
read for its ideas only):

| Reference | Licence | Taken |
| --- | --- | --- |
| zulubo/SkinGore | MIT | the wound-mask technique (UV-space damage painted on the GPU) |
| Lim-Young/SkeletalMeshDestruction, Thyke/Dismemberment | MIT | dismemberment by hiding bones and throwing a cut piece, the no-collision launch, a held weapon dropped with its arm |
| gkjohnson/three-bvh-csg | MIT | possibly real geometric cuts for opened wounds; needs watertight meshes, which the figures may not be |
| NewKrok/three-particles | MIT | particle techniques for blood |
| dgreenheck/threejs-particle-fluids, APS4087/spill | MIT; none | GPU fluid methods only: both run on WebGPU, and the match draws with WebGL |
| mattvb91/rapierjs-ragdoll, DuskMoment/UnrealProcGore, Mustafa-Kum/ue5-dismamber-blood-system | none | ideas only: ragdoll set-up, runtime cutting, and the ownership split (combat owns ordinary hit feedback; the death flow owns severing, stumps, pooling and cleanup) |
| a Fab listing, 3dtexel blood splash decals | store licences | nothing unless the creator buys and supplies them |

## Dismemberment

From Milestone 05, brought forward at the creator's request: at Full, some killing blows take a limb off, Mortal Kombat
style. The technique is Lim-Young/SkeletalMeshDestruction's (MIT, Copyright (c) 2025 Lim Young; ported, not copied:
the files adapted from it say so in their first line, and its licence is `main game/public/licenses/SkeletalMeshDestruction-MIT.txt`).
The figure is never split where it is drawn. The limb's bones are hidden on it, collapsed to the joint as the plugin
hides a bone, and a piece cut from the posed skin is thrown from the same place with a linear and an angular impulse.

| File | three.js | What it does |
| --- | --- | --- |
| `death/sever/severPlan.ts` | no | the rule (with the kill's tier), the limb nearest the wound, the throw, the avoidance time, the stump's beats and their stains, the cut of the skin (`severSkin`), the skin the body wears without the limb (`stumpSkin`), what the cut shows in section (`cutSections`, `wornSection`), the stump's wound (`stumpWoundPlan`) |
| `death/sever/SeverSim.ts` | no (Jolt through `PhysicsWorld`) | the limb and what it held as bodies: a ghost for the avoidance phase, then solid; landings; rest |
| `death/sever/SeverSystem.ts` | yes | the cut on the figure, the skin it wears without the limb, the folded bones, the stump's cap, the flesh and the armour's section, the pieces, the blood, Undo; `paintStumpWound`, the stump's wound into the figure's mask |

### The rule

Decided once per kill, in the pure plan (`planSevers`, tested in `shared/play/sever-plan.test.ts`):

- **Only where the tiers allow it**: `goreShow(kill, settings, quality).sever`, which is tier 2 or 3 at Full only. So a
  limb comes off only when a major piece (Knight, Bishop, Rook, Queen) falls, a heavy weapon kills, a Queen summons, or
  in a fatality; never at Cinematic or Minimal, under reduced motion, with capture fights off, on the tactical map or
  the menu's board. A King is never captured.
- **Only with the physics deaths loaded**: the limb is a body in their world.
- **Only from a blow that cuts**: a blade's slash (the Knights' longsword and sabre, the Kings' greatsword and
  sunblade) or an axe's cleave (Solforiz's Dune Reaver's hooked cleaver), and a summon's tearing. A spear's thrust, a
  hammer or a maul, a kick, a shot, a spell that runs the piece through, and a burning never take a limb. The weapon
  each army and rank strikes with is `weaponOf` (its main hand in `weapons.ts`); how each weapon cuts is `WEAPON_CUT`.
- **How many**: a duel's killing blow takes one limb. A summon's tearings (a wound of power over 1, the contract's own
  word, `RiteWound`) take one each from its killing blow on, until the tier's budget for the preset is spent
  (`budget.severs`: 1, 2 on Ultra, up to 3 in a fatality). Its talons, its bites and the nicks before the kill only wound.
- **Which limb**: the head, upper arm (taken at the shoulder), forearm (at the elbow), leg (at the hip) or lower leg (at
  the knee) whose bone segment runs nearest the wound's point (`nearestLimb`): for a duel the killer's steel on the
  frame it lands, for a summon the wound the rite reports. A limb that shares bones with one already taken is passed
  over (an arm taken at the elbow keeps its upper arm, which stays).
- Seeded from the move list (`combatSeed(sanList, "sever")`), so a replay, or Undo and the same capture, severs the same limb the same way.

What severs today: a Knight's or a King's duel kill of a major piece, and Solforiz's Knight's kill of anything (in the
plain melee beat; the directed Knight and King sequences take the same path once their clips exist); Kwind-09's undead
army's killing tearing (power 1.6 at Full) and Korvenia's shadow colossus's sabre (its rite's one wound, 1.6 at Full),
after which both armies burst the body at Full, as they always did, without the limb, once it has stood 1.1 s with the
limb gone so the sever is seen (`SEVER_BEFORE_BURST` in `sceneEngine.ts`; a burst body takes no further sever, so the
dead's tearings after the kill only bleed); Aethelgard's wyvern's tears as it feeds (power 1.3; its
talons and its bites only wound), while the body hangs in its jaws, before it lets it fall. A Pawn's duel is tier 1
and never severs. The phoenix burns, and never severs.

### What it looks like

- **The limb leaves the body.** On the frame of the blow the limb's skin is cut from every skinned mesh of the figure
  as it is posed (`severSkin`: the triangles the limb's bones own, as a burst decides a triangle's piece; only the
  triangles touching the limb are read and skinned). Its open end is closed by a fan of raw flesh. It is thrown along
  the blow (scattered up to 0.55 radians either side, by the seed), at 1 to 1.5 units a second, up (1.1 to 1.6, a head a quarter
  more), and tumbling end over end at about 12 radians a second, never faster than 2.4 units a second in all: a square or so from the body.
- **The avoidance phase.** For a time inversely proportional to its launch speed (`avoidSeconds`: the time it takes to
  fly 0.3 units, at least one physics step, at most 0.4 s) it collides with nothing at all: it is in a physics layer
  that meets nothing (`PhysicsWorld` `ghost`), not the ragdoll it came off, not the weapon that leaves with it, not
  the stone. The phase also ends the step before its lowest corner would pass into the stone. Then it is solid
  (`solidify`): it lands, bounces, settles and sleeps like a burst's pieces, and the claim waits for it as it waits for
  a ragdoll (`DeathPhysics.settled`). Where it first lands it throws a little blood: a short spray and two stains.
- **What the hand held.** A severed arm's weapon or shield is hidden on the figure and leaves as a piece of its own,
  thrown with the arm as a rigid body would carry it, and drops beside it; the two never collide with each other. (An
  idea from Thyke/Dismemberment, MIT, Copyright (c) 2025 Thyke: a severed arm takes its weapon or drops it, and never
  leaves it hanging at the stump. No code was taken from it.)
- **The stump.** The limb's bones are folded to a ten-thousandth of their size at the joint, again every frame after
  the clip and the ragdoll have posed them, so anything left on them collapses into the stump. The figure's skin is
  not left to fold with them: the body's own triangles round the cut are held partly by the limb's bones, and folded
  with them they were pulled into the joint as shards round the cap. So the figure wears its own copy of each skin it
  was cut from (`stumpSkin`; the skin itself is shared by every figure of its kind and is never changed): without the
  limb's triangles, and with the limb's bones given to the bone the stump hangs from in the skin of every vertex it
  still draws, their weights kept. The cut stays the torn edge it was, along the skin's own triangles, as the body
  bends, falls, is thrown or is carried. A vertex only the limb drew keeps its skin, so the ragdoll's measure and a
  burst still find it on the folded limb. The stump is closed by a cap bound to the figure's own skeleton: its rim is
  the body's own vertices along the cut, with the skin they now wear, so it seals the edge exactly, with no gap; its
  middle is held by the bone the stump hangs from and stands a quarter of the cut's radius out of it, as flesh swells
  from a cut. A second limb taken off the same figure cuts the copy: the vertices on a stump made before stay with the
  body, and its cap takes up the skin they then wear, so both stay sealed (two legs share the vertices between them).
  When the figure stands again (the tray, `PieceView.resetPose`, an Undo) it is given its own skin back and the copy
  goes. `shared/play/sever-stump.test.ts` cuts the shipped figures: nothing the body still draws is held by the limb,
  and every hole the cut opens is on the cap's rounds (or a hem already open).
- **What the cut goes through.** The cap and the limb's cut end are drawn with one hand-written material a figure, as
  a burst's caps are drawn by hand, with no texture: the cut's own noise draws it, over the cut laid out as a disc
  (the `cut` attribute's bearing). Bone a little off the middle, its outline lumpy, a pale cortex round dark spongy
  marrow; dark wet muscle in a few bellies parted by thin pale sheaths, each belly a shade darker or lighter with its
  own grain, and the open ends of a few vessels in it; fat under the skin, its inner edge wandering and stained; a dark
  line where the skin was; and fresh blood lying over it in glossy patches, thickest round the vessels and towards the
  rim. Its relief (the bellies' swell, the bone standing out of flesh shrinking back from it, the vessels' holes) bends
  the normal, as the wound masks bend theirs, by a share of the cut's radius read off the screen, and fades out as the
  cut gets small on screen, with the finer detail, so a far cut is a dark red disc and does not sparkle. Every edge
  between the layers wanders: drawn as even rings in flat colours, they read as a diagram of a cut. Where the cut
  went through armour, its section lies outside the flesh: plate is a thin bright
  rim of steel (its inner edge, the plate's thickness, in shadow), mail a ring of links dark between them, each over
  a band of quilted padding soaked dark towards the flesh; cloth is a thin band of soaked cloth. The cap's rings
  follow the torn edge all round (every rim vertex is marked 1, on the limb's cut end as on the stump's cap). What a
  mesh is comes from its own name or its material's (a helm, a gorget or a pauldron is plate; a hauberk or a coif
  mail; a gambeson or a robe cloth), or from its metal where it is clearly more metal than the figure's other meshes
  (the faction look rewrites metalness, so it says nothing alone); the meshes under one told apart so are flesh.
  Where none is (every figure today: one mesh, armour and skin painted on it), it is what the figure's own armour
  table says it wears where that limb comes off (`wornSection`, `ImpactResolver.ts` `cut`, by `LIMB_CUT_REGION`: the
  top of the neck for a head, the shoulder for an arm, the elbow, the hip, the knee; the table above). So the
  Aethelgard Knight comes apart through plate everywhere and the Solforiz Knight through cloth everywhere;
  Aethelgard's Pawn loses an arm through the mail of its short sleeve but a leg through cloth, and its head below the
  kettle hat, through its padded collar; Korvenia's cuirassier keeps his steel on his chest while his limbs come off
  through wool; a bare-headed Queen's head comes off through flesh. The section is one attribute on each cap, the
  same on all its vertices (`CUT_SECTION_CODE`), so the material is still one a figure.
- **The bleeding.** The stump beats six times over about two seconds (`spurtPulses`: a heart slowing, each beat
  weaker), each beat a spray out along the bone's axis from the stump as it is then, through the gore system's own
  spray, sized from the gore planner's first spray for a wound there; the first three beats leave stains where their
  heaviest droplets come down (`spurtStains`, the same closed-form flight). A pool spreads under the stump once the
  body has come to rest on the stone. The planner gates all of it as it gates any wound. A body that is then burst (the
  undead's and the shadow army's kills at Full) bleeds as a burst instead: its stump spurts no more. In a fatality the
  first stump also pours the fatality's fluid blood, with a share of its budget (see "Detailed fluid blood").
- **The body goes on with its death**: its clip, its ragdoll without the severed part (`planRagdoll`'s `without`: no
  body is made for a hidden bone or anything hanging from it, and its skin is not measured), its carry by a summon, or a
  burst, which cuts the skin the body wears (the limb already out of it, the stump's cap with it) and leaves anything
  still on the folded bones out (`ExplodeContext.hidden`). A body whose head came off makes no death cry.
- **It leaves with the body.** The pieces wear the figure's own materials, so the Claiming's unmaking takes the limb as
  it takes the body; the flesh follows by hand. When the figure stands again (the tray, an Undo) its bones, its own
  skin and its weapon are given back whole and the cap, the pieces and their bodies go. Undo and a new game take the
  sever's blood with the ply (`SeverSystem.undoTo`, as the gibs do), and a rebuilt board clears everything.

### The stump's wound (into the wound masks)

`paintStumpWound` in `SeverSystem.ts` is called once for every stump, on the frame its limb comes off, after the cap
is on and before anything bleeds. It paints the skin round the cut into the figure's own wound mask (Milestone 03,
after zulubo/SkinGore), so the stump does not end in clean skin at the cap's rim:

- **What it paints** (`severPlan.ts` `stumpWoundPlan`, `woundMaskPlan.ts` `planStumpMask`): a burst's broad, ragged
  stroke round the cut's middle, facing out of the cut along the bone's axis, sized to the cut (`STUMP_WOUND.size`,
  1.7 of its radius: torn about two radii round the cut, blood soaked a little past that). Limbs come off only at
  tier 2 and up at Full, so the wound opens to its interiors (`sink`) and tears the cloth round it. The mask is the
  kill's tier's size: `planSevers` keeps the tier in the rule, and the engine passes it with each sever.
- **How far up the stump**: an ordinary wound's strokes reach behind its point to the anchor bone, through the body.
  A stump's wound faces along its bone, so that would paint the whole limb up to the next joint: the plan says how
  far instead (`WoundMaskPlan.back`, 2.2 of the cut's radius), for its strokes, its runs and their gates.
- **Where**: through the gore system (`GibBlood.stumpWound`, `GoreSystem.stumpWound`) into `WoundMasks.open`, riding
  on the bone the stump hangs from. The gates are made through the bone nearest the stroke, never a folded one (a
  severed limb's bones are scaled to nothing at the joint, and their inverse would blow a gate up over the whole
  figure). The thrown limb wears the figure's materials but not its rest pose, so the gates leave it out: its cut
  end has raw flesh of its own.
- **Its blood**: runs down the body as it then hangs, painted over the 2.4 s the stump beats (`STUMP_WOUND.bleed`),
  on the sever system's clock; under reduced motion they are simply there.
- **Undo and the rest**: it is filed under the sever's own impact, so Undo takes it back with the rest of the sever's
  blood (`SeverSystem.undoTo`, `GoreSystem.remove`), and it goes with the figure when it stands again
  (`PieceView.resetPose`). Nothing is painted where the planner shows no blood at the stump, on the flat map, or on a
  figure that wears no mask. `getDeathStats().severs.stumpMasks` counts the stumps painted.

### Costs

- **At the blow**, once: one pass over every vertex's four skin weights to find what the limb owns, then skinning on
  the CPU of the limb and the ring of the body round it only, a weld of those vertices across texture seams, the
  limb's caps and the stump's cap; one pass over the figure's triangles for the body's own, and, on its first cut, a
  copy of each skin cut (about a megabyte for a figure of 16,000 vertices, uploaded once, freed when it stands again).
  `getDeathStats().severs.lastMs` reports it in a browser.
- **Draw calls**: two per cut mesh for the limb (its skin, its flesh), one per cut mesh for the stump's cap, one per
  mesh of a weapon that drops. One extra material per severed figure; the armour's section is an attribute.
- **Physics**: one box for the limb and one per weapon, for at most 4 s (`SEVER_MAX_SECONDS`); the death world is
  freed when they rest, as before.
- **Blood**: half the planner's first spray at the first beat, less at each after, for six beats (about 110 droplets on high at Full, 22 on low),
  up to six stains, one pool, and a short splash with two stains where the limb lands.

## Tier 3: cinematic fatalities

A fatality never replaces the kill's own cinematic (the duel, the spell, the summon, the shot): it holds its killing
blow. Everything is in `web/src/scene/fatality/`; the engine's side is in `sceneEngine.ts` under "fatalities".

### The moment and the gate

At each capture the engine builds the kill's moment (`gore/killMoment.ts`, tested in
`shared/play/kill-moment.test.ts`): attacker and victim, how the blow is dealt (`melee`, `gun`, `spell`, `summon`),
the weapon where it is known (by army and rank), `mate` from the move record (a SAN ending in `#`, or the controller's
ledger) and `last` from the position after the move (the victim's side has nothing left but its King). `goreShow`
caps it by the match's Violence, reduced motion, capture cinematics, the map and the menu's board, and scales it by the
preset. The result is kept per victim behind one accessor, `goreShowOf(victim)`, which every gore system asks
(dismemberment's rules, `severByBlow` and `riteSevers`, among them; `recordKill` also keeps the moment itself, which
they read for the weapon's cut). The weapon comes from one table, `death/sever/severPlan.ts` `weaponOf`, for the tiers
and the severs alike. A summon that cannot be had, or a duel the director hands back, records the moment again as it
is really dealt.

A fatality plays only where `goreShowOf(victim).fatality` (and the player is not hurrying past the fight). Undo, a
new game, a rebuilt board, a skip and reduced motion end it at once. Kings are never captured.

### The directed sequence

`FatalityDirector.ts` (beats in `fatalityPlan.ts`, tested in `shared/play/fatality-plan.test.ts`) begins on the frame
the blow lands: the duel's killing contact (`host.impact`), the plain cinematic's strike (`meleeContact`), the shot,
a spell's blow (`flight.struck`, and the plain bolt's contact), a summon's struck frame (`RiteState.struck`).

| Real seconds after the blow | Beat |
| --- | --- |
| 0 | the scene's time eases down to a quarter (0.14 s); one low impact from the bank under the blow (`audio.groundSlam`); the camera moves in on the wound (0.42 s) |
| 0 to 1.2 | the X-ray (below), in the slow motion |
| 1.12 | the camera goes back to what the kill's own shot was framing (`DuelCameraTimeline.aim`), or the rite's newest beat, or home for a shot of its own (0.7 s); the Claiming's shot takes over from there as before |
| 1.09 to 1.41 | the scene's time eases back to its own speed |

The slow motion is the engine's own time scale: `frame()` multiplies the frame's delta by it, so tweens, mixers,
physics, blood, effects, spells, the rite and the arena's own animation (its sorcerer, lava and embers, through the
look pipeline's `render(delta)`) all slow together. Sound keeps its own clock. The film harness steps the engine at
fixed frames, so the slow motion films as it plays. While the fatality holds the camera, the shot moves on the
player's clock (the frame's real delta): it comes in on the wound while the kill is slowed; and the blow's camera
shake, made for the wide view and four times as long in the slow motion, is held to a tremor (15 per cent).

**The sever's cut (tier 2).** Only Pawn duels have a close duel camera, so a limb taken off in an execution (a Knight's
cleaver, a summon's tearing) used to fly in the player's wide view, a few pixels. A tier 2 kill whose limb really came
off now gets the light form of the sequence: one seam in `severAt` (the engine's call into `death/sever`, which is not
touched) begins a cut (`kind: "cut"`): the close shot (`riteShot` `close`, the match's own lens) frames the body from
the stone to over its head, where the limb was cut, the top of its arc and where it comes down (the sever's own throw,
`severPlan.ts` `limbLaunch` with the same seed and index, brought down by gravity), and every way the body may fall (a
ring round the stone, `BODY_FALL` of its height out: the way it falls cannot be told from the blow, and in the first
filmings of a Knight's cleaver the head flew along the blow while the body fell across it, toward the camera, cut off
at the bottom of the frame), comes in over 0.35 s, holds 1.5 s,
and goes home over 0.8 s, or hands over to the Claiming's shot. No slow motion, no X-ray, no impact sound: those stay
a fatality's, and a tier 3 kill that severs keeps its whole sequence.

**The look (tier 1 and up).** In an ordinary Pawn duel the camera followed the winner, and the wound painted into the
body (the wound masks) was seen, if at all, at the edge of the frame. Now, when the body is down and the duel's shot
still holds the camera, the director plays a third, lighter kind (`kind: "look"`, `WOUND_LOOK`): the close shot comes
in over 0.45 s on the wound where the body lies (read off the mask by `WoundMasks.woundOf`, or the chest), keeping the
body's joints within 0.45 of its height of it (the trunk the wound is in: framing the whole body, the first filming's
wound did not read) on a 24 degree lens, looking down 38 degrees by choice, holds 1.05 s, and goes home over 0.6 s,
or, where the Claiming's shot is owed the body, stays on it until that shot takes over. No slow motion, no sound of its
own; not where a fatality or a cut has already shown the body (the director is busy), nor in a fight hurried past
(`woundLookPlays`). The rank crests wait for the view to be home, as in every close shot.

The close shot is `rites/riteShot.ts`'s `close` option on a long lens (24 degrees, framing no less than 0.26 units
round the wound and the chest), through `beginRiteCamera`, `riteDuelShot` and the `DuelCameraTimeline` that holds the
camera. `woundShot` turns it off the line of the blow (the channel is seen along its length) and, of the turns and
steepnesses it may take, keeps the one the fewest standing figures block: the first filming of the Scholar's mate
looked at the f6 Knight's back. It looks down 30 degrees by choice, and a spell's 44 first: a spell raises its own
shapes round the piece (the Glacial crown's ring of ice filled the foreground at 30). A spell's fatality frames the
trunk, from the hips to over the head, on a 26 degree lens framing no less than 0.42 round the chest
(`FATALITY.spellLens`, `spellReach`), not the wound on the long lens: the long lens on the wound looked only at the
ice, and the X-ray's bones are drawn over it (below). At the close shot's nearest, a Pawn's trunk fills about two
thirds of the frame's height (a third in the first filming, on 32 degrees and the rite's own 0.6). Rank crests are hidden
while a close shot holds the camera, and come back with the view; so they are in a spell's or a summon's own shot
(`docs/play/SPELL_LIBRARY.md`), whose beats take the same sight test (`rites/spellShot.ts`).

### Anatomy and close-up skeletal damage (the X-ray)

`xray.ts` draws it; `anatomyPlan.ts` plans it (tested in `shared/play/fatality-anatomy.test.ts`). Ours and
procedural: no asset is loaded.

- The skeleton is read off the figure's own rig by joint names (`death/ragdoll/ragdollPlan.ts` `mapRig`, as the
  ragdoll and the burst read it): the long bones of the limbs, clavicles, hands and feet (one instanced lathe with
  knobbed ends between their joints), a knob at each elbow and knee turned half way between its bones so a bent joint
  keeps its volume, 17 vertebrae along the spine at the back of the body, and the skull, the rib cage (nine ribs a
  side falling forward to a breastbone, the lowest two floating) and the pelvis, each made once and fixed to its bone
  (head, chest, hips) as it stood at the blow. It is posed from the bones every frame, after the clip, the ragdoll and
  the rite's grip have posed them. A rig whose joints cannot be told apart gets no X-ray; the rest of the fatality plays.
- The skin goes ghostly: the figure's own meshes are drawn again as a cold glass shell (a fresnel edge, nearly clear
  across its face) and the originals are kept out of the camera's layers. Their materials and their place in the
  figure are untouched, so nothing of the figure's material patches (dissolve, char, the wound masks to come) is
  edited. The change is a short milky flash in and out. Skin-bound wounds made during the X-ray are hidden with the
  skin. A burst or the map taking the body ends the X-ray at once.
- The bone at the wound cracks and shatters: the first bone the blow meets along its path (a rib on the side it went
  in, the breastbone, a vertebra, the skull or a long bone, by `chooseFracture`); crack lines run out over it from the
  break (cellular noise in world space) with blood in them, then a hole opens with a raw edge and 22 fragments
  (splinters and chips, seeded) leave it, out round the break more than along the blow, each on a damped spring that
  eases it out and settles it, tumbling less and less, in the slow motion.
- The wound channel: a dark red tunnel along the blow's path from just outside where it went in to about through the
  body, its far wall wet, its open end where the weapon is, opening as the weapon goes in.
- The skeleton is X-ray sight: it is drawn over whatever stands between it and the eye (the ghost of the skin, a
  spell's ice, another figure), with no depth test, after every other effect (render order 20 and up: the trunk's
  bones, the spine over them, the limbs and the fragments over all), and blended, so it fades in and out with the
  X-ray. It is bright through its body (2.4 times the bone colour, before the arena's exposure is taken off) and dark
  at its edges, so it reads against the dark of the hall and against white ice alike. In the first filming of the
  Scholar's mate it was depth-tested and dim, a faint shape lost inside the Glacial crown.
- It lasts about 1.2 s on the player's clock, then the skin comes back.

From the creator's reference apekshik/procedural-arm-rig (no licence; ideas only, no code): bones as shaped meshes
driven by the skeleton every frame inside translucent skin, half-bend volume at the hinges (on our skeleton only), and
the damped-spring feel of what trails a movement (the fragments).

### Detailed fluid blood

`fluid.ts` simulates and draws it; `fluidPlan.ts` plans it (tested in `shared/play/fatality-fluid.test.ts`). The
method of dgreenheck/threejs-particle-fluids (MIT) and APS4087/spill (no licence), not their code: both run on WebGPU
compute, and the match draws with WebGL.

- GPU particles on WebGL2: each particle's launch in two float textures, written once a pour; its state in two more,
  ping-ponged between two render targets drawn together (multiple render targets), stepped on the scene's own delta in
  steps of at most 1/90 s, so the slow motion slows it. In the air it follows the closed form of `gore/ballistics.ts`
  (gravity and drag, as the ordinary droplets); on the stone it splashes, a share hops once, and it runs and slows.
- The pour: in spurts on the heart's beat for 0.34 scene seconds (most of it at first), four ropy jets out of the far
  side along the blow and one back out of where it went in, a share flung loose as spray. Up to
  `goreBudget(3, quality).fluid` particles (4096 medium, 8192 high, 16384 ultra); none on Low, where the plain sprays
  stand in. Off where the GPU cannot render to float textures.
- The screen-space surface: the particles drawn as spheres into a depth target (nearest surface) and, added up, into a
  thickness target, at half the frame's size; smoothed twice across and down (a depth-aware filter that keeps separate
  streams apart, and fills the gaps between drops close enough to run together); then one quad in the scene rebuilds
  the surface from the smoothed depth, takes its normals from the depth's slopes, and shades it wet and dark red, thin
  where thin, lit by the camera's lamp and the arena's air. It writes its own depth, so what stands in front hides it.
  A neighbour more than a drop's depth away is left out of the slopes (another drop, not this surface going on), and
  the grazing sheen is taken on a normal halfway back to the eye: before, every drop the smoothing left standing tipped
  edge-on somewhere and caught a grey sheen, a speckle over the whole pour in a wide shot and grey worms close up.
  Where the drops are too few to run together nothing is drawn: a thin spray is the ordinary droplets' to show (drawn
  as surface, sparse drops read as dark blocky noise in the second filming).
- Where it lands: the plan knows each drop's landing (the closed form), gathers them into cells, and hands the gore
  system the fullest as stains and a pool where the most came down (its `stain` and `pool` calls, as a burst does), each
  at the moment its blood lands, filed under the impact `<ply>:fatality.fluid`; Undo takes them back with the capture.
  The fluid itself thins away 2.8 to 3.6 scene seconds after the pour begins; the marks stay.
- From a stump too: a fatality that also takes a limb off pours from the stump as well as from the wound
  (`stumpPlan.ts` plans it, tested in `shared/play/fatality-stump.test.ts`).
  - The budget is the fatality's own, shared and never doubled (`pourShares`): the stump pours 40 per cent of it
    (1638 of 4096 on medium) and the wound the rest. Where no limb is off and none can still come off, the wound keeps
    it all, as before. A kill with no fatality pours nothing from either: a tier 2 execution's cut keeps its stump's
    ordinary spurts alone, and Low has no fluid at all.
  - When: as the limb comes off. A duel's killing blow and the undead army's killing tearing take it on the frame the
    fatality begins (just before it), so the stump pours with the wound. The wyvern tears a limb off as it feeds, 1.6
    scene seconds after its strike, after the fatality's own sequence is over: the share is kept from the blow, and
    the stump pours as the limb comes off. A limb that comes off later than 2.8 scene seconds after the wound began
    to pour (`stumpStart`) lets the kept share lapse. Only the first stump of a fatality pours; any further limb keeps
    its spurts alone.
  - Where: out of the cut's face, 0.3 of its radius past the joint (over the cap that closes it), along the stump's
    own bone, the way the limb went, as the sever's spurts take it (`SeverSystem.stumps`). The pour rides on the bone
    the stump hangs from (`follow`, as the wound's rides on the torso bone), so a body falling or carried off takes
    it along; the jets keep the line they left on.
  - How (`stumpLaunch`): two ropy jets on the heart's beat, from their arteries' places on the cut, within about 0.2
    radians of the axis and leaning up a little so they arc; a share flung loose; 28 per cent welling over the rim,
    slow and wide (up to 1 radian off the axis), down the stump and the body. Front-loaded over the same 0.34 scene
    seconds as the wound's. Nothing goes back into the body. A shoulder's stump throws its blood out to the side, a
    square or so at most; a neck's rises about half a figure and falls round the body.
  - `FluidBlood.pour` writes it into the particles the wound left free, born on the fluid's clock from the moment it
    begins, without touching what is in the air or on the stone. It moves by a shift of its own and thins away on its
    own clock (`uShiftB`, `uLevelB`, from the particle `uSplit` on), so a stump that began late runs on after the
    wound's blood has gone. Its stains and pool are the same closed form's, filed under the same impact.
  - Filmed on a Queen taking a Queen (`e2e4 e7e5 d1h5 d8h4 h5h4`) at Full on medium. Kwind-09's undead army: the
    killing tearing took the left leg at the hip on the frame the fatality began, and the stump poured down along the
    leg's line with the wound (2458 and 1638 particles); the arm torn off after it kept its spurts alone. Aethelgard's wyvern: the wound poured 2458 at the strike and 1638 were kept; the first tear took
    the right leg 1.6 scene seconds later, 3.2 units up in the jaws, and the stump poured them then, following the
    body as the tear threw it about a unit, a column of blood to a pool on the stone; the fluid ran on to 5.2 scene
    seconds, the stump's own end.

### Costs

| Part | Draw calls while it shows | Per frame | Made |
| --- | --- | --- | --- |
| X-ray | 8 (long bones, knobs, vertebrae, skull, cage, pelvis, fragments, channel) + one per ghosted mesh (Solforiz's Pawn has eleven: body, cloth, arms) | the victim's matrices updated once more, about 40 instance matrices | geometry once, shared by every fatality; three shader programs, compiled on the first fatality of a session |
| Slow motion and camera | none | none | none |
| Fluid (medium: 4096 particles) | 1 simulation pass per step (one to four a frame), 2 particle passes and 4 smoothing passes at half the frame's size, 1 surface quad | the steps and passes above, only while it pours and runs (about 3.6 scene seconds; a stump that began late keeps them going until its own blood has run) | two 64 by 64 float state targets and two launch textures per preset, shared by the wound's pour and a stump's; four half-size half-float targets on first use |

Nothing of it exists outside a fatality but the shared geometry, the fluid's state textures and the director.

### Seams for the wound masks and the severs

- `goreShowOf(victim)` is the one place to ask: `cuts`, `fabric` and `stains` for the wound masks, `sever` and
  `budget.severs` for dismemberment, `fatality` and `fluid` here.
- The ghost (`xray.ts`) draws the figure's own geometry with its own material (`GHOST_FRAGMENT`); a mask texture the
  wound system keeps per figure could be sampled there to show the cut through the glass. The originals are hidden by
  layers only, so the masks ride in the figure's own patch and are there again when the skin comes back.
- A limb whose bones are hidden (scaled to nothing) collapses its X-ray bones with it: they are posed from the same
  joints. A severed piece thrown free is not X-rayed; a fatality that severs could X-ray the piece by handing its
  bones to the same `XrayBody` (not done).
- The fluid's pour starts from `Fatality.point` and `direction`; a stump adds a second pour (`pourStump`, called from
  `severAt` as a limb comes off, and from `pourFatality` for one already off). It reads the stump through the one
  accessor on the sever system, `SeverSystem.stumps` (the bone each stump hangs from, the way out in that bone's
  frame, the folded bone at the cut, the cut's radius), and pours it with `FluidBlood.pour`. The share kept for it is
  the engine's (`stumpPour`): taken by the first stump of the fatality's victim, replaced by the next fatality.
- A sever reaches the camera through one call, `severCut`, from `severAt`: it is where a tier 3 fatality's close shot
  could also widen to take in a limb its blow took off (it frames the wound and the chest only now).

### Known gaps

- The X-ray's skin swap is a cut masked by a milky flash, not a crossfade: the figure's materials are compiled opaque,
  and fading them would recompile their shader mid-blow.
- The close shot avoids standing figures, not what a spell or a summon raises round the piece (the ice of a crown); a
  spell's looks down 44 degrees to see over most of it. The spell's own shot counts the Frost line's row of ice as
  standing (`rites/spellShot.ts` rowScreen); the fatality's does not yet.
- None of it is profiled on real hardware: every filming is software-rendered.
- The fluid does not collide with bodies, and it does not run into the board's grooves (the pool decal does).
- A stump's pour is not framed by the close shot, which holds the wound and the chest: a stump low on the body (a leg
  taken at the hip, in the first filming of the undead army) pours at the bottom edge of it, behind the dead round
  the body. Its jets keep the line they left on; only where they leave follows the stump.
- The skull is stylised (no teeth, sockets by shape alone).

## Later milestones

| Milestone | Adds |
| --- | --- |
| 02 The Bloodied Board | Match-long stain persistence across reloads and replays, surface-specific impacts for every piece, pooling refinements, decals on armor and clothing |
| 03 Wounded Warriors | Built: shader-driven wound masks on skinned meshes, torn cloth as shading over them, opened interiors at tier 2 on Full (see above). Left: stained weapons that keep their blood, cloth and armor damage beyond shading, drips that follow animated bones |
| 04 Weight of Death | Rapier ragdoll blending on one character, with joint limits, impact direction and fallback death clips |
| 05 Gore and Consequences | Optional modular dismemberment (built, at Full: see "Dismemberment"), story-specific injury persistence, captivity and nonfatal outcomes |
| 06 Haunting Battlefield | Witness reactions, blood traces, voices, camera, silence, the King's checkmate ending |

Injury styles for the other attackers (Knight slashes, Rook blunt trauma, Bishop burns,
Queen restraint, King's ceremonial strikes) get their own `GoreProfiles` entries and wound
kinds as each is built; until then they borrow the spear's.
