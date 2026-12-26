"""ของบนโต๊ะครัวแบบลายเส้น: ชามพลาสติก ชามสเตนเลส เตาถ่าน เขียงไม้หนา จานลายดอก ถ้วยเกลือ ผ้าลายสก็อต ชาเย็น -> assets/models/ink_props.glb
พิกัดเขียนแบบเกม (x, y สูง, z หน้า) แปลงด้วย g()   ลายวาดของจานเก็บใน assets/textures/ink_dish.webp"""
import sys
from lib import *
from props import g, gp, white, bm_fix


def planar(o, sx, sz, ox=.5, oz=.5):
    """uv ฉายจากด้านบน"""
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    P = coords(o)
    for l in o.data.loops:
        p = P[l.vertex_index]
        uv.data[l.index].uv = (p[0] / sx + ox, p[1] / sz + oz)
    return o


def deep_bowl(n, r, h, col, lip=.006, base=.52, m=None):
    m = m or mat('plastic_' + n, col, .25)
    t = .0032
    out = [(0, .003), (r * base * .92, .003), (r * base, 0), (r * base + .004, .001)] + [(r * (base + (1 - base) * s ** .62), h * s) for s in np.linspace(.08, .94, 9)]
    rim = [(r + .001, h - .004), (r + lip, h - .004), (r + lip + .0015, h - .001), (r + lip, h + .0015), (r + .001, h + .002)]
    inn = [(r * (base + (1 - base) * s ** .62) - t, h * s + .001) for s in np.linspace(.96, .08, 9)] + [(r * base * .8, .006), (0, .0055)]
    return white(lathe(n, out + rim + inn, 56, [m]))


def steelbowl(n='steelbowl', r=.150, h=.092):
    m = mat('steelbowl', '#c9ced2', .2, 1.)
    a = np.linspace(0, 1, 14)
    prof = lambda k, t: [(max(0, r * np.sin(s * 1.30) / np.sin(1.30) - t), h * (1 - np.cos(s * 1.30)) / (1 - np.cos(1.30)) + t * .7) for s in k]
    o = lathe(n, prof(a, 0) + [(r + .007, h + .0005), (r + .0085, h + .002), (r + .007, h + .0036), (r + .001, h + .0036)] + prof(a[::-1], .0016), 72, [m])
    return white(o)


def slab(n='slab', L=.46, W=.32, H=.042):
    """เขียงไม้หนาเก่า ขอบไม่เท่ากัน มีรอยแตก"""
    m = mat('slabwood', '#ffffff', .6)
    o = rbox('s', (L, W, H), .007, 3, g(0, H / 2, 0), mats=[m], uv=None)
    mod(o, 'SUBSURF', levels=3, subdivision_type='SIMPLE')

    def f(P):
        s = np.sign(P[:, 0]) * np.exp(-((np.abs(P[:, 0]) - L / 2) / .02) ** 2)
        P = P.copy()
        P[:, 0] += s * .006 * (vnoise(np.c_[P[:, 1] * 14, P[:, 2] * 20, P[:, 0] * 2], 3) * 2 - 1)
        q = np.sign(P[:, 1]) * np.exp(-((np.abs(P[:, 1]) - W / 2) / .02) ** 2)
        P[:, 1] += q * .0035 * (vnoise(np.c_[P[:, 0] * 9, P[:, 2] * 20, P[:, 1] * 2], 5) * 2 - 1)
        for y0, x0, d in ((.055, 1, .050), (-.075, -1, .032)):       # รอยแตกปลายไม้
            k = np.exp(-((P[:, 1] - y0) / .0035) ** 2) * np.clip((np.sign(x0) * P[:, 0] - (L / 2 - d)) / d, 0, 1)
            P[:, 0] -= x0 * k * .010
            P[:, 2] -= np.where(P[:, 2] > H * .7, k * .006, 0)
        return P
    warp(o, f)
    P = coords(o)
    N = normals(o)
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        nx, ny, nz = p.normal
        for li in p.loop_indices:
            x, y, z = P[o.data.loops[li].vertex_index]
            uv.data[li].uv = (x / .62 + .5, y / .62 + .5) if abs(nz) > .6 else ((x / .62 + .5, z / .30 + .12) if abs(ny) > abs(nx) else (z / .62 + .2, y / .62 + .5))
    auto_smooth(o, 38)
    o.name = n
    side = np.abs(N[:, 2]) < .6
    o.data.transform(Matrix.Translation(o.location))      # ฝังระยะยกไว้ในตัวโมเดล ก้นเขียงจะอยู่ที่ 0 (ตำแหน่งของชิ้นถูกล้างก่อนส่งออก)
    o.location = (0, 0, 0)
    return vcol(o, np.where(side[:, None], [.80, .74, .72], [1, 1, 1.]))


def stove(n='stove', r=.118, h=.128):
    """เตาถ่านดินเผาเล็ก มีช่องลมด้านหน้า ถ่านแดงข้างใน"""
    clay, dark, rim = mat('claystove', '#ffffff', .8), mat('stovein', '#3b2219', .9), mat('stoverim', '#b98a6c', .8)
    pr = [(0, 0), (r * .70, 0), (r * .74, .004), (r * .78, h * .30), (r * .92, h * .72), (r * 1.0, h * .94), (r * 1.02, h * .985), (r * .985, h), (r * .80, h * .995), (r * .765, h * .96), (r * .70, h * .62), (0, h * .60)]
    b = lathe('b', pr, 60, [clay, dark, rim], midx_fn=lambda i, j: 2 if j in (6, 7, 8) else 1 if j >= 9 else 0)
    c = rbox('c', (.078, .10, .040), .010, 3, g(0, .036, r * .80), mats=[dark])
    b = cut(b, c)
    ps = [b]
    for k in range(3):                                # เดือยรองหม้อ
        a = k / 3 * 2 * math.pi + .5
        q = rbox('p', (.030, .024, .022), .006, 3, (math.cos(a) * r * .83, math.sin(a) * r * .83, h + .004), (0, 0, a), [rim])
        ps.append(q)
    for y in (.030, .088):                            # สายรัด
        rr = np.interp(y / h, [0, .30, .72, .94], [r * .74, r * .78, r * .92, r]) + .0014
        ps.append(lathe('t', [(rr - .001, y - .004), (rr, y - .004), (rr + .0006, y), (rr, y + .004), (rr - .001, y + .004)], 60, [mat('stoveband', '#8d8a86', .4, .8)]))
    o = join(ps, n)
    bm_fix(o)
    return white(o)


