"""ของกินและของตกแต่ง: ผัก ผลไม้ ขนมปัง ชีส เนื้อ ฯลฯ  ใช้ทั้งในตลาดและครัว -> assets/models/goods.glb
แต่ละชิ้นเป็นฟังก์ชันคืน object หนึ่งก้อน จุดกำเนิดอยู่ที่ฐาน"""
import sys
from lib import *


def grad(o, bottom, top, z0=None, z1=None, axis=2, seed=0, var=.06, p=1.):
    P = coords(o)
    z = P[:, axis]
    a, b = (z.min() if z0 is None else z0), (z.max() if z1 is None else z1)
    t = np.clip((z - a) / (b - a + 1e-9), 0, 1) ** p
    c = mix(hexc(bottom), hexc(top), t)
    n = (fbm(P * 40 + seed, 3, seed) - .5) * 2 * var
    return vcol(o, c * (1 + n[:, None]))


W = lambda: mat('vc', '#ffffff', .55)          # วัสดุขาว ใช้สีจากจุด
WG = lambda: mat('vcGloss', '#ffffff', .28, coat=.3)
WM = lambda: mat('vcMatte', '#ffffff', .85)


def white(o):
    return vcol(o, np.ones((len(o.data.vertices), 3)))


def tomato(n='tomato', r=.036):
    o = lathe(n, [(0, .010), (.012, .002), (.026, .004), (.037, .022), (.038, .036), (.030, .052), (.014, .058), (.004, .053), (0, .052)], 24, [WG()], smooth_n=22)
    warp(o, lambda P: P * np.stack([1 + .045 * np.cos(5 * np.arctan2(P[:, 1], P[:, 0]))] * 2 + [np.ones(len(P))], 1) * (r / .036))
    grad(o, '#e23b22', '#ee5030', var=.05)
    lf = [tube('s', [(0, 0, .052), (.001, 0, .064)], .0022, 8, [W()])]
    for i in range(5):
        a = i / 5 * math.tau
        lf.append(tube('s', [(0, 0, .055), (.012 * math.cos(a), .012 * math.sin(a), .058), (.022 * math.cos(a), .022 * math.sin(a), .053)], [.003, .0042, .0008], 8, [W()], flat=.3))
    l = join(lf)
    warp(l, lambda P: P * (r / .036))
    grad(l, '#4f8a35', '#6fae45')
    return join([o, l], n)


def carrot(n='carrot'):
    t = np.linspace(0, 1, 26)
    R = .0205 * (1 - t) ** .55 * (1 + .035 * np.sin(t * 60)) + .0008
    o = tube('b', np.stack([.17 * t, 0 * t, 0 * t + .02 - .004 * t], 1), R, 16, [W()])
    grad(o, '#f08a2c', '#f5a03f', axis=2)
    L = []
    for i in range(7):
        a = i / 7 * math.tau
        L.append(tube('l', catmull(np.array([(0, 0, .02), (-.03, .012 * math.cos(a), .02 + .012 * math.sin(a)), (-.075, .032 * math.cos(a), .024 + .026 * math.sin(a))]), 8), [.0028, .0026, .0030, .0036, .0050, .0066, .0056, .001], 8, [W()], flat=.45))
    l = join(L)
    grad(l, '#5d9b3a', '#86bf4e', axis=0)
    return join([o, l], n)


def lettuce(n='lettuce', r=.075, c0='#86c653', c1='#e6f5b8'):
    """ผักกาดหอม: ใบหยักคลื่นซ้อนกันเป็นหัว"""
    P = []
    rng = random.Random(5)
    for ring, (k, el0, el1, m) in enumerate([(1.0, -.55, .90, 5), (.93, -.30, 1.08, 5), (.80, -.05, 1.22, 4), (.60, .1, 1.35, 3)]):
        for i in range(m):
            a = (i + ring * .5) / m * math.tau + rng.uniform(-.1, .1)
            G = np.zeros((15, 19, 3))
            ph = rng.uniform(0, 6)
            for jj in range(15):
                for ii in range(19):
                    u, v = ii / 18 * 2 - 1, jj / 14
                    w = 1.12 * math.sin(min(v * .95 + .20, 1) * math.pi * .56)
                    el = el0 + (el1 - el0) * v - .30 * u * u * v
                    edge = max(abs(u) ** 2.5, v ** 3)
                    ruf = (math.sin(u * 11 + ph) * .55 + math.sin(u * 23 + ph * 2 + v * 3) * .45) * edge
                    rr = r * k * (1.02 + .16 * v ** 3 + .17 * ruf + .07 * abs(u) * v)
                    az = a + u * w
                    G[jj, ii] = (rr * math.cos(az) * math.cos(el), rr * math.sin(az) * math.cos(el), r * .72 + rr * math.sin(el) * .92 + .011 * ruf)
            l = grid_mesh('l', G, [W()])
            U, V = np.meshgrid(np.linspace(-1, 1, 19), np.linspace(0, 1, 15))
            rib = np.exp(-(np.abs(U) / .10) ** 2) * (1 - V * .8) + .5 * np.exp(-(np.abs(np.abs(U) - V * .7) / .07) ** 2) * (V > .15)
            t = np.clip(.15 + .75 * V + .35 * np.abs(U) ** 2 - .55 * rib - ring * .13, 0, 1)
            vcol(l, mix(hexc(c1), hexc(c0), t.reshape(-1)))
            P.append(l)
    core = ball('c', r * .60, (0, 0, r * .74), (1, 1, 1), 18, [W()])
    vcol(core, np.tile(hexc('#dcefa4'), (len(core.data.vertices), 1)))
    o = join([*P, core], n)
    mod(o, 'SOLIDIFY', thickness=.0016)
    return o


