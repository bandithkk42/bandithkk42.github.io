"""ครัวไม้ชนบทไทย (ฉากลายเส้น) -> assets/models/ink_kitchen.glb
python ink_kitchen.py [spp]     แกนเกม: คนทำอาหารยืนหลังโต๊ะที่ (0,0,0) หันหน้า +z; ผนังหลัง z=-1.5; เตาฟืน/เตาอบดินอยู่ผนังซ้าย (x-)"""
from ink_kit import *

X0, X1, Z0, Z1, HT = -2.4, 2.4, -1.5, 3.3, 2.72
WB = (1.04, 2.04, 1.08, 1.98)       # หน้าต่างหลัง (x0,x1,y0,y1)
WR = (.10, 1.75, .98, 2.06)         # หน้าต่างขวา (z0,z1,..)
DF = (-.55, .65, 0, 2.08)           # ประตูหน้า
WF1, WF2 = (-2.05, -1.05, 1.0, 1.92), (1.15, 2.10, 1.0, 1.92)
STOVE = (-1.96, .80, .06)
OVEN = (-1.74, .80, 1.02)


def wallp(axis, at, u, v, holes=(), m='wall', face=1, uvs=1 / 1.15, step=.16, col='#ffffff'):
    U = sorted({*u, *[h[0] for h in holes], *[h[1] for h in holes]})
    V_ = sorted({*v, *[h[2] for h in holes], *[h[3] for h in holes]})
    fine = lambda q: np.unique(np.concatenate([np.linspace(a, b, max(2, int(math.ceil((b - a) / step)) + 1)) for a, b in zip(q[:-1], q[1:])]))
    U, V_ = fine(U), fine(V_)
    P = [(a, b) for b in V_ for a in U]
    nu = len(U)
    F = []
    for j in range(len(V_) - 1):
        for i in range(nu - 1):
            cu, cv = (U[i] + U[i + 1]) / 2, (V_[j] + V_[j + 1]) / 2
            if any(h[0] < cu < h[1] and h[2] < cv < h[3] for h in holes):
                continue
            q = [j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i]
            F.append(q if (face > 0) == (axis == 'z') else q[::-1])
    P3 = [(a, b, at) for a, b in P] if axis == 'z' else [(at, b, a) for a, b in P]
    return Piece(P3, F, [(a * uvs, b * uvs) for a, b in P], col, m)


def window(axis, at, w, sgn, col='#c9a184', mid=True):
    """กรอบหน้าต่างไม้ (ยื่นเข้าห้องทาง sgn)"""
    u0, u1, v0, v1 = w
    o = []

    def b(u, v, d, c=col):
        d = sorted((at + sgn * d[0], at + sgn * d[1]))
        o.append(box_(u, v, d, col=c) if axis == 'z' else box_(d, v, u, col=c))
    t = .05
    b((u0 - t, u0 + .01), (v0 - t, v1 + t), (-.05, .03))
    b((u1 - .01, u1 + t), (v0 - t, v1 + t), (-.05, .03))
    b((u0 - t - .03, u1 + t + .03), (v1, v1 + t + .01), (-.05, .035))
    b((u0 - t - .04, u1 + t + .04), (v0 - .035, v0), (-.06, .11), H_(col) * 1.1)
    if mid:
        c = (u0 + u1) / 2
        b((c - .014, c + .014), (v0, v1), (-.045, -.015))
        b((u0, u1), ((v0 + v1) / 2 - .012, (v0 + v1) / 2 + .012), (-.042, -.018))
    return o


def arch(P, w, h, r=None, n=14):
    """เส้นโค้งประตูเตา: จากซ้ายล่างขึ้นไปขวาล่าง (u,v)"""
    a = np.linspace(np.pi, 0, n)
    s = h - w / 2 * .8
    return [(-w / 2, 0), *[(math.cos(t) * w / 2, s + math.sin(t) * w / 2 * .8) for t in a], (w / 2, 0)]


