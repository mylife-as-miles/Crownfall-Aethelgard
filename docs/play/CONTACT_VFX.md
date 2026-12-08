# Contact effects in Play

The Play Combat Director shows **one effect per contact type**. Each type has one owner; nothing else draws at that
contact. (Decided when Codex's material effects were merged with the block gate, First Blood and the flipbooks, on
10 November 2026.)

| Contact | Owner and gate | What is drawn |
| --- | --- | --- |
| A blow stopped on a shield, or parried by a Pawn with no shield (the sequence's `sparks` cue) | The stage's block gate (`EngineCombatStage.effect`, `BLOCK_TOLERANCE` 0.16): the steel has to be at the shield, or at the weapon that parries. Missing sockets and back-facing shields are held. The clash sound follows the same gate. | One material response from `ContactEffects`, at the point where the two meet: sparks and a short glint off an iron face or a parrying weapon, chips off a wooden face. |
| A blow that glances off intact mail or plate (`weaponTip` to `torso`/`head`, not the kill) | `StageHost.contactResolved`, with `contactEvidenceUsable` (sockets present, finite, at most 0.18 apart), through the Gore Director's own surface table (`dryContactMaterial`) | Dry sparks from `ContactEffects`. Never drawn where that table says blood. |
| The killing blow and any breach of flesh | The Gore Director (First Blood) | Blood: spray, wound, stains, pool. No material particles. |
| A shield bash (`bash.shield`) | The flipbook wiring (`vfx/wiring.ts`) | The `bash` puff off the stone between them. `contactResolved` ignores contacts not made by a weapon tip on a body. |
| Feet on the stone: the sequence's `dust` cue, steps, the body's fall | The flipbook wiring | Flipbook dust (our Mantaflow atlases) where it plays; the bounded seeded `stone` material pool otherwise. Only one backend owns a sequence dust cue. |
| `flash`, `shake`, `hitstop` cues | The stage, as authored | Unchanged; `flash` and `shake` are off under reduced motion. |
| A piece of a burst body, or a severed limb, reaching the stone (`DeathPhysics.onLanding`) | `SceneEngine.landingDust` | One puff from the seeded `stone` material pool (the trunk's larger). It had blood and a sound and no dust; no flipbook plays there. Off under reduced motion and on the flat map. |
| A boot going down on a march across the board (`SceneEngine.footfall`) | The march's stride clock, as before | The same grit puff, now under the lower of the figure's two feet (`ContactIK.lowerFoot`) where the rig has legs; the middle of its base otherwise. |

`contactResolved` is an observation of the runner's sampled sockets at the authored contact markers, never a second
damage, sound or chess-outcome path. Missing sockets and nonfinite data are skipped. VFX anchors use nullable genuine
bones/sockets rather than the IK system's torso fallback. Flesh contacts remain the Gore Director's.

`shared/play/contact-vfx.ts` plans bounded, seeded material responses without
Three.js. `web/src/scene/vfx/contactEffects.ts` renders them in the current
WebGLRenderer using one fixed-capacity Points buffer. Motion and fading run in
the vertex shader from emission attributes; updates change only a time uniform.
The default capacity is 512; emission budgets are 6/12/20/28 particles for
Low/Medium/High/Ultra, scaled by the cue's strength. Repeated marker IDs are deduplicated, and Undo/reset clears
old-board effects. Distinct marker IDs derive distinct stable seeds. Reduced
motion disables these moving effects. Existing supernatural effects retain their
current owner rather than receiving a second spell or renderer implementation.

The killer's weapon leaves a crescent of light on its killing swing only (the light arc,
`web/src/scene/vfx/flourish/arcs.ts`, described in `docs/play/VFX_LIBRARY.md`, "Flourishes"). It is
traced after both fighters' animation and contact IK from the weapon socket and a point half way back along
the weapon toward the hand, sampled from the duel's first beat but not drawn, and revealed as the killing
blow lands with the last 0.3 seconds of the swing that brought it; it is gone 0.3 seconds later. The
defender's weapon and the exchange leave none. Missing sockets and teleport-sized gaps break it; history is
capped at 40 samples; phase completion, cancellation, Undo and disposal release the sampler. It is
frame-sampled presentation, not a hit test or a claim of bit-identical geometry across frame rates. It
replaced the pale steel ribbon (`weaponTrails.ts`, 0.04 units wide and 0.35 opaque) on 12 November 2026.

This fallback is analytic GPU vertex animation, **not WebGPU compute**. It uses
original shader shapes. The merged capture path also uses the pooled, licensed
flipbooks documented in [VFX_LIBRARY.md](VFX_LIBRARY.md), including JangaFX CC0
bakes and Crownfall's own simulations. Dust selects one available backend;
neither the fallback nor this integration replaces characters or environments.

## The arena's air is not a dust backend

On the desktop arena the air itself answers these contacts (`main game/src/play/arena-physics.ts`,
`shared/play/air-disturbance.ts`): the drifting ash and the eclipse's embers part round an event, the ash lying on
the stone is thrown up from under it, and the low mist thins where a heavy one rolls off the board. It draws no
material response and replaces none of the owners above. `SceneEngine.stirAir` only reports the event (a kind, a
place, a power, a delay) to the look's `disturb`; `vfx/airWiring.ts` holds the rules: nothing under reduced
motion, on the flat map or on the menu's board, and each flipbook moment reports once (`AIR_OF_MOMENT`), on the
same delay as its dust. The air keeps at most twelve impulses as uniform arrays and works every flake's answer out
in its vertex shader; while the air is at rest its loop is empty and the raised ash is not drawn. Its clock is the
match's frame delta, so it holds with the pause menu and slows with a fatality. The baked arena and Quest have no
`disturb` and are told nothing.

## Inspected library compatibility

Inspected on 10 November 2026:

| Library | Pinned source | Result |
| --- | --- | --- |
| [Plume](https://github.com/travisdmathis/plume/tree/7ec1d66667a16b36d423df49c5a1189b9837edd4) | `three-plume` 0.1.1, MIT, peer Three `^0.184.0` | Manager and ribbon renderer require WebGPURenderer and TSL compute. Crownfall's Play renderer is WebGLRenderer on Three 0.185; this is not a compatible drop-in. |
| [Three-VFX](https://github.com/mustache-dev/Three-VFX/tree/c5533097adbccf22b4701f2f2527fb2fec951bd1) | `core-vfx` 0.5.0 / `vanilla-vfx` 0.6.0, MIT, peer Three `>=0.182.0` | Actual `particle-system.ts` imports `three/webgpu` and requires WebGPURenderer. Its CPU/WebGL fallback is that renderer's WebGL backend, not the current classic WebGLRenderer. |
| [webgpu-vfx](https://github.com/tigerabrodi/webgpu-vfx/tree/cac6e799d06e0dc756479d747700b16556ebd9dc) | MIT | WebGPU compute architecture; not installed or benchmarked inside Crownfall. |

These libraries were researched, not installed, copied or claimed as an enabled
backend. Replacing Play's renderer merely to load a VFX package would risk its
existing arenas, materials and postprocessing. A future compute backend should
consume the same stable contact contract after renderer compatibility testing.
Three.quarks, Brackeys, Kenney and Free Blood Splash HD are not imported here.
JangaFX's VDBs enter through the separately authored browser-ready flipbooks and
their source manifest; no VDB is decoded in the browser. An Unreal Niagara asset
is not a Three.js runtime effect.

## Verification

Focused tests cover seeded reproduction, material differentiation, reduced
motion, malformed inputs, closed-form motion/ground clamping, fixed residency,
emission-only uploads, marker deduplication and rewind/disposal. The actual
stage tests additionally cover marker timing, guard facing, stagger, skip,
cancellation and optional-effect failure isolation. Build and actual-scene
results are recorded with the integration handoff, separately from these tests.
No hardware performance or AAA visual score is inferred from CPU tests.
