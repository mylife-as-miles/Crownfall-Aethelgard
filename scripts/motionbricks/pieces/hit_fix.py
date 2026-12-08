"""hit.left and hit.back finished by hand: the MotionBricks stumble's feet are kept on the board (two-bone IK lifts an
ankle whose ankle or toe would go under its standing height) and re-planted (moves.replant: a foot either stands or
steps through the air), then measured against the published clip on all four rigs."""
import json, os, pickle, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rig as R, metrics as M
from pawn_gen import Pawn, pawn_sources
from common import skim
from moves import replant


def keep_on_board(m):
    r = m.rig
    for s in ('Left', 'Right'):
        a = m.pos(s+'Foot').copy(); t = m.pos(s+'ToeBase')
        lift = np.maximum(0, r.ankle[s]-a[:, 1]); lift = np.maximum(lift, r.toe[s]-t[:, 1])
        if lift.max() > 1e-4:
            a[:, 1] += lift; R.limb_ik(m, R.LEGS[s], a)
    return m


if __name__ == '__main__':
    src = Path(sys.argv[1]); out = Path(sys.argv[2]); keys = ['wp', 'bp', 'ep', 'kp']
    soma = R.soma_rig(); rp = out/'pawn-report.json'; report = json.loads(rp.read_text())
    for key in keys:
        P = Pawn(key, None, soma); rig = R.glb_rig('pawn', pawn_sources(key)[0])
        for cid in ('hit.left', 'hit.back'):
            d = pickle.load(open(src/f'{key}--{cid}.pkl', 'rb'))
            m = R.Motion(rig, d['local_t'].copy(), d['local_r'].copy())
            M.set_standing(rig, R.Motion(rig, m.t[:1], m.r[:1]))
            before = M.report(m); before['skidCm'] = round(100*skim(m), 2)
            keep_on_board(m); replant(m, None); keep_on_board(m)
            after = M.report(m); after['skidCm'] = round(100*skim(m), 2)
            old = P.old(cid); rep_old = M.report(old); rep_old['skidCm'] = round(100*skim(old), 2)
            print(key, cid, {k: (rep_old[k], before[k], after[k]) for k in ('penetrationCm', 'maxSlideCm', 'skidCm', 'hyperextendedFrames', 'maxSpeedJumpDegS')}, flush=True)
            d['local_t'] = m.t; d['local_r'] = m.r; d['recipe'] = d['recipe']+'; feet kept on the board and re-planted by hand (two-bone IK)'
            pickle.dump(d, open(out/f'{key}--{cid}.pkl', 'wb'))
            e = json.loads(json.dumps(report.get(f'{key}/{cid}', {}), default=float)); e.update(dict(old=rep_old, new=after, recipe=d['recipe'], adopt=True))
            e.setdefault('markers', [x for x in d['markers'] if not x[0].startswith('foot_')]); e.setdefault('worse', []); e.setdefault('better', [])
            report[f'{key}/{cid}'] = e
    rp.write_text(json.dumps(report, indent=1, default=float))
