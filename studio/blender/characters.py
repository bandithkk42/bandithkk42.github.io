"""ปั้นตัวละครทั้งหมด (เชฟ + คนในตลาด) -> assets/models/char_<name>.glb
ใช้:  python characters.py [chef butcher ...] [--preview DIR]
"""
import sys
from lib import *

# ---------------- สัดส่วนกระดูก (ใช้ร่วมกันทุกตัว เพื่อให้ท่าทางใช้ซ้ำได้)
SH = np.array([.150, 0, .862])     # ไหล่ซ้าย (+X)
UP, FO = .215, .205                # ต้นแขน / ปลายแขน
WR = SH + [UP + FO, 0, 0]
HEAD_C = np.array([0, -.005, 1.205])
HR = np.array([.262, .246, .252])  # รัศมีหัว
LEG_X = .082
FINGERS = {  # โคน(จากข้อมือ), ทิศ, ความยาวข้อ, รัศมีโคน/ปลาย
    'thumb': ((.020, -.027, -.006), (.60, -.74, -.20), (.034, .027, .022), .0142, .0112),
    'index': ((.076, -.0305, .001), (1, -.10, 0), (.027, .020, .016), .0122, .0101),
    'middle': ((.080, -.0100, .002), (1, -.02, 0), (.030, .022, .017), .0125, .0103),
    'ring': ((.077, .0108, .001), (1, .06, 0), (.027, .020, .016), .0120, .0100),
    'pinky': ((.070, .0300, -.001), (1, .16, 0), (.021, .016, .014), .0108, .0092),
}


HS = 1.17   # มือโตกว่าสัดส่วนจริงนิด ๆ แบบการ์ตูน
FINGERS = {k: (tuple(HS * v for v in b), d, tuple(HS * v for v in L), r0 * HS, r1 * HS) for k, (b, d, L, r0, r1) in FINGERS.items()}


def finger_joints(f):
    b, d, L, _, _ = FINGERS[f]
    d = np.array(d, float)
    d /= np.linalg.norm(d)
    p = [np.array(b, float)]
    for l in L:
        p.append(p[-1] + d * l)
    return np.array(p)


# ---------------- armature
def build_rig():
    arm = bpy.data.armatures.new('rig')
    ao_ = bpy.data.objects.new('rig', arm)
    link(ao_)
    only(ao_)
    bpy.ops.object.mode_set(mode='EDIT')
    E = arm.edit_bones

    def b(n, h, t, p=None):
        e = E.new(n)
        e.head, e.tail = Vector(h), Vector(t)
        e.parent = E[p] if p else None
        e.use_deform = True
        return e
    b('root', (0, 0, 0), (0, .12, 0))
    b('hips', (0, 0, .43), (0, 0, .53), 'root')
    b('spine', (0, 0, .53), (0, 0, .69), 'hips')
    b('chest', (0, 0, .69), (0, 0, .90), 'spine')
    b('neck', (0, 0, .90), (0, 0, .965), 'chest')
    b('head', (0, 0, .965), (0, 0, 1.46), 'neck')
    for s, S in ((1, '_L'), (-1, '_R')):
        m = np.array([s, 1, 1])
        b('arm' + S, SH * m, (SH + [UP, 0, 0]) * m, 'chest')
        b('fore' + S, (SH + [UP, 0, 0]) * m, WR * m, 'arm' + S)
        b('hand' + S, WR * m, (WR + [.085, 0, 0]) * m, 'fore' + S)
        for f in FINGERS:
            J = finger_joints(f)
            for k in range(3):
                b(f'{f}{k + 1}{S}', (WR + J[k]) * m, (WR + J[k + 1]) * m, f'{f}{k}{S}' if k else 'hand' + S)
        b('leg' + S, (LEG_X * s, 0, .43), (LEG_X * s, -.004, .245), 'hips')
        b('shin' + S, (LEG_X * s, -.004, .245), (LEG_X * s, 0, .07), 'leg' + S)
        b('foot' + S, (LEG_X * s, 0, .07), (LEG_X * s, -.09, .02), 'shin' + S)
    bpy.ops.object.mode_set(mode='OBJECT')
    return ao_


def skin(o, rig, W):
    """W {bone: array น้ำหนักต่อจุด}"""
    tot = sum(W.values())
    for n, w in W.items():
        g = o.vertex_groups.new(name=n)
        w = w / np.maximum(tot, 1e-9)
        for i in np.nonzero(w > .004)[0]:
            g.add([int(i)], float(w[i]), 'REPLACE')
    o.parent = rig
    m = o.modifiers.new('Armature', 'ARMATURE')
    m.object = rig


def to_bone(o, rig, bone):
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = rig
    o.parent_type = 'BONE'
    o.parent_bone = bone
    bpy.context.view_layer.update()
    o.matrix_world = mw


def spine_w(z):
    a = sstep(.47, .58, z)
    b_ = sstep(.63, .76, z)
    return {'hips': 1 - a, 'spine': a * (1 - b_), 'chest': b_}


# ---------------- ลำตัว
TORSO = [(.345, .02), (.36, .105), (.40, .160), (.47, .176), (.56, .172), (.66, .162), (.76, .150), (.83, .132), (.88, .102), (.912, .066), (.935, .052)]