def onion(n='onion', c0='#c9803a', c1='#e8b060', r=.034):
    o = lathe(n, [(0, .002), (.010, .000), (.028, .010), (.036, .028), (.031, .046), (.014, .060), (.005, .074), (.003, .084), (0, .085)], 24, [WG()], smooth_n=26)
    Pv = coords(o)
    a = np.arctan2(Pv[:, 1], Pv[:, 0])
    s = .5 + .5 * np.sin(a * 16 + Pv[:, 2] * 20)
    vcol(o, mix(hexc(c1), hexc(c0), s * .55 + .35 * fbm(Pv * 50, 3, 3)))
    return warp(o, lambda P: P * (r / .034))


def garlic(n='garlic'):
    o = lathe(n, [(0, .003), (.012, 0), (.026, .008), (.031, .022), (.024, .037), (.009, .046), (.005, .060), (.004, .068), (0, .069)], 36, [W()], smooth_n=26)
    warp(o, lambda P: P * np.stack([1 + .075 * np.abs(np.cos(3.5 * np.arctan2(P[:, 1], P[:, 0]))) - .04] * 2 + [np.ones(len(P))], 1))
    Pv = coords(o)
    a = np.arctan2(Pv[:, 1], Pv[:, 0])
    vcol(o, mix(hexc('#fbf6ec'), hexc('#d9b9c4'), .55 * (.5 + .5 * np.sin(a * 22)) * sstep(.055, .01, Pv[:, 2])))
    return o


def shallot(n='shallot'):
    o = onion(n, '#a8506a', '#d98a8a', .021)
    return warp(o, lambda P: P * [1, 1, 1.12])


def lemon(n='lemon'):
    o = lathe(n, [(0, -.046), (.006, -.043), (.014, -.034), (.026, -.018), (.030, 0), (.026, .018), (.014, .034), (.007, .043), (0, .046)], 24, [WG()], smooth_n=26, axis='X')
    bumpy(o, .0009, 160, 3, 1)
    grad(o, '#f2c21e', '#fbdc3c')
    return warp(o, lambda P: P + [0, 0, .029])


def eggplant(n='eggplant'):
    t = np.linspace(0, 1, 24)
    R = np.interp(t, [0, .12, .4, .75, 1], [.014, .018, .026, .034, .020])
    o = tube(n, np.stack([.17 * t, .014 * np.sin(t * 2.6), 0 * t + .034], 1), R, 18, [WG()])
    vcol(o, np.tile(hexc('#5b2a6b'), (len(o.data.vertices), 1)))
    c = tube('c', [(-.012, 0, .034), (.006, 0, .034), (.022, .002, .034)], [.017, .0195, .0175], 14, [W()])
    s = tube('s', [(-.034, -.004, .040), (-.008, 0, .034)], [.0045, .006], 10, [W()])
    j = join([c, s])
    vcol(j, np.tile(hexc('#6c9a48'), (len(j.data.vertices), 1)))
    return join([o, j], n)


def pepper(n='pepper', c='#e8b71c'):
    o = lathe(n, [(0, .010), (.012, .001), (.024, .004), (.034, .022), (.037, .050), (.031, .070), (.018, .073), (.007, .064), (0, .063)], 32, [WG()], smooth_n=30)
    warp(o, lambda P: P * np.stack([1 + .11 * np.abs(np.cos(1.5 * np.arctan2(P[:, 1], P[:, 0]))) - .06] * 2 + [np.ones(len(P))], 1))
    k = hexc(c)
    vcol(o, np.tile(k, (len(o.data.vertices), 1)) * (.94 + .12 * fbm(coords(o) * 30, 2, 1))[:, None])
    s = tube('s', [(0, 0, .060), (.002, 0, .076), (.008, 0, .090)], [.006, .0046, .0056], 10, [W()])
    vcol(s, np.tile(hexc('#5c8f3e'), (len(s.data.vertices), 1)))
    return join([o, s], n)


