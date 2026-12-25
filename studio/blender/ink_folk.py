"""คนขายของในตลาด (ลายเส้น) -> assets/models/ink_auntie.glb, ink_uncle.glb
python ink_folk.py [auntie|uncle]   ใช้ร่างเดียวกับนางเอก (ink_body.py) เปลี่ยนโครงหน้า ทรงผม ผ้าโพกหัว ผ้ากันเปื้อน"""
from ink_body import *
from ink_hair import *
from ink_head import ribbon_on


def shape_face(q, jaw, cheek, neck):
    """ปรับโครงหน้า: กราม แก้ม คอ (เท่าของเดิม)"""
    P = q['P']
    k = 1 + (jaw - 1) * np.exp(-((P[:, 2] + 62) / 34) ** 2) + (cheek - 1) * np.exp(-((P[:, 2] + 28) / 26) ** 2)
    nk = np.clip((-84 - P[:, 2]) / 26, 0, 1)
    neck = 1 + (neck - 1) * np.clip((P[:, 2] + 150) / 24, 0, 1)          # ใต้คอเสื้อเท่าเดิม ไม่ทะลุผ้า
    front = np.clip((40 - P[:, 1]) / 60, 0, 1)
    P[:, 0] *= (1 + (k - 1) * front) * (1 - nk) + neck * nk
    P[:, 1] = P[:, 1] * (1 - nk) + (18 + (P[:, 1] - 18) * (1 + (neck - 1) * .7)) * nk
    return q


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


def auntie_hair():
    parts = [dict(cap(decimated), W=None)]
    parts[0]['W'] = {'head': np.ones(len(parts[0]['P']))}
    B0, r = V(0, 104, 66), 44.
    f = lambda P: ellip(P, B0, (r, r * .86, r * .92)) - 2.2 * np.sin(5 * np.arctan2(P[:, 0], P[:, 2] - B0[2]) + (P[:, 1] - B0[1]) * .06)
    parts.append(blob(f, B0 - 58, B0 + 58, 2.6, CODES[3], .3, (B0, V(0, .9, .4))))
    for s in (1, -1):                                       # ปอยข้างหู
        for az, el, x, y, z, w in ((66, 20, 72, -26, -46, 10), (74, 14, 74, -12, -34, 8)):
            q = fringe([(s * (az - 6), 44, 10), (s * az, el, 8.5), (s * az, -8, 7), ('p', s * x, y, z)], w, 4, CODES[int(az) % 7], n=20)
            q['W'] = {'head': np.ones(len(q['P']))}
            parts.append(q)
    for az, k in ((-34, 0), (-14, 2), (9, 5), (30, 1)):         # ผมหน้าเสยขึ้น
        q = fringe([(az, 30, 5), (az * 1.05, 44, 9), (az * .9, 62, 12), (az * .5, 78, 10)], 34, 6, CODES[k], n=22, root=.5)
        q['W'] = {'head': np.ones(len(q['P']))}
        parts.append(q)
    return parts


def uncle_hair():
    parts = [dict(cap(decimated), W=None)]
    parts[0]['W'] = {'head': np.ones(len(parts[0]['P']))}
    P = parts[0]['P']
    P[:] = P - np.clip(P[:, 1:2] - 96, 0, 99) * V(0, .92, .45)        # ไม่มีหางม้า
    rng = np.random.default_rng(6)
    def add(pts, w, h, k, **kw):
        q = fringe(pts, w, h, CODES[k % 8], n=22, **kw)
        q['W'] = {'head': np.ones(len(q['P']))}
        parts.append(q)
    for i, az in enumerate(np.linspace(-62, 62, 9)):                  # หน้าม้าสั้นชี้ฟู
        j = rng.normal(0, 3)
        add([(az * .6, 74, 11), (az * .86 + j, 56, 15), (az + j * 1.5, 41, 14), (az * 1.04 + j * 2.4, 29 + rng.normal(0, 3), 9)], 27, 7, i)
    for i, az in enumerate(np.linspace(75, 285, 13)):                 # ข้างและหลัง
        a = (az + 180) % 360 - 180
        j = rng.normal(0, 3)
        lo = np.interp(abs(a), [70, 100, 180], [-2, -10, -34])
        add([(a, 66, 10), (a + j, 40, 14), (a + j, 18, 13), (a + j * 2, lo, 5)], 31, 7, i + 2)
    for i in range(10):                                             # กระหม่อม
        a = i * 36 + rng.normal(0, 6)
        add([(a, 88, 9), (a, 76, 17), (a + 8, 62, 18), (a + 14, 50, 12)], 30, 8, i + 1)
    for s in (1, -1):                                               # จอน
        add([(s * 74, 30, 8), (s * 77, 12, 7), (s * 78, -4, 5), (s * 77, -16, 3)], 15, 4, 3)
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
        q, nn, ff = ribbon_on(f, path, w, lift, flat)
        k = len(q)
        parts.append(dict(P=q, N=nn, F=ff, uv=np.zeros((k, 2)), R=np.tile([*code, 0, 1.], (k, 1)), A=np.tile([0, 1, ink, 1.], (k, 1))))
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
    return dict(P=P, N=np.concatenate(N), F=np.concatenate(F), uv=np.zeros((b, 2)), R=np.concatenate([q['R'] for q in parts]), A=np.concatenate([q['A'] for q in parts]), W=W)


def person(name, hair, band, faceK, bust=True):
    t0 = time.time()
    reset()
    HO = HD.HEAD
    rig = build_rig([])
    D = memo('arm84', ['ink_hand.py', 'sdf.py'], arm_data)
    sk, nl = mat('skin', '#e8b48c'), mat('nail', '#e0a08c')
    for s in 'LR':
        make_arm(D, s, rig, sk, nl)
    make('face', shape_face(memo('face', ['ink_head.py', 'ink_cloth.py', 'sdf.py'], face_part), *faceK), rig, sk, HO)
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
    r['mouth'] = g((V(0, -80, -53) + HO) * MM - base)
    r['eye'] = g((V(0, -60, 0) + HO) * MM - base)
    rig['rig'] = json.dumps(r)
    print({o.name: len(o.data.polygons) for o in rig.children})
    export(os.path.join(MODELS, f'ink_{name}.glb'), [rig])
    print(name, round(time.time() - t0, 1), 's')


def auntie():
    person('auntie', auntie_hair, lambda: [headband((40, 27, 2), (60, 54, 30), 19.5), knot(V(0, 104, 4))], (1.075, 1.05, 1.06))


def uncle():
    person('uncle', uncle_hair, lambda: [headband((30, 19, -6), (47, 38, 14), 16.5, 2.0, 5), knot(V(8, 112, -4), 1.05)], (1.13, 1.05, 1.22), False)


if __name__ == '__main__':
    for a in sys.argv[1:] or ['auntie', 'uncle']:
        globals()[a]()
