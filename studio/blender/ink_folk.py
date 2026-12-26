"""คนขายของในตลาด (ลายเส้น) -> assets/models/ink_auntie.glb, ink_uncle.glb
python ink_folk.py [auntie|uncle]   ใช้ร่างเดียวกับนางเอก (ink_body.py) เปลี่ยนโครงหน้า ทรงผม ผ้าโพกหัว ผ้ากันเปื้อน"""
from ink_body import *
from ink_hair import *
from ink_head import ribbon_on


def headband(el0, el1, off=12.5, wave=1.6, seed=2):
    """ผ้าโพกหัว: el0/el1 = มุมเงยขอบล่าง/บน (หน้า, ข้าง, หลัง)"""
    r = np.random.default_rng(seed)
    ph = r.random(4) * 6
    na, nv = 72, 9
    e = lambda E, a: np.interp(abs(a), [0, 90, 180], E)
    P, N = [], []
    for a in np.linspace(-180, 180, na + 1):
        for v in np.linspace(0, 1, nv):
            el = e(el0, a) * (1 - v) + e(el1, a) * v
            b = math.sin(math.pi * v) ** .5
            w = wave * (math.sin(v * 11 + ph[0] + a * .05) + .6 * math.sin(v * 17 + a * .09 + ph[1])) * b
            p, n = on_head(a, el, off * (.55 + .45 * b) + w)
            P.append(p), N.append(n)
    P, N = np.array(P), np.array(N)
    F = np.array([x for i in range(na) for j in range(nv - 1) for a, b in ((i * nv + j, (i + 1) * nv + j),) for x in ((a, b, b + 1), (a, b + 1, a + 1))])
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (fn * N[F[:, 0]]).sum() < 0:
        F = F[:, ::-1]
        fn = -fn
    M = np.zeros_like(P)
    for k in range(3):
        np.add.at(M, F[:, k], fn)
    n = len(P)
    uv = np.c_[np.repeat(np.linspace(0, 1, na + 1), nv), np.tile(np.linspace(0, 1, nv), na + 1)]
    return dict(P=P, N=nrm(nrm(M) + N * .4), F=F, uv=uv, R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)), W={'head': np.ones(n)})


def blob(f, lo, hi, step, code=(.5, .5), ratio=.3, polar=None):
    v, t = sdf_mesh(f, lo, hi, step)
    v, t = decimated(v, t, ratio)
    n = len(v)
    uv = np.zeros((n, 2))
    if polar is not None:
        c, ax = polar
        d = v - c
        ax = nrm(ax)
        e1 = nrm(np.cross(ax, V(0, 1, .01)))
        uv = np.c_[np.arctan2(d @ np.cross(ax, e1), d @ e1) / (2 * np.pi) + .5, np.arccos(np.clip(nrm(d) @ ax, -1, 1)) / np.pi]
    return dict(P=v, N=grad(f, v, 3.), F=t, uv=uv, R=np.tile([*code, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 0.], (n, 1)), W={'head': np.ones(n)})


def knot(c, k=1.):
    """ปมผ้าหลังหัว + ชายผ้าสองข้าง"""
    f = lambda P: smin(smin(ellip(P, c, (15 * k, 13 * k, 14 * k)), rcone(P, c + V(6, 4, -6) * k, c + V(24, 16, -52) * k, 7 * k, 12 * k, V(.2, 1, 0), .4), 5), rcone(P, c + V(-6, 4, -6) * k, c + V(-18, 20, -60) * k, 7 * k, 12 * k, V(-.2, 1, 0), .4), 5)
    return blob(f, c - V(46, 24, 84), c + V(46, 46, 26), 2.0)


def on(q):
    q['W'] = {'head': np.ones(len(q['P']))}
    return q


def auntie_hair():
    """รวบมวยหลัง ผมหน้าปัดสองข้างออกมาใต้ผ้าโพกหัว"""
    parts = [on(cap(decimated, 11.))]
    B0, r = V(0, 106, 70), 46.
    f = lambda P: ellip(P, B0, (r, r * .86, r * .92)) - 2.2 * np.sin(5 * np.arctan2(P[:, 0], P[:, 2] - B0[2]) + (P[:, 1] - B0[1]) * .06)
    parts.append(blob(f, B0 - 60, B0 + 60, 2.6, CODES[3], .3, (B0, V(0, .9, .4))))
    # ผมหน้า: แสกเยื้องไปทางขวา ปัดออกสองข้างเป็นช่อซ้อนกัน
    for s, pts, w, k in ((1, [(-10, 34, 12), (4, 22, 16), (24, 11, 15), (44, -3, 10), (57, -20, 7)], 34, 0), (1, [(2, 36, 11), (22, 25, 15), (44, 13, 14), (62, -4, 10), (70, -24, 7)], 32, 2), (1, [(20, 38, 9), (42, 28, 13), (62, 14, 12), (74, -6, 9), (77, -22, 7)], 28, 5),
                         (-1, [(8, 34, 10), (18, 23, 14), (34, 12, 14), (50, -3, 10), (60, -20, 7)], 32, 1), (-1, [(24, 37, 9), (42, 27, 13), (60, 14, 12), (72, -6, 9), (77, -24, 7)], 30, 6)):
        parts.append(on(fringe([(s * a, e, o) for a, e, o in pts], w, 6, CODES[k], n=26, root=.55, peak=.40)))
    for s in (1, -1):                                       # ปอยข้างหู
        for az, el, x, y, z, w in ((70, 18, 74, -28, -58, 11), (77, 12, 76, -12, -44, 8)):
            parts.append(on(fringe([(s * (az - 4), 34, 9), (s * az, el, 9), (s * az, -10, 7), ('p', s * x, y, z)], w, 4, CODES[int(az) % 7], n=20)))
    return parts


