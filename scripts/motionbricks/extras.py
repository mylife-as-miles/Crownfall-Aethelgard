"""Adult-male motions with no slot in the game yet: turns in place and while walking, a jog loop with its start and
stop, a crouch-walk loop, and an idle weight shift. Seeds: the archetype's own hub and walk; the jog and the crouch
take only root targets (position, heading, speed and pelvis height; no pose), so the model supplies the gait."""
import json
import sys
from pathlib import Path

import numpy as np

import rig as R
import combat_retarget as cr
import gen as G
import mb
import metrics as M
from crowd_trans import Crowd

FPS = 30


def yawed(pose, yaw, pivot):
    """Turn a SOMA pose about +Y through `pivot` (x, z)."""
    A = mb.axis_angle([0, 1, 0], yaw); Rr = pose.R.copy(); Rr[:, 0] = A[None] @ Rr[:, 0]
    p = pose.p.copy(); c = np.array([pivot[0], 0, pivot[1]])
    p = (p-c) @ A.T+c
    return mb.Pose(Rr, p, pose.contacts)


def chain(e, ctx, targets, **kw):
    """Generate through a list of (target, num_targets, tokens, opts) in order, each from the last 4 frames."""
    out = []; cur = ctx
    for tgt, nt, tok, opts in targets:
        res, info = e.run(cur, tgt, num_targets=nt, tokens=tok, **opts)
        out.append(res if not out else res[1:]); cur = mb.Pose.cat(out)[-4:] if mb.Pose.cat(out).frames >= 4 else cur
    return mb.Pose.cat(out)


def root_window(pose_like, z0, speed, height=None, yaw=0., x0=0.):
    """Four root-only target frames moving along heading `yaw` at `speed` (pose channels are masked off; the hips
    rotation only carries the heading)."""
    A = mb.axis_angle([0, 1, 0], yaw); Rr = np.repeat(pose_like.R[:1], 4, 0).copy(); Rr[:, 0] = A[None] @ Rr[:, 0]
    d = np.array([np.sin(yaw), 0, np.cos(yaw)])
    p = np.array([x0, 0, z0])[None]+np.outer(np.arange(4)*speed/FPS, d)
    p[:, 1] = pose_like.p[0, 1] if height is None else height
    return mb.Pose(Rr, p)


def find_loop(m, lo, hi, min_len=20):
    """Best loop window [a, b) inside frames lo..hi of a Motion: smallest pose distance between a and b."""
    best = None
    for a in range(lo, hi-min_len):
        for b in range(a+min_len, hi):
            d = M.pose_distance(m, a, m, b)
            if best is None or d < best[0]:
                best = (d, a, b)
    return best


def finish_free(C, out, hub_start=False, hub_end=False, loop=False):
    """SOMA -> crowd, world space kept (travel stays in the hips), feet locked from the model's contacts."""
    m = G.from_soma(out, C.soma, C.rig, C.k)
    if hub_start or hub_end:
        G.endpoint_fix(m, (C.hub, 0) if hub_start else None, (C.hub, 0) if hub_end else None, fix_hips_pos=False)
    contacts = G.resample_contacts(out.contacts, m.frames)
    G.lock_feet(m, contacts)
    if hub_start or hub_end:
        G.endpoint_fix(m, (C.hub, 0) if hub_start else None, (C.hub, 0) if hub_end else None, fix_hips_pos=False)
    return m


