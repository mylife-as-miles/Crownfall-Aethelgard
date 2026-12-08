"""Pawn duel clips: generate, bake on each Pawn rig, measure against the published combat-v2 clip, save."""
import json
import pickle
import sys
import time
from pathlib import Path

import numpy as np

import rig as R
import combat_retarget as cr
import mb
import metrics as M
from pawn_gen import Pawn

SPECS = {
    "defend.dodge-back": dict(id="defend.dodge-back", tags=["defense", "evade", "dodge", "back"], kind="dodge"),
    "defend.dodge-left": dict(id="defend.dodge-left", tags=["defense", "evade", "dodge", "left"], kind="dodge"),
    "defend.dodge-right": dict(id="defend.dodge-right", tags=["defense", "evade", "dodge", "right"], kind="dodge"),
    "hit.stagger-light": dict(id="hit.stagger-light", tags=["hit", "stagger", "light", "front"], kind="hit"),
    "hit.stagger-heavy": dict(id="hit.stagger-heavy", tags=["hit", "stagger", "heavy", "front"], kind="hit"),
    "attack.jab": dict(id="attack.jab", tags=["attack", "polearm", "high", "jab", "quick"], kind="thrust", spear="thrust", shield="front"),
    "attack.thrust": dict(id="attack.thrust", tags=["attack", "polearm", "mid", "thrust", "committed"], kind="thrust", spear="thrust"),
    # the pieces pass: a MotionBricks stagger into the authored fall (pieces/death_batch.py)
    "death.backward": dict(id="death.backward", tags=["death", "backward"], kind="death", anchor=True),
    "death.left": dict(id="death.left", tags=["death", "left", "derived"], kind="death", anchor=True, spin=-np.pi/2),
    "death.right": dict(id="death.right", tags=["death", "right", "derived"], kind="death", anchor=True, spin=np.pi/2),
    # the pieces pass: the authored reaction's onset, then a MotionBricks stumble away from the blow and back into the guard
    "hit.left": dict(id="hit.left", tags=["hit", "light", "left", "derived"], kind="hit",
                     derived="Hit_A's reaction turned 90 degrees to its onset (struck from the left, reeling right), then a MotionBricks stumble to the right and back into the guard, its feet kept on the board and re-planted by hand"),
    "hit.right": dict(id="hit.right", tags=["hit", "light", "right", "derived"], kind="hit",
                      derived="Hit_A's reaction turned -90 degrees to its onset (struck from the right, reeling left), then a MotionBricks stumble to the left and back into the guard"),
    "hit.back": dict(id="hit.back", tags=["hit", "light", "back", "derived"], kind="hit",
                     derived="Hit_A's reaction turned 180 degrees to its onset (struck from behind, pitching forward), then a MotionBricks stumble forward and back into the guard, its feet kept on the board and re-planted by hand"),
}


def candidates(P, cid):
    """Yield (label, SOMA pose) candidates for one clip."""
    meta = P.meta[cid]; net = meta["rootTravel"]["net"]
    g = P.ctx_guard(0)
    if cid.startswith("defend.dodge-"):
        for scale in (1.0, .9, .8, .7):
            tgt4 = P.shifted(P.ctx_guard(0), side=net[0]*scale, along=net[1]*scale)
            for tokens in ((6,), (7,)):
                for nt, tgt in ((1, tgt4[:1]), (4, tgt4)):
                    out, info = P.e.run(g, tgt, num_targets=nt, tokens=tokens)
                    yield f"guard->guard x{scale} of {net} tok{info['tokens']} nt{nt}", out
    elif cid.startswith("hit.stagger"):
        old = P.old(cid); F = old.frames
        chest = old.pos("Spine"); away = np.linalg.norm(chest-chest[0], axis=1); pk = int(np.argmax(away))
        end = P.soma_of(cid, [F-1])
        peak = P.soma_of(cid, list(range(max(0, pk-3), pk+1)))
        for tokens in ((6,), (7,)):
            # the published reaction's onset (to its furthest frame) kept, MotionBricks recovery to the guard
            onset = P.soma_of(cid, list(range(0, pk+1)))
            ctx = onset[-4:] if onset.frames >= 4 else mb.Pose.cat([onset[:1]]*(4-onset.frames)+[onset])
            back = P.ctx_guard(0); back = mb.Pose(back.R, back.p-back.p[0]+np.array([end.p[0, 0], back.p[0, 1], end.p[0, 2]]))
            out, info = P.e.run(ctx, back[:1], num_targets=1, tokens=tokens)
            yield f"onset0-{pk}+recovery tok{info['tokens']}", mb.Pose.cat([onset[:-1], out])
    else:
        old = P.old(cid); mk = {m["name"]: m["frame"] for m in P.meta[cid]["markers"]}; c = mk["contact"]
        hit = P.soma_of(cid, [max(0, c-1), c, min(old.frames-1, c+1), min(old.frames-1, c+2)])
        for t1 in ((6,), (7,)):
            a, ia = P.e.run(g, hit, num_targets=4, tokens=t1)
            for t2 in ((6,), (8,)):
                b, ib = P.e.run(a[-4:], P.ctx_guard(0)[:1], num_targets=1, tokens=t2)
                yield f"guard->contact tok{ia['tokens']} ->guard tok{ib['tokens']}", mb.Pose.cat([a[:-1], b])