def coals(n='coals', r=.080, y=.080):
    """ก้อนถ่าน (วางในเตา) สี: ดำขอบเทา เกมใส่แสงแดงเอง"""
    rng = np.random.default_rng(5)
    ps = []
    for i in range(15):
        a, d = i * 2.4, r * math.sqrt((i + .5) / 15) * .92
        s = rng.uniform(.020, .030)
        q = ico('k', s, g(d * math.cos(a), y + rng.uniform(0, .012), d * math.sin(a)), (1, .72, .62), 2, [mat('coal', '#4a4340', .9)], rot=tuple(rng.uniform(0, 3, 3)))
        bumpy(q, .006, 60, i, 2)
        ps.append(q)
    return white(join(ps, n))


def dish(n='dish', r=.148):
    m = mat('dishpaint', '#ffffff', .2)
    pr = [(0, .004), (r * .50, .004), (r * .52, 0), (r * .60, 0), (r * .62, .004), (r * .72, .010), (r * .90, .019), (r * .985, .0245), (r, .026), (r * .985, .0275), (r * .90, .022), (r * .72, .0135), (r * .64, .0095), (0, .0085)]
    return planar(white(lathe(n, pr, 72, [m], smooth_n=60)), r * 2.04, r * 2.04)


def heap(n, r=.036, bowl_h=.030, col='#fdfaf5', name='saltheap', top=.017):
    b = deep_bowl('b', r, bowl_h, '#6f9fb0', lip=.0022, base=.55, m=mat('ceramic_' + n, '#e8f0f2', .2))
    k = np.linspace(0, 1, 14)
    s = lathe('s', [(r * .90 * (1 - q), bowl_h * .62 + top * (1 - (1 - q) ** 1.7)) for q in k], 40, [mat(name, col, .7)])
    bumpy(s, .0022, 210, 3, 2)
    return white(join([b, s], n))


def towel(n='towel', L=.30, W=.20):
    """ผ้าเช็ดมือพับสองทบ"""
    ps = []
    for k in range(2):
        u, v = np.meshgrid(np.linspace(-.5, .5, 40), np.linspace(-.5, .5, 28))
        d = np.minimum(.5 - np.abs(u), (.5 - np.abs(v)) * W / L) * L
        z = .004 + k * .0062 + .0022 * np.sin(u * 13 + v * 4 + k) * np.sin(v * 9 + 1) - .0035 * np.exp(-(d / .008) ** 2)
        P = np.stack([u * L * (1 - .03 * k) + .006 * np.sin(v * 8 + k), v * W * (1 - .05 * k) + .005 * np.sin(u * 9 + k * 2), z], -1)
        o = grid_mesh('t', P, [mat('gingham', '#ffffff', .9)], uv_scale=(L * 7, W * 7))
        mod(o, 'SOLIDIFY', thickness=.0045, offset=-1)
        ps.append(o)
    return white(join(ps, n))


def liner(n='liner'):
    """ผ้ารองตะกร้า: ปูก้น ไล่ขึ้นตามผนัง พาดขอบแล้วห้อยออกนอก (เว้นช่องตรงโคนหู)  พิกัดเดียวกับโมเดล basket"""
    nu, nv = 160, 42
    U = np.linspace(0, math.tau, nu, endpoint=False)
    U = U - .30 * np.sin(2 * U)                                     # ถี่ขึ้นตรงโคนหู ขอบผ้าที่เว้าจะโค้งเรียบ
    c, s = np.cos(U), np.sin(U)
    prof = lambda x, z, y: (np.array([x, z]), y)
    P, UV = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 2))
    for i in range(nu):
        zc = abs(.147 * s[i])
        k = np.clip((zc - .020) / .032, 0, 1)
        k = k * k * (3 - 2 * k)
        hang = .034 + .010 * math.sin(U[i] * 2 + .7) + .005 * math.sin(U[i] * 9)
        L = [prof(0, 0, .104)] + [prof(.1745 * q, .1255 * q, .104 + .0028 * math.sin(7 * q * c[i] + 1) * math.sin(6 * q * s[i])) for q in (.12, .25, .4, .55, .7, .82, .92)]
        L += [prof(.1778, .1288, .1085), prof(.1800, .1310, .118), prof(.1808, .1318, .132), prof(.1808, .1318, .146)]
        L += [prof(.197 + .0162 * math.cos(w), .147 + .0162 * math.cos(w), .1565 + .0162 * math.sin(w)) for w in np.linspace(math.pi * .97, -.05, 9)]
        wave = .0035 + .0035 * math.sin(U[i] * 17 + 2.2 * math.sin(U[i] * 3)) + .003 * math.sin(U[i] * 7 + 1)
        L += [prof(.2132 + wave * q, .1632 + wave * q, .155 - hang * q) for q in (.25, .5, .75, 1)]
        X = np.array([[r[0] * c[i], r[1] * s[i], y] for r, y in L])
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]
        cut = np.interp(.143, X[8:12, 2], d[8:12])                 # โคนหู: ผ้าจบแค่ในขอบ
        t = np.linspace(0, 1, nv) * (cut * (1 - k) + d[-1] * k)
        q = np.stack([np.interp(t, d, X[:, a]) for a in range(3)], -1)
        P[:, i] = np.stack([q[:, 0], -q[:, 1], q[:, 2]], -1)
        flat = np.array([.1745 * c[i], .1255 * s[i]])
        b, dn = np.linalg.norm(flat), np.array([c[i] / .1745, s[i] / .1255])
        dn /= np.linalg.norm(dn)
        UV[:, i] = np.where(t[:, None] < b, flat * (t / b)[:, None], flat + dn * (t - b)[:, None])
    o = grid_mesh(n, P, [mat('gingham', '#ffffff', .9)], wrap_u=True, uv_scale=(1, 1))
    uv, W = o.data.uv_layers.active, UV.reshape(-1, 2)
    for l in o.data.loops:
        uv.data[l.index].uv = W[l.vertex_index] * 7 + .5
    mod(o, 'WELD', merge_threshold=.0002)
    mod(o, 'SOLIDIFY', thickness=.0026, offset=1)
    return white(o)