def oven():
    """เตาอบดินก่ออิฐ ปากหัน +x"""
    x0, x1, y0, z0, z1 = X0, OVEN[0], .80, .60, 1.44
    zc = (z0 + z1) / 2
    o = []
    # เปลือกโค้ง
    n = 18
    sec = [(z0, y0), (z0, y0 + .36)] + [(zc - math.cos(t) * (z1 - z0) / 2, y0 + .36 + math.sin(t) * .36) for t in np.linspace(0, np.pi, n)][1:-1] + [(z1, y0 + .36), (z1, y0)]
    sec = np.array(sec)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(sec, axis=0).T))]
    P = np.stack([np.c_[np.full(len(sec), x), sec[:, 1], sec[:, 0]] for x in np.linspace(x0, x1, 7)])
    U = np.stack([np.c_[L * 1.5, np.full(len(sec), x * 1.5)] for x in np.linspace(x0, x1, 7)])
    o.append(grid(P, uv=U, m='brick'))
    # หน้าเตา: ระหว่างเส้นโค้งนอกกับปาก
    A = np.array(arch(None, .44, .33))
    A = np.c_[A[:, 0] + zc, A[:, 1] + y0]
    k = np.linspace(0, 1, len(A))
    O = np.stack([np.interp(k, L / L[-1], sec[:, i]) for i in (0, 1)], -1)
    R = np.stack([A * (1 - t) + O * t for t in np.linspace(0, 1, 5)])
    P = np.stack([np.full(R.shape[:2], x1), R[..., 1], R[..., 0]], -1)
    o.append(grid(P[::-1], uv=np.stack([R[..., 0] * 1.5, R[..., 1] * 1.5], -1)[::-1], m='brick'))
    # ขอบอิฐปากเตา
    for i in range(len(A) - 1):
        a, b = A[i], A[i + 1]
        if np.hypot(*(b - a)) < .02:
            continue
        for q in np.linspace(0, 1, 1 + max(1, int(np.hypot(*(b - a)) / .075)))[:-1]:
            c = a + (b - a) * (q + .5 / max(1, int(np.hypot(*(b - a)) / .075)))
            d = c - np.array([zc, y0 + .12])
            d /= np.hypot(*d) + 1e-6
            an = math.atan2(d[0], d[1])
            o += move([box_((-.012, .020), (-.002, .085), (-.030, .030), m='brick', col=pick(['#ffe9dc', '#e8c8b8', '#ffffff']), uvs=2.)], x1, c[1], c[0], 0, R=rx(an))
    # ข้างในมืด เขม่า
    D = .56
    P = np.stack([np.c_[np.full(len(A), x), A[:, 1], A[:, 0]] for x in np.linspace(x1, x1 - D, 5)])
    U = np.stack([np.c_[k * 2, np.full(len(A), x * 1.5)] for x in np.linspace(x1, x1 - D, 5)])
    o.append(grid(P, uv=U, m='brick', col='#8a6a58'))
    P = np.stack([np.c_[np.full(len(A), x1 - D), y0 + (A[:, 1] - y0) * t, zc + (A[:, 0] - zc) * t] for t in (1, .5, 0)])
    o.append(grid(P, uv=P[..., 1:] * 1.5, m='brick', col='#6a4a3c'))
    o.append(box_((x1 - D, x1 + .02), (y0 - .02, y0 + .004), (zc - .22, zc + .22), m='brick', col='#a88874', faces='Yx', sub=.1, uvs=1.5))
    # ปล่อง
    o.append(box_((X0, X0 + .34), (1.40, HT), (zc - .17, zc + .17), m='brick', uvs=1.5))
    return o


def stove_counter():
    o = [box_((X0, -1.62), (0, .735), (-.70, 1.52), m='brick', uvs=1.5, faces='XzZ', sub=.12)]
    o.append(box_((X0, -1.585), (.735, .80), (-.72, 1.54), m='clay', col='#d9b39a', uvs=1.4, sub=.10))
    x, y, z = STOVE
    # เตาถ่านดินฝังหน้าเคาน์เตอร์
    o += move([lathe_([(.185, -.01), (.195, .030), (.180, .052), (.150, .056), (.140, .030), (.135, -.06), (0, -.07)], 30, (3, 1), m='clay', col='#e09a78')], x, y, z)
    for i in range(3):
        a = i * 2.094 + .5
        o += move([box_((-.022, .022), (.040, .078), (.118, .178), m='clay', col='#c98464')], x, y, z, a)
    for i in range(34):                                   # ถ่าน
        a, r = rnd(0, 6.28), .115 * math.sqrt(rnd())
        o += move([box_((-.020, .020), (-.014, .014), (-.026, .026), m='flat', col=pick(['#2b2020', '#3a2826', '#4a2a22', '#1d1616']))], x + math.sin(a) * r, y - .035 + rnd(0, .016), z + math.cos(a) * r, rnd(0, 6), R=rx(rnd(-.5, .5)))
    return o


