"""ผมแบบอนิเมะ: ช่อผมปลายแหลมซ้อนกัน มีเส้นผมกับแถบแสงหยัก (หน่วย มม. แกนหัวเดียวกับ ink_head)
คืนชิ้นส่วน dict(P, N, F, uv, R(ลายเซ็นต์ช่อ,เส้น), A(แถบแสง, โปร่ง, หมึก, กว้าง/64), W{กระดูก: น้ำหนัก})"""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from ink_head import *

C0 = V(0, 18, 30)
skull = lambda P: head_sdf(P, 0.)
CODES = [(.12, .12), (.88, .30), (.30, .88), (.70, .70), (.50, .10), (.10, .55), (.90, .95), (.45, .45)]


def on_head(az, el, off):
    """มุมรอบหัว (องศา: 0 หน้า, + ซ้าย) มุมเงย -> จุดห่างผิวหัว off มม."""
    a, e = np.radians(az), np.radians(el)
    d = V(np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e))
    lo, hi = 20., 190.
    for _ in range(40):
        m = (lo + hi) / 2
        if skull((C0 + d * m)[None])[0] < off:
            lo = m
        else:
            hi = m
    p = C0 + d * lo
    return p, grad(skull, p[None], 6.)[0]


def spline(Q, n):
    Q = np.asarray(Q, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, :3], axis=0), axis=1))]
    s /= s[-1]
    return CubicSpline(s, Q, bc_type='natural')(np.linspace(0, 1, n))


def lock(path, nor, w, h, code, k=14, zb=58., line=.85, hl=1.):
    """ช่อผม: path (n,3), nor ทิศออกนอกหัว, w/h กว้าง-หนา ตามยาว"""
    n = len(path)
    T = nrm(np.gradient(path, axis=0))
    S = nrm(np.cross(T, nor))
    U = nrm(np.cross(S, T))
    th = np.arange(k) / k * 2 * np.pi
    cs, sn = np.cos(th), np.sin(th)
    X = np.sign(cs) * np.abs(cs) ** .85
    Y = np.where(sn > 0, sn, sn * .55)
    P = path[:, None] + S[:, None] * (X[None, :, None] * w[:, None, None] / 2) + U[:, None] * (Y[None, :, None] * h[:, None, None])
    # ปกติแบบเลนส์แบน ให้เงาเป็นแผ่นใหญ่
    N = nrm(S[:, None] * (X[None, :, None] * .75) + U[:, None] * (np.sign(Y) * np.maximum(np.abs(Y), .25))[None, :, None])
    F = []
    for i in range(n - 1):
        for j in range(k):
            a, b = i * k + j, i * k + (j + 1) % k
            F += [(a, b, b + k), (a, b + k, a + k)]
    F += [(0, j + 1, j) for j in range(1, k - 1)] + [((n - 1) * k, (n - 1) * k + j, (n - 1) * k + j + 1) for j in range(1, k - 1)]
    P, N, F = P.reshape(-1, 3), N.reshape(-1, 3), np.array(F)
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (fn * N[F[:, 0]]).sum() < 0:
        F = F[:, ::-1]
    uv = np.c_[np.tile((X + 1) / 2, n), np.repeat(np.linspace(0, 1, n), k)]
    R = np.tile([*code, 0, line], (len(P), 1))
    k0 = np.clip((uv[:, 1] - .10) / .30, 0, 1)[:, None]          # โคนผมกลืนกัน เส้นแบ่งช่อค่อย ๆ ชัดไปทางปลาย
    R[:, 3] *= 1 - .80 * np.clip((uv[:, 1] - .80) / .17, 0, 1)      # ปลายช่อเส้นบางลง จะได้แหลมแบบวาด
    if hl:
        R[:, :2] = np.array([.5, .5]) * (1 - k0) + R[:, :2] * k0
    A = np.c_[np.clip(.5 + (P[:, 2] - zb) / 80, 0, 1) if hl else np.zeros(len(P)), np.ones(len(P)), np.zeros(len(P)), np.full(len(P), max(w) / 64)]
    return dict(P=P, N=N, F=F, uv=uv, R=R, A=A, v=uv[:, 1])


def taper_w(n, w, root=.35, tip=.05, peak=.45):
    t = np.linspace(0, 1, n)
    return w * PchipInterpolator([0, peak, .78, 1], [root, 1, .62, tip])(t)


