"""MotionBricks SOMA on CPU: a numpy port of the SOMA engine's encode/decode
(motionbricks/model/soma/kernels.py, engine.py) around the ONNX model on
onnxruntime's CPUExecutionProvider. No TensorRT, CUDA, Warp or torch.

The encode, decode and endpoint correction follow NVlabs/motionbricks (Apache-2.0,
Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES; licenses/motionbricks-LICENSE.txt).
The model itself: Licensed by NVIDIA Corporation under the NVIDIA Open Model Agreement.

Space: SOMA model space, Y up, metres. Rotations are 3x3 matrices (column vectors).
"""
import json
import time
from pathlib import Path

import numpy as np

import os
REPO = Path(__file__).resolve().parents[2]
# MOTIONBRICKS_HOME holds soma_n1.json and mmm_v6_soma_fp32.onnx from NVlabs/motionbricks
# (motionbricks/assets/onnx/soma, Git LFS) and soma_skel.json written by dump_soma.py from
# motionbricks/assets/human/soma_base_skel_minimal_no_root.usd. None of it is committed.
HOME = Path(os.environ.get("MOTIONBRICKS_HOME", REPO/"PRIVATE/motionbricks"))
FPS = 30.0
PPT = 4                # poses per token
BOUNDARY = PPT - 1
MODEL_JOINTS = json.loads((HOME/"soma_n1.json").read_text())["joint_names"]
CONTACT_JOINTS = ("LeftFoot", "LeftToeBase", "RightFoot", "RightToeBase")


def axis_angle(axis, angle):
    axis = np.asarray(axis, float); axis = axis/np.linalg.norm(axis)
    x, y, z = axis; c, s = np.cos(angle), np.sin(angle); C = 1-c
    return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, c+y*y*C, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, c+z*z*C]])


def rot6d_to_mat(x_raw, y_raw):
    x = x_raw/np.maximum(np.linalg.norm(x_raw, axis=-1, keepdims=True), 1e-9)
    z = np.cross(x, y_raw); z = z/np.maximum(np.linalg.norm(z, axis=-1, keepdims=True), 1e-9)
    y = np.cross(z, x)
    return np.stack([x, y, z], -1)


def heading_from_hips(right, left):
    across = np.array([right[0]-left[0], 0., right[2]-left[2]]); n = np.linalg.norm(across)
    if n <= 1e-6:
        return 0.
    across /= n; fwd = np.cross([0., 1., 0.], across)
    return float(np.arctan2(fwd[0], fwd[2]))


def slerp_mat(R, t):
    """Fraction t of rotation R (axis-angle scaling)."""
    from scipy.spatial.transform import Rotation
    rv = Rotation.from_matrix(R).as_rotvec()
    return Rotation.from_rotvec(rv*np.asarray(t)[..., None] if np.ndim(t) else rv*t).as_matrix()


class Soma:
    """The 77-joint SOMA skeleton of soma_base_skel_minimal_no_root.usd (dumped to JSON)."""

    def __init__(self, path=HOME/"soma_skel.json"):
        d = json.loads(Path(path).read_text())
        paths = d["joints"]; self.names = [p.split("/")[-1] for p in paths]
        idx = {p: i for i, p in enumerate(paths)}
        self.parents = [idx[p.rsplit("/", 1)[0]] if "/" in p else -1 for p in paths]
        rest = np.array(d["rest"], float).transpose(0, 2, 1)       # USD row-vector -> column-vector
        self.rest_t = rest[:, :3, 3]*d["mpu"]; self.rest_R = rest[:, :3, :3]
        self.J = len(self.names); self.index = {n: i for i, n in enumerate(self.names)}
        self.model_to_pose = [self.index[n] for n in MODEL_JOINTS]
        p2m = np.full(self.J, -1)
        for m, j in enumerate(self.model_to_pose):
            par = self.parents[j]
            if par == -1 or p2m[par] >= 0:
                p2m[j] = m
        self.pose_to_model = p2m
        self.rest_world_R, self.rest_world_p = self.fk(self.rest_R[None], self.rest_t[0][None])
        self.rest_world_R = self.rest_world_R[0]; self.rest_world_p = self.rest_world_p[0]

    def fk(self, local_R, hips_p):
        """local_R [F,J,3,3], hips_p [F,3] (the Hips local translation) -> world R [F,J,3,3], p [F,J,3]."""
        F = local_R.shape[0]; wR = np.empty_like(local_R); wp = np.empty((F, self.J, 3))
        for j in range(self.J):
            par = self.parents[j]
            if par < 0:
                wR[:, j] = local_R[:, j]; wp[:, j] = hips_p
            else:
                wR[:, j] = wR[:, par] @ local_R[:, j]
                wp[:, j] = wp[:, par]+np.einsum("fij,j->fi", wR[:, par], self.rest_t[j])
        return wR, wp

    def local_from_world(self, wR):
        lR = np.empty_like(wR)
        for j in range(self.J):
            par = self.parents[j]
            lR[:, j] = wR[:, j] if par < 0 else np.swapaxes(wR[:, par], -1, -2) @ wR[:, j]
        return lR