def icedtea(n='icedtea', r=.037, h=.135):
    gl = mat('glass', '#eef6f8', .05, alpha=.22)
    o = lathe('o', [(0, .003), (r * .80, 0), (r * .86, .004), (r, h), (r - .0012, h + .001), (r - .0024, h), (r * .80, .012), (0, .011)], 48, [gl])
    t = lathe('t', [(0, .0125), (r * .79, .0125), (r * .845, h * .45), (r * .885, h * .80), (0, h * .80)], 48, [mat('tea', '#ffffff', .2)])
    P = coords(t)
    k = np.clip((P[:, 2] / h - .30) / .40, 0, 1)[:, None]
    vcol(t, np.array([.86, .33, .09]) * (1 - k) + np.array([.95, .66, .38]) * k)
    ps = [white(o), t]
    rng = np.random.default_rng(2)
    for i in range(5):
        a = i * 1.9
        q = rbox('i', (.021, .021, .019), .004, 3, g(.016 * math.cos(a), h * .80 + .003 + (i % 2) * .005, .016 * math.sin(a)), tuple(rng.uniform(-.5, .5, 3)), [mat('ice', '#f6ece0', .1)])
        ps.append(white(q))
    ps.append(white(tube('s', gp([(-.012, .02, .006), (.012, h * 1.32, -.010)]), .0032, 12, [mat('plastic_straw', '#d8453e', .3)])))
    return join(ps, n)


def herbs(n='herbs', k=30, L=.17, seed=1, col=((.20, .42, .10), (.33, .60, .16))):
    """ผักชี/พาร์สลีย์ เป็นกำ ใบหยัก"""
    rng = np.random.default_rng(seed)
    V_, F_, C_ = [], [], []
    ps = []
    for i in range(k):
        a = rng.uniform(-.42, .42)
        l = L * rng.uniform(.70, 1.05)
        base = np.array([rng.uniform(-.006, .006), rng.uniform(.004, .016), 0])
        tip = base + [math.sin(a) * l * .9, rng.uniform(.004, .040), math.cos(a) * l]
        mid = (base + tip) / 2 + [0, rng.uniform(.004, .018), 0]
        if i % 2 == 0:
            s = tube('s', gp(catmull([base, mid, tip], 8)), .0011, 6, [mat('stemgreen', '#7fae4e', .6)])
            ps.append(white(s))
        for j in range(5):                            # ใบแฉก
            t = .52 + .12 * j + rng.uniform(-.03, .03)
            c = base * (1 - t) ** 2 + 2 * mid * t * (1 - t) + tip * t * t if t < 1 else tip
            r = rng.uniform(.013, .021)
            th = a + (j % 2 * 2 - 1) * rng.uniform(.3, 1.1)
            up = rng.uniform(-.5, .5)
            m = 15
            q = np.linspace(0, 2 * np.pi, m, endpoint=False)
            rr = r * (.62 + .38 * np.abs(np.cos(q * 1.5)) ** .6) * (1 + .16 * np.cos(q * 9))
            x, z = rr * np.sin(q), rr * np.cos(q) + r * .7
            X = c[0] + x * math.cos(th) + z * math.sin(th)
            Z = c[2] - x * math.sin(th) + z * math.cos(th)
            Y = c[1] + .3 * r * np.cos(q) * up + .004 * np.cos(q * 3) + rng.uniform(0, .006)
            b0 = len(V_)
            V_ += [g(*p) for p in np.c_[X, Y, Z]] + [g(c[0] + math.sin(th) * r * .7, c[1] + .002, c[2] + math.cos(th) * r * .7)]
            F_ += [(b0 + m, b0 + e, b0 + (e + 1) % m) for e in range(m)]
            w = rng.random()
            col_ = np.array(col[0]) * (1 - w) + np.array(col[1]) * w
            C_ += [col_ * rng.uniform(.92, 1.08) for _ in range(m)] + [col_ * .8]
    lf = mesh_obj('l', V_, F_, [mat('leafpaint', '#ffffff', .7)])
    vcol(lf, np.array(C_))
    return join([lf] + ps, n)


def dish_tex():
    """จานขาวลายดอกไม้เล็กรอบขอบ"""
    from PIL import Image, ImageDraw
    S, R = 2048, 1024
    im = Image.new('RGB', (S, S), '#fbf8f3')
    d = ImageDraw.Draw(im)
    c = lambda a, r: (R + math.cos(a) * r * R / 1.02, R + math.sin(a) * r * R / 1.02)
    for r, w, col in ((.985, 9, '#8fb7a4'), (.70, 5, '#d9d5d2')):
        q = r * R / 1.02
        d.ellipse((R - q, R - q, R + q, R + q), outline=col, width=w)
    rng = np.random.default_rng(3)

    def flower(x, y, s, col, a0):
        for k in range(5):
            a = a0 + k * 2 * math.pi / 5
            px, py = x + math.cos(a) * s * .62, y + math.sin(a) * s * .62
            d.ellipse((px - s * .46, py - s * .46, px + s * .46, py + s * .46), fill=col, outline='#b2566a', width=3)
        d.ellipse((x - s * .28, y - s * .28, x + s * .28, y + s * .28), fill='#f2c14e', outline='#b2806a', width=2)

    def leaf(x, y, a, s, col='#7aa668'):
        p = [(x + math.cos(a) * s * t - math.sin(a) * w, y + math.sin(a) * s * t + math.cos(a) * w) for t, w in ((0, 0), (.3, s * .22), (.65, s * .20), (1, 0), (.65, -s * .20), (.3, -s * .22))]
        d.polygon(p, fill=col, outline='#4f7a4c')
    for k in range(8):
        a = k * math.pi / 4 + .2
        path = [c(a + t, .85 + .045 * math.sin(t * 9)) for t in np.linspace(-.27, .27, 24)]
        d.line(path, fill='#6d9a63', width=6, joint='curve')
        for t in np.linspace(-.25, .25, 9):
            if abs(t) > .05:
                x, y = c(a + t, .85 + .045 * math.sin(t * 9))
                leaf(x, y, a + (1.9 if rng.random() < .5 else -.6) + rng.uniform(-.4, .4), 34)
        x, y = c(a, .85)
        flower(x, y, 58, '#ef9fb0' if k % 2 else '#f3b7a0', a)
        for t in (-.17, .18):
            x, y = c(a + t, .885 if t > 0 else .815)
            flower(x, y, 30, '#f6c6cf', a + t)
    im = im.resize((1024, 1024), Image.LANCZOS)
    im.save(os.path.join(os.path.dirname(MODELS), 'textures', 'ink_dish.webp'), quality=92, method=5)