def torso_r(z, fat=1.):
    zz, rr = np.array(TORSO).T
    q = catmull(np.array(TORSO), 90)
    r = np.interp(z, q[:, 0], q[:, 1])
    belly = np.exp(-((z - .56) / .12) ** 2) * (fat - 1)
    return r * (1 + (fat - 1) * .55 + belly * .6)


DEPTH = .84


def hand_mesh(side, skin_m, nail_m, scale=1.):
    parts = []
    # ฝ่ามือ: ก้อนมน ๆ
    def pb(c, r):
        parts.append(ball('p', 1, tuple(HS * v for v in c), tuple(HS * v for v in r), 28))
    pb((.040, 0, 0), (.046, .040, .0195))
    pb((.062, 0, .001), (.028, .0395, .0175))
    pb((.030, -.020, -.006), (.030, .021, .0175))   # โคนนิ้วโป้ง
    pb((.032, .020, -.005), (.032, .018, .0165))
    parts.append(capsule('w', (-.060, 0, -.001), (.018, 0, 0), .0225 * HS, .0240 * HS, 20, flat=.86))
    for f in FINGERS:
        J = finger_joints(f)
        _, _, _, r0, r1 = FINGERS[f]
        t = np.linspace(0, 1, 16)
        P = np.array([J[0] + (J[3] - J[0]) * x for x in t])
        # ข้อนิ้วป่องเล็กน้อย
        L = np.linalg.norm(J - J[0], axis=1) / np.linalg.norm(J[3] - J[0])
        R = r0 + (r1 - r0) * t
        for k in (1, 2):
            R = R * (1 + .045 * np.exp(-((t - L[k]) / .07) ** 2))
        R[-1] *= .97
        back = J[0] - (J[1] - J[0]) * .55
        parts.append(tube(f, np.vstack([back, P]), np.concatenate([[r0 * .95], R]), 18))
    o = remesh(parts, .0021, 'hand' + side, smooth=5, factor=.45, dec=.22, mats=[skin_m])
    # เล็บ
    nails = []
    for f in FINGERS:
        J = finger_joints(f)
        _, d, L, r0, r1 = FINGERS[f]
        d = np.array(d, float)
        d /= np.linalg.norm(d)
        up = np.array([0, 0, 1.])
        if f == 'thumb':
            up = np.array([.45, .25, .85])
        up = up - d * np.dot(up, d)
        up /= np.linalg.norm(up)
        sd = np.cross(d, up)
        c = J[3] - d * .0015 + up * r1 * .60
        n = ball('n' + f, 1, (0, 0, 0), (r1 * .80, r1 * .66, r1 * .46), 18, [nail_m])
        M = np.array([d, -sd, up]).T
        n.data.transform(Matrix(np.vstack([np.hstack([M, c[:, None]]), [0, 0, 0, 1]]).tolist()))
        nails.append(n)
    o = join([o, *nails], 'hand' + side)
    if scale != 1:
        warp(o, lambda P: P * scale)
    return o


def hand_weights(P):
    """P: พิกัดเทียบข้อมือ"""
    n = len(P)
    W = {'hand': np.ones(n)}
    best = np.full(n, 1e9)
    who = np.full(n, -1)
    names = list(FINGERS)
    info = {}
    for k, f in enumerate(names):
        J = finger_joints(f)
        d = (J[3] - J[0]) / np.linalg.norm(J[3] - J[0])
        s = (P - J[0]) @ d
        dist = np.linalg.norm(P - J[0] - np.clip(s, -.004, 1)[:, None] * d, axis=1) / FINGERS[f][3]
        info[f] = (s, np.linalg.norm(J - J[0], axis=1))
        m = dist < best
        best[m], who[m] = dist[m], k
    for k, f in enumerate(names):
        s, L = info[f]
        me = (who == k).astype(float)
        a0 = sstep(-.012, .008, s) * me if f != 'thumb' else sstep(-.010, .014, s) * me
        a1 = sstep(L[1] - .007, L[1] + .007, s)
        a2 = sstep(L[2] - .006, L[2] + .006, s)
        W[f + '1'] = a0 * (1 - a1)
        W[f + '2'] = a0 * a1 * (1 - a2)
        W[f + '3'] = a0 * a1 * a2
        W['hand'] = W['hand'] - a0
    W['hand'] = np.clip(W['hand'], 0, 1)
    f = sstep(.026, -.036, P[:, 0])      # ข้อมืองอเป็นช่วงยาว ไม่หักพับ
    W['fore'] = W['hand'] * f
    W['hand'] = W['hand'] * (1 - f)
    return W


def on_head(az, el, k=1.):
    """จุดบนหัวจากมุม: az 0=หน้า, + = ซ้ายตัวละคร(+X); el = เงย (องศา)"""
    a, e = np.radians(az), np.radians(el)
    return HEAD_C + HR * k * np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)])


def head_warp(P, c=HEAD_C):
    """จากวงรี -> หัวมีแก้ม คางเรียว"""
    q = (P - c) / HR
    x, y, z = q.T
    low = sstep(.05, -1., z)
    sx = 1 - .17 * low ** 1.2 + .055 * np.exp(-((z + .38) / .30) ** 2)
    sy = 1 - .10 * low
    front = np.clip(-y, 0, 1)
    z2 = z * (1 - .05 * low)
    y2 = y * sy + .055 * front ** 3 * np.exp(-((z - .02) / .55) ** 2) * 1.   # หน้าแบนลงเล็กน้อย
    return np.stack([x * sx, y2, z2], 1) * HR + c


