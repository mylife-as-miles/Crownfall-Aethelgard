"""Hard gates on a board-move clip: no joint under the board, no deep sag of the pelvis, no long turn."""
from common import *
JOINTS = ['Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand', 'Head', 'Spine']

def ground_y(rig):
    return min(rig.ankle['Left'], rig.ankle['Right'], rig.toe['Left'], rig.toe['Right'])-0.1  # sole below the ankle/toe joints

def gate(m, ref_hips, kind, allow_bent=0):
    """ref_hips: the lowest pelvis height of the stance and walk the clip joins. Returns (ok, why)."""
    knees = min(float(m.pos(j)[:, 1].min()) for j in ('LeftLeg', 'RightLeg'))
    hips = float(m.pos('Hips')[:, 1].min())
    why = []
    if knees < 0.12: why.append(f'knee down to {knees:.2f} m')
    if hips < ref_hips - 0.08: why.append(f'pelvis sags {ref_hips-hips:.2f} m')
    if kind == 'turn' and (m.frames-1)/30 > 1.0: why.append(f'turn {(m.frames-1)/30:.2f} s')
    import metrics as M
    bent = M.report(grounded(m))['hyperextendedFrames']
    if bent > allow_bent: why.append(f'{bent} frames with a knee or elbow bent back')
    return not why, why

if __name__ == '__main__':
    import pickle, sys
    for fig in FIGS:
        p = WORK/'moves'/f'{fig}.pkl'
        if not p.exists(): continue
        d = pickle.load(open(p, 'rb')); rg = rig_of(fig)
        walk = R.Motion(rg, *d['walk']['motion']); idle = clip(rg, fig, 'idle')
        ref = min(float(walk.pos('Hips')[:, 1].min()), float(idle.pos('Hips')[0, 1]))
        bad = []
        for k in d:
            if not isinstance(d[k], dict) or 'motion' not in d[k] or k == 'walk': continue
            ok, why = gate(R.Motion(rg, *d[k]['motion']), ref, 'turn' if k.startswith('turn') else k)
            if not ok: bad.append((k, why))
        print(fig, 'ref hips %.2f' % ref, 'OK' if not bad else bad)
