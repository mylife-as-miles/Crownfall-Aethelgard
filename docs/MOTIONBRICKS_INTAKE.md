# NVIDIA MotionBricks intake (22 November 2026)

NVIDIA MotionBricks was run locally and offline, on the CPU, to make better character clips for Crownfall. Its motion
was retargeted onto the game's own rigs and baked into the ordinary clip libraries, so nothing new runs at play time and
the model never ships. A clip was adopted only where it measured as good as or better than the clip already doing that
job, on every measure below; everywhere else the old clip stays, and this page says which and why.

| | |
| --- | --- |
| Tool | NVIDIA MotionBricks, model `MotionBricks-SOMA-RP-v1`, `mmm_v6_soma_fp32.onnx` (software v0.2.0) |
| Code | [NVlabs/motionbricks](https://github.com/NVlabs/motionbricks), Apache-2.0 (the encode, decode and endpoint correction are ported to numpy in `scripts/motionbricks/mb.py`) |
| Weights | [nvidia/MotionBricks](https://huggingface.co/nvidia/MotionBricks), NVIDIA Open Model Agreement: commercial use allowed, no NVIDIA claim on outputs |
| Notice | Licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement. |
| Seeds | Only poses from our own rigs and clips: each crowd archetype's hub (idle frame 0) and walk frames; each Pawn's `ready.guard`. NVIDIA's sample motions (`assets/motions`, evaluation-only, no derivatives) were never downloaded |
| Run | onnxruntime 1.32 CPUExecutionProvider, 4 threads, FP32: about 50 ms per generation on an idle 4-vCPU Xeon, 130 to 350 ms (median 200) while the machine was shared; one call makes 18 to 58 frames, so generation is far faster than real time either way. Model load 2 to 6 s |
| Date | 22 November 2026 |

## How it was run

- **Skeleton.** The model works on 30 joints (`soma_n1.json`); the USD skeleton it ships with
  (`soma_base_skel_minimal_no_root.usd`) has 77 joints (fingers, eyes, jaw and end joints). The 47 extra joints keep
  their rest pose. SOMA model space is Y up, metres, 30 Hz; rotations are 6D (two columns of each joint's matrix in model
  space); the output also carries heel and toe contacts for both feet.
- **No GPU.** The ONNX graph runs on onnxruntime's CPU provider. The SOMA engine's Warp kernels (heading alignment from
  the hip joints, the 267-value pose encoding, decoding to local rotations, endpoint correction) are reimplemented in
  numpy. No TensorRT, CUDA, Warp or torch is installed.
- **Generation.** Four context poses and up to four target poses, both retargeted from our clips onto SOMA, placed in
  the scene; the model picks a token count within the range given and returns the motion between. A candidate search
  (target distance or travel, token count) keeps the candidate that measures best; the search and the final measurement
  use the same report.

## Retargeting

`scripts/motionbricks/rig.py`, on the numpy core of `scripts/chess/combat_retarget.py`:

- 22 canonical joints map SOMA to the crowd's 64-joint MakeHuman skeleton and to the Pawns' 24-joint Meshy rigs. Each
  mapped bone keeps the source's world-space rotation away from its reference pose, applied to the target's bind pose
  turned onto the source's bone frame. The frame is the bone's direction plus a secondary axis (across the hips for the
  trunk and legs, the body's forward for the arms), after josh-english-2k18/3rd-person-physics-sandbox (MIT), so bone
  twist is calibrated as well and the T-pose SOMA, the arms-forward crowd bind and the A-pose Pawns line up.
- The pelvis path scales by the leg-length ratio. Seeds go the same way in reverse (our rig onto SOMA), with the feet set
  on the ground.
- **Crowd:** the clip is made in place (its travel goes to the manifest's `rootTravelMetres`, as the library's own starts
  and stops do), both joins are made exact by blending the residual across the clip (the engine's own endpoint
  correction, done on our rig), and the feet are locked with two-bone IK from the model's heel and toe contacts: a heel
  down holds the ankle at its plant point on the ground, a toe down holds the toe.
- **Pawns:** the SOMA clip goes through the v2 bake's own `combat_retarget.retarget` (pelvis rules, planted-foot lock),
  `apply_props` (spear and shield) and `derive_markers`, so a MotionBricks clip carries the same metadata as the CC0 ones.

## Quality bar

One report (`scripts/motionbricks/metrics.py`) for old and new alike, on the target rig's skeleton with travel applied:

- **slide**: the largest horizontal drift of a planted foot point (ankle or toe within 2.5 cm of its standing height and
  under 0.35 m/s) within one contact, and the mean speed of planted foot points (contact speed);
- **hover** (contact error): how far a planted foot sits above its standing height, on average;
- **below ground**: the deepest a foot point goes under its standing height (the lower of the bind pose and the hub pose);
- **joint limits**: frames with a knee or elbow bent backwards past 3 degrees (against the hub pose's bend direction),
  and the largest jump in joint angular speed between frames;
- **seams**: the pose distance to the hub or clip a transition joins (0 for every adopted clip), and loop closure;
- **gait** for locomotion: footfalls, same-foot repeats, step asymmetry, hip bounce (after the sandbox's gait test);
- **airborne frames** (Pawns): frames with no foot point on the ground; **timing** (Pawns): no clip longer than 1.5x the
  published one and no attack contact later than 1.5x the published contact frame, since the duels are choreographed on
  these clips.

Adoption: no measure worse (tolerances 0.05 cm slide, 0.1 cm/s, 0.03 cm hover, 0.02 cm depth, 5 deg/s), at least one
better, joins exact. A Pawn clip is changed on all four rigs or on none.

## Results

### Crowd walk starts and stops (all six archetypes, walk, walk_b and walk_c)

25 of 36 adopted, 11 kept. Old to new; the bold side is the clip the game now plays. Every adopted clip starts and ends
exactly on the pose it joins (0.00 degrees), as the old ones did.

| Archetype / clip | Verdict | Slide cm | Contact speed cm/s | Hover cm | Below ground cm | Speed jump deg/s | Length s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| adult-male/walk_start | adopted | 1.47 → **1.27** | 5.7 → **3.09** | 0.22 → **0.11** | 0 → **0** | 224.6 → **218.2** | 0.733 → 0.7 |
| adult-male/walk_stop | kept | **1.27** → 1.27 | **4.82** → 2.4 | **0.24** → 0.28 | **0** → 0 | **331.2** → 294.9 | 1.033 → 1.233 |
| adult-male/walk_b_start | adopted | 1.85 → **0.67** | 6.08 → **1.78** | 0.22 → **0.12** | 0 → **0** | 263.1 → **155.1** | 0.767 → 0.567 |
| adult-male/walk_b_stop | adopted | 2.69 → **0.71** | 6.08 → **2.62** | 0.3 → **0.19** | 0 → **0** | 283.4 → **142.5** | 0.867 → 0.7 |
| adult-male/walk_c_start | kept | **1.25** → 0.88 | **5.25** → 3.19 | **0.21** → 0.14 | **0** → 0 | **273.2** → 312.4 | 0.8 → 0.7 |
| adult-male/walk_c_stop | adopted | 3.98 → **1.32** | 6.13 → **2.26** | 0.31 → **0.19** | 0 → **0** | 469.5 → **198.1** | 1.033 → 1.1 |
| adult-female/walk_start | kept | **1.2** → 1.23 | **5.45** → 4.24 | **0.22** → 0.29 | **0** → 0 | **273.3** → 238.1 | 0.7 → 0.7 |
| adult-female/walk_stop | adopted | 1.58 → **0.78** | 5.75 → **5.01** | 0.31 → **0.26** | 0 → **0** | 315 → **286.3** | 1.033 → 0.567 |
| adult-female/walk_b_start | adopted | 1.42 → **1.41** | 5.81 → **1.76** | 0.22 → **0.13** | 0 → **0** | 373 → **343.5** | 0.733 → 0.833 |
| adult-female/walk_b_stop | adopted | 4.14 → **1.35** | 6.63 → **3.16** | 0.32 → **0.28** | 0 → **0** | 529.3 → **183.6** | 0.967 → 0.567 |
| adult-female/walk_c_start | kept | **1.21** → 1.17 | **5.52** → 3.38 | **0.22** → 0.2 | **0** → 0 | **275.3** → 345.9 | 0.7 → 0.967 |
| adult-female/walk_c_stop | adopted | 4.14 → **0.98** | 6.28 → **1.74** | 0.31 → **0.33** | 0 → **0** | 408.7 → **182.5** | 1.067 → 1.1 |
| adolescent/walk_start | adopted | 1.54 → **1.16** | 6.31 → **3.35** | 0.22 → **0.21** | 0 → **0** | 408.5 → **259.5** | 0.633 → 0.567 |
| adolescent/walk_stop | adopted | 3.84 → **1.67** | 6.63 → **6.49** | 0.34 → **0.15** | 0 → **0** | 539.8 → **163.8** | 1.033 → 0.567 |
| adolescent/walk_b_start | adopted | 1.48 → **0.34** | 6.04 → **1.38** | 0.22 → **0.16** | 0 → **0** | 437.8 → **377.7** | 0.7 → 0.567 |
| adolescent/walk_b_stop | adopted | 3.87 → **1.2** | 6.9 → **2.07** | 0.36 → **0.29** | 0 → **0** | 649.8 → **179.4** | 0.933 → 0.7 |
| adolescent/walk_c_start | adopted | 1.27 → **1.22** | 5.37 → **2.8** | 0.22 → **0.14** | 0 → **0** | 290.7 → **294.5** | 0.633 → 0.7 |
| adolescent/walk_c_stop | adopted | 4.25 → **1.11** | 6.42 → **1.58** | 0.32 → **0.18** | 0 → **0** | 484.9 → **209.3** | 1.033 → 1.233 |
| child/walk_start | kept | **1.09** → 1.45 | **7.28** → 2.83 | **0.23** → 0.15 | **0** → 0 | **481.6** → 921.6 | 0.533 → 0.7 |
| child/walk_stop | adopted | 3.37 → **0.67** | 6.15 → **1.62** | 0.37 → **0.16** | 0 → **0** | 742.1 → **327.9** | 0.967 → 1.1 |
| child/walk_b_start | kept | **1.66** → 1.14 | **8.99** → 3.78 | **0.33** → 0.57 | **0** → 0 | **462.4** → 477.8 | 0.533 → 0.567 |
| child/walk_b_stop | adopted | 4.08 → **0.41** | 7.56 → **2.21** | 0.46 → **0.18** | 0 → **0** | 568 → **292.4** | 0.967 → 0.567 |
| child/walk_c_start | kept | **1.71** → 1.44 | **6.01** → 2.63 | **0.22** → 0.31 | **0** → 0 | **372.9** → 884.9 | 0.567 → 0.567 |
| child/walk_c_stop | adopted | 3.42 → **0.7** | 5.62 → **1.62** | 0.38 → **0.18** | 0 → **0** | 495.7 → **334.4** | 0.967 → 1.233 |
| elder-male/walk_start | kept | **1.21** → 1.54 | **5.25** → 3.95 | **0.23** → 0.11 | **0** → 0 | **252.9** → 189.6 | 0.833 → 0.833 |
| elder-male/walk_stop | adopted | 2.73 → **1.16** | 4.5 → **2.24** | 0.3 → **0.11** | 0 → **0** | 257 → **187.2** | 1.1 → 0.833 |
| elder-male/walk_b_start | kept | **1.32** → 1.49 | **5.51** → 2.41 | **0.22** → 0.17 | **0** → 0 | **203** → 112.4 | 0.8 → 0.567 |
| elder-male/walk_b_stop | adopted | 3.02 → **1.14** | 6.08 → **4.4** | 0.33 → **0.33** | 0 → **0** | 511.9 → **207.8** | 0.967 → 0.567 |
| elder-male/walk_c_start | kept | **1.69** → 1.32 | **4.86** → 3.22 | **0.21** → 0.2 | **0** → 0 | **193.2** → 278.9 | 0.833 → 1.233 |
| elder-male/walk_c_stop | adopted | 2.93 → **0.88** | 5.23 → **2.05** | 0.33 → **0.14** | 0 → **0** | 260.9 → **241.1** | 1.067 → 1.233 |
| elder-female/walk_start | adopted | 1.32 → **0.84** | 5.04 → **4.5** | 0.25 → **0.11** | 0 → **0** | 295.6 → **221.2** | 0.733 → 0.567 |
| elder-female/walk_stop | adopted | 4.08 → **0.81** | 5.23 → **2.2** | 0.33 → **0.24** | 0 → **0** | 248.4 → **145.8** | 1.1 → 0.967 |
| elder-female/walk_b_start | adopted | 1.25 → **1.11** | 5.25 → **4.46** | 0.22 → **0.12** | 0 → **0** | 339.1 → **259.6** | 0.733 → 0.7 |
| elder-female/walk_b_stop | adopted | 4.51 → **0.91** | 6.31 → **2.32** | 0.31 → **0.22** | 0 → **0** | 345.7 → **208.4** | 1.033 → 1.233 |
| elder-female/walk_c_start | kept | **1.82** → 1.13 | **5.45** → 3.48 | **0.24** → 0.12 | **0** → 0 | **220.4** → 355.4 | 0.767 → 0.7 |
| elder-female/walk_c_stop | adopted | 4.29 → **0.97** | 5.67 → **2.32** | 0.39 → **0.23** | 0 → **0** | 248.1 → **172.7** | 1.067 → 0.967 |

### Pawn duels (Aethelgard wp, Solforiz bp, Korvenia ep, Kwind-09 kp)

`defend.dodge-left` adopted on all four rigs; everything else kept. The new dodge also starts and ends in the guard
(30 to 41 degrees from `ready.guard` frame 0 at its worst joint, against 82 to 114 for the KayKit dodge, which starts from
a neutral stand and ends leaning out).

| Rig / clip | Verdict | Slide cm | Contact speed cm/s | Below ground cm | Airborne frames | Speed jump deg/s | Length s | Worse on |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| wp/defend.dodge-back | kept | 0.04 → 0.96 | 6.55 → 3.6 | 6.38 → 1.39 | 0 → 2 | 662.8 → 269.5 | 0.4 → 0.567 | maxSlideCm, airborneFrames |
| wp/defend.dodge-left | adopted | 0.79 → 0 | 23.62 → 0 | 3.5 → 0 | 0 → 0 | 644.2 → 163.3 | 0.4 → 0.567 | - |
| wp/defend.dodge-right | passes here, not on all four rigs: kept | 0.2 → 0 | 5.92 → 0 | 5.86 → 0.61 | 0 → 0 | 722 → 192 | 0.4 → 0.567 | - |
| wp/hit.stagger-light | kept | 0 → 3.57 | 0.01 → 4.41 | 0 → 0.49 | 0 → 0 | 302.5 → 302.5 | 0.667 → 0.867 | maxSlideCm, meanContactSpeedCmS, penetrationCm |
| wp/hit.stagger-heavy | kept | 2.26 → 1.96 | 3.56 → 9.18 | 4.72 → 4.76 | 1 → 0 | 1037.9 → 1037.9 | 0.867 → 0.8 | meanContactSpeedCmS, hoverCm |
| wp/attack.jab | kept | 1.21 → 2.2 | 1.07 → 2.61 | 0 → 0 | 0 → 0 | 2171.9 → 2589.1 | 1 → 1.267 | maxSlideCm, meanContactSpeedCmS, maxSpeedJumpDegS |
| wp/attack.thrust | kept | 4.52 → 1.14 | 3.04 → 3.65 | 2.89 → 2.46 | 0 → 2 | 2181.8 → 2978.1 | 1.6 → 1.133 | meanContactSpeedCmS, maxSpeedJumpDegS, airborneFrames |
| bp/defend.dodge-back | passes here, not on all four rigs: kept | 0 → 0 | 0 → 0 | 7.81 → 2.39 | 2 → 0 | 627.6 → 342.8 | 0.4 → 0.567 | - |
| bp/defend.dodge-left | adopted | 1.07 → 0 | 32.16 → 5.68 | 4.61 → 0.85 | 0 → 0 | 644.2 → 165.1 | 0.4 → 0.567 | - |
| bp/defend.dodge-right | passes here, not on all four rigs: kept | 1.02 → 0 | 17.55 → 0 | 7.18 → 1.44 | 0 → 0 | 693.1 → 219.7 | 0.4 → 0.567 | - |
| bp/hit.stagger-light | kept | 0 → 4.57 | 0.01 → 3.7 | 0 → 0 | 0 → 0 | 302.5 → 302.5 | 0.667 → 0.733 | maxSlideCm, meanContactSpeedCmS |
| bp/hit.stagger-heavy | kept | 2.19 → 0.97 | 3.52 → 8.7 | 6.07 → 6.17 | 2 → 0 | 1037.9 → 1037.9 | 0.867 → 0.8 | meanContactSpeedCmS, hoverCm, penetrationCm |
| bp/attack.jab | kept | 0.77 → 1.15 | 0.73 → 1.67 | 0 → 0 | 0 → 0 | 2746.6 → 808.5 | 1 → 1.267 | maxSlideCm, meanContactSpeedCmS, hyperextendedFrames |
| bp/attack.thrust | kept | 4.39 → 1.44 | 2.52 → 6.05 | 2.81 → 2.3 | 0 → 0 | 1230.3 → 3366.1 | 1.6 → 1.133 | meanContactSpeedCmS, maxSpeedJumpDegS |
| ep/defend.dodge-back | kept | 0.26 → 0 | 13.06 → 1.59 | 7.14 → 2.06 | 0 → 2 | 625.8 → 269 | 0.4 → 0.567 | airborneFrames |
| ep/defend.dodge-left | adopted | 0.85 → 0 | 25.41 → 6.64 | 3.66 → 0.82 | 0 → 0 | 644.2 → 184.4 | 0.4 → 0.567 | - |
| ep/defend.dodge-right | kept | 0.82 → 0.2 | 16 → 1.97 | 6.58 → 0.35 | 0 → 0 | 670.4 → 506 | 0.4 → 0.567 | hoverCm |
| ep/hit.stagger-light | kept | 0 → 4.63 | 0.01 → 3.66 | 0 → 0 | 0 → 0 | 302.5 → 302.5 | 0.667 → 0.733 | maxSlideCm, meanContactSpeedCmS |
| ep/hit.stagger-heavy | kept | 1.97 → 1.41 | 3.14 → 7.54 | 5.58 → 5.58 | 2 → 0 | 1037.9 → 1037.9 | 0.867 → 0.8 | meanContactSpeedCmS, hoverCm |
| ep/attack.jab | kept | 0.82 → 1.46 | 0.38 → 1.93 | 0 → 0 | 0 → 0 | 1991.8 → 1156.7 | 1 → 1.4 | maxSlideCm, meanContactSpeedCmS, hyperextendedFrames |
| ep/attack.thrust | kept | 3.95 → 3.54 | 2.98 → 6.55 | 2.53 → 2.51 | 0 → 0 | 1230.3 → 1317.3 | 1.6 → 1.4 | meanContactSpeedCmS, maxSpeedJumpDegS |
| kp/defend.dodge-back | passes here, not on all four rigs: kept | 0 → 0 | 0 → 0 | 8.3 → 5.23 | 2 → 0 | 640.1 → 245.7 | 0.4 → 0.567 | - |
| kp/defend.dodge-left | adopted | 0 → 0 | 0 → 0 | 6.4 → 5.32 | 0 → 0 | 644.2 → 202.6 | 0.4 → 0.567 | - |
| kp/defend.dodge-right | passes here, not on all four rigs: kept | 1.05 → 0 | 22.33 → 0 | 7.61 → 5.23 | 0 → 0 | 705 → 212.3 | 0.4 → 0.567 | - |
| kp/hit.stagger-light | kept | 0.01 → 3.58 | 0.01 → 3.3 | 0 → 0 | 0 → 0 | 302.5 → 302.5 | 0.667 → 0.733 | maxSlideCm, meanContactSpeedCmS |
| kp/hit.stagger-heavy | kept | 2.39 → 2.08 | 3.84 → 14.1 | 6.4 → 6.47 | 0 → 0 | 1037.9 → 1037.9 | 0.867 → 0.8 | meanContactSpeedCmS, penetrationCm |
| kp/attack.jab | kept | 1.53 → 0 | 1.26 → 0 | 0 → 0 | 0 → 0 | 2340.8 → 949.7 | 1 → 1.267 | hyperextendedFrames |
| kp/attack.thrust | kept | 4.78 → 1.45 | 2.74 → 4.16 | 3.06 → 6.4 | 0 → 0 | 1262 → 2241.6 | 1.6 → 1.133 | meanContactSpeedCmS, penetrationCm, maxSpeedJumpDegS |

### Motions with no slot (adult man; measured, not published)

| Clip | Slide cm | Contact speed cm/s | Below ground cm | Knee/elbow bent back (frames) | Speed jump deg/s | Gait | Length s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| turn_90_in_place | 17.97 | 10.46 | 0 | 0 | 74.3 | - | 0.967 |
| turn_180_in_place | 4.89 | 7.38 | 0 | 0 | 100.1 | - | 0.833 |
| turn_90_walking | 5.83 | 6.75 | 0 | 0 | 318.4 | 5 footfalls, 2 same-foot repeats, bounce 0.96 cm | 1.1 |
| turn_180_walking | 3.71 | 4.2 | 0 | 0 | 340 | 4 footfalls, 1 same-foot repeats, bounce 1.38 cm | 1.1 |
| jog | 1.88 | 8.64 | 0.01 | 22 | 763.8 | 6 footfalls, 1 same-foot repeats, bounce 1.35 cm | 1.367 |
| jog_start | 2.99 | 5.14 | 1.8 | 21 | 854 | 9 footfalls, 3 same-foot repeats, bounce 2.31 cm | 2.733 |
| jog_stop | 1.75 | 3.22 | 2.14 | 3 | 426.5 | 4 footfalls, 0 same-foot repeats, bounce 4.38 cm | 1.1 |
| crouch_walk | 2.84 | 3.06 | 0.06 | 0 | 302.2 | 4 footfalls, 1 same-foot repeats, bounce 0.99 cm | 1.1 |
| idle_shift | 1.14 | 1.03 | 2.07 | 0 | 102.8 | - | 3.267 |
| old_idle | 0.15 | 0.64 | 0 | 0 | 3.7 | - | 6 |
| old_idle_b | 0.17 | 0.87 | 0 | 93 | 128.3 | - | 6 |
| old_walk | 3.2 | 3.35 | 0 | 0 | 599.8 | 3 footfalls, 0 same-foot repeats, bounce 1.29 cm | 1.4 |

`old_*` rows are the published `idle`, `idle_b` and `walk` for reference.


## What was not adopted, and why

- **Crowd starts and stops that stayed:** listed above as kept; each lost on at least one measure (usually hover or
  the speed jump), so the 100STYLE-built clip stays.
- **Pawn jab, thrust ("cross"), staggers:** the model's shortest generation is 18 frames, so a guard-to-contact-to-guard
  attack lands its contact two to three times later than the authored one, and the staggers kept more foot drift than
  the CC0 reactions. Kept.
- **Pawn dodge-right and dodge-back:** better on some rigs (no sinking feet, smoother), but an airborne frame or a hover
  on one rig each; kept so the four kingdoms stay alike.
- **Duck and vault:** no slot in the duel director; not made.
- **Turns, jog with start and stop, crouch-walk (adult man):** generated and measured (table above), but the crowd
  binding has no slot for them (its motions are idle, talk, walk, start, stop, sit and work) and walk mode draws the
  procedural house envoy, which plays no clips; they are not published. The jog is root-target only (no pose seed: the
  adult libraries have no run), and its knees read as bent backwards on some frames, so it would not pass anyway. The
  in-place 90-degree turn pivots on the feet, which this slide measure counts as drift.
- **Idle weight shift:** measured against `idle`; adopting it would replace a clip whose per-resident envelopes are baked
  into every resident's JSON, so it is not published.

## Walk mode

Desktop walk mode draws the procedural house envoy (`figures.js` through `proceduralWalkFigure`), and Quest walk mode is
first person: neither plays skinned clips, so there is no walk-mode clip to replace. The residents' archetype libraries
are what was targeted.

## Pieces (second pass, 22 November 2026)

The creator asked for the chess pieces: how they move and how they fall. This pass audited both in the real match (the
desktop game on the Eclipse arena, driven on a virtual clock and filmed from cameras that follow the walking figure and
the fight) and changed four things. Round by round scores and faults: "Rounds" below.

### What the audit found

- **Every board move skated.** A move was a turn on the spot (the whole figure spun, its feet sliding round), the
  figure's in-place walk clip looped over a slide of the container, and a fade back to the stance. The walk was retimed
  to the rank's footfall rate, but the container went faster than the planted feet: measured from each rig's own walk,
  the planted feet slid at 30 to 70% of the body's speed (a Pawn's one-square move: 1.02 board units a second of skate
  over 0.74 s; a Rook's two-square move: 73%). Measured in the match: 84 cm/s of planted-foot slip on 1.e4, 203 cm/s on
  the castling King. There was no start and no stop: the legs faded from the stance into mid-stride as the body
  accelerated, and out again as it braked, then the figure spun back to face the enemy.
- **Figures floated or sank at rest.** The stances were authored on rigs whose soles are not where the sculpt's are:
  in the match an Aethelgard Pawn stood 2.9 cm above the board, its Rook 4.2 cm, Bishop 4.6 cm and Knight 4.0 cm; Solforiz's
  Pawns stood 1.2 cm into the board and its Rooks 2.4 cm. A walk setting off from such a stance dropped or rose by as much.
- **Deaths at the game's default violence fell limp.** At Cinematic and Full a steel death is a ragdoll, and the ragdoll
  took the body on the frame of the blow, so the authored death clip (the buckle, the stagger) was never seen: every death
  folded straight down. At rest the Pawn's body lay up to 3.3 cm into the board.
- The KayKit dodges (right and back) sank the feet 5.9 to 8.3 cm into the board (pass 1's numbers).

### What was changed

| Change | Tool | Where |
| --- | --- | --- |
| A start, a walk at the board's rate, four stops (one per quarter of the walk cycle) and seven stepping turns (45, 90, 135 degrees each way, 180) for all 24 rigged figures (four kingdoms, six ranks) | NVIDIA MotionBricks between each figure's own stance (idle frame 0) and its own walk; foot lock from the model's heel and toe contacts; joins made exact; a pelvis that sank into a squat lifted back to a settle with two-bone IK | `web/src/assets/chess/board-moves/`, `scripts/motionbricks/pieces/` |
| The board move: turn on the feet, set off, walk with the body carried at the speed of the planted feet, stop on the square, turn back on the feet | game code (`PieceView.walkTo`, `stepTurn`, `planWalk`; `SceneEngine.glide`, `turnHomeOnFoot`) | desktop and Quest (the Quest match is the desktop build) |
| Floor contact for the stance, the walk and the board moves: the pelvis let down or lifted so the lowest sole point stands where the sculpt was set on the board | game code (`PieceView.groundFeet`, sampled sole vertices) | desktop and Quest |
| The ragdoll takes a death over part-way down the death clip instead of on the frame of the blow | game code (`ragdollHandover`, `SceneEngine.knockDown`) | desktop and Quest; [DEATHS.md](play/DEATHS.md) |
| `defend.dodge-right` and `defend.dodge-back` on all four Pawn rigs | NVIDIA MotionBricks (pass 1's generation) | [COMBAT_LIBRARY_V2.md](play/COMBAT_LIBRARY_V2.md) |
| Two short steps per figure (a quarter and a half square, stance to stance) for moves too short for a start and a stop | NVIDIA MotionBricks, the figure's own stance | `board-moves`, `PieceView.planStep` |
| Starts and stops chosen again with the foot's skid along the board in the score (the first generation dragged a foot up to 49 board cm) | NVIDIA MotionBricks | `moves_batch.py`, `common.skim` |
| A charge into a fight walks on the board moves too, quickened (up to 1.8 times), keeping the guard the charge raises | game code (`SceneEngine.glide`) | desktop and Quest |
| Pawn `death.backward`, `death.left`, `death.right`: a stagger into the authored fall | NVIDIA MotionBricks (hit pose to the fall's half-way pose), then the CC0 fall; v2 retarget, props and markers | [COMBAT_LIBRARY_V2.md](play/COMBAT_LIBRARY_V2.md) |
| Pawn `hit.stagger-heavy` and `hit.right`: the authored reaction's onset, then a stumble to catch balance and back into the guard | NVIDIA MotionBricks | [COMBAT_LIBRARY_V2.md](play/COMBAT_LIBRARY_V2.md) |
| The duel's hit chosen by where and how hard the blow lands (head, heavy, light) as well as its side | game code (`hitReaction`) | desktop and Quest |
| A ragdoll's skin kept above the board as it falls and lies; a figure's own death clip no longer run at up to 2.6 times its speed | game code (`RagdollSystem.keepAbove`, `PieceView`) | [DEATHS.md](play/DEATHS.md) |
| The ragdoll blended in from the death clip over 0.18 s after the handover | game code (`RagdollSystem.pose`) | [DEATHS.md](play/DEATHS.md) |
| Pawn `hit.left` and `hit.back`: the same stumble, its feet kept on the board and re-planted by hand | NVIDIA MotionBricks, then two-bone IK | [COMBAT_LIBRARY_V2.md](play/COMBAT_LIBRARY_V2.md) |
| A blow stopped on the guard rocks the one who stopped it, guard held | game code (`PieceView.rockOnGuard`) | desktop and Quest |
| Each rank's own pace on the board (Pawn 1.03, Knight 1.10, Bishop 0.90, Rook 0.76, Queen 0.86, King 0.71 squares a second) and bearing (the King's and Queen's chest carried tall, the Knight's proud, the Pawn and Rook leaning into the step) | game code (`BOARD_PACE`, `BOARD_BEARING`, `PieceView.carryBearing`) | desktop and Quest |

Every old behaviour stays as the fallback: a figure whose board-move library has not loaded, whose rig is not the one the
library was baked on, a charge into a fight, a Knight's leap, reduced motion and the tactical map all move as before.

### Can MotionBricks make a fall?

No, not a whole one. Asked to go from the Pawn's guard to the lying pose of its own `death.backward`, `death.forward` or
`death.collapse`, it lowers the pelvis straight down and the body sinks through the board (the lowest head height reached
is the target's, but nothing tips or topples; `scripts/motionbricks/pieces/fall_try.py`). It is a locomotion model.
Asked for a mid-fall pose (the death clip's half-way frame) it does make a believable lead-in: a stagger back with the
trunk leaning, or a buckle at the knees. So the falls are the authored CC0 death clips for the buckle and Jolt for the
drop, the landing and the settle, joined part-way down (above).

### Board moves, old against new

Old: the match's march, measured from each figure's own walk clip as the game played it (retimed to the rank's footfall rate, the container carried at the move's cruise speed) on a one-square move. New: the board-move clips on the figure's own rig as the board shows them (grounded on the bind soles, as `PieceView.groundFeet` does); the walk is carried at its planted-foot speed, so what is left is the clip's own foot drift. Board units (a square is 1.02). Slide: the largest drift of a planted foot point within one contact. Skid: the furthest a foot point travels along the board while it stays on it (the toe rolling as the heel lifts gives a few centimetres in any walk). Turns: the feet are placed by hand, so the turn slide is what is left at the joins.

| Figure | Old march: planted-foot slip | New walk: planted-foot speed | New start / stop / turn: worst slide | New start and stops: worst skid | Feet below the board | Knees bent back (frames) | Pace in the match |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aethelgard Pawn | 102.0 cm/s (52% of the body's speed) | **8.0 cm/s** | 2.34 / 3.0 / 1.55 cm | 7.7 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Aethelgard Knight | 88.0 cm/s (42% of the body's speed) | **12.9 cm/s** | 2.69 / 1.43 / 3.43 cm | 21.1 cm | 0.0 cm | 9 | at least 1.03 squares/s |
| Aethelgard Rook | 91.0 cm/s (64% of the body's speed) | **10.6 cm/s** | 3.0 / 2.86 / 2.28 cm | 13.3 cm | 0.0 cm | 0 | at least 0.83 squares/s |
| Aethelgard Bishop | 56.0 cm/s (31% of the body's speed) | **9.9 cm/s** | 1.01 / 1.53 / 3.74 cm | 19.0 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Aethelgard Queen | 74.0 cm/s (48% of the body's speed) | **15.6 cm/s** | 3.53 / 3.74 / 3.16 cm | 16.3 cm | 0.0 cm | 0 | at least 0.88 squares/s |
| Aethelgard King | 56.0 cm/s (42% of the body's speed) | **16.0 cm/s** | 4.01 / 5.54 / 5.83 cm | 14.7 cm | 0.0 cm | 0 | at least 0.78 squares/s |
| Solforiz Pawn | 102.0 cm/s (52% of the body's speed) | **8.4 cm/s** | 1.26 / 2.35 / 3.07 cm | 20.4 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Solforiz Knight | 82.0 cm/s (39% of the body's speed) | **11.4 cm/s** | 1.33 / 2.84 / 3.26 cm | 25.0 cm | 0.0 cm | 1 | at least 1.03 squares/s |
| Solforiz Rook | 55.0 cm/s (39% of the body's speed) | **9.4 cm/s** | 0.91 / 1.44 / 2.53 cm | 26.1 cm | 0.0 cm | 0 | at least 0.83 squares/s |
| Solforiz Bishop | 60.0 cm/s (34% of the body's speed) | **9.8 cm/s** | 2.36 / 5.97 / 3.47 cm | 22.6 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Solforiz Queen | 24.0 cm/s (16% of the body's speed) | **13.1 cm/s** | 3.87 / 4.64 / 8.01 cm | 16.3 cm | 0.0 cm | 0 | at least 0.88 squares/s |
| Solforiz King | 8.0 cm/s (6% of the body's speed) | **13.3 cm/s** | 5.77 / 5.68 / 8.11 cm | 22.5 cm | 0.0 cm | 0 | at least 0.78 squares/s |
| Korvenia Pawn | 104.0 cm/s (53% of the body's speed) | **8.3 cm/s** | 1.08 / 1.37 / 1.74 cm | 22.2 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Korvenia Knight | 76.0 cm/s (36% of the body's speed) | **11.8 cm/s** | 1.49 / 2.95 / 2.8 cm | 28.2 cm | 0.0 cm | 0 | at least 1.03 squares/s |
| Korvenia Rook | 54.0 cm/s (38% of the body's speed) | **9.5 cm/s** | 2.78 / 3.42 / 5.81 cm | 14.4 cm | 0.0 cm | 0 | at least 0.83 squares/s |
| Korvenia Bishop | 62.0 cm/s (35% of the body's speed) | **11.2 cm/s** | 2.39 / 3.29 / 3.42 cm | 33.0 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Korvenia Queen | -19.0 cm/s (-12% of the body's speed) | **16.6 cm/s** | 1.87 / 4.17 / 13.14 cm | 24.1 cm | 0.0 cm | 0 | at least 0.88 squares/s |
| Korvenia King | -3.0 cm/s (-3% of the body's speed) | **14.4 cm/s** | 2.44 / 2.28 / 4.51 cm | 53.7 cm | 0.0 cm | 0 | at least 0.78 squares/s |
| Kwind-09 Pawn | 95.0 cm/s (48% of the body's speed) | **8.2 cm/s** | 0.61 / 1.36 / 3.05 cm | 27.7 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Kwind-09 Knight | 87.0 cm/s (41% of the body's speed) | **10.6 cm/s** | 0.94 / 2.68 / 10.47 cm | 27.4 cm | 0.0 cm | 0 | at least 1.03 squares/s |
| Kwind-09 Rook | 57.0 cm/s (40% of the body's speed) | **8.0 cm/s** | 0.64 / 3.73 / 2.45 cm | 22.0 cm | 0.0 cm | 0 | at least 0.83 squares/s |
| Kwind-09 Bishop | 61.0 cm/s (34% of the body's speed) | **10.7 cm/s** | 6.21 / 2.24 / 6.77 cm | 21.1 cm | 0.0 cm | 0 | at least 0.93 squares/s |
| Kwind-09 Queen | 27.0 cm/s (18% of the body's speed) | **12.7 cm/s** | 4.79 / 5.21 / 8.02 cm | 23.1 cm | 0.0 cm | 0 | at least 0.88 squares/s |
| Kwind-09 King | 8.0 cm/s (6% of the body's speed) | **12.9 cm/s** | 5.53 / 2.94 / 8.03 cm | 21.4 cm | 0.0 cm | 0 | at least 0.78 squares/s |

The Aethelgard Knight's bent-back frames are an elbow in its own confident-strut walk (the game's walk clip, which the
board walk is resampled from), carried into one of its stops.

### Rounds

Each round was filmed in the real match (Eclipse) before and after, and scored 0 to 10 against the creator's AAA rubric
(foot contact, weight, board moves, falls, handover, hit reactions, variety, duel readability, hard faults) by the agent
that made the clips, strictly and from the film rather than the metrics (no independent reviewer could be started).

| Round | Contact | Weight | Moves | Falls | Handover | Hits | Variety | Duels | Hard faults | Main changes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 | 4 | 4 | 4 | 6 | 3 | 5 | 7 | 3 | board moves, floor contact, ragdoll handover, dodges |
| 2 | 5 | 5 | 5 | 6 | 6 | 3 | 5 | 7 | 5 | stepped turn feet, pinned pelvis, pace floor, staggered Pawn falls, ragdoll skin kept above the board |
| 3 | 6 | 6 | 6 | 6 | 6 | 4 | 5 | 7 | 6 | starts and stops chosen against foot skid, charges on the board moves, hits by where and how hard they land, stumbling heavy and right-hand hits, short steps |
| 4 | 6 | 6 | 6 | 6 | 7 | 5 | 6 | 7 | 6 | rank pace and bearing, ragdoll blended in, all four directional Pawn hits stumble, guard rocks on a stopped blow |

Still short of AAA after round 4 (the last scored round): slides left in the Queen's very short moves and in turns;
long moves are slow; only the Pawns' backward, left and right falls have a stagger; the hit before a death is too brief
to read and no duel has a knockdown and get-up; a real difference in stride per rank would need new walk loops; the
duels' anticipation and follow-through were not reworked. The rubric's target was 9 on every item.

### Jiggle

The method is after JigglePhysics by Naelstrof (MIT, github.com/naelstrof/JigglePhysics): Verlet particles that chase
the animated pose, pulled back by an angle elasticity and held to their length by a length elasticity, on a fixed step
(1/120 s, at most 8 a frame) drawn interpolated between the last two steps. Crownfall's version is new three.js code
(`web/src/scene/jiggle/`: `jiggleMethod.ts` the method, `jiggle.ts` the figures); none of JigglePhysics' code is used.
Credited in the desktop Settings credits ("Jiggle Physics") with the licence at `/licenses/JigglePhysics-MIT.txt`.

- **Impact squish**: one spring on each figure's height (5.5 Hz, damping ratio 0.4: down in 45 ms, about a quarter of that back
  past rest, still within 0.4 s), drawn through the figure's own squash. Kicked by a heavy blow (power above 0.9: 0.12 to
  0.4 of the squash), a landing (0.25 to 0.7, in place of the old tweened settle), the body's fall (0.45, when physics
  brings the trunk down, or when the hand-animated fall lands) and each foot plant (0.05, the heavy ranks 0.07). A
  body lying on the board gives only downward. Off where motion is reduced.
- **Cloth**: a Verlet chain on a figure's own cape, cloak, tabard, plume, banner, mane, tail, tassel, hair, robe or skirt
  bones, kept off the body (capsules on its trunk, neck, head and limbs, from its own joints) and off the board. No
  bones were added. **None of the 24 rigged figures has such bones**: every rig has the same 24 skinned joints (22 body
  joints, `head_end` and `headfront`), and capes, gowns and robes are skinned to the spine and legs. So the cloth runs
  on nothing in the match today; it switches on by itself for a rig that has them. The figures that would gain most
  from added cloth bones (two to four in a chain from the upper back or the hips): the Aethelgard King (cape) and Queen
  (gown), the Solforiz Knight and its robed figures, and every army's Bishop (robes).
- **Desktop only**: the Quest app has its own match (it does not run the desktop scene), so it has neither. In VR from
  the desktop the squish runs and the cloth does not.
- **Cost** (32 figures, measured off-line on the 2.1 GHz Xeon the films are made on): the squish 0.004 ms a frame; with
  two cloth chains on every figure (a four-link cape and a two-link plume, 8 points each figure), 0.5 to 0.64 ms a frame
  on average and 0.7 to 0.9 ms at the 95th percentile, at 60, 72 or 90 frames a second. The squish costs nothing anyone
  could measure, so the Quest can take it. Full cloth on all 32 is about 4 to 7% of a 72 Hz frame on that machine and
  likely two to three times that on a Quest 3's browser: too much on top of the match. If cloth bones are added, the
  Quest would need it on the fighting pair only, or at half rate.

## Files

- `main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips/`: the libraries with adopted clips,
  `manifest.json` (each adopted clip's `source`, `quality`, `rootTravelMetres` and a `motionbricks` block with recipe, seed
  and the old-against-new numbers), `provenance.json` (`sources.motionbricks`, `clipSources`), `SOURCES.md`.
- `web/src/assets/chess/combat-v2/`: `defend.dodge-left` on all four rigs; `provenance.json` `generated.motionbricks`;
  each sidecar's `overlay`. See [COMBAT_LIBRARY_V2.md](play/COMBAT_LIBRARY_V2.md).
- `scripts/motionbricks/`: the pipeline (README there).

## Identity pins

The six crowd libraries, their `manifest.json` and `provenance.json` are pinned by SHA-256 (and the libraries by size) in
the population registry and in several runtime and candidate modules. Those pins now name the republished bytes:
`population-asset-integrity.ts`, `village-population-art-data.ts` (and its folder totals), `guard-watch-published.ts`,
the emergency, brewster and wood-workplace candidates, and `crowd-residents.ts`, `emergency-action-visuals.ts` and
`ordinary-work-animation.ts` in both apps. Every clip other than the adopted starts and stops is stored bit for bit as
before (the repacker copies stored accessors unchanged), so the work, guard and emergency clips those modules check are
the same motion; the wood-workplace candidate's certificate, a hash over its source pins, was recomputed for the same
reason. Historical evidence files under `docs/legacy/evidence` and the guard-watch add-on's own provenance keep the
hashes they were measured against.

## Licence notes

- The model: NVIDIA Open Model Agreement; commercial use is allowed and NVIDIA claims no ownership of outputs. The
  notice line is recorded with every adopted clip and in both provenance files.
- The runtime code: Apache-2.0 (`scripts/motionbricks/licenses/motionbricks-LICENSE.txt`).
- NVIDIA's sample motions are under the NVIDIA Sample Data Evaluation License (internal evaluation, no derivatives):
  not downloaded, not used.
- The crowd seeds are the libraries' own 100STYLE-derived hub and walks, so the adopted crowd clips keep the 100STYLE
  CC BY 4.0 attribution beside the MotionBricks notice. The Pawn seeds are the Pawns' own `ready.guard` (CC0-derived).
- Training data: NVIDIA's model card names Bones RigPlay 1 (RP1). Bones' dataset page (bones.studio/datasets#rp01,
  checked 22 November 2026) gives no licence or terms for RP1 and says nothing about models trained on it or their
  outputs; it describes Bones data generally as "IP-clean" and licensable, and says RP1 also powered NVIDIA's SONIC.
  We rely on NVIDIA's agreement for the model and its outputs; Bones' own RP1 terms remain unverified.
- Adapted code: josh-english-2k18/3rd-person-physics-sandbox (MIT; frame calibration and gait measures).
