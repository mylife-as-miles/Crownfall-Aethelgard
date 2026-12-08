"""Builds main game/public/models/crownfall-phoenix.glb from the creator's upload of "phoenix bird" by NORBERTO-3D.

Reads the upload as data (no code from its folder runs) and writes a new GLB:
- the Sketchfab wrapper nodes (Sketchfab_model, the .fbx node, Object_2, RootNode) and two empty helpers (Object_6,
  AMesh_Ride_FengHuang_01) are dropped; the armature's own node (Object_4) hangs from a new root, CFCL_Phoenix_Root,
  whose matrix turns the bird from its own frame (beak +X, back +Y, left wing -Z) to the wyvern's (beak +Z, back +Y),
  scales it to SPAN units from wingtip to wingtip, and puts the middle of its trunk at the origin;
- the clip's channels that never move (every scale, and the translation of each joint that does not slide) are
  dropped and their values kept as the joints' rests, and what is left is packed afresh;
- the four PNG textures are re-encoded as WebP (EXT_texture_webp, quality 88, alpha kept);
- everything else (meshes, skin, the rest of "Take 001", materials) is kept as it was.

usage: python3 -I tools/models/phoenix_glb.py <phoenix_bird.glb> "main game/public/models/crownfall-phoenix.glb"
(needs Pillow, for the WebP encoding)
"""
import io, json, math, struct, sys
from PIL import Image

# ---- reading a GLB as data
def load(path):
    b = open(path, 'rb').read()
    magic, ver, length = struct.unpack_from('<4sII', b, 0)
    assert magic == b'glTF' and ver == 2
    off = 12; chunks = []
    while off < len(b):
        clen, ctype = struct.unpack_from('<I4s', b, off); chunks.append((ctype, off + 8, clen)); off += 8 + clen
    j = json.loads(b[chunks[0][1]:chunks[0][1] + chunks[0][2]])
    binary = b[chunks[1][1]:chunks[1][1] + chunks[1][2]] if len(chunks) > 1 else b''
    return j, binary

COMP = {5126: ('f', 4), 5123: ('H', 2), 5125: ('I', 4), 5121: ('B', 1), 5122: ('h', 2), 5120: ('b', 1)}
SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def accessor(j, binary, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    fmt, size = COMP[a['componentType']]; n = SIZE[a['type']]
    stride = bv.get('byteStride', size * n); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    out = []
    for k in range(a['count']):
        vals = struct.unpack_from('<%d%s' % (n, fmt), binary, off + k * stride)
        if a.get('normalized'):
            m = {5121: 255.0, 5123: 65535.0, 5120: 127.0, 5122: 32767.0}[a['componentType']]
            vals = tuple(max(-1.0, v / m) for v in vals)
        out.append(vals)
    return out

def mat_mul(a, b):  # column-major 4x4 as flat 16
    r = [0.0] * 16
    for c in range(4):
        for row in range(4):
            r[c * 4 + row] = sum(a[k * 4 + row] * b[c * 4 + k] for k in range(4))
    return r

def compose(t, q, s):
    x, y, z, w = q
    xx, yy, zz = x * x, y * y, z * z; xy, xz, yz = x * y, x * z, y * z; wx, wy, wz = w * x, w * y, w * z
    m = [1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
         2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
         2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
         0, 0, 0, 1]
    for c in range(3):
        for r in range(3): m[c * 4 + r] *= s[c]
    m[12], m[13], m[14] = t
    return m

def local(node):
    if 'matrix' in node: return list(node['matrix'])
    return compose(node.get('translation', [0, 0, 0]), node.get('rotation', [0, 0, 0, 1]), node.get('scale', [1, 1, 1]))

def apply(m, p):
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]