def potato(n='potato', seed=1):
    o = ico(n, .034, (0, 0, .026), (1.35, 1, .86), 4, [WM()])
    bumpy(o, .006, 22, seed, 2)
    Pv = coords(o)
    vcol(o, mix(hexc('#d8ab6a'), hexc('#b9864a'), sstep(.45, .72, fbm(Pv * 60, 3, seed))))
    return o


def corn(n='corn'):
    t = np.linspace(0, 1, 34)
    o = tube(n, np.stack([.15 * t, 0 * t, 0 * t + .023], 1), .0215 * np.sqrt(np.clip(1 - (t * .92) ** 5, 0.02, 1)), 36, [WG()])
    Pv = coords(o)
    a = np.arctan2(Pv[:, 2] - .023, Pv[:, 1])
    k = np.abs(np.sin(a * 7)) * np.abs(np.sin(Pv[:, 0] * 260))
    N = normals(o)
    set_coords(o, Pv + N * (k * .0022)[:, None])
    vcol(o, mix(hexc('#e39a1c'), hexc('#ffd84a'), k ** .5))
    L = []
    for i in range(4):
        b = i / 4 * math.tau + .4
        L.append(tube('l', catmull(np.array([(-.012, 0, .023), (.03, .023 * math.cos(b), .023 + .023 * math.sin(b)), (.085, .034 * math.cos(b), .024 + .030 * math.sin(b))]), 9), np.interp(np.linspace(0, 1, 9), [0, .4, 1], [.010, .017, .003]), 10, [W()], flat=.16))
    l = join(L)
    grad(l, '#86b04c', '#bcd97a', axis=0)
    return warp(join([o, l], n), lambda P: np.stack([P[:, 0], P[:, 1], np.maximum(P[:, 2], .001)], 1))


def broccoli(n='broccoli'):
    rng = random.Random(2)
    P = []
    for i in range(26):
        a, e = rng.uniform(0, math.tau), rng.uniform(.15, 1.5)
        P.append(ball('b', rng.uniform(.015, .022), (.038 * math.cos(a) * math.cos(e), .038 * math.sin(a) * math.cos(e), .062 + .026 * math.sin(e)), (1, 1, .9), 12))
    h = remesh(P, .0036, 'h', smooth=1, dec=.35, mats=[WM()])
    bumpy(h, .0026, 190, 3, 1)
    Pv = coords(h)
    vcol(h, mix(hexc('#2f6b2c'), hexc('#67a645'), sstep(.3, .75, fbm(Pv * 130, 2, 4))))
    s = tube('s', [(0, 0, .002), (0, 0, .035), (0, 0, .062)], [.016, .015, .026], 14, [W()])
    grad(s, '#a9c97c', '#8db85e')
    return join([h, s], n)


def pumpkin(n='pumpkin', r=1.):
    o = lathe(n, [(0, .012), (.02, .004), (.055, .010), (.082, .040), (.080, .078), (.052, .104), (.018, .106), (0, .100)], 60, [W()], smooth_n=26)
    warp(o, lambda P: P * np.stack([1 + .085 * np.abs(np.sin(5 * np.arctan2(P[:, 1], P[:, 0]))) - .03] * 2 + [np.ones(len(P))], 1))
    Pv = coords(o)
    a = np.abs(np.sin(5 * np.arctan2(Pv[:, 1], Pv[:, 0])))
    vcol(o, mix(hexc('#cf6a1c'), hexc('#f39a34'), a ** .7))
    s = tube('s', [(0, 0, .098), (.004, 0, .118), (.016, 0, .134)], [.012, .008, .0095], 12, [W()])
    vcol(s, np.tile(hexc('#7d8a46'), (len(s.data.vertices), 1)))
    return warp(join([o, s], n), lambda P: P * r)


def apple(n='apple', c0='#c92c26', c1='#ef7a3a'):
    o = lathe(n, [(0, .010), (.010, .002), (.022, .004), (.034, .024), (.036, .042), (.028, .060), (.013, .064), (.004, .056), (0, .054)], 26, [WG()], smooth_n=26)
    Pv = coords(o)
    a = np.arctan2(Pv[:, 1], Pv[:, 0])
    vcol(o, mix(hexc(c0), hexc(c1), sstep(.45, .8, fbm(np.stack([np.cos(a) * 3, np.sin(a) * 3, Pv[:, 2] * 12], 1), 3, 3))))
    s = tube('s', [(0, 0, .052), (.002, 0, .066), (.006, 0, .076)], [.0018, .0016, .0022], 8, [W()])
    vcol(s, np.tile(hexc('#6b4a2c'), (len(s.data.vertices), 1)))
    return join([o, s], n)


