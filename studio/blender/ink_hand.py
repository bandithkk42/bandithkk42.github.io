"""แขน + มือแบบอนิเมะ (ข้างซ้าย; ข้างขวา = กลับด้าน)  พิกัดแขน: ข้อมือ = จุดศูนย์, +X ปลายนิ้ว, +Z หลังมือ, -Y นิ้วโป้ง
หน่วยในตารางเป็นมิลลิเมตร"""
import numpy as np
from sdf import *

MM = .001
FORE, UPPER = 228., 258.                     # ความยาวแขนล่าง / แขนบน
ELBOW, SHOULDER = V(-FORE, 0, 0), V(-FORE - UPPER, 0, 0)


def _fd(deg, dz=0.):
    a = np.radians(deg)
    return nrm(V(np.cos(a), np.sin(a), dz))


# โคนนิ้ว, ทิศ, ความยาวข้อ (ข้อสุดท้ายรวมปลายนิ้ว), รัศมี โคน/ข้อกลาง/ข้อปลาย/ปลาย
FING = {
    'index': (V(80, -25.8, .2), _fd(-5.5), (39.5, 23.5, 20.5), (10.0, 8.75, 7.2, 4.5)),
    'middle': (V(84.5, -8., 3.4), _fd(-1.2), (43.5, 27., 21.5), (10.2, 8.95, 7.4, 4.7)),
    'ring': (V(80, 10., 2.0), _fd(3.6), (40.5, 25.5, 21.), (9.7, 8.5, 7.0, 4.5)),
    'pinky': (V(71., 26.6, -2.6), _fd(10.5), (30.5, 18.5, 18.), (8.6, 7.3, 6.1, 4.0)),
}
SP0 = -.062          # ท่าปั้นกางนิ้วไว้ให้ผิวไม่ติดกัน เกมหุบกลับเท่านี้ นิ้วจึงชิดกันพอดีตอน sp = 0
TH = [V(16, -16.5, -5), V(48, -42, -18), V(73.5, -58, -24.5), V(96.5, -68, -27.5)]     # โคน, ข้อ1, ข้อ2, ปลาย
TH_R = (12.2, 10.3, 9.1, 5.4)
TH_UP = V(-.10, -.60, .79)


def finger_joints(f):
    if f == 'thumb':
        return np.array(TH)
    b, d, L, _ = FING[f]
    p = [b]
    for l in L:
        p.append(p[-1] + d * l)
    return np.array(p)


def finger_up(f):
    J = finger_joints(f)
    d = nrm(J[-1] - J[0]) if f != 'thumb' else nrm(J[3] - J[2])
    u = V(0, 0, 1) if f != 'thumb' else TH_UP
    return nrm(u - d * (u @ d))


def finger_axis(f, k):
    """แกนงอของข้อ k (หมุนบวก = งอเข้าฝ่ามือ)"""
    J = finger_joints(f)
    d = nrm(J[k + 1] - J[k])
    up = finger_up(f)
    a = nrm(np.cross(-up, d)) * -1       # หมุนบวกแล้วปลายนิ้วไปทาง -up
    a = nrm(np.cross(up, d))
    tilt = {'index': .10, 'middle': .02, 'ring': -.07, 'pinky': -.16, 'thumb': 0}[f]                # กำมือแล้วนิ้วลู่เข้าหากัน
    return nrm(a + d * tilt)


BONES = ['arm', 'fore', 'hand'] + [f'{f}{k}' for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3)]
PARENT = {'fore': 'arm', 'hand': 'fore', **{f'{f}{k}': ('hand' if k == 1 else f'{f}{k - 1}') for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3)}}


def joint_pos(b):
    if b == 'arm':
        return SHOULDER
    if b == 'fore':
        return ELBOW
    if b == 'hand':
        return V(0, 0, 0)
    return finger_joints(b[:-1])[int(b[-1]) - 1]


def rot(axis, a):
    x, y, z = nrm(axis)
    c, s = np.cos(a), np.sin(a)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K