# ------------------------------------------------------------ เห็ดตัวเอก: ดอกเต็ม + แผ่นหน้าตัด (รูปทรงเดียวกันพอดี)
CAP = [(0, .0285), (.0125, .0280), (.0230, .0262), (.0310, .0236), (.0352, .0232), (.0372, .0262), (.0366, .0330), (.0322, .0430), (.0235, .0510), (.0120, .0552), (0, .0562)]
STEM = [(0, 0), (.0112, 0), (.0138, .0030), (.0128, .0120), (.0130, .0220), (.0165, .0300), (0, .0310)]


def mush(n='mush'):
    c = lathe('c', CAP, 56, [mat('mushskin', '#ffffff', .5)], smooth_n=44)
    P = coords(c)
    a, rad = np.arctan2(P[:, 1], P[:, 0]), np.hypot(P[:, 0], P[:, 1])
    under = (P[:, 2] < .0252) & (rad < .0338)
    q = fbm(P * 105, 3, 7)
    col = mix(hexc('#c98d58'), hexc('#a56a3a'), sstep(.46, .60, q) * .85)
    col = mix(col, hexc('#dcae7c'), sstep(.045, .056, P[:, 2]) * .55)
    col = mix(col, hexc('#efd9b8'), sstep(.0285, .0235, P[:, 2]) * .85)
    col[under] = mix(hexc('#6d4630'), hexc('#a87a58'), (.5 + .5 * np.sin(a * 28)))[under]
    vcol(c, col)
    s = lathe('s', STEM, 36, [mat('mushskin', '#ffffff', .5)], smooth_n=26)
    P = coords(s)
    vcol(s, mix(hexc('#e2cba8'), hexc('#f8eedb'), sstep(.0, .020, P[:, 2]) * (.75 + .25 * np.sin(np.arctan2(P[:, 1], P[:, 0]) * 11))))
    return join([c, s], n)


def _section():
    s = catmull(np.array(STEM[1:-1]), 30)
    s = s[s[:, 1] < .0268]
    top = catmull(np.array(CAP), 90)
    top = top[np.argmax(top[:, 0]):]
    und = catmull(np.array(CAP), 90)
    und = und[:np.argmax(und[:, 0])]
    und = und[und[:, 0] > .0150]
    half = np.r_[s, und, top]
    half[:, 0] = np.maximum(half[:, 0], 0)
    return np.r_[half, (half * [-1, 1])[::-1]]


def mush_cut(n='mush_cut', th=.0048):
    import bmesh as B
    Q = _section()
    keep = [0]
    for i in range(1, len(Q)):
        if np.linalg.norm(Q[i] - Q[keep[-1]]) > .0004:
            keep.append(i)
    Q = Q[keep]
    if np.linalg.norm(Q[0] - Q[-1]) < .0004:
        Q = Q[:-1]
    m = len(Q)
    ps = []
    for z in (th / 2, -th / 2):                       # หน้าตัดสองด้าน (จุดแยกจากขอบ สีจะได้ไม่ปน)
        from mathutils.geometry import tessellate_polygon
        bm = B.new()
        vs = [bm.verts.new(g(x, y, z)) for x, y in Q]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in Q]]):
            bm.faces.new([vs[i] for i in t])
        B.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        if sum(k.normal.y * k.calc_area() for k in bm.faces) * z > 0:      # หันออก (เกม z = -y)
            B.ops.reverse_faces(bm, faces=bm.faces)
        ps.append(white(planar_y(bm_obj('f', bm, [mat('mushcut', '#ffffff', .6)], smooth=False), .080, .060)))
    V_ = [g(x, y, th / 2) for x, y in Q] + [g(x, y, -th / 2) for x, y in Q]
    e = mesh_obj('e', V_, [(i, m + i, m + (i + 1) % m, (i + 1) % m) for i in range(m)], [mat('mushskin', '#ffffff', .5)])
    bm_fix(e)
    P = coords(e)
    vcol(e, np.where((P[:, 2] < .0275)[:, None], hexc('#efe0c4'), hexc('#c08650')))
    return join(ps + [e], n)


def planar_y(o, sx, sy):
    uv = o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    P = coords(o)
    for l in o.data.loops:
        p = P[l.vertex_index]
        uv.data[l.index].uv = (p[0] / sx + .5, p[2] / sy + .02)
    return o


