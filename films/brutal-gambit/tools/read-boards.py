# Reads the board in every frame of the reference: each square empty, or a piece of a colour and kind, by matching its
# silhouette (pixels that differ from the square's own background) against the pieces of the opening position.
import glob, json
import numpy as np
from PIL import Image
files = sorted(glob.glob('./s*.jpg'))
S = 540 / 8
def crops(path):
    im = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    out = {}
    for r in range(8):
        for f in range(8):
            y0, x0 = int(r * S) + 3, int(f * S) + 3
            c = im[y0:y0 + int(S) - 6, x0:x0 + int(S) - 6]
            ring = np.concatenate([c[0], c[-1], c[:, 0], c[:, -1]])
            bg = np.median(ring, axis=0)
            diff = np.abs(c - bg).sum(axis=2)
            mask = diff > 60
            sq = 'abcdefgh'[f] + str(8 - r)
            if mask.mean() < 0.06:
                out[sq] = None; continue
            lum = c.mean(axis=2)[mask]
            colour = 'w' if np.median(lum) > 140 else 'b'
            m = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize((32, 32))) > 127
            out[sq] = (colour, m)
    return out
START = {'a1':'R','b1':'N','c1':'B','d1':'Q','e1':'K','f1':'B','g1':'N','h1':'R'}
def start_kinds():
    k = {}
    for sq, p in START.items():
        k[sq] = ('w', p); k[sq[0] + '8'] = ('b', p)
        k[sq[0] + '2'] = ('w', 'P'); k[sq[0] + '7'] = ('b', 'P')
    return k
# The opening position: the first frame with all 32 pieces in place (the board appears about 2.5 s in).
kinds = start_kinds()
templates = []
for path in files[36:44]:
    c = crops(path)
    if sum(v is not None for v in c.values()) == 32:
        for sq, (col, kind) in kinds.items():
            if c[sq]: templates.append((col, kind, c[sq][1]))
        break
print('templates', len(templates))
def classify(entry):
    if entry is None: return '.'
    col, m = entry
    best, score = None, -1
    for tc, kind, tm in templates:
        if tc != col: continue
        iou = (m & tm).sum() / max(1, (m | tm).sum())
        if iou > score: best, score = kind, iou
    return (best if col == 'w' else best.lower()) if score > 0.45 else '?'
boards = []
for i, path in enumerate(files):
    c = crops(path)
    boards.append(''.join(classify(c['abcdefgh'[f] + str(8 - r)]) for r in range(8) for f in range(8)))
json.dump(boards, open('./boards.json', 'w'))
for i in range(36, 120, 6): print(f'{i/15:5.2f}', boards[i])
