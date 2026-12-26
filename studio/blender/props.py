"""อุปกรณ์ที่หยิบจับได้ (แกนในเกม: Y ขึ้น, +Z หน้า) -> assets/models/props.glb
พิกัดในไฟล์นี้เขียนแบบเกม (x, y สูง, z หน้า) แล้วแปลงด้วย g()"""
import sys
from lib import *
import textures as T


def g(x, y, z):
    return (x, -z, y)


def gp(pts):
    return [g(*p) for p in pts]


STEEL = lambda: mat('steel', '#dfe3e6', .24, 1.)
DARK = lambda: mat('castiron', '#2b2c30', .42, .65)
WOOD = lambda: mat('woodh', '#b9773f', .55)
WOODD = lambda: mat('woodd', '#8a5230', .55)
WHITE = lambda: mat('ceramic', '#fbf7ee', .22, coat=.5)


def white(o):
    return vcol(o, np.ones((len(o.data.vertices), 3)))


def wood_shade(o, seed=0, k=.22, ax=1):
    P = coords(o)
    f = np.array([60, 60, 60.])
    f[ax] = 6
    return vcol(o, np.clip(1 - k * (fbm(P * f + seed, 3, seed))[:, None] * [.8, 1, 1.25], 0, 1))


def knife(n='knife'):
    # ใบมีดชี้ +Z คมลง -Y จุดกำเนิดกลางด้าม
    prof = [(.052, .015), (.052, -.020), (.060, -.0235), (.110, -.0245), (.160, -.0205), (.200, -.0090), (.222, .0060), (.215, .0105), (.170, .0145), (.110, .0160)]
    b = shape('b', [(z, y) for z, y in prof], .0026, .0007, [STEEL()])
    warp(b, lambda P: np.stack([P[:, 2] * np.interp(P[:, 1], [-.0245, -.012, .02], [.12, 1, 1.1]), -P[:, 0], P[:, 1]], 1))
    b.data.flip_normals() if False else None
    bol = rbox('bl', (.0135, .016, .030), .004, 3, g(0, -.001, .046), mats=[STEEL()])
    h = tube('h', gp([(0, .001, .046), (0, .002, .020), (0, .001, -.015), (0, -.002, -.045), (0, -.0045, -.062)]), [.0135, .0140, .0128, .0142, .0128], 18, [WOODD()], flat=1., smooth_n=16)
    warp(h, lambda P: P * [.72, 1, 1])
    wood_shade(h)
    rv = [cyl('r', .0030, .0205, g(-.01025, 0, z), 12, .0005, [STEEL()], rot=(0, math.pi / 2, 0)) for z in (.024, -.004, -.032)]
    o = join([b, bol, h, *rv], n)
    bm_fix(o)
    return o


