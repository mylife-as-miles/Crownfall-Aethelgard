"""Can MotionBricks make a fall? Guard -> the Pawn's own death clip's lying pose (or its knees-buckled frame)."""
import os, sys, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pawn_gen import Pawn
import rig as R, mb, metrics as M, gen as G, preview
e = mb.Engine(); soma = R.soma_rig(); P = Pawn('wp', e, soma)
rows = []
for cid in ('death.backward', 'death.forward', 'death.collapse'):
    old = P.old(cid); F = old.frames
    land = {m['name']: m['frame'] for m in P.meta[cid]['markers']}.get('land', F-1)
    lying = P.soma_of(cid, [F-1]); mid = P.soma_of(cid, [min(F-1, land//2)])
    g = P.ctx_guard(0)
    for label, tgt in (('lying', lying), ('mid-fall', mid)):
        best = None
        for tok in ((6,), (8,), (10,), (14,)):
            out, info = e.run(g, tgt, num_targets=1, tokens=tok)
            m = G.from_soma(out, soma, P.lib, P.k)
            hips = m.pos('Hips')[:, 1]; head = m.pos('Head')[:, 1]
            # how far down it got: lowest head height reached, against the target's
            th = G.from_soma(tgt, soma, P.lib, P.k).pos('Head')[0, 1]
            err = abs(head.min()-th)
            if best is None or err < best[0]: best = (err, tok, m, head.min(), th, hips.min())
        err, tok, m, hmin, th, hipmin = best
        print(cid, label, 'tokens', tok, 'head lowest %.2f m (target %.2f, standing %.2f), hips lowest %.2f' % (hmin, th, m.pos('Head')[0, 1], hipmin), flush=True)
        rows.append((f'{cid} -> {label}', m, None))
    rows.append((f'{cid} published', old, None))
preview.sheet(rows, os.environ.get('PIECES_WORK', 'PRIVATE/pieces')+'/fall-try.png', title='MotionBricks guard -> death poses (wp)')