def mushroom(n='mushroom', r=.026):
    k = r / .026
    c = lathe('cap', [(0, .020), (.010, .0195), (.0215, .0185), (.0255, .0200), (.0268, .0255), (.0240, .0335), (.0160, .0400), (.0070, .0425), (0, .0428)], 30, [W()], smooth_n=30)
    Pv = coords(c)
    a = np.arctan2(Pv[:, 1], Pv[:, 0])
    rad = np.hypot(Pv[:, 0], Pv[:, 1])
    under = (Pv[:, 2] < .0205) & (rad < .0245)
    n1 = fbm(Pv * 120, 3, 7)
    col = mix(hexc('#cf9a68'), hexc('#a9713f'), sstep(.35, .8, n1) * .8)
    col = mix(col, hexc('#e2b98c'), sstep(.036, .043, Pv[:, 2]) * .45)
    col = mix(col, hexc('#ecd3b0'), sstep(.0245, .0200, Pv[:, 2]) * .8)      # ขอบหมวกสีอ่อน
    col[under] = mix(hexc('#8a5a3c'), hexc('#c49872'), (.5 + .5 * np.sin(a * 40)))[under]
    vcol(c, col)
    s = lathe('stem', [(0, 0), (.0085, .0), (.0110, .004), (.0095, .012), (.0100, .022), (0, .023)], 18, [W()], smooth_n=16)
    grad(s, '#d9bf9c', '#f5ead8', var=.1)
    return warp(join([c, s], n), lambda P: P * k)


def mushroom_slice(n='mushroom_slice'):
    pts = [(-.0085, 0), (.0085, 0), (.0095, .012), (.0100, .019), (.0225, .0185), (.0265, .0235), (.0240, .0335), (.0160, .0400), (0, .0428), (-.0160, .0400), (-.0240, .0335), (-.0265, .0235), (-.0225, .0185), (-.0100, .019), (-.0095, .012)]
    q = catmull(np.array([(x, y, 0) for x, y in pts]), 44, closed=True)[:, :2]
    o = shape(n, [tuple(p) for p in q], .0055, .0012, [W()], rot=(math.pi / 2, 0, 0))
    apply_tf(o)
    Pv = coords(o)
    d = np.hypot(Pv[:, 0], (Pv[:, 2] - .026) * 1.2)
    vcol(o, mix(hexc('#fbf0dc'), hexc('#bd8450'), sstep(.0210, .0262, d) * sstep(.016, .020, Pv[:, 2])))
    return o


def herb(n='thyme', kind='thyme'):
    P = []
    rng = random.Random(4)
    m = 7 if kind == 'thyme' else 5
    for i in range(m):
        a = (i / m - .5) * .55
        L = .115 + .02 * rng.random()
        path = np.array([(0, 0, .004 + .001 * i), (L * .45 * math.cos(a), L * .45 * math.sin(a), .008 + .004 * rng.random()), (L * math.cos(a * 1.3), L * math.sin(a * 1.3), .006 + .012 * rng.random())])
        q = catmull(path, 14)
        s = tube('s', q, np.linspace(.0013, .0007, 14), 6, [W()], cap_n=2)
        vcol(s, np.tile(hexc('#94804f' if kind == 'thyme' else '#8a7a4a'), (len(s.data.vertices), 1)))
        P.append(s)
        LV = []
        for j in range(3, 14):
            for sd in (1, -1):
                d = q[min(j + 1, 13)] - q[j - 1]
                d /= np.linalg.norm(d)
                side = np.cross(d, [0, 0, 1]) * sd
                if kind == 'thyme':
                    t = q[j] + side * .0065 + d * .003 + [0, 0, rng.uniform(-.002, .004)]
                    LV.append(tube('l', [q[j], (q[j] + t) / 2, t], [.0009, .0032, .0009], 6, [W()], flat=.4, cap_n=2))
                else:
                    t = q[j] + side * .010 + d * .012 + [0, 0, rng.uniform(-.003, .005)]
                    LV.append(tube('l', [q[j], (q[j] + t) / 2, t], [.0012, .0018, .0009], 5, [W()], cap_n=1))
        l = join(LV)
        grad(l, *(('#5f9f3f', '#b5dc78') if kind == 'thyme' else ('#4a8f55', '#9cc894')), axis=0, var=.15)
        P.append(l)
    tie = tube('t', [(.022 + .0 * k, .0095 * math.cos(k / 14 * math.tau), .010 + .0085 * math.sin(k / 14 * math.tau)) for k in range(15)], .0016, 6, [W()], caps=False)
    vcol(tie, np.tile(hexc('#e9d9b8'), (len(tie.data.vertices), 1)))
    return join([*P, tie], n)


