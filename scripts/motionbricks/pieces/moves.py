"""Board moves for every rigged chess figure: MotionBricks between the figure's own stance (idle frame 0) and its own
walk, retargeted back onto the figure's rig. Seeds come only from the figure's own clips."""
from common import *
import gen as G, mb, metrics as M
from audit_march import stance_speed, cycle

FPS = 30
# Footfalls a second each rank marches at on the board (the walk clip is retimed to it).
CADENCE = dict(p=2.5, n=2.6, b=2.3, r=2.0, q=2.0, k=1.8)


class Figure:
    def __init__(self, fig, engine, soma):
        self.fig = fig; self.kind = fig[1]; self.e = engine; self.soma = soma
        self.rig = rig_of(fig)
        self.idle = clip(self.rig, fig, 'idle')
        self.walk_src = clip(self.rig, fig, 'walk')
        # The match pins the pelvis's x and z to the rig's rest for the stance and the march (PieceView.holdRoot):
        # the clips are seeded and joined on the poses the figure really shows.
        hid = self.rig.id('Hips'); rest = self.rig.skel.rest_t[hid]
        for m_ in (self.idle, self.walk_src):
            m_.t[:, hid, 0] = rest[0]; m_.t[:, hid, 2] = rest[2]; m_.dirty()
        self.cycle = cycle(self.walk_src)
        self.ts = CADENCE[self.kind]*self.cycle/2           # walk clip time scale on the board
        self.v = stance_speed(self.walk_src)*self.ts         # planted-foot speed at that scale, rig m/s
        # one walk cycle resampled at the board rate, 30 fps (frame i is walk clip time i*ts/30)
        n = int(round(self.cycle/self.ts*FPS))
        self.wn = n
        sk = self.walk_src
        times = (np.arange(n+1)*self.ts/FPS) % self.cycle
        idx = times*FPS; lo = np.floor(idx).astype(int); fr = idx-lo; hi = np.minimum(lo+1, sk.frames-1)
        r = np.stack([cr.qslerp_batch(sk.r[lo[i]], sk.r[hi[i]], fr[i]) if hasattr(cr, 'qslerp_batch') else
                      np.array([cr.qslerp(sk.r[lo[i], j], sk.r[hi[i], j], fr[i]) for j in range(sk.r.shape[1])]) for i in range(n+1)])
        t = sk.t[lo]*(1-fr[:, None, None])+sk.t[hi]*fr[:, None, None]
        self.walk = R.Motion(self.rig, t, r)
        self.hub = R.Motion(self.rig, self.idle.t[:1], self.idle.r[:1])
        M.set_standing(self.rig, self.hub)
        self.soma_hub, self.lift = G.to_soma(self.hub, soma)
        self.soma_walk, _ = G.to_soma(self.walk, soma, self.lift)
        self.k = soma.leg/self.rig.leg
        self.height = height(self.rig)
        self.scale = PIECE_HEIGHT[self.kind]/self.height     # rig metres -> board units

    def walk_window(self, frame, z0, yaw=0.):
        F = self.wn
        idx = [(frame+i) % F for i in range(4)]
        w = self.soma_walk[idx]
        dz = z0+np.arange(4)*self.v*self.k/FPS
        w = G.with_travel(w, dz=dz-w.p[0, 2])
        return w

    # ---- the three motions
    def gen_start(self, dist, tokens, frame):
        hub4 = mb.Pose.cat([self.soma_hub]*4)
        return self.e.run(hub4, self.walk_window(frame, dist*self.k), num_targets=4, tokens=tokens)

    def gen_stop(self, dist, tokens, frame):
        F = self.wn
        idx = [(frame-4+i) % F for i in range(4)]
        w = self.soma_walk[idx]; dz = (np.arange(4)-3)*self.v*self.k/FPS-dist*self.k
        ctx = G.with_travel(w, dz=dz-w.p[3, 2]+w.p[3, 2]-w.p[3, 2]); ctx = G.with_travel(w, dz=dz)
        return self.e.run(ctx, self.soma_hub, num_targets=1, tokens=tokens)

    def gen_step(self, dist, tokens):
        """A single short move: from the stance to the stance `dist` rig metres ahead."""
        hub4 = mb.Pose.cat([self.soma_hub]*4)
        tgt = G.with_travel(self.soma_hub, dz=np.full(1, dist*self.k))
        return self.e.run(hub4, tgt, num_targets=1, tokens=tokens)

    def gen_turn(self, angle, tokens, step=0.):
        hub4 = mb.Pose.cat([self.soma_hub]*4)
        A = mb.axis_angle([0, 1, 0], np.radians(angle)); c = self.soma_hub.p[0]*np.array([1, 0, 1])
        tgt = self.soma_hub.placed(yaw=np.radians(angle), offset=tuple(c-A@c))
        return self.e.run(hub4, tgt, num_targets=1, tokens=tokens)

    def finish(self, kind, out, frame=0, yaw=0.):
        """SOMA output -> clip on this rig: in place plus a floor travel track; joins exact; feet locked."""
        m = G.from_soma(out, self.soma, self.rig, self.k)
        hid = self.rig.id('Hips'); F = m.frames
        hw = m.pos('Hips').copy()
        start_ref = (self.hub, 0) if kind != 'stop' else (self.walk, frame)
        end_ref = (self.walk, frame) if kind == 'start' else (self.hub, 0)      # a step ends in the stance too
        hs = start_ref[0].pos('Hips')[start_ref[1]]; he = end_ref[0].pos('Hips')[end_ref[1]]
        travel = np.zeros((F, 3))
        if kind == 'turn':
            # the turn keeps its own pelvis path (the feet step round it); the end pose is the stance turned
            G.endpoint_fix(m, start_ref, None)
            res = G.lock_feet(m, G.resample_contacts(out.contacts, F), None)
            return m, travel, res
        w = np.arange(F)/(F-1)
        inplace_z = hs[2]+(he[2]-hs[2])*w
        travel[:, 2] = (hw[:, 2]-hw[0, 2])-(inplace_z-inplace_z[0])
        newh = hw.copy(); newh[:, 2] = inplace_z; newh[:, 0] = hw[:, 0]-hw[0, 0]+hs[0]
        m.t[:, hid] = self.rig.hips_local(newh); m.dirty()
        G.endpoint_fix(m, start_ref, end_ref)
        contacts = G.resample_contacts(out.contacts, F)
        res = G.lock_feet(m, contacts, travel)
        G.endpoint_fix(m, start_ref, end_ref)
        return m, travel, res


