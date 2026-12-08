"""Old against new for the board moves: the match's march (in-place walk carried at the move's speed) against the
board-move clips (start, walk at its planted-foot speed, stop, turns), on each figure's own rig."""
import json, pickle
from common import *
import metrics as M
from gate import gate
aud = {r[0]: r for r in json.load(open(WORK/'audit-march.json'))}
rows = []
for fig in FIGS:
    p = WORK/'moves'/f'{fig}.pkl'
    if not p.exists(): continue
    d = pickle.load(open(p, 'rb')); sc = d['scale']; a = aud[fig][3]['1']
    rg = rig_of(fig)
    zt = lambda tr: np.stack([np.zeros_like(tr), np.zeros_like(tr), tr], 1)
    # measured as the board shows them: grounded on the rig's bind soles, standing heights from the bind pose
    rep = lambda key, tr=None: M.report(grounded(R.Motion(rg, *d[key]['motion'])), tr)
    w = rep('walk', np.outer(np.arange(len(d['walk']['motion'][0]))/30*d['v'], [0, 0, 1]))
    d['start']['report'] = rep('start', zt(d['start']['travel']))
    stops = [rep(k, zt(d[k]['travel'])) for k in d if k.startswith('stop')]
    turns = [rep(k) for k in d if k.startswith('turn')]
    row = dict(fig=fig,
               oldSlipCmS=round(100*a['slip'], 1), oldSlipPct=a['slipPct'], oldSeconds=a['time'],
               walkContactCmS=round(w['meanContactSpeedCmS']*sc, 1), walkSlideCm=round(w['maxSlideCm']*sc, 2),
               startSlideCm=round(d['start']['report']['maxSlideCm']*sc, 2), stopSlideCm=round(max(s['maxSlideCm'] for s in stops)*sc, 2),
               turnSlideCm=round(max(t['maxSlideCm'] for t in turns)*sc, 2),
               belowCm=round(max([d['start']['report']['penetrationCm']]+[s['penetrationCm'] for s in stops]+[t['penetrationCm'] for t in turns])*sc, 2),
               jump=round(max([d['start']['report']['maxSpeedJumpDegS']]+[s['maxSpeedJumpDegS'] for s in stops]+[t['maxSpeedJumpDegS'] for t in turns])),
               backKnee=sum([d['start']['report']['hyperextendedFrames']]+[s['hyperextendedFrames'] for s in stops]+[t['hyperextendedFrames'] for t in turns]),
               boardSpeed=round(d['v']*sc, 2), turnSeconds=round(max(t['seconds'] for t in turns), 2),
               skidCm=round(100*sc*max([skim(R.Motion(rg, *d['start']['motion']), zt(d['start']['travel']))]
                                        +[skim(R.Motion(rg, *d[k]['motion']), zt(d[k]['travel'])) for k in d if k.startswith('stop')]), 1))
    rows.append(row)
    print(row)
json.dump(rows, open(WORK/'moves-table.json', 'w'), indent=1)
