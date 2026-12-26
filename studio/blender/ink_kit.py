"""ชุดปั้นฉากลายเส้น: ของตกแต่งครัวไทย/ตลาด เป็นชิ้น ๆ แล้วรวมเป็นเมชตามพื้นผิว + อบแสงลงจุด
พิกัดแบบเกมทั้งหมด (x ขวา, y สูง, z เข้าหากล้อง หน่วยเมตร)

G() = ถังเก็บชิ้นส่วน; ฟังก์ชันของชิ้นคืน list[Piece] แล้ววางด้วย put(G, ชิ้น, x, y, z, ry, s)
"""
import sys, time
from lib import *
import setkit as K

H_ = lambda h: np.array(srgb(h)) if isinstance(h, str) else np.asarray(h, float)
RNG = np.random.default_rng(12)
rnd = lambda a=0., b=1.: float(RNG.uniform(a, b))
pick = lambda q: q[int(RNG.integers(0, len(q)))]


class Piece:
    """ชิ้นเมช: P จุด, F หน้า(สาม/สี่เหลี่ยม -> สามเหลี่ยม), uv, col สี, m พื้นผิว, rid ลายเซ็นต์เส้น"""

    def __init__(s, P, F, uv=None, col='#ffffff', m='flat', line=1., rid=None, sub=None):
        s.P = np.asarray(P, float).reshape(-1, 3)
        T = []
        for f in F:
            T += [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)]
        s.F = np.array(T, int)
        n = len(s.P)
        s.uv = np.zeros((n, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2)
        c = H_(col)
        s.col = np.tile(c, (n, 1)) if c.ndim == 1 else c
        s.m, s.line = m, line
        s.rid = RNG.random(2) if rid is None else np.asarray(rid, float)
        s.sub = sub                       # รหัสย่อยรายจุด (n,2)

    def tf(s, R=None, t=(0, 0, 0), k=1.):
        q = Piece.__new__(Piece)
        q.__dict__ = dict(s.__dict__)
        k = np.asarray(k, float)
        P = s.P * k
        q.P = (P @ np.asarray(R).T if R is not None else P) + np.asarray(t, float)
        q.rid = RNG.random(2)
        return q

    def tint(s, c):
        q = s.tf()
        q.col = s.col * H_(c)
        return q


def ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def move(ps, x=0, y=0, z=0, a=0, s=1., R=None):
    M = ry(a) if R is None else (ry(a) @ R)
    return [p.tf(M, (x, y, z), s) for p in ps]


class G(list):
    def put(s, ps, x=0, y=0, z=0, a=0, k=1., R=None):
        s.extend(move(ps if isinstance(ps, (list, tuple)) else [ps], x, y, z, a, k, R))
        return s


# ---------------------------------------------------------------- รูปทรงพื้นฐาน
def grid(P, wrap=False, **k):
    """P (nv, nu, 3)"""
    nv, nu = P.shape[:2]
    F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu if wrap else nu - 1)]
    uv = k.pop('uv', None)
    if uv is None:
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
        uv = np.stack([u, v], -1)
    return Piece(P, F, uv, **k)


def lathe_(prof, seg=18, uv=(1, 1), cap=True, **k):
    """prof [(r, y)...] จากล่างขึ้นบน"""
    a = np.linspace(0, 2 * np.pi, seg + 1)
    pr = np.array(prof, float)
    P = np.stack([pr[:, :1] * np.sin(a), np.repeat(pr[:, 1:], seg + 1, 1), pr[:, :1] * np.cos(a)], -1)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(pr, axis=0).T))]
    U = np.stack([np.broadcast_to(a / (2 * np.pi) * uv[0], P.shape[:2]), np.broadcast_to((s / max(s[-1], 1e-6))[:, None] * uv[1], P.shape[:2])], -1)
    return grid(P[:, ::1], uv=U, **k)


def box_(x, y, z, m='plank', col='#ffffff', uvs=1.2, sub=.22, ofs=None, faces='xXyYzZ', **k):
    """กล่องลายไม้ตามด้านยาว (u ขวาง, v ตามยาว)"""
    a = np.array([[x[0], x[1]], [y[0], y[1]], [z[0], z[1]]], float)
    L = a[:, 1] - a[:, 0]
    g = int(np.argmax(L))
    ofs = (rnd(), rnd()) if ofs is None else ofs
    P, F, UV = [], [], []
    for ax in range(3):
        for sd in (0, 1):
            if 'xXyYzZ'[ax * 2 + sd] not in faces:
                continue
            o = [i for i in range(3) if i != ax]
            nu, nv = [max(1, int(math.ceil(L[i] / sub))) for i in o]
            b = len(P)
            for j in range(nv + 1):
                for i in range(nu + 1):
                    p = np.zeros(3)
                    p[ax] = a[ax, sd]
                    p[o[0]] = a[o[0], 0] + L[o[0]] * i / nu
                    p[o[1]] = a[o[1], 0] + L[o[1]] * j / nv
                    P.append(p)
                    w = [p[o[0]], p[o[1]]]
                    if o[1] != g and o[0] == g:
                        w = w[::-1]
                    UV.append((w[0] * uvs + ofs[0] + ax * .31, w[1] * uvs + ofs[1]))
            flip = (ax == 1) ^ (sd == 0)
            for j in range(nv):
                for i in range(nu):
                    q = [b + j * (nu + 1) + i, b + j * (nu + 1) + i + 1, b + (j + 1) * (nu + 1) + i + 1, b + (j + 1) * (nu + 1) + i]
                    F.append(q[::-1] if flip else q)
    return Piece(P, F, UV, col, m, **k)


