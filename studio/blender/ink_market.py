"""ตลาดเช้าในหมู่บ้าน (ฉากลายเส้น) -> assets/models/ink_market.glb
python ink_market.py [spp]     ถนนหินทอดตามแกน z; แผงผักฝั่ง x- แผงเนื้อฝั่ง x+ (หน้าเคาน์เตอร์ x=±1.30 สูง .78 กลางแผง z=0) คนขายยืนที่ x=±2.42"""
from ink_kit import *

CX, CY = 1.30, .78


def H2(c, k):
    return np.clip(H_(c) * k, 0, 1)


def lump(rx_, ry_, rz_, col, seg=16, n=8, bump=.06, m='flat', uvs=1., line=1., seed=None):
    """ก้อนมน (ก้นอยู่ y=0)"""
    k = np.random.default_rng(int(rnd(0, 1e6)) if seed is None else seed)
    ph = k.random(6) * 6.28
    a, t = np.linspace(0, 2 * np.pi, seg + 1), np.linspace(.001, np.pi - .001, n + 1)
    A, T_ = np.meshgrid(a, t)
    r = 1 + bump * (np.sin(2 * A + ph[0]) * np.sin(T_) + .7 * np.sin(3 * A + ph[1] + 2 * T_) * np.sin(T_) + .5 * np.sin(5 * A + ph[2]) * np.sin(T_) ** 2)
    P = np.stack([np.sin(A) * np.sin(T_) * rx_ * r, ry_ * (1 - np.cos(T_) * r), np.cos(A) * np.sin(T_) * rz_ * r], -1)
    return grid(P, uv=np.stack([A / 6.28 * uvs * 3, T_ / 3.14 * uvs * 1.5], -1), m=m, col=col, line=line)


def tree(h=3.4, r=1.3, n=9, trunk='#7a5a40'):
    o = [tube_([(0, 0, 0), (.05, h * .3, .02), (-.04, h * .62, 0), (.03, h * .9, .03)], [.17, .12, .10, .05], 10, m='plank', col=trunk)]
    for i in range(3):
        a = i * 2.1
        o.append(tube_([(0, h * .52, 0), (math.sin(a) * r * .4, h * .74, math.cos(a) * r * .4), (math.sin(a) * r * .7, h * .92, math.cos(a) * r * .7)], [.07, .05, .02], 7, m='plank', col=trunk))
    for i in range(n):
        a, k = i * 2.4, math.sqrt((i + .4) / n)
        s = r * rnd(.50, .72) * (1.12 - .35 * k)
        o.append(lump(s, s * .72, s, H2('#ffffff', rnd(.82, 1.12)), 18, 10, .10, 'foliage', 1.1, 0).tf(ry(rnd(0, 6)), (math.sin(a) * r * k * .85, h * (1.12 - .34 * k) + rnd(-.15, .15), math.cos(a) * r * k * .85)))
    return o


def bush(w=1.2, h=.55, n=5, flower=None):
    o = []
    for i in range(n):
        x = (i + .5) / n * w - w / 2
        o.append(lump(w / n * .95, h * rnd(.38, .55), w / n * .9, H2('#ffffff', rnd(.85, 1.1)), 14, 8, .12, 'foliage', .8, 0).tf(ry(rnd(0, 6)), (x, 0, rnd(-.1, .1))))
    if flower:
        for i in range(n * 5):
            x = rnd(-w / 2, w / 2)
            o += move(blossom(rnd(.022, .036), pick(flower)), x, h * rnd(.45, .92), rnd(.10, w / n * .8), rnd(0, 6), R=rx(rnd(.4, 1.3)))
    return o


