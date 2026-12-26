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
        ww = w * PchipInterpolator([0, .20, .38, .58, .82, 1], [.45, .95, 1, .74, .38, .03])(t)
    return lock(X[:, :3], nrm(X[:, 3:]), ww, taper_w(n, h, .6, .10, .4), code, zb=zb, **kw)


ZMIN = PchipInterpolator([0, 35, 55, 66, 78, 88, 104, 118, 135, 180], [72, 66, 47, 22, 8, 27, 25, -20, -50, -60])
BP = V(0, 97, 92)            # โคนหางม้า


def cap_sdf(P, off=9.5):
    d = skull(P) - off
    az = np.degrees(np.arctan2(np.abs(P[:, 0]), -(P[:, 1] - C0[1])))
    g = ZMIN(az) - P[:, 2]
    d = smax(d, g * .8, 7)
    # ผมรวบไปที่โคนหางม้า
    return smin(d, rcone(P, V(0, 74, 70), BP, 40, 19), 26)


def cap(dec, off=9.5):
    """ผมคลุมหัวรวบไปข้างหลัง  off = ความฟูจากหนังหัว (มม.)"""
    f = lambda P: cap_sdf(P, off)
    v, t = sdf_mesh(f, (-104, -104, -80), (104, 135, 154), 2.4)
    v, t = dec(v, t, .28)
    v = project(f, v, it=2, maxd=3)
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


# ---------------------------------------------------------------- ผมหน้าของนางเอก: ผืนเดียวจากรอยแสกโค้ง ปลายแหลมปัดข้าง
# ขอบล่างของผืน (มุมรอบหัว, มุมเงย, แหลม): สลับปลายผม (1) กับร่อง V (0)
EDGE = [(-74, 16, 0), (-61, -20, 1), (-55, -2, 0), (-52.8, -23, 1), (-45.5, 1, 0), (-43.4, -14, 1), (-35.5, 8, 0), (-33.6, -7, 1), (-26, 13, 0), (-24.4, 1, 1), (-14, 23, 0), (-10.6, -10.5, 1), (-5.2, 5, 0), (-3.0, -9, 1), (2.8, 8, 0), (4.6, -4.5, 1),
        (16.5, 23, 0), (26.6, -2, 1), (28.6, 11, 0), (37.6, -10, 1), (39.8, 6, 0), (49.2, -20, 1), (52, -2, 0), (61, -20, 1), (74, 16, 0)]
SEAM = nrm(V(0, -.13, 1))      # ระนาบรอยแสก: เอนมาหน้านิดเดียว


def edge_el(az):
    """มุมเงยของขอบผืนผมที่มุม az: จากร่อง V ตกชันก่อนแล้วค่อยโค้งออกไปหาปลาย"""
    az = np.asarray(az, float)
    A = np.array(EDGE, float)
    k = np.clip(np.searchsorted(A[:, 0], az, 'right') - 1, 0, len(A) - 2)
    a, b = A[k], A[k + 1]
    t = np.clip((az - a[:, 0]) / (b[:, 0] - a[:, 0]), 0, 1)
    long = np.abs(b[:, 0] - a[:, 0]) > 3.5
    p = np.where(long, .62, 1.)
    up = a[:, 2] > .5                       # a เป็นปลาย b เป็นร่อง
    f = np.where(up, 1 - (1 - t) ** p, t ** p)
    return a[:, 1] + (b[:, 1] - a[:, 1]) * f


def sweep(az, s):
    """ปลายผมปัดออก: ซ้ายกับกลางปัดไปทาง -, ขวาของร่องใหญ่ปัดไปทาง +"""
    k = np.interp(az, [-74, -58, -40, -14, 10, 16.49, 16.51, 24, 45, 60, 74], [0, -3, -12, -13, -12, -10, 9, 12, 12, 3, 0])
    return k * np.clip((s - .50) / .50, 0, 1) ** 1.5


def flow(az, s):
    """ทิศจากกลางหัวของผมเส้นที่ az ตรงระยะ s (0 รอยแสก .. 1 = มุมเงย -32)"""
    th = np.radians(90 - az * (90 - 14) / 74)
    r = np.cos(th)[..., None] * V(1, 0, 0) + np.sin(th)[..., None] * SEAM
    a, e = np.radians(az + sweep(az, s)), np.radians(-32.)
    q = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.full(a.shape, np.sin(e))], -1)
    w = np.arccos(np.clip((r * q).sum(-1), -1, 1))
    return (np.sin((1 - s) * w)[..., None] * r + np.sin(s * w)[..., None] * q) / np.sin(w)[..., None]