def fk(pose):
    """pose {กระดูก: เมทริกซ์หมุน 3x3 เทียบท่าตั้งต้น} -> {กระดูก: (R,t)} จากท่าตั้งต้นไปท่าใหม่"""
    M = {}
    for b in BONES:
        R0, t0 = M[PARENT[b]] if b in PARENT else (np.eye(3), np.zeros(3))
        j = joint_pos(b)
        R = pose.get(b, np.eye(3))
        Rw = R0 @ R
        M[b] = (Rw, R0 @ j + t0 - Rw @ j)
    return M


# ---------------------------------------------------------------- รูปทรง
# ปลายสองท่อนตรงข้อศอกมน: แขนตรงซ่อนอยู่ในกัน พองอแล้วกลายเป็นปลายข้อศอก
FORE_T = [(-263, 0, 0, 13, 13), (-259.5, 0, 0, 20.5, 20.5), (-252, 0, 0, 26.5, 26.5), (-242, 0, .2, 29.8, 29.2), (-228, 0, .5, 31.0, 30.0), (-188, -1.2, 0, 33.2, 30.6), (-150, -1.2, -.5, 32.0, 28.8), (-105, -.5, -.5, 29.2, 25.2), (-60, 0, 0, 26.4, 21.2), (-25, .3, -.4, 24.6, 17.8), (4, 0, -.6, 24.0, 16.2)]
UP_T = [(-560, 0, 0, 43, 44), (-486, 0, 0, 41, 42), (-430, 0, 1, 38.5, 40.5), (-360, 0, 0, 35.5, 37), (-300, 0, 0, 32.5, 33.5), (-250, 0, 0, 31.5, 31.5), (-228, 0, 0, 30.5, 30.5), (-215, 0, 0, 27, 27), (-206, 0, 0, 20, 20), (-202, 0, 0, 12, 12)]


def _palm(P):
    z = V(0, 0, 1)
    d = rcone(P, (10, -12.5, 0), (80, -25.2, -2.2), 14.0, 10.4)
    for a, b, r0, r1 in (((10, -4, 1.5), (84.5, -8., .6), 14.6, 10.8), ((10, 5, .5), (80, 10., -.6), 14.2, 10.2), ((10, 12.5, -1.5), (71., 26.4, -4.2), 13.2, 9.0)):
        d = smin(d, rcone(P, a, b, r0, r1), 9)
    # พังผืดระหว่างนิ้ว
    for a, b, x in (((80, -25.5, -1), (84.5, -8., 1), 11.), ((84.5, -8., 1), (80, 10., 0), 11.), ((80, 10., 0), (71., 26.5, -2.6), 9.)):
        a, b = V(*a) + V(x, 0, -2.2), V(*b) + V(x, 0, -2.2)
        d = smin(d, rcone(P, a, b, 6.8, 6.8), 6)
    # เนินนิ้วโป้ง / เนินนิ้วก้อย / อุ้งมือ
    d = smin(d, ellip(P, (35, -26, -10.5), (30, 14.2, 12.2), axes(V(.80, -.55, -.24), V(0, 0, 1))), 11)
    d = smin(d, ellip(P, (32, 20, -8.8), (31, 12.2, 10.8), axes(V(.97, .22, 0), V(0, 0, 1))), 9)
    d = smax(d, -ellip(P, (57, -1, -38.2), (30, 20, 25.5)), 12)
    return d