def mush_tex():
    from PIL import Image, ImageDraw, ImageFilter
    W, H = 1024, 1024
    p = lambda x, y: ((x / .080 + .5) * W, (.98 - y / .060) * H)                       # glTF กลับแกน v
    im = Image.new('RGB', (W, H), '#c08650')
    Q = [p(*q) for q in _section()]
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(Q, fill=255)
    inner = m.filter(ImageFilter.MinFilter(15))
    fl = Image.new('RGB', (W, H), '#f7eedd')
    d = ImageDraw.Draw(fl)
    rng = np.random.default_rng(4)
    for i in range(26):                               # เส้นใยในเนื้อ
        x = rng.uniform(-.010, .010)
        d.line([p(x * (1 + .5 * t), .002 + .036 * t) for t in np.linspace(0, 1, 9)], fill='#ecdcc2', width=int(rng.integers(3, 7)))
    for i in range(20):
        a = rng.uniform(-1.3, 1.3)
        r0, r1 = rng.uniform(.004, .010), rng.uniform(.014, .024)
        d.line([p(math.sin(a) * r * 1.25, .030 + math.cos(a) * r * .9) for r in np.linspace(r0, r1, 6)], fill='#efe1c9', width=int(rng.integers(4, 9)))
    for s in (1, -1):                                 # ครีบใต้หมวก
        g0 = [p(s * x, y) for x, y in ((.0142, .0270), (.0235, .0252), (.0318, .0226), (.0350, .0240), (.0330, .0288), (.0250, .0324), (.0160, .0322))]
        gm = Image.new('L', (W, H), 0)
        ImageDraw.Draw(gm).polygon(g0, fill=255)
        gl = Image.new('RGB', (W, H), '#9a6a4a')
        dg = ImageDraw.Draw(gl)
        for k in range(17):
            x = .0145 + k * .00125
            dg.line([p(s * x, .0215), p(s * (x - .0010), .0336)], fill='#6b4431' if k % 2 else '#b98a66', width=6)
        dg.line([p(s * x, y) for x, y in ((.0155, .0322), (.0250, .0324), (.0330, .0288), (.0352, .0240))], fill='#5d3b2b', width=9)
        fl.paste(gl, (0, 0), gm)
    im.paste(fl, (0, 0), inner)
    im.save(os.path.join(os.path.dirname(MODELS), 'textures', 'ink_mush.webp'), quality=92, method=5)


# ------------------------------------------------------------ หอมแดงนอน: ตัวเต็ม + แผ่นวง
def shal(n='shal'):
    """หอมแดงปอกแล้ว แกนยาวตาม z เกม (ไม่มีก้าน)"""
    pr = [(0, -.034), (.006, -.0325), (.014, -.026), (.0212, -.012), (.0225, .002), (.0195, .016), (.0125, .027), (.0055, .0345), (.0022, .0420), (0, .0430)]
    o = lathe('s', pr, 44, [mat('shalskin', '#ffffff', .4)], smooth_n=44)
    P = coords(o)
    a = np.arctan2(P[:, 1], P[:, 0])
    st = .5 + .5 * np.sin(a * 17 + 2 * fbm(P * 60, 2, 3))
    c = mix(hexc('#a8385f'), hexc('#cf6f8d'), sstep(.35, .75, st) * .8)
    c = mix(c, hexc('#ecd3cf'), sstep(-.024, -.033, P[:, 2]))
    vcol(o, mix(c, hexc('#d9a58e'), sstep(.026, .040, P[:, 2])))
    o.data.transform(__import__('mathutils').Matrix.Rotation(math.pi / 2, 4, 'X'))      # แกน z บล็อก -> z เกม
    return named(o, n) if 'named' in globals() else _name(o, n)


def _name(o, n):
    o.name = n
    o.data.name = n
    return o


def shal_cut(n='shal_cut', r=.0225, th=.0034):
    """แผ่นวงหอมแดง ระนาบ xy เกม หนาตาม z  วงม่วงวาดในเกม"""
    pr = [(0, -th / 2), (r * .97, -th / 2), (r, -th * .28), (r, th * .28), (r * .97, th / 2), (0, th / 2)]
    o = lathe('s', pr, 52, [mat('shalcut', '#ffffff', .4)])
    o.data.transform(__import__('mathutils').Matrix.Rotation(math.pi / 2, 4, 'X'))
    auto_smooth(o, 40)
    return _name(white(o), n)


def pinroll(n='pinroll'):
    """ไม้นวดแป้งไม้ทั้งท่อน แกน x  ตัวท่อนยาว 27 ซม. ด้ามกลึงสองข้าง"""
    R, L = .0265, .134
    pr = [(0, -L)] + [(R * .70 + R * .30 * math.sin(a), -L + .009 * (1 - math.cos(a))) for a in np.linspace(.05, math.pi / 2, 7)] + [(R, x) for x in np.linspace(-L + .018, L - .018, 13)] + [(R * .70 + R * .30 * math.sin(a), L - .009 * (1 - math.cos(a))) for a in np.linspace(math.pi / 2, .05, 7)] + [(0, L)]
    b = lathe('b', pr, 48, [mat('woodpin', '#ffffff', .5)], axis='X')
    P = coords(b)
    a = np.arctan2(P[:, 2], P[:, 1])
    gr = fbm(np.c_[P[:, 0] * 7, np.cos(a) * 1.5, np.sin(a) * 1.5], 3, 5)
    st = .5 + .5 * np.sin(np.cos(a + .4) * 16 + gr * 7 + P[:, 0] * 4)
    vcol(b, mix(mix(hexc('#c98f5c'), hexc('#dfae7c'), sstep(.3, .7, gr)), hexc('#a9693c'), sstep(.80, .95, st) * .65))
    auto_smooth(b, 50)
    H = [b]
    for s in (1, -1):
        q = [(.0, L - .002), (.0100, L - .002), (.0092, L + .006), (.0092, L + .010), (.0112, L + .018), (.0126, L + .032), (.0124, L + .046), (.0106, L + .058), (.0070, L + .065), (.0030, L + .0675), (0, L + .068)]
        h = lathe('h', [(r, s * x) for r, x in (q if s > 0 else q[::-1])], 28, [mat('woodpin', '#ffffff', .5)], axis='X')
        vcol(h, np.tile(hexc('#a8653a'), (len(h.data.vertices), 1)))
        auto_smooth(h, 50)
        H.append(h)
    return _name(join(H, n), n)