def cast_rays(D, off):
    """ทิศจากกลางหัว + ระยะห่างผิว -> จุดบนหัว (ทำทีเดียวทั้งผืน)"""
    lo, hi = np.full(len(D), 20.), np.full(len(D), 190.)
    for _ in range(34):
        m = (lo + hi) / 2
        c = skull(C0 + D * m[:, None]) < off
        lo, hi = np.where(c, m, lo), np.where(c, hi, m)
    return C0 + D * lo[:, None]


def sheet_at(az, s):
    """จุดบนผืนผมหน้า: az = มุมที่ปลาย, s = 0 รอยแสก .. 1 สุดทาง (-32 องศา)"""
    az, s = np.broadcast_arrays(np.asarray(az, float), np.asarray(s, float))
    d = flow(az, s)
    off = np.interp(s, [0, .035, .10, .30, .55, .75, .90, 1], [10, 14.6, 17.4, 18.6, 16.6, 12.4, 8.2, 6.2])
    sh = d.shape
    return cast_rays(d.reshape(-1, 3), off.reshape(-1)).reshape(sh), np.degrees(np.arcsin(np.clip(d[..., 2], -1, 1)))


def cut_s(az):
    """s ที่ผืนผมถูกตัดเป็นปลายแหลม"""
    g = np.linspace(0, 1, 160)
    A, G = np.broadcast_arrays(np.asarray(az, float)[:, None], g[None])
    el = np.degrees(np.arcsin(np.clip(flow(A, G)[..., 2], -1, 1)))
    want = edge_el(az)
    return np.array([np.interp(-want[i], -el[i], g) for i in range(len(az))])


ringz = lambda P: 62 + 13 * np.clip(np.abs(P[:, 0]) / 66, 0, 1.2) ** 2          # แถบแสงโค้งรับหัว


def front_sheet(rows=30):
    A = np.array(EDGE, float)[:, 0]
    az = np.unique(np.round(np.r_[np.arange(-73.9, 74, .85), (A[1:-1, None] + np.array([-.9, -.45, -.15, 0, .15, .45, .9])).ravel()], 3))
    az = az[np.r_[True, np.diff(az) > .08]]
    sc = cut_s(az)
    v = np.linspace(0, 1, rows) ** .92
    S = sc[:, None] * v[None]
    P, _ = sheet_at(az[:, None], S)
    na = len(az)
    P = P.reshape(-1, 3)
    N = grad(skull, P, 9.)
    arc = np.radians(az) * 88                                     # มม. ตามแนวขวาง
    F = np.array([x for i in range(na - 1) for j in range(rows - 1) for a, b in ((i * rows + j, (i + 1) * rows + j),) for x in ((a, a + 1, b + 1), (a, b + 1, b))])
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (fn * N[F[:, 0]]).sum() < 0:
        F = F[:, ::-1]
    n = len(P)
    vv = np.tile(v, na)
    th = 2.4 * (1 - vv ** 5)
    Q = P - N * th[:, None]                                       # ด้านใน
    uv = np.c_[np.repeat(arc / 64, rows), vv]
    w = np.full(n, .85) * (1 - .40 * np.clip((vv - .86) / .14, 0, 1)) * (1 - .42 * np.clip((.10 - vv) / .06, 0, 1))      # ปลายกับรอยแสกเส้นบาง
    A_ = np.c_[np.clip(.5 + (P[:, 2] - ringz(P)) / 80, 0, 1), np.ones(n), np.zeros(n), np.ones(n)]
    R = np.c_[np.full((n, 2), .5), np.zeros(n), w]
    return dict(P=np.r_[P, Q], N=np.r_[N, -N], F=np.r_[F, F[:, ::-1] + n], uv=np.r_[uv, uv], R=np.r_[R, R], A=np.r_[A_, A_ * V(0, 1, 1, 1)], v=np.r_[vv, vv])


def ink_strand(az, s0, s1, w0, bend=0., both=False, n=26):
    """เส้นผมหมึกบนผืนผมหน้า จาก s0 ไป s1: หนาที่ต้นเส้น เรียวหายไปที่ปลาย"""
    t = np.linspace(0, 1, n)
    P, _ = sheet_at(az + bend * t ** 1.4, s0 + (s1 - s0) * t)
    N = grad(skull, P, 9.)
    P = P + N * .45
    T = nrm(np.gradient(P, axis=0))
    X = nrm(np.cross(N, T))
    w = w0 * (1 - t) ** .8 * (np.clip(t / .22, .12, 1) if both else 1) + .10
    Q = np.r_[P - X * w[:, None] / 2, P + X * w[:, None] / 2]
    F = np.array([x for i in range(n - 1) for x in ((i, i + 1, i + 1 + n), (i, i + 1 + n, i + n))])
    fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    if (fn * N[F[:, 0] % n]).sum() < 0:
        F = F[:, ::-1]
    m = 2 * n
    return dict(P=Q, N=np.r_[N, N], F=F, uv=np.zeros((m, 2)), R=np.tile([.5, .5, 0, .85], (m, 1)), A=np.tile([0, 1, 1, 1.], (m, 1)), v=np.zeros(m))