def face_patch(name, tree, cx, cz, hw, hh, n=22, lift=.0014, bulge=0., mats=None):
    """แผ่นหน้าโค้งตามหัว ใช้วาดตา/ปากด้วยเชดเดอร์ในเกม"""
    P = np.zeros((n, n, 3))
    for j in range(n):
        for i in range(n):
            u, v = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1
            x, z = cx + u * hw, cz + v * hh
            hit = tree.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))
            p, nn = hit[0], hit[1]
            if p is None:
                p, nn = Vector((x, 0, z)), Vector((0, -1, 0))
            r = min(u * u + v * v, 1)
            P[j, i] = np.array(p) + np.array(nn) * (lift + bulge * (1 - r) ** .8)
    return grid_mesh(name, P, mats)


# ---------------- ผม
def hair_lock(pts, r0, r1, n=14, flat=.62, rmid=None):
    """ปอยผมบนหัว: pts [(az,el,k)...]"""
    q = catmull(np.array([on_head(*p) for p in pts]), n)
    t = np.linspace(0, 1, n)
    rm = rmid or r0 * 1.05
    R = np.where(t < .4, r0 + (rm - r0) * t / .4, rm + (r1 - rm) * ((t - .4) / .6) ** 1.25)
    return tube('lock', q, R, 14, flat=flat, normal0=np.array(q[0] - HEAD_C))


def hair_short(mt):
    P = [ball('scalp', 1, tuple(HEAD_C + [0, .052, .034]), tuple(HR * [1.045, 1.035, 1.02]), 48)]
    # หน้าม้าปัดข้าง
    P += [
        hair_lock([(18, 78, 1.04), (4, 58, 1.09), (-16, 38, 1.085), (-30, 22, 1.055)], .050, .010),
        hair_lock([(20, 78, 1.04), (14, 56, 1.09), (2, 37, 1.090), (-8, 24, 1.062)], .050, .010),
        hair_lock([(24, 76, 1.04), (28, 54, 1.09), (24, 37, 1.090), (16, 25, 1.062)], .048, .010),
        hair_lock([(30, 76, 1.04), (44, 52, 1.09), (44, 35, 1.085), (38, 20, 1.055)], .046, .009),
        hair_lock([(10, 80, 1.04), (-24, 58, 1.09), (-44, 38, 1.085), (-52, 18, 1.050)], .048, .009),
    ]
    # ข้างแก้ม + หลัง
    for s in (1, -1):
        P += [
            hair_lock([(s * 40, 74, 1.03), (s * 64, 46, 1.075), (s * 72, 16, 1.07), (s * 71, -12, 1.045)], .046, .009),
            hair_lock([(s * 60, 74, 1.03), (s * 88, 40, 1.085), (s * 98, 6, 1.085), (s * 100, -24, 1.055)], .052, .011),
            hair_lock([(s * 100, 72, 1.03), (s * 120, 36, 1.095), (s * 126, 0, 1.095), (s * 124, -36, 1.05)], .058, .012),
            hair_lock([(s * 150, 72, 1.03), (s * 152, 36, 1.095), (s * 154, -2, 1.095), (s * 150, -42, 1.04)], .060, .012),
        ]
    P.append(hair_lock([(180, 74, 1.03), (180, 36, 1.10), (180, -4, 1.095), (180, -46, 1.03)], .062, .013))
    # ปอยเด้งบนหัว
    top = [on_head(0, 88, 1.02), on_head(0, 88, 1.14), on_head(-60, 80, 1.24), on_head(-80, 72, 1.27)]
    P.append(tube('sprout', catmull(np.array(top), 12), np.linspace(.020, .006, 12), 12))
    o = remesh(P, .0052, 'hair', smooth=7, factor=.5, dec=.16, mats=[mt])
    return o


def hair_bun(mt):
    P = [ball('scalp', 1, tuple(HEAD_C + [0, .046, .036]), tuple(HR * [1.045, 1.035, 1.02]), 48)]
    for a in (-62, -40, -18, 4, 26, 48, 66):
        P.append(hair_lock([(a * .35, 84, 1.03), (a * .8, 56, 1.07), (a * 1.1, 34, 1.062), (a * 1.45, 12, 1.045)], .046, .016))
    P.append(ball('bun', .105, tuple(HEAD_C + [0, .10, .285]), (1, 1, .9), 32))
    P.append(ball('bun2', .072, tuple(HEAD_C + [0, .075, .235]), (1.2, 1.1, .7), 28))
    return remesh(P, .0056, 'hair', smooth=7, dec=.16, mats=[mt])


def hair_curly(mt):
    rng = random.Random(3)
    P = [ball('scalp', 1, tuple(HEAD_C + [0, .050, .036]), tuple(HR * [1.05, 1.04, 1.02]), 48)]
    for i in range(70):
        az = rng.uniform(-180, 180)
        el = rng.uniform(-28, 88)
        if abs(az) < 62 and el < 40 or abs(az) < 80 and el < 14:
            continue
        P.append(ball('c', rng.uniform(.038, .058), tuple(on_head(az, el, 1.07)), (1, 1, 1), 16))
    return remesh(P, .0062, 'hair', smooth=6, dec=.18, mats=[mt])