class Pose:
    """Motion on the SOMA skeleton: local rotations [F,J,3,3] and hips position [F,3]."""

    def __init__(self, local_R, hips_p, contacts=None):
        self.R = np.asarray(local_R, float); self.p = np.asarray(hips_p, float); self.contacts = contacts

    @property
    def frames(self):
        return len(self.p)

    def __getitem__(self, s):
        return Pose(self.R[s], self.p[s], None if self.contacts is None else self.contacts[s])

    @staticmethod
    def cat(items):
        cs = [i.contacts for i in items]
        return Pose(np.concatenate([i.R for i in items]), np.concatenate([i.p for i in items]),
                    None if any(c is None for c in cs) else np.concatenate(cs))

    def placed(self, yaw=0., offset=(0., 0., 0.)):
        """Turn the whole motion about +Y through the world origin, then move it."""
        A = axis_angle([0, 1, 0], yaw); R = self.R.copy()
        R[:, 0] = A[None] @ R[:, 0]
        return Pose(R, self.p @ A.T+np.asarray(offset, float), self.contacts)


class Engine:
    def __init__(self, onnx=HOME/"mmm_v6_soma_fp32.onnx", threads=4):
        import onnxruntime as ort
        so = ort.SessionOptions(); so.intra_op_num_threads = threads
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        t = time.time()
        self.session = ort.InferenceSession(str(onnx), so, providers=["CPUExecutionProvider"])
        self.load_seconds = time.time()-t
        self.sk = Soma(); self.timings = []
        self.rl = self.sk.index["RightLeg"]; self.ll = self.sk.index["LeftLeg"]

    # ------------------------------------------------------------- encoding
    def _encode(self, wR, wp, heading=(1., 0.)):
        """wR [8,J,3,3], wp [8,J,3] world poses (4 context, 4 target) -> tensors and alignment."""
        last = PPT-1
        hips = wp[last, 0]; cur = heading_from_hips(wp[last, self.rl], wp[last, self.ll])
        desired = np.arctan2(heading[0], heading[1])
        aq = axis_angle([0, 1, 0], cur-desired); ap = np.array([hips[0], 0., hips[2]])
        aqi = aq.T
        P = (wp-ap) @ aqi.T                                  # aligned positions
        Rr = aqi[None, None] @ wR
        g = np.zeros((8, 5), np.float32); l = np.zeros((8, 4), np.float32); lp = np.zeros((8, 267), np.float32)
        for f in range(8):
            nf = f if f == last else min(f+1, 7)
            ch, nh = P[f, 0], P[nf, 0]
            hc = heading_from_hips(P[f, self.rl], P[f, self.ll]); hn = heading_from_hips(P[nf, self.rl], P[nf, self.ll])
            dh = np.arctan2(np.sin(hn-hc), np.cos(hn-hc))
            g[f] = [ch[0], ch[1], ch[2], np.cos(hc), np.sin(hc)]
            l[f] = [dh*FPS, (nh[0]-ch[0])*FPS, (nh[2]-ch[2])*FPS, ch[1]]
            root = np.array([ch[0], 0., ch[2]])
            for m, j in enumerate(self.sk.model_to_pose):
                if m > 0:
                    lp[f, (m-1)*3:(m-1)*3+3] = P[f, j]-root
                o = 29*3+m*6
                lp[f, o:o+3] = Rr[f, j][:, 0]; lp[f, o+3:o+6] = Rr[f, j][:, 1]
        return g, l, lp, (aq, ap)

    def run(self, context, target, num_targets=1, tokens=range(8, 15), target_pose_mask=True, root_mask=True,
            local_root_mask=True, correct=True, heading=(1., 0.)):
        """context: Pose of 4 frames; target: Pose of 1..4 frames (padded with its last). Returns Pose of the
        generated frames (boundary frames removed, endpoint-corrected like the engine) and the raw output."""
        sk = self.sk
        tgt = target if target.frames == 4 else Pose.cat([target]+[target[-1:]]*(4-target.frames))
        both = Pose.cat([context, tgt])
        wR, wp = sk.fk(both.R, both.p)
        g, l, lp, (aq, ap) = self._encode(wR, wp, heading)
        idx = np.arange(8); given = (idx < PPT+num_targets).astype(np.int32)
        hg = given.copy(); hl = given.copy(); hp = given.copy()
        hl[[PPT-1, PPT+num_targets-1]] = 0
        tslots = idx >= PPT
        if not target_pose_mask:
            hp[tslots] = 0
        if not root_mask:
            hg[tslots] = 0
        if not local_root_mask:
            hl[tslots] = 0
        allowed = np.zeros(11, np.int32)
        for t in tokens:
            allowed[t-6] = 1
        feeds = dict(global_root_values=g[None], local_root_values=l[None], local_poses=lp[None],
                     has_global_root_values=hg[None], has_local_root_values=hl[None], has_local_poses=hp[None],
                     allowed_pred_num_tokens=allowed[None])
        t0 = time.time()
        out, ntok = self.session.run(None, feeds)
        self.timings.append(time.time()-t0)
        n = int(ntok[0]); raw = out[0, :n*PPT]
        frames = raw[BOUNDARY:n*PPT-BOUNDARY]
        F = len(frames)
        ro = 5+29*3
        gR = np.stack([rot6d_to_mat(frames[:, ro+m*6:ro+m*6+3], frames[:, ro+m*6+3:ro+m*6+6]) for m in range(30)], 1)  # [F,30,3,3]
        hipsR = aq[None] @ gR[:, 0]; hipsP = frames[:, :3] @ aq.T+ap
        local = np.tile(sk.rest_R, (F, 1, 1, 1))
        local[:, 0] = hipsR
        for j in range(1, sk.J):
            m = sk.pose_to_model[j]
            if m < 0:
                continue
            pm = sk.pose_to_model[sk.parents[j]]
            local[:, j] = np.swapaxes(gR[:, pm], -1, -2) @ gR[:, m]
        contacts = np.clip(frames[:, -4:], 0, 1)
        res = Pose(local, hipsP, contacts)
        if correct and F >= 2:
            res = self._correct(res, context[-1:], tgt[:1], fix_end=bool(hp[PPT]) or bool(hg[PPT]))
        return res, dict(tokens=n, raw=raw, align=(aq, ap))

    def _correct(self, res, last_ctx, first_tgt, fix_end=True):
        from scipy.spatial.transform import Rotation, Slerp
        F = res.frames; w = np.arange(F)/(F-1)
        R = res.R.copy(); p = res.p.copy()
        def delta(a, b):
            return np.swapaxes(a, -1, -2) @ b
        ds = delta(res.R[0], last_ctx.R[0]); de = delta(res.R[-1], first_tgt.R[0])
        dps = last_ctx.p[0]-res.p[0]; dpe = first_tgt.p[0]-res.p[-1]
        for f in range(F):
            ws, we = 1-w[f], (w[f] if fix_end else 0.)
            rs = Rotation.from_matrix(ds).as_rotvec()*ws; re = Rotation.from_matrix(de).as_rotvec()*we
            R[f] = R[f] @ Rotation.from_rotvec(rs).as_matrix()
            if fix_end:
                R[f] = R[f] @ Rotation.from_rotvec(re).as_matrix()
            p[f] = p[f]+dps*ws+dpe*we
        # non-model joints keep the reference pose
        for j in range(self.sk.J):
            if self.sk.pose_to_model[j] < 0:
                R[:, j] = self.sk.rest_R[j]
        return Pose(R, p, res.contacts)
