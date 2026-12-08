"""Write each figure's board-move library: web/src/assets/chess/board-moves/{fig}.glb (clips only, the figure's own
skeleton), {fig}.json (sidecar) and provenance.json. Travel lives in the pelvis, as in the combat libraries."""
import hashlib, json, pickle, struct, sys
from common import *
import metrics as M
from moves import FPS

VERSION = 'crownfall-board-moves-1'
NOTICE = 'Licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement.'
OUT = WT/'web/src/assets/chess/board-moves'
ARMY = dict(w='ivory', b='sun', e='empire', k='kwind')
NAMES = dict(w='Aethelgard', b='Solforiz', e='Korvenia', k='Kwind-09')
KINDS = dict(p='Pawn', n='Knight', r='Rook', b='Bishop', q='Queen', k='King')
LOCAL = dict(b='solforiz', e='korvenia', k='kwind09')
IVORY = dict(k='704a772c-4a50-4619-b5ad-6e2bbf9703b8', q='13928f19-23a3-46ba-9879-aacca58f2886', b='6c99342a-e9a5-4959-a59b-c207e15a5c72',
             n='43f08150-5463-4112-9949-2e1a9a9a6bd2', r='211b0ba5-2c7f-44ff-8143-b625bca41df1', p='36d8c7d4-2f42-4672-8908-e9298fce9b69')
IVORY_CLIP = dict(idle=dict(k='anim-idle', q='anim-idle'), walk=dict(k='anim-casual-walk-inplace', q='anim-casual-walk-inplace', b='anim-spear-walk-inplace',
                  n='anim-confident-strut-inplace', r='anim-casual-walk-inplace', p='anim-spear-walk-inplace'))
BASE = 'https://r2-pub.rork.com/generated-3d-models/g9111r67kl6tq85g540sd'


def source_url(fig, role):
    a, k = fig[0], fig[1]
    if a == 'w':
        if role == 'rigged': return f'{BASE}/{IVORY[k]}-rigged.glb'
        name = IVORY_CLIP[role].get(k, 'anim-combat-stance') if role == 'idle' else IVORY_CLIP['walk'][k]
        return f'{BASE}/{IVORY[k]}-{name}.glb'
    return f'/models/{LOCAL[a]}/{k}-{role}.glb'


def sha(b): return hashlib.sha256(b).hexdigest()


def plants(m, travel):
    """foot_*_plant / foot_*_lift frames from the clip's own foot contacts (travel applied)."""
    out = []
    for side, tag in (('Left', 'left'), ('Right', 'right')):
        c = M._contacts(m, side, travel); down = c['heel'][3] | c['toe'][3]
        for a, b in R.intervals(down, 3):
            out.append((f'foot_{tag}_plant', int(a)))
            if b < m.frames-1: out.append((f'foot_{tag}_lift', int(b+1)))
    return out


def clip_entry(fig, cid, m, travel, tags, extra, markers=()):
    F = m.frames; rg = m.rig; hid = rg.id('Hips')
    t = m.t.copy()
    if travel is not None:
        hw = m.pos('Hips')+travel
        t[:, hid] = rg.hips_local(hw)
    mk = sorted(set([('start', 0), ('end', F-1)] + list(markers) + (plants(m, travel) if True else [])), key=lambda x: (x[1], x[0]))
    meta = dict(id=cid, version=VERSION, archetype=fig, tags=tags, fps=FPS, duration=(F-1)/FPS,
                markers=[dict(name=n, frame=f, time=f/FPS) for n, f in mk], **extra)
    return dict(t=t, r=m.r, meta=meta)


