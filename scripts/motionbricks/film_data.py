"""Stage for the old-against-new film: candidate libraries (each published library plus every MotionBricks
candidate as `mb:<clip>`) and the segment list the page plays."""
import json
import os
import pickle
import sys
from pathlib import Path

import numpy as np

import rig as R
import combat_retarget as cr
import glbpatch as GP
from pawn_gen import pawn_sources

FPS = 30
ORIG = Path(os.environ.get("FILM_BEFORE", R.WT))  # a checkout holding the libraries before this intake
CLIPS = ORIG/"main game/public/assets/legacy/environment/aethelgard/characters/crowd-v1/clips"
RES = CLIPS.parent/"residents"
V2 = ORIG/"web/src/assets/chess/combat-v2"
RESIDENT = {"adult-male": "ealdholt-archer", "adult-female": "ealdholt-baker", "adolescent": "ealdholt-carpenter-apprentice",
            "child": "ealdholt-archer-daughter", "elder-male": "ealdholt-elder-herdsman", "elder-female": "ealdholt-east-grandmother"}
PAWN_MODEL = {"wp": None, "bp": "solforiz", "ep": "korvenia", "kp": "kwind09"}
KINGDOM = {"wp": "Aethelgard", "bp": "Solforiz", "ep": "Korvenia", "kp": "Kwind-09"}


def nums(rep, pawn=False):
    keys = ["maxSlideCm", "meanContactSpeedCmS", "penetrationCm", "hoverCm"]+(["airborneFrames"] if pawn else ["maxSpeedJumpDegS"])
    return {k: rep.get(k) for k in keys}


