"""Pawn duel clips: MotionBricks between poses from our own combat-v2 Pawn clips, retargeted back with the v2 bake's
own retarget (combat_retarget.retarget: bone map, pelvis path, planted-foot IK), prop re-seating and markers.

Seeds: the Pawn's own `ready.guard` frames and key poses of its own v2 clips, retargeted onto SOMA. No NVIDIA
sample data.
"""
import json
import os
import sys
import time
from pathlib import Path

import numpy as np

import rig as R
import combat_retarget as cr
import gen as G
import mb
import metrics as M

FPS = 30
WT = R.WT
LIB = Path(os.environ.get("COMBAT_V2_SOURCE", WT/"web/src/assets/chess/combat-v2"))  # the library before this intake
PUB = WT/"main game/public"
AW = Path(os.environ.get("PAWN_SOURCES", WT/"PRIVATE/pawn-sources"))  # the Rork-hosted wp rig, as in scripts/chess/README.md


def pawn_sources(key):
    m = json.loads((LIB/f"{key}.json").read_text()); rows = {s["role"]: s for s in m["sources"]}
    def local(row):
        url = row["url"]
        p = AW/f"{key}-{row['role']}.glb" if url.startswith("https://") else PUB/url.lstrip("/")
        import hashlib
        if hashlib.sha256(p.read_bytes()).hexdigest() != row["sha256"]:
            raise ValueError(f"{p} does not match the pinned {row['role']} rig")
        return p
    return local(rows["rigged"]), local(rows["idle"])


class SomaSource:
    """A SOMA clip as a combat_retarget source rig (T-pose reference, canonical names mapped to SOMA joints)."""

    def __init__(self, soma_rig, pose):
        self.family = "soma"; self.map = R.MAPS["soma"]; sk = R.SomaSkel(soma_rig.skel.soma)
        m = R.soma_motion(soma_rig, pose); self.motion = m
        sk.animations = {"clip": None}
        sk.duration = lambda name: (m.frames-1)/FPS
        def sample(name, times):
            if name is None:
                return cr.Skeleton.sample(sk, None, times)
            idx = np.clip(np.round(np.asarray(times)*FPS).astype(int), 0, m.frames-1)
            return m.t[idx], m.r[idx], m.s[idx]
        sk.sample = sample
        self.skel = sk
        self.rest_world = sk.fk(*cr.Skeleton.sample(sk, None, [0]))[0]
        self.rest_pos = {t: self.rest_world[sk.index[s], :3, 3] for t, s in self.map.items()}
        self.rest_rot = {t: cr.world_rot(self.rest_world[sk.index[s]][None])[0] for t, s in self.map.items()}


class Pawn:
    def __init__(self, key, engine, soma):
        self.key = key; self.e = engine; self.soma = soma
        rigged, idle = pawn_sources(key)
        sockets = json.loads((WT/"web/src/assets/chess/combat-v1/prop-sockets-kingdoms.json").read_text())["archetypes"][key]
        self.pawn = cr.PawnRig(key, rigged, idle, sockets)
        self.lib = R.glb_rig("pawn", LIB/f"{key}.glb")
        self.manifest = json.loads((LIB/f"{key}.json").read_text())
        self.meta = {c["id"]: c for c in self.manifest["clips"]}
        self.guard = R.clip_motion(self.lib, "ready.guard")
        M.set_standing(self.lib, self.guard)
        self.soma_guard, self.lift = G.to_soma(self.guard, soma)
        self.k = soma.leg/self.lib.leg
        self.squares = sockets["normalizationScale"]

    def old(self, cid):
        return R.clip_motion(self.lib, cid)

    def soma_of(self, cid, frames=None):
        m = R.clip_motion(self.lib, cid)
        if frames is not None:
            m = R.Motion(self.lib, m.t[frames], m.r[frames], m.s[frames])
        p, _ = G.to_soma(m, self.soma, self.lift)
        return p

    def ctx_guard(self, at=0):
        F = self.soma_guard.frames-1
        return self.soma_guard[[(at+i) % F for i in range(4)]]

    def shifted(self, pose, side=0., along=0.):
        """Move a SOMA pose by squares (side +left = +X, along +forward = +Z) of this rig."""
        return G.with_travel(pose, dz=np.full(pose.frames, along/self.squares*self.k), dx=np.full(pose.frames, side/self.squares*self.k))

    def bake(self, soma_pose, spec):
        """SOMA motion -> Pawn with the v2 retarget, props and markers (as build_combat_library_v2.retarget_clip)."""
        src = SomaSource(self.soma, soma_pose)
        options = dict(mirror=spec.get("mirror", False), redirect=0., treadmill=spec.get("treadmill", False), anchor=spec.get("anchor", False), spin=spec.get("spin", 0.))
        pose, info = cr.retarget(self.pawn, src, "clip", **options)
        prop_spec = dict(spec); shield = spec.get("shield", "carry")
        prop_spec["shield"] = {"front-fade": "front"}.get(shield, shield)
        cr.apply_props(pose, prop_spec, info)
        markers = cr.derive_markers(pose, spec, info)
        return pose, info, markers

    def as_motion(self, pose):
        """combat_retarget Pose (rigged GLB node order) -> Motion on the library skeleton (same node names)."""
        sk = self.pawn.skel; lk = self.lib.skel
        t = np.tile(lk.rest_t, (pose.frames, 1, 1)); r = np.tile(lk.rest_r, (pose.frames, 1, 1))
        for i, n in enumerate(lk.names):
            j = sk.index.get(n)
            if j is not None:
                t[:, i] = pose.local_t[:, j]; r[:, i] = pose.local_r[:, j]
        return R.Motion(self.lib, t, r)