def asparagus(n='asparagus'):
    t = np.linspace(0, 1, 26)
    R = np.interp(t, [0, .1, .7, .82, .93, 1], [.0052, .0056, .0050, .0062, .0046, .0012])
    o = tube(n, np.stack([.17 * t - .085, 0 * t, 0 * t + .006], 1), R, 12, [W()])
    P = [o]
    grad(o, '#cfe796', '#6fb548', axis=0, var=.06)
    L = []
    for i in range(12):
        x = .02 + i * .0052 if i > 3 else -.055 + i * .022
        a = i * 2.4
        rr = np.interp((x + .085) / .17, t, R)
        L.append(tube('l', [(x, rr * .9 * math.cos(a), .006 + rr * .9 * math.sin(a)), (x + .006, rr * 1.12 * math.cos(a), .006 + rr * 1.12 * math.sin(a)), (x + .012, rr * .95 * math.cos(a), .006 + rr * .95 * math.sin(a))], [.0024, .0027, .0006], 6, [W()], flat=.4, cap_n=2))
    l = join(L)
    grad(l, '#86bd58', '#8a72a6', axis=0)
    return join([o, l], n)


def loaf(n='loaf', L=.20, r=.052, seed=0, cuts=4):
    t = np.linspace(-1, 1, 40)
    prof = (1 - np.abs(t) ** 2.6) ** .5
    a = np.linspace(0, math.tau, 32, endpoint=False)
    G = np.zeros((40, 32, 3))
    for i in range(40):
        rr = r * max(prof[i], .02)
        G[i] = np.stack([np.full(32, t[i] * L / 2), rr * np.cos(a), np.maximum(r * .62 + rr * .82 * np.sin(a), .0)], 1)
    o = grid_mesh(n, G, [WM()], wrap_u=True, cap0=True, cap1=True)
    P = coords(o)
    x = P[:, 0] / L
    k = np.zeros(len(P))
    for c in range(cuts):
        cx = (c + .5) / cuts * .8 - .4
        k = np.maximum(k, np.exp(-((x - cx - P[:, 1] / L * .9) / .028) ** 2))
    k *= sstep(r * .6, r * 1.2, P[:, 2])
    set_coords(o, P - np.array([0, 0, 1]) * (k * .006)[:, None])
    c = mix(hexc('#e2a55a'), hexc('#a85f26'), sstep(.3, .75, fbm(P * 26, 3, seed) + (P[:, 2] - r) / r * .25))
    vcol(o, mix(c, hexc('#f6dfae'), k * .9))
    return o


def baguette(n='baguette'):
    return loaf(n, .42, .030, 3, 6)


def croissant(n='croissant'):
    t = np.linspace(-1, 1, 60)
    a = t * 1.35
    path = np.stack([.062 * np.sin(a), .050 * (1 - np.cos(a)), 0 * t + .022], 1)
    R = .026 * (1 - np.abs(t) ** 1.8 * .78)
    seg_ = np.abs(((t * 3.5 + .5) % 1) - .5) * 2
    R = R * (1.06 - .20 * seg_ ** 4)
    o = tube(n, path, R, 20, [W()], flat=.86)
    P = coords(o)
    aa = np.interp(P[:, 0], path[:, 0], t)
    s = np.abs(((aa * 3.5 + .5) % 1) - .5) * 2
    vcol(o, mix(hexc('#f0b35c'), hexc('#a9601f'), np.clip(s ** 3 * .8 + (P[:, 2] / .05) * .25 + .25 * (fbm(P * 60, 2, 2) - .5), 0, 1)))
    return o


def cheese_wheel(n='cheese_wheel', c='#f3c546', rind='#d98a2e'):
    pts = [(0, 0)] + [(math.cos(a), math.sin(a)) for a in np.linspace(.42, math.tau, 40)]
    o = shape(n, [(x * .085, y * .085) for x, y in pts], .052, .006, [W()], (0, 0, .026))
    apply_tf(o)
    P = coords(o)
    r = np.hypot(P[:, 0], P[:, 1])
    vcol(o, mix(hexc(c), hexc(rind), sstep(.080, .084, r)))
    return o