def tube_(path, r, seg=7, closed=False, **k):
    p = np.asarray(path, float)
    n = len(p)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    T = np.gradient(p, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 1, 0.]) if abs(T[0][1]) < .9 else np.array([1., 0, 0])
    P = np.zeros((n, seg + 1, 3))
    a = np.linspace(0, 2 * np.pi, seg + 1)
    for i in range(n):
        s = np.cross(T[i], up)
        s /= np.linalg.norm(s) + 1e-9
        up = np.cross(s, T[i])
        P[i] = p[i] + r[i] * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * up)
    return grid(P[:, ::-1], **k)


def disc(r, y=0, seg=20, flip=False, **k):
    return lathe_([(0, y), (r, y)][::-1 if not flip else 1], seg, **k)


def patch(r, a0, a1, y0, y1, uv, seg=6, m='label', **k):
    """แผ่นป้ายโค้งบนขวด"""
    a = np.linspace(a0, a1, seg + 1)
    P = np.stack([np.stack([np.sin(a) * r, np.full(seg + 1, y), np.cos(a) * r], -1) for y in (y0, y1)])
    u = np.linspace(uv[0], uv[2], seg + 1)
    U = np.stack([np.stack([u, np.full(seg + 1, v)], -1) for v in (uv[1], uv[3])])
    return grid(P, uv=U, m=m, **k)


def cell(i):
    """ช่องป้ายที่ i (0-15) -> u0,v0,u1,v1 (v นับจากล่าง)"""
    x, y = i % 4, i // 4
    e = .004
    return x / 4 + e, 1 - (y + 1) / 4 + e, (x + 1) / 4 - e, 1 - y / 4 - e


# ---------------------------------------------------------------- ของใช้
def jar(h=.14, r=.045, fill='#b98a4a', lid='#8a2f2a', label=None, full=.72):
    g = '#b9c4bf'
    o = [lathe_([(0, 0), (r * .92, .001), (r, .010), (r, h * full)], 16, col=fill), lathe_([(r, h * full), (r, h * .78), (r * .82, h * .86), (r * .82, h * .90)], 16, col=g),
         lathe_([(r * .90, h * .86), (r * .92, h * .87), (r * .92, h * .985), (r * .84, h), (0, h)], 16, col=lid)]
    o.append(patch(r * 1.012, .75, .95, h * .10, h * .74, (0, 0, 0, 0), 2, 'flat', col='#fbf6ea', line=0))
    if label is not None:
        o.append(patch(r * 1.02, -.72, .52, h * .16, h * .16 + r * 1.22, cell(label)))
    return o


def bottle(h=.24, r=.032, col='#4a1f12', cap='#c9302c', label=4, neck=.36):
    o = [lathe_([(0, 0), (r * .92, .001), (r, .008), (r, h * (1 - neck) * .92), (r * .80, h * (1 - neck)), (r * .40, h * (1 - neck * .62)), (r * .36, h * .90)], 16, col=col), lathe_([(r * .46, h * .885), (r * .46, h * .985), (r * .36, h), (0, h)], 12, col=cap), patch(r * 1.015, .85, 1.08, h * .06, h * .58, (0, 0, 0, 0), 2, 'flat', col=H_(col) * .4 + .32, line=0)]
    if label is not None:
        o.append(patch(r * 1.02, -.95, .72, h * .12, h * .12 + r * 1.7, cell(label)))
    return o


def claypot(r=.10, h=.13, lid=True, col='#ffffff', m='clay'):
    p = [(0, 0), (r * .55, 0), (r * .86, h * .20), (r, h * .48), (r * .90, h * .74), (r * .72, h * .86), (r * .78, h * .95), (r * .74, h), (r * .64, h * .93)]
    o = [lathe_(p, 22, (2, 1), m=m, col=col)]
    if lid:
        o.append(lathe_([(r * .76, h * .97), (r * .70, h * 1.05), (r * .30, h * 1.18), (r * .10, h * 1.20), (r * .13, h * 1.30), (0, h * 1.33)], 20, (2, 1), m=m, col=col))
    for s in (1, -1):
        o.append(tube_([(s * r * .92, h * .72, -.018), (s * r * 1.16, h * .76, -.012), (s * r * 1.16, h * .76, .012), (s * r * .92, h * .72, .018)], .008, 6, m=m, col=col))
    return o