def crockery():
    """แจกันใส่ทัพพี ตะหลิว"""
    o = claypot(.055, .13, False, '#c7d3d8')
    for i in range(6):
        a, t = i * 1.05, rnd(.10, .22)
        c = pick(['#b98a58', '#8a5a34', '#c6ccd1', '#d0a56c'])
        d = np.array([math.sin(a), 0, math.cos(a)])
        e = d * .055 + np.array([0, .13 + t, 0])
        o.append(tube_([d * .01 + np.array([0, .03, 0]), e], .0055, 6, col=c))
        o += move([lathe_([(0, -.02), (.020, -.008), (.024, .016), (.012, .036), (0, .040)], 9, col=c)], *e, a, (1, 1.2, .35))
    return o


def mortar():
    o = [lathe_([(0, 0), (.060, 0), (.052, .03), (.078, .11), (.088, .15), (.076, .152), (.060, .10), (0, .06)], 22, (2, 1), m='clay', col='#b9b2ac')]
    o.append(tube_([(.0, .08, 0), (.05, .20, .02), (.075, .27, .03)], [.022, .016, .020], 9, m='plank', col='#e6c49a'))
    return o


def eggs(n=9):
    o = basket(.07, .10, .06)
    return o + heap(lambda: roundveg(.021, pick(['#ead0b0', '#dcb995', '#f2e4d2'])), n, .13, .13, .02, 2, .03)


