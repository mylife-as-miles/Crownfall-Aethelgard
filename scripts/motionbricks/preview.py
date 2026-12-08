"""Stick-figure contact sheets (side and front views) for quick review."""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import rig as R

BONES = [("Hips", "Spine02"), ("Spine02", "Spine01"), ("Spine01", "Spine"), ("Spine", "neck"), ("neck", "Head"),
         ("Spine", "LeftShoulder"), ("LeftShoulder", "LeftArm"), ("LeftArm", "LeftForeArm"), ("LeftForeArm", "LeftHand"),
         ("Spine", "RightShoulder"), ("RightShoulder", "RightArm"), ("RightArm", "RightForeArm"), ("RightForeArm", "RightHand"),
         ("Hips", "LeftUpLeg"), ("LeftUpLeg", "LeftLeg"), ("LeftLeg", "LeftFoot"), ("LeftFoot", "LeftToeBase"),
         ("Hips", "RightUpLeg"), ("RightUpLeg", "RightLeg"), ("RightLeg", "RightFoot"), ("RightFoot", "RightToeBase")]


def sheet(rows, path, n=10, title=""):
    """rows: list of (label, Motion, travel or None)."""
    fig, axes = plt.subplots(len(rows)*2, 1, figsize=(n*1.3, 2.6*len(rows)*2))
    axes = np.atleast_1d(axes)
    for ri, (label, m, travel) in enumerate(rows):
        frames = np.linspace(0, m.frames-1, n).round().astype(int)
        for vi, (ax_i, horiz, name) in enumerate(((0, 2, "side"), (1, 0, "front"))):
            ax = axes[ri*2+vi]; ax.set_aspect("equal"); ax.set_title(f"{label} ({name})", fontsize=8); ax.axhline(0, color="k", lw=.5)
            for k, f in enumerate(frames):
                off = k*1.0
                for a, b in BONES:
                    pa = m.pos(a)[f].copy(); pb = m.pos(b)[f].copy()
                    if travel is not None:
                        pa += travel[f]; pb += travel[f]
                    col = "tab:blue" if "Left" in a+b else ("tab:red" if "Right" in a+b else "k")
                    if horiz == 2:
                        ax.plot([pa[2]+off-(travel[f][2] if travel is not None else 0), pb[2]+off-(travel[f][2] if travel is not None else 0)], [pa[1], pb[1]], color=col, lw=1)
                    else:
                        ax.plot([pa[0]+off, pb[0]+off], [pa[1], pb[1]], color=col, lw=1)
                ax.text(off, -.12, str(f), fontsize=6)
            ax.set_ylim(-.2, 2.0); ax.set_xlim(-.6, n+.2); ax.axis("off")
    fig.suptitle(title, fontsize=9); fig.tight_layout(); fig.savefig(path, dpi=70); plt.close(fig)