def hair_side(mt):
    """หัวล้านกลาง ผมข้าง ๆ (คนขายเนื้อ)"""
    P = []
    for s in (1, -1):
        for a, e in ((82, 14), (92, 4), (104, 10), (116, 0), (128, 8), (142, 0), (156, 6), (172, 0), (96, 22), (120, 20), (146, 20), (170, 18)):
            P.append(ball('c', .050, tuple(on_head(s * a, e - 6, 1.01)), (1, 1, 1), 16))
    return remesh(P, .0062, 'hair', smooth=6, dec=.18, mats=[mt])


# ---------------- เสื้อผ้า / ของสวมใส่
def chef_hat(white, band):
    c = HEAD_C + [0, .026, .142]
    tilt = -.13
    P = [cyl('hb', .222, .085, (0, 0, 0), 48, .006, [white], r2=.214)]
    r = 7
    puffs = [ball('t0', .175, (0, 0, .215), (1.15, 1.15, .80), 36)]
    for i in range(r):
        a = i / r * math.tau + .2
        puffs.append(ball('t', .112, (.150 * math.cos(a), .150 * math.sin(a), .190 + .018 * math.sin(i * 2.3)), (1.05, 1.05, .98), 28))
    puffs.append(cyl('tb', .205, .14, (0, 0, .07), 40, .01))
    top = remesh(puffs, .0070, 'htop', smooth=9, dec=.16, mats=[white])
    h = join([P[0], top], 'hat')
    h.rotation_euler = (tilt, 0, 0)
    h.location = c
    apply_tf(h)
    return h


def straw_hat(mt, ribbon):
    c = HEAD_C + [0, .012, .135]
    pr = [(.0, .150), (.10, .148), (.165, .130), (.195, .085), (.206, .02), (.215, 0), (.27, -.012), (.335, -.022), (.345, -.026), (.335, -.034), (.27, -.026), (.20, -.012)]
    o = lathe('hat', pr[::-1], 56, [mt, ribbon], smooth_n=46, midx_fn=None)
    me = o.data
    for p in me.polygons:
        z = p.center.z
        r = math.hypot(p.center.x, p.center.y)
        p.material_index = 1 if .008 < z < .052 and r < .22 else 0
    o.rotation_euler = (-.08, 0, 0)
    o.location = c
    return apply_tf(o)


def cap_flat(mt):
    c = HEAD_C + [0, .01, .12]
    P = [ball('a', 1, (0, .01, .035), (.255, .25, .095), 40), ball('b', 1, (0, -.165, .005), (.165, .13, .030), 32)]
    o = remesh(P, .0065, 'hat', smooth=8, dec=.2, mats=[mt])
    o.location = c
    o.rotation_euler = (-.06, 0, 0)
    return apply_tf(o)


def head_scarf(mt):
    P = [ball('a', 1, tuple(HEAD_C + [0, .052, .038]), tuple(HR * [1.10, 1.08, 1.07]), 48),
         ball('k', .05, tuple(HEAD_C + [0, .245, -.09]), (1.2, .8, .8), 24),
         capsule('t1', tuple(HEAD_C + [.02, .25, -.10]), tuple(HEAD_C + [.07, .27, -.22]), .035, .045, 14, flat=.4),
         capsule('t2', tuple(HEAD_C + [-.02, .25, -.10]), tuple(HEAD_C + [-.07, .27, -.22]), .035, .045, 14, flat=.4)]
    return remesh(P, .0062, 'hat', smooth=7, dec=.16, mats=[mt])


def neck_scarf(mt, knot=True):
    a = np.linspace(0, math.tau, 40, endpoint=False)
    path = np.stack([.080 * np.sin(a), -.004 - .074 * np.cos(a), .925 + .010 * np.cos(a * 1) - .018 * (np.cos(a) > .5) * np.cos(a)], 1)
    P = []
    for i in range(40):
        P.append(ball('s', .030, tuple(path[i]), (1, 1, .82), 14))
    P += [ball('k', .030, (0, -.088, .888), (1.05, .85, .95), 20),
          capsule('t1', (.006, -.098, .878), (.050, -.122, .815), .014, .030, 14, flat=.38),
          capsule('t2', (-.006, -.098, .878), (-.044, -.126, .806), .014, .030, 14, flat=.38)]
    return remesh(P, .0040, 'scarf', smooth=5, dec=.18, mats=[mt])


