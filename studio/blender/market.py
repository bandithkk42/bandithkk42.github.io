"""ตลาดเช้าริมถนนหินปู -> assets/models/market.glb   ถนนทอดตามแกน Z, ร้านสองฝั่ง (x- / x+)
python market.py"""
from setkit import *

CY = .74      # หน้าเคาน์เตอร์
CX = 2.05     # ขอบเคาน์เตอร์ฝั่งถนน


def tint(o, c, k=.05, seed=0):
    P = coords(o)
    n = (fbm(P * 1.7 + seed, 3, seed) - .5) * 2 * k
    return vcol(o, np.clip(hexc(c) * (1 + n[:, None]), 0, 1))


def M():
    c, h = T.cobble(1024)
    cob = T.pbr('cobble', c, h, .78, 3.2)
    c, h = T.plaster(512, ('#ffffff', '#efe9e0'))
    pl = T.pbr('plasterw', c, h, .95, 1.4)
    c, h = T.rooftile(512)
    rf = T.pbr('rooft', c, h, .80, 3.)
    c, h = T.planks('stallw', 512, 4, 1, ('#dcaa70', '#bd8650'), '#6b4526', .2, 1.1, 6)
    wd = T.pbr('stallw', c, h, .65, 2.)
    c, h = T.brick(512)
    br = T.pbr('brickm', c, h, .85, 2.4)
    S = {k: mat('aw_' + k, '#ffffff', .85, tex=np_image('aw_' + k, T.stripes(256, 1, a, '#fff6e6'), True)) for k, a in (('red', '#d8453e'), ('green', '#5c9f52'), ('yellow', '#eeb03a'), ('blue', '#4f8fc0'), ('teal', '#4f8f8a'), ('pink', '#e58aa0'))}
    return dict(cob=cob, pl=pl, roof=rf, wood=wd, brick=br, aw=S, vc=mat('vcp', '#ffffff', .7), white=mat('mwhite', '#fff8ea', .6), glass=mat('winb', '#7fb2cf', .10, coat=.6), iron=mat('ironm', '#2f3a3c', .5, .4), rope=mat('rope', '#d8bd8c', .9), leaf=mat('leafm', '#ffffff', .85), brass=mat('brass', '#d9a94a', .28, 1.), steel=mat('steelb', '#c9ced2', .30, .9), bulb=mat('bulb', '#fff2d0', .5, emit='#ffd48a', emit_strength=1.), stone=mat('stone', '#d9cdb8', .9))


def place(objs, x, z, ry, name):
    o = join(objs, name)
    o.location, o.rotation_euler = g(x, 0, z), (0, 0, ry)
    return apply_tf(o)


