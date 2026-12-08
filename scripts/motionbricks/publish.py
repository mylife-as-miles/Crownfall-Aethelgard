"""Bake the adopted MotionBricks clips into the published libraries, in their existing formats.

  crowd: crowd-v1/clips/crowd-clips-<archetype>-v1.glb (+ manifest.json, provenance.json, SOURCES.md)
  pawn:  web/src/assets/chess/combat-v2/<key>.glb (+ <key>.json, provenance.json)

Only clips whose comparison report says `adopt` are written; every other clip is copied as stored.
"""
import datetime
import hashlib
import json
import math
import pickle
import sys
from pathlib import Path

import numpy as np

import rig as R
import combat_retarget as cr
import glbpatch as GP

FPS = 30
DATE = "2026-11-22"
TOOL = dict(
    name="NVIDIA MotionBricks", model="MotionBricks-SOMA-RP-v1 (ONNX, mmm_v6_soma_fp32.onnx, software v0.2.0)",
    code="https://github.com/NVlabs/motionbricks (Apache-2.0)", weights="https://huggingface.co/nvidia/MotionBricks",
    agreement="NVIDIA Open Model Agreement", agreementUrl="https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-agreement/",
    notice="Licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement.",
    runtime="onnxruntime CPUExecutionProvider, run locally and offline at build time; nothing runs at play time and the model is not shipped",
    trainingData="Bones RigPlay 1 (RP1), per NVIDIA's model card; the training corpus is not distributed with the model",
    excluded="No NVIDIA sample motion (assets/motions, NVIDIA Sample Data Evaluation License) is used as a seed, target or source.",
    date=DATE)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def clip_bytes(doc, anim):
    used = set()
    for s in anim["samplers"]:
        used.add(s["input"]); used.add(s["output"])
    return sum(doc["accessors"][i]["count"]*GP.WIDTH[doc["accessors"][i]["type"]]*4 for i in used)


def round4(v):
    return [round(float(x), 4) for x in v]


def quality(rep):
    q = {k: rep[k] for k in ("maxSlideCm", "meanContactSpeedCmS", "hoverCm", "penetrationCm", "hyperextendedFrames", "maxSpeedJumpDegS")}
    q["minSoleCm"] = round(-rep["penetrationCm"], 2)
    q["jointJumps"] = {"at": rep["jumpAt"], "maxSpeedJumpDegS": rep["maxSpeedJumpDegS"], "seamJoint": None, "seamSpeedJumpDegS": None}
    q["method"] = ("skeleton foot points (ankle and toe joints) against the hub pose's standing heights, travel applied; minSoleCm here is "
                   "minus the deepest foot point below its standing height, not the skinned-sole measure of the 100STYLE build")
    return q


def publish_crowd(clips_dir, work, report):
    clips_dir = Path(clips_dir); manifest = json.loads((clips_dir/"manifest.json").read_text())
    prov = json.loads((clips_dir/"provenance.json").read_text())
    done = {}
    for arch, lib in manifest["libraries"].items():
        adopted = [k.split("/", 1)[1] for k, v in report.items() if k.startswith(arch+"/") and v["adopt"]]
        if not adopted:
            continue
        path = clips_dir/lib["file"]; doc, blob = GP.read(path)
        names = [n["name"] for n in doc["nodes"]]
        replace = {}
        for name in adopted:
            d = np.load(work/f"{arch}--{name}.npz"); t, r, travel = d["t"], d["r"], d["travel"]
            F = len(t); times = np.arange(F)/FPS
            old = next(a for a in doc["animations"] if a["name"] == name)
            chans = []
            for ch in old["channels"]:
                node = ch["target"]["node"]; p = ch["target"]["path"]
                chans.append((node, p, r[:, node] if p == "rotation" else t[:, node]))
            replace[name] = dict(times=times, channels=chans)
            rep = report[f"{arch}/{name}"]
            entry = lib["clips"][name]
            entry.update(frames=F, seconds=round((F-1)/FPS, 4), quality=quality(rep["new"]),
                         rootTravelMetres=round4(travel[:, 2]))
            entry["source"] = ("NVIDIA MotionBricks between the archetype's own hub pose (idle frame 0) and its own "
                               f"{name.rsplit('_', 1)[0]} frames (both 100STYLE-derived), retargeted back, joins made exact, feet locked")
            entry["motionbricks"] = dict(notice=TOOL["notice"], date=DATE, recipe=rep["recipe"], joinFrame=rep["joinFrame"],
                                         seed=("hub (idle frame 0) and the walk variant's frames of this library, retargeted onto SOMA; "
                                               "no NVIDIA sample data"),
                                         compared=dict(old=rep["old"], new=rep["new"], better=rep["better"]))
            prov["clipSources"][arch][name] = ("NVIDIA MotionBricks (MotionBricks-SOMA-RP-v1, NVIDIA Open Model Agreement) between the "
                                               "archetype's hub and its 100STYLE-derived walk; seeds from this library only")
        tmp = path.with_suffix(".tmp.glb")
        GP.repack(path, tmp, replace, int16_rotations=True, generator=doc["asset"].get("generator"))
        tmp.replace(path)
        data = path.read_bytes(); doc2, _ = GP.read(path)
        for a in doc2["animations"]:
            if a["name"] in lib["clips"]:
                lib["clips"][a["name"]]["bytes"] = clip_bytes(doc2, a)
        lib["bytes"] = len(data); lib["sha256"] = sha(data)
        for f in prov["files"]:
            if f["path"] == lib["file"]:
                f["bytes"] = len(data); f["sha256"] = sha(data)
        done[arch] = adopted
    manifest["totalBytes"] = sum(l["bytes"] for l in manifest["libraries"].values())
    prov["sources"]["motionbricks"] = dict(TOOL, use=("walk-variant start and stop transitions regenerated between each archetype's own hub "
                                                      "and walk frames, adopted only where they measured as good as or better than the "
                                                      "published clip (docs/MOTIONBRICKS_INTAKE.md)"),
                                           clips={a: v for a, v in done.items()})
    # the publisher's own layout: indent 1, sorted keys, no trailing newline
    (clips_dir/"manifest.json").write_text(json.dumps(manifest, indent=1, sort_keys=True))
    (clips_dir/"provenance.json").write_text(json.dumps(prov, indent=1, sort_keys=True))
    return done


