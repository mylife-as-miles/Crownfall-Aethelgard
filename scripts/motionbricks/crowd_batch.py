"""Every crowd archetype's walk-variant start and stop: search, measure against the published clip, save."""
import json, sys, time
from pathlib import Path
import numpy as np
import rig as R  # noqa
import mb, metrics as M
from crowd_trans import Crowd

ARCHS = ["adult-male", "adult-female", "adolescent", "child", "elder-male", "elder-female"]
DISTS = (0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85); TOKENS = ((6,), (7,), (8,), (9,), (10,), (11,))


def score(rep, rep_old, kind):
    s = rep["maxSlideCm"]+2*rep["penetrationCm"]+(rep["hoverCm"] or 0)+rep["maxSpeedJumpDegS"]/200+5*rep["hyperextendedFrames"]
    if kind == "start" and (rep["firstLiftSeconds"] or 9) > (rep_old["firstLiftSeconds"] or 0)+.1: s += 100
    if kind == "stop" and (rep["lastStepSeconds"] or 0) > (rep_old["lastStepSeconds"] or 0)+.1: s += 100
    return s


def verdict(new, old):
    """Adopt only if the new clip matches or beats the old on every foot and limit measure (small tolerances for
    measurement noise) and beats it on at least one."""
    keys = [("maxSlideCm", .05), ("meanContactSpeedCmS", .1), ("hoverCm", .03), ("penetrationCm", .02),
            ("hyperextendedFrames", 0), ("maxSpeedJumpDegS", 5.)]
    worse = [k for k, tol in keys if (new[k] or 0) > (old[k] or 0)+tol]
    better = [k for k, tol in keys if (new[k] or 0) < (old[k] or 0)-tol]
    seams = all((new.get(k) or 0) <= .05 for k in ("startSeamDegrees", "endSeamDegrees"))
    return (not worse and bool(better) and seams), worse, better


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    archs = sys.argv[2].split(",") if len(sys.argv) > 2 else ARCHS
    e = mb.Engine(); soma = R.soma_rig(); report = {}
    if (out/"crowd-report.json").exists():
        report = json.loads((out/"crowd-report.json").read_text())
    for arch in archs:
        for variant in ("walk", "walk_b", "walk_c"):
            C = Crowd(arch, e, soma, variant)
            for kind in ("start", "stop"):
                name = f"{variant}_{kind}"; t0 = time.time()
                old, otr = C.old(name)
                # the walk frame the published transition joins
                F = C.walk.frames-1
                fr = old.frames-1 if kind == "start" else 0
                jf = int(np.argmin([M.pose_distance(old, fr, C.walk, f) for f in range(F)]))
                joins = dict(join_start=(C.hub, 0), join_end=(C.walk, jf)) if kind == "start" else dict(join_start=(C.walk, jf), join_end=(C.hub, 0))
                rep_old = M.report(old, otr, **joins)
                best = None
                for dist in DISTS:
                    for tokens in TOKENS:
                        res, info = C.generate(kind, dist, tokens, jf)
                        m, tr, plants, fres = C.finish(kind, res, jf)
                        rep = M.report(m, tr, **joins); s = score(rep, rep_old, kind)
                        if not verdict(rep, rep_old)[0]:
                            s += 50                      # prefer candidates that pass the adoption bar
                        if best is None or s < best[0]:
                            best = (s, dist, tokens, m, tr, rep, res, info["tokens"])
                adopt, worse, better = verdict(best[5], rep_old)
                key = f"{arch}/{name}"
                report[key] = dict(old=rep_old, new=best[5], adopt=adopt, worse=worse, better=better, joinFrame=jf,
                                   recipe=dict(distanceMetres=best[1], tokensAllowed=list(best[2]), tokensChosen=best[7]))
                m = best[3]
                np.savez_compressed(out/f"{arch}--{name}.npz", t=m.t, r=m.r, travel=best[4], contacts=best[6].contacts,
                                    soma_R=best[6].R[:, [i for i in range(best[6].R.shape[1])]], soma_p=best[6].p)
                print(key, "ADOPT" if adopt else "keep", "worse", worse, "better", better, "slide", rep_old["maxSlideCm"], "->", best[5]["maxSlideCm"],
                      round(time.time()-t0, 1), "s", flush=True)
                (out/"crowd-report.json").write_text(json.dumps(report, indent=1))
    print("median generation ms", round(1000*np.median(e.timings), 1), "n", len(e.timings))


if __name__ == "__main__":
    main()