def house(m, w, h, col, seed, floors=2, shutter='#6b9c94', door='#b5533f', shop=False):
    """บ้านแถว ผนังหน้าอยู่ z=0 หันไป +z กว้างตามแกน x"""
    r = random.Random(seed)
    P = []
    d = 2.2
    wl = B((-w / 2, w / 2), (0, h), (-d, 0), m['pl'], .03, 2, .5)
    tint(wl, col, .05, seed)
    P.append(wl)
    b = B((-w / 2 - .02, w / 2 + .02), (0, .42), (-d, .03), m['pl'], .02, 2, .8)
    tint(b, '#cbbda6', .08, seed)
    P.append(b)
    for y in (h * .5, ):
        P.append(tint(B((-w / 2 - .02, w / 2 + .02), (y - .05, y + .05), (-.02, .06), m['vc'], .02), '#fff4e0'))
    n = 2 if w < 2.7 else 3
    fh = h / floors

    def win(cx, cy, ww, wh, box):
        Q = [B((cx - ww / 2, cx + ww / 2), (cy - wh / 2, cy + wh / 2), (-.01, .012), m['glass'], .002, 1)]
        white(Q[0])
        fr = []
        for a, bb in (((cx - ww / 2 - .05, cx + ww / 2 + .05), (cy + wh / 2, cy + wh / 2 + .06)), ((cx - ww / 2 - .07, cx + ww / 2 + .07), (cy - wh / 2 - .06, cy - wh / 2)), ((cx - ww / 2 - .05, cx - ww / 2), (cy - wh / 2, cy + wh / 2)), ((cx + ww / 2, cx + ww / 2 + .05), (cy - wh / 2, cy + wh / 2)), ((cx - .015, cx + .015), (cy - wh / 2, cy + wh / 2)), ((cx - ww / 2, cx + ww / 2), (cy + .04, cy + .07))):
            fr.append(B(a, bb, (-.01, .045), m['white'], .008, 1))
        Q += [white(q) for q in fr]
        for s in (-1, 1):
            x0 = cx + s * (ww / 2 + .06)
            q = B(sorted((x0, x0 + s * .20)), (cy - wh / 2 - .02, cy + wh / 2 + .02), (0, .035), m['vc'], .008, 1)
            Q.append(tint(q, shutter, .05, seed))
            for k in range(4):
                yy = cy - wh / 2 + wh * (k + .5) / 4
                Q.append(tint(B(sorted((x0 + s * .025, x0 + s * .175)), (yy - wh * .09, yy + wh * .09), (.03, .044), m['vc'], .004, 1), shutter, .12, seed + k))
        if box:
            Q.append(tint(B((cx - ww / 2 - .06, cx + ww / 2 + .06), (cy - wh / 2 - .20, cy - wh / 2 - .06), (.03, .20), m['vc'], .015, 1), '#a9683c'))
            fl = []
            cols = r.choice([['#e8505b', '#ff9aa8'], ['#f3b73e', '#fff2c0'], ['#d86bc0', '#ffd0ee']])
            for k in range(13):
                q = ico('f', r.uniform(.032, .052), g(cx + r.uniform(-ww / 2, ww / 2), cy - wh / 2 - .04 + r.uniform(0, .07), .115 + r.uniform(-.06, .07)), sub=1, mats=[m['vc']])
                fl.append(tint(q, r.choice(['#5c9f52', '#75b45c', *cols, *cols]), .08, k))
            Q += fl
        return Q
    for f in range(floors):
        cy = fh * (f + .56)
        xs = [(-w / 2 + w * (i + .5) / n) for i in range(n)]
        for i, cx in enumerate(xs):
            if f == 0 and i == seed % n:
                P.append(tint(B((cx - .30, cx + .30), (.0, 1.42), (-.02, .05), m['vc'], .02), door, .08, seed))
                P.append(white(B((cx - .37, cx + .37), (.0, 1.50), (-.02, .025), m['white'], .02, 1)))
                P.append(white(B((cx - .19, cx + .19), (.92, 1.30), (.045, .056), m['glass'], .01, 1)))
                P.append(white(ball('k', .028, g(cx + .22, .72, .075), seg=12, mats=[m['brass']])))
                P.append(tint(B((cx - .42, cx + .42), (0, .10), (0, .30), m['vc'], .02), '#cbbda6'))
                continue
            P += win(cx, cy, .52, .74 if f else .66, f > 0 or r.random() < .4)
    # หลังคา
    rh = .95
    for s in (1, -1):
        zc = -d / 2 + s * (d / 4 + .09)
        q = B((-w / 2 - .14, w / 2 + .14), (-.035, .035), (-(math.hypot(d / 2 + .18, rh)) / 2, (math.hypot(d / 2 + .18, rh)) / 2), m['roof'], .012, 1)
        a = math.atan2(rh, d / 2 + .18)
        box_uv(q, .85)
        q.rotation_euler = (s * a if s > 0 else -a, 0, 0)
        q.rotation_euler = (s * a, 0, 0)
        q.location = g(0, h + rh / 2 - .02, zc)
        P.append(tint(q, r.choice(['#ffffff', '#ffe9dc', '#f6dede']), .06, seed))
    for s in (-1, 1):
        t = mesh_obj('gable', gp([(s * w / 2, h - .01, .0), (s * w / 2, h - .01, -d), (s * w / 2, h + rh - .06, -d / 2)]), [(0, 1, 2)], [m['pl']], [(0, 0), (1, 0), (.5, .5)], smooth=False)
        mod(t, 'SOLIDIFY', thickness=.04, offset=0)
        P.append(tint(t, col, .03, seed))
    P.append(tint(B((-w / 2 - .16, w / 2 + .16), (h + rh - .06, h + rh + .04), (-d / 2 - .09, -d / 2 + .09), m['vc'], .03), '#b5553c'))
    P.append(tint(B((-w / 2 - .05, w / 2 + .05), (h - .10, h + .02), (0, .14), m['vc'], .03), '#fff4e0'))
    cx = r.uniform(-w * .3, w * .3)
    P.append(white(B((cx - .16, cx + .16), (h + .4, h + rh + .35), (-d / 2 - .45, -d / 2 - .15), m['brick'], .02, 1, 1.2)))
    P.append(tint(B((cx - .20, cx + .20), (h + rh + .33, h + rh + .41), (-d / 2 - .49, -d / 2 - .11), m['vc'], .02), '#d9cdb8'))
    return P