def nozero(v):
    """No negative zeros (JSON round-trips them as -0, and the sidecar must equal the embedded extras)."""
    if isinstance(v, (list, tuple)):
        return [nozero(x) for x in v]
    if isinstance(v, dict):
        return {k: nozero(x) for k, x in v.items()}
    if isinstance(v, float) and v == 0:
        return 0.0
    return v


def pawn_metadata(key, spec, pose, info, markers, squares, rep):
    hips = info["hips"]; travel = (hips-hips[0])[:, [0, 2]]*squares
    peak = int(np.argmax(np.linalg.norm(travel, axis=1)))
    record = dict(
        id=spec["id"], version="crownfall-pawn-combat-2", archetype=key, tags=spec["tags"], fps=FPS, duration=(pose.frames-1)/FPS,
        markers=[dict(name=n, frame=f, time=f/FPS) for n, f in markers], loop=False,
        source=dict(pack="motionbricks", file="motionbricks/mmm_v6_soma_fp32.onnx", clip=spec["id"], seconds=[0.0, round((pose.frames-1)/FPS, 4)],
                    mirrored=False, yawDegrees=0.0, spinDegrees=0.0, seed="this rig's own ready.guard frames, moved by the clip's travel",
                    recipe=rep["recipe"], notice=TOOL["notice"]),
        rootTravel=dict(units="squares", axes=["side(+left)", "along(+forward)"], net=[round(float(v), 4) for v in travel[-1]],
                        peak=[round(float(v), 4) for v in travel[peak]], peakFrame=peak,
                        track=[[round(float(x), 4), round(float(z), 4)] for x, z in travel]),
    )
    if "land" in info:
        record["land"] = dict(frame=int(info["land"]["frame"]), pelvisHeight=round(float(info["land"]["pelvisHeight"]), 4),
                              torsoHeight=round(float(info["land"]["torsoHeight"]), 4))
    if spec.get("derived"):
        record["derived"] = spec["derived"]
    elif spec.get("spin"):
        record["derived"] = ("the MotionBricks stagger and the backward fall with a whole-body quarter turn eased in over the first 8 frames: "
                             f"spins and falls to the fighter's {'left' if spec['spin'] < 0 else 'right'}")
    record["footLockResidualMetres"] = round(max(info.get("footResidual", {"": 0.}).values()), 4)
    def clean(v):
        if isinstance(v, (list, tuple)):
            return [clean(x) for x in v]
        if isinstance(v, dict):
            return {k: clean(x) for k, x in v.items()}
        if isinstance(v, float):
            v = round(v, 4); return 0.0 if v == 0 else v
        return v
    keep = {k: record[k] for k in ("fps", "duration", "markers")}
    record = clean(record); record.update(keep)
    return record