def bigjar(r=.21, h=.46, col='#8a5a3c', wood=True):
    o = [lathe_([(0, 0), (r * .62, 0), (r * .92, h * .24), (r, h * .52), (r * .86, h * .80), (r * .60, h * .92), (r * .66, h), (r * .58, h)], 26, (3, 1.5), m='clay', col=col)]
    for k in (.62, .70):
        o.append(lathe_([(r * .985, h * k), (r * 1.012, h * (k + .012)), (r * .965, h * (k + .026))], 26, m='flat', col='#5a3524'))
    if wood:
        o.append(lathe_([(0, h * 1.0), (r * .70, h * 1.0), (r * .70, h * 1.05), (0, h * 1.05)], 22, (1, .6), m='plank', col='#e9cda8'))
        o.append(lathe_([(0, h * 1.05), (.016, h * 1.05), (.022, h * 1.12), (0, h * 1.14)], 10, m='plank', col='#e9cda8'))
    return o


def basket(r0=.10, r1=.14, h=.13, handle=False, col='#ffffff', uv=(3, .8), seg=22):
    o = [lathe_([(0, .004), (r0, 0), (r0 * .55 + r1 * .45 + h * .06, h * .5), (r1, h)], seg, uv, m='weave', col=col), lathe_([(r1 * .985, h), (r1 * .80, h * .45), (0, h * .28)], seg, uv, m='weave', col=np.array([.42, .36, .30]) * H_(col))]
    a = np.linspace(0, 2 * np.pi, seg + 1)
    o.append(tube_(np.c_[np.sin(a) * r1, np.full(seg + 1, h), np.cos(a) * r1], .008, 6, m='flat', col='#a87a3c'))
    o.append(tube_(np.c_[np.sin(a) * r0 * 1.02, np.full(seg + 1, .006), np.cos(a) * r0 * 1.02], .007, 6, m='flat', col='#8a6230'))
    if handle:
        t = np.linspace(0, np.pi, 16)
        o.append(tube_(np.c_[np.cos(t) * r1, h + np.sin(t) * r1 * 1.25, t * 0], .008, 6, m='flat', col='#9a6e34'))
    return o


def kradong(r=.22):
    """กระด้งแขวน (หน้าหันไป +z)"""
    a = np.linspace(0, 2 * np.pi, 31)
    R = np.array([0, .4, .8, 1.])[:, None] * r
    P = np.stack([R * np.sin(a), R * np.cos(a), np.broadcast_to(np.array([0, .002, .006, .02])[:, None], (4, 31))], -1)
    U = np.stack([R * np.sin(a) * 3.2 + .5, R * np.cos(a) * 3.2 + .5], -1)
    return [grid(P, uv=U, m='weave'), tube_(np.c_[np.sin(a) * r, np.cos(a) * r, np.full(31, .018)], .011, 6, m='flat', col='#94682f')]


def chilies(n=46, L=.30, col=('#a81f1c', '#c93226', '#7d1518', '#8f1f1a')):
    """พวงพริกแห้ง ห้อยจากจุด (0,0,0) ลงล่าง"""
    o = [tube_([(0, 0, 0), (0, -L * .2, 0)], .003, 5, col='#a98b5c')]
    for i in range(n):
        t = (i + .5) / n
        a, y = i * 2.4, -.04 - t * L * .74
        l, b = rnd(.055, .085), rnd(.2, .9)
        r = .010 + .030 * math.sin(math.pi * min(1, t * .8 + .22))
        d = np.array([math.sin(a), 0, math.cos(a)])
        p0 = np.array([0, y, 0]) + d * r * .4
        q = [p0, p0 + d * r * b + [0, -l * .35, 0], p0 + d * r * (b + .25) + [0, -l * .75, 0], p0 + d * r * b * .9 + [0, -l * 1.08, 0]]
        o.append(tube_(q, [.0035, .0075, .0055, .0006], 5, col=pick(col), line=.8))
    return o


def garlics(n=12, L=.34):
    o = [tube_([(0, 0, 0), (0, -L * .3, .004), (0, -L, 0)], .007, 6, col='#cdb98c')]
    for i in range(n):
        a, y = i * 2.3, -.05 - i / n * (L - .03)
        c = np.array([math.sin(a) * .026, y, math.cos(a) * .026])
        o += move([lathe_([(0, -.022), (.017, -.018), (.024, -.004), (.018, .010), (.006, .020), (.003, .032)], 9, col=pick(['#f0e6d6', '#e8dcc8', '#e9d3cf']), line=.8)], *c, a)
    return o


