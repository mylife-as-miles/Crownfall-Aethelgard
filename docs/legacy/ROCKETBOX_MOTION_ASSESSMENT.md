# Rocketbox everyday motion assessment

The user selected [Rocketbox Motions GLB](https://huggingface.co/datasets/codepawl/rocketbox-motions-glb)
for Ealdholt's residents. The dataset describes 326 motions; it has five
representations per motion, including a skeleton-only tier for retargeting.
This assessment pins dataset revision `68ac3d12356eb5708b5ba0025d70bf364bcc060c`.

The dataset card and `LICENSES.md` identify the Microsoft Rocketbox Avatar
Library as MIT, copyright 2020 Microsoft. The full upstream notice must accompany
any copied or adapted motions. The dataset states that one of its 326 motion
files did not pass its own playback test; it does not identify that clip in
the card, so each selected clip still needs validation.

Three original skeleton-only GLBs were downloaded privately and checked against
the actual `ealdholt-master-mason` crowd asset. The helper
`scripts/characters/inspect_glb_motion_binding.py` reads both GLBs and reports
animated node names that directly match the target; it does not certify a rig
or a pose. The resident asset SHA-256 was
`b2de2868af1228e003ed5794d86d5851663c4b2bc67e56e019ae33c5e0b855b5`.

| Source motion | SHA-256 | Animated nodes | Direct name matches |
| --- | --- | ---: | ---: |
| `f-gestic-talk-neutral-01` | `562aa724162c407e9a3ac4697df608cbb3590ed46eaaf0254286213a9f388aea` | 122 | 0 |
| `m-gestic-talk-neutral-01` | `1becb2508f8a7323b2122bd6404f810ce93158100090b977915c765f562d2356` | 122 | 0 |
| `m-knock-door` | `ac77497db45d910ef7c390c47afb1ca8ae4c1bbc3893ca1131df7445ef16392a` | 122 | 0 |

Rocketbox uses a Bip01 skeleton; Ealdholt's crowd is built on a 64-joint
MakeHuman-based rig with Crownfall bone names. Playing these tracks directly
on the mason cannot bind their target names. Renaming tracks alone would not
establish compatible rest poses, joint axes or proportions. The three files
remain in the private scratch workspace; no clips have been added to the game.

Start with a neutral standing conversation: it needs no seat, cup or doorway.
Retarget onto each applicable published body archetype, preserve and credit the
source, then verify the rig, grounded feet, seams, gesture proportions, motion
envelopes and normal-speed playback in the actual village. Drinking, sitting
and knocking additionally require qualified props or interaction positions;
they should not be treated as physical contact merely because the clip plays.
The loading and visible-rebuilding work tracked in PR #16 remains open.