def fringe(pts, w, h, code, n=30, root=.35, peak=.45, zb=58., long=False, **kw):
    """ช่อผมบนหัว: pts = (az, el, off) หรือ ('p', x, y, z) เมื่อหลุดจากหัว"""
    Q, NN = [], []
    for p in pts:
        if p[0] == 'p':
            Q.append(V(*p[1:]))
            NN.append(nrm(V(p[1] * .85, p[2] * 1.15 - 8, 0)) if long else nrm(V(p[1], p[2] * .35 - 10, 0)))
        else:
            a, b = on_head(*p)
            Q.append(a), NN.append(b)
    X = spline(np.c_[Q, np.array(NN) * 1.], n)
    ww = taper_w(n, w, root, .04, peak)
    if long:
        t = np.linspace(0, 1, n)
        ww = w * PchipInterpolator([0, .22, .42, .62, .84, 1], [.4, .95, 1, .90, .56, .03])(t)
    return lock(X[:, :3], nrm(X[:, 3:]), ww, taper_w(n, h, .6, .10, .4), code, zb=zb, **kw)


ZMIN = PchipInterpolator([0, 35, 55, 66, 78, 88, 104, 118, 135, 180], [72, 66, 47, 22, 8, 27, 25, -20, -50, -60])
BP = V(0, 97, 92)            # โคนหางม้า


def cap_sdf(P):
    d = skull(P) - 9.5
    az = np.degrees(np.arctan2(np.abs(P[:, 0]), -(P[:, 1] - C0[1])))
    g = ZMIN(az) - P[:, 2]
    d = smax(d, g * .8, 7)
    # ผมรวบไปที่โคนหางม้า
    return smin(d, rcone(P, V(0, 74, 70), BP, 40, 19), 26)


def cap(dec):
    v, t = sdf_mesh(cap_sdf, (-100, -100, -80), (100, 135, 150), 2.4)
    v, t = dec(v, t, .28)
    v = project(cap_sdf, v, it=2, maxd=3)
    N = grad(lambda Q: skull(Q), v, 9.)
    d = v - BP
    ax = nrm(V(0, .72, .70))
    e1, e2 = V(1, 0, 0), np.cross(ax, V(1, 0, 0))
    ph = np.arctan2(d @ e1, d @ e2)                  # รอยต่ออยู่ใต้หางม้า
    dist = np.linalg.norm(d, axis=1)
    uv = np.c_[ph / (2 * np.pi) + .5, dist / 240]
    n = len(v)
    return dict(P=v, N=N, F=t, uv=uv, R=np.tile([.5, .5, 0, .85], (n, 1)), A=np.c_[np.zeros(n), np.ones(n), np.zeros(n), np.zeros(n)], v=np.zeros(n))


def chain(P, joints, names, first='head', soft=.5):
    """น้ำหนักตามโซ่กระดูก: joints = จุดข้อต่อ (n,3) names = ชื่อกระดูกแต่ละท่อน"""
    J = np.asarray(joints, float)
    s = np.full(len(P), 0.)
    best = np.full(len(P), 1e9)
    acc = 0
    for i in range(len(J) - 1):
        a, b = J[i], J[i + 1]
        L = np.linalg.norm(b - a)
        t = np.clip((P - a) @ (b - a) / L ** 2, 0 if i else -9, 1 if i < len(J) - 2 else 9)
        d = np.linalg.norm(P - a - t[:, None] * (b - a), axis=1)
        m = d < best
        s = np.where(m, i + t, s)
        best = np.minimum(best, d)
    W = {}
    al = [first] + names
    x = np.clip(s + .5, 0, len(names))               # .5 = อยู่บนข้อ
    lo = np.floor(x).astype(int)
    fr = x - lo
    for i, nm in enumerate(al):
        W[nm] = W.get(nm, 0) + np.where(lo == i, 1 - fr, 0) + np.where(lo + 1 == i, fr, 0)
    return W


LK = [V(65, -28, 2), V(70, -35, -56), V(66, -50, -122), V(47, -74, -208)]
PT = [BP, V(0, 146, 96), V(0, 160, 10), V(0, 150, -90), V(0, 134, -215)]