def publish_pawn(lib_dir, work, report, clip_ids, overlay_sha):
    lib_dir = Path(lib_dir); prov_path = lib_dir/"provenance.json"; prov = json.loads(prov_path.read_text())
    prov["generated"] = dict(motionbricks=dict(TOOL, use=("Pawn clips regenerated from each rig's own poses (ready.guard; for the staggered falls the rig's own hit pose "
                                                          "and its own death.backward) and adopted on all four rigs: the left dodge where every rig measured as good "
                                                          "or better; the right and back dodges and the staggered falls where they plainly looked better and were not "
                                                          "worse on a hard fault (docs/MOTIONBRICKS_INTAKE.md, docs/play/COMBAT_LIBRARY_V2.md)"),
                                               clips=clip_ids, overlay="scripts/motionbricks/publish.py", overlaySha256=overlay_sha))
    prov_path.write_text(json.dumps(prov, indent=2)+"\n")
    for key in ("wp", "bp", "ep", "kp"):
        man_path = lib_dir/f"{key}.json"; man = json.loads(man_path.read_text())
        path = lib_dir/f"{key}.glb"; doc, blob = GP.read(path)
        sockets = json.loads((R.WT/"web/src/assets/chess/combat-v1/prop-sockets-kingdoms.json").read_text())["archetypes"][key]
        rigged = cr.Skeleton(R.WT/"main game/public/models/solforiz/p-rigged.glb") if False else None
        replace = {}
        for cid in clip_ids:
            d = pickle.load(open(work/f"{key}--{cid}.pkl", "rb")); rep = report[f"{key}/{cid}"]
            from pawn_batch import SPECS
            spec = SPECS[cid]
            class P_:  # minimal pose view for the metadata
                pass
            pv = P_(); pv.frames = len(d["local_t"])
            meta = pawn_metadata(key, spec, pv, d["info"], d["markers"], sockets["normalizationScale"], rep)
            meta["motionbricks"] = nozero(dict(compared=dict(old=rep["old"], new=rep["new"], better=rep["better"]), date=DATE))
            # channels: every node the stored clip keys, from the baked pose (by node name); unkeyed nodes keep their value
            from pawn_gen import pawn_sources
            sk = cr.Skeleton(pawn_sources(key)[0])
            old = next(a for a in doc["animations"] if a["name"] == cid)
            F = pv.frames; times = np.arange(F)/FPS; chans = []
            for ch in old["channels"]:
                node = ch["target"]["node"]; p = ch["target"]["path"]; nm = doc["nodes"][node]["name"]; j = sk.index.get(nm)
                if j is None:
                    v = GP.accessor(doc, blob, old["samplers"][ch["sampler"]]["output"])[:1]
                    chans.append((node, p, np.repeat(v, F, 0)))
                elif p == "rotation":
                    chans.append((node, p, d["local_r"][:, j]))
                elif p == "translation":
                    chans.append((node, p, d["local_t"][:, j]))
                else:
                    chans.append((node, p, np.tile(sk.rest_s[j], (F, 1))))
            replace[cid] = dict(times=times, channels=chans, extras={"crownfall": meta})
            man["clips"] = [meta if c["id"] == cid else c for c in man["clips"]]
        tmp = path.with_suffix(".tmp.glb")
        GP.repack(path, tmp, replace, int16_rotations=False, generator=doc["asset"].get("generator"))
        tmp.replace(path)
        data = path.read_bytes()
        man["bytes"] = len(data); man["sha256"] = sha(data); man["provenanceSha256"] = sha(prov_path.read_bytes())
        man["overlay"] = dict(generator="scripts/motionbricks/publish.py", generatorSha256=overlay_sha, clips=clip_ids,
                              note="clips regenerated with NVIDIA MotionBricks over the v2 bake; the bake's generatorSha256 still covers every other clip")
        man_path.write_text(json.dumps(man, indent=2)+"\n")


def main():
    work = Path(sys.argv[1]); what = sys.argv[2]
    if what == "crowd":
        report = json.loads((work/"crowd"/"crowd-report.json").read_text())
        print(publish_crowd(sys.argv[3], work/"crowd", report))
    elif what == "pawn":
        report = json.loads((work/"pawn"/"pawn-report.json").read_text())
        ids = sys.argv[4].split(",")
        overlay = hashlib.sha256(b"".join((Path(__file__).parent/n).read_bytes() for n in OVERLAY_FILES)).hexdigest()
        publish_pawn(sys.argv[3], work/"pawn", report, ids, overlay)
        print("pawn", ids)


OVERLAY_FILES = ("mb.py", "rig.py", "gen.py", "metrics.py", "pawn_gen.py", "pawn_batch.py", "glbpatch.py", "publish.py")

if __name__ == "__main__":
    main()