def main():
    out_dir = Path(sys.argv[1]); out_dir.mkdir(parents=True, exist_ok=True)
    e = mb.Engine(); soma = R.soma_rig(); C = Crowd("adult-male", e, soma, "walk")
    hub = C.soma_hub; hub4 = mb.Pose.cat([hub]*4); hz = hub.p[0]
    v = C.speed*C.k; results = {}; motions = {}

    def keep(name, pose, m, **kw):
        rep = M.report(m, **kw); results[name] = rep; motions[name] = (m, pose)
        np.savez_compressed(out_dir/f"adult-male--{name}.npz", t=m.t, r=m.r, contacts=pose.contacts, soma_R=pose.R, soma_p=pose.p)
        print(name, rep, flush=True)

    # turns in place: hub -> the hub turned about the pelvis
    for deg in (90, 180):
        best = None
        for tok in ((8,), (9,), (10,), (11,)):
            tgt = yawed(hub, np.radians(deg), (hz[0], hz[2]))
            res, info = e.run(hub4, tgt, tokens=tok)
            m = finish_free(C, res)
            rep = M.report(m); s = rep["maxSlideCm"]+rep["maxSpeedJumpDegS"]/200+2*rep["penetrationCm"]
            if best is None or s < best[0]:
                best = (s, res, m)
        keep(f"turn_{deg}_in_place", best[1], best[2])
    # turns while walking: walk in, then the walk window turned and placed along the new heading
    for deg in (90, 180):
        best = None
        for tok in ((10,), (12,), (14,)):
            w_in = C.walk_window(0, -3*v/FPS)
            ctx = mb.Pose(w_in.R, w_in.p-np.array([0, 0, w_in.p[-1, 2]]))
            yaw = np.radians(deg); r = .6 if deg == 90 else .3
            end = np.array([r*np.sin(yaw)+0*(1-np.cos(yaw)), 0, .6 if deg == 90 else .2])
            tw = C.walk_window(0, 0.)
            tw = mb.Pose(tw.R, tw.p-np.array([0, 0, tw.p[0, 2]]))
            tw = yawed(tw, yaw, (0, 0)); tw = mb.Pose(tw.R, tw.p+np.array([end[0] if deg == 90 else 0, 0, end[2]]))
            res, info = e.run(ctx, tw, num_targets=4, tokens=tok)
            m = finish_free(C, res)
            rep = M.report(m, gait=True); s = rep["maxSlideCm"]+rep["maxSpeedJumpDegS"]/200+2*rep["penetrationCm"]
            if best is None or s < best[0]:
                best = (s, res, m)
        keep(f"turn_{deg}_walking", best[1], best[2], gait=True)
    # jog: root-only targets at 2.3 m/s, three chunks, then the best two-stride loop in the steady part
    jog_v = 2.3*C.k
    targets = [(root_window(hub, 1.2, jog_v), 4, (10, 11, 12), dict(target_pose_mask=False))]
    jog = chain(e, hub4, targets)
    for i in range(3):
        z = jog.p[-1, 2]+1.3*jog_v
        jog = mb.Pose.cat([jog, chain(e, jog[-4:], [(root_window(hub, z, jog_v), 4, (10, 11, 12), dict(target_pose_mask=False))])[1:]])
    mj = finish_free(C, jog)
    d, a, b = find_loop(mj, 40, mj.frames-1, 18)
    loop = R.Motion(C.rig, mj.t[a:b+1].copy(), mj.r[a:b+1].copy()); hid = C.rig.id("Hips")
    G.endpoint_fix(loop, None, (loop, 0), fix_hips_pos=False)
    keep("jog", jog[a:b+1], loop, loop=True, gait=True)
    # jog start (hub -> into the jog loop's first frame) and stop (jog -> hub)
    js = jog[:a+1]
    ms = finish_free(C, js, hub_start=True); keep("jog_start", js, ms, gait=True)
    stop_ctx = jog[b-3:b+1]
    hub_end = mb.Pose(hub.R, np.array([[jog.p[b, 0], hub.p[0, 1], jog.p[b, 2]+1.1]]))
    res, info = e.run(stop_ctx, hub_end, tokens=(8, 9, 10))
    mstop = finish_free(C, res, hub_end=True); keep("jog_stop", res, mstop, gait=True)
    # crouch-walk: the archetype's hub lowered into a crouch on our own rig (pelvis down a fifth of its height,
    # trunk leaning 25 degrees, feet kept by IK) as the travelling target pose
    cm = R.Motion(C.rig, C.hub.t.copy(), C.hub.r.copy()); feet = {sd: cm.pos(sd+"Foot").copy() for sd in ("Left", "Right")}
    hid = C.rig.id("Hips"); hw = cm.pos("Hips").copy(); hw[:, 1] *= .8; hw[:, 2] -= .06
    cm.t[:, hid] = C.rig.hips_local(hw); cm.dirty()
    R.premul(cm, "Spine02", np.tile(cr.qaxis([1, 0, 0], np.radians(25)), (1, 1)))
    for sd in ("Left", "Right"):
        R.limb_ik(cm, R.LEGS[sd], feet[sd])
    crouch_pose, _ = G.to_soma(cm, C.soma, C.lift)
    best = None
    for tok in ((10,), (12,), (14,)):
        crouch = chain(e, hub4, [(G.with_travel(mb.Pose.cat([crouch_pose]*4), dz=.7+np.arange(4)*.6/FPS), 4, tok, {})])
        for i in range(3):
            z = crouch.p[-1, 2]+.7
            crouch = mb.Pose.cat([crouch, chain(e, crouch[-4:], [(G.with_travel(mb.Pose.cat([crouch_pose]*4), dz=z+np.arange(4)*.6/FPS), 4, tok, {})])[1:]])
        mc = finish_free(C, crouch)
        d, a_, b_ = find_loop(mc, mc.frames//3, mc.frames-1, 24)
        cl = R.Motion(C.rig, mc.t[a_:b_+1].copy(), mc.r[a_:b_+1].copy()); G.endpoint_fix(cl, None, (cl, 0), fix_hips_pos=False)
        rep = M.report(cl, loop=True, gait=True); sc = rep["maxSlideCm"]+rep["maxSpeedJumpDegS"]/200+5*rep["hyperextendedFrames"]
        if best is None or sc < best[0]:
            best = (sc, crouch[a_:b_+1], cl)
    keep("crouch_walk", best[1], best[2], loop=True, gait=True)
    # idle weight shift: hub -> hub with the pelvis over the left foot -> hub, a loop on the hub
    lf = C.soma_hub.p[0]
    shift = mb.Pose(hub.R, hub.p+np.array([[.045, -.01, 0.]]))
    idle = chain(e, hub4, [(shift, 1, (12, 13, 14), dict(target_pose_mask=False)), (hub, 1, (12, 13, 14), {})])
    mi = finish_free(C, idle, hub_start=True, hub_end=True)
    keep("idle_shift", idle, mi, loop=True)
    old_idle = R.clip_motion(C.rig, "idle"); results["old_idle"] = M.report(old_idle, loop=True)
    old_idle_b = R.clip_motion(C.rig, "idle_b"); results["old_idle_b"] = M.report(old_idle_b, loop=True)
    old_walk = R.clip_motion(C.rig, "walk"); tr = np.zeros((old_walk.frames, 3)); tr[:, 2] = np.arange(old_walk.frames)/FPS*C.speed
    results["old_walk"] = M.report(old_walk, tr, loop=True, gait=True)
    (out_dir/"extras-report.json").write_text(json.dumps(results, indent=1))


if __name__ == "__main__":
    main()
