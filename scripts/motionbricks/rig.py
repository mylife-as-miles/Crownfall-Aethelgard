"""Rigs and retargeting between SOMA (MotionBricks) and the Crownfall rigs.

Reuses the numpy core of scripts/chess/combat_retarget.py (GLB sampling, FK,
quaternions, two-bone IK, plant intervals) and its retarget convention: each
mapped bone keeps the source's world-space rotation delta from its reference
pose, applied to the target bind pose turned by the shortest arc onto the
source's reference bone direction. glTF space: Y up, the body faces +Z, +X is
its left. Quaternions (x, y, z, w).
"""
import os
import sys
from pathlib import Path

import numpy as np

WT = Path(os.environ.get("CF_WT", Path(__file__).resolve().parents[2]))
sys.path.insert(0, str(WT/"scripts/chess"))
import combat_retarget as cr  # noqa: E402
import mb  # noqa: E402

FPS = 30
CANON = ["Hips", "Spine02", "Spine01", "Spine", "neck", "Head",
         "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "RightShoulder", "RightArm", "RightForeArm", "RightHand",
         "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"]
MAPS = {
    "soma": {"Hips": "Hips", "Spine02": "Spine1", "Spine01": "Spine2", "Spine": "Chest", "neck": "Neck1", "Head": "Head",
             "LeftShoulder": "LeftShoulder", "LeftArm": "LeftArm", "LeftForeArm": "LeftForeArm", "LeftHand": "LeftHand",
             "RightShoulder": "RightShoulder", "RightArm": "RightArm", "RightForeArm": "RightForeArm", "RightHand": "RightHand",
             "LeftUpLeg": "LeftLeg", "LeftLeg": "LeftShin", "LeftFoot": "LeftFoot", "LeftToeBase": "LeftToeBase",
             "RightUpLeg": "RightLeg", "RightLeg": "RightShin", "RightFoot": "RightFoot", "RightToeBase": "RightToeBase"},
    "crowd": {"Hips": "hips", "Spine02": "spine_01", "Spine01": "spine_02", "Spine": "spine_03", "neck": "neck", "Head": "head",
              "LeftShoulder": "clavicle_l", "LeftArm": "upperarm_l", "LeftForeArm": "forearm_l", "LeftHand": "hand_l",
              "RightShoulder": "clavicle_r", "RightArm": "upperarm_r", "RightForeArm": "forearm_r", "RightHand": "hand_r",
              "LeftUpLeg": "thigh_l", "LeftLeg": "calf_l", "LeftFoot": "foot_l", "LeftToeBase": "toes_l",
              "RightUpLeg": "thigh_r", "RightLeg": "calf_r", "RightFoot": "foot_r", "RightToeBase": "toes_r"},
    "pawn": {n: n for n in CANON},
}
LEGS = {"Left": ("LeftUpLeg", "LeftLeg", "LeftFoot"), "Right": ("RightUpLeg", "RightLeg", "RightFoot")}


class SomaSkel(cr.Skeleton):
    """mb.Soma as a combat_retarget Skeleton (no GLB)."""

    def __init__(self, soma=None):
        s = soma or mb.Soma(); self.soma = s
        self.path = "soma"; self.names = list(s.names); self.count = s.J
        self.index = {n: i for i, n in enumerate(self.names)}; self.parent = list(s.parents)
        self.order = list(range(s.J))                      # USD joint order is parents-first
        self.rest_t = s.rest_t.copy(); self.rest_r = cr.matq(s.rest_R); self.rest_s = np.ones((s.J, 3))
        self.animations = {}; self.doc = {"nodes": [{"name": n} for n in self.names]}
        self._kids = [[j for j in range(s.J) if s.parents[j] == i] for i in range(s.J)]

    def children(self, i):
        return self._kids[i]


class Rig:
    """A skeleton plus its canonical joint map and rest frames."""

    def __init__(self, family, skel, rest_clip=None, rest_time=0.0):
        self.family = family; self.skel = skel; self.map = MAPS[family]
        sk = skel
        t, r, s = sk.sample(rest_clip, [rest_time]) if rest_clip else sk.sample(None, [0])
        self.ref_world = sk.fk(t, r, s)[0]                   # reference pose (for alignment and deltas)
        self.bind_world = sk.fk(*sk.sample(None, [0]))[0]
        self.id = lambda name: sk.index[self.map.get(name, name)]
        self.ref_pos = {c: self.ref_world[self.id(c), :3, 3] for c in self.map}
        self.ref_rot = {c: cr.world_rot(self.ref_world[self.id(c)][None])[0] for c in self.map}
        hips = self.id("Hips"); par = sk.parent[hips]
        self.hips_parent = self.bind_world[par] if par >= 0 else np.eye(4)
        self.hips_parent_inv = np.linalg.inv(self.hips_parent)
        bw = self.bind_world
        self.ankle = {s_: float(bw[self.id(s_+"Foot"), 1, 3]) for s_ in ("Left", "Right")}
        self.toe = {s_: float(bw[self.id(s_+"ToeBase"), 1, 3]) for s_ in ("Left", "Right")}
        self.head_h = float(bw[self.id("Head"), 1, 3])
        self.hips_forward = cr.qrot(cr.qinv(cr.world_rot(bw[self.id("Hips")][None])[0]), np.array([0., 0., 1.]))
        self.leg = float(np.linalg.norm(bw[self.id("LeftUpLeg"), :3, 3]-bw[self.id("LeftLeg"), :3, 3])
                         + np.linalg.norm(bw[self.id("LeftLeg"), :3, 3]-bw[self.id("LeftFoot"), :3, 3]))

    def hips_local(self, world_pos):
        p = np.concatenate([world_pos, np.ones((len(world_pos), 1))], 1)
        return (self.hips_parent_inv @ p.T).T[:, :3]

    def hips_world(self, local_t):
        p = np.concatenate([local_t, np.ones((len(local_t), 1))], 1)
        return (self.hips_parent @ p.T).T[:, :3]