def cheese_wedge(n='cheese_wedge'):
    o = shape(n, [(0, 0), (.095, -.030), (.100, 0), (.095, .030)], .045, .004, [W()], (0, 0, .0225))
    apply_tf(o)
    holes = [((.045, -.016, .030), .008), ((.070, -.024, .016), .010), ((.030, -.010, .014), .006), ((.062, .004, .046), .010), ((.036, .004, .046), .006), ((.086, .010, .046), .006)]
    for c, r in holes:
        cut(o, ball('h', r, c, (1, 1, 1), 16))
    auto_smooth(o, 35)
    vcol(o, np.tile(hexc('#f7cf55'), (len(o.data.vertices), 1)))
    return o


def sausage_string(n='sausages', k=6):
    P = []
    a0 = 0
    for i in range(k):
        x = i * .062
        y0, y1 = (0, -.0), (0, 0)
        c = tube('s', catmull(np.array([(x, 0, -.012), (x + .031, 0, -.040), (x + .062, 0, -.012)]), 14), np.interp(np.linspace(0, 1, 14), [0, .12, .5, .88, 1], [.005, .0145, .0165, .0145, .005]), 14, [WG()])
        grad(c, '#a33a26', '#c9583a', seed=i, var=.12)
        P.append(c)
    return join(P, n)


def ham(n='ham'):
    t = np.linspace(0, 1, 34)
    R = np.interp(t, [0, .10, .35, .62, .82, .93, 1], [.030, .062, .082, .066, .034, .022, .020])
    o = tube(n, np.stack([0 * t, .012 * np.sin(t * 3), .02 - .34 * (1 - t)], 1), R, 26, [WG()], flat=.72, smooth_n=0)
    P = coords(o)
    nn = fbm(P * 18, 4, 5)
    vcol(o, mix(hexc('#b34a2c'), hexc('#e6a56c'), sstep(.38, .72, nn)))
    r = tube('r', [(0, .0, -.02), (0, 0, .035), (0, 0, .085)], .003, 8, [WM()])
    vcol(r, np.tile(hexc('#e8d6ac'), (len(r.data.vertices), 1)))
    return join([o, r], n)


def bacon_slab(n='bacon'):
    o = rbox(n, (.16, .085, .042), .012, 4, (0, 0, .021), mats=[WG()])
    mod(o, 'SUBSURF', levels=2, render_levels=2)
    bumpy(o, .0022, 28, 1, 2)
    P = coords(o)
    s = np.sin((P[:, 2] + .012 * fbm(P * 14, 2, 2)) * 330)
    vcol(o, mix(hexc('#c23d38'), hexc('#f6ddcb'), sstep(-.1, .55, s)))
    return o


def egg(n='egg', c='#efc7a0', r=.0225):
    o = lathe(n, [(0, 0), (.0095, .0022), (.0185, .0120), (.0225, .0255), (.0195, .0400), (.0105, .0520), (0, .0560)], 26, [mat('eggshell', '#ffffff', .48)], smooth_n=28)
    P = coords(o)
    vcol(o, np.tile(hexc(c), (len(P), 1)) * (.97 + .06 * fbm(P * 90, 2, 1))[:, None])
    return warp(o, lambda P: P * (r / .0225))


def egg_tray(n='egg_tray', k=(3, 2), eggs=True):
    b = rbox('t', (k[0] * .056 + .012, k[1] * .056 + .012, .026), .006, 3, (0, 0, .013), mats=[mat('carton', '#c9b79c', .95)])
    white(b)
    P = [b]
    for i in range(k[0]):
        for j in range(k[1]):
            x, y = (i - (k[0] - 1) / 2) * .056, (j - (k[1] - 1) / 2) * .056
            if eggs:
                P.append(egg('e', ['#efc7a0', '#f6dcc0', '#e8b98e'][(i + j * 2) % 3]))
                P[-1].location = (x, y, .010)
    return join(P, n)


def butter(n='butter'):
    o = rbox('b', (.095, .048, .040), .004, 3, (0, 0, .020), mats=[W()])
    vcol(o, np.tile(hexc('#fbe08a'), (len(o.data.vertices), 1)))
    w = rbox('w', (.052, .0515, .0435), .004, 3, (-.024, 0, .0208), mats=[mat('foil', '#f3f0e6', .35, metal=0)])
    white(w)
    s = rbox('s', (.053, .0522, .014), .003, 2, (-.0238, 0, .0215), mats=[mat('foilblue', '#3b6fb6', .5)])
    white(s)
    return join([o, w, s], n)


def milk(n='milk'):
    g = lathe('g', [(0, 0), (.030, 0), (.034, .004), (.034, .095), (.028, .118), (.017, .140), (.0165, .160), (.0185, .163), (.0185, .170), (0, .170)], 30, [mat('milkglass', '#fbfbf6', .18, coat=.5)], smooth_n=0)
    auto_smooth(g, 50)
    c = cyl('c', .0205, .014, (0, 0, .166), 24, .003, [mat('capred', '#d8453e', .5)])
    return white(join([g, c], n))