# ---------------------------------------------------------------- บ้านไม้สองชั้นหลังแผง
def house(w=3.4, h=4.3, wall='#e9dcc2', frame='#8a5f40', shut='#5f8f86', door=False, plants=True, planks=False):
    """หน้าบ้านอยู่ระนาบ z=0 หันไป +z กลางที่ x=0"""
    o = []
    m, uvs = ('wall', 1 / 1.15) if planks else ('flat', 1)
    P = [(x, y, 0) for y in np.linspace(0, h, 15) for x in np.linspace(-w / 2, w / 2, 13)]
    F = [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(14) for i in range(12)]
    c = np.tile(H_(wall), (len(P), 1)) * (1 + .05 * np.random.default_rng(3).normal(size=(len(P), 1)))
    o.append(Piece(P, F, [(a * uvs, b * uvs) for a, b, _ in P], np.clip(c, 0, 1) if not planks else '#ffffff', m))
    for x in np.linspace(-w / 2, w / 2, 4):
        o.append(box_((x - .06, x + .06), (0, h), (0, .055), col=frame))
    for y in (h * .50, h - .06, .10):
        o.append(box_((-w / 2 - .05, w / 2 + .05), (y - .06, y + .06), (0, .075), col=frame))
    for f, n in ((h * .50, 3), (0, 0)):
        for i in range(n):
            if door and i == 1 and f == 0:
                continue
            x, y0, y1, hw = -w / 2 + w * (i + .5) / n, f + .52, f + 1.42, .27
            o.append(box_((x - hw, x + hw), (y0, y1), (.005, .012), m='flat', col='#2f2a33', faces='Z'))
            for a in np.linspace(y0 + .08, y1 - .08, 4):                     # แสงในห้องเป็นเส้น ๆ
                o.append(box_((x - hw, x + hw), (a, a + .012), (.012, .018), m='flat', col='#5a4a48', line=.4))
            o += [box_((x - hw - .05, x + hw + .05), (y0 - .07, y0 - .01), (0, .13), col=H2(frame, 1.15)), box_((x - hw - .05, x + hw + .05), (y1, y1 + .06), (0, .08), col=frame), box_((x - .015, x + .015), (y0, y1), (.012, .035), col=frame)]
            for s in (-1, 1):                                               # บานหน้าต่างเปิดอ้า
                a, b = sorted((x + s * hw, x + s * (hw + .27)))
                o.append(box_((a, b), (y0, y1), (.05, .075), m='plank', col=H2(shut, 1.5)))
                for q in np.linspace(y0 + .10, y1 - .10, 6):
                    o.append(box_((a + .04, b - .04), (q - .012, q + .012), (.075, .088), m='flat', col=H2(shut, .85), line=.5))
            if plants and rnd() < .8:
                o.append(box_((x - .24, x + .24), (y0 - .01, y0 + .10), (.04, .17), m='plank', col='#c98a5c'))
                o += move(leafpot(22, .16, .30, .055, pot=None, flower=pick([('#e84b56', '#f58fb0'), ('#f7c948', '#ef7f3a'), ('#fff4e4', '#f58fb0')])), x, y0 + .06, .11)
    # หลังคา: ลาดมาทางหน้า ชายคายื่น
    e, rise, d = .62, 1.25, 1.5
    P = [(x, h - .10 + rise * v, e - (d + e) * v) for v in np.linspace(0, 1, 9) for x in np.linspace(-w / 2 - .30, w / 2 + .30, 13)]
    F = [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(8) for i in range(12)]
    L = math.hypot(rise, d + e)
    o.append(Piece(P, F, [(a * .52, (b - h) / rise * L * .52) for a, b, _ in P], '#ffffff', 'roof'))
    o.append(box_((-w / 2 - .32, w / 2 + .32), (h - .19, h - .08), (e - .05, e), col=frame))
    for x in np.linspace(-w / 2 - .2, w / 2 + .2, 12):
        o.append(box_((x - .025, x + .025), (h - .16, h - .10), (0, e - .04), col=H2(frame, .8)))
    return o


# ---------------------------------------------------------------- ของบนแผง
def tray(r=.21, col='#ffffff', leaf=True):
    """กระด้งวางราบ (รองใบตอง)"""
    a = np.linspace(0, 2 * np.pi, 31)
    R, Y_ = np.array([0, .5, .92, 1., 1.02]) * r, np.array([.010, .010, .012, .046, .050])
    o = [grid(np.stack([np.stack([k * np.sin(a), np.full(31, y), k * np.cos(a)], -1) for k, y in zip(R, Y_)])[::-1], uv=np.stack([np.stack([k * np.sin(a) * 3.4 + .5, k * np.cos(a) * 3.4 + .5], -1) for k in R])[::-1], m='weave', col=col),
         grid(np.stack([np.stack([k * np.sin(a), np.full(31, y), k * np.cos(a)], -1) for k, y in zip(R[2:] * 1.012, (0, .034, .050))]), uv=np.stack([np.stack([a * 1.6, np.full(31, v)], -1) for v in (0, .2, .3)]), m='weave', col=H2(col, .9)),
         tube_(np.c_[np.sin(a) * r * 1.015, np.full(31, .050), np.cos(a) * r * 1.015], .009, 7, m='flat', col='#b1823f')]
    if leaf:
        for k in range(6):
            q = k * 1.047 + .3
            o += move([banana(r * .95, r * .62)], math.sin(q) * r * .36, .014 + .001 * k, math.cos(q) * r * .36, q)
    return o


def banana(L=.30, w=.14, col='#437c37', wave=.004):
    """ใบตองตัด วางราบ ก้านกลางตามแกน z"""
    nu, nv = 9, 13
    P, C = [], []
    for v in np.linspace(-.5, .5, nv):
        P.append([(u * w, .003 + wave * math.sin(v * 9 + u * 3) + .010 * abs(u) ** 2, v * L) for u in np.linspace(-.5, .5, nu)])
        C.append([H_(col) * (1.42 if abs(u) < .03 else 1.0 + .13 * math.sin(v * 70 + abs(u) * 6)) for u in np.linspace(-.5, .5, nu)])
    g = grid(np.array(P), col=np.clip(np.array(C).reshape(-1, 3), 0, 1), line=.8)
    if np.cross(g.P[g.F[0][1]] - g.P[g.F[0][0]], g.P[g.F[0][2]] - g.P[g.F[0][0]])[1] < 0:
        g.F = g.F[:, ::-1]
    return g


def onion(r=.032, col='#d9963f'):
    return [lathe_([(0, 0), (r * .5, r * .05), (r, r * .75), (r * .85, r * 1.3), (r * .3, r * 1.7), (r * .10, r * 2.1), (0, r * 2.25)], 12, col=col, line=.8)]


def aubergine(L=.16, col='#4d2c62'):
    t = np.linspace(0, 1, 8)
    o = [tube_(np.c_[(t - .5) * L, .024 + .10 * L * (t - .5) ** 2 * 2, t * 0], .026 * np.array([.35, .72, .85, .95, 1, .98, .75, .15]), 10, col=col, line=.8)]
    return o + [leaf_(L * .24, '#5c9b3e', .3).tf(ry(-math.pi / 2 + k), (-L * .5, .028, 0)) for k in (-.6, 0, .6)]


