"""ห้องครัว + มุมกินข้าว -> assets/models/kitchen.glb
python kitchen.py            ปั้น + export
python kitchen.py --view DIR ดูภาพตัวอย่าง
python kitchen.py --bake day|night [spp]   อบแสง + ถ่ายแสงรอบฉาก"""
from setkit import *

TOP = .74          # หน้าไอส์แลนด์
CT = .78           # เคาน์เตอร์หลัง
BZ = -1.55         # ผนังหลัง
CREAM, TEAL, RED = '#fbf1de', '#4f8f8a', '#d8453e'


def M():
    """วัสดุทั้งหมดของฉาก"""
    c, h = T.planks('floor', 1024, 8, 2, ('#d3a26b', '#b07a45'), '#6b4526', .15, .8, 4)
    floor = T.pbr('floor', c, h, .42, 1.6, .15)
    c, h = T.planks('beam', 512, 3, 1, ('#b98352', '#94623a'), '#6b4526', .12, 1.2, 9)
    beam = T.pbr('beam', c, h, .6, 2.)
    c, h = T.butcher(1024)
    top = T.pbr('islandtop', c, h, .36, 1.4, .25)
    c, h, m = T.tiles(1024, 8)
    tile = T.pbr('tile', c, h, .16, 2.2, .5)
    c, h = T.plaster(512)
    wall = T.pbr('wallp', c, h, .92, 1.2)
    marble = T.pbr('marble', T.marble(768), None, .16, coat=.4)
    return dict(floor=floor, beam=beam, top=top, tile=tile, wall=wall, marble=marble,
                teal=mat('teal', TEAL, .42, coat=.15), cream=mat('cream', CREAM, .5, coat=.1), white=mat('whitep', '#fffaf0', .45), red=mat('redp', RED, .22, coat=.7),
                brass=mat('brass', '#d9a94a', .28, 1.), chrome=mat('chrome', '#e8ecef', .14, 1.), steel=mat('steelb', '#c9ced2', .30, .9), black=mat('blackg', '#1d1f24', .10, coat=.8), iron=mat('iron', '#2b2c30', .5, .5),
                dark=mat('darkin', '#3a3634', .7), fin=mat('fridgein', '#f4f8f8', .5), cloth=mat('cloth', '#ffffff', .92, tex=np_image('cloth_c', T.check(512, 8), True)),
                clothg=mat('clothg', '#ffffff', .92, tex=np_image('clothg_c', T.check(512, 8, TEAL), True)), curtain=mat('curtain', '#fff6e4', .95), curtr=mat('curtr', '#ffffff', .95, tex=np_image('curtr_c', T.check(256, 4, '#e0605a', '#fff6e6'), True)),
                rug=mat('rug', '#ffffff', .98, tex=np_image('rug_c', T.stripes(512, 5, '#cf5148', '#fbecd2'), True)), rug2=mat('rug2', '#6aa39c', .98), rug3=mat('rug3', '#f7e8cc', .98),
                wood=mat('woodp', '#b9773f', .5, coat=.1), woodd=mat('woodpd', '#8a5230', .5, coat=.1), bulb=mat('bulb', '#fff2d0', .5, emit='#ffd48a', emit_strength=6.), cer=mat('ceram', '#fbf7ee', .2, coat=.5))