def jar(n='jar', fill='#c9583a', lid='#d8453e', h=.085, r=.032):
    b = lathe('b', [(0, .002), (r * .9, .002), (r, .008), (r, h * .80), (r * .86, h * .90), (r * .86, h * .97), (0, h * .97)], 30, [mat('jar_' + fill[1:], fill, .16, coat=.6)])
    auto_smooth(b, 45)
    l = cyl('l', r * .96, h * .17, (0, 0, h * .93), 30, .003, [mat('lid_' + lid[1:], lid, .4)])
    s = cyl('s', r * 1.012, h * .42, (0, 0, h * .24), 30, .001, [mat('label', '#fbf3df', .8)])
    return white(join([b, l, s], n))


def bottle(n='bottle', c='#4c7a3a', cork='#d9a566', label='#fbf3df', h=.24, uncorked=False):
    b = lathe('b', [(0, 0), (.029, 0), (.033, .004), (.033, h * .58), (.028, h * .68), (.0125, h * .80), (.0115, h * .94), (.0140, h * .945), (.0140, h * .975), (0, h * .975)], 30, [mat('bot_' + c[1:], c, .12, coat=.8)])
    auto_smooth(b, 45)
    k = cyl('k', .0105, h * .06, (0, 0, h * .965), 18, .002, [mat('cork_' + cork[1:], cork, .8)])
    l = cyl('l', .0336, h * .28, (0, 0, h * .17), 30, .001, [mat('label', '#fbf3df', .8)])
    q = cyl('q', .0340, h * .05, (0, 0, h * .35), 30, .001, [mat('labelred', '#c9423c', .7)])
    return white(join([b, l, q] if uncorked else [b, k, l, q], n))


def flour_bag(n='flour_bag'):
    o = rbox('b', (.110, .070, .150), .018, 4, (0, 0, .075), mats=[mat('paper', '#f3e7cf', .92)])
    mod(o, 'SUBSURF', levels=2, render_levels=2)
    bumpy(o, .0035, 24, 2, 2)
    white(o)
    t = rbox('t', (.108, .030, .026), .006, 3, (0, 0, .156), mats=[mat('paper', '#f3e7cf', .92)])
    white(t)
    # ตรารวงข้าว
    L = []
    for i in range(5):
        for s in (1, -1):
            L.append(ball('g', .0055, (s * .009, -.0372, .052 + i * .011), (1, .35, 1.6), 10, [mat('wheat', '#d99a2b', .7)], rot=(0, s * -.5, 0)))
    L.append(tube('st', [(0, -.0372, .034), (0, -.0372, .108)], .0016, 6, [mat('wheat', '#d99a2b', .7)]))
    w = join(L)
    white(w)
    return join([o, t, w], n)


def pastry_roll(n='pastry_roll'):
    """แป้งพัฟม้วนในกระดาษ"""
    o = tube('r', [(-.12, 0, .026), (.12, 0, .026)], .026, 28, [W()], caps=True, cap_n=2)
    vcol(o, np.tile(hexc('#f6e2b8'), (len(o.data.vertices), 1)))
    p = tube('p', [(-.085, 0, .026), (.085, 0, .026)], .0272, 28, [mat('paperblue', '#5b8fc4', .7)], caps=False)
    white(p)
    q = tube('q', [(-.030, 0, .026), (.030, 0, .026)], .0278, 28, [mat('label', '#fbf3df', .8)], caps=False)
    white(q)
    S = []
    for sx in (1, -1):
        sp = [(sx * .1335, .022 * k * math.cos(k * 15), .026 + .022 * k * math.sin(k * 15)) for k in np.linspace(.05, 1, 50)]
        S.append(tube('sp', sp, .0012, 5, [W()], cap_n=1))
    s = join(S)
    vcol(s, np.tile(hexc('#caa566'), (len(s.data.vertices), 1)))
    return join([o, p, q, s], n)


def plant(n='plant', pot='#d9764a', leaf=('#3f8a4a', '#8cc46a'), k=16, h=.16, seed=1):
    rng = random.Random(seed)
    p = lathe('p', [(0, 0), (.036, 0), (.042, .004), (.052, .064), (.058, .066), (.058, .078), (.050, .080), (.048, .070), (0, .068)], 28, [mat('pot_' + pot[1:], pot, .75)])
    auto_smooth(p, 40)
    white(p)
    L = []
    for i in range(k):
        a, r = i * 2.4 + rng.random(), rng.uniform(.03, .085)
        zz = h * rng.uniform(.75, 1.25)
        tip = np.array([r * math.cos(a), r * math.sin(a), .07 + zz])
        L.append(tube('l', catmull(np.array([(0, 0, .066), tip * [.35, .35, .75], tip, tip + [.030 * math.cos(a), .030 * math.sin(a), -.012]]), 11), np.interp(np.linspace(0, 1, 11), [0, .45, .78, 1], [.0022, .003, .019, .001]), 8, [W()], flat=.16))
    l = join(L)
    grad(l, leaf[0], leaf[1], .07, .07 + h * 1.1, var=.10)
    return join([p, l], n)