MITT_O = np.array([.082, -.030, .002])                    # จุดกำของมือ (ศูนย์กลางซ็อกเก็ต) ในพิกัดข้อมือซ้าย
MITT_ROWS = [(-.075, .000, .000, .043, .049), (-.030, .000, .000, .040, .047), (.020, -.002, -.001, .035, .049), (.070, -.006, -.002, .034, .054), (.115, -.013, -.002, .031, .053), (.155, -.024, -.001, .026, .046), (.186, -.034, .000, .019, .033), (.202, -.040, .000, .008, .014)]   # x, (กลาง y, กลาง z), (รัศมี y, รัศมี z)
MITT_THUMB = ((.018, -.012, .026), (.092, -.040, .074), .028, .0215)
MITT_BAR = (np.array([.074, -.047, .0]), math.radians(30), .0055)      # ราวที่กำ: จุดผ่าน, เอียงจากแนวขวางฝ่ามือไปทางปลายนิ้ว (ฝั่งโป้ง), รัศมี   ตรงกับ MITT ใน js/ink/kit.js


def mitt_bend(P, c):
    """ท่ากำราว: c = 0 แบ .. 1 กำสนิท  ผ้านวมช่วงนิ้วม้วนรอบราวตามความยาวเดิม โป้งพับลงมากดราวจากอีกด้าน"""
    from scipy.interpolate import PchipInterpolator
    from sdf import loft, rcone
    C, tau, rb = MITT_BAR
    B, E = np.array([math.sin(tau), 0, math.cos(tau)]), np.array([math.cos(tau), 0, -math.sin(tau)])
    T = np.array(MITT_ROWS)
    cy, ry = PchipInterpolator(T[:, 0], T[:, 1])(np.clip(P[:, 0], T[0, 0], T[-1, 0])), PchipInterpolator(T[:, 0], T[:, 3])(np.clip(P[:, 0], T[0, 0], T[-1, 0]))
    e, u = (P - C) @ E, (P - C) @ B
    Rc = .040
    w = sstep(-.012, .022, e) * c                                      # ช่วงนิ้วแบนลงและแนบราวเมื่อกำ
    d0 = P[:, 1] - (C[1] + Rc)                                         # ระยะจากเส้นกลางผ้า
    d1 = rb + .001 + .86 * (P[:, 1] - (cy - ry)) - Rc
    d = d0 * (1 - w) + d1 * w
    k = c / Rc
    s0 = .008
    ee = s0 * np.logaddexp(0, e / s0)                                  # เริ่มโค้งนุ่ม ๆ
    th = k * ee
    lin = e - ee
    q = np.where(th > 1e-6, np.sin(th) / max(k, 1e-6), ee)
    v = np.where(th > 1e-6, (np.cos(th) - 1) / max(k, 1e-6), 0)
    F = C + np.outer(lin + q + d * np.sin(th), E) + np.outer(u, B) + np.outer(Rc + v + d * np.cos(th), [0, 1, 0])
    # โป้ง
    a, b, r0, r1 = MITT_THUMB
    J = np.array([.020, -.012, .028])
    u0 = np.array(b) - np.array(a)
    u0 /= np.linalg.norm(u0)
    K = C + .030 * B + np.array([0, -(rb + r1 + .0005), 0])
    u1 = (K - J) / np.linalg.norm(K - J)
    ax = np.cross(u0, u1)
    an = math.asin(np.linalg.norm(ax)) * c
    ax /= np.linalg.norm(ax)
    Q = P - J
    R = Q * math.cos(an) + np.cross(ax, Q) * math.sin(an) + np.outer(Q @ ax, ax) * (1 - math.cos(an)) + J
    wt = sstep(-.006, .016, loft(P, MITT_ROWS, 0) - rcone(P, *MITT_THUMB))[:, None] * sstep(-.02, .015, (P - J) @ u0)[:, None]
    return F * (1 - wt) + R * wt


def mitt_cuff(P, side=0, flex=0):
    """ปลายแขนถุงมือเบนตามแขน (องศา): side ไปทางโป้ง +, flex ไปทางหลังมือ +"""
    w = sstep(.034, -.040, P[:, 0])
    a, b = np.radians(side) * w, np.radians(flex) * w
    x, y, z = P.T
    x, z = x * np.cos(a) + z * np.sin(a), z * np.cos(a) - x * np.sin(a)
    x, y = x * np.cos(b) + y * np.sin(b), y * np.cos(b) - x * np.sin(b)
    return np.stack([x, y, z], -1)


def oven_mitt(n, s=1):
    """ถุงมือกันร้อนผ้านวม สวมมือสัดส่วนคนจริง  แกนซ็อกเก็ตมือ (+x ปลายนิ้ว, +y หลังมือ, +z โป้งซ้าย) จุดกำเนิด = จุดกำของมือ
    รูปร่างเสริม (shape key): curl1-3 = กำราวทีละขั้น, cuffT cuffP cuffB cuffI = ปลายแขนเบน 30 องศาไปทางโป้ง/ก้อย/หลังมือ/ฝ่ามือ"""
    from sdf import loft, rcone, smin, mesh as sdf_mesh
    O = MITT_O

    def f(P):
        d = smin(loft(P, MITT_ROWS, 0), rcone(P, *MITT_THUMB), .030)
        return d + .0016 * (np.sin((P[:, 0] + P[:, 2]) * 175) * np.sin((P[:, 0] - P[:, 2]) * 175)) * np.clip((P[:, 0] + .03) / .03, 0, 1)   # ผ้านวมป่อง ๆ
    v, t = sdf_mesh(f, (-.074, -.10, -.075), (.225, .062, .120), .0038)
    game = lambda v: np.stack([v[:, 0] - O[0], -(v[:, 2] - O[2]) * s, v[:, 1] - O[1]], -1)
    o = meshobj('m', game(v), t[:, ::-1] if s < 0 else t, [mat('quilt', '#ffffff', .9)])
    c = tube('cf', gp([(-.085 - O[0], -O[1], -O[2] * s), (-.079 - O[0], -O[1], -O[2] * s), (-.062 - O[0], -O[1], -O[2] * s), (-.056 - O[0], -O[1], -O[2] * s)]), [.0475, .0520, .0520, .0475], 40, [mat('quiltcuff', '#f4e6d2', .9)], flat=.90, normal0=(0, 0, 1), cap_n=3)
    o = _name(join([white(o), white(c)], n), n)
    q = coords(o)
    P = np.stack([q[:, 0] + O[0], q[:, 2] + O[1], -q[:, 1] * s + O[2]], -1)      # กลับไปพิกัดข้อมือซ้าย
    o.shape_key_add(name='Basis')
    for k, F in dict(curl1=mitt_bend(P, 1 / 3), curl2=mitt_bend(P, 2 / 3), curl3=mitt_bend(P, 1), cuffT=mitt_cuff(P, 30), cuffP=mitt_cuff(P, -30), cuffB=mitt_cuff(P, 0, 30), cuffI=mitt_cuff(P, 0, -30)).items():
        o.shape_key_add(name=k).data.foreach_set('co', game(F).astype(np.float32).ravel())
    return o


