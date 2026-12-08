"""A stagger into the fall: MotionBricks from the Pawn's hit pose to a pose part-way down its own death clip (it makes a
believable stumble back but cannot fall, fall_try.py), then the rest of the authored death from that pose on, baked
through the v2 library's own retarget, props and markers."""
import os, sys, pickle
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rig as R, mb, metrics as M, gen as G, preview
from pawn_gen import Pawn

SPEC = dict(id='death.backward', tags=['death', 'backward'], kind='death', anchor=True)


def make(P, cid='death.backward', join=None, back=0.35, tokens=(8,)):
    old = P.old(cid); F = old.frames
    land = {m['name']: m['frame'] for m in P.meta[cid]['markers']}.get('land', F-1)
    j = join if join is not None else max(4, land//2)
    full = P.soma_of(cid)                              # the authored death on SOMA
    ctx = full[[0, 0, 0, 0]]
    # the stumble ends where the authored death is at frame j, moved back along the fall
    tgt = full[j:j+4] if j+4 <= full.frames else full[-4:]
    tgt = G.with_travel(tgt, dz=np.full(tgt.frames, -back*P.k))
    out, info = P.e.run(ctx, tgt, num_targets=min(4, tgt.frames), tokens=tokens)
    rest = G.with_travel(full[j:], dz=np.full(full.frames-j, -back*P.k))
    return mb.Pose.cat([out[:-1], rest]), out.frames-1, j


if __name__ == '__main__':
    work = Path(os.environ.get('PIECES_WORK', 'PRIVATE/pieces'))
    e = mb.Engine(threads=int(os.environ.get('MB_THREADS', '4'))); soma = R.soma_rig()
    P = Pawn(sys.argv[1] if len(sys.argv) > 1 else 'wp', e, soma)
    rows = [('published death.backward', P.as_motion(P.bake(P.soma_of('death.backward'), SPEC)[0]), None)]
    for back, tok in ((0.25, (6,)), (0.4, (8,)), (0.55, (10,))):
        sp, n, j = make(P, back=back, tokens=tok)
        pose, info, markers = P.bake(sp, SPEC)
        m = P.as_motion(pose)
        print(back, tok, 'stumble frames', n, 'join', j, 'frames', m.frames, dict((k, v) for k, v in markers if not k.startswith('foot_')), M.report(m)['penetrationCm'])
        rows.append((f'stagger {back} m tok {tok}', m, None))
    preview.sheet(rows, work/f'stagger-{P.key}.png', title='stagger into death.backward')