def _finger(P, f, M):
    """ท่อนนิ้วแต่ละข้อขยับตามกระดูกของมันเอง"""
    J = finger_joints(f)
    up = finger_up(f)
    r = FING[f][3] if f != 'thumb' else TH_R
    d = None
    for k in range(3):
        Q = M(f'{f}{k + 1}')
        a, b = J[k], J[k + 1]
        t = nrm(b - a)
        ra, rb = r[k], r[k + 1]
        if k == 2:                                              # ข้อปลาย: เรียวแบบเม็ดอัลมอนด์ + เนื้อปลายนิ้ว
            e = b - t * r[3]
            s = rcone(Q, a, e, ra, rb, up, .90)
            m = a + (b - a) * (.50 if f != 'thumb' else .46)
            s = smin(s, ellip(Q, m - up * (1.35 if f != 'thumb' else 1.2), ((10.2 if f != 'thumb' else 13.), ra * (.88 if f != 'thumb' else 1.04), ra * .80), axes(t, up)), 3.5)
        else:
            L = np.linalg.norm(b - a)
            s = rcone(Q, a, b, ra, rb, up, .96)
            m = a + t * L * .52
            s = smin(s, ellip(Q, m - up * ra * .24, (L * .40, ra * .80, ra * .79), axes(t, up)), 4)          # เนื้อใต้ข้อนิ้ว
        if d is None:
            d = s
        else:
            d = smin(d, s, 1.3)
            j = J[k]                                             # ข้อนิ้วนูนนิด ๆ ด้านหลังมือ
            Q2 = M(f'{f}{k}')
            d = smin(d, ellip(Q2, j + up * r[k] * .13, (r[k] * 1.0, r[k] * .955, r[k] * .855), axes(t, up)), 1.6)
    return d


def arm_sdf(P, pose=None, parts=None):
    """P เป็นมิลลิเมตร"""
    T = fk(pose or {})
    memo = {}

    def M(b):
        if b not in memo:
            R, t = T[b]
            memo[b] = (P - t) @ R              # ผกผันของการหมุน+เลื่อน
        return memo[b]
    fo, up = loft(M('fore'), FORE_T), loft(M('arm'), UP_T)
    d = smin(fo, up, 10)
    near = (M('hand')[:, 0] > -45)
    if not near.any():
        return d
    full = P
    idx = np.nonzero(near)[0]
    memo2 = {}

    def Mh(b):
        if b not in memo2:
            R, t = T[b]
            memo2[b] = (full[idx] - t) @ R
        return memo2[b]
    pm = _palm(Mh('hand'))
    pm = smin(pm, ellip(Mh('hand'), (2, 0, -.6), (24, 24.4, 16.4)), 10)
    base = smin(pm, d[idx], 12)
    out = base
    for f in ('index', 'middle', 'ring', 'pinky'):
        out = np.minimum(out, smin(base, _finger(None, f, Mh), 6.5))
    out = np.minimum(out, smin(base, _finger(None, 'thumb', Mh), 12))
    d = d.copy()
    d[idx] = out
    return d


# ---------------------------------------------------------------- น้ำหนักกระดูก
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def weights(P):
    """P มม. -> {กระดูก: น้ำหนัก}  แขนล่างแบ่งบิดเป็น 3 ท่อน (fore, fore1, fore2) ให้ข้อมือหมุนไม่เป็นลูกอม"""
    n = len(P)
    best, who = np.full(n, 1e9), np.full(n, -1)
    names = ['thumb', 'index', 'middle', 'ring', 'pinky']
    info = {}
    for k, f in enumerate(names):
        J = finger_joints(f)
        r = FING[f][3] if f != 'thumb' else TH_R
        ds = []
        for i in range(3):
            t = nrm(J[i + 1] - J[i])
            L = np.linalg.norm(J[i + 1] - J[i])
            s = (P - J[i]) @ t
            c = np.clip(s, 0, L)
            ds.append((np.linalg.norm(P - J[i] - c[:, None] * t, axis=1), s, L))
        dist = np.min([q[0] for q in ds], 0) / r[1]
        info[f] = ds
        m = dist < best
        best[m], who[m] = dist[m], k
    W = {}
    handw = np.ones(n)
    for k, f in enumerate(names):
        me = who == k
        ds = info[f]
        if f == 'thumb':
            s0 = ds[0][1]
            # โคนนิ้วโป้งนุ่ม ๆ เนื้อเนินนิ้วโป้งขยับตาม (ค่อย ๆ จางออกไปทางฝ่ามือ)
            dm = np.minimum(ds[0][0], ds[1][0])
            a0 = sstep(-4, 27, s0) * (1 - sstep(9, 27, dm))
            a0 = np.where((ds[1][1] > 4) & me, 1., a0)
        else:
            a0 = sstep(-5.0, 9.5, ds[0][1]) * me
        a1 = sstep(-5.2, 5.2, ds[1][1]) * me
        a2 = sstep(-4.6, 4.6, ds[2][1]) * me
        a1 = np.minimum(a1, a0)
        a2 = np.minimum(a2, a1)
        W[f + '1'], W[f + '2'], W[f + '3'] = a0 - a1, a1 - a2, a2
        handw = handw - a0
    x = P[:, 0]
    wr = sstep(-17, 15, x)
    el = sstep(-FORE - 30, -FORE + 30, x)
    W['hand'] = np.clip(handw, 0, 1) * wr
    f_ = np.clip(handw, 0, 1) * (1 - wr) * el
    u = np.clip((x + FORE - 30) / (FORE - 47), 0, 1)           # 0 ใกล้ศอก -> 1 ใกล้ข้อมือ
    W['fore'] = f_ * np.clip(1 - u * 2, 0, 1)
    W['fore1'] = f_ * (1 - np.abs(u * 2 - 1))
    W['fore2'] = f_ * np.clip(u * 2 - 1, 0, 1)
    W['arm'] = (1 - el)
    tot = sum(W.values())
    return {k: v / np.maximum(tot, 1e-6) for k, v in W.items()}