LK = [V(65, -28, 2), V(70, -35, -56), V(66, -50, -122), V(47, -74, -208)]
PT = [BP, V(0, 146, 96), V(0, 160, 10), V(0, 150, -90), V(0, 134, -215)]


def girl_hair(dec):
    parts = []
    head = lambda q: q.update(W={'head': np.ones(len(q['P']))}) or parts.append(q)
    c = cap(dec, 13.)
    c['R'][:, :2] = .14, .86                                      # คนละรหัสกับผมหน้า -> เส้นรอยแสกโค้งขึ้นเอง
    head(c)
    head(front_sheet())
    sc = lambda a: float(cut_s(np.array([a]))[0])
    for a, up, w, b in ((-14, .48, 1.2, -1.5), (16.5, .52, 1.2, 2.), (-26, .24, .95, -1.), (-35.5, .34, 1.0, -1.), (-45.5, .28, .95, -1.), (-5.5, .26, .95, 1.), (2.6, .20, .9, 1.), (28.6, .24, .95, 1.), (39.8, .34, 1.0, 1.5)):
        k = sc(a)
        head(ink_strand(a, k + .012, k * (1 - up), w, b))
    for a, s0, s1, w, b in ((-33, .03, .36, .8, 3), (4, .03, .28, .8, -2), (38, .03, .38, .8, -3)):
        head(ink_strand(a, s0, s1, w, b, True))
    for pts, w in (([(50, 26, 6), (54, 6, 7.5), (55, -14, 6.5), (52, -34, 5), (47, -50, 5)], 3.6), ([(-51, 22, 6), (-54, 2, 7.5), (-55, -20, 6), (-51, -42, 5)], 3.4)):     # เส้นบางข้างแก้ม
        q = fringe(pts, w, 1.6, (.5, .5), n=24)
        q['A'][:, 3] = .05
        head(q)
    # ปอยข้างยาว หน้าใบหู: งอกจากผืนผมหน้าเป็นเนื้อเดียวกัน แล้วค่อยแยกเป็นช่อ
    for s, S in ((1, '_L'), (-1, '_R')):
        m = V(s, 1, 1)
        k = 1 if s > 0 else 5
        # ช่อหลักกว้างตรงแก้มแล้วเรียวลงเป็นปลายแหลม + ช่อเล็กสองช่อแยกออกมา (รหัสสีเดียวกัน จึงไม่มีเส้นวงซ้อนข้างใน)
        for w, h, pts in ((27, 6, ((6, -8, -24), (4, -4, 0), (0, 0, 6), (-5, -1, 16), (1, -4, 22))), (12, 3.8, ((9, -3, -24), (10, 2, 0), (8, 6, 4), (7, 5, 26), (14, 0, 62))), (9, 3.2, ((-3, -13, -20), (-6, -9, 4), (-8, -5, 14), (-9, -4, 44), (-4, -5, 86)))):
            c = [LK[0], LK[1], LK[2], LK[2] * .5 + LK[3] * .5, LK[3]]
            q = fringe([(s * 55, 42, 15.6 - (w < 20) * 4), (s * 59, 22, 16 - (w < 20) * 4), (s * 62, 2, 13.4 - (w < 20) * 3)] + [('p', *((a + V(*b)) * m)) for a, b in zip(c, pts)], w, h, CODES[k], n=50, long=True)
            q['A'][:, 0] = np.clip(.5 + (q['P'][:, 2] - ringz(q['P'])) / 80, 0, 1)
            q['R'][:, 3] *= np.clip((q['v'] - .04) / .16, .15, 1)
            k1 = np.clip((q['v'] - .30) / .30, 0, 1)[:, None]
            q['R'][:, :2] = .5 * (1 - k1) + np.array(CODES[k]) * k1
            q['W'] = chain(q['P'], [p * m for p in LK], ['lk1' + S, 'lk2' + S, 'lk3' + S])
            parts.append(q)
        # ผมเส้นเล็กหลังหู
        for az, el, x, y, z in ((122, -14, 58, 44, -78), (140, -24, 44, 62, -84), (160, -26, 22, 70, -88)):
            q = fringe([(s * az, el + 14, 9), (s * az, el, 8.5), (s * az, el - 14, 7), ('p', s * x, y, z)], 13, 4, CODES[(az // 10) % 7], n=14)
            q['A'][:, 0] = 0
            head(q)
    # หางม้า
    for x, y, w, L, k in [(0, 9, 40, 1.0, 0), (-17, 2, 34, .92, 1), (17, 3, 34, .96, 2), (-9, -9, 34, .84, 3), (10, -10, 34, .88, 5), (0, 14, 22, 1.06, 6), (-23, -5, 20, .74, 4), (22, -6, 20, .80, 6)]:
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