def icon(kind, N=256):
    U, V = grid_uv(N, N)
    im = np.ones((N, N, 3)) * hexc('#fff3d8')
    el = lambda cx, cy, a, b, r=0.: sstep(.012, -.012, (np.hypot(((U - cx) * math.cos(r) + (V - cy) * math.sin(r)) / a, (-(U - cx) * math.sin(r) + (V - cy) * math.cos(r)) / b) - 1) * min(a, b))
    if kind == 'meat':
        im = mix(im, hexc('#f6c4b4'), np.maximum(el(.44, .54, .27, .21, .3), el(.62, .42, .17, .13, -.3)))
        im = mix(im, hexc('#cf3f41'), np.maximum(el(.44, .54, .22, .16, .3), el(.62, .42, .12, .085, -.3)))
        im = mix(im, hexc('#fff3e4'), el(.38, .57, .07, .055))
        im = mix(im, hexc('#e9b7a2'), el(.38, .57, .035, .028))
    elif kind == 'veg':
        im = mix(im, hexc('#f08a2c'), sstep(.01, -.01, np.maximum(np.abs(U - .5) - (V - .16) * .30, V - .62)))
        for q, y in ((-.02, .3), (.03, .42), (-.03, .52)):
            im = mix(im, hexc('#cf6a18'), sstep(.012, .0, np.abs(V - y)) * (np.abs(U - .5 - q) < .035))
        for q, r in ((-.10, .5), (0, 0), (.10, -.5)):
            im = mix(im, hexc('#5d9b3a'), el(.5 + q, .74, .042, .14, r))
    elif kind == 'cheese':
        t = np.maximum(np.maximum(.30 - V, V - .30 - (U - .14) * .62), U - .84)
        im = mix(im, hexc('#f5c244'), sstep(.01, -.01, t))
        im = mix(im, hexc('#fbe08a'), sstep(.01, -.01, np.maximum(t, V - .36)) * 0)
        for x, y, r in ((.62, .42, .045), (.74, .56, .04), (.50, .36, .028), (.76, .37, .03)):
            im = mix(im, hexc('#d99a25'), el(x, y, r, r))
    else:
        for i in range(5):
            a = -.9 + i * .45
            im = mix(im, hexc('#d98f35' if i % 2 else '#e8a94e'), el(.5 + .26 * math.sin(a), .36 + .20 * math.cos(a), .115 - .012 * abs(i - 2), .15 - .02 * abs(i - 2), -a * .8))
    return im


def sign(m, kind):
    """ป้ายกลมแขวน (จุดแขวน = 0,0,0)"""
    a = mat('sign_' + kind, '#ffffff', .7, tex=np_image('sign_' + kind, icon(kind), True))
    P = [white(cyl('s', .215, .040, (0, .02, -.26), 40, .008, [m['wood']], rot=(math.pi / 2, 0, 0)))]
    for s in (1, -1):
        q = cyl('f', .185, .003, (0, 0, 0), 40, 0, [a])
        PQ = coords(q)
        lay = q.data.uv_layers['UVMap']
        for l in q.data.loops:
            c = PQ[l.vertex_index]
            lay.data[l.index].uv = (.5 + c[0] / .37, .5 + c[1] / .37)
        q.rotation_euler = (math.pi / 2, 0, 0) if s > 0 else (math.pi / 2, 0, math.pi)
        q.location = (0, -s * .0200, -.26)
        P.append(white(q))
    for x in (-.12, .12):
        P.append(white(tube('c', [(x, 0, .02), (x, 0, -.08)], .004, 6, [m['iron']])))
    return P