def yaw_of(m, f):
    """Facing of the pelvis at frame f (degrees about +Y; 0 = +Z)."""
    q = m.rot('Hips')[f]; fw = cr.qrot(q, m.rig.hips_forward); return float(np.degrees(np.arctan2(fw[0], fw[2])))


def turned_hub(f, angle):
    """The figure's stance turned `angle` degrees about +Y through the rig origin: where a turn must end."""
    hub = R.Motion(f.rig, f.hub.t.copy(), f.hub.r.copy())
    hid = f.rig.id('Hips'); q = cr.qaxis([0, 1, 0], np.radians(angle))
    w = hub.rot('Hips')[0]
    R.set_world_rot(hub, hid, cr.qmul(q, w)[None])
    p = hub.pos('Hips')[0]; p2 = cr.qrot(q, p*np.array([1, 0, 1]))+np.array([0, p[1], 0])
    hub.t[0, hid] = f.rig.hips_local(p2[None])[0]; hub.dirty()
    return hub


def finish_turn(f, out, angle):
    m = G.from_soma(out, f.soma, f.rig, f.k); F = m.frames
    end = turned_hub(f, angle)
    # the model's own pelvis path minus the drift its stance has, then both joins exact: the turn starts in the
    # stance and ends in the stance turned by exactly `angle`
    G.endpoint_fix(m, (f.hub, 0), (end, 0))
    res = G.lock_feet(m, G.resample_contacts(out.contacts, F), None)
    G.endpoint_fix(m, (f.hub, 0), (end, 0))
    return m, res


def unsag(m, travel, ref, margin=0.05):
    """Lift a pelvis that dips more than `margin` below `ref` (the stance's and the walk's lowest), keeping every foot
    where it was with two-bone IK: a stop settles into its stance instead of sinking into a squat."""
    y = m.pos('Hips')[:, 1]; floor = ref-margin
    lift = np.maximum(0, floor-y)
    if lift.max() < 1e-4: return m, 0.
    k = np.ones(7)/7; lift = np.convolve(np.pad(lift, 3, mode='edge'), k, mode='valid')
    lift[0] = lift[-1] = 0.
    ankles = {s: m.pos(R.LEGS[s][2]).copy() for s in ('Left', 'Right')}
    hid = m.rig.id('Hips'); hw = m.pos('Hips').copy(); hw[:, 1] += lift
    m.t[:, hid] = m.rig.hips_local(hw); m.dirty()
    for s in ('Left', 'Right'):
        R.limb_ik(m, R.LEGS[s], ankles[s])
    return m, float(lift.max())


def lock_turn(m, thresh=.03, speed=.5, blend=4):
    """A turn's planted feet held where they came down (two-bone IK, released over a few frames), found on the turn as
    the board shows it (grounded). A foot that pivots on the stone is kept on its spot; the pelvis turns over it."""
    g = grounded(m); hid = m.rig.id('Hips')
    m.t[:, hid] = g.t[:, hid]; m.dirty()
    plants = {s: R.plants_from_height(m, s, thresh=thresh, speed=speed) for s in ('Left', 'Right')}
    R.foot_lock(m, plants, frames_blend=blend)
    return m