def soma_rig():
    sk = SomaSkel(); return Rig("soma", sk)


def glb_rig(family, path, rest_clip=None):
    return Rig(family, cr.Skeleton(path), rest_clip)


class Motion:
    """World-space motion of a rig: local TRS arrays [F,N,...] (xyzw quats)."""

    def __init__(self, rig, t, r, s=None):
        self.rig = rig; self.t = np.asarray(t, float); self.r = np.asarray(r, float)
        self.s = np.tile(rig.skel.rest_s, (len(t), 1, 1)) if s is None else s
        self._w = None

    @property
    def frames(self):
        return len(self.t)

    def world(self):
        if self._w is None:
            self._w = self.rig.skel.fk(self.t, self.r, self.s)
        return self._w

    def pos(self, c):
        return self.world()[:, self.rig.id(c), :3, 3]

    def rot(self, c):
        return cr.world_rot(self.world()[:, self.rig.id(c)])

    def dirty(self):
        self._w = None


def clip_motion(rig, clip, start=0, end=None):
    sk = rig.skel; dur = sk.duration(clip); n = int(round(dur*FPS))
    end = n if end is None else end
    t, r, s = sk.sample(clip, np.arange(start, end+1)/FPS)
    return Motion(rig, t, r, s)


def soma_motion(rig, pose):
    """mb.Pose -> Motion on the SomaSkel rig."""
    F = pose.frames; sk = rig.skel
    t = np.tile(sk.rest_t, (F, 1, 1)); t[:, 0] = pose.p
    r = cr.matq(pose.R.reshape(-1, 3, 3)).reshape(F, -1, 4)
    return Motion(rig, t, r)


def motion_soma(m):
    """Motion on the SomaSkel rig -> mb.Pose."""
    F = m.frames
    return mb.Pose(cr.qmat(m.r.reshape(-1, 4)).reshape(F, -1, 3, 3), m.t[:, 0].copy())


def _frame(primary, secondary):
    x = primary/np.linalg.norm(primary); y = secondary-x*np.dot(secondary, x); y /= np.linalg.norm(y); z = np.cross(x, y)
    return cr.matq(np.stack([x, y, z], 1))


def alignment(target, source):
    """Per-bone rotation taking the target's reference bone frame onto the source's.

    Frame calibration adapted from josh-english-2k18/3rd-person-physics-sandbox, src/character/retarget.ts (MIT,
    Copyright (c) 2025 Josh English): each bone's frame is its direction toward its child plus a secondary axis
    (across the hips for the trunk and legs, the body's forward for the arms), so bone twist is calibrated too and
    rigs with different bind poses (T, A, arms forward) line up."""
    out = {}
    def body_axes(rig):
        across = rig.ref_pos["LeftUpLeg"]-rig.ref_pos["RightUpLeg"]; across[1] = 0; across /= np.linalg.norm(across)
        return across, np.cross(across, [0., 1., 0.])
    ta, tf = body_axes(target); sa, sf = body_axes(source)
    for name in source.map:
        if name not in target.map:
            continue
        child = cr._mapped_child(name, source.map)
        if child is None:
            continue
        dt = target.ref_pos[child]-target.ref_pos[name]; ds = source.ref_pos[child]-source.ref_pos[name]
        arm = any(k in name for k in ("Shoulder", "Arm"))
        st, ss = (tf, sf) if arm else (ta, sa)
        if abs(np.dot(dt/np.linalg.norm(dt), st)) > .95 or abs(np.dot(ds/np.linalg.norm(ds), ss)) > .95:
            out[name] = cr.qbetween(dt, ds); continue
        out[name] = cr.qmul(_frame(ds, ss), cr.qinv(_frame(dt, st)))
    for name, parent in (("LeftHand", "LeftForeArm"), ("RightHand", "RightForeArm"), ("LeftToeBase", "LeftFoot"), ("RightToeBase", "RightFoot")):
        out[name] = out[parent]
    out["Head"] = out.get("neck", np.array([0., 0., 0., 1.])) if "Head" not in out else out["Head"]
    return out