def main():
    work = Path(sys.argv[1]); stage = Path(sys.argv[2]); (stage/"assets").mkdir(parents=True, exist_ok=True)
    crowd = json.loads((work/"crowd/crowd-report.json").read_text())
    pawn = json.loads((work/"pawn/pawn-report.json").read_text())
    extras = json.loads((work/"extras/extras-report.json").read_text())
    adopted_pawn = sys.argv[3].split(",") if len(sys.argv) > 3 else []
    segs = []
    manifest = json.loads((CLIPS/"manifest.json").read_text())["libraries"]
    for arch in ["adult-male", "adult-female", "adolescent", "child", "elder-male", "elder-female"]:
        lib = CLIPS/f"crowd-clips-{arch}-v1.glb"; doc, blob = GP.read(lib)
        walk_ch = [(c["target"]["node"], c["target"]["path"]) for c in next(a for a in doc["animations"] if a["name"] == "walk")["channels"]]
        add = {}
        names = sorted({k.split("/")[1] for k in crowd if k.startswith(arch+"/")}, key=lambda n: (n.split("_")[-1], n))
        extra_names = [n for n in ["turn_90_in_place", "turn_180_in_place", "turn_90_walking", "turn_180_walking", "jog_start", "jog", "jog_stop",
                                   "crouch_walk", "idle_shift"] if arch == "adult-male"]
        for name in names+extra_names:
            d = np.load((work/"crowd" if name in names else work/"extras")/f"{arch}--{name}.npz")
            t, r = d["t"], d["r"]; F = len(t)
            add["mb:"+name] = dict(times=np.arange(F)/FPS, channels=[(n, p, r[:, n] if p == "rotation" else t[:, n]) for n, p in walk_ch])
            if name in names:
                rep = crowd[f"{arch}/{name}"]; tr = d["travel"][:, 2]
                old_tr = manifest[arch]["clips"][name].get("rootTravelMetres")
                segs.append(dict(kind="crowd", arch=arch, model=f"assets/res-{arch}.glb", lib=f"assets/cand-{arch}.glb",
                                 scale=json.loads((RES/f"{RESIDENT[arch]}.json").read_text())["placementScale"],
                                 old=name, new="mb:"+name, oldTravel=old_tr, newTravel=[round(float(v), 4) for v in tr],
                                 verdict="adopted" if rep["adopt"] else "kept", old_n=nums(rep["old"]), new_n=nums(rep["new"]),
                                 title=f"{arch} · {name}"))
            else:
                rep = extras[name]
                old = {"idle_shift": "idle", "jog": None, "crouch_walk": None}.get(name)
                segs.append(dict(kind="crowd", arch=arch, model=f"assets/res-{arch}.glb", lib=f"assets/cand-{arch}.glb",
                                 scale=json.loads((RES/f"{RESIDENT[arch]}.json").read_text())["placementScale"],
                                 old=old, new="mb:"+name, oldTravel=None, newTravel=None, worldNew=True,
                                 verdict="kept (replacing idle would stale every resident's envelopes)" if name == "idle_shift" else "no slot in the game: not wired",
                                 old_n=nums(extras.get("old_idle", {})) if old else None, new_n=nums(rep), title=f"{arch} · {name.replace('_', ' ')}"))
        out = stage/"assets"/f"cand-{arch}.glb"
        GP.repack(lib, out, {}, int16_rotations=True, add=add)
        res = stage/"assets"/f"res-{arch}.glb"
        if not res.exists():
            os.symlink(RES/f"{RESIDENT[arch]}.glb", res)
    for key in ["wp", "bp", "ep", "kp"]:
        lib = V2/f"{key}.glb"; doc, blob = GP.read(lib); sk = cr.Skeleton(pawn_sources(key)[0]); add = {}
        for cid in ["attack.jab", "attack.thrust", "defend.dodge-left", "defend.dodge-right", "defend.dodge-back", "hit.stagger-light", "hit.stagger-heavy"]:
            p = work/"pawn"/f"{key}--{cid}.pkl"
            if not p.exists():
                continue
            d = pickle.load(open(p, "rb")); F = len(d["local_t"]); old = next(a for a in doc["animations"] if a["name"] == cid); chans = []
            for ch in old["channels"]:
                node = ch["target"]["node"]; path = ch["target"]["path"]; j = sk.index.get(doc["nodes"][node]["name"])
                if j is None:
                    v = GP.accessor(doc, blob, old["samplers"][ch["sampler"]]["output"])[:1]; chans.append((node, path, np.repeat(v, F, 0)))
                else:
                    chans.append((node, path, d["local_r"][:, j] if path == "rotation" else d["local_t"][:, j] if path == "translation" else np.tile(sk.rest_s[j], (F, 1))))
            add["mb:"+cid] = dict(times=np.arange(F)/FPS, channels=chans)
            rep = pawn[f"{key}/{cid}"]
            verdict = "adopted (all four rigs pass)" if cid in adopted_pawn else ("kept: passes on this rig, not on all four" if rep["adopt"] else "kept")
            segs.append(dict(kind="pawn", arch=key, model=f"assets/pawn-{key}.glb", lib=f"assets/cand-{key}.glb", scale=1, old=cid, new="mb:"+cid,
                             verdict=verdict, old_n=nums(rep["old"], True), new_n=nums(rep["new"], True), title=f"{KINGDOM[key]} Pawn · {cid}"))
        GP.repack(lib, stage/"assets"/f"cand-{key}.glb", {}, int16_rotations=False, add=add)
        m = stage/"assets"/f"pawn-{key}.glb"
        if not m.exists():
            os.symlink(pawn_sources(key)[0], m)
    # Pawn: every clip once, the rigs taken in turn, and each adopted clip on all four rigs
    order = ["attack.jab", "attack.thrust", "defend.dodge-left", "defend.dodge-right", "defend.dodge-back", "hit.stagger-light", "hit.stagger-heavy"]
    keys = ["wp", "bp", "ep", "kp"]
    keep_pawn = {(keys[i % 4], c) for i, c in enumerate(order)} | {(k, c) for c in adopted_pawn for k in keys}
    segs = [s_ for s_ in segs if s_["kind"] != "pawn" or (s_["arch"], s_["old"]) in keep_pawn]
    (stage/"data.json").write_text(json.dumps(segs, indent=1))
    print(len(segs), "segments")


if __name__ == "__main__":
    main()