def stall(m, aw, kind, w=2.5, style='flat'):
    """ร้าน: หน้าเคาน์เตอร์อยู่ z=0 หันหา +z (ถนน) คนขายยืน z=-.95"""
    P = []
    wd = m['wood']
    D_ = .62
    for x in (-w / 2, w / 2):
        P.append(white(B((x - .035, x + .035), (0, 1.86), (-.02, .05), wd, .008, 1, 1.4, True)))
        P.append(white(B((x - .035, x + .035), (0, 2.36), (-1.42, -1.35), wd, .008, 1, 1.4, True)))
        P.append(white(tube('b', gp([(x, 1.86, .015), (x, 2.33, -1.385)]), .026, 8, [wd])))
    P.append(white(B((-w / 2, w / 2), (1.80, 1.86), (-.01, .04), wd, .008, 1, 1.4)))
    P.append(white(B((-w / 2, w / 2), (2.28, 2.34), (-1.41, -1.36), wd, .008, 1, 1.4)))
    P.append(white(B((-w / 2 + .02, w / 2 - .02), (1.60, 1.64), (-1.40, -1.37), wd, .006, 1, 1.4)))
    # ผ้าใบลายทาง ขอบหยัก
    nu, W_ = 97, w + .24
    n = 9
    G = []
    for v in np.linspace(0, 1, 10):
        z = -1.46 + v * 1.98
        y = 2.40 - .52 * v - .05 * math.sin(v * math.pi)
        G.append([g((u - .5) * W_, y + .010 * math.sin(u * math.pi * 2 * n) * v, z) for u in np.linspace(0, 1, nu)])
    for v in (.25, .5, .75, 1.):
        row = []
        for u in np.linspace(0, 1, nu):
            f = abs(math.sin(u * math.pi * n))
            row.append(g((u - .5) * W_, 1.88 - v * (.10 + .085 * f ** .6), .525 + .012 * v))
        G.append(row)
    q = grid_mesh('aw', np.array(G), [m['aw'][aw]], uv_scale=(n, 1))
    mod(q, 'SOLIDIFY', thickness=.010)
    P.append(white(q))
    # เคาน์เตอร์
    P.append(white(B((-w / 2 + .03, w / 2 - .03), (CY - .045, CY), (-D_, .03), wd, .010, 2, 1.1)))
    k = 8
    for i in range(k):
        x0 = -w / 2 + .05 + (w - .1) * i / k
        P.append(tint(B((x0 + .004, x0 + (w - .1) / k - .004), (.05, CY - .045), (-.055, -.03), wd, .006, 1, 1.4, True), '#ffffff', .12, i))
    P.append(white(B((-w / 2 + .05, w / 2 - .05), (.05, CY - .05), (-D_ + .02, -.06), wd, .01, 1, 1.)))
    if style == 'crate':
        # ชั้นลังเอียงหน้าร้าน
        for i in range(3):
            x0 = -w / 2 + .10 + i * (w - .20) / 3
            x1 = x0 + (w - .20) / 3 - .035
            cr = crate(m, x1 - x0, .13, .40)
            cr.location, cr.rotation_euler = g((x0 + x1) / 2, .42, .235), (math.radians(26), 0, 0)
            P.append(cr)
        P.append(white(B((-w / 2 + .05, w / 2 - .05), (0, .33), (.02, .34), wd, .01, 1, 1.)))
    s = sign(m, kind)
    e = join(s, 'sg')
    e.location = g(0, 1.79, .13)
    P.append(e)
    # โคมไฟ
    for x in (-w * .28, w * .28):
        P.append(white(tube('l', gp([(x, 2.12, -.7), (x, 1.98, -.7)]), .004, 6, [m['iron']])))
        P.append(white(ball('b', .035, g(x, 1.95, -.7), seg=14, mats=[m['bulb']])))
    return P


def crate(m, w, h, d):
    P = []
    t = .014
    for y in (h * .28, h * .78):
        for z in (-d / 2 + t / 2, d / 2 - t / 2):
            P.append(tint(B((-w / 2, w / 2), (y - h * .19, y + h * .19), (z - t / 2, z + t / 2), m['wood'], .003, 1, 1.6), '#ffe9c8', .10, int(y * 99)))
        for x in (-w / 2 + t / 2, w / 2 - t / 2):
            P.append(tint(B((x - t / 2, x + t / 2), (y - h * .19, y + h * .19), (-d / 2 + t, d / 2 - t), m['wood'], .003, 1, 1.6), '#ffe9c8', .10, int(y * 77)))
    P.append(tint(B((-w / 2 + t, w / 2 - t), (0, .012), (-d / 2 + t, d / 2 - t), m['wood'], .002, 1, 1.6), '#d9b88c'))
    return join(P, 'crate')