def invert(m):
    # general 4x4 inverse (column-major)
    import copy
    a = [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    n = 4; inv = [[float(i == k) for k in range(n)] for i in range(n)]
    for col in range(n):
        piv = max(range(col, n), key=lambda r: abs(a[r][col]))
        a[col], a[piv] = a[piv], a[col]; inv[col], inv[piv] = inv[piv], inv[col]
        p = a[col][col]
        a[col] = [v / p for v in a[col]]; inv[col] = [v / p for v in inv[col]]
        for r in range(n):
            if r != col:
                f = a[r][col]
                a[r] = [v - f * w for v, w in zip(a[r], a[col])]; inv[r] = [v - f * w for v, w in zip(inv[r], inv[col])]
    return [inv[r][c] for c in range(4) for r in range(4)]

def world_matrices(j):
    parent = {}
    for i, n in enumerate(j['nodes']):
        for c in n.get('children', []): parent[c] = i
    cache = {}
    def w(i):
        if i in cache: return cache[i]
        m = local(j['nodes'][i])
        if i in parent: m = mat_mul(w(parent[i]), m)
        cache[i] = m; return m
    return {i: w(i) for i in range(len(j['nodes']))}, parent

# ---- the build

SPAN = 17.0

src, dst = sys.argv[1], sys.argv[2]
j, binary = load(src)
names = [n.get('name') for n in j['nodes']]
index = {name: i for i, name in enumerate(names)}
obj4 = index['Object_4']

# The bind pose of the skin's joints, in Object_4's frame (the mesh nodes hang from it with no transform of their own).
skin = j['skins'][0]
ibm = accessor(j, binary, skin['inverseBindMatrices'])
bind = {}
for k, joint in enumerate(skin['joints']):
    m = invert(list(ibm[k]))
    bind[names[joint]] = m[12:15]
mesh_nodes = [i for i, n in enumerate(j['nodes']) if 'mesh' in n]
for i in mesh_nodes:
    n = j['nodes'][i]
    assert not any(k in n for k in ('matrix', 'translation', 'rotation', 'scale')), 'a mesh node has its own transform'

# The wingspan of the bind pose: the widest the meshes reach either side of the midline.
lo, hi = math.inf, -math.inf
for m in j['meshes']:
    for pr in m['primitives']:
        a = j['accessors'][pr['attributes']['POSITION']]
        lo = min(lo, a['min'][2]); hi = max(hi, a['max'][2])
mid_z = (bind['B_Left_Wing_0_070'][2] + bind['B_Right_Wing_0_079'][2]) / 2
span = 2 * max(hi - mid_z, mid_z - lo)
scale = SPAN / span
# The middle of the trunk: halfway from the base of the neck to the root of the tail, on the midline.
neck, tail = bind['b_Neck_0_03'], bind['B_Tail_0_029']
centre = [(neck[0] + tail[0]) / 2, (neck[1] + tail[1]) / 2, mid_z]
print('bind span', round(span, 1), 'scale', round(scale, 6), 'centre', [round(v, 2) for v in centre])
print('left shoulder', [round(v, 1) for v in bind['B_Left_Wing_0_070']], 'right shoulder', [round(v, 1) for v in bind['B_Right_Wing_0_079']])
print('head', [round(v, 1) for v in bind['b_Head_06']], 'tail end', [round(v, 1) for v in bind['B_Tail_5_034']])

# Beak +X -> +Z, back +Y -> +Y, so its left (-Z) -> +X: (x, y, z) -> (-z, y, x).
R = [[0, 0, -1], [0, 1, 0], [1, 0, 0]]  # rows
rc = [sum(R[r][c] * centre[c] for c in range(3)) for r in range(3)]
matrix = [
    R[0][0] * scale, R[1][0] * scale, R[2][0] * scale, 0,
    R[0][1] * scale, R[1][1] * scale, R[2][1] * scale, 0,
    R[0][2] * scale, R[1][2] * scale, R[2][2] * scale, 0,
    -rc[0] * scale, -rc[1] * scale, -rc[2] * scale, 1,
]

# Keep Object_4's subtree; drop the wrapper and the helpers. Check nothing kept points at what is dropped.
keep = []
def walk(i):
    keep.append(i)
    for c in j['nodes'][i].get('children', []): walk(c)
walk(obj4)
dropped = [names[i] for i in range(len(names)) if i not in keep]
print('dropped nodes', dropped)
referenced = set(skin['joints']) | {skin.get('skeleton', skin['joints'][0])} | {c['target']['node'] for c in j['animations'][0]['channels']}
assert referenced <= set(keep), 'a dropped node is used'
helpers = [i for i in keep if names[i] in ('Object_6', 'AMesh_Ride_FengHuang_01')]
for h in helpers:
    nd = j['nodes'][h]
    assert 'mesh' not in nd and not nd.get('children') and h not in referenced
keep = [i for i in keep if i not in helpers]
remap = {old: new + 1 for new, old in enumerate(keep)}
nodes = [{'name': 'CFCL_Phoenix_Root', 'matrix': matrix, 'children': [remap[obj4]]}]
for old in keep:
    n = dict(j['nodes'][old])
    if 'children' in n:
        n['children'] = [remap[c] for c in n['children'] if c in remap]
        if not n['children']: del n['children']
    nodes.append(n)
j['nodes'] = nodes
skin['joints'] = [remap[i] for i in skin['joints']]
if 'skeleton' in skin: skin['skeleton'] = remap[skin['skeleton']]
for ch in j['animations'][0]['channels']: ch['target']['node'] = remap[ch['target']['node']]
j['scenes'] = [{'name': 'CFCL_Phoenix', 'nodes': [0]}]
j['scene'] = 0

# The clip: a channel that never moves (every scale, and the translation of every joint but the few that bob) is
# dropped, and its joint keeps that value as its rest (the rest already equals the first key).
an = j['animations'][0]
tolerance = {'translation': 0.05, 'scale': 1e-4, 'rotation': -1}
kept_channels, dropped_channels = [], 0
for ch in an['channels']:
    sm = an['samplers'][ch['sampler']]; values = accessor(j, binary, sm['output']); path = ch['target']['path']
    spread = max(max(x[k] for x in values) - min(x[k] for x in values) for k in range(len(values[0])))
    if spread <= tolerance[path]:
        node = j['nodes'][ch['target']['node']]
        node[path] = [sum(x[k] for x in values) / len(values) for k in range(len(values[0]))]
        dropped_channels += 1
    else:
        kept_channels.append(ch)
used = sorted({ch['sampler'] for ch in kept_channels})
sampler_map = {old: new for new, old in enumerate(used)}
an['samplers'] = [an['samplers'][i] for i in used]
for ch in kept_channels: ch['sampler'] = sampler_map[ch['sampler']]
an['channels'] = kept_channels
print('clip channels kept', len(kept_channels), 'dropped', dropped_channels)

# Every accessor still used, and every image, packed afresh, each in its own view on a 4-byte boundary.
used_accessors = set()
for m in j['meshes']:
    for pr in m['primitives']:
        used_accessors.update(pr['attributes'].values())
        if 'indices' in pr: used_accessors.add(pr['indices'])
for sk in j['skins']:
    if 'inverseBindMatrices' in sk: used_accessors.add(sk['inverseBindMatrices'])
for a in j['animations']:
    for sm in a['samplers']: used_accessors.update((sm['input'], sm['output']))
order = sorted(used_accessors)
accessor_map = {old: new for new, old in enumerate(order)}
blob = bytearray(); views = []
def put(data, target=None):
    while len(blob) % 4: blob.append(0)
    view = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)}
    if target is not None: view['target'] = target
    blob.extend(data); views.append(view)
    return len(views) - 1
