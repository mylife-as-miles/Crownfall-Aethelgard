import json, struct, numpy as np
def clips(path, rg):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; d = json.loads(b[20:20+n]); bn = b[20+n+8:]
    def acc(i):
        a = d['accessors'][i]; v = d['bufferViews'][a['bufferView']]; w = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(bn[v['byteOffset']:v['byteOffset']+v['byteLength']], dtype=np.float32).reshape(-1, w)
    out = {}
    for an in d['animations']:
        F = None
        for ch in an['channels']:
            nd = ch['target']['node']; v = acc(an['samplers'][ch['sampler']]['output'])
            if F is None: F = len(v); t = np.tile(rg.skel.rest_t, (F, 1, 1)); r = np.tile(rg.skel.rest_r, (F, 1, 1))
            if ch['target']['path'] == 'rotation': r[:, nd] = v
            else: t[:, nd] = v
        out[an['name']] = (t, r)
    return out