def build_kitchen():
    s = G()
    # ---------------- เปลือกห้อง
    s.put(wallp('z', Z0, (X0, X1), (0, HT), [WB], face=1))
    s.put(wallp('x', X1, (Z0, Z1), (0, HT), [WR], face=-1))
    s.put(wallp('x', X0, (Z0, Z1), (0, HT), [], face=1))
    s.put(wallp('z', Z1, (X0, X1), (0, HT), [DF, WF1, WF2], face=-1))
    fl = wallp('z', 0, (X0, X1), (Z0, Z1), [], 'floor', 1, 1 / 1.25, .14)
    fl.P = np.c_[fl.P[:, 0], np.zeros(len(fl.P)), fl.P[:, 1]]
    fl.F = fl.F[:, ::-1]
    s.put(fl)
    ce = wallp('z', 0, (X0, X1), (Z0, Z1), [], 'wall', 1, 1 / 1.4, .30, '#8a7266')
    ce.P = np.c_[ce.P[:, 0], np.full(len(ce.P), HT), ce.P[:, 1]]
    s.put(ce)
    beam = '#c79c80'
    for z in (Z0 + .07, -.35, 1.0, 2.2, Z1 - .07):
        s.put(box_((X0, X1), (HT - .16, HT - .02), (z - .06, z + .06), col=beam))
    for x in (X0 + .06, -.70, .95, X1 - .06):
        s.put(box_((x - .055, x + .055), (0, HT), (Z0, Z0 + .07), col=beam))
    for z in (Z0 + .06, 1.95, Z1 - .06):
        s.put(box_((X1 - .07, X1), (0, HT), (z - .055, z + .055), col=beam)).put(box_((X0, X0 + .07), (0, HT), (z - .055, z + .055), col=beam))
    for x in (X0 + .06, DF[0] - .07, DF[1] + .07, X1 - .06):
        s.put(box_((x - .055, x + .055), (0, HT), (Z1 - .07, Z1), col=beam))
    s.put(box_((DF[0] - .12, DF[1] + .12), (DF[3], DF[3] + .12), (Z1 - .08, Z1), col=beam))
    s.put(box_((X0, X1), (.0, .12), (Z0, Z0 + .03), col=H_(beam) * .7)).put(box_((X1 - .03, X1), (0, .12), (Z0, Z1), col=H_(beam) * .7))
    s.put(window('z', Z0, WB, 1)).put(window('x', X1, WR, -1)).put(window('z', Z1, WF1, -1)).put(window('z', Z1, WF2, -1))
    # ม่านลายตาราง
    zc = Z0 + .06
    s.put(tube_([(WB[0] - .12, WB[3] + .07, zc), (WB[1] + .12, WB[3] + .07, zc)], .009, 7, col='#3a2418'))
    s.put(hang_cloth(.50, .98, folds=5, tie=(.62, -1, .42), amp=.020), WB[0] + .17, WB[3] + .065, zc)
    s.put(hang_cloth(.50, .98, folds=5, tie=(.62, 1, .42), amp=.020), WB[1] - .17, WB[3] + .065, zc)
    s.put(hang_cloth(1.16, .20, folds=11, amp=.014), (WB[0] + WB[1]) / 2, WB[3] + .075, zc + .02)
    xc = X1 - .06
    s.put(tube_([(xc, WR[3] + .07, WR[0] - .14), (xc, WR[3] + .07, WR[1] + .14)], .009, 7, col='#3a2418'))
    s.put(hang_cloth(.72, 1.18, folds=6, tie=(.60, -1, .40), amp=.022), xc, WR[3] + .065, WR[1] - .20, -math.pi / 2)
    s.put(hang_cloth(.72, 1.18, folds=6, tie=(.60, 1, .40), amp=.022), xc, WR[3] + .065, WR[0] + .20, -math.pi / 2)
    s.put(hang_cloth(1.86, .22, folds=15, amp=.014), xc - .02, WR[3] + .075, (WR[0] + WR[1]) / 2, -math.pi / 2)
    # ---------------- ผนังหลัง: ตู้ + ชั้น
    ct = .92
    s.put(cabinet(-1.58, .92, ct, Z0, -1.04, 5))
    s.put(hang_cloth(.62, .30, folds=2, amp=.006, tip=True), -.98, ct + .004, -1.008).put(hang_cloth(.62, .30, folds=2, amp=.006, tip=True), .36, ct + .004, -1.008)
    s.put(box_((-1.29, -.67), (ct, ct + .004), (-1.36, -1.012), m='gingham', uvs=2.2, sub=.1)).put(box_((.05, .67), (ct, ct + .004), (-1.36, -1.012), m='gingham', uvs=2.2, sub=.1))
    lb = lambda: int(RNG.integers(0, 16))
    FILL = ['#b8743a', '#8f2f22', '#d9b26a', '#5c7a3a', '#e9dcc2', '#7a4a2a', '#c9552f', '#a99a7a', '#d6c58a', '#6a2a2a']
    LID = ['#8a2f2a', '#c9a24a', '#3f5f4a', '#5a3a28', '#b9b4ac', '#a83a3a', '#2f4a6a']
    BT = [('#3a1a10', '#c9302c'), ('#2f4a24', '#d9a93a'), ('#7a3a14', '#e9e2d2'), ('#a8621e', '#c9302c'), ('#1f1a18', '#d9b23a'), ('#8f1f18', '#3f6a3a')]

    def rowfill(x0, x1, y, z, seq):
        x = x0
        i = 0
        while x < x1:
            k = seq[i % len(seq)]
            i += 1
            if k == 'j':
                h, r = rnd(.12, .17), rnd(.040, .052)
                p, w = jar(h, r, pick(FILL), pick(LID), lb()), r
            elif k == 'J':
                h, r = rnd(.18, .22), rnd(.055, .066)
                p, w = jar(h, r, pick(FILL), pick(LID), lb()), r
            elif k == 'b':
                h, r = rnd(.21, .27), rnd(.028, .036)
                c = pick(BT)
                p, w = bottle(h, r, *c, lb()), r
            elif k == 'c':
                r = rnd(.075, .10)
                p, w = claypot(r, r * 1.35, True, pick(['#ffffff', '#d9b49a', '#c99a80'])), r * 1.12
            elif k == 'B':
                r = rnd(.085, .11)
                p, w = basket(r * .72, r, rnd(.11, .16), rnd() < .5), r
            elif k == 'p':
                p, w = leafpot(16, .15, .10, .042, r=.042), .07
            elif k == 'u':
                p, w = crockery(), .07
            elif k == 's':
                r = rnd(.075, .095)
                c = pick(['#c9404a', '#4f9aa8', '#e2b04a', '#d97a9a', '#7fae7a'])
                p, w = bowl(r, .055, c) + move(bowl(r * .96, .053, c), 0, .022, 0) + move(bowl(r * .92, .052, pick(['#c9404a', '#4f9aa8', '#efe7da'])), 0, .044, 0), r
            else:
                p, w = [], .05
            if x + 2 * w > x1:
                break
            s.put(p, x + w, y, z + rnd(-.02, .02), rnd(-.25, .25))
            x += 2 * w + rnd(.008, .026)

    y1, y2 = 1.36, 1.78
    s.put(shelf(-1.62, .88, y1, Z0, Z0 + .25)).put(shelf(-1.62, .88, y2, Z0, Z0 + .25))
    rowfill(-1.58, -.72, y1, Z0 + .13, 'jjJbbjcjbjJ')
    rowfill(-.66, .84, y1, Z0 + .13, 'bJjbjBjjbbJjcj')
    rowfill(-1.58, -.72, y2, Z0 + .13, 'cBJsJcjB')
    rowfill(-.66, .84, y2, Z0 + .13, 'BcJjsBcbJ')
    for x in (-1.2, -.30, .45):
        s.put(kradong(rnd(.16, .20)), x, 2.24, Z0 + .03)
    # ของบนตู้
    s.put(basket(.12, .155, .13), -1.42, ct, -1.30).put(heap(lambda: roundveg(.028, pick(['#eadfce', '#e2d3bf', '#d9b8b0'])), 12, .20, .20, .06, 2, .035), -1.42, ct, -1.30)
    s.put(claypot(.115, .16), -1.10, ct, -1.32).put(jar(.17, .05, '#c9552f', '#8a2f2a', 0), -.90, ct, -1.36).put(jar(.14, .046, '#d6c58a', '#3f5f4a', 7), -.80, ct, -1.26).put(bottle(.27, .035, '#3a1a10', '#c9302c', 5), -.68, ct, -1.36).put(bottle(.25, .033, '#a8621e', '#d9a93a', 4), -.59, ct, -1.30)
    s.put(mortar(), -.36, ct, -1.28).put(crockery(), -.15, ct, -1.36)
    s.put(basket(.13, .17, .10), .12, ct, -1.26).put(heap(lambda: tomato(.030, pick(['#d8372b', '#e2553a', '#c42a24'])), 14, .22, .22, .045, 2, .040), .12, ct, -1.26)
    s.put(bowl(.10, .075, '#c9404a'), .40, ct, -1.24).put(bunch(16, .20), .36, ct + .06, -1.24, .5).put(jar(.15, .05, '#e9dcc2', '#b9b4ac', 14), .55, ct, -1.36).put(eggs(), .72, ct, -1.24)
    # ราวแขวนใต้ชั้น
    s.put(tube_([(-1.55, y1 - .055, Z0 + .20), (.82, y1 - .055, Z0 + .20)], .007, 6, col='#2e2622'))
    for i, x in enumerate(np.linspace(-1.45, .72, 13)):
        q = [lambda: ladle(0, .26), lambda: ladle(1, .27, '#b9c0c6'), lambda: garlics(7, .22), lambda: ladle(2, .27), lambda: chilies(26, .24), lambda: ladle(3, .24), lambda: pan(.075, '#4a4442', .08)][i % 7]
        s.put(q(), x + rnd(-.02, .02), y1 - .06, Z0 + .205, rnd(-.2, .2))
    # ห้อยจากคาน
    for x, y, z, k in ((-1.98, 2.02, -1.20, 0), (-1.82, 1.95, -1.26, 1), (.99, 2.12, -1.24, 0), (.90, 2.02, -1.30, 2), (-2.12, 2.1, -1.0, 2), (2.18, 1.98, -1.22, 0), (2.26, 1.90, -1.0, 1)):
        s.put(tube_([(0, 0, 0), (0, HT - y, 0)], .003, 4, col='#b89a68'), x, y, z)
        s.put([chilies(60, .44), garlics(14, .42), chilies(44, .34)][k], x, y, z, rnd(0, 3))
    # ใต้หน้าต่างหลัง
    s.put(stool(.19, .50), 1.32, 0, -1.18).put(claypot(.13, .18), 1.32, .50, -1.18).put(bigjar(.22, .52), 1.84, 0, -1.16).put(leafpot(24, .20, .16, .05, r=.05, flower=['#e84b56', '#f58fb0']), 1.26, WB[2], Z0 + .07).put(leafpot(20, .16, .13, .045, r=.045), 1.74, WB[2], Z0 + .07)
    # ---------------- ผนังซ้าย: เตา
    s.extend(stove_counter()), s.extend(oven())
    s.put(shelf(-.66, .44, 1.42, 0, .20), X0, 0, 0, 0)
    s = G([p for p in s])                                   # (ชั้นซ้ายทำใหม่ด้านล่างตามแกน z)
    return s


