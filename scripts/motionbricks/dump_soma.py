import sys, json, numpy as np
from pxr import Usd, UsdSkel, UsdGeom
st = Usd.Stage.Open(sys.argv[1])
print("mpu", UsdGeom.GetStageMetersPerUnit(st), "up", UsdGeom.GetStageUpAxis(st))
for p in st.Traverse():
    if p.IsA(UsdSkel.Skeleton):
        sk = UsdSkel.Skeleton(p); j = [str(x) for x in sk.GetJointsAttr().Get()]
        rest = np.array(sk.GetRestTransformsAttr().Get()); bind = np.array(sk.GetBindTransformsAttr().Get())
        print(p.GetPath(), len(j))
        out = dict(path=str(p.GetPath()), joints=j, rest=rest.tolist(), bind=bind.tolist(), mpu=UsdGeom.GetStageMetersPerUnit(st), up=str(UsdGeom.GetStageUpAxis(st)))
        json.dump(out, open(sys.argv[2], "w"))
        for n, r in zip(j, rest): print(n.split("/")[-1], np.round(r[3,:3],4))
