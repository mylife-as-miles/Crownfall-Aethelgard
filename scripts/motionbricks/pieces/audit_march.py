"""How fast each figure's in-place walk moves its planted feet, against how fast the match carries the figure."""
from common import *

def stance_speed(m):
    out = []
    for side in ('Left', 'Right'):
        a = m.pos(side+'Foot'); y = a[:, 1]; low = y < y.min()+0.02
        v = np.gradient(a[:, 2])*30
        out += list(-v[low])
    return float(np.median(out))

def cycle(m):
    # one gait cycle: period of the left ankle's forward/back swing
    z = m.pos('LeftFoot')[:, 2]; z = z-z.mean(); n = len(z)
    c = np.array([np.dot(z[:n-l], z[l:])/(n-l) for l in range(int(n*.8))]); c /= c[0]
    l = 1
    while l < len(c) and c[l] > .1: l += 1
    for k in range(l, len(c)-1):
        if c[k] > c[k-1] and c[k] >= c[k+1] and c[k] > .55: return k/30
    return (n-1)/30

def main():
  rows = []
  for fig in FIGS:
    rg = rig_of(fig); w = clip(rg, fig, 'walk'); k = fig[1]
    scale = PIECE_HEIGHT[k]/height(rg)
    v = stance_speed(w)*scale; cyc = cycle(w)
    spt, cad = GAITS[k]
    res = {}
    for tiles in (1, 2):
        dist = tiles*TILE; steps = max(2, round(tiles*spt)); time = min(2.4, max(.34, steps/cad))
        rate = steps/time; ts = min(2.9, max(.4, rate*.5*cyc))
        r = min(.3, 1.1/steps); cruise = dist/time/(1-r)
        foot = v*ts/ (cyc*1) * cyc  # stance speed scales with time scale
        foot = v*ts
        res[tiles] = dict(steps=steps, time=round(time, 2), cruise=round(cruise, 2), foot=round(foot, 2), slip=round(cruise-foot, 2), slipPct=round(100*(cruise-foot)/cruise))
    rows.append((fig, round(v, 2), round(cyc, 2), res))
    print(fig, 'natural stance speed', round(v, 3), 'wu/s; cycle', round(cyc, 2), 's;', json.dumps(res))
  json.dump(rows, open(WORK/'audit-march.json', 'w'), indent=1)

if __name__ == '__main__':
  main()