def ladle(kind=0, L=.30, col='#c3c9cf'):
    """เครื่องครัวแขวน ห้อยลงจาก (0,0,0)"""
    w = '#7a4a2a' if kind % 2 else col
    o = [tube_([(0, 0, 0), (0, -L * .72, 0)], .0055, 7, col=w)]
    if kind == 0:
        o.append(Piece(*_bowl(.043, .5), col=col).tf(rx(1.35), (0, -L * .84, .012)))
    elif kind == 1:
        P = [(-.030, -L * .70, 0), (.030, -L * .70, 0), (.038, -L, .008), (-.038, -L, .008)]
        o.append(Piece(P + [(x, y, z - .003) for x, y, z in P], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 5, 6, 2)], col=col))
    elif kind == 2:
        a = np.linspace(0, 2 * np.pi, 19)
        R = np.array([0, .035, .055])[:, None]
        o.append(grid(np.stack([R * np.sin(a), -L * .86 + R * np.cos(a), np.broadcast_to(np.array([-.012, -.006, .004])[:, None], (3, 19))], -1), col='#9fa7ad'))
        o.append(tube_(np.c_[np.sin(a) * .056, -L * .86 + np.cos(a) * .056, a * 0 + .004], .004, 5, col='#e0e4e6'))
    else:
        for x in (-.014, 0, .014):
            o.append(tube_([(x * .2, -L * .68, 0), (x, -L * .78, 0), (x, -L, 0)], .003, 5, col=col))
    return o


def _bowl(r, d, n=5, seg=14):
    a = np.linspace(0, 2 * np.pi, seg + 1)
    P = []
    for t in np.linspace(0, np.pi / 2, n):
        P.append(np.stack([np.sin(a) * r * np.sin(t), np.full(seg + 1, -math.cos(t) * r * d), np.cos(a) * r * np.sin(t)], -1))
    P = np.array(P)
    p = grid(P)
    return p.P, p.F.tolist(), p.uv


def bowl(r=.09, h=.06, col='#c93c4a', inner=None, foot=True):
    c = H_(col)
    return [lathe_([(0, .002), (r * .45, 0), (r * .50, .006), (r * .82, h * .45), (r, h), (r * 1.05, h * 1.01)], 22, col=c), lathe_([(r * 1.05, h * 1.01), (r * .96, h * .98), (r * .78, h * .46), (r * .4, h * .12), (0, h * .10)], 22, col=H_(inner) if inner else c * .72)]


def plate(r=.12, col='#f2efe8', rim='#6f8fae'):
    return [lathe_([(0, 0), (r * .55, 0), (r * .95, .013), (r, .017)], 26, col=col), lathe_([(r, .017), (r * .95, .016)], 26, col=rim), lathe_([(r * .95, .016), (r * .60, .005), (0, .004)], 26, col=col)]


def pan(r=.12, col='#3a3634', L=.18):
    """กระทะ/หม้อแขวน หน้าหัน +z ห้อยจาก (0,0,0)"""
    o = move([lathe_([(0, -.018), (r * .82, -.018), (r, .012), (r * .97, .014), (r * .80, -.012), (0, -.012)], 24, col=col)], 0, -L - r, 0, R=rx(math.pi / 2))
    o.append(tube_([(0, 0, 0), (0, -L * .5, .006), (0, -L - .004, .010)], [.006, .010, .010], 7, col=H_(col) * .8))
    return o