def roaster(n='roaster', a=.190, b=.137, h=.024):
    """ถาดอบเหล็กขอบเตี้ย มีหูราวโค้งขึ้นสองปลาย กำด้วยถุงมือได้พอดี (ราวกลมรัศมี 5.5 มม. กลางราวอยู่ที่ x = ±.2345 y = .068)  รองกระดาษไข"""
    def ring(o, nc=9):
        A, B_, r, P = a + o, b + o, max(.026 + o, .003), []
        for sx, sz, q0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for q in np.radians(np.linspace(q0, q0 + 90, nc)):
                P.append((sx * (A - r) + r * math.cos(q), sz * (B_ - r) + r * math.sin(q)))
            p, (qx, qz) = np.array(P[-1]), {0: (-1, 1), 90: (-1, -1), 180: (1, -1), 270: (1, 1)}[q0]      # ซอยด้านตรงให้ถี่ ผิวจะได้เรียบ
            e = np.array((qx * (A - r) + r * math.cos(math.radians(q0 + 90)), qz * (B_ - r) + r * math.sin(math.radians(q0 + 90))))
            P += [tuple(p + (e - p) * k / 12) for k in range(1, 12)]
        return np.array(P)
    rim = [(.0100 + .0034 * math.sin(q), h + .0004 - .0034 * math.cos(q)) for q in np.radians([20, 60, 100, 140, 180, 220, 250])]
    pr = [(-.012, .0), (-.004, .0), (-.0012, .0006), (.0006, .0022), (.0088, h - .003)] + rim + [(.0070, h - .003), (-.0010, .0036), (-.0030, .0020), (-.012, .0016)]
    V, F, m = [], [], len(ring(0))
    for o, y in pr:
        V += [g(x, y, z) for x, z in ring(o)]
    for i in range(len(pr) - 1):
        for j in range(m):
            k = (j + 1) % m
            F.append((i * m + j, (i + 1) * m + j, (i + 1) * m + k, i * m + k))
    F += [tuple(range(m)), tuple((len(pr) - 1) * m + j for j in range(m))[::-1]]
    steel = [mat('traym', '#8f949a', .38, .9)]
    T = mesh_obj('t', V, F, steel)
    bm_fix(T)
    auto_smooth(T, 38)
    P = [T]
    def bend(pts, r, n=8, step=.006):
        """เส้นหักมุมมน: จุดหัก -> โค้งรัศมี r แล้วซอยช่วงตรงให้ถี่"""
        pts, out = [np.array(p, float) for p in pts], []
        out.append(pts[0])
        for p, q, w in zip(pts, pts[1:], pts[2:]):
            u, v = (p - q) / np.linalg.norm(p - q), (w - q) / np.linalg.norm(w - q)
            half = math.acos(np.clip(u @ v, -1, 1)) / 2
            t = r / math.tan(half)
            c = q + (u + v) / np.linalg.norm(u + v) * r / math.sin(half)
            A0, B0 = q + u * t - c, q + v * t - c
            om = math.acos(np.clip(A0 @ B0 / r / r, -1, 1))
            out += [c + (A0 * math.sin((1 - k) * om) + B0 * math.sin(k * om)) / math.sin(om) for k in np.linspace(0, 1, n)]
        out.append(pts[-1])
        res = [out[0]]
        for p in out[1:]:
            m = max(1, int(round(np.linalg.norm(p - res[-1]) / step)))
            res += [res[-1] + (p - res[-1]) * k / m for k in range(1, m + 1)]
        return np.array(res)
    for s in (1, -1):
        X = a + .0095
        path = bend([(X + .001, h - .010, .117), (X + .0035, h + .010, .121), (X + .0350, .068, .121), (X + .0350, .068, -.121), (X + .0035, h + .010, -.121), (X + .001, h - .010, -.117)], .013)
        k = tube('k', gp([(s * x, y, z) for x, y, z in path]), .0055, 20, steel)
        auto_smooth(k, 60)
        P.append(k)
        for z in (1, -1):                                              # แผ่นยึดหูกับขอบถาด
            P.append(rbox('r', (.005, .024, .018), .002, 2, g(s * (X + .0010), h - .010, z * .117), mats=steel))
    A, B_ = a - .008, b - .008
    pp = np.array([[g(x, .0030 + .0007 * (1 + math.sin(x * 40) * math.sin(z * 31)) + .012 * max(0, (abs(z) - B_ + .016) / .016) ** 2, z) for x in np.linspace(-A, A, 48)] for z in np.linspace(B_, -B_, 34)])
    q = grid_mesh('p', pp, [mat('parch', '#f1dfbd', .8)])
    mod(q, 'SOLIDIFY', thickness=.0008)
    P.append(q)
    return _name(join([white(o) for o in P], n), n)


