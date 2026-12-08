"""Board moves for each figure: start, four stops (one per walk phase), the walk at the board's rate, seven turns.
Searched, finished on the figure's rig, gated (gate.py), measured, pickled. A figure already pickled has only its
clips that fail the gates made again."""
import pickle, sys, time
from moves import *
from gate import gate

PHASES = 4
TURNS = (45, -45, 90, -90, 135, -135, 180)


def score(rep):
    return rep['maxSlideCm']+2*rep['penetrationCm']+(rep['hoverCm'] or 0)+rep['maxSpeedJumpDegS']/150+8*rep['hyperextendedFrames']+3*rep['airborneFrames']


def search(f, kind, ref, budget, frame=None, angle=None, step_dist=None):
    best = None
    if kind == 'turn':
        grid = [(None, tok) for tok in ((4,), (5,), (6,), (7,), (8,), (9,))]
    elif kind == 'step':
        grid = [(step_dist, tok) for tok in ((4,), (5,), (6,), (7,), (8,), (9,))]
    else:
        grid = [(dist, tok) for dist in (0.3, 0.4, 0.5, 0.6) for tok in ((5,), (6,), (7,), (8,), (9,))]
    frames = [frame] if frame is not None else [i*f.wn//PHASES for i in range(PHASES)]
    for fr in frames:
        for dist, tok in grid:
            # scored as the board shows them (grounded on the bind soles, as PieceView.groundFeet does)
            if kind == 'start':
                out, _ = f.gen_start(dist, tok, fr); m, tr, _ = f.finish('start', out, fr)
                rep = M.report(grounded(m), tr)
            elif kind == 'step':
                out, _ = f.gen_step(dist, tok); m, tr, _ = f.finish('step', out, 0)
                rep = M.report(grounded(m), tr)
            elif kind == 'stop':
                out, _ = f.gen_stop(dist, tok, fr); m, tr, _ = f.finish('stop', out, fr)
                rep = M.report(grounded(m), tr)
            else:
                out, _ = f.gen_turn(angle, tok); m, _ = finish_turn(f, out, angle); tr = None
                rep = M.report(grounded(m), None)
            ok, why = gate(m, ref, kind)
            # a foot dragged along the stone reads as sliding however small the plant drift: a point a centimetre
            s = score(rep)+(0 if ok else 200)+100*skim(m, None if tr is None else np.stack([0*tr[:, 2], 0*tr[:, 2], tr[:, 2]], 1))+(30*max(0, tr[-1, 2]-budget/2) if tr is not None and kind != 'step' else 0)
            if best is None or s < best[0]:
                best = (s, dict(dist=dist, tokens=list(tok), frame=fr, gate=why), m, tr, rep)
    s, recipe, m, tr, rep = best
    out = dict(recipe=recipe, motion=(m.t, m.r), report=rep, score=s)
    if tr is not None: out['travel'] = tr[:, 2]
    if angle is not None: out['angle'] = angle
    return out


def run(fig, out_dir, e, soma):
    t0 = time.time(); f = Figure(fig, e, soma)
    path = out_dir/f'{fig}.pkl'
    res = pickle.loads(path.read_bytes()) if path.exists() else dict(fig=fig, ts=f.ts, cycle=f.cycle, v=f.v, scale=f.scale, wn=f.wn)
    budget = 0.8*TILE/f.scale
    ref = min(float(f.walk.pos('Hips')[:, 1].min()), float(f.hub.pos('Hips')[0, 1]))
    if 'walk' not in res:
        walk_tr = np.outer(np.arange(f.walk.frames)/FPS*f.v, [0, 0, 1])
        res['walk'] = dict(motion=(f.walk.t, f.walk.r), report=M.report(f.walk, walk_tr, gait=True))
    redo = set(os.environ.get('REDO', '').split(',')) - {''}
    only = set(os.environ.get('ONLY', '').split(',')) - {''}
    def failing(key, kind):
        if only and not any(key.startswith(o) for o in only): return False
        if key not in res or any(key.startswith(r) for r in redo): return True
        ok, _ = gate(R.Motion(f.rig, *res[key]['motion']), ref, kind); return not ok
    if failing('start', 'start'):
        res['start'] = search(f, 'start', ref, budget); print(fig, 'start', res['start']['recipe'], flush=True)
    for fr in [i*f.wn//PHASES for i in range(PHASES)]:
        if failing(f'stop{fr}', 'stop'):
            res[f'stop{fr}'] = search(f, 'stop', ref, budget, frame=fr); print(fig, 'stop', fr, res[f'stop{fr}']['recipe'], flush=True)
    # short moves (a capture's last steps onto the square, a pawn's diagonal advance after a fight): one clip from the
    # stance to the stance a quarter and a half square ahead
    for sq in (25, 50):
        if failing(f'step{sq}', 'step'):
            res[f'step{sq}'] = search(f, 'step', ref, budget, frame=0, step_dist=sq/100*TILE/f.scale); print(fig, 'step', sq, res[f'step{sq}']['recipe'], flush=True)
    for ang in TURNS:
        if failing(f'turn{ang}', 'turn'):
            res[f'turn{ang}'] = search(f, 'turn', ref, budget, angle=ang); print(fig, 'turn', ang, res[f'turn{ang}']['recipe'], flush=True)
    res['seconds'] = round(time.time()-t0, 1)
    path.write_bytes(pickle.dumps(res))
    print(fig, 'done', res['seconds'], 's', flush=True)


if __name__ == '__main__':
    out_dir = Path(sys.argv[1]); out_dir.mkdir(parents=True, exist_ok=True)
    figs = sys.argv[2].split(',') if len(sys.argv) > 2 else FIGS
    e = mb.Engine(threads=int(os.environ.get('MB_THREADS', '4'))); soma = R.soma_rig()
    for fig in figs:
        run(fig, out_dir, e, soma)