def leafpot(n=26, H=.24, spread=.16, leaf=.055, cols=('#3f7f33', '#5c9b3e', '#2f6a2c', '#86bb52'), pot='#b5694a', flower=None, r=.06):
    o = [lathe_([(0, 0), (r * .72, 0), (r, r * 1.35), (r * 1.10, r * 1.40), (r * 1.10, r * 1.65), (r * .96, r * 1.65), (r * .9, r * 1.4), (0, r * 1.4)], 18, (2, 1), m='clay', col=np.minimum(H_(pot) * 1.9, 1))] if pot else []
    y0 = r * 1.4 if pot else 0
    for i in range(n):
        a, t = i * 2.4 + rnd(-.3, .3), rnd(.15, 1)
        d = np.array([math.sin(a), 0, math.cos(a)])
        c = np.array([0, y0, 0]) + d * spread * t * .55 + [0, H * (1.05 - t * .55) * rnd(.6, 1), 0]
        o.append(leaf_(leaf * rnd(.8, 1.25), pick(cols)).tf(ry(a) @ rx(rnd(.15, 1.0)), c))
        if i % 3 == 0:
            o.append(tube_([(0, y0, 0), c * .6 + np.array([0, y0 * .4, 0]), c], .0025, 4, col='#3c6a2e', line=.5))
    if flower:
        for i in range(max(5, n // 3)):
            a, t = i * 2.4 + .8, rnd(.2, .9)
            c = np.array([math.sin(a) * spread * t * .7, y0 + H * rnd(.75, 1.15), math.cos(a) * spread * t * .7])
            o += move(blossom(rnd(.016, .026), pick(flower)), *c, a, R=rx(rnd(.2, 1.)))
    return o


def leaf_(L, col, w=.42, bend=.35):
    t = np.array([0, .18, .45, .75, 1.])
    ww = np.array([.02, .75, 1., .62, 0.]) * L * w
    y = bend * L * (t - t * t * 1.5)
    P = np.stack([np.stack([-ww, y + ww * .25, t * L], -1), np.stack([ww * 0, y, t * L], -1), np.stack([ww, y + ww * .25, t * L], -1)], 1)
    c = H_(col)
    cc = np.tile(c, (15, 1)) * np.tile(np.array([1.12, .80, .96]), 5)[:, None]
    return grid(P, col=cc, line=.7)


def blossom(r, col):
    o = []
    for i in range(5):
        a = i * 2 * math.pi / 5
        o.append(leaf_(r, col, .55, .2).tf(ry(a)))
    o.append(lathe_([(r * .22, 0), (r * .2, r * .16), (0, r * .22)], 8, col='#f2c23e', line=.5))
    return o


def hang_cloth(w, h, m='gingham', uvs=2.2, folds=5, amp=.018, tie=None, nu=30, nv=9, col='#ffffff', tip=False):
    """ผ้าแขวน: ขอบบนที่ y=0 กว้าง w ยาว h; tie = (สัดส่วนสูงที่รวบ, ด้าน -1/1, แคบเหลือ); tip = ชายสามเหลี่ยม"""
    U, V_ = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
    P, T = [], []
    ph = rnd(0, 6)
    for v in V_:
        k, sh = 1., 0.
        if tie:
            q = max(0, 1 - abs(v - tie[0]) / (.62 if v < tie[0] else .5)) ** 1.2
            k, sh = 1 - (1 - tie[2]) * q, tie[1] * (1 - tie[2]) * q * .5
        x = (U - .5) * k + sh
        z = amp * (np.sin(U * folds * 2 * np.pi + ph) + .4 * np.sin(U * folds * 4.6 * np.pi + ph * 2 + v)) * (.35 + .65 * v if not tie else 1)
        L = h * (1 - np.abs(U - .5) * (1.64 if tip else 0))
        P.append(np.stack([x * w, -v * L, z], -1))
        T.append(np.stack([U * w * uvs, 1 - v * L * uvs], -1))
    return [grid(np.array(P)[::-1], uv=np.array(T)[::-1], m=m, col=col)]


def shelf(x0, x1, y, z0, z1, t=.028, col='#d9c0a8', brackets=True, sgn=1):
    o = [box_((x0, x1), (y - t, y), (z0, z1), col=col)]
    if brackets:
        for x in np.linspace(x0 + .10, x1 - .10, max(2, int((x1 - x0) / .7) + 1)):
            o.append(box_((x - .014, x + .014), (y - t - .15, y - t), (z0, z0 + .022), col=col))
            P = [(x - .012, y - t, z0 + .02), (x - .012, y - t, z1 - .03), (x - .012, y - t - .13, z0 + .02)]
            o.append(Piece(P + [(x + .012, b, c) for _, b, c in P], [(0, 1, 2), (5, 4, 3), (1, 4, 5, 2), (0, 3, 4, 1)], col=H_(col) * .55, m='plank'))
    return o


def cabinet(x0, x1, y1, z0, z1, doors=3, lattice=True, col='#cda58a'):
    """ตู้เตี้ยไม้แกะลาย หน้า +z"""
    o = [box_((x0 - .02, x1 + .02), (y1 - .035, y1), (z0, z1 + .025), col=H_(col) * 1.05), box_((x0, x1), (.06, y1 - .035), (z0, z1 - .02), col=H_(col) * .55)]
    w = (x1 - x0) / doors
    for i in range(doors + 1):
        x = x0 + i * w
        o.append(box_((x - .022, x + .022), (.0, y1 - .035), (z1 - .03, z1), col=col))
    for y in (.09, y1 - .075, y1 - .24):
        o.append(box_((x0, x1), (y - .02, y + .02), (z1 - .028, z1 - .002), col=col))
    for i in range(doors):
        a, b = x0 + i * w + .03, x0 + (i + 1) * w - .03
        o.append(box_((a, b), (y1 - .215, y1 - .098), (z1 - .024, z1 - .008), col=H_(col) * .92))
        o.append(tube_([((a + b) / 2 - .035, y1 - .156, z1 - .006), ((a + b) / 2 - .03, y1 - .160, z1 + .018), ((a + b) / 2 + .03, y1 - .160, z1 + .018), ((a + b) / 2 + .035, y1 - .156, z1 - .006)], .005, 6, col='#3a2a22'))
        if lattice:                                        # บานฉลุลายดอก
            cx, cy, hw, hh = (a + b) / 2, (.11 + y1 - .26) / 2, (b - a) / 2, (y1 - .37) / 2
            for s in (-1, 1):
                for k in np.linspace(-1.4, 1.4, 6):
                    q = np.array([(cx + t * hw, cy + (k + s * t * .8) * hh) for t in np.linspace(-1, 1, 9)])
                    q = q[(np.abs(q[:, 1] - cy) <= hh)]
                    if len(q) > 1:
                        o.append(tube_(np.c_[q, np.full(len(q), z1 - .014)], .0075, 5, col=H_(col) * .80, m='plank'))
            o.append(tube_(np.c_[cx + np.sin(np.linspace(0, 6.284, 17)) * hw * .52, cy + np.cos(np.linspace(0, 6.284, 17)) * hw * .52, np.full(17, z1 - .008)], .010, 6, col=col, m='plank'))
    return o


def stool(r=.16, h=.42, col='#e2c4a4'):
    o = [lathe_([(0, h - .03), (r, h - .03), (r, h), (0, h)], 22, (1, .5), m='plank', col=col)]
    for i in range(4):
        a = i * math.pi / 2 + .78
        o.append(tube_([(math.sin(a) * r * .7, h - .03, math.cos(a) * r * .7), (math.sin(a) * r * 1.05, 0, math.cos(a) * r * 1.05)], .016, 6, m='plank', col=H_(col) * .8))
    return o


def firewood(n=16, L=.42, w=.5):
    o = []
    row, i, y = 7, 0, .03
    while i < n:
        for k in range(row):
            if i >= n:
                break
            r = rnd(.026, .036)
            x = (k - (row - 1) / 2) * .068 + rnd(-.006, .006)
            z = rnd(-.03, .03)
            o.append(tube_([(x, y, -L / 2 + z), (x + rnd(-.006, .006), y, L / 2 + z)], r, 8, m='plank', col=pick(['#c79a78', '#a87d60', '#d9b08c'])))
            for s in (-1, 1):
                a = np.linspace(0, 2 * np.pi, 9)
                P = np.stack([np.stack([x + np.sin(a) * r * q, y + np.cos(a) * r * q, np.full(9, z + s * L / 2)], -1) for q in (0, .55, 1)])
                o.append(grid(P if s > 0 else P[:, ::-1], col=np.repeat(np.array([H_('#c99a62'), H_('#e3bf87'), H_('#a8784a')]), 9, 0)))
            i += 1
        y += .058
        row -= 1
    return o


def lamp(col='#d9b36a'):
    """โคมไฟสานห้อย"""
    return [tube_([(0, 0, 0), (0, -.42, 0)], .004, 5, col='#2a1c14'), lathe_([(.17, -.62), (.15, -.52), (.06, -.43), (.012, -.42)], 22, (3, 1), m='weave', col='#ffffff'), lathe_([(.162, -.62), (.14, -.525), (.05, -.44)][::-1], 22, (3, 1), m='weave', col='#a9835a'), lathe_([(0, -.60), (.030, -.585), (.034, -.55), (.018, -.50), (.014, -.46)], 12, col='#fff0c0', rid=(.5, .5))]


def awning(w, d, drop, cols=('#c9434a', '#f3e9dc'), n=9, sag=.05):
    """กันสาดผ้าใบลายทาง จากขอบหลัง (0,0,0) ลาดลงมาด้านหน้า +z"""
    o = []
    for i in range(n):
        a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
        P = []
        for v in np.linspace(0, 1, 7):
            P.append([(x, -drop * v - sag * math.sin(math.pi * v), d * v) for x in np.linspace(a, b, 3)])
        P.append([(x, -drop - .15 - (.03 if k == 1 else 0), d + .006) for k, x in enumerate(np.linspace(a, b, 3))])
        P = np.array(P)
        o.append(grid(P[::-1], col=cols[i % len(cols)], rid=(.5, .5), line=.7))
        o.append(grid(P - [0, .004, 0], col=H_(cols[i % len(cols)]) * .62, rid=(.5, .5), line=.7))
    return o


def crate(w=.46, h=.18, d=.32, col='#e6c79c'):
    o = []
    for z in (-d / 2, d / 2 - .012):
        for y in (.0, .066, .132):
            if y + .05 <= h + .02:
                o.append(box_((-w / 2, w / 2), (y, y + .054), (z, z + .012), col=col, sub=.3))
    for x in (-w / 2, w / 2 - .012):
        for y in (.0, .066, .132):
            if y + .05 <= h + .02:
                o.append(box_((x, x + .012), (y, y + .054), (-d / 2 + .012, d / 2 - .012), col=H_(col) * .9, sub=.3))
    for x in (-w / 2 + .02, w / 2 - .04):
        for z in (-d / 2 + .012, d / 2 - .032):
            o.append(box_((x, x + .02), (0, h), (z, z + .02), col=H_(col) * .8))
    o.append(box_((-w / 2 + .01, w / 2 - .01), (.004, .014), (-d / 2 + .01, d / 2 - .01), col=H_(col) * .5, faces='Y'))
    return o


# ---------------------------------------------------------------- ผักผลไม้ในฉาก (ของไกล ๆ)
def tomato(r=.033, col='#d8372b'):
    return [lathe_([(0, 0), (r * .6, r * .06), (r, r * .75), (r * .8, r * 1.35), (r * .25, r * 1.52), (0, r * 1.45)], 12, col=col, line=.8), *[leaf_(r * .75, '#3e7a34', .3).tf(ry(i * 1.26), (0, r * 1.48, 0)) for i in range(5)]]


def roundveg(r=.036, col='#e0c9a0', sq=1., top=None):
    o = [lathe_([(0, 0), (r * .55, r * .05), (r * .97, r * .6 * sq), (r * .92, r * 1.15 * sq), (r * .4, r * 1.7 * sq), (r * .12, r * 1.95 * sq), (0, r * 1.95 * sq)], 12, col=col, line=.8)]
    if top:
        o.append(tube_([(0, r * 1.85 * sq, 0), (r * .1, r * 2.4 * sq, 0)], [r * .14, r * .05], 5, col=top, line=.6))
    return o


def longveg(L=.17, r=.018, col='#d9752a', tip='#4a8a36', bend=.1):
    t = np.linspace(0, 1, 8)
    p = np.c_[(t - .5) * L, r + bend * L * (t - .5) ** 2, t * 0]
    rr = r * np.array([.35, .86, 1, .95, .82, .62, .38, .08])
    o = [tube_(p, rr, 9, col=col, line=.8)]
    if tip:
        o += [leaf_(L * .28, tip, .22).tf(ry(-math.pi / 2 + k), (-L * .5, r, 0)) for k in (-.4, 0, .4)]
    return o


def cabbage(r=.085, cols=('#5e9a45', '#86bb58', '#a9d274', '#c9e397'), n=22):
    o = [lathe_([(0, 0), (r * .5, r * .05), (r * .72, r * .6), (r * .5, r * 1.1), (0, r * 1.2)], 14, col=cols[-1])]
    for i in range(n):
        t = i / n
        a = i * 2.4
        L = r * (1.35 - .55 * t)
        o.append(leaf_(L, cols[min(len(cols) - 1, int(t * len(cols)))], .62, .6).tf(ry(a) @ rx(-.45 - 1.0 * t), (math.sin(a) * r * .18, r * (.10 + .15 * t), math.cos(a) * r * .18)))
    return o


def bunch(n=14, L=.24, cols=('#4e9138', '#6fae45', '#3a7430'), leafy=True, tie='#c9302c'):
    """ผักกำ (วางนอน ปลายไปทาง +x)"""
    o = []
    for i in range(n):
        a = rnd(-.20, .20)
        y, z = rnd(.004, .030), rnd(-.022, .022)
        e = np.array([L * rnd(.55, 1), y + rnd(0, .03), z + a * L])
        o.append(tube_([(-L * .35, y, z * .6), (0, y, z * .7), e], [.004, .004, .0025], 5, col=pick(cols), line=.6))
        if leafy:
            for k in range(3):
                o.append(leaf_(L * rnd(.16, .26), pick(cols), .5).tf(ry(math.pi / 2 - a * 3 + rnd(-.9, .9)), e * [1 - k * .12, 1, 1]))
    if tie:
        o.append(lathe_([(.030, -.006), (.032, 0), (.030, .006)], 10, col=tie).tf(rz(math.pi / 2), (0, .018, 0), (1, 1, 1)))
    return o


def pumpkin(r=.11, col='#d98a34'):
    seg = 32
    a = np.linspace(0, 2 * np.pi, seg + 1)
    k = 1 - .10 * np.abs(np.cos(a * 4)) ** 3
    P = []
    for t in np.linspace(.02, np.pi - .02, 9):
        P.append(np.stack([np.sin(a) * r * np.sin(t) * k, np.full(seg + 1, r * .62 * (1 - math.cos(t)) * .96), np.cos(a) * r * np.sin(t) * k], -1))
    c = np.tile(H_(col), (9 * (seg + 1), 1)) * np.tile(.70 + .36 * np.clip((k - .9) / .1, 0, 1), 9)[:, None]
    return [grid(np.array(P), col=c), tube_([(0, r * 1.14, 0), (.005, r * 1.32, .004), (.016, r * 1.44, .008)], [.014, .010, .012], 7, col='#7c6a3a')]


def heap(fn, n, w, d, y=0., layers=2, step=.045, tilt=True):
    """กองของ: เรียงสุ่มในกรอบ w x d"""
    o = []
    for l in range(layers):
        k = max(1, int(n * (1 - .35 * l)))
        nx = max(1, int(round(math.sqrt(k * w / d))))
        nz = max(1, int(math.ceil(k / nx)))
        for i in range(nx):
            for j in range(nz):
                x = (i + .5 + (l % 2) * .4 - .2 * (l % 2)) / nx * w - w / 2 + rnd(-.12, .12) * w / nx
                z = (j + .5) / nz * d - d / 2 + rnd(-.12, .12) * d / nz
                R = rx(rnd(-.4, .4)) @ rz(rnd(-.4, .4)) if tilt else None
                o += move(fn(), x * (1 - .1 * l), y + l * step, z * (1 - .1 * l), rnd(0, 6.28), rnd(.9, 1.1), R)
    return o


# ---------------------------------------------------------------- รวม + อบแสง + ส่งออก
TEXSET = {'flat': None, 'label': 'ink_labels', 'wall': 'ink_wall', 'plank': 'ink_plank', 'floor': 'ink_floor', 'weave': 'ink_weave', 'gingham': 'ink_gingham', 'thaicloth': 'ink_thaicloth', 'brick': 'ink_brick', 'clay': 'ink_clay', 'garden': 'ink_garden', 'foliage': 'ink_foliage', 'table': 'ink_table', 'board': 'ink_board', 'ground': 'ink_ground', 'roof': 'ink_roof'}


def setmat(n):
    """วัสดุสำหรับอบแสง (สีจุด x พื้นผิว) ตัวเกมสร้างวัสดุลายเส้นเองจากชื่อ"""
    m = bpy.data.materials.get('bg_' + n)
    if m:
        return m
    m = bpy.data.materials.new('bg_' + n)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 1
    b.inputs['Specular IOR Level'].default_value = 0
    a = t.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Color'
    if TEXSET[n]:
        i = t.nodes.new('ShaderNodeTexImage')
        i.image = bpy.data.images.load(os.path.join(TEX, TEXSET[n] + '.webp'), check_existing=True)
        x = t.nodes.new('ShaderNodeMix')
        x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
        x.inputs[0].default_value = 1
        t.links.new(i.outputs[0], x.inputs[6])
        t.links.new(a.outputs[0], x.inputs[7])
        t.links.new(x.outputs[2], b.inputs['Base Color'])
    else:
        t.links.new(a.outputs[0], b.inputs['Base Color'])
    return m


def build(parts, name, light=True, crease=38):
    """รวมชิ้นตามพื้นผิวเป็นเมช <name>__<พื้นผิว>"""
    out = []
    for m in sorted({p.m for p in parts}):
        ps = [p for p in parts if p.m == m]
        b, F = 0, []
        for p in ps:
            F.append(p.F + b)
            b += len(p.P)
        F = np.concatenate(F)
        P = np.concatenate([p.P for p in ps])
        uv = np.concatenate([p.uv for p in ps])
        col = np.concatenate([p.col for p in ps])
        reg = np.concatenate([np.c_[np.tile(p.rid, (len(p.P), 1)) if p.sub is None else p.sub, np.zeros(len(p.P)), np.full(len(p.P), p.line)] for p in ps])
        P2 = np.c_[P[:, 0], -P[:, 2], P[:, 1]]
        k = np.linalg.norm(np.cross(P2[F[:, 1]] - P2[F[:, 0]], P2[F[:, 2]] - P2[F[:, 0]]), axis=1) > 1e-10
        F = F[k]
        me = bpy.data.meshes.new(f'{name}__{m}')
        me.from_pydata(P2.tolist(), [], F.tolist())
        me.materials.append(setmat(m))
        lay = me.uv_layers.new(name='UVMap')
        lay.data.foreach_set('uv', uv[F.ravel()].astype(np.float32).ravel())
        me.polygons.foreach_set('use_smooth', [True] * len(F))
        me.set_sharp_from_angle(angle=math.radians(crease))
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(P))].astype(np.float32).ravel())
        r = me.attributes.new('_REGION', 'FLOAT_COLOR', 'POINT')
        r.data.foreach_set('color', reg.astype(np.float32).ravel())
        me.update()
        o = bpy.data.objects.new(me.name, me)
        link(o)
        out.append(o)
    return out