def left_side(s):
    a = math.pi / 2
    s.put(shelf(-.44, .66, 1.44, 0, .22), X0, 0, 0, a)
    for i, z in enumerate((-.56, -.44, -.32, -.20, -.06, .10, .24, .36)):
        k = 'jbjcbJjb'[i]
        p = dict(j=jar(.14, .046, pick(['#e9dcc2', '#8f2f22', '#d9b26a']), '#8a2f2a', i), b=bottle(.24, .032, '#3a1a10', '#d9a93a', 4 + i % 2), c=claypot(.075, .10), J=jar(.19, .056, '#5c7a3a', '#5a3a28', 12))[k]
        s.put(p, X0 + .11, 1.44, z, a + rnd(-.2, .2))
    s.put(tube_([(X0 + .16, 1.385, -.60), (X0 + .16, 1.385, .40)], .007, 6, col='#2e2622'))
    for i, z in enumerate(np.linspace(-.54, .34, 6)):
        s.put([pan(.10, '#37322f', .10), ladle(0, .27), ladle(1, .28, '#aab2b8'), pan(.085, '#5a5250', .09), ladle(2, .27), garlics(8, .24)][i], X0 + .165, 1.38, z, a)
    s.put(firewood(22, .42), X0 + .30, 0, 1.92, a).put(kradong(.20), X0 + .02, 2.10, -.55, a).put(kradong(.17), X0 + .02, 2.14, 0.0, a)
    s.put(basket(.13, .16, .22, uv=(3, 1.2)), X0 + .26, .80, -.50).put(claypot(.095, .14, True, '#e2b8a0'), X0 + .20, .80, .36)
    s.put(bigjar(.24, .58, '#7a4e34'), X0 + .34, 0, 2.55)
    # ---------------- ผนังขวา: ม้ายาวใส่ผัก
    s.put(box_((1.93, X1), (.50, .54), (-.42, 2.42), col='#d9b594'))
    for z in (-.34, 1.0, 2.34):
        s.put(box_((1.97, 2.03), (0, .50), (z - .03, z + .03), col='#a8806a'))
    s.put(box_((1.95, X1 - .02), (.14, .165), (-.38, 2.38), col='#b98f74'))
    s.put(basket(.15, .20, .14), 2.16, .54, -.16).put(heap(lambda: roundveg(.034, pick(['#c9a06a', '#b98a55'])), 12, .26, .26, .08, 2, .045), 2.16, .54, -.16)
    s.put(cabbage(.10), 2.10, .54, .26).put(cabbage(.09), 2.26, .54, .40).put(cabbage(.085), 2.05, .54, .47)
    s.put(basket(.17, .22, .13, True), 2.15, .54, .86).put(heap(lambda: longveg(.17, .017), 14, .22, .30, .08, 2, .035, False), 2.15, .54, .86)
    s.put(pumpkin(.13), 2.16, .54, 1.30).put(pumpkin(.10, '#7a9a4a'), 2.06, .54, 1.54).put(basket(.14, .18, .16), 2.16, .54, 1.88).put(heap(lambda: tomato(.032), 12, .22, .22, .09, 2, .042), 2.16, .54, 1.88)
    s.put(bunch(20, .30), 2.06, .55, 2.20, 1.4)
    s.put(basket(.16, .20, .24), 2.18, .165, .20).put(claypot(.13, .19), 2.18, .165, .72).put(basket(.17, .20, .20), 2.18, .165, 1.30).put(bigjar(.15, .30), 2.18, .165, 1.95)
    s.put(leafpot(26, .22, .17, .055, r=.055, flower=['#f7c948', '#ef7f3a']), X1 - .06, WR[2], .42).put(leafpot(22, .18, .15, .05, r=.05), X1 - .06, WR[2], .92).put(leafpot(24, .20, .16, .05, r=.052, flower=['#e84b56']), X1 - .06, WR[2], 1.46)
    for z in (-.75, -1.12):
        s.put(kradong(.17), X1 - .02, 1.75 if z > -1 else 2.05, z, -a)
    s.put(hang_cloth(.40, .60, 'thaicloth', 1.6, 3, .012), X1 - .05, 1.62, -.62, -a)
    # ---------------- ผนังหน้า (เห็นตอนมุมมองบุคคลที่หนึ่ง)
    p = G()
    p.put(cabinet(-.80, .80, .74, 0, .42, 3))
    p.put(basket(.14, .19, .15), -.55, .74, .22).put(heap(lambda: roundveg(.030, pick(['#a8456a', '#8f3a5a', '#c99aa0'])), 12, .24, .24, .08, 2, .04), -.55, .74, .22).put(claypot(.12, .17), -.18, .74, .20).put(jar(.20, .06, '#d9b26a', '#5a3a28', 10), .06, .74, .16).put(jar(.17, .052, '#8f2f22', '#8a2f2a', 0), .19, .74, .22).put(basket(.12, .15, .18, True), .45, .74, .22).put(bunch(14, .22), .38, .92, .22, .3)
    p.put(hang_cloth(.70, .28, folds=2, amp=.006, tip=True), .0, .744, .428)
    s.put(p, -1.50, 0, Z1, math.pi)
    s.put(bigjar(.26, .62), 1.16, 0, 2.96).put(bigjar(.20, .46, '#6a4630'), 1.62, 0, 3.02).put(stool(.17, .44), 2.02, 0, 2.92).put(basket(.15, .20, .18), 2.02, .44, 2.92).put(heap(lambda: longveg(.10, .008, '#c93226', '#4a8a36', .3), 26, .26, .24, .12, 2, .02), 2.02, .44, 2.92)
    s.put(leafpot(40, .42, .30, .09, r=.10), .98, 0, 3.12).put(leafpot(40, .36, .28, .085, r=.10, flower=['#e84b56', '#f7c948']), -.82, 0, 2.62)
    s.put(hang_cloth(.52, .72, 'thaicloth', 1.4, 3, .014), -1.5, 2.10, Z1 - .05, math.pi)
    for x in (-.98, 1.02):
        s.put(chilies(44, .36), x, 1.9, Z1 - .10)
    s.put(kradong(.19), 1.62, 2.24, Z1 - .02, math.pi).put(lamp(), .02, HT, .95).put(lamp(), -.9, HT, 2.3)
    # ชานบ้านนอกประตู
    s.put(box_((-1.6, 1.8), (-.06, -.01), (Z1, Z1 + 1.5), m='floor', uvs=.8, sub=.3)).put(box_((-1.6, 1.8), (.74, .80), (Z1 + 1.4, Z1 + 1.46), col='#c79c80'))
    for x in np.linspace(-1.5, 1.7, 17):
        s.put(box_((x - .02, x + .02), (0, .74), (Z1 + 1.41, Z1 + 1.45), col='#b98f74'))
    s.put(leafpot(40, .40, .30, .09, r=.11, flower=['#f58fb0', '#fff4e4']), 1.25, 0, Z1 + 1.1).put(leafpot(40, .40, .30, .09, r=.11, flower=['#e84b56']), -1.1, 0, Z1 + 1.1)
    return s


