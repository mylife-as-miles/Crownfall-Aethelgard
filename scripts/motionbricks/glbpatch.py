"""Replace named animations in a clips-only GLB and repack it.

Mirrors the published layouts: the crowd libraries (motion_library_export.compact: shared key-time accessors, rotation
outputs as normalized int16, translations float32) and the Pawn combat libraries (float32 throughout, per-clip
`extras.crownfall`). Nodes, scene and asset blocks are kept; only animation data is rebuilt.
"""
import json
import struct
from pathlib import Path

import numpy as np

COMP = {5126: (np.float32, 4), 5122: (np.int16, 2), 5123: (np.uint16, 2), 5121: (np.uint8, 1), 5120: (np.int8, 1), 5125: (np.uint32, 4)}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def read(path):
    data = Path(path).read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20+n]); off = 20+n
    blen = struct.unpack_from("<I", data, off)[0]
    return doc, data[off+8:off+8+blen]


def accessor(doc, blob, i):
    a = doc["accessors"][i]; bv = doc["bufferViews"][a["bufferView"]]
    dt, size = COMP[a["componentType"]]; w = WIDTH[a["type"]]
    start = bv.get("byteOffset", 0)+a.get("byteOffset", 0)
    arr = np.frombuffer(blob[start:start+a["count"]*w*size], dt).reshape(a["count"], w).astype(np.float64)
    if a.get("normalized"):
        arr = arr/{5122: 32767., 5120: 127., 5123: 65535., 5121: 255.}[a["componentType"]]
    return arr


def write(path, doc, blob):
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" "*((4-len(js) % 4) % 4); blob = bytes(blob)+b"\0"*((4-len(blob) % 4) % 4)
    total = 12+8+len(js)+8+len(blob)
    out = struct.pack("<III", 0x46546C67, 2, total)+struct.pack("<II", len(js), 0x4E4F534A)+js+struct.pack("<II", len(blob), 0x004E4942)+blob
    Path(path).write_bytes(out)


def repack(path_in, path_out, replace, int16_rotations, generator=None, add=None):
    """replace: {name: {"times": [K], "channels": [(node_index, path, values [K, w])], "extras": dict or None}}.
    Every other animation is copied as stored (values re-encoded the same way)."""
    doc, blob = read(path_in)
    anims = []
    for a in doc.get("animations", []):
        if a["name"] in replace:
            r = replace[a["name"]]
            chans = [(node, p, np.asarray(v, float), np.asarray(r["times"], float)) for node, p, v in r["channels"]]
            extras = r.get("extras", a.get("extras"))
        else:
            chans = []
            for ch in a["channels"]:
                s = a["samplers"][ch["sampler"]]
                # stored clips keep their stored encoding, so they stay bit-identical
                chans.append((ch["target"]["node"], ch["target"]["path"], ("raw", s["output"]), accessor(doc, blob, s["input"])[:, 0]))
            extras = a.get("extras")
        anims.append((a["name"], chans, extras))
    for name, r in (add or {}).items():          # appended clips (film candidates)
        chans = [(node, p, np.asarray(v, float), np.asarray(r["times"], float)) for node, p, v in r["channels"]]
        anims.append((name, chans, r.get("extras")))
    out = bytearray(); views = []; accs = []; times_cache = {}

    def add(arr, comp, typ, normalized=False, minmax=False):
        nonlocal out
        out += b"\0"*((4-len(out) % 4) % 4)
        views.append({"buffer": 0, "byteOffset": len(out), "byteLength": arr.nbytes}); out += arr.tobytes()
        acc = {"bufferView": len(views)-1, "componentType": comp, "count": int(arr.shape[0]), "type": typ}
        if normalized:
            acc["normalized"] = True
        if minmax:
            acc["min"] = [float(arr.min())]; acc["max"] = [float(arr.max())]
        accs.append(acc); return len(accs)-1
    for skin in doc.get("skins", []):           # skins keep their inverse bind matrices, stored first
        if "inverseBindMatrices" in skin:
            ibm = accessor(doc, blob, skin["inverseBindMatrices"])
            skin["inverseBindMatrices"] = add(np.ascontiguousarray(ibm, np.float32), 5126, "MAT4")
    new_anims = []
    for name, chans, extras in anims:
        samplers = []; channels = []
        for node, p, v, t in chans:
            t32 = np.ascontiguousarray(t, np.float32); key = t32.tobytes()
            if key not in times_cache:
                times_cache[key] = add(t32, 5126, "SCALAR", minmax=True)
            ti = times_cache[key]
            if isinstance(v, tuple):
                a = doc["accessors"][v[1]]; bv = doc["bufferViews"][a["bufferView"]]
                dt, size = COMP[a["componentType"]]; w = WIDTH[a["type"]]
                start = bv.get("byteOffset", 0)+a.get("byteOffset", 0)
                raw = np.frombuffer(blob[start:start+a["count"]*w*size], dt).reshape(a["count"], w).copy()
                oi = add(raw, a["componentType"], a["type"], normalized=bool(a.get("normalized")))
            elif p == "rotation":
                v = v/np.linalg.norm(v, axis=1, keepdims=True)
                if int16_rotations:
                    oi = add(np.ascontiguousarray(np.clip(np.round(v*32767.), -32767, 32767), np.int16), 5122, "VEC4", normalized=True)
                else:
                    oi = add(np.ascontiguousarray(v, np.float32), 5126, "VEC4")
            else:
                oi = add(np.ascontiguousarray(v, np.float32), 5126, {3: "VEC3", 4: "VEC4"}[v.shape[1]])
            samplers.append({"input": ti, "output": oi, "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers)-1, "target": {"node": int(node), "path": p}})
        a = {"name": name, "channels": channels, "samplers": samplers}
        if extras is not None:
            a["extras"] = extras
        new_anims.append(a)
    doc["animations"] = new_anims; doc["accessors"] = accs; doc["bufferViews"] = views
    doc["buffers"] = [{"byteLength": len(out)+(4-len(out) % 4) % 4}]
    if generator:
        doc.setdefault("asset", {})["generator"] = generator
    write(path_out, doc, out)
    return len(Path(path_out).read_bytes())