def build(name, cfg, outdir=None):
    reset()
    rig = build_rig()
    fat = cfg.get('fat', 1.)
    skin_m = mat('skin', cfg['skin'], .55)
    nail_m = mat('nail', cfg.get('nail', '#ffd9cc'), .32)
    lip = mat('skin2', cfg.get('nose', '#f6ab90'), .5)
    hair_m = mat('hair', cfg['hair_col'], .55)
    A = mat('shirtA', cfg['shirt'][0], .82)
    B = mat('shirtB', cfg['shirt'][1], .82)
    pants = mat('pants', cfg['pants'], .85)
    shoe = mat('shoe', cfg['shoe'], .45)
    sole = mat('sole', cfg.get('sole', '#f6efe2'), .7)
    cuff = mat('cuff', cfg.get('cuff', cfg['shirt'][0]), .82)
    rigid, skinned = [], []

    # ---- ลำตัวลายขวาง
    stripes = cfg.get('stripes', True)
    period, dark = .050, .019
    zs = [.44]
    z = .452
    while z < .925:
        zs += [z, z + dark, z + dark + .004]
        z += period
    zs = sorted(set(round(v, 4) for v in zs if v < .93)) + [.932]
    dz = []
    for a, b in zip(zs, zs[1:]):
        k = max(1, int(round((b - a) / .009)))
        dz += [a + (b - a) * i / k for i in range(k)]
    dz.append(zs[-1])
    seg = 48
    ang = np.linspace(0, math.tau, seg, endpoint=False)
    rows = []
    for zz in dz:
        r = torso_r(zz, fat) + (.006 if zz < .47 else .004)
        rows.append(np.stack([r * np.cos(ang), r * np.sin(ang) * DEPTH, np.full(seg, zz)], 1))
    rows[0] = rows[0] * [.94, .94, 1]
    P = np.array(rows)

    def is_dark(j):
        zc = (dz[j] + dz[j + 1]) / 2
        return int(stripes and ((zc - .452) % period) < dark and zc > .452)
    t = grid_mesh('torso', P, [A, B], wrap_u=True, cap0=True, midx_fn=lambda i, j: is_dark(j))
    skin(t, rig, spine_w(coords(t)[:, 2]))
    skinned.append(t)
    # ---- กางเกง
    hz = np.linspace(.350, .475, 12)
    P = np.array([np.stack([(torso_r(q, fat)) * np.cos(ang), (torso_r(q, fat)) * np.sin(ang) * DEPTH, np.full(seg, q)], 1) for q in hz])
    h = grid_mesh('hipsm', P, [pants], wrap_u=True, cap0=True)
    skin(h, rig, {'hips': np.ones(len(h.data.vertices))})
    skinned.append(h)
    lr = .066 * (1 + (fat - 1) * .5)
    for s, S in ((1, '_L'), (-1, '_R')):
        zz = np.concatenate([np.linspace(.43, .125, 16), [.118, .100, .092]])
        rr = np.concatenate([np.linspace(lr * 1.18, lr * .98, 16), [lr * 1.09, lr * 1.11, lr * 1.02]])
        path = np.stack([np.full(len(zz), LEG_X * s), -.004 * np.sin((zz - .07) / .36 * math.pi), zz], 1)
        l = tube('leg' + S, path, rr, 26, [pants], cap_n=4)
        zv = coords(l)[:, 2]
        k = sstep(.205, .285, zv)
        skin(l, rig, {'leg' + S: k, 'shin' + S: 1 - k})
        skinned.append(l)
        # รองเท้าหัวมน
        f = remesh([ball('a', 1, (LEG_X * s, -.050, .040), (.060, .098, .044), 28),
                    ball('b', 1, (LEG_X * s, .006, .058), (.052, .054, .052), 28),
                    cyl('c', .046, .05, (LEG_X * s, .004, .068), 28, .006)], .0048, 'shoe' + S, smooth=5, dec=.2, mats=[shoe])
        warp(f, lambda P: np.stack([P[:, 0], P[:, 1], np.maximum(P[:, 2], .014)], 1))
        a_ = np.linspace(0, math.tau, 40, endpoint=False)
        q = shape('sole', [(.063 * abs(math.cos(v)) ** .85 * (1 if math.cos(v) > 0 else -1), .106 * abs(math.sin(v)) ** .85 * (1 if math.sin(v) > 0 else -1)) for v in a_], .022, .007, [sole], (LEG_X * s, -.040, .0112))
        f = join([f, q], 'shoe' + S)
        skin(f, rig, {'foot' + S: np.ones(len(f.data.vertices))})
        skinned.append(f)

        # ---- แขนเสื้อลาย + ปลายแขนพับ
        L = UP + FO
        R0 = .0560 * (1 + (fat - 1) * .55)
        xs = [-R0 * math.sin(v) for v in np.linspace(math.pi / 2 * .985, .12, 9)]
        x = -.0001
        while x < L - .055:
            xs += [x, x + dark, x + dark + .004]
            x += period
        xs = [v for v in xs if v < L - .052] + [L - .050]
        dx = []
        for a, b in zip(xs, xs[1:]):
            k = max(1, int(round((b - a) / .010)))
            dx += [a + (b - a) * i / k for i in range(k)]
        dx.append(xs[-1])
        dx = np.array(dx)
        u = np.clip(dx / L, 0, 1)
        rad = (.0560 + (.0400 - .0560) * u ** .8) * (1 + (fat - 1) * .55)
        rad = np.where(dx < 0, np.sqrt(np.maximum(R0 ** 2 - dx ** 2, 1e-7)), rad)
        sg = 28
        an = np.linspace(0, math.tau, sg, endpoint=False)
        P = np.array([np.stack([np.full(sg, SH[0] + q), rr_ * np.cos(an) * .96, SH[2] + rr_ * np.sin(an)], 1) for q, rr_ in zip(dx, rad)])
        sl = grid_mesh('sleeve' + S, P, [A, B], wrap_u=True, cap0=True, cap1=True,
                       midx_fn=lambda i, j: int(stripes and ((((dx[j] + dx[j + 1]) / 2) + .0001) % period) < dark and dx[j] >= 0))
        # ปลายแขนพับ
        rc = rad[-1]
        cu = lathe('cuff' + S, [(rc * .82, -.052), (rc * 1.10, -.056), (rc * 1.19, -.048), (rc * 1.20, -.026), (rc * 1.12, -.018), (rc * .90, -.018), (rc * .74, -.024)], 28, [cuff], smooth_n=22, axis='X')
        cu.location = tuple(WR)
        apply_tf(cu)
        sl = join([sl, cu], 'sleeve' + S)
        if s < 0:
            warp(sl, lambda P: P * [-1, 1, 1])
            sl.data.flip_normals()
        xx = np.abs(coords(sl)[:, 0]) - SH[0]
        k = sstep(UP - .045, UP + .045, xx)
        skin(sl, rig, {'arm' + S: 1 - k, 'fore' + S: k})
        skinned.append(sl)
        # ---- มือ
        hd = hand_mesh(S, skin_m, nail_m)
        W = hand_weights(coords(hd))
        warp(hd, lambda P: (P + WR) * [s, 1, 1])
        if s < 0:
            hd.data.flip_normals()
        skin(hd, rig, {k + S: v for k, v in W.items()})
        skinned.append(hd)

    # ---- คอ
    n = tube('neckm', [(0, 0, .88), (0, 0, .93), (0, -.002, 1.0)], [.056, .052, .056], 24, [skin_m], caps=False)
    rigid.append((n, 'neck'))

    # ---- หัว
    hd = ball('headm', 1, tuple(HEAD_C), tuple(HR), 64, [skin_m])
    apply_tf(hd)
    warp(hd, head_warp)
    P = coords(hd)
    tree = BVHTree.FromPolygons(P.tolist(), [tuple(p.vertices) for p in hd.data.polygons])
    col = np.ones((len(P), 3))
    for s in (1, -1):
        c = np.array([s * .148, -.20, HEAD_C[2] - .072])
        d = np.linalg.norm((P - c) * [1, .8, 1.25], axis=1)
        k = np.exp(-(d / .046) ** 2) * cfg.get('blush', .62)
        col = mix(col, np.array([1.0, .70, .69]), k)
    vcol(hd, col)
    ears = []
    for s in (1, -1):
        e = remesh([ball('e', 1, (s * .258, .012, HEAD_C[2] - .025), (.022, .044, .052), 24),
                    ball('e2', 1, (s * .240, .010, HEAD_C[2] - .030), (.030, .030, .036), 20)], .0042, 'ear', smooth=4, dec=.6, mats=[skin_m])
        i = ball('ei', 1, (s * .276, -.004, HEAD_C[2] - .025), (.006, .022, .029), 18, [lip])
        i.rotation_euler = (0, 0, s * -.25)
        for q in (e, i):
            vcol(q, np.ones((len(q.data.vertices), 3)))
        ears += [e, i]
    nose = ball('nose', 1, (0, tree.ray_cast(Vector((0, -2, HEAD_C[2] - .040)), Vector((0, 1, 0)))[0].y - .004, HEAD_C[2] - .040), (.0185, .016, .0145), 24, [lip])
    if cfg.get('big_nose'):
        warp(nose, lambda P: P * cfg['big_nose'])
    hd = join([hd, *ears], 'headm')
    hd.shape_key_add(name='Basis')
    P = coords(hd)
    for s, nme in ((1, 'puffL'), (-1, 'puffR')):
        d = np.linalg.norm((P - [s * .150, -.165, HEAD_C[2] - .120]) * [1, .9, 1.1], axis=1)
        k = np.exp(-(d / .070) ** 2)[:, None]
        q = P + np.array([s * .55, -.80, -.05]) * .026 * k
        hd.shape_key_add(name=nme).data.foreach_set('co', q.astype(np.float32).ravel())
    rigid.append((hd, 'head'))
    nose.name = 'nose'
    rigid.append((nose, 'head'))
    vcol(nose, np.ones((len(nose.data.vertices), 3)))

    # ---- แผ่นตา ปาก (เชดเดอร์ในเกมวาดให้ขยับได้)
    face_m = mat('face', '#ffffff', .3)
    ez = HEAD_C[2] + .012
    for s, S in ((1, '_L'), (-1, '_R')):
        e = face_patch('eye' + S, tree, s * .098, ez, .066, .080, 24, .0012, .0045, [face_m])
        rigid.append((e, 'head'))
    m = face_patch('mouth', tree, 0, HEAD_C[2] - .112, .086, .062, 26, .0012, 0, [face_m])
    rigid.append((m, 'head'))
    # คิ้ว
    for s, S in ((1, '_L'), (-1, '_R')):
        pts = []
        for i in range(9):
            t_ = i / 8
            x = s * (.062 + .072 * t_)
            z_ = HEAD_C[2] + .102 + .016 * math.sin(t_ * math.pi * .9) - .010 * t_
            p = tree.ray_cast(Vector((x, -2, z_)), Vector((0, 1, 0)))
            pts.append(np.array(p[0]) + np.array(p[1]) * .003)
        w = np.interp(np.linspace(0, 1, 9), [0, .3, .7, 1], [.0068, .0108, .0100, .0042]) * cfg.get('brow', 1.)
        b_ = tube('brow' + S, pts, w, 12, [hair_m], flat=.55, normal0=(0, -1, 0))
        c = coords(b_).mean(0)
        warp(b_, lambda P: P - c)
        b_.location = tuple(c)
        rigid.append((b_, 'head'))

    # ---- ผม หมวก เครื่องแต่งตัว
    hair = {'short': hair_short, 'bun': hair_bun, 'curly': hair_curly, 'side': hair_side}[cfg['hair']](hair_m)
    P = coords(hair)
    tn = fbm(P * [22, 22, 9], 3, 5)
    g = np.clip((P[:, 2] - (HEAD_C[2] - .15)) / .42, 0, 1)
    vcol(hair, np.clip((.86 + .10 * g + .16 * (tn - .5))[:, None] * np.ones(3), 0, 1))
    rigid.append((hair, 'head'))
    white = mat('hatcloth', '#fbf8f1', .85)
    if cfg.get('chef_hat'):
        rigid.append((chef_hat(white, white), 'head'))
    if cfg.get('straw_hat'):
        rigid.append((straw_hat(mat('straw', '#ecca7e', .8), mat('ribbon', cfg.get('ribbon', '#d8453e'), .6)), 'head'))
    if cfg.get('cap'):
        rigid.append((cap_flat(mat('capm', cfg['cap'], .85)), 'head'))
    if cfg.get('headscarf'):
        rigid.append((head_scarf(mat('hscarf', cfg['headscarf'], .8)), 'head'))
    if cfg.get('scarf'):
        rigid.append((neck_scarf(mat('scarf', cfg['scarf'], .75)), 'chest'))
    if cfg.get('mustache'):
        ms = []
        for s in (1, -1):
            ms.append(tube('m', catmull(np.array([(0, -.262, HEAD_C[2] - .066), (s * .035, -.266, HEAD_C[2] - .074), (s * .075, -.244, HEAD_C[2] - .078), (s * .108, -.222, HEAD_C[2] - .050)]), 12), np.interp(np.linspace(0, 1, 12), [0, .35, 1], [.016, .021, .005]), 14, flat=.8))
        rigid.append((remesh(ms, .0036, 'mustache', smooth=3, mats=[hair_m]), 'head'))
    if cfg.get('glasses'):
        gm = mat('glasses', cfg['glasses'], .3)
        gl = []
        for s in (1, -1):
            a = np.linspace(0, math.tau, 40, endpoint=False)
            c = np.array([s * .100, -.262, ez - .004])
            path = np.stack([c[0] + .066 * np.cos(a), c[1] + .012 + .030 * (np.abs(c[0] + .066 * np.cos(a)) / .16) ** 2, c[2] + .066 * np.sin(a)], 1)
            path = np.vstack([path, path[:1]])
            gl.append(tube('g', path, .0050, 10, [gm], caps=False))
            gl.append(tube('g', [(s * .166, -.226, ez), (s * .225, -.150, ez + .004), (s * .262, -.01, ez + .006)], .0042, 8, [gm]))
        gl.append(tube('g', [(-.036, -.254, ez + .004), (0, -.262, ez + .012), (.036, -.254, ez + .004)], .0045, 8, [gm]))
        rigid.append((join(gl, 'glassesm'), 'head'))

    if cfg.get('apron'):
        am = mat('apron', cfg['apron'], .88)
        at = mat('apronTrim', cfg.get('apron_trim', '#d8453e'), .8)
        nv, nu = 44, 25
        G = np.zeros((nv, nu, 3))
        for j in range(nv):
            v = j / (nv - 1)
            z_ = .285 + (.800 - .285) * v
            wa = np.interp(z_, [.285, .44, .54, .60, .70, .80], [78, 88, 86, 60, 46, 40])
            flare = .034 * sstep(.50, .285, z_)
            for i in range(nu):
                a = math.radians(-90 + (i / (nu - 1) * 2 - 1) * wa)
                r = max(torso_r(max(z_, .40), fat), .165 * fat if z_ < .5 else 0) + .0115 + flare * (1 + .16 * math.cos(i * 1.35))
                G[j, i] = (r * math.cos(a), r * math.sin(a) * (DEPTH + .02), z_)
        ap = grid_mesh('apron', G, [am, at], midx_fn=lambda i, j: int(j in (0, 1) or j >= nv - 3))
        mod(ap, 'SOLIDIFY', thickness=.005, offset=1)
        # กระเป๋า
        G2 = np.zeros((12, 13, 3))
        for j in range(12):
            z_ = .455 + .090 * j / 11
            for i in range(13):
                a = math.radians(-90 + (i / 12 * 2 - 1) * 26)
                r = torso_r(z_, fat) + .0185 + .012 * sstep(.50, .285, z_)
                G2[j, i] = (r * math.cos(a), r * math.sin(a) * (DEPTH + .02), z_)
        pk = grid_mesh('pocket', G2, [am, at], midx_fn=lambda i, j: int(j >= 9))
        mod(pk, 'SOLIDIFY', thickness=.004, offset=1)
        # สายคล้องคอ + สายเอว
        st = []
        for s in (1, -1):
            z0 = .792
            a = math.radians(-90 + s * 36)
            r = torso_r(z0, fat) + .012
            pts = [(r * math.cos(a), r * math.sin(a) * DEPTH, z0)]
            for (x_, y_, z_) in ((.088, -.072, .862), (.080, -.012, .912), (.050, .058, .915), (0, .072, .908)):
                q = max(1., (torso_r(z_, fat) + .008) / max(math.hypot(x_, y_ / DEPTH), 1e-4)) if z_ < .90 else 1.
                pts.append((s * x_ * q, y_ * q, z_ + (.006 if z_ > .9 else 0) + (fat - 1) * .02))
            st.append(tube('st', catmull(np.array(pts), 22), .0095, 8, [at], flat=.5))
        wb = []
        for q in np.linspace(0, math.tau, 48, endpoint=False):
            r = torso_r(.565, fat) + .010 + .0165 * sstep(.25, -.12, math.sin(q))
            wb.append((r * math.cos(q), r * math.sin(q) * (DEPTH + .02), .565))
        wb.append(wb[0])
        st.append(tube('wb', wb, .0125, 8, [at], caps=False, flat=.36, normal0=np.array(wb) * [1, 1, 0]))
        ap = join([ap, pk], 'apron')
        ao([ap], rays=28, dist=.10, strength=.55)
        for q in st:
            vcol(q, np.ones((len(q.data.vertices), 3)))
        ap = join([ap, *st], 'apron')
        skin(ap, rig, spine_w(coords(ap)[:, 2]))
        skinned.append(ap)

    # ---- AO + ผูกกระดูก
    all_ = [o for o, _ in rigid] + skinned
    body = [o for o in all_ if not o.name.startswith(('eye', 'mouth', 'brow', 'nose'))]
    hats = [o for o in body if o.name == 'hat']
    ao([o for o in body if o not in hats and o.name != 'apron'], rays=28, dist=.16, strength=.62, blockers=[], floor=0)
    # หมวก/ผ้ากันเปื้อนถอดได้ จึงอบแยก ไม่ให้เงาติดบนตัว
    for o in hats:
        ao([o], rays=28, dist=.10, strength=.55)
    for o, bone in rigid:
        to_bone(o, rig, bone)
    rig['kind'] = name
    print('TRIS', {o.name: tris([o]) for o in all_ if tris([o]) > 2500})
    export(os.path.join(MODELS, f'char_{name}.glb'), [rig])
    save_blend('char_' + name)
    if outdir:
        for lab, kw in {'front': dict(yaw=0, pitch=4), 'q': dict(yaw=35, pitch=10), 'back': dict(yaw=160, pitch=12)}.items():
            for o in rig.children:
                if o.name.startswith(('eye', 'mouth')):
                    o.hide_render = True
            preview(f'{outdir}/{name}_{lab}.png', target=(0, 0, .88), dist=3.6, fov=33, res=(520, 620), samples=16, **kw)