TABLE = (-.95, .95, .20, 1.10, .84)


def table():
    """โต๊ะไม้หนาหน้าคนทำอาหาร (ผิวบนภาพเดียวทั้งผืน ละเอียดสำหรับถ่ายใกล้)"""
    x0, x1, z0, z1, y = TABLE
    nx, nz = 38, 20
    X, Z = np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1)
    P = np.stack([np.stack([X, np.full(nx + 1, y), np.full(nx + 1, z)], -1) for z in Z])
    U = np.stack([np.stack([(X - x0) / (x1 - x0), np.full(nx + 1, 1 - (z - z0) / (z1 - z0))], -1) for z in Z])
    top = grid(P, uv=U, m='table')
    top.F = top.F[:, ::-1]
    c = '#e6b894'
    o = [top]
    e = np.linspace(z0, z1, 6)
    for i in range(5):                                      # ปลายแผ่นไม้ + ขอบหน้า
        o.append(box_((x0, x1), (y - .055, y - .0006), (e[i] + .002, e[i + 1] - .002), col=c, faces='xXyzZ', uvs=1.6))
    o += [box_((x0 + .07, x1 - .07), (y - .15, y - .055), (z0 + .07, z0 + .10), col=H_(c) * .8), box_((x0 + .07, x1 - .07), (y - .15, y - .055), (z1 - .10, z1 - .07), col=H_(c) * .8)]
    for x in (x0 + .06, x1 - .15):
        for z in (z0 + .06, z1 - .15):
            o.append(box_((x, x + .09), (0, y - .055), (z, z + .09), col=H_(c) * .85))
        o.append(box_((x + .03, x + .06), (.16, .22), (z0 + .1, z1 - .1), col=H_(c) * .75))
    return o