def bake_vertex(objs, spp=48, scale=1.):
    """อบแสงกระจายลงจุด -> แอตทริบิวต์ _LIGHT (ความสว่างของผิวขาว / scale)"""
    sc = K.cycles(spp, 4)
    t0 = time.time()
    for o in objs:
        me = o.data
        a = me.color_attributes.new('Bake', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = a
        only(o)
        b = sc.render.bake
        b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
        b.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type='DIFFUSE')
        n = len(me.vertices)
        L = np.empty(n * 4, np.float32)
        me.color_attributes['Bake'].data.foreach_get('color', L)
        L = L.reshape(n, 4)[:, :3]
        me.color_attributes.remove(me.color_attributes['Bake'])
        me.color_attributes.active_color = me.color_attributes['Color']
        # เกลี่ยจุดรบกวนเล็กน้อยกับเพื่อนบ้าน
        e = np.empty(len(me.edges) * 2, np.int32)
        me.edges.foreach_get('vertices', e)
        e = e.reshape(-1, 2)
        d = np.zeros(n)
        np.add.at(d, e.ravel(), 1)
        for _ in range(2):
            s = np.zeros((n, 3))
            np.add.at(s, e[:, 0], L[e[:, 1]])
            np.add.at(s, e[:, 1], L[e[:, 0]])
            L = np.where(d[:, None] > 0, .5 * L + .5 * s / np.maximum(d, 1)[:, None], L)
        r = me.attributes.new('_LIGHT', 'FLOAT_COLOR', 'POINT')
        r.data.foreach_set('color', np.c_[np.sqrt(np.clip(L / 4., 0, 1)), np.ones(n)].astype(np.float32).ravel())
    print(f'อบแสง {len(objs)} ชิ้น {sum(len(o.data.vertices) for o in objs)} จุด {time.time() - t0:.0f}s', flush=True)


def strip_images():
    """ไม่ฝังภาพใน .glb (เกมโหลดภาพพื้นผิวเองครั้งเดียว ใช้ร่วมกันทุกฉาก)"""
    for m in bpy.data.materials:
        if m.name.startswith('bg_') and m.node_tree:
            for n in [n for n in m.node_tree.nodes if n.type in ('TEX_IMAGE', 'MIX', 'VERTEX_COLOR')]:
                m.node_tree.nodes.remove(n)