def build():
    m = M()
    A, S, F, C, D = [], [], [], [], {}
    # ------------------------------------------------ เปลือกห้อง (ไม่บังแสงหลัก)
    X0, X1, Z1, H = -2.6, 2.6, 4.6, 2.55
    fl = quad((X0, 0, Z1), (X1, 0, Z1), (X1, 0, BZ), (X0, 0, BZ), m['floor'], 14, 16)
    wuv(fl, 1 / 1.25, True)
    S.append(fl)
    ce = quad((X0, H, BZ), (X1, H, BZ), (X1, H, Z1), (X0, H, Z1), m['wall'], 4, 4)
    wuv(ce, .6)
    S.append(ce)
    WB = (-1.20, .10, 1.02, 1.90)     # หน้าต่างหลัง
    WR = (.25, 1.65, .92, 2.02)       # หน้าต่างขวา (z0,z1,y0,y1)
    WF = (-1.05, 1.05, .86, 2.06)     # หน้าต่างหน้า
    DL = (.55, 1.45, 0, 1.92)         # ประตูซ้าย
    S.append(wall_panel('z', BZ, (X0, X1), (1.62, H), m['wall'], [(WB[0], WB[1], 1.62, WB[3])], .6))
    S.append(wall_panel('z', BZ, (X0, X1), (0, 1.62), m['tile'], [(WB[0], WB[1], WB[2], 1.62)], 1 / .72))
    S.append(wall_panel('x', X1, (BZ, Z1), (.86, H), m['wall'], [WR], .6, -1))
    S.append(wall_panel('x', X0, (BZ, Z1), (.86, H), m['wall'], [(DL[0], DL[1], .86, DL[3])], .6, 1))
    S.append(wall_panel('z', Z1, (X0, X1), (.86, H), m['wall'], [(WF[0], WF[1], .8601, WF[3])], .6, -1))
    # ผนังครึ่งล่างไม้ตีร่อง
    dk = mat('tealdk', '#2f5f5b', .8)
    S.append(wall_panel('x', X1, (BZ, Z1), (0, .86), dk, (), 1, -1))
    S.append(wall_panel('x', X0, (BZ, Z1), (0, .86), dk, [(DL[0], DL[1], 0, .86)], 1, 1))
    S.append(wall_panel('z', Z1, (X0, X1), (0, .86), dk, (), 1, -1))

    def wains(axis, at, a, face, skip=()):
        n = int(round((a[1] - a[0]) / .16))
        for i in range(n):
            u0, u1 = a[0] + (a[1] - a[0]) * i / n, a[0] + (a[1] - a[0]) * (i + 1) / n
            if any(s[0] - .02 < (u0 + u1) / 2 < s[1] + .02 for s in skip):
                continue
            d = sorted((at, at + face * .016))
            S.append(B((u0 + .001, u1 - .001), (.08, .84), d, m['teal'], .006, 1) if axis == 'z' else B(d, (.08, .84), (u0 + .001, u1 - .001), m['teal'], .006, 1))
        segs = [a] if not skip else [(a[0], skip[0][0]), (skip[0][1], a[1])]
        for s in segs:
            for y0, y1, t in ((0, .10, .024), (.83, .872, .034)):
                d = sorted((at, at + face * t))
                S.append(B(s, (y0, y1), d, m['white'], .008) if axis == 'z' else B(d, (y0, y1), s, m['white'], .008))
    wains('x', X1, (BZ, Z1), -1)
    wains('x', X0, (BZ, Z1), 1, [(DL[0] - .07, DL[1] + .07)])
    wains('z', Z1, (X0, X1), -1)
    # คิ้วบน + คานไม้
    for a, b in (((X0, X1), (BZ, BZ + .05)), ((X0, X1), (Z1 - .05, Z1))):
        S.append(B(a, (H - .07, H), b, m['white'], .015))
    for a in ((X0, X0 + .05), (X1 - .05, X1)):
        S.append(B(a, (H - .07, H), (BZ, Z1), m['white'], .015))
    for z in (-.55, .95, 2.45, 3.9):
        S.append(B((X0, X1), (H - .15, H - .001), (z - .07, z + .07), m['beam'], .012, 2, 1.2))

    # ------------------------------------------------ หน้าต่าง
    def window(axis, at, u, v, face, nx, ny):
        def bb(a, b, d0, d1, mm=m['white'], bev=.008):
            d = sorted((at + face * d0, at + face * d1))
            return B(a, b, d, mm, bev) if axis == 'z' else B(d, b, a, mm, bev)
        for a, b in (((u[0] - .07, u[1] + .07), (v[1], v[1] + .075)), ((u[0] - .07, u[0]), (v[0], v[1])), ((u[1], u[1] + .07), (v[0], v[1]))):
            F.append(bb(a, b, -.10, .026))
        F.append(bb((u[0] - .10, u[1] + .10), (v[0] - .035, v[0]), -.10, .10, bev=.012))
        for i in range(nx + 1):
            c = u[0] + (u[1] - u[0]) * i / nx
            w = .022 if 0 < i < nx else .034
            F.append(bb((c - w / 2, c + w / 2), v, -.075, -.045, bev=.005))
        for j in range(ny + 1):
            c = v[0] + (v[1] - v[0]) * j / ny
            w = .022 if 0 < j < ny else .034
            F.append(bb(u, (c - w / 2, c + w / 2), -.073, -.047, bev=.005))
    window('z', BZ, WB[:2], WB[2:], 1, 3, 2)
    window('x', X1, WR[:2], WR[2:], -1, 3, 2)
    window('z', Z1, WF[:2], WF[2:], -1, 4, 2)
    # ผ้าม่าน + ราว
    F.append(curtain(WB[0] - .06, WB[1] + .06, 1.70, 1.985, BZ + .05, 'z', m['curtr'], 13, .012, uvs=5))
    C.append(tubeg([(WB[0] - .12, 1.985, BZ + .05), (WB[1] + .12, 1.985, BZ + .05)], .009, m['brass']))
    for s, (a, b) in ((-1, (WF[0] - .16, WF[0] + .52)), (1, (WF[1] - .52, WF[1] + .16))):
        F.append(curtain(a, b, .30, 2.20, Z1 - .09, 'z', m['curtain'], 7, .022, tie=(1.02, s, .46)))
        C.append(tubeg([(a + (b - a) * (.27 if s < 0 else .73) + .10 * math.cos(q), 1.02 + .012 * math.sin(q * 2), Z1 - .09 + .055 * math.sin(q)) for q in np.linspace(0, math.tau, 26)], .009, m['red'], 8, caps=False))
    C.append(tubeg([(WF[0] - .24, 2.20, Z1 - .09), (WF[1] + .24, 2.20, Z1 - .09)], .012, m['brass']))
    for s, (a, b) in ((-1, (WR[0] - .14, WR[0] + .34)), (1, (WR[1] - .34, WR[1] + .14))):
        F.append(curtain(a, b, .40, 2.14, X1 - .09, 'x', m['curtain'], 6, .020, tie=(1.0, s, .45)))
    C.append(tubeg([(X1 - .09, 2.14, WR[0] - .20), (X1 - .09, 2.14, WR[1] + .20)], .012, m['brass']))

    # ------------------------------------------------ ไอส์แลนด์
    ix, iz = (-1.18, 1.18), (.30, .92)
    A.append(B(ix, (.10, TOP - .05), iz, m['teal'], .01))
    A.append(B((ix[0] + .05, ix[1] - .05), (0, .10), (iz[0] + .06, iz[1] - .05), m['dark'], .004))
    A.append(B((-1.25, 1.25), (TOP - .052, TOP), (.235, 1.00), m['top'], .014, 3, 1 / .9))
    # ด้านหน้า (ฝั่งกล้อง): แผงไม้ + ชั้นโล่ง
    n = 9
    for i in range(n):
        w = (ix[1] - ix[0]) / n
        A.append(B((ix[0] + w * i + .002, ix[0] + w * (i + 1) - .002), (.115, TOP - .062), (iz[1] - .002, iz[1] + .014), m['teal'], .006, 1))
    for y0, y1 in ((.10, .155), (TOP - .108, TOP - .052)):
        A.append(B((ix[0] - .006, ix[1] + .006), (y0, y1), (iz[1], iz[1] + .024), m['teal'], .006))
    for s in (-1, 1):
        A.append(B((s * 1.18 - .03, s * 1.18 + .03), (.02, TOP - .052), (iz[1] - .03, iz[1] + .03), m['teal'], .010))
        A.append(B((s * 1.18 - .03, s * 1.18 + .03), (.02, TOP - .052), (iz[0] - .015, iz[0] + .045), m['teal'], .010))
        P = frame_door((iz[0] + .06, iz[1] - .04), (.13, TOP - .075), s * 1.18, 'x', s, m['teal'], rail=.055)
        A += P
    # ด้านเชฟ: ลิ้นชัก+ตู้
    for i in range(4):
        u = (ix[0] + .045 + i * .5675 - .0, ix[0] + .045 + (i + 1) * .5675 - .02)
        A += frame_door(u, (TOP - .205, TOP - .072), iz[0], 'z', -1, m['teal'], rail=.03)
        A += frame_door(u, (.125, TOP - .222), iz[0], 'z', -1, m['teal'], rail=.05)
        cx = (u[0] + u[1]) / 2
        C += pull((cx - .06, TOP - .138, iz[0] - .018), (cx + .06, TOP - .138, iz[0] - .018), (0, 0, -.026), m['brass'])
        C += pull((u[1] - .055, .30, iz[0] - .018), (u[1] - .055, .42, iz[0] - .018), (0, 0, -.026), m['brass'])
    # ราวแขวนผ้าหน้าไอส์แลนด์
    C += pull((-.98, TOP - .15, iz[1] + .024), (-.50, TOP - .15, iz[1] + .024), (0, 0, .045), m['brass'], .008)
    towel = []
    for v in np.linspace(0, 1, 26):
        row = []
        for u in np.linspace(0, 1, 18):
            L = v * .60
            if L < .27:
                y, z = TOP - .15 - .27 + L, iz[1] + .069 - .0125
            elif L < .30:
                a = (L - .27) / .03 * math.pi
                y, z = TOP - .15 + .0125 * math.sin(a), iz[1] + .069 - .0125 * math.cos(a)
            else:
                y, z = TOP - .15 - (L - .30), iz[1] + .069 + .0125
            k = .010 * math.sin(u * 9.5) * min(1, abs(L - .285) * 6)
            row.append(g(-.87 + u * .26 + .008 * math.sin(L * 9), y, z + k * (1 if L > .285 else -.3)))
        towel.append(row)
    tw = grid_mesh('towel', np.array(towel), [m['cloth']], uv_scale=(1.3, 3))
    mod(tw, 'SOLIDIFY', thickness=.004)
    F.append(tw)
    # เตาแก๊สบนไอส์แลนด์
    bx, bz = .66, .50
    C.append(B((bx - .20, bx + .20), (TOP - .002, TOP + .007), (bz - .185, bz + .185), m['black'], .006, 3))
    C.append(lam(bx, TOP + .006, bz, [(0, 0), (.062, 0), (.062, .006), (.052, .010), (.046, .010), (.044, .016), (.030, .019), (0, .019)], m['iron']))
    C.append(lam(bx, TOP + .006, bz, [(.092, 0), (.100, 0), (.100, .004), (.092, .004), (.092, 0)], m['steel']))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        C.append(tubeg([(bx + .165 * c, TOP + .008, bz + .165 * s), (bx + .160 * c, TOP + .024, bz + .160 * s), (bx + .13 * c, TOP + .030, bz + .13 * s), (bx + .035 * c, TOP + .030, bz + .035 * s)], .0062, m['iron'], 8, 14))
    C.append(tubeg([(bx + .135 * math.cos(a), TOP + .027, bz + .135 * math.sin(a)) for a in np.linspace(0, math.tau, 49)], .0052, m['iron'], 8, caps=False))
    for k in (-1, 1):
        C.append(cylg(bx + k * .035 + 0, TOP + .006, bz - .160, .013, .016, m['steel'], 18, .003))

    # ------------------------------------------------ เคาน์เตอร์หลัง
    cx = (-1.60, 1.02)
    cb = B(cx, (.09, CT - .035), (BZ, -.985), m['teal'], .008)
    cut(cb, rbox('c', (.58, .52, .30), .002, 1, g(-.60, CT - .06, -1.17)))
    A.append(cb)
    A.append(B((cx[0] + .02, cx[1]), (0, .09), (BZ, -1.04), m['dark'], .004))
    # ท็อปหินอ่อนเจาะอ่าง
    sx = (-.90, -.30)
    for a, b in (((cx[0], sx[0]), (BZ, -.945)), ((sx[1], cx[1]), (BZ, -.945)), ((sx[0] - .001, sx[1] + .001), (BZ, -1.42))):
        A.append(B(a, (CT - .036, CT), b, m['marble'], .008, 2, .9))
    A.append(B((cx[0], cx[1]), (CT, CT + .05), (BZ, BZ + .018), m['marble'], .006, 2, .9))
    # อ่างเซรามิก
    sk = B((sx[0], sx[1]), (CT - .24, CT + .006), (-1.42, -.925), m['cer'], .022, 4)
    cut(sk, rbox('c', (.53, .425, .26), .035, 4, g((sx[0] + sx[1]) / 2, CT + .020, -1.172)))
    auto_smooth(sk, 45)
    A.append(sk)
    fx = (sx[0] + sx[1]) / 2
    C.append(tubeg([(fx, CT, -1.47), (fx, CT + .17, -1.47), (fx, CT + .27, -1.44), (fx, CT + .285, -1.36), (fx, CT + .23, -1.30), (fx, CT + .20, -1.295)], .0125, m['brass'], 14, 30))
    C.append(cylg(fx, CT, -1.47, .026, .02, m['brass']))
    for s in (-1, 1):
        C.append(cylg(fx + s * .11, CT, -1.47, .018, .045, m['brass'], 20))
        C.append(tubeg([(fx + s * .11 - .035, CT + .055, -1.47), (fx + s * .11 + .035, CT + .055, -1.47)], .008, m['cer'], 10))
    # หน้าบานตู้หลัง
    us = [(-1.585, -1.25), (-1.24, -.905), (-.895, -.605), (-.595, -.305), (-.295, .125), (.135, .57), (.58, 1.01)]
    for i, u in enumerate(us):
        dr = i not in (2, 3)
        y1 = CT - .055 if dr else CT - .255
        if dr:
            A.extend(frame_door(u, (y1 - .135, y1), -.985, 'z', 1, m['teal'], rail=.028))
            c = (u[0] + u[1]) / 2
            C.extend(pull((c - .05, y1 - .067, -.967), (c + .05, y1 - .067, -.967), (0, 0, .024), m['brass']))
            y1 -= .15
        A.extend(frame_door(u, (.11, y1), -.985, 'z', 1, m['teal'], rail=.05))
        k = u[1] - .05 if i % 2 == 0 else u[0] + .05
        C.append(ball('k', .014, g(k, y1 - .09, -.945), seg=16, mats=[m['brass']]))
    # ชั้นไม้ติดผนัง + ขายึด
    for y in (1.235, 1.60):
        F.append(B((.27, 1.02), (y - .028, y), (BZ, BZ + .245), m['beam'], .006, 2, 1.6))
        for x in (.36, .93):
            C.append(tubeg([(x, y - .16, BZ + .010), (x, y - .034, BZ + .010), (x, y - .034, BZ + .21)], .007, m['iron'], 8, 0))
            C.append(tubeg([(x, y - .14, BZ + .012), (x, y - .10, BZ + .10), (x, y - .038, BZ + .18)], .005, m['iron'], 8, 12))
    # ราวแขวนอุปกรณ์
    C.append(tubeg([(.30, 1.135, BZ + .045), (.99, 1.135, BZ + .045)], .007, m['brass']))
    for i, x in enumerate((.36, .47, .58, .70, .82, .93)):
        y = 1.12
        C.append(tubeg([(x, 1.142, BZ + .045), (x, 1.122, BZ + .054), (x, 1.112, BZ + .045)], .0025, m['brass'], 6, 8))
        z = BZ + .040
        k = i % 4
        if k == 0:     # ทัพพี
            C.append(tubeg([(x, y, z), (x, y - .20, z)], .005, m['steel'], 8))
            C.append(ball('l', .032, g(x, y - .222, z + .012), (1, .55, 1), 18, [m['steel']]))
        elif k == 1:   # ตะหลิวไม้
            C.append(tubeg([(x, y, z), (x, y - .17, z)], .006, m['wood'], 8))
            C.append(B((x - .026, x + .026), (y - .255, y - .165), (z - .004, z + .005), m['wood'], .004))
        elif k == 2:   # กระชอน
            C.append(tubeg([(x, y, z), (x, y - .14, z)], .005, m['steel'], 8))
            C.append(tubeg([(x + .042 * math.cos(a), y - .185 + .042 * math.sin(a), z) for a in np.linspace(0, math.tau, 30)], .004, m['steel'], 8, caps=False))
            C.append(ball('s', .040, g(x, y - .185, z - .004), (1, .35, 1), 18, [m['steel']]))
        else:          # ตะกร้อ
            C.append(tubeg([(x, y, z), (x, y - .11, z)], .007, m['red'], 8))
            for q in range(4):
                a = q * math.pi / 4
                C.append(tubeg([(x + .024 * math.cos(a) * math.sin(t), y - .11 - .055 * (1 - math.cos(t)), z + .024 * math.sin(a) * math.sin(t)) for t in np.linspace(0, math.tau, 26)], .0012, m['steel'], 5, caps=False))
    # หม้อทองแดงแขวนข้างหน้าต่าง
    cop = mat('copper', '#d98a5c', .25, 1.)
    for i, (x, y, r) in enumerate(((-1.40, 1.83, .095), (-1.50, 1.52, .078), (-1.33, 1.42, .062))):
        C.append(tubeg([(x, y + r + .11, BZ + .028), (x, y + r - .01, BZ + .035)], .007, cop, 8))
        p = lam(x, y, BZ + .015, [(0, 0), (r, 0), (r * 1.02, .004), (r * 1.05, .038), (r * 1.0, .040), (r * .97, .008), (0, .006)], cop)
        p.rotation_euler = (math.pi / 2, 0, 0)
        C.append(p)
    # นาฬิกา
    ck = (.645, 2.06)
    q = lam(*ck, BZ, [(0, 0), (.150, 0), (.165, .012), (.165, .030), (.150, .038), (.140, .030), (.138, .020), (0, .020)], m['red'], 48)
    q.rotation_euler = (math.pi / 2, 0, 0)
    C.append(q)
    q = lam(*ck, BZ + .0205, [(0, 0), (.139, 0), (.139, .0015), (0, .0015)], m['cer'], 48)
    q.rotation_euler = (math.pi / 2, 0, 0)
    C.append(q)
    for k in range(12):
        a = k * math.tau / 12
        L = .018 if k % 3 else .030
        r0 = .126 - L
        C.append(tubeg([(ck[0] + r0 * math.sin(a), ck[1] + r0 * math.cos(a), BZ + .0235), (ck[0] + .126 * math.sin(a), ck[1] + .126 * math.cos(a), BZ + .0235)], .0032 if k % 3 else .005, m['iron'], 6))
    for nm, L, r, dz in (('clock_h', .066, .0065, .027), ('clock_m', .104, .0048, .031)):
        e = empty(nm, g(ck[0], ck[1], BZ + dz))
        q = tube('hand', [(0, 0, -.018), (0, 0, L)], [r, r * .55], 8, [m['iron']], flat=.4, normal0=(0, 1, 0))
        q.parent = e
        D[nm] = e
    C.append(ball('c', .010, g(ck[0], ck[1], BZ + .034), seg=14, mats=[m['red']]))

    # ------------------------------------------------ ตู้เตาอบ
    tx, tz = (1.05, 1.75), (BZ, -.93)
    ox, oy, oz = (1.115, 1.685), (.56, 1.00), (-1.45, -.93)
    for a, b in ((tx, (.09, oy[0])), (tx, (oy[1], 2.05)), ((tx[0], ox[0]), oy), ((ox[1], tx[1]), oy)):
        A.append(B(a, b, tz, m['cream'], .004))
    A.append(B(tx, (0, .09), (BZ, -1.0), m['dark'], .004))
    A.append(B((tx[0] - .015, tx[1] + .015), (2.05, 2.09), (BZ, tz[1] + .02), m['cream'], .010))
    A.extend(frame_door((tx[0] + .012, tx[1] - .012), (.11, .33), tz[1], 'z', 1, m['cream'], rail=.045))
    A.extend(frame_door((tx[0] + .012, tx[1] - .012), (.34, .545), tz[1], 'z', 1, m['cream'], rail=.045))
    A.extend(frame_door((tx[0] + .012, 1.395), (1.23, 2.035), tz[1], 'z', 1, m['cream'], rail=.05))
    A.extend(frame_door((1.405, tx[1] - .012), (1.23, 2.035), tz[1], 'z', 1, m['cream'], rail=.05))
    for y in (.22, .44):
        C += pull((1.32, y, tz[1] + .018), (1.48, y, tz[1] + .018), (0, 0, .026), m['brass'])
    for x in (1.36, 1.44):
        C += pull((x, 1.27, tz[1] + .018), (x, 1.40, tz[1] + .018), (0, 0, .026), m['brass'])
    # แผงควบคุม
    C.append(B((tx[0] + .02, tx[1] - .02), (1.045, 1.195), (tz[1] - .002, tz[1] + .018), m['steel'], .008))
    C.append(B((1.30, 1.50), (1.085, 1.155), (tz[1] + .016, tz[1] + .021), m['black'], .004))
    for x in (1.13, 1.21, 1.59, 1.67):
        k = cylg(x, 1.12, tz[1] + .017, .024, .022, m['red'], 24, .004)
        k.rotation_euler = (math.pi / 2, 0, 0)
        C.append(k)
        C.append(B((x - .003, x + .003), (1.122, 1.142), (tz[1] + .038, tz[1] + .041), m['white'], .001, 1))
    # โพรงเตา (มองออกจากข้างใน)
    ov = mat('ovenin', '#4a4650', .45)
    gl = mat('ovenglow', '#5a2010', .6, emit='#ff7a2a', emit_strength=1.)
    ox_, oy_, oz_ = ox, oy, oz
    ox, oy, oz = (ox[0] + .003, ox[1] - .003), (oy[0] + .003, oy[1] - .003), (oz[0] + .003, oz[1])   # ร่นเข้ามา กันผิวซ้อนกับตู้ (ลายกะพริบ)
    P = [quad((ox[0], oy[0], oz[1]), (ox[0], oy[0], oz[0]), (ox[0], oy[1], oz[0]), (ox[0], oy[1], oz[1]), ov, 6, 6), quad((ox[1], oy[0], oz[0]), (ox[1], oy[0], oz[1]), (ox[1], oy[1], oz[1]), (ox[1], oy[1], oz[0]), ov, 6, 6),
         quad((ox[0], oy[0], oz[1]), (ox[1], oy[0], oz[1]), (ox[1], oy[0], oz[0]), (ox[0], oy[0], oz[0]), ov, 6, 6), quad((ox[0], oy[1], oz[0]), (ox[1], oy[1], oz[0]), (ox[1], oy[1], oz[1]), (ox[0], oy[1], oz[1]), ov, 6, 6),
         quad((ox[0], oy[0], oz[0]), (ox[1], oy[0], oz[0]), (ox[1], oy[1], oz[0]), (ox[0], oy[1], oz[0]), ov, 6, 6)]
    C += P
    ox, oy, oz = ox_, oy_, oz_
    for y in (.665, .80, .915):
        for s, x in ((1, ox[0]), (-1, ox[1])):
            C.append(B(sorted((x, x + s * .010)), (y - .010, y - .003), (oz[0] + .01, oz[1] - .03), m['steel'], .002, 1))
    y = .675
    R = [tubeg([(x, y, oz[0] + .02), (x, y, oz[1] - .035)], .0028, m['chrome'], 6) for x in np.linspace(ox[0] + .02, ox[1] - .02, 17)]
    R += [tubeg([(ox[0] + .008, y - .003, z), (ox[1] - .008, y - .003, z)], .0042, m['chrome'], 8) for z in (oz[0] + .02, (oz[0] + oz[1]) / 2, oz[1] - .035)]
    C += R
    og = empty('oven_glow')
    for yy in (oy[1] - .022, oy[0] + .020):
        q = tube('gl', catmull(np.array(gp([(ox[0] + .05, yy, oz[0] + .06), (ox[0] + .05, yy, oz[1] - .12), (ox[0] + .17, yy, oz[1] - .12), (ox[0] + .17, yy, oz[0] + .06), (ox[0] + .285, yy, oz[0] + .06), (ox[0] + .285, yy, oz[1] - .12), (ox[0] + .40, yy, oz[1] - .12), (ox[0] + .40, yy, oz[0] + .06), (ox[1] - .05, yy, oz[0] + .06), (ox[1] - .05, yy, oz[1] - .12)])), 90), .0062, 8, [gl])
        q.parent = og
    D['oven_glow'] = og
    # บานเตาอบ (บานพับล่าง)
    e = empty('oven_door', g((tx[0] + tx[1]) / 2, oy[0] - .004, tz[1] + .002))
    dw, dh = .335, oy[1] - oy[0] + .035
    door = [B((-dw, dw), (0, .075), (0, .040), m['steel'], .008), B((-dw, dw), (dh - .085, dh), (0, .040), m['steel'], .008), B((-dw, -dw + .070), (.075, dh - .085), (0, .040), m['steel'], .004), B((dw - .070, dw), (.075, dh - .085), (0, .040), m['steel'], .004)]
    door += pull((-dw + .05, dh - .042, .040), (dw - .05, dh - .042, .040), (0, 0, .040), m['chrome'], .011)
    dd = join(door, 'oven_door_m')
    ao([dd], 14, .06, .5)
    gq = B((-dw + .066, dw - .066), (.070, dh - .080), (.014, .024), mat('ovenglass', '#2a2226', .06, alpha=.30, coat=1.), .001, 1)
    gq.name = 'glass_oven'
    for o in (dd, gq):
        o.parent = e
    D['oven_door'] = e

    # ------------------------------------------------ ตู้เย็นแดง
    rx, rz, ry = (-2.38, -1.66), (BZ + .02, -.90), (.07, 1.66)
    ix0, ix1, iy0, iy1, iz0 = rx[0] + .06, rx[1] - .06, .20, 1.56, BZ + .10
    body = B(rx, ry, rz, m['red'], .055, 6)
    cut(body, rbox('c', (ix1 - ix0, .72, iy1 - iy0), .03, 3, g((ix0 + ix1) / 2, (iy0 + iy1) / 2, iz0 + .36)))
    auto_smooth(body, 45)
    A.append(body)
    fr = [B((ix0 + .001, ix1 - .001), (iy0, iy0 + .004), (iz0, rz[1] - .002), m['fin'], .001, 1), B((ix0 + .001, ix1 - .001), (iy1 - .004, iy1), (iz0, rz[1] - .002), m['fin'], .001, 1),
          B((ix0, ix0 + .004), (iy0, iy1), (iz0, rz[1] - .002), m['fin'], .001, 1), B((ix1 - .004, ix1), (iy0, iy1), (iz0, rz[1] - .002), m['fin'], .001, 1), B((ix0, ix1), (iy0, iy1), (iz0 - .001, iz0 + .004), m['fin'], .001, 1)]
    gls = mat('fglass', '#d5eef0', .08, alpha=.42, coat=.8)
    for y in (.55, .85, 1.18):
        C.append(B((ix0 + .006, ix1 - .006), (y - .010, y), (iz0 + .01, rz[1] - .10), gls, .003, 1))
        C.append(B((ix0 + .006, ix1 - .006), (y - .013, y + .003), (rz[1] - .106, rz[1] - .096), m['chrome'], .003, 1))
    C += fr
    C.append(B((ix0 + .02, ix1 - .02), (iy0 + .01, .46), (iz0 + .02, rz[1] - .11), mat('fdrawer', '#e6f3f5', .15, alpha=.55, coat=.6), .012, 2))
    C.append(cylg((ix0 + ix1) / 2, iy1 - .022, iz0 + .16, .050, .018, m['bulb']))
    for x in (rx[0] + .09, rx[1] - .09):
        for z in (rz[0] + .08, rz[1] - .08):
            C.append(cylg(x, 0, z, .026, .075, m['chrome'], 18))
    e = empty('fridge_door', g(rx[0] + .012, ry[0], rz[1] + .004))
    W = rx[1] - rx[0]
    d = B((-.012, W - .012), (0, ry[1] - ry[0]), (0, .075), m['red'], .036, 5)
    P = [d, B((.02, W - .045), (.04, ry[1] - ry[0] - .04), (-.012, .004), m['fin'], .012, 2)]
    P += pull((W - .085, .72, .075), (W - .085, 1.08, .075), (0, 0, .045), m['chrome'], .0125)
    P.append(B((.10, .30), (1.36, 1.405), (.073, .080), m['chrome'], .004))
    for y in (.30, .62, .95):
        P += [B((.05, W - .08), (y, y + .012), (-.095, -.010), m['fin'], .004), B((.05, W - .08), (y + .045, y + .060), (-.098, -.088), m['chrome'], .003)]
    fd = join(P, 'fridge_door_m')
    ao([fd], 14, .08, .5)
    fd.parent = e
    D['fridge_door'] = e

    # ------------------------------------------------ ประตูบ้าน
    F.append(B((X0 - .10, X0 + .02), (0, DL[3] + .08), (DL[0] - .075, DL[0]), m['white'], .010))
    F.append(B((X0 - .10, X0 + .02), (0, DL[3] + .08), (DL[1], DL[1] + .075), m['white'], .010))
    F.append(B((X0 - .10, X0 + .022), (DL[3], DL[3] + .085), (DL[0] - .075, DL[1] + .075), m['white'], .010))
    e = empty('door_main', g(X0 - .02, 0, DL[0] + .004))
    dw, dh = DL[1] - DL[0] - .008, DL[3] - .006
    P = [B((-.040, 0), (.008, dh), (0, .11), m['red'], .006), B((-.040, 0), (.008, dh), (dw - .11, dw), m['red'], .006), B((-.040, 0), (.008, .20), (.11, dw - .11), m['red'], .004), B((-.040, 0), (dh - .12, dh), (.11, dw - .11), m['red'], .004), B((-.040, 0), (.84, .96), (.11, dw - .11), m['red'], .004),
         B((-.030, -.010), (.20, .84), (.11, dw - .11), m['red'], .002), B((-.028, -.012), (.95, dh - .12), (dw / 2 - .012, dw / 2 + .012), m['red'], .003), B((-.028, -.012), (1.36, 1.385), (.11, dw - .11), m['red'], .003)]
    P += [ball('k', .030, g(.045, .90, dw - .055), seg=20, mats=[m['brass']]), tubeg([(0, .90, dw - .055), (.04, .90, dw - .055)], .012, m['brass'], 12), ball('k', .030, g(-.085, .90, dw - .055), seg=20, mats=[m['brass']]), tubeg([(-.04, .90, dw - .055), (-.08, .90, dw - .055)], .012, m['brass'], 12)]
    dj = join(P, 'door_main_m')
    ao([dj], 14, .08, .5)
    gq = B((-.022, -.018), (.955, dh - .115), (.105, dw - .105), mat('doorglass', '#e6f6fb', .06, alpha=.25, coat=1.), .0005, 1)
    gq.name = 'glass_door'
    for o in (dj, gq):
        o.parent = e
    D['door_main'] = e
    # ที่แขวนเสื้อ + หมวก
    F.append(B((X0, X0 + .022), (1.42, 1.52), (1.70, 2.38), m['wood'], .008))
    for z in (1.80, 1.96, 2.12, 2.28):
        C.append(tubeg([(X0 + .02, 1.47, z), (X0 + .075, 1.465, z), (X0 + .085, 1.50, z)], .008, m['brass'], 10, 12))

    # ------------------------------------------------ โต๊ะกินข้าว
    tz0 = 2.95
    F.append(lam(0, 0, tz0, [(0, .565), (.46, .565), (.475, .575), (.475, .592), (.46, .600), (0, .600)], m['wood'], 56))
    F.append(lam(0, 0, tz0, [(0, 0), (.20, 0), (.215, .012), (.20, .035), (.08, .060), (.052, .10), (.046, .20), (.060, .34), (.052, .46), (.09, .54), (.17, .566), (0, .567)], m['woodd'], 36))
    # ผ้าปูโต๊ะ
    a = np.linspace(0, math.tau, 128, endpoint=False)
    G = []
    for q in np.linspace(0, 1, 26):
        if q < .55:
            r = .478 * q / .55
            G.append(np.stack([r * np.cos(a), r * np.sin(a), np.full(128, .6035)], 1))
        else:
            k = (q - .55) / .45
            fold = np.sin(a * 11 + .8 * np.sin(a * 3)) * .020 * k ** .8
            r = .478 + .014 * min(1, k * 6) + fold + .012 * k
            G.append(np.stack([r * np.cos(a), r * np.sin(a), .6035 - .006 * min(1, k * 8) - .20 * k + .012 * k * np.sin(a * 11 + .5)], 1))
    cl = grid_mesh('cloth', np.array(G), [m['cloth']], wrap_u=True)
    P = coords(cl)
    me = cl.data
    ang = np.arctan2(P[:, 1], P[:, 0])
    ro = np.array([np.linspace(0, 1, 26)[j] * .87 for j in range(26) for _ in range(128)])
    ro = np.where(ro < .4785, ro, ro)
    uvv = np.stack([ro * np.cos(ang), ro * np.sin(ang)], 1) * 2.35 + .5
    lay = me.uv_layers['UVMap']
    for l in me.loops:
        lay.data[l.index].uv = uvv[l.vertex_index]
    cl.location = (0, -tz0, 0)
    F.append(cl)

    def chair(x, z, ry, sc=1.):
        P = [lam(0, 0, 0, [(0, .335), (.185, .335), (.20, .345), (.20, .362), (.18, .372), (0, .368)], m['wood'], 36)]
        for sx_ in (-1, 1):
            for sz_ in (-1, 1):
                P.append(tubeg([(sx_ * .125, .338, sz_ * .12), (sx_ * .165, 0, sz_ * .165)], [.018, .013], m['wood'], 12))
        P.append(tubeg([(-.143, .17, -.14), (.143, .17, -.14)], .009, m['wood'], 8))
        P.append(tubeg([(-.143, .17, .14), (.143, .17, .14)], .009, m['wood'], 8))
        for u in (-.13, -.045, .045, .13):
            P.append(tubeg([(u, .365, -.165 + .02 * abs(u) / .13), (u * 1.12, .70, -.225 + .03 * abs(u) / .13)], .010, m['wood'], 10))
        P.append(tube('t', catmull(np.array(gp([(-.185, .70, -.185), (-.10, .735, -.222), (0, .745, -.232), (.10, .735, -.222), (.185, .70, -.185)])), 20), .021, 14, [m['wood']], flat=1.6, normal0=(0, 0, 1)))
        cu = lam(0, .368, .005, [(0, 0), (.15, 0), (.175, .012), (.175, .024), (.15, .036), (0, .040)], m['clothg'], 36)
        wuv(cu, 2.2)
        P.append(cu)
        o = join(P, 'chair')
        o.location, o.rotation_euler, o.scale = g(x, 0, z), (0, 0, ry), (sc,) * 3
        apply_tf(o)
        return o
    F.append(chair(0, tz0 + .69, math.pi))
    F.append(chair(-.98, tz0 - .02, -math.pi / 2 - .15 + math.pi))
    F.append(chair(.98, tz0 + .06, math.pi / 2 + .2 + math.pi))
    # พรม
    F.append(lam(0, 0, tz0, [(0, .010), (1.10, .010), (1.14, .006), (1.14, 0)], m['rug2'], 64))
    F.append(lam(0, 0, tz0, [(0, .0125), (.98, .0125), (.985, .011)], m['rug3'], 64))
    F.append(lam(0, 0, tz0, [(0, .0145), (.88, .0145), (.885, .012)], m['rug2'], 64))
    r = B((-1.05, 1.05), (0, .011), (-.72, -.10), m['rug'], .005, 2)
    wuv(r, 1.0)
    F.append(r)

    # ------------------------------------------------ ตู้โชว์ขวา + ตู้เตี้ยหน้า
    hz = (2.05, 3.25)
    F.append(B((X1 - .42, X1 - .02), (.06, .80), hz, m['cream'], .010))
    F.append(B((X1 - .45, X1 - .02), (.80, .835), (hz[0] - .02, hz[1] + .02), m['wood'], .008))
    for i in range(3):
        F += frame_door((hz[0] + .02 + i * .39, hz[0] + .39 + i * .39), (.09, .78), X1 - .42, 'x', -1, m['cream'], m['brass'], (hz[0] + .34 + i * .39, .60), rail=.05)
    F.append(B((X1 - .05, X1 - .02), (.835, 1.95), hz, m['cream'], .004))
    for z in hz:
        s = 1 if z == hz[0] else -1
        F.append(B((X1 - .27, X1 - .02), (.835, 1.95), sorted((z, z + s * .028)), m['cream'], .006))
    for y in (1.18, 1.54, 1.925):
        F.append(B((X1 - .27, X1 - .02), (y, y + .025), (hz[0] + .02, hz[1] - .02), m['cream'], .005))
    F.append(B((X1 - .30, X1 - .02), (1.95, 1.99), (hz[0] - .03, hz[1] + .03), m['cream'], .012))
    # จานโชว์
    for y in (.835, 1.205, 1.565):
        for k in range(4):
            z = hz[0] + .16 + k * .29
            c = m['cer'] if (k + int(y * 10)) % 2 else mat('platet', '#8fc3bb', .25, coat=.5)
            p = lam(X1 - .095, y + .115, z, [(0, 0), (.055, 0), (.105, .012), (.108, .016), (.055, .007), (0, .006)], c, 32)
            p.rotation_euler = (math.pi / 2 - .18, 0, -math.pi / 2)
            C.append(p)
    fz = (Z1 - .36, Z1 - .02)
    F.append(B((-1.95, -1.25), (.06, .62), fz, m['wood'], .010))
    F.append(B((1.25, 1.95), (.06, .62), fz, m['wood'], .010))
    for x in (-1.95, 1.25):
        for i in range(2):
            F += frame_door((x + .02 + i * .335, x + .345 + i * .335), (.09, .60), fz[0], 'z', -1, m['wood'], m['brass'], (x + (.30 if i == 0 else .40), .42), rail=.045)
    # ------------------------------------------------ โคมไฟ
    for i, (x, y, z, r, c) in enumerate(((-.72, 1.80, .62, .155, 'red'), (.72, 1.80, .62, .155, 'red'), (0, 1.72, tz0, .20, 'teal'))):
        C.append(tubeg([(x, y + .13, z), (x, H - .14, z)], .0045, m['iron'], 6))
        s = lam(x, y, z, [(r, 0), (r * .96, .020), (r * .70, .085), (r * .30, .125), (.030, .150), (.026, .175), (0, .176)], m[c], 40, 34)
        mod(s, 'SOLIDIFY', thickness=.005, offset=-1)
        C.append(s)
        C.append(ball('b', .045, g(x, y + .045, z), seg=20, mats=[m['bulb']]))
    # ไฟราวหน้าต่างหน้า
    P = [(WF[0] - .22 + (WF[1] - WF[0] + .44) * t, 2.30 - .055 * abs(math.sin(t * math.pi * 5)), Z1 - .055) for t in np.linspace(0, 1, 81)]
    C.append(tubeg(P, .003, m['iron'], 5))
    for t in np.linspace(.04, .96, 18):
        x, y = WF[0] - .22 + (WF[1] - WF[0] + .44) * t, 2.30 - .055 * abs(math.sin(t * math.pi * 5))
        C.append(ball('b', .017, g(x, y - .020, Z1 - .055), (1, 1, 1.25), 12, [m['bulb']]))
    # ภาพติดผนัง
    N = 256
    U, V = grid_uv(N, N)

    def art(kind):
        im = np.ones((N, N, 3)) * hexc({'fish': '#f7e4c4', 'pot': '#cfe6e0', 'heart': '#fbe0d8', 'carrot': '#e6efd2'}[kind])
        el = lambda cx, cy, a, b: sstep(.01, -.01, (np.hypot((U - cx) / a, (V - cy) / b) - 1) * min(a, b))
        if kind == 'fish':
            im = mix(im, hexc('#4f8f8a'), np.maximum(el(.46, .5, .26, .13), sstep(.01, -.01, np.maximum(np.abs(V - .5) - (U - .66) * .9, np.maximum(U - .84, .68 - U)))))
            im = mix(im, hexc('#ffffff'), el(.32, .53, .03, .03))
            im = mix(im, hexc('#2b2b33'), el(.32, .53, .014, .014))
        elif kind == 'pot':
            im = mix(im, hexc('#d8453e'), np.maximum(sstep(.01, -.01, np.maximum(np.abs(U - .5) - .24, np.abs(V - .42) - .15)), 0))
            im = mix(im, hexc('#b93a34'), sstep(.01, -.01, np.maximum(np.abs(U - .5) - .27, np.abs(V - .59) - .022)))
            for q in (-.12, 0, .12):
                im = mix(im, hexc('#ffffff'), sstep(.012, -.004, np.abs(U - .5 - q - .02 * np.sin(V * 40)) - .010) * (V > .66) * (V < .84))
        elif kind == 'heart':
            x, y = (U - .5) * 3.0, (V - .47) * 3.0
            im = mix(im, hexc('#d8453e'), ((x * x + y * y - .55) ** 3 - x * x * y ** 3 * 1.2 < 0).astype(float))
        else:
            im = mix(im, hexc('#f08a2c'), sstep(.01, -.01, np.maximum(np.abs(U - .5) - (V - .14) * .28, V - .62)))
            for q in (-.09, 0, .09):
                im = mix(im, hexc('#5d9b3a'), el(.5 + q, .73, .035, .13))
        return im
    for k, z, y, w, h in (('fish', 2.75, 1.62, .34, .28), ('heart', 3.22, 1.78, .24, .24), ('pot', 3.24, 1.42, .28, .28), ('carrot', 3.62, 1.62, .24, .32)):
        F += picture(X0, 0, 0, 0, 0, 'x', 1, art(k), m['wood'], k) if False else picture(X0 + .001, y, z, w, h, 'x', 1, art(k), m['wood'], k)
    for k, x, y, w, h in (('pot2', -1.60, 1.55, .34, .34), ('fish2', 1.60, 1.55, .38, .30)):
        F += picture(x, y, Z1 - .001, w, h, 'z', -1, art(k[:-1]), m['wood'], k)

    # ------------------------------------------------ วิวข้างนอก
    for nm, night in (('sky_day', False), ('sky_night', True)):
        im = np_image(nm, T.panorama(night), True)
        sm = mat(nm, '#000000', 1., tex=None)
        nt = sm.node_tree
        ti = nt.nodes.new('ShaderNodeTexImage')
        ti.image = im
        nt.links.new(ti.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color'])
        nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.
        a = np.linspace(0, math.tau, 65)
        R, y0, y1 = 7.5, -1.9, 4.6
        G = [[g(R * math.cos(t), y, 1.5 + R * math.sin(t)) for t in a] for y in np.linspace(y0, y1, 5)]
        o = grid_mesh(nm, np.array(G), [sm], uv_scale=(1, 1))
        D[nm] = o
    # พื้นนอกบ้าน (เห็นลอดประตู)
    gr = cyl('ground_out', 7.4, .02, g(0, -.06, 1.5), 48, 0, [mat('grass', '#9ccf82', 1.)])
    D['ground_out'] = gr
    return m, A, S, F, C, D


def finalize(A, S, F, C, D):
    outward(F)
    a = join(A, 'lmA')
    s = join(S, 'noshadow_lmS')
    f = join(F, 'lmF')
    c = join(C, 'plain')
    for o in (a, s, f, c):
        for n in [u.name for u in o.data.uv_layers if u.name != 'UVMap']:
            o.data.uv_layers.remove(o.data.uv_layers[n])
    return a, s, f, c


if __name__ == '__main__':
    t0 = time.time()
    reset()
    m, A, S, F, C, D = build()
    a, s, f, c = finalize(A, S, F, C, D)
    print('built', round(time.time() - t0, 1), 's  tris', {o.name: tris([o]) for o in (a, s, f, c)}, flush=True)
    fz = [((-2.38 - 1.66) / 2 + dx, y, -1.15) for dx in (-.2, .2) for y in (.35, .7, 1.0, 1.35)]
    cull_hidden([a, s], (-2.55, 2.55, .06, 2.5, -1.5, 4.55), [f], [*fz, *[(x, .02, z) for x in (-2.2, -1.4, 0, 1.4, 2.2) for z in (-.7, .1, 1.4, 2.4, 3.4, 4.3)], (-.6, .74, -1.17), (0, .3, 2.95), (.3, .3, 3.2)])
    cull_hidden([f], (-2.4, 2.4, .1, 2.4, -1.4, 4.4), [a, s], [(0, .3, 2.5), (0, .25, 3.3), (.6, .2, 3.0), (-.6, .2, 3.0)], n=64, small=.09)
    for o in (a, s, f):
        lm_uv(o)
        uv = np.empty(len(o.data.loops) * 2, np.float32)
        o.data.uv_layers['Lightmap'].data.foreach_get('uv', uv)
        print('uvhash', o.name, len(uv), __import__('hashlib').md5(np.round(uv, 4).tobytes()).hexdigest()[:10])
    print('uv', round(time.time() - t0, 1), flush=True)
    ao([c], rays=12, dist=.08, strength=.6, blockers=[a, f])
    for nm in ('oven_glow', 'clock_h', 'clock_m'):
        for ch in D[nm].children:
            white(ch)
    print('ao', round(time.time() - t0, 1), flush=True)
    export(os.path.join(MODELS, 'kitchen.glb'), [a, s, f, c, *D.values()])
    save_blend('kitchen')
    print('done', round(time.time() - t0, 1), flush=True)