def write_glb(path, rig, clips, generator):
    sk = rig.skel; names = sk.names; parents = sk.parent
    nodes = []
    for i, n in enumerate(names):
        node = dict(name=n)
        kids = [j for j in range(len(names)) if parents[j] == i]
        if kids: node['children'] = kids
        node['translation'] = [float(v) for v in sk.rest_t[i]]; node['rotation'] = [float(v) for v in sk.rest_r[i]]
        if not np.allclose(sk.rest_s[i], 1): node['scale'] = [float(v) for v in sk.rest_s[i]]
        nodes.append(node)
    roots = [i for i in range(len(names)) if parents[i] < 0]
    blob = bytearray(); views = []; accessors = []
    def add(arr, typ, minmax=False):
        arr = np.ascontiguousarray(arr, dtype=np.float32)
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=arr.nbytes)); blob.extend(arr.tobytes())
        acc = dict(bufferView=len(views)-1, componentType=5126, count=int(arr.shape[0]), type=typ)
        if minmax: acc['min'] = [float(arr.min())]; acc['max'] = [float(arr.max())]
        accessors.append(acc); return len(accessors)-1
    anims = []
    bones = [i for i, n in enumerate(names) if n in R.CANON or n.startswith(('Left', 'Right', 'Spine', 'neck', 'Head', 'Hips'))]
    hid = rig.id('Hips')
    for c in clips:
        F = len(c['t']); times = add(np.arange(F)/FPS, 'SCALAR', True)
        ch = []; sm = []
        for i in bones:
            q = c['r'][:, i].copy()
            for f in range(1, F):                      # one hemisphere, so LINEAR never takes the long way
                if np.dot(q[f], q[f-1]) < 0: q[f] = -q[f]
            sm.append(dict(input=times, output=add(q, 'VEC4'), interpolation='LINEAR')); ch.append(dict(sampler=len(sm)-1, target=dict(node=i, path='rotation')))
        sm.append(dict(input=times, output=add(c['t'][:, hid], 'VEC3'), interpolation='LINEAR')); ch.append(dict(sampler=len(sm)-1, target=dict(node=hid, path='translation')))
        anims.append(dict(name=c['meta']['id'], channels=ch, samplers=sm, extras=dict(crownfall=c['meta'])))
    doc = dict(asset=dict(version='2.0', generator=generator), scene=0, scenes=[dict(name='Scene', nodes=roots)], nodes=nodes,
               animations=anims, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    js = json.dumps(doc, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(blob) % 4: blob.append(0)
    out = b'glTF'+struct.pack('<II', 2, 12+8+len(js)+8+len(blob))+struct.pack('<I', len(js))+b'JSON'+js+struct.pack('<I', len(blob))+b'BIN\x00'+bytes(blob)
    path.write_bytes(out); return out


def turn_id(a):
    return 'move.turn-180' if abs(a) == 180 else f"move.turn-{'l' if a > 0 else 'r'}{abs(a)}"


def build(fig, pk, generator_sha):
    rg = rig_of(fig); d = pickle.loads(Path(pk).read_bytes())
    parent_scale = float(np.linalg.norm(rg.hips_parent[:3, 0]))
    wn = d['wn']; clips = []; report = {}
    mot = lambda key: R.Motion(rg, *d[key]['motion'])
    zt = lambda tr: np.stack([np.zeros_like(tr), np.zeros_like(tr), tr], 1)
    common = dict(source=dict(pack='motionbricks', tool='NVIDIA MotionBricks (MotionBricks-SOMA-RP-v1, mmm_v6_soma_fp32.onnx)', licence='NVIDIA Open Model Agreement', notice=NOTICE,
                  seeds=[f'{fig} idle frame 0 ({source_url(fig, "idle")})', f'{fig} walk ({source_url(fig, "walk")}) resampled at the board rate']))
    import gen as G
    # The walk was resampled at the board's rate: its last frame falls up to half a frame short of closing the cycle.
    # The residual is spread over the cycle so the loop is seamless, and the start's and stops' joins follow it.
    walk = mot('walk'); F = walk.frames
    first = R.Motion(rg, walk.t[:1].copy(), walk.r[:1].copy())
    G.endpoint_fix(walk, None, (first, 0))
    mot0 = mot
    from moves import unsag, step_feet, Figure
    fg = Figure(fig, None, R.soma_rig())
    idle = clip(rg, fig, 'idle'); hid = rg.id('Hips'); rest = rg.skel.rest_t[hid]
    ref = min(float(walk.pos('Hips')[:, 1].min()), float(idle.pos('Hips')[0, 1]))
    def mot(key):
        m = mot0(key)
        if key == 'start': G.endpoint_fix(m, None, (walk, d['start']['recipe']['frame']))
        elif key.startswith('stop'): G.endpoint_fix(m, (walk, d[key]['recipe']['frame']), None)
        # a start or stop that sinks into a squat is lifted back to a settle, the feet kept where they were
        if key == 'start' or key.startswith('stop') or key.startswith('step'): m, lift = unsag(m, None, ref)
        # a turn's feet are stepped round by hand on the generated turn of the body, never pivoted (moves.step_feet)
        if key.startswith('turn'): m = step_feet(fg, m, d[key]['angle'])
        return m
    clips.append(clip_entry(fig, 'move.walk', walk, None, ['move', 'walk', 'loop'],
                            dict(loop=True, walk=dict(speed=d['v']/parent_scale, cycleFrames=wn, sourceRate=d['ts']), **common)))
    report['move.walk'] = d['walk']['report']
    st = mot('start'); clips.append(clip_entry(fig, 'move.start', st, zt(d['start']['travel']), ['move', 'start'],
                                               dict(walk=dict(phaseFrame=d['start']['recipe']['frame']), recipe=d['start']['recipe'], **common)))
    report['move.start'] = d['start']['report']
    for key in sorted(k for k in d if k.startswith('stop')):
        ph = d[key]['recipe']['frame']; m = mot(key)
        clips.append(clip_entry(fig, f'move.stop-{ph}', m, zt(d[key]['travel']), ['move', 'stop'], dict(walk=dict(phaseFrame=ph), recipe=d[key]['recipe'], **common)))
        report[f'move.stop-{ph}'] = d[key]['report']
    for key in sorted(k for k in d if k.startswith('step')):
        m = mot(key)
        clips.append(clip_entry(fig, f'move.step-{key[4:]}', m, zt(d[key]['travel']), ['move', 'step'], dict(walk=dict(phaseFrame=0), recipe=d[key]['recipe'], **common)))
        report[f'move.step-{key[4:]}'] = d[key]['report']
    for key in sorted(k for k in d if k.startswith('turn')):
        a = d[key]['angle']; m = mot(key)
        clips.append(clip_entry(fig, turn_id(a), m, None, ['move', 'turn'], dict(turn=dict(yawDegrees=a), recipe=d[key]['recipe'], **common)))
        report[turn_id(a)] = d[key]['report']
    OUT.mkdir(parents=True, exist_ok=True)
    data = write_glb(OUT/f'{fig}.glb', rg, clips, f'{VERSION} / publish_moves.py')
    srcs = []
    for role in ('rigged', 'idle', 'walk'):
        b = (SRC/f'{fig}-{role}.glb').read_bytes(); srcs.append(dict(role=role, url=source_url(fig, role), sha256=sha(b), bytes=len(b)))
    side = dict(version=VERSION, archetype=fig, figure=f'{NAMES[fig[0]]} {KINDS[fig[1]]}', kingdom=ARMY[fig[0]], kind=fig[1], bytes=len(data), sha256=sha(data),
                generatorSha256=generator_sha, provenance='provenance.json', sources=srcs,
                walk=dict(speedRigUnitsPerSecond=d['v']/parent_scale, cycleFrames=wn, boardRate=d['ts'], cadence=round(2*FPS/wn*1, 3)),
                clips=[dict(id=c['meta']['id'], duration=c['meta']['duration'], markers=c['meta']['markers'], quality=report.get(c['meta']['id']),
                            travelRigUnits=float((c['t'][-1, rg.id('Hips')]-c['t'][0, rg.id('Hips')])[2]) if c['meta']['id'] in ('move.start',) or c['meta']['id'].startswith(('move.stop', 'move.step')) else 0.)
                       for c in clips])
    (OUT/f'{fig}.json').write_text(json.dumps(side, indent=1, default=float)+'\n')
    return side


def provenance(sides):
    """board-moves/provenance.json: the tool, its agreement and notice, the seeds' sources, per figure."""
    rork = "Generated with the Crownfall creator's Rork account (rork.com); Rork's terms govern the output."
    doc = dict(version=VERSION, fps=FPS, date='2026-11-22',
               tool=dict(name='NVIDIA MotionBricks', model='MotionBricks-SOMA-RP-v1', file='mmm_v6_soma_fp32.onnx', software='0.2.0',
                         code='https://github.com/NVlabs/motionbricks (Apache-2.0)', weights='https://huggingface.co/nvidia/MotionBricks',
                         licence='NVIDIA Open Model Agreement (commercial use allowed; NVIDIA claims no ownership of outputs)', notice=NOTICE,
                         run='offline, onnxruntime CPU; nothing ships or runs at play time'),
               seeds="Only each figure's own stance (idle frame 0) and own walk, retargeted onto SOMA. NVIDIA's sample motions were never downloaded or used.",
               handWork=dict(turns='feet stepped round by hand with two-bone IK on the generated turn of the body (scripts/motionbricks/pieces/moves.py step_feet)',
                             stops='a pelvis that sank into a squat lifted back with two-bone IK keeping the feet (moves.py unsag)'),
               figures={})
    for s in sides:
        licence = rork if s['kingdom'] == 'ivory' else 'Served with the game under main game/public/models (see that folder\'s README for its sources and licences).'
        doc['figures'][s['archetype']] = dict(figure=s['figure'], sources=s['sources'], sourceLicence=licence, library=f"{s['archetype']}.glb", sha256=s['sha256'])
    (OUT/'provenance.json').write_text(json.dumps(doc, indent=1)+'\n')


if __name__ == '__main__':
    work = Path(sys.argv[1]); figs = sys.argv[2].split(',') if len(sys.argv) > 2 else FIGS
    gen = sha(b''.join((Path(__file__).parent/n).read_bytes() for n in ('moves.py', 'moves_batch.py', 'publish_moves.py')))
    for fig in figs:
        if (work/f'{fig}.pkl').exists():
            s = build(fig, work/f'{fig}.pkl', gen); print(fig, s['bytes'], len(s['clips']), 'clips')
    provenance([json.loads((OUT/f'{fig}.json').read_text()) for fig in FIGS if (OUT/f'{fig}.json').exists()])