def corncob(L=.17):
    t = np.linspace(0, 1, 7)
    o = [tube_(np.c_[(t - .5) * L, np.full(7, .022), t * 0], .021 * np.array([.6, .95, 1, .95, .8, .55, .15]), 10, col='#f0c23c', line=.8)]
    return o + [leaf_(L * .85, c, .20, .25).tf(ry(math.pi / 2 + a), (-L * .55, .010, 0)) for a, c in ((-.18, '#8fb552'), (.20, '#6f9c40'), (.02, '#a9c765'))]


def bananas(n=9, r=.085, col='#ecc63f'):
    """หวีกล้วย ห้อยจาก (0,0,0)"""
    o = [tube_([(0, 0, 0), (0, -.05, 0)], [.012, .016], 7, col='#7d8f3a')]
    for i in range(n):
        a = (i - (n - 1) / 2) * .30
        d = np.array([math.sin(a), 0, math.cos(a)])
        p = [np.array([0, -.045, 0]) + d * .012, np.array([0, -.085, 0]) + d * r * .75, np.array([0, -.135, 0]) + d * r, np.array([0, -.175, 0]) + d * r * .86]
        o.append(tube_(p, [.008, .016, .0155, .005], 8, col=pick([col, '#f3d558', '#dfb934']), line=.8))
    return o


def meat(w=.16, h=.055, d=.10, col='#b8323a', fat=True):
    """ก้อนเนื้อมีมันหุ้ม"""
    p = lump(w / 2, h / 2, d / 2, col, 40, 18, .08, line=1.)
    P = p.P
    k = .5 + .5 * np.sin(P[:, 0] * 90 + 5 * np.sin(P[:, 2] * 60)) * np.sin(P[:, 2] * 130 + P[:, 0] * 40)
    f = np.maximum(np.clip((P[:, 2] / (d / 2) - .90) * 9, 0, 1), .75 * np.clip((np.sin(P[:, 0] * 70 + 4 * np.sin(P[:, 2] * 50 + w * 90)) - .86) * 9, 0, 1)) if fat else 0
    c = np.tile(H_(col), (len(P), 1)) * (.86 + .3 * k)[:, None]
    p.col = np.clip(c * (1 - np.asarray(f)[..., None]) + H_('#f3ddcf') * np.asarray(f)[..., None], 0, 1) if fat else np.clip(c, 0, 1)
    return [p]


def rib(n=6, w=.24):
    """ซี่โครงแขวน"""
    o = []
    for i in range(n):
        x = (i - (n - 1) / 2) * w / n
        o.append(tube_([(x, 0, .0), (x + .004, -.10, .022), (x, -.22, .030), (x - .004, -.32, .018)], [.010, .013, .012, .009], 7, col='#f1e4d2'))
        o.append(tube_([(x + w / n / 2, -.01, .0), (x + w / n / 2, -.10, .016), (x + w / n / 2, -.22, .022), (x + w / n / 2, -.29, .012)], [.012, .019, .018, .010], 8, col=pick(['#b43a3c', '#a93035', '#c24a48'])))
    return o


def links(n=6, L=.12, drop=.16, col='#a8482f'):
    """พวงไส้กรอกคล้องราว ห้อยจาก y=0 กว้าง n*L*.6"""
    o, w = [], L * .52
    for i in range(n):
        x0, x1 = (i - n / 2) * w, (i + 1 - n / 2) * w
        t = np.linspace(0, 1, 11)
        o.append(tube_(np.c_[x0 + (x1 - x0) * t, -drop * np.sin(np.pi * t) ** .6, .01 * np.sin(np.pi * t)], .0165 * np.clip(np.sin(np.pi * t) ** .28, .22, 1), 10, col=pick([col, '#b9583a', '#97402c']), line=.9))
    return o


def ham(L=.34, r=.085):
    p = [(0, -L), (r * .55, -L * .96), (r, -L * .72), (r * .95, -L * .48), (r * .55, -L * .22), (r * .26, -L * .08), (r * .24, 0), (0, .004)]
    o = [lathe_(p, 20, col='#c2714a')]
    for k in (.36, .54, .72):
        a = np.linspace(0, 2 * np.pi, 19)
        q = np.interp(-L * k, [z for _, z in p[::1]], [x for x, _ in p]) * 1.03
        o.append(tube_(np.c_[np.sin(a) * q, np.full(19, -L * k), np.cos(a) * q], .0035, 5, col='#ead9b8'))
    return o + [tube_([(0, 0, 0), (0, .06, 0)], .004, 5, col='#ead9b8')]


def scale():
    """ตาชั่งจานแขวน ห้อยจาก (0,0,0)"""
    o = [tube_([(0, 0, 0), (0, -.10, 0)], .004, 5, col='#6d6a68')]
    o += move([lathe_([(0, -.022), (.082, -.022), (.088, -.010), (.088, .018), (.080, .024), (0, .024)], 26, col='#3f7f86')], 0, -.19, 0, R=rx(math.pi / 2))
    o += move([lathe_([(0, 0), (.070, 0)][::-1], 26, col='#fbf6ea', line=.6)], 0, -.19, .0252, R=rx(math.pi / 2))
    o.append(tube_([(0, -.19, .030), (.030, -.150, .030)], [.005, .002], 5, col='#c9302c'))
    for i in range(12):
        a = i * math.pi / 6
        o.append(tube_([(math.sin(a) * .054, -.19 + math.cos(a) * .054, .028), (math.sin(a) * .064, -.19 + math.cos(a) * .064, .028)], .0018, 4, col='#3a2a26', line=.4))
    for i in range(3):
        a = i * 2.094 + .5
        o.append(tube_([(0, -.28, 0), (math.sin(a) * .13, -.52, math.cos(a) * .13)], .0024, 4, col='#8d8782', line=.6))
    o.append(tube_([(0, -.27, 0), (0, -.29, 0)], .008, 6, col='#6d6a68'))
    o += move([lathe_([(0, 0), (.08, .004), (.128, .030), (.135, .034), (.126, .030), (.078, .008), (0, .004)], 26, col='#cfd5d6')], 0, -.55, 0)
    return o