def tree(m, s=1., seed=0):
    r = random.Random(seed)
    P = []
    t = tube('t', catmull(np.array(gp([(0, 0, 0), (.02, .5, .01), (-.02, 1.1, 0), (.02, 1.6, 0)])), 14), np.interp(np.linspace(0, 1, 14), [0, .15, 1], [.13, .085, .05]), 14, [m['leaf']])
    P.append(tint(t, '#8a6242', .15, seed))
    Q = []
    for i in range(26):
        a, u = i * 2.39996, (i + .5) / 26
        rr = .62 * math.sqrt(1 - (2 * u - 1) ** 2) * r.uniform(.85, 1.1)
        Q.append(ico('l', r.uniform(.26, .36), g(rr * math.cos(a), 2.06 + (2 * u - 1) * .52, rr * math.sin(a)), sub=2, mats=[m['leaf']]))
    b = remesh(Q, .055, 'leaf', smooth=2, dec=.42, mats=[m['leaf']])
    bumpy(b, .030, 14, seed, 2)
    Pp = coords(b)
    k = np.clip((Pp[:, 2] - 1.35) / 1.4, 0, 1)
    vcol(b, mix(hexc('#4d8f45'), hexc('#a9d86e'), k) * (.84 + .34 * fbm(Pp * 9, 3, seed))[:, None])
    P.append(b)
    o = join(P, 'tree')
    warp(o, lambda Q: Q * s)
    return o


def lamp(m):
    P = [tubeg([(0, 0, 0), (0, 2.35, 0)], .028, m['iron'], 12), cylg(0, 0, 0, .09, .16, m['iron'], 20, .02), cylg(0, .16, 0, .055, .10, m['iron'], 20, .02)]
    for s in (-1, 1):
        P.append(tubeg([(0, 2.02, 0), (s * .16, 2.14, 0), (s * .34, 2.10, 0)], .013, m['iron'], 8, 14))
        P.append(tubeg([(s * .34, 2.10, 0), (s * .34, 1.96, 0)], .006, m['iron'], 6))
    P = [white(p) for p in P]
    r = random.Random(4)
    for s in (-1, 1):
        for k in range(34):
            a, q = r.uniform(0, math.tau), r.uniform(0, .13)
            p = ico('f', r.uniform(.030, .050), g(s * .34 + q * math.cos(a), 1.86 + r.uniform(-.09, .07) * (1 - q * 3), q * math.sin(a)), sub=1, mats=[m['vc']])
            P.append(tint(p, r.choice(['#5c9f52', '#75b45c', '#4d8f45', '#e8505b', '#ff9aa8', '#fff2c0', '#d86bc0']), .06, k))
        P.append(tint(ball('b', .11, g(s * .34, 1.79, 0), (1, 1, .7), 18, [m['vc']]), '#9a6a3f'))
    P.append(white(lam(0, 2.35, 0, [(0, 0), (.05, 0), (.085, .05), (.11, .24), (.125, .25), (.13, .27), (.04, .37), (.015, .42), (0, .44)], m['iron'], 6)))
    P.append(white(lam(0, 2.40, 0, [(0, 0), (.080, 0), (.103, .18), (0, .18)], m['bulb'], 6)))
    return P


def bunting(m, z, y0, y1, sag, seed):
    P, r = [], random.Random(seed)
    X = np.linspace(-3.95, 3.95, 60)
    f = lambda x: (y0 + y1) / 2 + (y1 - y0) / 2 * x / 3.95 - sag * (1 - (x / 3.95) ** 2)
    P.append(white(tube('s', gp([(x, f(x), z + .02 * math.sin(x)) for x in X]), .006, 5, [m['rope']])))
    cols = ['#e8505b', '#fff6e6', '#f3b73e', '#5fb0c9', '#7cc07a', '#f29bb0']
    n = 19
    for i in range(n):
        x = -3.7 + 7.4 * i / (n - 1)
        y = f(x)
        a = r.uniform(-.25, .25)
        w, h = .135, .27
        G = []
        for v in np.linspace(0, 1, 5):
            G.append([g(x + (u - .5) * 2 * w * (1 - v * .98) , y - .008 - v * h, z + math.sin(a) * v * h * .5 + .012 * math.sin(v * 4 + i)) for u in np.linspace(0, 1, 5)])
        q = grid_mesh('f', np.array(G), [m['vc']])
        mod(q, 'SOLIDIFY', thickness=.004)
        P.append(tint(q, cols[(i + seed) % 6], .04, i))
    return P


