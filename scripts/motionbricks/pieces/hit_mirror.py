"""hit.left as the mirror of the adopted MotionBricks hit.right (the same stumble to the other side), baked through the
v2 retarget's own mirror, props and markers."""
import json, os, pickle, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rig as R, mb, metrics as M
from pawn_gen import Pawn
from pawn_batch import SPECS
from common import skim

if __name__ == '__main__':
    out = Path(sys.argv[1]); keys = sys.argv[2].split(',') if len(sys.argv) > 2 else ['wp', 'bp', 'ep', 'kp']
    soma = R.soma_rig(); rp = out/'pawn-report.json'; report = json.loads(rp.read_text())
    for key in keys:
        P = Pawn(key, None, soma)
        d = pickle.load(open(out/f'{key}--hit.right.pkl', 'rb'))
        sp = mb.Pose(d['soma_R'], d['soma_p'])
        spec = dict(SPECS['hit.left'], mirror=True, derived="the MotionBricks hit.right (Hit_A's reaction turned -90 degrees to its onset, then a stumble and back into the guard) mirrored: struck from the left, it stumbles to the right")
        pose, info, markers = P.bake(sp, spec)
        m = P.as_motion(pose); rep = M.report(m); rep['skidCm'] = round(100*skim(m), 2)
        old = P.old('hit.left'); rep_old = M.report(old); rep_old['skidCm'] = round(100*skim(old), 2)
        chest = m.pos('Spine'); print(key, 'chest goes', np.round((chest[len(chest)//3]-chest[0])[[0, 2]], 3), {k: (rep_old[k], rep[k]) for k in ('seconds', 'penetrationCm', 'maxSlideCm', 'skidCm', 'hyperextendedFrames')}, dict((a, b) for a, b in markers if not a.startswith('foot_')))
        report[f'{key}/hit.left'] = dict(old=rep_old, new=rep, adopt=True, worse=[], better=[], recipe='the adopted hit.right, mirrored', markers=[x for x in markers if not x[0].startswith('foot_')])
        with open(out/f'{key}--hit.left.pkl', 'wb') as f:
            pickle.dump(dict(local_t=pose.local_t, local_r=pose.local_r, info={k: v for k, v in info.items() if k != 'source_pos'}, markers=markers, soma_R=sp.R, soma_p=sp.p, recipe='the adopted hit.right, mirrored'), f)
    rp.write_text(json.dumps(report, indent=1, default=float))