accessors = []
for old in order:
    a = dict(j['accessors'][old]); bv = j['bufferViews'][a['bufferView']]
    fmt, size = COMP[a['componentType']]; n = SIZE[a['type']]
    element = size * n; stride = bv.get('byteStride', element); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    data = b''.join(binary[off + k * stride: off + k * stride + element] for k in range(a['count']))
    a['bufferView'] = put(data, bv.get('target')); a.pop('byteOffset', None)
    accessors.append(a)
j['accessors'] = accessors
for m in j['meshes']:
    for pr in m['primitives']:
        pr['attributes'] = {k: accessor_map[v] for k, v in pr['attributes'].items()}
        if 'indices' in pr: pr['indices'] = accessor_map[pr['indices']]
for sk in j['skins']:
    if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = accessor_map[sk['inverseBindMatrices']]
for a in j['animations']:
    for sm in a['samplers']: sm['input'] = accessor_map[sm['input']]; sm['output'] = accessor_map[sm['output']]

# Textures as WebP.
old_views = j['bufferViews']
for im in j['images']:
    bv = old_views[im['bufferView']]
    png = binary[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    img = Image.open(io.BytesIO(png))
    out = io.BytesIO()
    img.save(out, 'WEBP', quality=88, method=6)
    print('image', img.mode, img.size, len(png), '->', out.tell())
    im['bufferView'] = put(out.getvalue())
    im['mimeType'] = 'image/webp'
for t in j['textures']:
    t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
j['extensionsUsed'] = ['EXT_texture_webp']
j['extensionsRequired'] = ['EXT_texture_webp']
while len(blob) % 4: blob.append(0)
j['bufferViews'] = views
j['buffers'] = [{'byteLength': len(blob)}]

j['asset'] = {
    'version': '2.0',
    'generator': 'Crownfall tools/models/phoenix_glb.py, from a Sketchfab-12.65.0 export',
    'extras': dict(j['asset'].get('extras', {}), crownfall='Oriented beak +Z, back +Y, trunk at the origin; scaled to a %g-unit wingspan; textures re-encoded as WebP.' % SPAN),
}
text = json.dumps(j, separators=(',', ':')).encode('utf8')
while len(text) % 4: text += b' '
total = 12 + 8 + len(text) + 8 + len(blob)
with open(dst, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, total))
    f.write(struct.pack('<I4s', len(text), b'JSON')); f.write(text)
    f.write(struct.pack('<I4s', len(blob), b'BIN\x00')); f.write(bytes(blob))
print('wrote', dst, total, 'bytes')
