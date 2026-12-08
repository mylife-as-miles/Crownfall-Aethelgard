"""Pawn hit reactions that stumble and recover: the authored reaction up to the frame the chest is thrown furthest, then
MotionBricks from there to the rig's own guard a short step away along the way the body was thrown (it steps to catch
its balance and comes back up into the guard), baked with the v2 retarget, props and markers. Saved in pawn_batch's
format for publish.py."""
import json, os, pickle, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rig as R, mb, metrics as M, gen as G
from pawn_gen import Pawn
from pawn_batch import SPECS
from common import skim

CLIPS = ('hit.stagger-heavy', 'hit.left', 'hit.right', 'hit.back')


def candidates(P, cid):
    old = P.old(cid); F = old.frames
    chest = old.pos('Spine'); away = chest-chest[0]; d = np.linalg.norm(away[:, [0, 2]], axis=1); pk = int(np.argmax(d))
    pk = max(pk, 4)
    direction = away[pk, [0, 2]]/max(np.linalg.norm(away[pk, [0, 2]]), 1e-6)   # rig x (left), z (forward)
    onset = P.soma_of(cid, list(range(0, pk+1)))
    for step in (0.1, 0.16, 0.22):
        tgt = P.shifted(P.ctx_guard(0)[:1], side=step*direction[0], along=step*direction[1])
        tgt = mb.Pose(tgt.R, tgt.p.copy())
        for tok in ((6,), (7,), (8,)):
            ctx = onset[-4:]
            out, info = P.e.run(ctx, tgt, num_targets=1, tokens=tok)
            yield f'authored onset to frame {pk}, then a stumble {step} squares along the throw and back into the guard, tok{tok[0]}', mb.Pose.cat([onset[:-1], out]), step


if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    keys = sys.argv[2].split(',') if len(sys.argv) > 2 else ['wp', 'bp', 'ep', 'kp']
    e = mb.Engine(threads=int(os.environ.get('MB_THREADS', '4'))); soma = R.soma_rig()
    rp = out/'pawn-report.json'; report = json.loads(rp.read_text()) if rp.exists() else {}
    for key in keys:
        P = Pawn(key, e, soma)
        for cid in CLIPS:
            spec = SPECS[cid]; old = P.old(cid); rep_old = M.report(old); rep_old['skidCm'] = round(100*skim(old), 2)
            best = None
            for label, sp, step in candidates(P, cid):
                try: pose, info, markers = P.bake(sp, spec)
                except Exception as ex: print('bake failed', ex); continue
                m = P.as_motion(pose); rep = M.report(m); rep['skidCm'] = round(100*skim(m), 2)
                names = dict(markers)
                ok = 'recovery' in names and 'hit' in names and rep['hyperextendedFrames'] == 0 and rep['seconds'] <= 1.35
                s = rep['penetrationCm']*2+rep['maxSlideCm']+rep['skidCm']/2+rep['maxSpeedJumpDegS']/200+3*rep['airborneFrames']+(0 if ok else 100)
                if best is None or s < best[0]: best = (s, label, pose, info, markers, rep, sp, ok)
            s, label, pose, info, markers, rep, sp, ok = best
            report[f'{key}/{cid}'] = dict(old=rep_old, new=rep, adopt=ok, worse=[], better=[], recipe=label, markers=[m_ for m_ in markers if not m_[0].startswith('foot_')])
            with open(out/f'{key}--{cid}.pkl', 'wb') as f:
                pickle.dump(dict(local_t=pose.local_t, local_r=pose.local_r, info={k: v for k, v in info.items() if k != 'source_pos'},
                                 markers=markers, soma_R=sp.R, soma_p=sp.p, recipe=label), f)
            print(key, cid, ok, label, {k: (rep_old.get(k), rep.get(k)) for k in ('seconds', 'penetrationCm', 'maxSlideCm', 'skidCm', 'maxSpeedJumpDegS', 'airborneFrames', 'hyperextendedFrames')},
                  dict((a, b) for a, b in markers if not a.startswith('foot_')), flush=True)
            rp.write_text(json.dumps(report, indent=1, default=float))