def barrel(m):
    b = lathe('b', [(0, 0), (.165, 0), (.20, .12), (.215, .27), (.20, .42), (.165, .54), (.15, .54), (.15, .50), (0, .50)], 28, [m['wood']], smooth_n=0, uv_scale=(4, 1))
    auto_smooth(b, 45)
    P = [white(b)]
    for y, r in ((.09, .193), (.17, .211), (.37, .211), (.45, .193)):
        P.append(white(lam(0, y, 0, [(r, 0), (r + .006, .003), (r + .006, .025), (r, .028)], m['iron'], 28)))
    return P


def build():
    m = M()
    G_, S = [], []        # G_ = พื้น+บ้าน, S = ร้าน/ของ
    # ถนน (โค้งหลังเต่านิด ๆ) + ทางเท้า
    xs, zs = np.linspace(-4.6, 4.6, 24), np.linspace(-13, 12, 40)
    rd = grid_mesh('road', np.array([[g(x, .035 * (1 - (x / 4.6) ** 2) - .035, z) for x in xs] for z in zs[::-1]]), [m['cob']], uv_scale=(9.2 / 1.7, 25 / 1.7))
    G_.append(tint(rd, '#fff6ea', .10, 3))
    for s in (-1, 1):
        G_.append(tint(B(sorted((s * 3.55, s * 4.6)), (-.05, .035), (-13, 12), m['stone'], .015, 2, .8), '#fffaf0', .08, s + 2))
    cols = ['#f6d5a4', '#f3b7a4', '#bfdbd2', '#f7e6b8', '#e9b9c4', '#b9d3e8', '#f2c79a', '#d9e2b4']
    sh = ['#6b9c94', '#7a9cc0', '#c9705c', '#5f8f6a', '#b9785a', '#7a86b5']
    k = 0
    for s in (-1, 1):
        z = -11.6
        for w, h, fl in ((3.0, 4.9, 2), (2.6, 5.6, 2), (3.1, 4.6, 2), (2.7, 5.9, 3), (3.0, 5.0, 2), (2.6, 5.5, 2), (3.1, 4.8, 2), (2.7, 5.4, 2)) if s < 0 else ((2.7, 5.5, 2), (3.1, 4.7, 2), (2.6, 5.8, 3), (3.0, 5.0, 2), (2.6, 5.5, 2), (3.1, 4.6, 2), (2.7, 5.7, 2), (3.0, 4.9, 2)):
            G_.append(place(house(m, w, h, cols[k % 8], k + 5, fl, sh[k % 6], ['#b5533f', '#4f8f8a', '#c98a3a', '#5a7fae'][k % 4]), s * 4.55, z + w / 2, -s * math.pi / 2, 'h'))
            z += w + .02
            k += 1
    # ปลายถนนสองด้าน
    for z, ry in ((-13.4, 0), (12.3, math.pi)):
        for i, x in enumerate((-3.1, 0, 3.0) if z < 0 else (-2.9, .2, 3.1)):
            if z < 0 and i == 1:
                continue
            G_.append(place(house(m, 3.0, 5.2 + i * .3, cols[(k + 3) % 8], k + 9, 2, sh[k % 6]), x, z, ry, 'h'))
            k += 1
    # หอนาฬิกา
    tw = [tint(B((-1.35, 1.35), (0, 7.2), (-2.6, 0), m['pl'], .04, 2, .5), '#f7ecd6', .05, 1), white(B((-1.42, 1.42), (0, 1.1), (-2.65, .06), m['brick'], .03, 1, .9))]
    for y in (3.0, 5.0, 7.15):
        tw.append(tint(B((-1.48, 1.48), (y, y + .16), (-2.74, .13), m['vc'], .03), '#e9d8b8'))
    for x in (-1.32, 1.32):
        for i in range(12):
            tw.append(tint(B((x - .16 - .03 * (i % 2), x + .16 + .03 * (i % 2)), (1.1 + i * .5, 1.1 + i * .5 + .46), (-.10, .06), m['vc'], .02, 1), '#e3cfae', .06, i))
    ar = lathe('r', [(1.98, 0), (1.90, .06), (.06, 2.7), (0, 2.75)], 4, [m['roof']])
    auto_smooth(ar, 20)
    ar.rotation_euler = (0, 0, math.pi / 4)
    ar.location = g(0, 7.3, -1.3)
    apply_tf(ar)
    box_uv(ar, .6)
    tw.append(tint(ar, '#cfe3e6', .05, 2))
    tw.append(white(ball('t', .12, g(0, 10.1, -1.3), seg=18, mats=[m['brass']])))
    c = lam(0, 0, 0, [(0, 0), (.74, 0), (.80, .03), (.80, .09), (.72, .12), (.68, .08), (0, .08)], m['vc'], 48)
    c.rotation_euler, c.location = (math.pi / 2, 0, 0), g(0, 6.12, .05)
    tw.append(tint(c, '#fff8e6', .02))
    for i in range(12):
        a = i * math.tau / 12
        tw.append(tint(tubeg([(.50 * math.sin(a), 6.12 + .50 * math.cos(a), .14), (.62 * math.sin(a), 6.12 + .62 * math.cos(a), .14)], .018 if i % 3 else .030, m['vc'], 6), '#3a4a5c'))
    for a, L, r_ in ((.9, .34, .034), (2.6 * 2, .52, .024)):
        tw.append(tint(tubeg([(0, 6.12, .15), (L * math.sin(a), 6.12 + L * math.cos(a), .15)], r_, m['vc'], 6), '#3a4a5c'))
    dr = B((-.52, .52), (0, 1.75), (-.02, .05), m['wood'], .03, 1, 1.4, True)
    tw.append(white(dr))
    q = shape('arc', [(-.60, 0), (.60, 0)] + [(.60 * math.cos(t), .60 * math.sin(t)) for t in np.linspace(0, math.pi, 24)[1:-1]], .06, .01, [m['vc']], g(0, 1.75, .02), (math.pi / 2, 0, 0))
    tw.append(tint(q, '#8a5a35'))
    G_.append(place(tw, 0, -13.2, 0, 'tower'))

    # ร้าน: ซ้าย (x-) หันหา +x ; ขวา (x+) หันหา -x
    W = [(-1, 0., 'red', 'meat', 'flat'), (-1, -3.3, 'yellow', 'cheese', 'flat'), (-1, 3.3, 'pink', 'bread', 'flat'), (1, 0., 'green', 'veg', 'crate'), (1, -3.3, 'blue', 'bread', 'flat'), (1, 3.3, 'teal', 'veg', 'crate'), (-1, -6.6, 'teal', 'veg', 'crate'), (1, -6.6, 'red', 'cheese', 'flat')]
    for s, z, aw, kd, st in W:
        S.append(place(stall(m, aw, kd, 2.5, st), s * CX, z, -s * math.pi / 2, 'stall'))
    # ราวแขวนของร้านเนื้อ (หลังร้าน) + ตาชั่ง
    P = [tubeg([(-CX - .98, 1.52, -1.1), (-CX - .98, 1.52, 1.1)], .012, m['steel'], 10)]
    for z in np.linspace(-.95, .95, 9):
        P.append(tubeg([(-CX - .98, 1.535, z), (-CX - .955, 1.50, z), (-CX - .98, 1.47, z), (-CX - .995, 1.49, z)], .0035, m['steel'], 6, 12))
    P += [B((-CX - .42, -CX - .18), (CY, CY + .05), (.62, .86), m['steel'], .012), cylg(-CX - .30, CY + .05, .74, .022, .08, m['steel'], 16)]
    q = lam(-CX - .30, CY + .13, .74, [(0, 0), (.11, .004), (.13, .022), (.125, .024), (.105, .010), (0, .008)], m['steel'], 32)
    P.append(q)
    S += [white(p) for p in P]
    # แผ่นหินอ่อนบนเคาน์เตอร์ร้านเนื้อ + ถาดเหล็ก
    mb = mat('marble2', '#ffffff', .16, coat=.4, tex=np_image('marble2_c', T.marble(512), True))
    q = B((-CX - .56, -CX - .02), (CY, CY + .018), (-.98, .50), mb, .006, 2, .9)
    S.append(white(q))
    for z in (-3.75, -2.85):
        S.append(tint(B((-CX - .52, -CX - .06), (CY, CY + .02), (z - .30, z + .30), m['wood'], .008, 2, 1.4), '#ffe2b8'))
    # โคมถนน ต้นไม้ ถังไม้ ลัง
    for x, z in ((-1.86, 1.66), (1.86, -1.66), (-1.86, -4.95), (1.86, 4.95)):
        S.append(place(lamp(m), x, z, math.pi / 2, 'lamp'))
    for i, (x, z, sc) in enumerate(((3.72, 1.66, 1.18), (-3.72, -1.66, 1.10), (3.72, -4.95, 1.2), (-3.72, 4.95, 1.15), (-1.9, -10.6, 1.15), (1.95, -10.4, 1.25), (-2.2, 9.6, 1.2), (2.3, 9.2, 1.1))):
        t = tree(m, sc, i)
        t.location = g(x, 0, z)
        apply_tf(t)
        S.append(t)
        S.append(tint(lam(x, 0, z, [(.0, .16), (.30, .16), (.32, .18), (.36, .18), (.38, .15), (.36, 0)][::-1], m['stone'], 28), '#fff3e0'))
    for x, z in ((1.92, 1.72), (-1.95, -1.62), (-1.95, 4.9), (1.95, -5.0)):
        S.append(place(barrel(m), x, z, 0, 'barrel'))
    for i, (z, a, b, sg) in enumerate(((-9, 3.7, 3.4, .55), (-6.1, 3.3, 3.7, .50), (-3.4, 3.6, 3.2, .52), (-.7, 3.2, 3.5, .48), (2.0, 3.5, 3.2, .50), (4.8, 3.3, 3.6, .5), (7.4, 3.6, 3.3, .5))):
        S += bunting(m, z, a, b, sg, i)
    D = {}
    a = np.linspace(0, math.tau, 65)
    im = np_image('sky_day', T.panorama(False), True)
    sm = mat('sky_day', '#000000', 1.)
    nt = sm.node_tree
    ti = nt.nodes.new('ShaderNodeTexImage')
    ti.image = im
    nt.links.new(ti.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
    nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.
    R, y0, y1 = 30, -9.5, 26
    D['sky_day'] = grid_mesh('sky_day', np.array([[g(R * math.cos(t), y, -1 + R * math.sin(t)) for t in a] for y in np.linspace(y0, y1, 6)]), [sm], uv_scale=(1, 1))
    cap = lathe('sky_top', [(0, .001), (R, 0)], 48, [mat('sky_topm', '#000000', 1., emit='#7cc4f5')])
    cap.location = g(0, y1 - .05, -1)
    D['sky_top'] = cap
    D['ground_out'] = cyl('ground_out', 29, .02, g(0, -.12, -1), 48, 0, [mat('grass', '#a6cf86', 1.)])
    return m, G_, S, D


if __name__ == '__main__':
    t0 = time.time()
    reset()
    m, G_, S, D = build()
    print('built', round(time.time() - t0, 1), flush=True)
    outward([o for o in G_ if o.name != 'road'] + S)
    rd = next(o for o in G_ if o.name == 'road')
    if rd.data.polygons[0].normal.z < 0:
        rd.data.flip_normals()
    ao([o for o in S if o.name.startswith('tree')], rays=10, dist=.35, strength=.55)
    TR = [o for o in S if o.name.startswith('tree')]
    a, b = join(G_, 'lmG'), join([o for o in S if o not in TR], 'lmH')
    print('tris', tris([a]), tris([b]), flush=True)
    cull_hidden([a, b], (-3.6, 3.6, .3, 3.4, -11, 9), [], [(-3.2, 1.2, z) for z in (-3.3, 0, 3.3)] + [(3.2, 1.2, z) for z in (-3.3, 0, 3.3)], n=80, small=.3, skip=.24)
    b = join([b, *TR], 'lmH')
    for o in (a, b):
        for n in [u.name for u in o.data.uv_layers if u.name != 'UVMap']:
            o.data.uv_layers.remove(o.data.uv_layers[n])
        lm_uv(o)
    print('uv', round(time.time() - t0, 1), 'tris', tris([a]), tris([b]), flush=True)
    export(os.path.join(MODELS, 'market.glb'), [a, b, *D.values()])
    save_blend('market')
    print('done', round(time.time() - t0, 1), flush=True)