def smooth_weights(W, F, n, it=10):
    """เกลี่ยน้ำหนักตามผิว ข้อพับจะไม่มีรอยหยัก"""
    from scipy.sparse import coo_matrix, diags
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    A.data[:] = 1
    A = diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
    K = list(W)
    X = np.stack([W[k] for k in K], 1)
    for _ in range(it):
        X = .5 * X + .5 * (A @ X)
    X /= X.sum(1, keepdims=True)
    return {k: X[:, i] for i, k in enumerate(K)}


def lbs(P, W, T):
    """ผิวตามกระดูกแบบที่เกมใช้"""
    T = {**T, 'fore1': T['fore'], 'fore2': T['fore']}
    out = np.zeros_like(P)
    for b, w in W.items():
        R, t = T[b]
        out += w[:, None] * (P @ R.T + t)
    return out


def lbs_inv_vec(D, W, T):
    T = {**T, 'fore1': T['fore'], 'fore2': T['fore']}
    A = np.zeros((len(D), 3, 3))
    for b, w in W.items():
        A += w[:, None, None] * T[b][0]
    # หมุนกลับด้วยเมทริกซ์เฉลี่ย (ทำให้เป็นมุมฉากก่อน กันตัวเลขระเบิดตรงข้อพับ)
    U_, _, Vt = np.linalg.svd(A)
    R = U_ @ Vt
    return np.einsum('nji,nj->ni', R, D)


CORR = {}         # ชื่อ -> (กระดูก, แกน, มุมสูงสุด)  ข้อโคนนิ้วไม่ต้องแก้ ผิวตามกระดูกสวยอยู่แล้ว
for _f in ('index', 'middle', 'ring', 'pinky'):
    CORR[_f + '2'] = (_f + '2', finger_axis(_f, 1), 1.55)
CORR['thumb3'] = ('thumb3', finger_axis('thumb', 2), 1.1)
CORR['wristF'] = ('hand', V(0, 1, 0), 1.1)        # งอข้อมือลง (ไปทางฝ่ามือ)
CORR['wristB'] = ('hand', V(0, -1, 0), 1.0)       # กระดกข้อมือขึ้น
CORR['elbow'] = ('fore', V(0, 0, -1), 1.9)         # งอศอก: ปลายศอกเป็นสัน ร่องพับด้านในไม่ย่น