def uncle_hair():
    """ผมสั้นชี้ฟูเหนือผ้าคาดหัว มีปอยหน้าตกลงมาทับผ้า กับจอน"""
    q = on(cap(decimated, 11.))
    P = q['P']
    P[:] = P - np.clip(P[:, 1:2] - 96, 0, 99) * V(0, .92, .45)        # ไม่มีหางม้า
    parts = [q]
    rng = np.random.default_rng(6)

    def add(pts, w, h, k, **kw):
        parts.append(on(fringe(pts, w, h, CODES[k % 8], n=22, **kw)))
    for i, az in enumerate(np.linspace(75, 285, 13)):                 # ข้างและหลัง
        a = (az + 180) % 360 - 180
        j = rng.normal(0, 3)
        lo = np.interp(abs(a), [70, 100, 180], [-4, -14, -36])
        add([(a, 62, 14), (a + j, 40, 18), (a + j, 16, 16), (a + j * 2, lo, 5)], 33, 8, i + 2)
    # ช่อใหญ่ไม่กี่ช่อ ปัดขึ้นไปข้างหลัง ปลายแหลมชี้ออกให้โครงหัวฟู (ช่อเล็กเยอะ ๆ จะดูเป็นเกล็ด)
    for i, (a, e0, a1, e1, up, w) in enumerate(((-78, 26, -96, 62, 27, 46), (-48, 27, -62, 70, 30, 48), (-16, 28, -30, 78, 32, 50), (18, 28, 34, 78, 32, 50), (50, 27, 64, 70, 30, 48), (80, 26, 98, 62, 27, 46), (-34, 52, -70, 86, 36, 46), (6, 54, 10, 88, 38, 48), (42, 52, 80, 84, 35, 46), (-120, 40, -140, 66, 24, 48), (122, 40, 142, 66, 24, 48), (180, 48, 180, 72, 22, 54))):
        q = lambda t: (a + (a1 - a) * t, e0 + (e1 - e0) * t)
        add([(*q(0), 9), (*q(.35), 17), (*q(.72), up - 8), (*q(1), up)], w, 11, i, root=.8, peak=.30)
    for i, (az, e1, w) in enumerate(((-33, 5, 26), (-12, -2, 30), (12, 3, 28), (32, 8, 22))):        # ปอยหน้า
        add([(az * .8, 56, 20), (az * .9, 40, 25), (az, 24, 24), (az * 1.12 + 3, e1, 11)], w, 6, i + 1, root=.6)
    for s in (1, -1):                                               # จอน
        add([(s * 74, 26, 10), (s * 77, 10, 9), (s * 78, -8, 6), (s * 77, -24, 3)], 17, 5, 3)
    return parts