CAST = {
    'chef': dict(skin='#ffcfae', hair_col='#6b3f2a', hair='short', shirt=('#fbf7ee', '#25406b'), pants='#7a5a44', shoe='#d8453e', scarf='#dd3b35',
                 apron='#fff6e4', apron_trim='#dd3b35', chef_hat=True, cuff='#fbf7ee'),
    'butcher': dict(skin='#f6b993', hair_col='#8d4a2c', hair='side', shirt=('#f7f2ea', '#c9423c'), pants='#4a4f63', shoe='#3b2f2b', fat=1.42, mustache=True,
                    apron='#f4efe6', apron_trim='#8f2f2c', straw_hat=True, ribbon='#8f2f2c', big_nose=1.5, brow=1.5, cuff='#f7f2ea'),
    'veggie': dict(skin='#e9b184', hair_col='#3d2a24', hair='bun', shirt=('#f6d36b', '#e9b93f'), pants='#5c7a52', shoe='#8a5a3a', fat=1.12, stripes=False,
                   apron='#7fae6b', apron_trim='#fff3d8', headscarf='#5f9e6e', glasses='#c4513f', cuff='#f6d36b'),
    'baker': dict(skin='#ffd3b6', hair_col='#d9d4cc', hair='bun', shirt=('#f3b7bd', '#e08f9b'), pants='#6d5a7a', shoe='#8a4a55', fat=1.2, stripes=False,
                  apron='#fffaf0', apron_trim='#e08f9b', cuff='#fffaf0'),
    'walker1': dict(skin='#c98d63', hair_col='#2c2222', hair='curly', shirt=('#58a6a0', '#3b7f7c'), pants='#3e4a6b', shoe='#e9e2d4', fat=1.0, cuff='#58a6a0'),
    'walker2': dict(skin='#ffd0b0', hair_col='#c98a3f', hair='short', shirt=('#c76a8a', '#a94d70'), pants='#e8dcc6', shoe='#6b4a8a', fat=1.05, stripes=False, cuff='#c76a8a'),
}

if __name__ == '__main__':
    a = sys.argv[1:]
    pv = a[a.index('--preview') + 1] if '--preview' in a else None
    names = [x for x in a if x in CAST] or list(CAST)
    for n in names:
        build(n, CAST[n], pv)