def girl_hair(dec):
    parts = []
    B = []
    head = lambda q: q.update(W={'head': np.ones(len(q['P']))}) or parts.append(q)
    head(cap(dec))
    # หน้าม้า (มุมรอบหัว, มุมเงย, ห่างผิว): ช่อใหญ่ ปลายแหลมปัดข้าง
    F = [((-16, 68, 10.5), (-24, 40, 10), (-25, 12, 8), (-13, -9, 4), 34, 0), ((-2, 70, 12), (-4, 42, 12), (-6, 15, 9.5), (6, -8, 4.5), 30, 1), ((8, 68, 10.5), (11, 40, 10.5), (15, 12, 8), (25, -10, 4), 37, 2),
         ((26, 65, 12), (36, 36, 11.5), (39, 10, 9), (43, -14, 5), 32, 3), ((36, 62, 10.5), (55, 32, 10), (59, 6, 8), (56, -22, 5), 30, 0),
         ((-28, 65, 12), (-42, 36, 11.5), (-45, 10, 9), (-34, -15, 5), 34, 3), ((-38, 62, 10.5), (-57, 32, 10), (-60, 6, 8), (-55, -24, 5), 30, 2)]
    for a, b, c, d, w, k in F:
        head(fringe([a, b, c, d], w, 6.5, CODES[k]))
    # ปอยเล็ก
    for a, b, c, d, w, k in [((-8, 66, 12), (-14, 38, 13.5), (-17, 12, 11), (-3, -13, 5), 10, 6), ((18, 66, 12), (25, 36, 13.5), (28, 10, 10.5), (34, -16, 5), 9, 4)]:
        head(fringe([a, b, c, d], w, 4., CODES[k]))
    # ปอยข้างยาว หน้าใบหู
    for s, S in ((1, '_L'), (-1, '_R')):
        m = V(s, 1, 1)
        for off, w, k, tip in ((0, 33, 1 if s > 0 else 5, 0), (-9, 13, 6, -30)):
            q = fringe([(s * 40, 63, 11), (s * 62, 34, 11.5), (s * 66, 8, 9.5), ('p', *(LK[0] * m + V(s * 3, off, -16))), ('p', *(LK[1] * m + V(s * 2, off, 0))), ('p', *(LK[2] * m + V(0, off, 0))), ('p', *(LK[3] * m + V(-s * 2, off * .5, tip)))], w, 6.5, CODES[k], n=46, long=True)
            q['W'] = chain(q['P'], [p * m for p in LK], ['lk1' + S, 'lk2' + S, 'lk3' + S])
            parts.append(q)
        # ผมเส้นเล็กหลังหู
        for az, el, x, y, z in ((122, -14, 58, 44, -78), (140, -24, 44, 62, -84), (160, -26, 22, 70, -88)):
            q = fringe([(s * az, el + 14, 9), (s * az, el, 8.5), (s * az, el - 14, 7), ('p', s * x, y, z)], 13, 4, CODES[(az // 10) % 7], n=14)
            q['A'][:, 0] = 0
            head(q)
    # หางม้า
    rng = np.random.default_rng(4)
    for i, (x, y, w, L, k) in enumerate([(0, 9, 40, 1.0, 0), (-17, 2, 34, .92, 1), (17, 3, 34, .96, 2), (-9, -9, 34, .84, 3), (10, -10, 34, .88, 5), (0, 14, 22, 1.06, 6), (-23, -5, 20, .74, 4), (22, -6, 20, .80, 6)]):
        J = [BP + V(x * .30, 2, y * .2), PT[1] + V(x * .7, y * .7, y * .3), PT[2] + V(x, y, 0), PT[3] + V(x * .95, y, 0), PT[4] + V(x * .55, y * .6, 0)]
        n = 44
        c = spline(J, 200)
        c = c[np.linspace(0, 199 * min(L, 1), n).astype(int)]
        o = nrm(np.c_[np.full(n, x * .035), np.full(n, .2 + y * .06), np.linspace(.5, 0, n)])
        q = lock(c, o, taper_w(n, w, .55, .05, .34), taper_w(n, w * .42, .6, .08, .34), CODES[k], zb=62.)
        q['W'] = chain(q['P'], PT, ['pt1', 'pt2', 'pt3', 'pt4'])
        parts.append(q)
    return parts


def scrunchie():
    """ยางรัดผมผ้าย่น"""
    nu, nv = 72, 16
    ax = nrm(V(0, .86, .30))
    e1 = V(1, 0, 0)
    e2 = nrm(np.cross(ax, e1))
    c = BP + ax * 14
    u, v = np.meshgrid(np.arange(nu) / nu * 2 * np.pi, np.arange(nv) / nv * 2 * np.pi, indexing='ij')
    r = 9.5 + 2.6 * np.sin(9 * u + .6 * np.sin(v)) + 1.4 * np.sin(5 * u + 2 * v + 1) + 1.2 * np.sin(14 * u - v)
    Rm = 22 + 1.5 * np.sin(3 * u)
    d = np.cos(u)[..., None] * e1 + np.sin(u)[..., None] * e2
    P = c + d * (Rm + r * np.cos(v))[..., None] + ax * (r * np.sin(v) * 1.05)[..., None]
    P = P.reshape(-1, 3)
    F = []
    for i in range(nu):
        for j in range(nv):
            a, b = i * nv + j, ((i + 1) % nu) * nv + j
            a2, b2 = i * nv + (j + 1) % nv, ((i + 1) % nu) * nv + (j + 1) % nv
            F += [(a, b, b2), (a, b2, a2)]
    F = np.array(F)
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    cc = (c + d * Rm[..., None]).reshape(-1, 3)
    if (fn * (P - cc)[F[:, 0]]).sum() < 0:
        F = F[:, ::-1]
        fn = -fn
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    n = len(P)
    return dict(P=P, N=nrm(N), F=F, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)), W={'head': np.ones(n)})