def log(r=.19, h=.15):
    """เขียงท่อนไม้กลม"""
    n = 97
    a = np.linspace(0, 2 * np.pi, n)
    k = 1 + .014 * np.sin(3 * a + .6) + .010 * np.sin(5 * a) + .005 * np.sin(9 * a + 1)
    o = [grid(np.stack([np.stack([np.sin(a) * r * k * f, np.full(n, y), np.cos(a) * r * k * f], -1) for y, f in ((0, 1.02), (h * .5, 1.0), (h * .97, .99), (h, .965))]), uv=np.stack([np.stack([a * .5, np.full(n, v)], -1) for v in (0, .1, .19, .2)]), m='plank', col='#b08460')]
    R, C = [0], ['#d2a271']                                                  # วงปี: เส้นน้ำตาลบางไม่เท่ากัน บนพื้นไม้อ่อน
    for f, w, c in ((.13, .012, '#d9ae7e'), (.27, .010, '#dcb283'), (.40, .016, '#d8ab79'), (.55, .010, '#dfb688'), (.67, .014, '#d9ae7e'), (.80, .010, '#dcb283'), (.90, .012, '#cf9f6c')):
        R += [f, f + .004, f + .004 + w, f + .008 + w]
        C += [C[-1], '#a8764a', '#a8764a', c]
    R.append(.965)
    C.append('#c08d5c')
    wob = lambda i, f: 1 + (1 - f / .965) * (.050 * np.sin(2 * a + 1.1) + .035 * np.sin(3 * a - .4)) + .006 * np.sin(7 * a + i // 4) * (f < .95)
    o.append(grid(np.stack([np.stack([np.sin(a) * r * k * f * wob(i, f), np.full(n, h + .0004), np.cos(a) * r * k * f * wob(i, f)], -1) for i, f in enumerate(R)]), col=np.repeat([H_(c) for c in C], n, 0), line=.5))
    o[1].F = o[1].F[:, ::-1]
    return o


def cowsign(w=.62):
    """ป้ายไม้รูปวัว แขวนโซ่"""
    q = np.array([(-.50, .10), (-.46, .24), (-.30, .29), (.10, .27), (.24, .30), (.29, .40), (.33, .33), (.40, .36), (.41, .30), (.50, .20), (.48, .12), (.38, .10), (.33, .02), (.30, -.06), (.29, -.27), (.21, -.27), (.20, -.09), (-.18, -.10), (-.20, -.27), (-.29, -.27), (-.31, -.08), (-.38, -.02), (-.42, .10), (-.455, -.10), (-.475, -.10)]) * w
    n = len(q)
    from mathutils.geometry import tessellate_polygon
    T_ = tessellate_polygon([[(*p, 0) for p in q]])
    P = [(x, y, .012) for x, y in q] + [(x, y, -.012) for x, y in q]
    F = [tuple(t) for t in T_] + [tuple(i + n for i in t[::-1]) for t in T_] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    nz = np.cross(np.array(P[F[0][1]]) - P[F[0][0]], np.array(P[F[0][2]]) - P[F[0][0]])[2]
    if nz < 0:
        F = [f[::-1] for f in F[:2 * len(T_)]] + F[2 * len(T_):]
    P2, F2 = [], []                                                         # แยกจุดด้านข้างให้ขอบคม
    for f in F:
        b = len(P2)
        P2 += [P[i] for i in f]
        F2.append(tuple(range(b, b + len(f))))
    o = [Piece(P2, F2, [(x * 1.4, y * 1.4) for x, y, _ in P2], '#a0633c', 'plank')]
    for x in (-.24, .20):
        o.append(tube_([(x * w, .27 * w, 0), (x * w, .27 * w + .16, 0)], .004, 5, col='#5d554f'))
    return o


def buckets(kind=0):
    """ถังสังกะสี/ไม้ใส่ผักกำตั้ง"""
    c = pick(['#9fb2b8', '#b98a5c', '#7f9aa3'])
    r, h = .115, .20
    o = [lathe_([(0, 0), (r * .78, 0), (r * .90, h * .5), (r, h), (r * 1.05, h + .004), (r * .95, h + .004), (r * .86, h * .6)], 20, (2, 1), m='flat', col=c)]
    o += [lathe_([(r * .84, h * .30), (r * .875, h * .32), (r * .86, h * .36)], 20, col=H2(c, .8)), lathe_([(r * .95, h * .78), (r * .985, h * .80), (r * .965, h * .84)], 20, col=H2(c, .8))]
    for i in range(30):                                                      # ก้านตั้งบานออก
        a, t = i * 2.4, math.sqrt((i + .5) / 30)
        d = np.array([math.sin(a), 0, math.cos(a)])
        L = rnd(.24, .34)
        p0, p1 = d * r * .5 * t + [0, h * .7, 0], d * (r * .75 * t + .11 * t) + [0, h * .7 + L, 0]
        col = [('#4e9138', '#6fae45', '#3a7430'), ('#7fae4c', '#a9c765', '#5c8f3c'), ('#3f7f55', '#5c9b6e', '#86bb82')][kind % 3]
        o.append(tube_([p0, (p0 + p1) / 2 - d * .01, p1], [.0045, .0035, .002], 5, col=pick(col), line=.6))
        for k in range(3 if kind != 1 else 2):
            o.append(leaf_(rnd(.050, .085), pick(col), .52, .5).tf(ry(a + rnd(-1.4, 1.4)) @ rx(rnd(-.5, .7)), p1 * [1, 1 - k * .06, 1]))
    return o


# ---------------------------------------------------------------- แผง (หน้าแผง z=0 หันไป +z ของวางลึกเข้าไปทาง z-)
def stall(w=2.6, d=.86, aw=('#d5444a', '#f6ecdc'), cloth=None, front='#c99a70', back='#a97c5a', step=True):
    o = [box_((-w / 2, w / 2), (CY - .045, CY), (-d, .025), col=H2(front, 1.12)), box_((-w / 2 + .03, w / 2 - .03), (CY - .15, CY - .045), (-d + .03, -.012), col=H2(front, .72))]
    n = int(w / .16)
    for i in range(n):                                                       # ไม้ระแนงหน้าแผง
        a, b = -w / 2 + .04 + (w - .08) * i / n, -w / 2 + .04 + (w - .08) * (i + 1) / n
        o.append(box_((a + .004, b - .004), (.10, CY - .15), (-.035, -.015), col=H2(front, rnd(.80, 1.0)), sub=.3))
    o.append(box_((-w / 2, w / 2), (.05, .11), (-.05, .0), col=H2(front, .8)))
    if step:
        o.append(box_((-w / 2 + .03, w / 2 - .03), (CY, CY + .13), (-d + .02, -d + .40), col=H2(front, .95)))
    for x in (-w / 2 + .03, w / 2 - .03):
        o += [box_((x - .035, x + .035), (0, 2.12), (-.05, .02), col=back), box_((x - .035, x + .035), (0, 2.52), (-d - .85, -d - .78), col=back), box_((x - .03, x + .03), (2.04, 2.11), (-d - .80, .0), col=back)]
        o.append(tube_([(x, 1.78, -.015), (x, 2.05, -.26)], .018, 6, m='plank', col=back))
    o += [box_((-w / 2, w / 2), (2.04, 2.11), (-.045, .015), col=back), box_((-w / 2, w / 2), (2.42, 2.50), (-d - .85, -d - .79), col=back)]
    # ผนังหลังเตี้ย + ชั้นของ
    P = [(x, y, -d - .86) for y in np.linspace(0, 1.75, 8) for x in np.linspace(-w / 2, w / 2, 13)]
    o.append(Piece(P, [(j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i) for j in range(7) for i in range(12)], [(a / 1.15, b / 1.15) for a, b, _ in P], '#ffffff', 'wall'))
    o += move(awning(w + .24, d + 1.35, .46, aw, 11, .06), 0, 2.50, -d - .84)
    if cloth:
        o += move(hang_cloth(w * .94, .40, cloth[0], cloth[1], 9, .012, col=cloth[2] if len(cloth) > 2 else '#ffffff'), 0, CY - .012, .034)
    return o


def rack(o, w, d, y=1.18, items='jars'):
    """ชั้นหลังแผง"""
    o += move(shelf(-w / 2 + .05, w / 2 - .05, y, -d - .84, -d - .60), 0, 0, 0)
    x = -w / 2 + .20
    while x < w / 2 - .15:
        k = rnd()
        if k < .4:
            o += move(jar(rnd(.12, .18), rnd(.040, .055), pick(['#b98a4a', '#8a3a2a', '#d6b25c', '#6f8f3a', '#c9563a']), pick(['#8a2f2a', '#3f6f86', '#c9a24a']), int(rnd(0, 6))), x, y, -d - .71, rnd(-.3, .3))
        elif k < .7:
            o += move(claypot(rnd(.055, .08), rnd(.09, .13)), x, y, -d - .71, rnd(0, 6))
        else:
            o += move(bottle(rnd(.20, .27), rnd(.028, .036), pick(['#4a1f12', '#2f5a34', '#8a5a1c']), pick(['#c9302c', '#e0b84a']), int(rnd(0, 6))), x, y, -d - .71, rnd(-.3, .3))
        x += rnd(.13, .22)


def veg_stall():
    s = G()
    w, d = 2.7, .86
    s.put(stall(w, d, ('#3f8f6a', '#f6ecdc'), ('gingham', 2.4)))
    F, B = -.235, -.655                                                      # แถวหน้า/แถวหลัง
    y0, y1 = CY + .002, CY + .132

    def box(fn, x, z, y, n, w_=.44, d_=.34, layers=2, st=.045, h=.13):
        s.put(crate(w_, h, d_), x, y, z)
        s.put(heap(fn, n, w_ - .09, d_ - .09, .03, layers, st), x, y, z)
    # แถวหน้า: เห็ดอยู่กลาง (ของจริงเป็นพร็อพ)
    s.put(tray(.225), 0, y0, F)
    box(lambda: tomato(.034, pick(['#d8372b', '#e24a34', '#cf2f2a'])), -.52, F, y0, 24)
    s.put(tray(.20, leaf=False), .47, y0, F)
    s.put(heap(lambda: onion(.024, pick(['#c06a86', '#b0567a', '#cf8a9c'])), 26, .27, .27, .018, 3, .026), .47, y0, F)
    box(lambda: longveg(.17, .018, pick(['#e0792c', '#d96c24', '#ea8c3c'])), -1.03, F, y0, 14, layers=3, st=.032)
    box(lambda: aubergine(.15, pick(['#4d2c62', '#5d3673', '#402453'])), .96, F, y0, 10, layers=3, st=.034)
    # แถวหลัง
    for i in range(3):
        s.put(cabbage(.092), -1.12 + i * .19, y1, B + rnd(-.03, .03), rnd(0, 6))
    s.put(cabbage(.088), -1.03, y1 + .115, B, 1.)
    for i in range(5):
        s.put(bunch(16, .25), -.42 + (i % 3) * .10, y1 + .012 + .035 * (i // 3), B + .06 - .05 * (i % 2), -math.pi / 2 + rnd(-.18, .18))
    box(corncob, .02, B, y1, 10, .40, .32, 3, .036)
    for x, z, r, a in ((.40, .02, .105, 0), (.60, -.04, .095, 1), (.50, .08, .075, 2)):
        s.put(pumpkin(r, pick(['#d98a34', '#c9762a', '#7f8f4a'])), x, y1, B + z, a)
    s.put(tray(.18, leaf=False), 1.00, y1, B)
    s.put(heap(lambda: roundveg(.024, pick(['#7fae3c', '#93bd4c', '#a9cc5e'])), 22, .24, .24, .018, 2, .036), 1.00, y1, B)
    # แขวน
    for i, (x, f) in enumerate(((-1.14, 0), (-.92, 1), (-.64, 2), (.62, 0), (.88, 1), (1.12, 2), (.36, 1))):
        s.put([chilies(40, .30), garlics(11, .30), bananas(9)][f], x, 2.02, -.02, rnd(0, 1))
    s.put(kradong(.17), -.35, 1.62, -d - .835)
    s.put(kradong(.13), .02, 1.55, -d - .835)
    rack(s, w, d, 1.12)
    s.put(lamp(), .1, 2.40, -d - .30)
    # ถังผักตั้งข้างแผง (มุมที่แม่ครัวก้มดมสมุนไพร)
    for i, (x, z, y) in enumerate(((1.62, -.10, .34), (1.62, -.40, .34), (1.90, -.24, .34), (1.60, .20, 0), (1.88, .10, 0))):
        s.put(buckets(i), x, y, z, rnd(0, 6), 1.05)
    s.put([box_((1.42, 2.06), (.0, .34), (-.58, .06), col='#b98a62')])
    s.put(leafpot(24, .22, .18, flower=('#f7c948', '#ef7f3a')), 1.36, 0, .24)
    return s


def meat_stall():
    s = G()
    w, d = 2.7, .86
    s.put(stall(w, d, ('#cf4146', '#f6ecdc'), None, '#c08a62', step=False))
    y = CY + .002
    s.put(log(.20, .10), -.02, y, -.47, .4)
    for x, z, a, L, w_ in ((-.62, -.26, .15, .46, .30), (-1.08, -.30, -.1, .44, .28), (.58, -.26, -.12, .46, .30), (1.05, -.30, .1, .42, .28), (-.44, -.62, .2, .40, .26), (.44, -.62, -.2, .40, .26)):
        s.put([banana(L, w_)], x, y, z, a + math.pi / 2)
        s.put([banana(L * .9, w_ * .8, '#528d40')], x + .02, y + .003, z - .02, a + math.pi / 2 + .5)
    for x, z, a, q in ((-.68, -.24, .3, (.20, .075, .12)), (-.52, -.30, 1.2, (.17, .06, .11)), (-1.13, -.26, .1, (.24, .09, .13)), (-1.00, -.38, .9, (.16, .06, .10)), (.55, -.23, 0, (.22, .07, .12)), (.66, -.34, .5, (.17, .06, .11)), (1.02, -.26, .2, (.21, .10, .14)), (1.12, -.40, 1.1, (.15, .06, .10)), (-.46, -.62, .4, (.20, .08, .12)), (.45, -.60, -.3, (.20, .09, .13))):
        s.put(meat(*q, pick(['#b8323a', '#a92a33', '#c4464a'])), x, y + .010, z, a)
    for i in range(4):
        s.put(links(3, .12, .05), 1.02 + rnd(-.02, .02), y + .055 + i * .012, -.60 - i * .045, rnd(-.1, .1), R=None)
    # ราวแขวน
    s.put([tube_([(-w / 2 + .05, 1.93, -.10), (w / 2 - .05, 1.93, -.10)], .012, 8, col='#6d6a68')])
    for x, f in ((-1.12, 0), (-.80, 1), (-.52, 2), (.74, 0), (1.10, 1), (.42, 2)):
        s.put([ham(.34, .085), rib(6, .26), links(5, .12, .17)][f], x, 1.86 if f == 0 else 1.90, -.10, rnd(-.2, .2))
        if f != 2:
            s.put([tube_([(0, 0, 0), (.004, .035, 0), (0, .05, 0)], .004, 5, col='#6d6a68')], x, 1.86, -.10)
    s.put(scale(), .74, 1.98, -.62)
    s.put(cowsign(), 0, 2.02, .42)
    rack(s, w, d, 1.12)
    s.put(garlics(12, .32), -.9, 1.70, -d - .82)
    s.put(chilies(40, .30), .95, 1.72, -d - .82)
    s.put(kradong(.17), .3, 1.55, -d - .835)
    for x, z in ((-1.62, -.25), (-1.60, .10)):
        s.put(basket(.13, .18, .20, True), x, 0, z)
        s.put(heap(lambda: onion(.034, pick(['#d9963f', '#c98434'])), 10, .22, .22, .10, 2, .045), x, 0, z)
    s.put(leafpot(24, .24, .18, flower=('#e84b56', '#f58fb0')), 1.55, 0, .10)
    s.put(leafpot(26, .30, .20), 1.72, 0, -.22)
    return s


def far_stall(kind, aw):
    """แผงไกล ของกองใหญ่ มองเห็นเป็นสี"""
    s = G()
    w, d = 2.5, .80
    s.put(stall(w, d, aw, [None, ('gingham', 2.4), ('thaicloth', 1.6)][kind % 3]))
    y0, y1 = CY + .002, CY + .132
    cols = [[('#ef8a2c', '#f29a3e'), ('#d8372b', '#e85a3c'), ('#ecc63f', '#f3d558'), ('#7fae3c', '#a9cc5e')], [('#e84b56', '#f58fb0'), ('#f7c948', '#fff4e4'), ('#b06fc0', '#d79be0'), ('#ef7f3a', '#f7c948')], [('#c9a27a', '#b98a62'), ('#e8d3b0', '#dcc090'), ('#a8653a', '#c07a48'), ('#8f6a4a', '#a98260')]][kind]
    for i in range(4):
        x = -w / 2 + .33 + i * .61
        if kind == 1:                                                       # ร้านดอกไม้
            for z, y in ((-.22, y0), (-.60, y1)):
                s.put([lathe_([(0, 0), (.075, 0), (.10, .17), (.092, .17)], 14, col=pick(['#9fb2b8', '#c98a5c', '#7f9aa3']))], x, y, z)
                s.put(leafpot(16, .20, .22, .06, pot=None, flower=cols[(i + (z < -.4)) % 4]), x, y + .12, z)
                for k in range(9):
                    s.put(blossom(rnd(.032, .050), pick(cols[(i + (z < -.4)) % 4])), x + rnd(-.13, .13), y + rnd(.30, .42), z + rnd(-.10, .13), rnd(0, 6), R=rx(rnd(.2, 1.1)))
        elif kind == 0:                                                     # ร้านผลไม้
            for z, y in ((-.22, y0), (-.60, y1)):
                s.put(crate(.52, .13, .34), x, y, z)
                c = cols[(i + 2 * (z < -.4)) % 4]
                s.put(heap(lambda: roundveg(.040, pick(c), 1., '#6a7a3a'), 16, .42, .25, .03, 2, .058), x, y, z)
        else:                                                               # ร้านเครื่องปั้น/สาน
            s.put(claypot(.13, .18), x, y0, -.22, rnd(0, 6))
            s.put(pick([claypot(.10, .22, False), basket(.11, .16, .15), bigjar(.13, .28)]), x + .05, y1, -.60)
    for i in range(5):
        s.put([bananas, lambda: basket(.07, .11, .11, True), lambda: kradong(.15)][kind if kind != 1 else 1]() if kind != 2 else basket(.08, .12, .12, True), -w / 2 + .3 + i * .48, 2.02 if kind == 0 else 1.72, -.06, rnd(0, 6))
    rack(s, w, d, 1.12)
    return s


def bunting(z, y=2.95, sag=.32, x=2.1, n=15):
    t = np.linspace(0, 1, 25)
    p = lambda q: np.array([-x + 2 * x * q, y - sag * 4 * q * (1 - q), z + .05 * math.sin(q * 9)])
    o = [tube_([p(q) for q in t], .004, 5, col='#5d4a3a')]
    for i in range(n):
        a, b = p((i + .18) / n), p((i + .82) / n)
        m = (a + b) / 2 + [0, -.19, .02]
        c = ['#d5444a', '#f0b83c', '#3f8f9a', '#f6ecdc', '#7fae4c'][i % 5]
        o.append(Piece([a, m, b], [(0, 1, 2)], col=c))
        o.append(Piece([a, m, b], [(2, 1, 0)], col=H2(c, .8)))
    return o


def backdrop(r=15., c=(0, -1.), y=(-2.6, 6.8), rep=3):
    a = np.linspace(0, 2 * np.pi, 97)
    P = np.stack([np.stack([c[0] + np.sin(a) * r, np.full(97, h), c[1] + np.cos(a) * r], -1) for h in y])
    p = grid(P, uv=np.stack([np.stack([a / (2 * np.pi) * rep, np.full(97, v)], -1) for v in (0, 1)]), m='garden', line=0, rid=(.5, .5))
    p.F = p.F[:, ::-1]
    q = grid(np.stack([np.stack([c[0] + np.sin(a) * r * k, np.full(97, h), c[1] + np.cos(a) * r * k], -1) for k, h in ((1, y[1]), (.75, y[1] + 4), (.3, y[1] + 6.5), (0, y[1] + 7))]), uv=np.stack([np.stack([a / (2 * np.pi) * rep, np.full(97, v)], -1) for v in (.997, .998, .9985, .999)]), m='garden', line=0, rid=(.5, .5))
    q.F = q.F[:, ::-1]
    return [p, q]


def build_market():
    s = G()
    L, R = math.pi / 2, -math.pi / 2
    # พื้น
    xs, zs = np.linspace(-6, 6, 61), np.linspace(-14, 12, 131)
    P = np.stack(np.meshgrid(xs, zs, indexing='ij'), -1).reshape(-1, 2)
    k = len(zs)
    s.put([Piece(np.c_[P[:, 0], .012 * np.exp(-(P[:, 0] / 1.5) ** 2) - .012, P[:, 1]], [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(60) for j in range(k - 1)], P / 2.6, '#ffffff', 'ground', 0)])
    s.put(veg_stall(), -CX, 0, 0, L)
    s.put(meat_stall(), CX, 0, 0, R)
    far = [(-CX - .10, -3.7, L, 0, ('#e0a63a', '#f6ecdc')), (CX + .10, -3.9, R, 1, ('#4a86a8', '#f6ecdc')), (-CX - .05, -7.0, L, 2, ('#cf4146', '#f6ecdc')), (CX + .05, -7.3, R, 0, ('#7fae4c', '#f6ecdc')), (-CX - .10, 3.7, L, 1, ('#cf4146', '#f6ecdc')), (CX + .10, 3.6, R, 2, ('#e0a63a', '#f6ecdc'))]
    for x, z, a, kind, aw in far:
        s.put(far_stall(kind, aw), x, 0, z, a)
    # บ้านหลังแผง
    H = [(-3.75, .4, L, dict(wall='#ecdcc0', shut='#5f8f86')), (-3.85, -3.6, L, dict(planks=True, shut='#c98a4a', h=4.0)), (-3.75, -7.6, L, dict(wall='#dfc3a4', shut='#6f8fb0', h=4.6)), (-3.8, 4.4, L, dict(planks=True, shut='#7f9f5c', h=4.1)),
         (3.75, .1, R, dict(planks=True, shut='#6f8fb0', h=4.2)), (3.85, -3.9, R, dict(wall='#efe2cb', shut='#b5533f')), (3.75, -7.9, R, dict(planks=True, shut='#5f8f86', h=4.4)), (3.8, 4.2, R, dict(wall='#e6cfae', shut='#c98a4a', h=4.0))]
    for x, z, a, o in H:
        s.put(house(3.9, **{'h': 4.3, **o}), x, 0, z, a)
    # ต้นไม้ พุ่ม ธง โคม
    for x, z, h, r in ((-2.9, -10.6, 4.2, 1.9), (2.7, -11.2, 4.6, 2.1), (.2, -13.2, 3.9, 1.9), (-3.2, 8.2, 4.2, 1.9), (3.1, 8.6, 4.4, 2.0), (-2.75, -5.35, 3.9, 1.05), (2.75, -5.65, 4.2, 1.10), (2.7, 1.95, 4.0, .95), (-2.75, 2.0, 4.1, .95)):
        s.put(tree(h, r), x, 0, z, rnd(0, 6))
    for x, z, w, a in ((-1.75, -9.4, 1.6, .2), (1.8, -9.7, 1.6, -.2), (-1.9, 6.6, 1.6, 0), (1.9, 6.5, 1.6, 0), (-2.1, -1.85, .9, L), (2.15, -1.95, .9, R), (-2.0, 1.85, .7, L), (2.0, 1.85, .7, R)):
        s.put(bush(w, .60, 5, ('#e84b56', '#f58fb0', '#f7c948', '#fff4e4')), x, 0, z, a)
    for z in (-2.05, -5.3, -8.8, 2.1, 5.4):
        s.put(bunting(z, 3.05 + rnd(-.1, .1)))
    for z in (-1.7, -5.6, 1.75):                                             # กองลัง ตะกร้าริมทาง
        for sg in (-1, 1):
            s.put(crate(.44, .20, .34), sg * 1.62, 0, z + rnd(-.1, .1), L + rnd(-.2, .2))
            s.put(pick([basket(.12, .17, .18, True), claypot(.14, .20), bigjar(.15, .32)]), sg * 1.62, .20 if rnd() < .4 else 0, z + rnd(.28, .36) * (1 if rnd() < .5 else -1))
    return s


if __name__ == '__main__':
    t0 = time.time()
    spp = int(sys.argv[1]) if len(sys.argv) > 1 else 48
    reset()
    s = build_market()
    o = build(s, 'market')
    print('ปั้นตลาด', len(s), 'ชิ้น', sum(len(x.data.polygons) for x in o), 'สามเหลี่ยม', round(time.time() - t0, 1), 's', flush=True)
    K.world('#dbe6ff', 1.7)
    K.light('AREA', 'sky', (0, 7.0, -1), 700, '#fff0d8', 9, 20, (0, 0, -1))
    K.light('AREA', 'bounce', (0, .05, -1), 120, '#ffdcb0', 1.6, 20, (0, 3, -1))
    for sg in (-1, 1):                                                      # แสงถนนสะท้อนเข้าใต้กันสาด + แสงลอดผ้าใบ
        K.light('AREA', f'fill{sg}', (sg * .55, 1.45, -1), 230, '#ffe9cc', 22, 1.5, (sg * 4, 1.0, -1))
        for z in (0, -3.8, -7.1, 3.65):
            K.light('AREA', f'aw{sg}{z}', (sg * 2.0, 1.96, z), 22, '#fff0d6', .9, 2.3, (sg * 2.15, 0, z))
        K.light('AREA', f'wall{sg}', (sg * .8, 3.4, -1), 300, '#fff2df', 22, 1.6, (sg * 4, 3.0, -1))
    bake_vertex(o, spp)
    g = build(backdrop(), 'sky')
    strip_images()
    export(os.path.join(MODELS, 'ink_market.glb'), [*o, *g])
    print('เสร็จ', round(time.time() - t0, 1), 's')
