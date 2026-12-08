# MotionBricks clips (build time only)

NVIDIA MotionBricks run locally and offline, on the CPU, to regenerate character clips that are then retargeted
onto Crownfall's own rigs and baked into the ordinary clip libraries. Nothing here runs at play time and the model is
never shipped. What was made, measured and adopted: [docs/MOTIONBRICKS_INTAKE.md](../../docs/MOTIONBRICKS_INTAKE.md).

## Setup (nothing below is committed)

```sh
python3 -m venv PRIVATE/mb-venv && PRIVATE/mb-venv/bin/pip install onnxruntime numpy scipy usd-core matplotlib
GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/NVlabs/motionbricks PRIVATE/motionbricks-src
mkdir -p PRIVATE/motionbricks   # MOTIONBRICKS_HOME
# the FP32 SOMA model and its manifest (Git LFS media), and the SOMA skeleton
curl -L -o PRIVATE/motionbricks/mmm_v6_soma_fp32.onnx \
  https://media.githubusercontent.com/media/NVlabs/motionbricks/main/motionbricks/assets/onnx/soma/mmm_v6_soma_fp32.onnx
cp PRIVATE/motionbricks-src/motionbricks/assets/onnx/soma/soma_n1.json PRIVATE/motionbricks/
curl -L -o PRIVATE/soma.usd \
  https://media.githubusercontent.com/media/NVlabs/motionbricks/main/motionbricks/assets/human/soma_base_skel_minimal_no_root.usd
PRIVATE/mb-venv/bin/python scripts/motionbricks/dump_soma.py PRIVATE/soma.usd PRIVATE/motionbricks/soma_skel.json
```

Never fetch `assets/motions` (NVIDIA's sample BVHs, evaluation-only): no seed, target or source here comes from them.
The Rork-hosted Aethelgard Pawn rig goes in `PRIVATE/pawn-sources/wp-{rigged,idle}.glb` as for `scripts/chess`.

Environment: `MOTIONBRICKS_HOME` (default `PRIVATE/motionbricks`), `CROWD_CLIPS_SOURCE` and `COMBAT_V2_SOURCE` (the
libraries before an intake, for the comparison; default the working tree), `PAWN_SOURCES` (default `PRIVATE/pawn-sources`).

## Run (from this folder)

```sh
python pawn_batch.py <work>/pawn      # Pawn duel clips on wp, bp, ep, kp: candidates, bake, measure
python crowd_batch.py <work>/crowd    # every crowd archetype's walk-variant start and stop
python extras.py <work>/extras        # adult-male turns, jog, crouch-walk, idle shift (no game slot yet)
python publish.py <work> crowd "../../main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips"
python publish.py <work> pawn ../../web/src/assets/chess/combat-v2 defend.dodge-left
python film_data.py <work> <stage> defend.dodge-left && node film/capture.mjs http://127.0.0.1:<port>/ <frames>
```

| File | Role |
| --- | --- |
| `mb.py` | the ONNX model on onnxruntime CPU; numpy port of NVIDIA's SOMA encode, decode and endpoint correction |
| `rig.py` | SOMA and our rigs on `scripts/chess/combat_retarget.py`'s numpy core; world-delta retarget with per-bone frame calibration |
| `gen.py` | seeds from our clips, endpoint fixes on the target rig, heel/toe foot lock from the model's contacts |
| `metrics.py` | the one quality report used for old and new clips alike |
| `crowd_trans.py`, `crowd_batch.py` | crowd starts and stops, searched, measured, saved |
| `pawn_gen.py`, `pawn_batch.py` | Pawn clips through the v2 bake's own retarget, props and markers |
| `extras.py` | motions without a slot |
| `glbpatch.py`, `publish.py` | replace clips in the published GLBs and update manifests and provenance |
| `film_data.py`, `film/` | the old-against-new film |

Adapted code: the per-bone frame calibration in `rig.alignment` and the gait measures in `metrics.py` follow
josh-english-2k18/3rd-person-physics-sandbox (MIT, `licenses/3rd-person-physics-sandbox-MIT.txt`); `mb.py` follows
NVlabs/motionbricks (Apache-2.0, `licenses/motionbricks-LICENSE.txt`). ASHR12/motionbricks-showcase (MIT) confirmed the
CPU ONNX route; none of its code is used.

## Pieces (board moves)

`pieces/` makes the board-move libraries (`web/src/assets/chess/board-moves/`, see the intake's "Pieces" section):

```sh
export PIECES_WORK=PRIVATE/pieces PIECE_SOURCES=PRIVATE/pieces/sources
pieces/fetch_sources.sh                    # each figure's own rig, stance and walk
python pieces/audit_march.py               # how far the old march's planted feet slid, per figure
python pieces/moves_batch.py $PIECES_WORK/moves      # start, walk, four stops, seven turns per figure (gated: gate.py)
python pieces/publish_moves.py $PIECES_WORK/moves    # stepped turn feet, lifted stops, GLBs, sidecars, provenance
python pieces/table.py                     # old against new, measured as the board shows them (grounded)
python pieces/fall_try.py                  # the check that MotionBricks cannot make a whole fall
```
