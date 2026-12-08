"""Generation recipes: seeds from our own rigs and clips, MotionBricks in between, retarget back."""
import numpy as np

import rig as R  # noqa (puts combat_retarget on the path)
import combat_retarget as cr
import mb
import rig as R

FPS = 30


def to_soma(m, soma, lift=None):
    """Our clip frames -> SOMA mb.Pose, feet set on the ground (a constant hips shift; computed here unless given)."""
    s, k = R.transfer(m, soma)
    if lift is None:
        lift = float(np.min(R.ground_offset(s)))
    s.t[:, 0, 1] -= lift; s.dirty()
    return R.motion_soma(s), lift


def with_travel(pose, dz=None, dx=None):
    p = pose.p.copy()
    if dz is not None:
        p[:, 2] += dz
    if dx is not None:
        p[:, 0] += dx
    return mb.Pose(pose.R, p, pose.contacts)


def from_soma(pose, soma, target, k=None):
    out, k = R.transfer(R.soma_motion(soma, pose), target, k)
    return out


def endpoint_fix(m, start=None, end=None, joints=None, fix_hips_pos=True):
    """Blend the start and end residuals (local rotations and hips translation) across the clip so frame 0
    equals `start` (Motion, frame) and the last frame equals `end`. The engine's own endpoint correction,
    on the target rig."""
    F = m.frames; w = np.arange(F)/max(1, F-1); sk = m.rig.skel
    hid = m.rig.id("Hips")
    idx = range(sk.count) if joints is None else joints
    for j in idx:
        qs = cr.qmul(cr.qinv(m.r[0, j]), start[0].r[start[1], j]) if start else None
        qe = cr.qmul(cr.qinv(m.r[-1, j]), end[0].r[end[1], j]) if end else None
        for f in range(F):
            q = m.r[f, j]
            if qs is not None:
                q = cr.qmul(q, cr.qslerp([0, 0, 0, 1], qs, 1-w[f]))
            if qe is not None:
                q = cr.qmul(q, cr.qslerp([0, 0, 0, 1], qe, w[f]))
            m.r[f, j] = cr.qnorm(q)
    if fix_hips_pos:
        ds = (start[0].t[start[1], hid]-m.t[0, hid]) if start else 0
        de = (end[0].t[end[1], hid]-m.t[-1, hid]) if end else 0
        m.t[:, hid] = m.t[:, hid]+np.outer(1-w, ds if start else np.zeros(3))+np.outer(w, de if end else np.zeros(3))
    m.dirty(); return m


def lock_feet(m, contacts, travel=None, blend=4, thresh=.5):
    """Two-bone IK foot lock in world space (travel added), from heel and toe contacts [F,4] (L heel, L toe,
    R heel, R toe). While the heel is down the ankle is held at its plant point on the ground (bind height);
    while only the toe is down the toe is held and the ankle follows it; no foot point goes below its standing
    height. A plant touching a clip end is anchored at that end frame so joins stay exact."""
    F = m.frames; res = {}; r = m.rig
    tr = np.zeros((F, 3)) if travel is None else travel
    for side, (hc, tc) in (("Left", (0, 1)), ("Right", (2, 3))):
        chain = R.LEGS[side]
        ank = m.pos(chain[2]).copy()+tr; toe = m.pos(side+"ToeBase").copy()+tr
        heel = contacts[:, hc] > thresh; toe_dn = (contacts[:, tc] > thresh) & ~heel
        want = ank.copy(); active = np.zeros(F, bool)
        for a, b in R.intervals(heel, 2):
            anchor = F-1 if b == F-1 else a
            lock = ank[anchor].copy()
            if 0 < anchor < F-1 or (anchor == 0 and a > 0):
                lock[1] = r.ankle[side]
            if a == 0:
                lock = ank[0].copy()
            want[a:b+1] = lock; active[a:b+1] = True
        for a, b in R.intervals(toe_dn, 2):
            anchor = F-1 if b == F-1 else a
            lock = toe[anchor].copy()
            if 0 < anchor < F-1:
                lock[1] = max(r.toe[side], min(lock[1], r.toe[side]+.01))
            want[a:b+1] = lock-(toe[a:b+1]-ank[a:b+1]); active[a:b+1] = True
        offset = np.where(active[:, None], want-ank, 0.)
        offset = R.decay(offset, active, blend)
        target = ank+offset
        # never below the standing heights
        drop_toe = (toe+offset)[:, 1]-r.toe[side]
        target[:, 1] += np.maximum(0, -drop_toe)
        target[:, 1] = np.maximum(target[:, 1], r.ankle[side])
        err = R.limb_ik(m, chain, target-tr)
        res[side] = float(err[active].max()) if active.any() else 0.
    return res


def contact_plants(contacts, thresh=.5, min_frames=3):
    """MotionBricks heel/toe contacts -> plant intervals per side (heel or toe down)."""
    out = {}
    for side, (h, t) in (("Left", (0, 1)), ("Right", (2, 3))):
        down = (contacts[:, h] > thresh) | (contacts[:, t] > thresh)
        out[side] = R.intervals(down, min_frames)
    return out


def resample_contacts(contacts, F):
    if contacts is None or len(contacts) == F:
        return contacts
    x = np.linspace(0, 1, len(contacts)); y = np.linspace(0, 1, F)
    return np.stack([np.interp(y, x, contacts[:, i]) for i in range(contacts.shape[1])], 1)