def verdict(new, old, extra_ok=True):
    keys = [("maxSlideCm", .1), ("meanContactSpeedCmS", .2), ("hoverCm", .05), ("penetrationCm", .05),
            ("hyperextendedFrames", 0), ("maxSpeedJumpDegS", 10.), ("airborneFrames", 0)]
    worse = [k for k, tol in keys if (new[k] or 0) > (old[k] or 0)+tol]
    better = [k for k, tol in keys if (new[k] or 0) < (old[k] or 0)-tol]
    return (not worse and bool(better) and extra_ok), worse, better


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    keys = sys.argv[2].split(",") if len(sys.argv) > 2 else ["wp", "bp", "ep", "kp"]
    clips = sys.argv[3].split(",") if len(sys.argv) > 3 else list(SPECS)
    e = mb.Engine(); soma = R.soma_rig()
    rp = out/"pawn-report.json"; report = json.loads(rp.read_text()) if rp.exists() else {}
    for key in keys:
        P = Pawn(key, e, soma)
        for cid in clips:
            t0 = time.time(); spec = SPECS[cid]
            old = P.old(cid); rep_old = M.report(old)
            best = None
            for label, sp in candidates(P, cid):
                try:
                    pose, info, markers = P.bake(sp, spec)
                except Exception as ex:  # noqa
                    print("bake failed", cid, label, ex); continue
                m = P.as_motion(pose); rep = M.report(m)
                names = [n for n, f in markers]
                ok = True
                travel = (info["hips"][-1]-info["hips"][0])[[0, 2]]*P.squares
                if spec["kind"] == "dodge":
                    net = P.meta[cid]["rootTravel"]["net"]
                    direction = np.array(net)/max(np.linalg.norm(net), 1e-6)
                    ok = "evade" in names and float(np.dot(travel, direction)) >= .25
                if spec["kind"] == "thrust":
                    ok = "contact" in names and "ready" in names
                rep["travelSquares"] = [round(float(v), 3) for v in travel]
                # the director's choreography is timed on these clips: no more than 1.5x the published length, and an
                # attack's contact no later than 1.5x the published contact frame
                ok = ok and rep["seconds"] <= 1.5*rep_old["seconds"]+1e-6
                if spec["kind"] == "thrust" and "contact" in names:
                    oc = {mm["name"]: mm["frame"] for mm in P.meta[cid]["markers"]}["contact"]
                    ok = ok and dict(markers)["contact"] <= 1.5*oc+1
                rep["markers"] = {n: f for n, f in markers if not n.startswith("foot_")}
                adopt, worse, better = verdict(rep, rep_old, ok)
                s = rep["maxSlideCm"]+2*rep["penetrationCm"]+(rep["hoverCm"] or 0)+rep["maxSpeedJumpDegS"]/200+3*rep["airborneFrames"]+5*rep["hyperextendedFrames"]+(0 if adopt else 50)+(0 if ok else 100)
                if best is None or s < best[0]:
                    best = (s, label, pose, info, markers, rep, adopt, worse, better, sp)
            s, label, pose, info, markers, rep, adopt, worse, better, sp = best
            report[f"{key}/{cid}"] = dict(old=rep_old, new=rep, adopt=adopt, worse=worse, better=better, recipe=label,
                                          markers=[m for m in markers if not m[0].startswith("foot_")])
            with open(out/f"{key}--{cid}.pkl", "wb") as f:
                pickle.dump(dict(local_t=pose.local_t, local_r=pose.local_r, info={k: v for k, v in info.items() if k != "source_pos"},
                                 markers=markers, soma_R=sp.R, soma_p=sp.p, recipe=label), f)
            print(f"{key}/{cid}", "ADOPT" if adopt else "keep", label, "worse", worse, "better", better,
                  {k: (rep_old[k], rep[k]) for k in ("maxSlideCm", "airborneFrames", "penetrationCm", "seconds")}, round(time.time()-t0, 1), "s", flush=True)
            rp.write_text(json.dumps(report, indent=1, default=float))


if __name__ == "__main__":
    main()
