"""One quality report for old and new clips on the same target rig, in world space (travel applied).

Foot points: ankle (the rig's foot joint) and toe (its toe joint). A point is in contact when it is within
2.5 cm of its bind height (its standing height) and moving under 0.35 m/s horizontally... the same test for both
clips, so the comparison is like for like.

- slide: horizontal drift of a contact point within one contact interval (max, cm) and the mean contact speed (cm/s)
- hover (contact error): mean height of the lower foot point above its standing height while that foot is in
  contact (cm); with penetration this says how well the feet meet the ground during stance
- penetration: deepest foot point below its standing height (cm)
- joint limits: frames with a knee or elbow bent backwards past 3 degrees, the largest such angle, and the largest
  frame-to-frame jump in joint angular speed (deg/s), the crowd library's `jointJumps` measure
- seams: for loops, the pose and speed jump from the last frame to the first; for transitions, the pose distance to
  the clip or hub they join
- gait (locomotion): same-foot repeated footfalls, step-length asymmetry and hip bounce, after
  josh-english-2k18/3rd-person-physics-sandbox src/motion/__tests__/gait.test.ts (MIT, Copyright (c) 2025 Josh English)
"""
import numpy as np

import rig as R
import rig as R  # noqa (puts combat_retarget on the path)
import combat_retarget as cr

FPS = 30


def _contacts(m, side, travel=None):
    r = m.rig; out = {}
    ank = getattr(r, "stand_ankle", r.ankle); toe = getattr(r, "stand_toe", r.toe)
    for part, joint, rest in (("heel", side+"Foot", ank[side]), ("toe", side+"ToeBase", toe[side])):
        p = m.pos(joint).copy()
        if travel is not None:
            p = p+travel
        h = p[:, 1]-rest
        v = np.zeros(len(p))
        if len(p) > 1:
            d = np.linalg.norm(np.diff(p[:, [0, 2]], axis=0), axis=1)*FPS; v[1:] = d; v[0] = d[0]
        contact = (h < .025) & (v < .35)
        out[part] = (p, h, v, contact)
    return out


def set_standing(rig, hub_motion, frame=0):
    """Standing heights of the foot points: the lower of the bind pose and the family's hub pose (crowd: idle
    frame 0; Pawn: ready.guard frame 0), so a stance that rolls the foot is not read as penetration."""
    rig.stand_ankle = {s: min(rig.ankle[s], float(hub_motion.pos(s+"Foot")[frame, 1])) for s in ("Left", "Right")}
    rig.stand_toe = {s: min(rig.toe[s], float(hub_motion.pos(s+"ToeBase")[frame, 1])) for s in ("Left", "Right")}
    # natural bend direction of each knee and elbow, in the upper bone's own frame, from the hub pose
    rig.hinge_ref = {}
    for s_ in ("Left", "Right"):
        for a, b, c in ((s_+"UpLeg", s_+"Leg", s_+"Foot"), (s_+"Arm", s_+"ForeArm", s_+"Hand")):
            pa, pb, pc = (hub_motion.pos(n)[frame] for n in (a, b, c))
            n = np.cross(pb-pa, pc-pb)
            if np.linalg.norm(n) > np.sin(np.radians(4))*np.linalg.norm(pb-pa)*np.linalg.norm(pc-pb):
                rig.hinge_ref[b] = cr.qrot(cr.qinv(hub_motion.rot(a)[frame]), n/np.linalg.norm(n))


def angle_between(a, b):
    a = a/np.linalg.norm(a, axis=-1, keepdims=True); b = b/np.linalg.norm(b, axis=-1, keepdims=True)
    return np.degrees(np.arccos(np.clip(np.sum(a*b, -1), -1, 1)))


def hinge_back(m, a, b, c, forward_sign):
    """Signed bend at b of chain a-b-c: negative when bent against the hinge's natural direction.
    forward_sign=+1: the joint should bend so c moves behind (knee); -1 for elbows, which bend forward."""
    pa, pb, pc = m.pos(a), m.pos(b), m.pos(c)
    u = pb-pa; w = pc-pb
    ang = angle_between(u, w)
    ref = getattr(m.rig, "hinge_ref", {}).get(b)
    if ref is not None:
        # the bend's axis in the upper bone's frame against the hub's: opposite means bent backwards
        n = np.cross(u, w); n_ref = cr.qrot(m.rot(a), np.tile(ref, (m.frames, 1)))
        s = np.sign(np.sum(n*n_ref, -1)); s[ang < 3.0] = 1
        return ang*s
    # bend direction measured in the body frame: +Z of the hips' world rotation is forward
    hips_rot = m.rot("Hips"); fwd = cr.qrot(hips_rot, np.tile(m.rig.hips_forward, (m.frames, 1)))
    cross_dir = w-u*(np.sum(w*u, -1, keepdims=True)/np.sum(u*u, -1, keepdims=True))
    s = np.sign(np.sum(cross_dir*fwd, -1))*-forward_sign
    s[ang < 1.0] = 1
    return ang*s


