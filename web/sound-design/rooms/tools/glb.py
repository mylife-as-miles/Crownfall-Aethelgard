"""Minimal GLB reader: world-space triangles per mesh primitive, with node and material names.

Only uncompressed accessors are supported (the baked gameport/ GLBs; the look package's optimized GLBs are Draco).
"""
import json, struct, sys
import numpy as np

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class Glb:
    def __init__(self, path):
        self.path = path
        with open(path, "rb") as f:
            magic, version, length = struct.unpack("<4sII", f.read(12))
            assert magic == b"glTF", path
            jlen, jtype = struct.unpack("<II", f.read(8))
            self.json = json.loads(f.read(jlen))
            blen, btype = struct.unpack("<II", f.read(8))
            self.bin_offset = f.tell()
            self.bin_length = blen
        self.mm = np.memmap(path, dtype=np.uint8, mode="r", offset=self.bin_offset, shape=(self.bin_length,))

    def accessor(self, index):
        a = self.json["accessors"][index]
        if "bufferView" not in a:
            raise ValueError("sparse/empty accessor")
        bv = self.json["bufferViews"][a["bufferView"]]
        dtype = np.dtype(COMP[a["componentType"]])
        n = NCOMP[a["type"]]
        count = a["count"]
        start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = bv.get("byteStride", 0) or dtype.itemsize * n
        raw = self.mm[start:start + stride * (count - 1) + dtype.itemsize * n]
        if stride == dtype.itemsize * n:
            arr = np.frombuffer(raw.tobytes(), dtype=dtype, count=count * n).reshape(count, n)
        else:
            arr = np.lib.stride_tricks.as_strided(np.frombuffer(raw.tobytes(), dtype=dtype), shape=(count, n), strides=(stride, dtype.itemsize)).copy()
        if a.get("normalized"):
            arr = arr.astype(np.float32) / np.iinfo(dtype).max
        return arr

    @staticmethod
    def local_matrix(node):
        if "matrix" in node:
            return np.array(node["matrix"], dtype=np.float64).reshape(4, 4).T
        t = np.array(node.get("translation", [0, 0, 0]), dtype=np.float64)
        q = np.array(node.get("rotation", [0, 0, 0, 1]), dtype=np.float64)
        s = np.array(node.get("scale", [1, 1, 1]), dtype=np.float64)
        x, y, z, w = q
        r = np.array([
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ])
        m = np.eye(4)
        m[:3, :3] = r * s
        m[:3, 3] = t
        return m

    def walk(self):
        """Yields (node_name, world_matrix, mesh_index, path) for every node with a mesh."""
        nodes = self.json.get("nodes", [])
        scene = self.json.get("scenes", [{}])[self.json.get("scene", 0)]
        stack = [(i, np.eye(4), "") for i in scene.get("nodes", [])]
        while stack:
            i, parent, path = stack.pop()
            node = nodes[i]
            world = parent @ self.local_matrix(node)
            name = node.get("name", f"node{i}")
            p = f"{path}/{name}"
            if "mesh" in node:
                yield name, world, node["mesh"], p
            for c in node.get("children", []):
                stack.append((c, world, p))

    def triangles(self):
        """Yields dict(name, path, material, mesh, vertices (N,3) float32 world, faces (M,3) int64) per primitive."""
        mats = self.json.get("materials", [])
        meshes = self.json.get("meshes", [])
        for name, world, mi, path in self.walk():
            mesh = meshes[mi]
            for prim in mesh["primitives"]:
                if prim.get("mode", 4) != 4:
                    continue
                if "KHR_draco_mesh_compression" in prim.get("extensions", {}):
                    raise ValueError("Draco primitive; use the uncompressed GLB")
                pos = self.accessor(prim["attributes"]["POSITION"]).astype(np.float64)
                if "indices" in prim:
                    idx = self.accessor(prim["indices"]).reshape(-1, 3).astype(np.int64)
                else:
                    idx = np.arange(len(pos)).reshape(-1, 3)
                v = (np.c_[pos, np.ones(len(pos))] @ world.T)[:, :3]
                mname = mats[prim["material"]].get("name", f"mat{prim['material']}") if "material" in prim else ""
                yield dict(name=name, path=path, mesh=mesh.get("name", ""), material=mname, vertices=v.astype(np.float32), faces=idx)


if __name__ == "__main__":
    for path in sys.argv[1:]:
        g = Glb(path)
        print(path, "nodes", len(g.json.get("nodes", [])), "meshes", len(g.json.get("meshes", [])), "materials", len(g.json.get("materials", [])), "images", len(g.json.get("images", [])))
        print("extensions", g.json.get("extensionsUsed"))
        by_mat = {}
        lo = np.full(3, np.inf); hi = np.full(3, -np.inf)
        total = 0
        for prim in g.triangles():
            n = len(prim["faces"])
            total += n
            key = prim["material"]
            by_mat.setdefault(key, [0, set()])
            by_mat[key][0] += n
            by_mat[key][1].add(prim["name"][:40])
            lo = np.minimum(lo, prim["vertices"].min(0)); hi = np.maximum(hi, prim["vertices"].max(0))
        print("triangles", total, "bounds", lo.round(1), hi.round(1))
        for k, (n, names) in sorted(by_mat.items(), key=lambda kv: -kv[1][0]):
            print(f"  {n:9d}  {k[:40]:40s}  {', '.join(sorted(names)[:4])}")