def bm_fix(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def board(n='board'):
    c, h, m = None, None, None
    # ไม้วอลนัตคาดแถบเมเปิล ให้ตัดกับท็อปโต๊ะไม้สีอ่อน
    col, ht = T.planks('walnut', 1024, 7, 1, ('#8f5f3c', '#6b4127'), '#3d2415', .16, 1.1, 21)
    U, V = grid_uv(1024, 1024)
    d = np.abs(V - .5)
    lt = sstep(.004, .0, np.abs(np.abs(d - .357) - .0) - .030)
    gr = fbm(np.stack([U * 5, V * 120, 0 * U], -1), 3, 4)
    col = mix(col, mix(hexc('#e9c48f'), hexc('#c99658'), gr), lt)
    a, b, r = .20, .135, .030
    pts = []
    for cx, cz, a0 in ((a - r, b - r, 0), (-a + r, b - r, 90), (-a + r, -b + r, 180), (a - r, -b + r, 270)):
        for k in range(9):
            t = math.radians(a0 + k * 90 / 8)
            pts.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    hole = [(a - .030 + .011 * math.cos(t), .036 * (1 if abs(t - math.pi / 2) < math.pi / 2 else -1) * 0 + .011 * math.sin(t) + (.026 if 0 <= t < math.pi else -.026)) for t in np.linspace(0, math.tau, 24, endpoint=False)]
    m = T.pbr('boardwood', col, ht, .5, 1.2)
    o = shape(n, pts, .024, .005, [m], (0, 0, .012), holes=[hole], uvs=2.2)
    apply_tf(o)
    lay = o.data.uv_layers['UVMap']
    for l in o.data.loops:
        c = o.data.vertices[l.vertex_index].co
        lay.data[l.index].uv = (c.x / .42 + .5, c.y / .285 + .5 + (c.z - .012) * .8)
    return white(o)


def pan(n='pan'):
    pr = [(0, 0), (.098, 0), (.108, .004), (.128, .040), (.1305, .0415), (.1300, .0445), (.1265, .0440), (.1055, .0090), (.098, .0065), (0, .0060)]
    b = lathe('b', pr, 56, [DARK()])
    auto_smooth(b, 35)
    h = tube('h', gp([(0, .034, -.122), (0, .040, -.150), (0, .054, -.200), (0, .062, -.262), (0, .062, -.315), (0, .060, -.330)]), [.011, .0105, .0100, .0125, .0135, .010], 16, [DARK()], smooth_n=24, flat=.62, normal0=(0, 0, 1))
    r = cyl('r', .0042, .012, g(.012, .036, -.121), 10, .001, [STEEL()], rot=(math.pi / 2, 0, 0))
    r2 = cyl('r', .0042, .012, g(-.012, .036, -.121), 10, .001, [STEEL()], rot=(math.pi / 2, 0, 0))
    return white(join([b, h, r, r2], n))


def tongs(n='tongs'):
    root = empty(n)
    for s, k in ((1, 'tong_a'), (-1, 'tong_b')):
        # แกนหมุนอยู่ปลายหลัง z=-.10 ปลายคีบ z=+.15
        P = [(s * .004, 0, 0), (s * .013, 0, .05), (s * .017, 0, .12), (s * .015, 0, .19), (s * .010, -.002, .232)]
        a = tube(k, gp(P), [.0065, .0075, .0070, .0070, .0065], 12, [STEEL()], smooth_n=20, flat=.30, normal0=(1, 0, 0))
        t = tube('t', gp([(s * .010, -.002, .228), (s * .0085, -.003, .246), (s * .006, -.004, .262)]), [.0095, .0120, .0100], 14, [mat('siliconeR', '#d8453e', .55)], smooth_n=10, flat=.34, normal0=(1, 0, 0))
        o = white(join([a, t], k))
        o.parent = root
        o.location = g(0, 0, -.10)
    c = white(cyl('hinge', .0085, .020, g(0, -.010, -.10), 18, .002, [STEEL()]))
    c.parent = root
    return root


def spatula(n='spatula', col='#d8453e'):
    h = tube('h', gp([(0, .0, -.10), (0, .002, -.03), (0, .001, .05), (0, -.002, .11)]), [.0088, .0082, .0064, .0052], 14, [WOOD()], smooth_n=18)
    wood_shade(h)
    pts = [(-.017, 0), (.017, 0), (.026, .016), (.0275, .055), (.022, .072), (.010, .078), (-.012, .078), (-.024, .070), (-.0275, .050), (-.026, .016)]
    b = shape('b', [tuple(p) for p in catmull(np.array([(x, y, 0) for x, y in pts]), 40, True)[:, :2]], .0075, .003, [mat('sil_' + col[1:], col, .5)])
    warp(b, lambda P: np.stack([P[:, 0], -(P[:, 1] + .108), P[:, 2] * (1 - .55 * np.clip(P[:, 1] / .078, 0, 1)) - .10 * P[:, 1] ** 2 * 6], 1))
    bm_fix(b)
    return join([h, white(b)], n)


def spoon(n='spoon', m=None, L=1.):
    m = m or WOOD()
    h = tube('h', gp([(0, 0, -.13 * L), (0, .002, -.04), (0, 0, .055), (0, -.003, .080)]), [.0075, .0070, .0055, .0060], 12, [m], smooth_n=18, flat=.8, normal0=(0, 0, 1))
    a = np.linspace(0, math.tau, 28, endpoint=False)
    G = []
    for r_, y in ((1.0, 0), (.94, -.0045), (.75, -.0095), (.45, -.0125), (.1, -.0138), (.1, -.0112), (.45, -.0098), (.75, -.0065), (.90, -.0005), (.97, .0012)):
        G.append(np.stack([.0205 * r_ * np.cos(a), -(.104 + .029 * r_ * np.sin(a)), np.full(28, y)], 1))
    b = grid_mesh('b', np.array(G), [m], wrap_u=True, wrap_v=True)
    bm_fix(b)
    o = join([h, b], n)
    return wood_shade(o) if m.name.startswith('wood') else white(o)


def bowl(n='bowl', r=.085, h=.062, m=None, stripe='#4f8f8a'):
    m = m or WHITE()
    pr = [(0, .004), (r * .42, .004), (r * .44, 0), (r * .52, 0), (r * .54, .005), (r * .80, h * .38), (r * .96, h * .80), (r, h * .97), (r * .985, h), (r * .955, h * .97), (r * .90, h * .78), (r * .74, h * .40), (r * .48, h * .16), (0, h * .13)]
    o = lathe(n, pr, 44, [m, mat('bstripe_' + stripe[1:], stripe, .3)], smooth_n=46)
    if stripe:
        for p in o.data.polygons:
            c = p.center
            rr = math.hypot(c.x, c.y)
            zf = h * .62
            p.material_index = int(h * .58 < c.z < h * .72 and p.normal.dot(Vector((c.x, c.y, 0))) > 0)
    return white(o)


def whisk(n='whisk'):
    h = tube('h', gp([(0, 0, -.095), (0, 0, -.03), (0, 0, .015)]), [.0098, .0088, .0070], 14, [mat('teal', '#4f8f8a', .5)], smooth_n=14)
    W = [white(h)]
    for i in range(5):
        a = i / 5 * math.pi
        t = np.linspace(0, math.pi, 26)
        x = .0235 * np.sin(t) ** .75
        q = np.stack([np.where(np.arange(26) < 13, 1, 1) * x * np.cos(t) * 0 + .026 * np.sin(2 * t * .5) * np.cos(t) * 1.0, 0 * t, 0 * t], 1)
        u = np.linspace(-1, 1, 30)
        rad = .027 * u * (1 - .0 * u)
        zz = .012 + .112 * (1 - np.abs(u) ** 2.6)
        rr = .027 * np.sign(u) * np.sin(np.clip(np.abs(u), 0, 1) ** .62 * math.pi) ** .9
        W.append(white(tube('w', [g(r_ * math.cos(a), r_ * math.sin(a), z_) for r_, z_ in zip(rr, zz)], .0010, 6, [STEEL()])))
    return join(W, n)


def brush(n='brush'):
    h = tube('h', gp([(0, 0, -.11), (0, .001, -.05), (0, 0, .02), (0, 0, .045)]), [.0085, .0072, .0075, .0115], 14, [WOOD()], smooth_n=20, flat=.62, normal0=(0, 0, 1))
    wood_shade(h)
    f = rbox('f', (.036, .022, .0135), .003, 2, g(0, 0, .054), mats=[mat('brass', '#d9a94a', .3, 1.)])
    B = []
    rng = random.Random(1)
    for i in range(70):
        x, y = rng.uniform(-.0155, .0155), rng.uniform(-.0045, .0045)
        B.append(tube('b', gp([(x, y, .062), (x * 1.06, y * .9, .085), (x * 1.02, y * .35 - .001, .104 + rng.uniform(-.003, .003))]), [.0016, .0015, .0007], 5, [mat('bristle', '#f3e2bd', .7)], cap_n=1))
    b = join(B)
    return join([h, white(f), white(b)], n)


def rolling_pin(n='rolling_pin'):
    b = tube('b', gp([(-.125, 0, 0), (.125, 0, 0)]), .0265, 32, [WOOD()], cap_n=3)
    pr = [(0, 0)]
    b2 = lathe('b', [(0, -.128), (.0235, -.128), (.0265, -.123), (.0265, .123), (.0235, .128), (0, .128)], 32, [WOOD()], axis='X')
    bpy.data.objects.remove(b)
    auto_smooth(b2, 40)
    wood_shade(b2, 3, .3, 0)
    H = [b2]
    for s in (1, -1):
        h = tube('h', gp([(s * .124, 0, 0), (s * .140, 0, 0), (s * .165, 0, 0), (s * .190, 0, 0)]), [.0085, .0105, .0128, .0105], 18, [mat('redwood', '#c9423c', .4, coat=.3)], smooth_n=16)
        H.append(white(h))
    return join(H, n)


def tray(n='tray'):
    a, b, h = .215, .150, .020
    o = rbox('t', (a * 2, b * 2, h), .012, 4, g(0, h / 2, 0), mats=[mat('traym', '#8f949a', .38, .9)])
    cut(o, rbox('c', (a * 2 - .014, b * 2 - .014, h), .010, 4, g(0, h / 2 + .003, 0)))
    auto_smooth(o, 40)
    p = grid_mesh('p', np.array([[g(x, .0042 + .0012 * math.sin(x * 40) * math.sin(z * 31) + .012 * max(0, abs(z) - .125) / .02 * .4, z) for x in np.linspace(-.190, .190, 24)] for z in np.linspace(.132, -.132, 18)]), [mat('parch', '#f1dfbd', .8)])
    mod(p, 'SOLIDIFY', thickness=.0008)
    return join([white(o), white(p)], n)


def plate(n='plate', r=.135, rim='#4f8f8a'):
    pr = [(0, .003), (r * .52, .003), (r * .54, 0), (r * .60, 0), (r * .62, .004), (r * .80, .011), (r * .985, .0195), (r, .0215), (r * .985, .0235), (r * .80, .0155), (r * .66, .0085), (r * .55, .0068), (0, .0066)]
    o = lathe(n, pr, 64, [WHITE(), mat('prim_' + rim[1:], rim, .25, coat=.4)], smooth_n=52)
    for p in o.data.polygons:
        rr = math.hypot(p.center.x, p.center.y)
        p.material_index = int(r * .90 < rr < r * .945 and p.normal.z > .3)
    return white(o)


def fork(n='fork'):
    S = [tube('h', gp([(0, 0, -.095), (0, .002, -.05), (0, .001, .0), (0, -.001, .030)]), [.0068, .0062, .0040, .0044], 12, [STEEL()], smooth_n=18, flat=.42, normal0=(0, 0, 1))]
    S.append(tube('n', gp([(0, -.001, .028), (0, -.002, .042), (0, -.001, .054)]), [.0046, .0108, .0125], 14, [STEEL()], smooth_n=10, flat=.22, normal0=(0, 0, 1)))
    for x in (-.0096, -.0032, .0032, .0096):
        S.append(tube('t', gp([(x * .95, -.0012, .050), (x, .0012, .072), (x, .0058, .096)]), [.0023, .0019, .0008], 8, [STEEL()], smooth_n=9, flat=.8))
    return white(join(S, n))


def tableknife(n='tableknife'):
    h = tube('h', gp([(0, 0, -.095), (0, 0, -.05), (0, 0, .005)]), [.0070, .0066, .0050], 12, [STEEL()], smooth_n=14, flat=.55, normal0=(1, 0, 0))
    b = shape('b', [(0, -.0065), (.070, -.0085), (.098, -.0070), (.108, .0010), (.100, .0062), (0, .0055)], .0020, .0006, [STEEL()])
    warp(b, lambda P: np.stack([P[:, 2], -P[:, 0], P[:, 1]], 1))
    bm_fix(b)
    return white(join([h, b], n))


def glass(n='glass', liquid='#b3203a'):
    pr = [(0, .003), (.026, .003), (.0285, .006), (.031, .100), (.0320, .1010), (.0330, .100), (.0305, .004), (.0285, 0), (0, 0)]
    q = lathe('g', pr[::-1], 36, [mat('glassm', '#eef6f8', .06, alpha=.28, coat=1.)])
    auto_smooth(q, 45)
    l = lathe('l', [(0, .005), (.0262, .005), (.0278, .008), (.0296, .070), (0, .070)], 36, [mat('juice', liquid, .12, coat=.4)])
    auto_smooth(l, 45)
    return white(join([l, q], n))


def salt(n='salt'):
    b = lathe('b', [(0, 0), (.024, 0), (.027, .003), (.0265, .030), (.021, .052), (.0205, .056), (0, .056)], 30, [WHITE()], smooth_n=0)
    c = lathe('c', [(0, .055), (.0215, .055), (.0225, .058), (.0215, .066), (.012, .0745), (0, .0765)], 30, [STEEL()], smooth_n=0)
    auto_smooth(b, 45)
    auto_smooth(c, 45)
    H = [cyl('h', .0016, .002, (.007 * math.cos(a), .007 * math.sin(a), .0745), 8, 0, [DARK()]) for a in np.linspace(0, math.tau, 6, endpoint=False)]
    return white(join([b, c, *H], n))


def pepper_mill(n='pepper_mill'):
    pr = [(0, 0), (.024, 0), (.027, .004), (.026, .018), (.019, .036), (.0165, .055), (.020, .082), (.0235, .092), (.0235, .097), (.0165, .101), (.0165, .104), (.022, .108), (.0265, .124), (.021, .142), (.008, .149), (.0055, .152), (.0085, .158), (.0065, .166), (0, .168)]
    o = lathe(n, pr, 32, [WOODD()], smooth_n=70)
    return wood_shade(o, 1, .25, 2)


def bottle_pour(n='oilpour'):
    from goods import bottle
    return bottle(n, '#d9a92c', '#5b7a3a', h=.225)


def basket(n='basket'):
    """ตะกร้าสานวงรี ก้น y=0 ปาก y=.15"""
    m = mat('wicker', '#d3a05c', .75)
    B = []
    a = np.linspace(0, math.tau, 120, endpoint=False)
    rx, rz = lambda y: .150 + .045 * (y / .15) ** .7, lambda y: .105 + .040 * (y / .15) ** .7
    for i in range(13):
        y = .006 + i * .0118
        w = .0032 * np.sin(a * 22 + (i % 2) * math.pi)
        B.append(tube('s', [g((rx(y) + w_) * math.cos(t), y, (rz(y) + w_) * math.sin(t)) for t, w_ in zip(np.append(a, a[0]), np.append(w, w[0]))], .0062, 7, [m], caps=False))
    for t in np.linspace(0, math.tau, 22, endpoint=False):
        B.append(tube('v', [g((rx(y) + .001) * math.cos(t), y, (rz(y) + .001) * math.sin(t)) for y in np.linspace(0, .152, 7)], .0042, 6, [m]))
    rim = tube('r', [g((rx(.15) + .002) * math.cos(t), .156 + .0015 * math.sin(t * 44), (rz(.15) + .002) * math.sin(t)) for t in np.append(a, a[0])], .0105, 10, [m], caps=False)
    bt = cyl('b', 1, .008, (0, 0, .001), 40, 0, [m])
    warp(bt, lambda P: P * [.150, .105, 1])
    # หูหวาย 3 เส้นถักแน่น
    H = []
    q = np.linspace(-.02, math.pi + .02, 150)
    for k in range(3):
        ph = q * 13 + k * math.tau / 3
        C = [(.188 * math.cos(t), .148 + .165 * max(0., math.sin(t)) ** .85 + min(0., math.sin(t)) * .2) for t in q]
        H.append(tube('h', [g(cx + .0052 * math.cos(a_) * math.cos(t), cy + .0052 * math.cos(a_) * math.sin(t), .0062 * math.sin(a_)) for (cx, cy), t, a_ in zip(C, q, ph)], .0064, 8, [m]))
    o = join([*B, rim, bt, *H], n)
    P = coords(o)
    vcol(o, np.clip((.74 + .38 * fbm(P * 70, 2, 3))[:, None] * [1, 1, 1], 0, 1))
    return o


def icon_list(n='list_paper'):
    """กระดาษจดของที่จะซื้อ (ภาพวาด ไม่มีตัวหนังสือ)"""
    N = 768
    H_, W_ = N, int(N * .72)
    y, x = np.mgrid[0:H_, 0:W_].astype(float)
    x = (x + .5) / W_ * .72
    y = (y + .5) / H_
    img = np.ones((H_, W_, 3)) * hexc('#fdf6e3')
    img *= (.975 + .03 * fbm(np.stack([x * 14, y * 14, 0 * x], -1), 4, 2))[..., None]
    for k in range(1, 8):
        img = mix(img, hexc('#bcd6e6'), .55 * (np.abs(y - k * .125) < .0012))
    aa = .0022

    def fill(d, c, a=1.):
        nonlocal img
        img = mix(img, hexc(c), sstep(aa, -aa, d) * a)

    def el(cx, cy, rx, ry, rot=0):
        c, s = math.cos(rot), math.sin(rot)
        u, v = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c
        return (np.hypot(u / rx, v / ry) - 1) * min(rx, ry)

    def bx(cx, cy, hx, hy, r=.008, rot=0):
        c, s = math.cos(rot), math.sin(rot)
        u, v = np.abs((x - cx) * c + (y - cy) * s) - hx + r, np.abs(-(x - cx) * s + (y - cy) * c) - hy + r
        return np.hypot(np.maximum(u, 0), np.maximum(v, 0)) + np.minimum(np.maximum(u, v), 0) - r
    ink = '#4a3328'
    rows = [.10, .235, .37, .505, .64, .775, .905]
    L = .22

    def outline(d, c):
        fill(d - .0075, ink)
        fill(d, c)
    # เนื้อ
    cy = rows[0]
    outline(el(L, cy, .098, .046, -.12), '#d8433e')
    fill(el(L + .072, cy - .008, .026, .038, -.12), '#f7c9b9')
    fill(el(L + .072, cy - .008, .016, .026, -.12), '#d8433e')
    for q in (-.05, -.01, .03):
        fill(bx(L + q, cy, .0035, .030, .002, .5), '#f7b9ab')
    # เห็ด
    cy = rows[1]
    outline(bx(L, cy + .022, .017, .030, .010), '#f7ead2')
    outline(np.maximum(el(L, cy, .062, .046), y - cy - .006), '#c98d5a')
    # แฮมแผ่น
    cy = rows[2]
    outline(bx(L, cy, .088, .036, .016), '#ef8f86')
    fill(bx(L, cy - .012, .086, .007, .004), '#fbe3d8')
    fill(bx(L, cy + .016, .086, .005, .004), '#fbe3d8')
    # ไข่
    cy = rows[3]
    for dx in (-.045, .045):
        outline(el(L + dx, cy, .034, .044), '#f3cda2')
    # แป้งพัฟ
    cy = rows[4]
    outline(bx(L, cy, .088, .033, .030), '#f3d79a')
    fill(bx(L, cy, .040, .033, .002), '#5b8fc4')
    # มัสตาร์ด
    cy = rows[5]
    outline(bx(L, cy + .010, .036, .040, .012), '#f0b92c')
    outline(bx(L, cy - .036, .032, .012, .005), '#7a5a44')
    # สมุนไพร
    cy = rows[6]
    fill(bx(L, cy, .003, .046, .002, 1.2), '#4f7a3a')
    for q in range(-4, 5):
        for s in (1, -1):
            c, sn = math.cos(1.2 - math.pi / 2), math.sin(1.2 - math.pi / 2)
            px, py = L + q * .010 * c * 1.0 - s * .013 * sn, cy + q * .010 * sn + s * .013 * c
            fill(el(px, py, .011, .0055, s * .9 - .3), '#6aa04a')
    # ช่องติ๊ก
    for cy in rows:
        d = np.abs(bx(.52, cy, .034, .034, .008)) - .0042
        fill(d, ink)
    m = mat('listpaper', '#ffffff', .85, tex=np_image('list_c', img, True))
    G = np.array([[g((u - .5) * .118, 0, (v - .5) * .164) for u in np.linspace(0, 1, 13)] for v in np.linspace(1, 0, 17)])
    G[..., 2] += .004 * np.sin(np.linspace(0, 5, 17))[:, None] + .003 * np.cos(np.linspace(0, 4, 13))[None]
    o = grid_mesh(n, G, [m])
    # ด้านหลังด้วย
    mod(o, 'SOLIDIFY', thickness=.0006)
    return white(o)


def pack(n='beef_pack'):
    """เนื้อห่อกระดาษผูกเชือก"""
    o = rbox('p', (.215, .110, .088), .030, 5, g(0, .044, 0), mats=[mat('kraft', '#d9b183', .9)])
    mod(o, 'SUBSURF', levels=2, render_levels=2)
    bumpy(o, .0040, 26, 4, 3)
    P = coords(o)
    vcol(o, (.90 + .16 * fbm(P * 40, 3, 1))[:, None] * np.ones(3))
    s = mat('string', '#d8453e', .7)
    B = [tube('s', [g(.0 + .002, .044 + .0462 * math.sin(t) * (1 / max(abs(math.sin(t)), abs(math.cos(t)) * .8, .72)) * .95, .0575 * math.cos(t) * (1 / max(abs(math.sin(t)) * .9, abs(math.cos(t)), .76)) * .98) for t in np.linspace(0, math.tau, 40)], .0024, 7, [s], caps=False)]
    B += [tube('s', [g(.110 * math.cos(t) * (1 / max(abs(math.sin(t)) * .9, abs(math.cos(t)), .80)) * .985, .044 + .0462 * math.sin(t) * (1 / max(abs(math.sin(t)), abs(math.cos(t)) * .8, .75)) * .96, 0) for t in np.linspace(0, math.tau, 48)], .0024, 7, [s], caps=False)]
    for a in (.5, 2.4):
        B.append(tube('l', catmull(np.array(gp([(0, .092, 0), (.028 * math.cos(a), .104, .028 * math.sin(a)), (.040 * math.cos(a + .35), .094, .040 * math.sin(a + .35)), (.022 * math.cos(a + .7), .093, .022 * math.sin(a + .7)), (0, .093, 0)])), 22), .0021, 7, [s]))
    k = join(B)
    return join([o, white(k)], n)


def coin(n='coin'):
    o = cyl('c', .0145, .0030, (0, 0, 0), 32, .0008, [mat('gold', '#ffae2b', .34, .45)])
    s = shape('s', [(math.cos(a) * (.0078 if i % 2 == 0 else .0034), math.sin(a) * (.0078 if i % 2 == 0 else .0034)) for i, a in enumerate(np.linspace(math.pi / 2, math.pi * 2.5, 10, endpoint=False))], .0012, .0003, [mat('gold2', '#ffd45a', .34, .45)], (0, 0, .0031))
    return white(join([o, s], n))


def coin_tray(n='coin_tray'):
    o = lathe(n, [(0, .003), (.052, .003), (.058, .006), (.064, .018), (.067, .018), (.066, .010), (.060, 0), (0, 0)][::-1], 40, [WOOD()], smooth_n=30)
    return wood_shade(o, 2, .3, 0)


def mitt(n, s=1, col='#d8453e'):
    """ถุงมือกันร้อน แกนเดียวกับซ็อกเก็ตมือ: +X นิ้ว, +Y หลังมือ, +Z โป้ง(ซ้าย)  จุดกำเนิดกลางอุ้งมือ"""
    P = [ball('a', 1, g(.020, .030, 0), (.078, .052, .034), 28), ball('b', 1, g(-.045, .032, 0), (.050, .048, .034), 26),
         capsule('t', g(-.020, .024, .030), g(.030, .010, .066), .0235, .0205, 20),
         tube('c', gp([(-.150, .032, 0), (-.110, .032, 0), (-.060, .032, 0)]), [.046, .044, .040], 26, flat=.86, normal0=(0, 0, 1))]
    o = remesh(P, .0040, n, smooth=8, dec=.3, mats=[mat('mitt_' + col[1:], col, .9)])
    white(o)
    c = tube('cf', gp([(-.172, .032, 0), (-.148, .032, 0)]), [.051, .050], 28, [mat('mittcuff', '#fff3df', .9)], flat=.88, normal0=(0, 0, 1), cap_n=3)
    white(c)
    H = []
    for hx, hz in ((.018, -.004),):
        pts = [(16 * math.sin(t) ** 3, 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) for t in np.linspace(0, math.tau, 40, endpoint=False)]
        h = shape('h', [(b * .00135, -a * .00135) for a, b in pts], .004, .0015, [mat('mittcuff', '#fff3df', .9)], g(hx, .0632, hz))
        white(h)
        H.append(h)
    o = join([o, c, *H], n)
    if s < 0:
        warp(o, lambda P: P * [1, -1, 1])
        o.data.flip_normals()
    return o


def gravy(n='gravy'):
    a = np.linspace(0, math.tau, 48, endpoint=False)
    G = []
    for r_, y, sp in ((.45, 0, 0), (.62, .001, 0), (.66, .008, 0), (.86, .022, 0), (1.0, .046, .2), (1.03, .060, 1.), (1.0, .0615, 1.), (.95, .058, 1.), (.88, .040, .2), (.70, .018, 0), (.30, .012, 0)):
        l = np.maximum(np.cos(a), 0) ** 14 * sp
        G.append(np.stack([.038 * r_ * np.sin(a) * (1 - .25 * l), -(.050 * r_ * np.cos(a) + .030 * l), y + .010 * l], 1))
    b = grid_mesh('b', np.array(G), [WHITE()], wrap_u=True, cap0=True, cap1=True)
    bm_fix(b)
    h = tube('h', catmull(np.array(gp([(0, .052, -.048), (0, .066, -.078), (0, .044, -.092), (0, .018, -.064), (0, .016, -.044)])), 24), .0050, 12, [WHITE()])
    s = lathe('s', [(0, .044), (.8, .044), (.92, .0445)], 40, [mat('gravyl', '#5b2a18', .12, coat=.6)])
    warp(s, lambda P: P * [.036, .047, 1])
    return white(join([b, h, s], n))


def candle(n='candle'):
    b = lathe('b', [(0, 0), (.045, 0), (.050, .004), (.046, .010), (.020, .014), (.0135, .024), (.016, .030), (.016, .036), (0, .036)], 32, [mat('brass', '#d9a94a', .3, 1.)], smooth_n=0)
    auto_smooth(b, 45)
    c = lathe('c', [(0, .034), (.0115, .034), (.0115, .134), (.0100, .137), (.004, .1355), (0, .135)], 24, [mat('wax', '#fff4dc', .5, emit='#ffb45a', emit_strength=.12)], smooth_n=0)
    auto_smooth(c, 45)
    w = tube('w', [(0, 0, .134), (.0008, 0, .142), (.002, 0, .147)], .0010, 6, [mat('wick', '#3a2a22', .9)])
    return white(join([b, c, w], n))


def napkin(n='napkin'):
    o = rbox(n, (.085, .175, .006), .0025, 2, g(0, .003, 0), mats=[mat('napkinm', '#ffffff', .9, tex=np_image('nap_c', T.check(256, 6, '#4f8f8a', '#fff8ec'), True))], uvs=9)
    return white(o)


def mustard(n='mustard_jar'):
    b = lathe('b', [(0, .002), (.030, .002), (.033, .008), (.033, .058), (.029, .066), (.029, .072), (.026, .072), (.026, .060), (0, .058)], 32, [mat('mustglass', '#e2a61f', .14, coat=.7)])
    auto_smooth(b, 45)
    l = cyl('l', .0336, .030, (0, 0, .018), 32, .001, [mat('label', '#fbf3df', .8)])
    s = shape('s', [(.011 * math.cos(a) * (1 if i % 2 else .55), .011 * math.sin(a) * (1 if i % 2 else .55)) for i, a in enumerate(np.linspace(0, math.tau, 16, endpoint=False))], .002, .0005, [mat('mustflower', '#e8b02c', .6)], g(0, .033, .0338), (math.pi / 2, 0, 0))
    return white(join([b, l, s], n))


def film_roll(n='film_box'):
    b = rbox('b', (.30, .046, .046), .005, 2, g(0, .023, 0), mats=[mat('filmbox', '#5fa6c9', .6)])
    r = tube('r', gp([(-.150, .047, 0), (.150, .047, 0)]), .014, 18, [mat('filmr', '#e9f3f6', .15, alpha=.75, coat=.8)])
    return white(join([b, r], n))


LIST = dict(knife=knife, board=board, pan=pan, tongs=tongs, spatula=spatula, spoon=spoon, bowl=bowl, ramekin=lambda: bowl('ramekin', .040, .034, stripe='#d8453e'),
            whisk=whisk, brush=brush, rolling_pin=rolling_pin, tray=tray, plate=plate, fork=fork, tableknife=tableknife, glass=glass, salt=salt, pepper_mill=pepper_mill,
            basket=basket, list_paper=icon_list, beef_pack=pack, coin=coin, coin_tray=coin_tray, mitt_L=lambda: mitt('mitt_L', 1), mitt_R=lambda: mitt('mitt_R', -1),
            gravy=gravy, candle=candle, napkin=napkin, mustard_jar=mustard, film_box=film_roll)

if __name__ == '__main__':
    reset()
    objs = []
    for i, (k, f) in enumerate(LIST.items()):
        o = f()
        o.name = k
        o.location = ((i % 7) * .42, (i // 7) * .42, .03 if k in ('knife', 'tongs', 'spatula', 'spoon', 'whisk', 'brush', 'rolling_pin', 'fork', 'tableknife', 'list_paper') else 0)
        objs.append(o)
    bpy.context.view_layer.update()
    ms = [o for r in objs for o in descend(r) if o.type == 'MESH']
    ao(ms, rays=18, dist=.05, strength=.55)
    print('TRIS', sorted(((tris([o]), o.name) for o in ms), reverse=True)[:12])
    if '--preview' in sys.argv:
        preview(sys.argv[sys.argv.index('--preview') + 1], target=(1.26, .82, .03), dist=5.0, yaw=0, pitch=56, fov=35, res=(1300, 1000), samples=16, sun=2.2, bg='#c9d4dc')
    for o in objs:
        o.location = (0, 0, 0)
    export(os.path.join(MODELS, 'props.glb'), objs)
    save_blend('props')