def backdrop(r=6.5, c=(0, .9), y=(-1.6, 3.9), rep=2):
    a = np.linspace(0, 2 * np.pi, 73)
    P = np.stack([np.stack([c[0] + np.sin(a) * r, np.full(73, h), c[1] + np.cos(a) * r], -1) for h in y])
    U = np.stack([np.stack([a / (2 * np.pi) * rep, np.full(73, v)], -1) for v in (0, 1)])
    p = grid(P, uv=U, m='garden', line=0, rid=(.5, .5))
    p.F = p.F[:, ::-1]
    return p


if __name__ == '__main__':
    t0 = time.time()
    spp = int(sys.argv[1]) if len(sys.argv) > 1 else 48
    reset()
    s = left_side(build_kitchen())
    s.put(table())
    o = build(s, 'kitchen')
    print('ปั้นครัว', len(s), 'ชิ้น', sum(len(x.data.polygons) for x in o), 'สามเหลี่ยม', round(time.time() - t0, 1), 's', flush=True)
    K.world('#cfe6ff', 2.2)
    K.light('AREA', 'win_r', (X1 - .02, 1.52, .92), 95, '#ffe9cc', 1.65, 1.08, (0, .8, .8))
    K.light('AREA', 'win_b', (1.54, 1.53, Z0 + .03), 26, '#e6f2ff', 1.0, .9, (1.2, .8, 1.5))
    K.light('AREA', 'door', (.05, 1.05, Z1 - .03), 55, '#fff0da', 1.2, 2.0, (0, .9, 0))
    K.light('AREA', 'fill', (0, 2.45, .9), 34, '#ffdcb4', 3.4, 2.6, (0, 0, .9))
    K.light('AREA', 'face', (0, 1.7, 2.6), 26, '#ffe6c8', 1.8, 1.0, (-.2, 1.2, -1.5))
    K.light('POINT', 'fire', (OVEN[0] - .30, .96, OVEN[2]), 5.5, '#ff8a3a', .07)
    K.light('POINT', 'coal', (STOVE[0], .90, STOVE[2]), .8, '#ff7a30', .06)
    bake_vertex(o, spp)
    g = build([backdrop()], 'sky')
    strip_images()
    export(os.path.join(MODELS, 'ink_kitchen.glb'), [*o, *g])
    print('เสร็จ', round(time.time() - t0, 1), 's')
