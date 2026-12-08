"""Exports one Crownfall arena's acoustic geometry for the Steam Audio baker.

Reads the uncompressed GLBs the match stages (gameport/<scene>/arena.glb and environment.glb, the baked-arena path,
plus the look package's setting extras that the look path draws on top), in their authored metres (the match shows
the group at 1/2.3, so one game unit is 2.3 m; a footsoldier at 0.78 units is 1.79 m tall here).

Skipped: MossShell nodes (the match hides them: main game/src/play/environment.ts prepareBakedMeshes), the look
package's own pieces and weapons (the engine draws its own figures, which move), and FX sprites (wisps).

Output (little-endian): int32 nverts, ntris, nmats; float32 verts[nverts*3]; int32 tris[ntris*3]; int32 mat[ntris];
float32 materials[nmats*7] (absorption x3 at 400 Hz / 2.5 kHz / 15 kHz, scattering, transmission x3).
"""
import json, re, struct, sys
import numpy as np

sys.path.insert(0, __file__.rsplit("/", 1)[0])
from glb import Glb

# Acoustic classes: absorption (400 Hz, 2.5 kHz, 15 kHz), scattering, transmission (3 bands).
# Stone and brick follow Steam Audio's own table (phonon.h); soil, lava rock, foliage and crystal are typical
# published absorption values reduced to the three bands.
MATERIALS = {
    "stone_rough":   ([0.03, 0.05, 0.07], 0.55, [0.02, 0.01, 0.005]),  # weathered ashlar, masonry, carved stone, scans
    "stone_polished": ([0.01, 0.02, 0.02], 0.10, [0.02, 0.01, 0.005]),  # obsidian plates, marble, the board, paving
    "rock_natural":  ([0.04, 0.06, 0.09], 0.70, [0.02, 0.01, 0.005]),  # cliffs, basalt, terrain banks, landmasses
    "lava_rock":     ([0.10, 0.20, 0.30], 0.75, [0.02, 0.01, 0.005]),  # cooled and molten lava crust: porous
    "soil":          ([0.15, 0.35, 0.50], 0.65, [0.02, 0.01, 0.005]),  # packed earth: the plateau and mound ground
    "moss":          ([0.20, 0.45, 0.60], 0.80, [0.10, 0.05, 0.02]),   # moss cushions over stone
    "foliage":       ([0.12, 0.30, 0.50], 0.90, [0.60, 0.40, 0.25]),   # leaves, ferns, sedge, vines, roots, fungus
    "metal":         ([0.20, 0.07, 0.06], 0.20, [0.20, 0.025, 0.010]), # bronze inlay and manacle (Steam Audio "metal")
    "crystal":       ([0.06, 0.03, 0.02], 0.05, [0.06, 0.044, 0.011]), # Violet Night crystals and runes (as glass)
}
ORDER = list(MATERIALS)

RULES = [
    (r"Piece_|Wpn_|Wisp", None),
    (r"Moss(Dry)?$|PBR_Moss$", "moss"),
    (r"Leaf|Fern|Sedge|Vine|Root|Fungus|coral|crimson_bush|roots_", "foliage"),
    (r"Bronze|Gold|Manacle", "metal"),
    (r"Crystal|Rune|InlayGlow", "crystal"),
    (r"CooledLava|Lava", "lava_rock"),
    (r"PlateauGround|MoundGround", "soil"),
    (r"Obsidian|Marble|Onyx|BoardArena|CheckerTop|Paving|LooseTile|ShardHaze", "stone_polished"),
    (r"Cliff|Basalt|landmass|SeatRock|MossyRock|FarLand|namaqualand|rib_", "rock_natural"),
    (r"Ashlar|Masonry|Carved|AncientStone|Scan|Stone|Material_0", "stone_rough"),
]


def classify(material: str, node: str):
    name = re.sub(r"\.\d+$", "", material)
    if re.search(r"MossShell", node):
        return None
    for pattern, cls in RULES:
        if re.search(pattern, name, re.I):
            return cls
    return "stone_rough"


def main(out, files):
    verts, tris, mats = [], [], []
    base = 0
    stats = {}
    skipped = {}
    for path in files:
        g = Glb(path)
        for prim in g.triangles():
            cls = classify(prim["material"], prim["path"])
            n = len(prim["faces"])
            if cls is None:
                skipped[prim["material"] or prim["name"]] = skipped.get(prim["material"] or prim["name"], 0) + n
                continue
            # Drop degenerate triangles; they only slow the tracer.
            v = prim["vertices"]
            f = prim["faces"]
            a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
            area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
            f = f[area > 1e-8]
            verts.append(v)
            tris.append(f + base)
            mats.append(np.full(len(f), ORDER.index(cls), dtype=np.int32))
            base += len(v)
            stats[cls] = stats.get(cls, 0) + len(f)
    V = np.concatenate(verts).astype(np.float32)
    T = np.concatenate(tris).astype(np.int32)
    M = np.concatenate(mats).astype(np.int32)
    table = np.array([a + [s] + t for a, s, t in MATERIALS.values()], dtype=np.float32)
    with open(out, "wb") as f:
        f.write(struct.pack("<iii", len(V), len(T), len(table)))
        f.write(V.tobytes()); f.write(T.tobytes()); f.write(M.tobytes()); f.write(table.tobytes())
    summary = {"files": files, "vertices": int(len(V)), "triangles": int(len(T)), "by_material": stats, "skipped": skipped,
               "bounds": [V.min(0).round(2).tolist(), V.max(0).round(2).tolist()], "materials": MATERIALS}
    with open(out + ".json", "w") as f:
        json.dump(summary, f, indent=1)
    print(json.dumps({k: summary[k] for k in ("vertices", "triangles", "by_material", "bounds")}))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
