"""Pawn deaths with a stagger: MotionBricks from the hit pose to a pose part-way down the Pawn's own backward fall
(stagger_death.make), then the authored fall from there, baked with the v2 retarget, props and markers (the left and
right falls with the same quarter turn the v2 bake gives them). Saved in pawn_batch's format for publish.py."""
import json, os, pickle, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rig as R, mb, metrics as M
from pawn_gen import Pawn
from pawn_batch import SPECS
from stagger_death import make

if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    keys = sys.argv[2].split(',') if len(sys.argv) > 2 else ['wp', 'bp', 'ep', 'kp']
    e = mb.Engine(threads=int(os.environ.get('MB_THREADS', '4'))); soma = R.soma_rig()
    rp = out/'pawn-report.json'; report = json.loads(rp.read_text()) if rp.exists() else {}
    for key in keys:
        P = Pawn(key, e, soma)
        for cid in ('death.backward', 'death.left', 'death.right'):
            spec = SPECS[cid]; old = P.old(cid); rep_old = M.report(old)
            best = None
            for back, tok in ((0.2, (6,)), (0.25, (6,)), (0.3, (7,))):
                sp, n, j = make(P, 'death.backward', back=back, tokens=tok)
                pose, info, markers = P.bake(sp, spec)
                m = P.as_motion(pose); rep = M.report(m); names = dict(markers)
                ok = 'land' in names and rep['seconds'] <= 1.5*rep_old['seconds']+0.5 and rep['hyperextendedFrames'] == 0
                s = rep['penetrationCm']*2+rep['maxSlideCm']+rep['maxSpeedJumpDegS']/200+(0 if ok else 100)
                if best is None or s < best[0]: best = (s, back, tok, pose, info, markers, rep, sp, ok)
            s, back, tok, pose, info, markers, rep, sp, ok = best
            report[f'{key}/{cid}'] = dict(old=rep_old, new=rep, adopt=ok, worse=[], better=[], recipe=f'hit pose -> death.backward at its half-way frame, {back} m back, tok{tok[0]}, then the authored fall',
                                          markers=[m_ for m_ in markers if not m_[0].startswith('foot_')])
            with open(out/f'{key}--{cid}.pkl', 'wb') as f:
                pickle.dump(dict(local_t=pose.local_t, local_r=pose.local_r, info={k: v for k, v in info.items() if k != 'source_pos'},
                                 markers=markers, soma_R=sp.R, soma_p=sp.p, recipe=report[f'{key}/{cid}']['recipe']), f)
            print(key, cid, back, tok, ok, {k: (rep_old[k], rep[k]) for k in ('seconds', 'penetrationCm', 'maxSlideCm', 'maxSpeedJumpDegS', 'hyperextendedFrames')},
                  dict((a, b) for a, b in markers if not a.startswith('foot_')), flush=True)
            rp.write_text(json.dumps(report, indent=1, default=float))