def corrective(P, W, name):
    b, ax, a = CORR[name]
    R = rot(ax, a)
    T = fk({b: R})
    X = lbs(P, W, T)
    f = lambda Q: arm_sdf(Q, {b: R})
    move = np.linalg.norm(X - P, axis=1) > .02
    w = W[b] if b in W else 0
    if b == 'fore':
        act = (P[:, 0] > -FORE - 75) & (P[:, 0] < -FORE + 80)
    elif b == 'hand':
        act = (P[:, 0] > -60) & (P[:, 0] < 60)
    else:
        j = joint_pos(b)
        act = np.linalg.norm(P - j, axis=1) < 26
    D = np.zeros_like(P)
    if act.any():
        Y = project(f, X[act], it=7, maxd=8., k=.85)
        D[act] = Y - X[act]
        D = lbs_inv_vec(D, W, T)
        # จางที่ขอบเขต
        if b not in ('fore', 'hand'):
            D *= (1 - sstep(17, 26, np.linalg.norm(P - joint_pos(b), axis=1)))[:, None]
        elif b == 'fore':
            D *= (1 - sstep(50, 75, np.abs(P[:, 0] + FORE)))[:, None]
        else:
            D *= (1 - sstep(36, 60, np.abs(P[:, 0])))[:, None]
    return D


# ---------------------------------------------------------------- เล็บ + เส้นวาดบนผิว
def nail(f, nu=13, nv=15):
    """แผ่นเล็บรูปเม็ดอัลมอนด์ -> จุด, ปกติ, สามเหลี่ยม, uv (u ขวาง -1..1, v 0 โคน..1 ปลาย)"""
    J = finger_joints(f)
    b = f'{f}3'
    t = nrm(J[3] - J[2])
    up = finger_up(f)
    lat = np.cross(up, t)
    L = np.linalg.norm(J[3] - J[2])
    r = (FING[f][3] if f != 'thumb' else TH_R)
    w = r[2] * (.70 if f != 'thumb' else .76)
    s0, s1 = (L * .47, L + .9) if f != 'thumb' else (L * .42, L + .8)
    P = np.zeros((nv, nu, 3))
    uv = np.zeros((nv, nu, 2))
    for j in range(nv):
        v = j / (nv - 1)
        # ขอบ: โคนมน กลางขนาน ปลายเรียวมน
        k = np.sqrt(max(0, 1 - (1 - min(v / .34, 1)) ** 2)) * np.sqrt(max(0, 1 - max((v - .52) / .48, 0) ** 2.4))
        for i in range(nu):
            u = i / (nu - 1) * 2 - 1
            P[j, i] = J[2] + t * (s0 + (s1 - s0) * v) + lat * u * w * max(k, .02)
            uv[j, i] = u * max(k, .02), v
    f0 = lambda Q: arm_sdf(Q)
    q = (P + up * 9).reshape(-1, 3)
    dn = np.zeros(len(q))
    for _ in range(26):                     # ยิงลงหาผิวนิ้ว
        d = f0(q - up * dn[:, None])
        dn += np.clip(d, -.5, 3) * .9
    h = 9 - dn
    vv = uv.reshape(-1, 2)[:, 1]
    top = J[2] @ up + r[2] * .70
    H = q @ up - dn                          # ความสูงผิวจริง
    base = np.interp(vv, [0, .55, 1], [0, 0, 0])
    # โค้งขวางเล็กน้อย และปลายพ้นนิ้วไม่ตกตามเนื้อ
    uu = uv.reshape(-1, 2)[:, 0]
    line = np.poly1d(np.polyfit(vv[(vv > .1) & (vv < .7) & (np.abs(uu) < .4)], H[(vv > .1) & (vv < .7) & (np.abs(uu) < .4)], 1))
    flat = line(vv) - (uu * w) ** 2 * .055
    H = np.maximum(H, flat - 1.1 * np.abs(uu) ** 2 - .25)       # ขอบเล็บไม่ตกข้างนิ้ว (กันปลายแหลม)
    Hn = np.where(vv > .5, flat * sstep(.5, .75, vv) + H * (1 - sstep(.5, .75, vv)), np.maximum(H, flat - .4)) + .38
    Q = q + up * (Hn - q @ up)[:, None]
    T = []
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i
            T += [(a, a + 1, a + nu + 1), (a, a + nu + 1, a + nu)]
    T = np.array(T)
    n = np.zeros_like(Q)
    fn = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]])
    if (fn @ up).mean() < 0:
        T = T[:, ::-1]
        fn = -fn
    for c in range(3):
        np.add.at(n, T[:, c], fn)
    return Q, nrm(n), T, uv.reshape(-1, 2), b


