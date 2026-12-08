"""Crowd walk start and stop: MotionBricks between the archetype's own hub pose and its own walk.

The seeds are the library's hub (idle frame 0) and walk frames, retargeted onto SOMA; no NVIDIA sample data.
"""
import json
import os
import sys
from pathlib import Path

import numpy as np

import rig as R  # noqa (puts combat_retarget on the path)
import combat_retarget as cr
import gen as G
import mb
import metrics as M
import rig as R

FPS = 30
# The published libraries as they were before this intake (the comparison's "old"); a checkout of the parent commit.
CLIPS = Path(os.environ.get("CROWD_CLIPS_SOURCE", R.WT/"main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips"))


class Crowd:
    def __init__(self, archetype, engine, soma, variant="walk"):
        self.arch = archetype; self.e = engine; self.soma = soma; self.variant = variant
        self.manifest = json.loads((CLIPS/"manifest.json").read_text())["libraries"][archetype]
        self.rig = R.glb_rig("crowd", CLIPS/f"crowd-clips-{archetype}-v1.glb")
        self.hub = R.clip_motion(self.rig, "idle", 0, 0)
        self.walk = R.clip_motion(self.rig, variant)
        M.set_standing(self.rig, self.hub)
        self.speed = self.manifest["clips"][variant]["speedMetresPerSecond"]
        self.soma_hub, self.lift = G.to_soma(self.hub, soma)
        self.soma_walk, _ = G.to_soma(self.walk, soma, self.lift)
        self.k = soma.leg/self.rig.leg

    def old(self, name):
        m = R.clip_motion(self.rig, name); c = self.manifest["clips"][name]
        tr = np.zeros((m.frames, 3))
        if "rootTravelMetres" in c:
            tr[:, 2] = np.array(c["rootTravelMetres"])[:m.frames]
        elif c.get("speedMetresPerSecond"):
            tr[:, 2] = np.arange(m.frames)/FPS*c["speedMetresPerSecond"]
        return m, tr

    def walk_window(self, frame, z0):
        """Four SOMA walk frames from `frame`, travelling forward from z0 at the walk speed (SOMA scale)."""
        F = self.soma_walk.frames-1                     # last frame repeats the first (loop)
        idx = [(frame+i) % F for i in range(4)]
        w = self.soma_walk[idx]
        dz = z0+np.arange(4)*self.speed*self.k/FPS
        return G.with_travel(w, dz=dz-w.p[0, 2])

    def generate(self, kind, dist, tokens, walk_frame=0):
        hub4 = mb.Pose.cat([self.soma_hub]*4)
        if kind == "start":
            ctx = hub4; tgt = self.walk_window(walk_frame, dist)
        else:
            F = self.soma_walk.frames-1
            idx = [(walk_frame-4+i) % F for i in range(4)]
            w = self.soma_walk[idx]; dz = -dist+(np.arange(4)-3)*self.speed*self.k/FPS
            ctx = G.with_travel(w, dz=dz); tgt = self.soma_hub
        out, info = self.e.run(ctx, tgt, num_targets=4 if kind == "start" else 1, tokens=tokens)
        return out, info

    def finish(self, kind, out, walk_frame=0):
        """SOMA output -> crowd clip in place + travel, joins made exact, feet locked."""
        m = G.from_soma(out, self.soma, self.rig, self.k)
        hid = self.rig.id("Hips"); F = m.frames
        hw = m.pos("Hips").copy()
        start_ref = (self.hub, 0) if kind == "start" else (self.walk, walk_frame)
        end_ref = (self.walk, walk_frame) if kind == "start" else (self.hub, 0)
        hs = start_ref[0].pos("Hips")[start_ref[1]]; he = end_ref[0].pos("Hips")[end_ref[1]]
        # travel: the forward path of the generated pelvis beyond a straight in-place blend of the two joins
        w = np.arange(F)/(F-1)
        inplace_z = hs[2]+(he[2]-hs[2])*w
        travel = np.zeros((F, 3)); travel[:, 2] = (hw[:, 2]-hw[0, 2])-(inplace_z-inplace_z[0])
        travel[:, 0] = 0
        newh = hw.copy(); newh[:, 2] = inplace_z; newh[:, 0] = hw[:, 0]-hw[0, 0]+hs[0]
        m.t[:, hid] = self.rig.hips_local(newh); m.dirty()
        G.endpoint_fix(m, start_ref, end_ref)
        contacts = G.resample_contacts(out.contacts, F)
        plants = G.contact_plants(contacts)
        res = G.lock_feet(m, contacts, travel)
        G.endpoint_fix(m, start_ref, end_ref)          # IK leaves the joins within IK tolerance; restore exactly
        return m, travel, plants, res


def main():
    arch = sys.argv[1] if len(sys.argv) > 1 else "adult-male"
    out_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("work")
    e = mb.Engine(); soma = R.soma_rig(); C = Crowd(arch, e, soma)
    import preview
    results = {}
    for kind, name in (("start", "walk_start"), ("stop", "walk_stop")):
        old, otr = C.old(name)
        joins = dict(join_start=(C.hub, 0), join_end=(C.walk, 0)) if kind == "start" else dict(join_start=(C.walk, 0), join_end=(C.hub, 0))
        rep_old = M.report(old, otr, **joins)
        best = None
        for dist in (0.3, 0.4, 0.5, 0.6, 0.7):
            for tokens in ((6,), (7,), (8,), (9,), (10,)):
                out, info = C.generate(kind, dist, tokens)
                m, tr, plants, res = C.finish(kind, out)
                rep = M.report(m, tr, **joins)
                score = rep["maxSlideCm"]+2*rep["penetrationCm"]+rep["hoverCm"]+rep["maxSpeedJumpDegS"]/200+5*rep["hyperextendedFrames"]
                # responsiveness: a start may not get going later than the old one, a stop may not settle later
                if kind == "start" and (rep["firstLiftSeconds"] or 9) > (rep_old["firstLiftSeconds"] or 0)+.1:
                    score += 100
                if kind == "stop" and (rep["lastStepSeconds"] or 0) > (rep_old["lastStepSeconds"] or 0)+.1:
                    score += 100
                print(name, dist, tokens, info["tokens"], rep, round(score, 2), flush=True)
                if best is None or score < best[0]:
                    best = (score, dist, tokens, m, tr, rep, out)
        print("OLD", name, rep_old); print("BEST", name, best[1], best[2], best[5])
        preview.sheet([("old "+name, old, otr), ("new "+name, best[3], best[4])], out_dir/f"{arch}-{name}.png", title=f"{arch} {name}")
        results[name] = dict(old=rep_old, new=best[5], dist=best[1], tokens=list(best[2]))
    print(json.dumps(results, indent=1))
    print("median generation ms", round(1000*np.median(e.timings), 1), "n", len(e.timings))


if __name__ == "__main__":
    main()