def bleaf(n='bleaf', L=.40, W=.25):
    """ใบตองแผ่นรองเนื้อ ก้านกลางตามแกน x ขอบงอนรับของ"""
    u, v = np.meshgrid(np.linspace(-.5, .5, 61), np.linspace(-.5, .5, 33))
    x, z = u * L * (1 - .05 * (2 * np.abs(v)) ** 3), v * W * (1 + .05 * np.sin(u * 9 + 1))
    y = .0020 + 1.55 * z ** 2 + .0022 * np.sin(u * 26 + v * 5) * (2 * np.abs(v)) ** 2 + .10 * np.abs(x) ** 2.0
    o = grid_mesh(n, np.stack([x, -z, y], -1), [mat('bananaleaf', '#ffffff', .6)], uv_scale=(1, 1))
    mod(o, 'SOLIDIFY', thickness=.0012, offset=0)
    return _name(white(o), n)


def parcel(n='parcel'):
    """ห่อเนื้อใบตอง มัดตอก ยาวตามแกน x (24 x 9 x 12 ซม.)"""
    from sdf import smin, mesh as sdf_mesh
    H = np.array([.104, .040, .056])

    def f(P):
        Q = P - [0, .043, 0]
        bulge = 1 - .10 * np.clip(np.abs(Q[:, 0]) / .12, 0, 1) ** 3
        q = np.abs(Q) / np.stack([np.ones(len(Q)), bulge, bulge], -1) - (H - .024)
        d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .024
        for s in (-1, 1):                                       # ปลายพับทบใต้ห่อ
            e = np.abs(P - [s * .108, .030, 0]) - [.010, .024, .044]
            d = smin(d, np.linalg.norm(np.maximum(e, 0), axis=1) + np.minimum(e.max(1), 0) - .006, .010)
        k = np.exp(-((np.abs(P[:, 0]) - .050) / .006) ** 2)      # รอยรัดของตอก
        return d + .0035 * k + .0012 * np.sin(P[:, 0] * 90 + P[:, 2] * 40)
    v, t = sdf_mesh(f, (-.135, -.006, -.075), (.135, .098, .075), .0032)
    o = meshobj('b', np.stack([v[:, 0], -v[:, 2], v[:, 1]], -1), t, [mat('bananaleaf', '#ffffff', .6)])
    ps = [white(o)]
    tw = lambda: [mat('twine', '#d9b878', .8)]

    def ring(fn, k=40):
        a = np.linspace(0, 2 * np.pi, k)
        return [fn(q) for q in a]

    def snap(p, c):                                             # ดันจุดเข้าหาผิวห่อ
        p, c = np.array(p, float), np.array(c, float)
        lo, hi = 0., 1.
        for _ in range(24):
            m = (lo + hi) / 2
            if f((c + (p - c) * m)[None])[0] < 0:
                lo = m
            else:
                hi = m
        return c + (p - c) * lo + (p - c) / np.linalg.norm(p - c) * .0014
    for s in (-1, 1):
        ps.append(white(tube('r', gp(ring(lambda q: snap((s * .050, .043 + .12 * math.cos(q), .12 * math.sin(q)), (s * .050, .043, 0)))), .0021, 8, tw())))
    ps.append(white(tube('r', gp([snap((x, .20, .002 * math.sin(x * 60)), (x, .043, 0)) for x in np.linspace(-.050, .050, 14)]), .0021, 8, tw())))
    top = snap((0, .2, 0), (0, .043, 0))
    for s in (-1, 1):                                           # โบ
        L_ = [top, top + [s * .012, .014, .006], top + [s * .030, .013, .012], top + [s * .031, .002, .004], top + [s * .014, .003, .001], top]
        ps.append(white(tube('b', gp(catmull(L_, 7)), .0018, 7, tw())))
        ps.append(white(tube('e', gp(catmull([top, top + [s * .010, .005, -.012], top + [s * .024, -.001, -.030]], 7)), .0017, 7, tw())))
    return _name(join(ps, n), n)


def meshobj(n, P, F, mats):
    me = bpy.data.meshes.new(n)
    me.from_pydata([tuple(p) for p in P], [], [tuple(int(i) for i in f) for f in F])
    o = bpy.data.objects.new(n, me)
    bpy.context.scene.collection.objects.link(o)
    for m in mats:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    me.update()
    mod(o, 'DECIMATE', ratio=.34)
    if not o.data.uv_layers:
        o.data.uv_layers.new(name='UVMap')
    return o


LIST = dict(bleaf=bleaf, parcel=parcel, roaster=roaster, mitt_R2=lambda: oven_mitt('mitt_R2', -1), mitt_L2=lambda: oven_mitt('mitt_L2', 1), pinroll=pinroll, shal=shal, shal_cut=shal_cut, mush=mush, mush_cut=mush_cut, bowl_red=lambda: deep_bowl('bowl_red', .115, .086, '#d63a35'), bowl_pink=lambda: deep_bowl('bowl_pink', .112, .076, '#e87a92'), bowl_teal=lambda: deep_bowl('bowl_teal', .120, .080, '#3f9fa6'),
            bowl_yellow=lambda: deep_bowl('bowl_yellow', .090, .060, '#eab447'), steelbowl=steelbowl, slab=slab, stove=stove, coals=coals, dish=dish,
            saltdish=lambda: heap('saltdish'), pepperdish=lambda: heap('pepperdish', col='#5a4a40', name='pepperheap', top=.012), towel=towel, liner=liner, icedtea=icedtea,
            herbs=herbs, herbs2=lambda: herbs('herbs2', 24, .15, 7, ((.30, .46, .12), (.52, .68, .22))))

if __name__ == '__main__':
    reset()
    dish_tex()
    mush_tex()
    objs = []
    for i, (k, f) in enumerate(LIST.items()):
        o = f()
        o.name = k
        o.location = ((i % 5) * .5, (i // 5) * .5, 0)
        objs.append(o)
    bpy.context.view_layer.update()
    print('TRIS', sorted(((tris([o]), o.name) for o in objs), reverse=True))
    for o in objs:
        o.location = (0, 0, 0)
    export(os.path.join(MODELS, 'ink_props.glb'), objs)
