import os, sys, json
from pathlib import Path
import numpy as np
WT = Path(__file__).resolve().parents[3]
# Work folder (pickles, reports) and the figures' own rigs, stances and walks (fetch_sources.sh); nothing here is committed.
WORK = Path(os.environ.get('PIECES_WORK', WT/'PRIVATE/pieces'))
sys.path.insert(0, str(WT/'scripts/motionbricks'))
import rig as R, combat_retarget as cr
SRC = Path(os.environ.get('PIECE_SOURCES', WORK/'sources'))
FIGS = [a+k for a in 'wbek' for k in 'pnrbqk']
TILE = 1.02
PIECE_HEIGHT = dict(p=.78, r=.98, n=1.0, b=1.04, q=1.32, k=1.48)
GAITS = dict(k=(1.55, 1.85), q=(1.7, 2.1), r=(1.5, 1.95), b=(1.9, 2.45), n=(2, 2.9), p=(2, 2.7))

def rig_of(fig):
    return R.glb_rig('pawn', SRC/f'{fig}-rigged.glb')

def clip(rig, fig, name):
    sk = cr.Skeleton(SRC/f'{fig}-{name}.glb'); an = list(sk.animations)[0]
    dur = sk.duration(an); n = int(round(dur*30))
    t, r, s = sk.sample(an, np.arange(n+1)/30)
    # clips are skeleton-only files bound by name: map onto the rig's node order
    rk = rig.skel; T = np.tile(rk.rest_t, (n+1, 1, 1)); Rr = np.tile(rk.rest_r, (n+1, 1, 1))
    for i, nm in enumerate(rk.names):
        j = sk.index.get(nm)
        if j is not None:
            T[:, i] = t[:, j]; Rr[:, i] = r[:, j]
    return R.Motion(rig, T, Rr)

def height(rig):
    return float(rig.bind_world[rig.id('Head'), 1, 3]) * 1.12


def grounded(m, travel=None):
    """The clip as the match shows it (PieceView.groundFeet): each frame's pelvis let down or lifted so the lowest foot
    point (ankle or toe) is at its bind-pose height. A copy; the measures then see what the board sees."""
    out = R.Motion(m.rig, m.t.copy(), m.r.copy(), m.s.copy()); r = m.rig; hid = r.id('Hips')
    low = np.min(np.stack([m.pos(s+'Foot')[:, 1]-r.ankle[s] for s in ('Left', 'Right')]+[m.pos(s+'ToeBase')[:, 1]-r.toe[s] for s in ('Left', 'Right')], 1), 1)
    hw = m.pos('Hips').copy(); hw[:, 1] -= low
    out.t[:, hid] = r.hips_local(hw); out.dirty()
    return out


def skim(m, travel=None, height=0.015):
    """How far a foot point travels along the stone while it stays on it (within `height` of its bind height), on the clip
    as the board shows it: metres, the worst single stretch. A step lifts its foot; a foot dragged along the stone scores
    high even when no plant drifts."""
    g = grounded(m); r = m.rig; tr = np.zeros((m.frames, 3)) if travel is None else travel; worst = 0.
    for s_ in ('Left', 'Right'):
        for j, rest in ((s_+'Foot', r.ankle[s_]), (s_+'ToeBase', r.toe[s_])):
            a = g.pos(j)+tr; low = a[:, 1]-rest < height
            step = np.r_[0, np.linalg.norm(np.diff(a[:, [0, 2]], axis=0), axis=1)]
            for a0, b0 in R.intervals(low, 2):
                worst = max(worst, float(step[a0+1:b0+1].sum()))
    return worst