def set_world_rot(m, idx, quats):
    sk = m.rig.skel; chain = []; p = sk.parent[idx]
    while p >= 0:
        chain.append(p); p = sk.parent[p]
    parent = np.tile([0., 0., 0., 1.], (m.frames, 1))
    for j in reversed(chain):
        parent = cr.qmul(parent, m.r[:, j])
    m.r[:, idx] = cr.qnorm(cr.qmul(cr.qinv(parent), quats)); m.dirty()


def transfer(source_motion, target, scale=None):
    """Rotations as world deltas from the source reference pose; hips path scaled by leg length."""
    src = source_motion.rig; F = source_motion.frames; sw = source_motion.world()
    align = alignment(target, src)
    tsk = target.skel
    out = Motion(target, np.tile(tsk.rest_t, (F, 1, 1)), np.tile(tsk.rest_r, (F, 1, 1)))
    inv_map = {target.skel.index[target.map[c]]: c for c in target.map}
    for i in tsk.order:
        c = inv_map.get(i)
        if c is None or c not in src.map or c not in align:
            continue
        delta = cr.qmul(cr.world_rot(sw[:, src.id(c)]), cr.qinv(src.ref_rot[c])[None])
        tref = cr.world_rot(target.ref_world[target.id(c)][None])[0]
        set_world_rot(out, i, cr.qmul(delta, cr.qmul(align[c], tref)[None]))
    k = scale if scale is not None else target.leg/src.leg
    hs = sw[:, src.id("Hips"), :3, 3]; h0s = src.ref_pos["Hips"]; h0t = target.bind_world[target.id("Hips"), :3, 3]
    hips = h0t+k*(hs-h0s)
    out.t[:, target.id("Hips")] = target.hips_local(hips); out.dirty()
    return out, k


def ground_offset(m):
    """Lowest foot point (ankle, toe) relative to its bind height, per frame."""
    r = m.rig
    lows = [m.pos(s+"Foot")[:, 1]-r.ankle[s] for s in ("Left", "Right")]+[m.pos(s+"ToeBase")[:, 1]-r.toe[s] for s in ("Left", "Right")]
    return np.min(np.stack(lows, 1), 1)


def decay(offset, active, frames=5):
    return cr._decay_offsets(offset, active, frames)


def foot_lock(m, plants, frames_blend=5, toe_plants=None, keep_toe=True):
    """Lock each foot's ankle (x, z at the plant's first frame, y at its bind height) through its plant
    intervals with two-bone IK; locks blend in and out over `frames_blend` frames. Returns residuals (m)."""
    r = m.rig; res = {}
    for side in ("Left", "Right"):
        chain = LEGS[side]; fk = m.pos(chain[2]).copy(); F = m.frames
        offset = np.zeros((F, 3)); active = np.zeros(F, bool)
        for a, b in plants.get(side, []):
            lock = np.array([fk[a:b+1, 0].mean() if False else fk[a, 0], r.ankle[side], fk[a, 2]])
            offset[a:b+1] = lock-fk[a:b+1]; active[a:b+1] = True
        offset = decay(offset, active, frames_blend)
        target = fk+offset; target[:, 1] = np.maximum(target[:, 1], .6*r.ankle[side])
        toe_rot = m.rot(side+"ToeBase").copy(); foot_rot = m.rot(chain[2]).copy()
        res[side] = limb_ik(m, chain, target)
        res[side] = float(res[side][active].max()) if active.any() else 0.
    return res


def limb_ik(m, chain, targets):
    upper, lower, end = chain; r = m.rig
    a, b, c = m.pos(upper).copy(), m.pos(lower).copy(), m.pos(end).copy()
    end_rot = m.rot(end).copy()
    qu = np.empty((m.frames, 4)); ql = np.empty((m.frames, 4))
    for f in range(m.frames):
        qu[f], ql[f] = cr.two_bone_ik(a[f], b[f], c[f], targets[f])
    premul(m, upper, qu); premul(m, lower, ql)
    set_world_rot(m, r.id(end), end_rot)
    return np.linalg.norm(m.pos(end)-targets, axis=1)


def premul(m, c, quats):
    cur = m.rot(c); set_world_rot(m, m.rig.id(c), cr.qmul(quats, cur))


def plants_from_height(m, side, thresh=.025, speed=.35, min_frames=3):
    """Geometric plants of one foot on the target rig: ankle within `thresh` of its bind height and slow."""
    r = m.rig; p = m.pos(side+"Foot"); toe = m.pos(side+"ToeBase")
    h = np.minimum(p[:, 1]-r.ankle[side], toe[:, 1]-r.toe[side])
    v = np.zeros(m.frames)
    if m.frames > 1:
        d = np.linalg.norm(np.diff(p[:, [0, 2]], axis=0), axis=1)*FPS; v[1:] = d; v[0] = d[0]
    return cr.plant_intervals(h, v, thresh*1.8, thresh, speed, min_frames)


def intervals(mask, min_frames=2):
    out = []; i = 0; n = len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j+1 < n and mask[j+1]:
                j += 1
            if j-i+1 >= min_frames or i == 0 or j == n-1:
                out.append((i, j))
            i = j+1
        else:
            i += 1
    return out
