# Crownfall — Contact-aware skeletal animation and Blender event markers

This integration extends the **existing** desktop match engine, not the chess
rules or the Quest menu. The playable desktop game imports
`web/src/scene/sceneEngine.ts` and `web/src/scene/pieces.ts` from
`main game/src/play/MatchExperience.tsx`.

> Integration note (10 November 2026): on the integrated tree the runtime is
> Codex's port of this work (`web/src/scene/contactIK.ts` with an analytic
> two-bone solver, `animationContacts.ts`, `combatAnimationLibrary.ts`), merged
> from `codex/play-baked-arenas`. The marker format, the exporter and the QA
> steps below are unchanged. Where this document names `ContactRigIK`, the
> weapon-tip / shield-center markers or `setWeaponContactTarget`, read
> `ContactIK`, `AttachedArms.contact` / `AttachedArms.shield` and
> `PieceView.configureCombat` / `braceForImpact` / `resolveContacts`. Pawns use
> their authored combat libraries; other melee ranks get the bounded weapon
> contact on their ordinary strike clip; the Low preset is no longer excluded
> (the living layer follows Reduce motion instead).

## What is implemented

- `animationContacts.ts` validates the sidecar data, retains it per loaded
  `AnimationClip`, and retimes authored events to the playback speed. A
  melee attack uses the **impact** marker; a caster uses **cast_release** or
  **impact**. Unmarked legacy remote clips retain the previous hit-time
  estimate until their source animations are re-exported.
- `contactIK.ts` applies bounded two-joint CCD IK to compatible Mixamo-style
  arm and leg chains, with restoration **before every mixer update** so
  corrections cannot accumulate. Missing bones produce a no-op.
- `weapons.ts` exposes weapon-tip and shield-center markers on the existing
  procedural props. Melee captures aim the weapon toward the defender and
  bring actual offhand shields into the incoming attack line. Casters use the
  same bounded tip alignment. On death/reset, contacts are cleared.
- Foot correction is reserved for selected/hovered or combat-engaged figures,
  and runs in planted stances. During an attack it requires Blender-authored
  plant/lift events. Never lock moving or airborne feet by assumption. The Low
  graphics preset skips additional bone solving.
- Chess validation, victim selection, outcome, clip fallbacks, and game state
  remain unchanged.

## Create real events in Blender

The normal glTF 2.0 specification does **not** define animation event
notifications; Blender Action markers do not automatically become Three.js
AnimationClip events. The sidecar is an explicit asset in our pipeline.

1. Open the original rig/animation in Blender. Select its Action in the Action
   Editor. Add pose markers in Blender versions that expose Action pose
   markers. On versions without those controls, add **scene timeline markers**
   named `ActionName::impact`, `ActionName::foot_left_plant`, and so on.
2. Put `impact` on the precise frame the melee weapon should hit the target;
   for casting, use `cast_release` on the exact frame the magic leaves the
   weapon. Add `guard` if the defender's shield is supposed to meet the blow.
3. Mark foot contact and lift frames with `foot_left_plant`,
   `foot_left_lift`, `foot_right_plant`, `foot_right_lift` where applicable.
   The names must be exact. All marker frames must belong to the Action's
   exported frame range.
4. Export the rig's animation to GLB as usual. Export the marker sidecar from
   the **same .blend file, Action, frame range and FPS**:

```sh
blender --background Warrior.blend \
  --python scripts/export-blender-animation-events.py -- \
  --action "Sword_Judgment" \
  --output "web/public/models/ivory-pawn-attack.events.json"
```

The exporter writes the actual marker frames as seconds from the beginning
of the Action. It fails instead of inventing absent data. Check that the
exported GLB clip starts/ends on the same frames.

## Register the sidecar

In `web/src/assets/generated.ts`, a re-exported rig may define:

```ts
p: {
  rigged: "/models/ivory-pawn-rig.glb",
  idle: "/models/ivory-pawn-idle.glb",
  attack: "/models/ivory-pawn-attack.glb",
  death: "/models/ivory-pawn-death.glb",
  walk: "/models/ivory-pawn-walk.glb",
  events: {
    attack: "/models/ivory-pawn-attack.events.json",
  },
}
```

Only add URLs for files that really exist; there are **no marker sidecars** in
the older third-party-generated animation set. The loader does not request
imaginary sidecars. Missing/invalid sidecars log a warning and preserve
standard animation fallback.

## Implementation notes and QA

- Bone chains recognized include Mixamo `LeftUpLeg/LeftLeg/LeftFoot`,
  `RightArm/RightForeArm/RightHand`, and their common upper/lower synonyms.
  Nonstandard rigs need a bone-name mapping before IK will affect them.
- IK clamps correction reach and joint rotation. It improves the last part of
  the contact pose; it **does not** guarantee exact sword geometry penetrates
  an opponent, solve full-body balance or replace paired animation authoring.
- Shield aim corrects the offhand arm and turns the shield face slightly toward
  the incoming attack. Rigs without a left-hand shield do not receive it.
- Foot planting uses the character's floor anchor. The board is flat; terrain
  raycast or uneven-arena foot placement is not implemented here.
- Tests: `web/src/scene/animationContacts.test.ts`,
  `web/src/scene/contactIK.test.ts`.
- Verify a live capture on both factions with locally hosted authored clips;
  compare the impact video frame with the Blender marker; test reset/undo
  mid-capture, promoting, en passant, the reduced-motion mode, Low preset
  and frame time with 32 characters. Check that a newly exported action
  preserves skeleton names and binds to the existing GLB rig.

## Explicit limitations

This code provides the pipeline and runtime behavior. It does **not** invent
newly animated Blender Actions, generate 3D motion capture or automatically
upgrade the remote Rork GLBs with missing markers. The old 42%/56% estimate
persists for those unmarked legacy assets until an artist exports real
per-clip contact events. Quest's showcase/menu pipeline is not automatically
rewired to use desktop combat cinematics.