def report(m, travel=None, loop=False, join_start=None, join_end=None, gait=False):
    r = m.rig; F = m.frames; out = {"frames": F, "seconds": round((F-1)/FPS, 3)}
    slides = []; speeds = []; hover = []; pen = 0.
    plants_order = []
    for side in ("Left", "Right"):
        c = _contacts(m, side, travel)
        for part, (p, h, v, contact) in c.items():
            pen = max(pen, float(-h.min()))
            for a, b in R.intervals(contact, 3):
                seg = p[a:b+1, [0, 2]]
                slides.append(float(np.max(np.linalg.norm(seg-seg[0], axis=1))))
                speeds.extend(list(v[a:b+1]))
        hc = np.minimum(c["heel"][1], c["toe"][1]); anyc = c["heel"][3] | c["toe"][3]
        if anyc.any():
            hover.extend(list(np.maximum(hc[anyc], 0)))
        for a, b in R.intervals(c["heel"][3] | c["toe"][3], 3):
            plants_order.append((a, side, c["heel"][0][a]))
    # first foot lift and last foot movement (s): how soon a start gets going and how soon a stop settles
    lifted = np.zeros(F, bool); moving = np.zeros(F, bool); air = np.ones(F, bool)
    for side in ("Left", "Right"):
        c = _contacts(m, side, travel)
        lifted |= ~(c["heel"][3] | c["toe"][3])
        air &= (c["heel"][1] > .025) & (c["toe"][1] > .025)
        moving |= (c["heel"][2] > .1) | (c["toe"][2] > .1)
    out["airborneFrames"] = int(air.sum())
    out["firstLiftSeconds"] = round(float(np.argmax(lifted))/FPS, 3) if lifted.any() else None
    out["lastStepSeconds"] = round(float(F-1-np.argmax(moving[::-1]))/FPS, 3) if moving.any() else None
    out["maxSlideCm"] = round(100*max(slides), 2) if slides else 0.
    out["meanContactSpeedCmS"] = round(100*float(np.mean(speeds)), 2) if speeds else 0.
    out["hoverCm"] = round(100*float(np.mean(hover)), 2) if hover else None
    out["penetrationCm"] = round(100*max(pen, 0.), 2)
    # joint limits
    back = []; worst = 0.
    for s in ("Left", "Right"):
        k = hinge_back(m, s+"UpLeg", s+"Leg", s+"Foot", +1)
        e = hinge_back(m, s+"Arm", s+"ForeArm", s+"Hand", -1)
        for a in (k, e):
            back.append(a < -3); worst = min(worst, float(a.min()))
    out["hyperextendedFrames"] = int(np.any(np.stack(back), 0).sum())
    out["worstHyperextensionDeg"] = round(max(0., -worst), 1)
    # angular speed jumps over the mapped joints
    jumps = 0.; at = None
    if F > 3:
        for c_ in R.CANON:
            q = m.rot(c_)
            d = np.abs(np.sum(q[1:]*q[:-1], -1)).clip(0, 1); w = np.degrees(2*np.arccos(d))*FPS
            j = np.abs(np.diff(w))
            if j.max() > jumps:
                jumps = float(j.max()); at = f"{c_}@{int(np.argmax(j))+1}"
    out["maxSpeedJumpDegS"] = round(jumps, 1); out["jumpAt"] = at
    if loop and F > 2:
        out["seamDegrees"] = round(pose_distance(m, F-1, m, 0), 2)
    if join_start is not None:
        out["startSeamDegrees"] = round(pose_distance(m, 0, *join_start), 2)
    if join_end is not None:
        out["endSeamDegrees"] = round(pose_distance(m, F-1, *join_end), 2)
    if gait:
        plants_order.sort(key=lambda x: x[0])
        rep = sum(1 for i in range(1, len(plants_order)) if plants_order[i][1] == plants_order[i-1][1])
        lens = [float(np.linalg.norm((plants_order[i][2]-plants_order[i-1][2])[[0, 2]])) for i in range(1, len(plants_order))
                if plants_order[i][1] != plants_order[i-1][1]]
        hips = m.pos("Hips")[:, 1]
        out["gait"] = dict(footfalls=len(plants_order), sameFootRepeats=rep,
                           asymmetry=round(float(np.mean(np.abs(np.diff(lens)))/max(np.mean(lens), 1e-3)), 3) if len(lens) > 1 else None,
                           hipBounceCm=round(100*float(np.std(hips)), 2))
    return out


def pose_distance(a, fa, b, fb):
    """Largest rotation between matching mapped joints (degrees), hips orientation included."""
    out = 0.
    for c in R.CANON:
        qa = a.r[fa, a.rig.id(c)]; qb = b.r[fb, b.rig.id(c)]
        out = max(out, float(np.degrees(2*np.arccos(min(1., abs(float(np.dot(qa, qb))))))))
    return out