def apron(bib=(92, 1232), low=430, wide=1.0):
    """ผ้ากันเปื้อน: แผ่นอก + ชายหน้า + สายคล้องคอ"""
    f0 = lambda P: smin(smin(CL.tee_base(P), CL.tee_sdf(P), 6), CL.loft(P, CL.SK, 2) - 7, 10) - 5.5
    f = lambda P: f0(P) - 1.4 * np.sin(np.arctan2(P[:, 0], -P[:, 1]) * 15 + P[:, 2] / 70) * np.clip((1000 - P[:, 2]) / 200, 0, 1)
    v, t = sdf_mesh(f, (-262, -262, low - 20), (262, 20, 1262), 6.)
    v, t = decimated(v, t, .30)
    v = project(f, v, it=2, maxd=4)

    def out(P):
        z = P[:, 2]
        hw = np.interp(z, [low, 940, 1010, 1060, 1120, bib[1]], [205, 168, 146, bib[0] + 26, bib[0] + 8, bib[0]]) * wide
        return np.maximum.reduce([np.abs(P[:, 0]) - hw, z - bib[1] - 6 * (np.abs(P[:, 0]) / bib[0]) ** 2, low - z, (P[:, 1] - 14) * 1.])
    v, t = CL.levelcut(v, t, out)
    N = nrm(grad(f, v, 5.) * .5 + grad(f, v, 13.) * .5)
    n = len(v)
    parts = [dict(P=v, N=N, F=t, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)))]

    def strip(path, w, flat=True, ink=0., lift=1.6, code=(.5, .5)):
        q, nn, ff, uv = CL.pen(path, w, lift, f) if ink else (*ribbon_on(f, path, w, lift, flat), None)
        k = len(q)
        if uv is None:
            uv = np.zeros((k, 2))
        parts.append(dict(P=q, N=nrm(grad(f, q, 5.) * .5 + grad(f, q, 13.) * .5), F=ff, uv=uv, R=np.tile([*code, 0, 1.], (k, 1)), A=np.tile([0, 1, ink, 1.], (k, 1))))
    for s in (1, -1):
        strip([V(s * (bib[0] - 12) * (1 - .22 * u), -120 + 70 * u ** 2, bib[1] - 14 + 108 * u) for u in np.linspace(0, 1, 16)], 20, code=(.62, .5))
    a = np.linspace(-1.42, 1.42, 40)
    strip(np.c_[np.sin(a) * 150, -np.cos(a) * 112, np.full(40, 1000.)], 26, code=(.66, .5))
    zz = lambda x: np.full(len(x), 1.)
    x = np.linspace(-72, 72, 24)
    strip(np.c_[x, -160 * zz(x), 846 * zz(x)], 1.5, True, 1., 2.0)                # กระเป๋าหน้า
    for s in (1, -1):
        z = np.linspace(846, 716, 18)
        strip(np.c_[s * 72 * zz(z), -170 * zz(z), z], 1.5, True, 1., 2.0)
    strip(np.c_[x, -178 * zz(x), 716 * zz(x)], 1.5, True, 1., 2.0)
    P, N, F, b = [], [], [], 0
    for q in parts:
        P.append(q['P']), N.append(q['N']), F.append(q['F'] + b)
        b += len(q['P'])
    P = np.concatenate(P)
    z, w = P[:, 2], {}
    s, h = H.sstep(1040, 1150, z), H.sstep(900, 1030, z)
    k = H.sstep(560, 860, z)
    sd = H.sstep(-90, 90, P[:, 0])
    hip = 1 - h
    W = {'chest': s, 'spine': h * (1 - s), 'hips': hip * (.25 + .75 * k), 'leg_L': hip * (.75 - .75 * k) * sd, 'leg_R': hip * (.75 - .75 * k) * (1 - sd)}
    return dict(P=P, N=np.concatenate(N), F=np.concatenate(F), uv=np.concatenate([q['uv'] for q in parts]), R=np.concatenate([q['R'] for q in parts]), A=np.concatenate([q['A'] for q in parts]), W=W)


def person(name, hair, band, kind, bust=True):
    t0 = time.time()
    reset()
    HD.use(kind)
    HO = HD.HEAD
    rig = build_rig([])
    D = memo('arm84', ['ink_hand.py', 'sdf.py'], arm_data)
    sk, nl = mat('skin', '#e8b48c'), mat('nail', '#e0a08c')
    for s in 'LR':
        make_arm(D, s, rig, sk, nl)
    make('face', memo('face_' + kind, ['ink_head.py', 'ink_cloth.py', 'sdf.py'], face_part, kind), rig, sk, HO)
    make('hair', merge(hair()), rig, mat('hair', '#4a3a34'), HO)
    make('headband', merge(band()), rig, mat('band', '#d8843c'), HO)
    CL.BUST = bust
    make('tee', memo('tee' if bust else 'tee_m', ['ink_cloth.py', 'sdf.py'], lambda: CL.tee(decimated)), rig, mat('tee', '#ffffff'))
    make('apron', apron(), rig, mat('apron', '#8a5a3c'))
    make('skirt', memo('skirt', ['ink_cloth.py', 'sdf.py'], lambda: CL.skirt(decimated)), rig, mat('skirt', '#6a5a7a'))
    make('legs', CL.legs(decimated), rig, sk)
    make('sandal', CL.sandal(decimated), rig, mat('sandal', '#7a4a30'))
    CL.BUST = True
    r = json.loads(rig['rig'])
    g = lambda v: [round(float(v[0]), 4), round(float(v[2]), 4), round(float(-v[1]), 4)]
    r['hang'], r['hangDir'] = [], {}
    base = np.array(SPINE['head'][0])
    r['mouth'] = g((V(0, -80, HD.K['mouth']) + HO) * MM - base)
    r['eye'] = g((V(0, -60, 0) + HO) * MM - base)
    rig['rig'] = json.dumps(r)
    print({o.name: len(o.data.polygons) for o in rig.children})
    export(os.path.join(MODELS, f'ink_{name}.glb'), [rig])
    print(name, round(time.time() - t0, 1), 's')


def auntie():
    person('auntie', auntie_hair, lambda: [headband((25, 21, -2), (48, 46, 24), 21), knot(V(0, 106, 0))], 'woman')


def uncle():
    person('uncle', uncle_hair, lambda: [headband((15, 11, -10), (32, 28, 8), 21, 2.0, 5), knot(V(8, 114, -8), 1.05)], 'man', False)


if __name__ == '__main__':
    for a in sys.argv[1:] or ['auntie', 'uncle']:
        globals()[a]()