def step_feet(f, m, angle, lift=0.08):
    """The turn's feet stepped round instead of pivoted: MotionBricks gives the turn of the pelvis, trunk and arms;
    the feet are placed by hand (two-bone IK), each lifted on an arc and set down on the spot it would stand on with
    the stance turned so far, one foot after the other, the foot on the turning side first. Every foot is either
    planted (not moving) or in the air, so nothing slides; the turn ends exactly in the stance turned by `angle`."""
    F = m.frames; rg = f.rig
    a0 = {s: f.hub.pos(s+'Foot')[0].copy() for s in ('Left', 'Right')}
    q0 = {s: f.hub.rot(s+'Foot')[0].copy() for s in ('Left', 'Right')}
    steps = 2 if abs(angle) <= 100 else 4
    lead = 'Left' if angle > 0 else 'Right'; trail = 'Right' if lead == 'Left' else 'Left'
    order = [lead if k % 2 == 0 else trail for k in range(steps)]
    # each step takes an equal share of the clip, the first starting a little in and the last ending a little early
    t0, t1 = 0.08*F, 0.92*F; span = (t1-t0)/steps
    pos = {s: np.repeat(a0[s][None], F, 0) for s in ('Left', 'Right')}
    rot = {s: np.repeat(q0[s][None], F, 0) for s in ('Left', 'Right')}
    done = {'Left': 0, 'Right': 0}; per_foot = steps//2
    cur = {s: (a0[s].copy(), q0[s].copy()) for s in ('Left', 'Right')}
    for k, side in enumerate(order):
        done[side] += 1
        frac = done[side]/per_foot; q = cr.qaxis([0, 1, 0], np.radians(angle*frac))
        tgt = cr.qrot(q, a0[side]*np.array([1, 0, 1]))+np.array([0, a0[side][1], 0]); tq = cr.qmul(q, q0[side])
        s0, e0 = t0+k*span, t0+(k+1)*span
        for fr in range(F):
            if fr < s0: continue
            u = min(1., (fr-s0)/max(1e-6, e0-s0)); w = u*u*(3-2*u)
            p = cur[side][0]+(tgt-cur[side][0])*w; p = p.copy(); p[1] += lift*np.sin(np.pi*u)
            pos[side][fr] = p; rot[side][fr] = cr.qslerp(cur[side][1], tq, w)
        cur[side] = (tgt, tq)
    for side in ('Left', 'Right'):
        R.limb_ik(m, R.LEGS[side], pos[side])
        R.set_world_rot(m, rg.id(side+'Foot'), rot[side])
    # IK leaves the joins within a degree or two: made exact again (the residual is spread over the clip)
    G.endpoint_fix(m, (f.hub, 0), (turned_hub(f, angle), 0))
    return m


def replant(m, travel=None, speed=0.3, lift=0.07, keep_ends=True):
    """Feet that either stand still or step through the air. On the clip as the board sees it (travel added), each foot is
    still wherever it moves slower than `speed` (held exactly on the spot it came down on) and otherwise steps: from the
    spot it left to the spot it will come down on, eased, and lifted on an arc at least `lift` high (scaled down for a
    short step). A foot that the model skimmed along the stone now lifts. Two-bone IK; ankles only, the foot's own
    turn is kept. The first and last frames are left exactly as they were (the joins)."""
    F = m.frames; tr = np.zeros((F, 3)) if travel is None else travel
    g = grounded(m, None)
    drop = (m.pos('Hips')-g.pos('Hips'))[:, 1]            # how far grounding moves the body each frame
    for side in ('Left', 'Right'):
        a = m.pos(side+'Foot')+tr; a[:, 1] -= drop
        v = np.r_[0, np.linalg.norm(np.diff(a[:, [0, 2]], axis=0), axis=1)*30]
        moving = v > speed
        if keep_ends: moving[0] = moving[-1] = False
        want = a.copy()
        f = 0
        while f < F:
            if not moving[f]:
                g0 = f
                while f+1 < F and not moving[f+1]: f += 1
                hold = a[g0].copy() if g0 > 0 else a[0].copy()
                if f == F-1: hold = a[F-1].copy()                # the last plant is where the clip ends
                want[g0:f+1, [0, 2]] = hold[[0, 2]]; want[g0:f+1, 1] = np.maximum(a[g0:f+1, 1], min(hold[1], a[g0:f+1, 1].min()))
                f += 1
            else:
                s0 = f
                while f+1 < F and moving[f+1]: f += 1
                s1 = f; p0 = want[s0-1] if s0 > 0 else a[0]; p1 = a[min(F-1, s1+1)]
                n = s1-s0+2; dist = float(np.linalg.norm((p1-p0)[[0, 2]]))
                h = min(lift, 0.35*dist)
                for i, fr in enumerate(range(s0, s1+1)):
                    u = (i+1)/n; w = u*u*(3-2*u)
                    p = p0+(p1-p0)*w; p[1] = max(a[fr, 1], p0[1]+(p1[1]-p0[1])*w+h*np.sin(np.pi*u))
                    want[fr] = p
                f += 1
        target = want-tr; target[:, 1] += drop
        R.limb_ik(m, R.LEGS[side], target)
    return m