def flowers(n='flowers', pot='#8fb7c9', cols=('#f06a7a', '#ffd35a', '#fff3e8'), seed=2):
    o = plant('f', pot, k=14, h=.10, seed=seed)
    rng = random.Random(seed)
    F = []
    for i in range(11):
        a, r = i * 2.4, .014 + .058 * math.sqrt(i / 11)
        c = np.array([r * math.cos(a), r * math.sin(a), .178 + .03 * rng.random() - r * .3])
        pt = []
        for j in range(5):
            b = j / 5 * math.tau
            pt.append(ball('p', .0088, tuple(c + [.0098 * math.cos(b), .0098 * math.sin(b), 0]), (1, 1, .5), 10, [W()]))
        pt = join(pt)
        vcol(pt, np.tile(hexc(cols[i % len(cols)]), (len(pt.data.vertices), 1)))
        m = ball('m', .0062, tuple(c + [0, 0, .003]), (1, 1, .7), 10, [W()])
        vcol(m, np.tile(hexc('#f4a62a'), (len(m.data.vertices), 1)))
        F += [pt, m]
    return join([o, *F], n)


LIST = dict(tomato=tomato, carrot=carrot, lettuce=lettuce, onion=onion, garlic=garlic, shallot=shallot, lemon=lemon, eggplant=eggplant, pepper=pepper,
            pepper_r=lambda: pepper('pepper_r', '#d8382c'), potato=potato, corn=corn, broccoli=broccoli, pumpkin=pumpkin, apple=apple, mushroom=mushroom, mushroom_slice=mushroom_slice,
            thyme=herb, rosemary=lambda: herb('rosemary', 'rosemary'), asparagus=asparagus, loaf=loaf, baguette=baguette, croissant=croissant, cheese_wheel=cheese_wheel, cheese_wedge=cheese_wedge,
            sausages=sausage_string, ham=ham, bacon=bacon_slab, egg=egg, egg_tray=egg_tray, butter=butter, milk=milk, jar=jar, jar_y=lambda: jar('jar_y', '#e8b02c', '#6b8f3a'),
            jar_g=lambda: jar('jar_g', '#7fa048', '#e9e2cf'), jar_w=lambda: jar('jar_w', '#f1e4c8', '#7a5a44', .105, .036), bottle=bottle, oil=lambda: bottle('oil', '#d9a92c', '#5b7a3a', h=.225), oil_open=lambda: bottle('oil_open', '#d9a92c', '#5b7a3a', h=.225, uncorked=True),
            flour_bag=flour_bag, pastry_roll=pastry_roll, plant=plant, plant2=lambda: plant('plant2', '#f1e6d0', ('#4c7d3a', '#b5d472'), 22, .11, 5), flowers=flowers,
            flowers2=lambda: flowers('flowers2', '#e6c069', ('#a98be0', '#ff9fb8', '#ffffff'), 6))

if __name__ == '__main__':
    reset()
    objs = []
    for i, (k, f) in enumerate(LIST.items()):
        o = f()
        o.name = k
        o.location = ((i % 8) * .30, (i // 8) * .30, 0)
        objs.append(o)
    lo = {'sausages': 0, 'ham': 0}
    herbs = [o for o in objs if o.name in ('thyme', 'rosemary')]
    ao([o for o in objs if o not in herbs], rays=20, dist=.05, strength=.55)
    ao(herbs, rays=16, dist=.012, strength=.35)
    print('TRIS', sorted(((tris([o]), o.name) for o in objs), reverse=True)[:10])
    if '--preview' in sys.argv:
        for o in objs:
            if o.name in ('sausages', 'ham'):
                o.location.z += .3 if o.name == 'ham' else .06
        preview(sys.argv[sys.argv.index('--preview') + 1], target=(1.03, .72, .03), dist=4.0, yaw=0, pitch=50, fov=34, res=(1300, 1000), samples=16, sun=2.2, bg='#c9d4dc')
    for o in objs:
        o.location = (0, 0, 0)
    export(os.path.join(MODELS, 'goods.glb'), objs)
    save_blend('goods')