def _bez(p, n=14):
    p = np.asarray(p, float)
    t = np.linspace(0, 1, n)[:, None]
    if len(p) == 3:
        return (1 - t) ** 2 * p[0] + 2 * t * (1 - t) * p[1] + t * t * p[2]
    return (1 - t) ** 3 * p[0] + 3 * t * (1 - t) ** 2 * p[1] + 3 * t * t * (1 - t) * p[2] + t ** 3 * p[3]


def strokes():
    """รอยเส้นปลายเรียวบนผิว: (จุดควบคุมคร่าว ๆ, ทิศที่ยิงเข้าหาผิว, ความกว้างมากสุด มม.)"""
    S = []
    up, dn = V(0, 0, 1), V(0, 0, -1)
    # หลังมือ: ร่องระหว่างโคนนิ้ว ต่อจากเส้นระหว่างนิ้วขึ้นมาหาหลังมือ
    S += [(_bez([(102, -18.6, 0), (93, -17.4, 0), (82, -16.8, 0)]), up, .95), (_bez([(102.5, 1.2, 0), (94, 1.0, 0), (84, 1.0, 0)]), up, .95), (_bez([(94, 20.4, 0), (85, 19.0, 0), (75, 18.0, 0)]), up, .9)]
    # ฝ่ามือ: เส้นลายมือ
    S += [(_bez([(75, -29, 0), (66, -15, 0), (52, -9, 0), (24, -9, 0)], 22), dn, 1.0), (_bez([(73, -28, 0), (66, -13, 0), (52, 6, 0), (45, 23, 0)], 22), dn, .85), (_bez([(65, 32, 0), (73, 17, 0), (71, 2, 0), (81, -8, 0)], 22), dn, .85), (_bez([(1.5, -15, 0), (3.5, -2, 0), (1, 14, 0)], 14), dn, .8)]
    for f in ('index', 'middle', 'ring', 'pinky'):
        J = finger_joints(f)
        lat = np.cross(finger_up(f), nrm(J[3] - J[0]))
        r = FING[f][3]
        for k, w in ((1, .8), (2, .7)):
            S.append((_bez([J[k] - lat * r[k] * .62, J[k] + nrm(J[3] - J[0]) * .8, J[k] + lat * r[k] * .62], 10), dn, w))
        S.append((_bez([J[1] - lat * r[1] * .42 - nrm(J[3] - J[0]) * .6, J[1] + nrm(J[3] - J[0]) * .9, J[1] + lat * r[1] * .30], 9), up, .55))
    J = finger_joints('thumb')
    lat = np.cross(TH_UP, nrm(J[3] - J[2]))
    S.append((_bez([J[2] - lat * 4.6, J[2] + nrm(J[3] - J[2]) * 1.4, J[2] + lat * 3.4], 9), TH_UP, .6))
    return S


def ribbon(path, frm, width):
    """เส้นปลายเรียวแนบผิว -> จุด, ปกติ, สามเหลี่ยม"""
    n = nrm(frm)
    f0 = lambda Q: arm_sdf(Q)
    path = path - n * (path @ n)[:, None] * (1 if abs(n[2]) > .9 else 0)
    q = path + n * 60
    dn = np.zeros(len(q))
    for _ in range(40):
        d = f0(q - n * dn[:, None])
        dn += np.clip(d, -1, 12) * .9
    c = q - n * dn[:, None]
    N = grad(f0, c, .6)
    T = nrm(np.gradient(c, axis=0))
    S = nrm(np.cross(N, T))
    s = np.linspace(0, 1, len(c))
    w = width * .5 * np.sin(np.pi * np.clip(s * .94 + .03, 0, 1)) ** .75
    lift = .16
    Q = np.concatenate([c + S * w[:, None] + N * lift, c - S * w[:, None] + N * lift])
    m = len(c)
    F = []
    for i in range(m - 1):
        F += [(i, i + 1, m + i + 1), (i, m + i + 1, m + i)]
    F = np.array(F)
    fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    if (fn * N[0]).sum() < 0:
        F = F[:, ::-1]
    return Q, np.concatenate([N, N]), F
