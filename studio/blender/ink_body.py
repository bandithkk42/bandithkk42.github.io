"""ตัวละครลายเส้นอนิเมะ (สัดส่วนคนจริง) -> assets/models/ink_<ชื่อ>.glb
ใช้:  python ink_body.py [girl ...]     (ข้อมูลแกนข้อนิ้วเก็บไว้ในโมเดล เกมอ่านไปหมุนข้อให้ถูกแกน)

ข้อมูลต่อจุด:  _REGION (ลายเซ็นต์พื้นที่ 2 ค่า, -, น้ำหนักเส้น)   _PAINT (แดงระเรื่อ, ความโปร่ง 1=โล่ง, ชนิดรอยวาด 1=หมึก .5=เงา, -)
"""
import sys, json, time
from lib import *
import ink_hand as H
import ink_head as HD
import ink_hair as HR
import ink_cloth as CL
from sdf import V, nrm, smin, smax, rcone, ellip, axes, loft, grad, project, mesh as sdf_mesh, cavity

MM = .001
# ---------------- โครงกระดูก (เมตร, เบลนเดอร์: Z ขึ้น หันหน้า -Y)
SH = np.array([.152, .006, 1.300])
UP_, FO_ = H.UPPER * MM, H.FORE * MM
WR = SH + [UP_ + FO_, 0, 0]
SPINE = {'hips': ((0, 0, .900), (0, 0, 1.0)), 'spine': ((0, .004, 1.000), (0, 0, 1.12)), 'chest': ((0, .008, 1.130), (0, 0, 1.33)), 'neck': ((0, .024, 1.340), (0, .018, 1.40)), 'head': ((0, .016, 1.415), (0, .016, 1.62))}
LEG = {'leg': ((.082, .004, .870), (.086, -.006, .470)), 'shin': ((.086, -.006, .470), (.088, .012, .085)), 'foot': ((.088, .012, .085), (.090, -.10, .02))}
FN = ('thumb', 'index', 'middle', 'ring', 'pinky')


def build_rig(extra=()):
    arm = bpy.data.armatures.new('rig')
    o = bpy.data.objects.new('rig', arm)
    link(o)
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    E = arm.edit_bones

    def b(n, h, t, p=None):
        e = E.new(n)
        e.head, e.tail = Vector([float(x) for x in h]), Vector([float(x) for x in t])
        e.parent = E[p] if p else None
    b('root', (0, 0, 0), (0, .12, 0))
    b('hips', *SPINE['hips'], 'root')
    b('spine', *SPINE['spine'], 'hips')
    b('chest', *SPINE['chest'], 'spine')
    b('neck', *SPINE['neck'], 'chest')
    b('head', *SPINE['head'], 'neck')
    for s, S in ((1, '_L'), (-1, '_R')):
        m = np.array([s, 1, 1])
        b('clav' + S, V(.022, -.004, 1.318) * m, SH * m, 'chest')
        b('arm' + S, SH * m, (SH + [UP_, 0, 0]) * m, 'clav' + S)
        b('slv' + S, SH * m, (SH + [.12, 0, 0]) * m, 'clav' + S)          # แขนเสื้อ: หมุนตามต้นแขนแต่ไม่บิด
        E0, W0 = SH + [UP_, 0, 0], WR
        b('fore' + S, E0 * m, W0 * m, 'arm' + S)
        for k in (1, 2):
            p = E0 + (W0 - E0) * (k * .33)
            b(f'fore{k}' + S, p * m, (p + [.03, 0, 0]) * m, 'fore' + S)
        b('hand' + S, W0 * m, (W0 + [.085, 0, 0]) * m, 'fore' + S)
        for f in FN:
            J = H.finger_joints(f) * MM
            for k in range(3):
                b(f'{f}{k + 1}{S}', (WR + J[k]) * m, (WR + J[k + 1]) * m, f'{f}{k}{S}' if k else 'hand' + S)
        b('leg' + S, V(*LEG['leg'][0]) * m, V(*LEG['leg'][1]) * m, 'hips')
        b('shin' + S, V(*LEG['shin'][0]) * m, V(*LEG['shin'][1]) * m, 'leg' + S)
        b('foot' + S, V(*LEG['foot'][0]) * m, V(*LEG['foot'][1]) * m, 'shin' + S)
    for n, h, t, p in extra:
        b(n, h, t, p)
    bpy.ops.object.mode_set(mode='OBJECT')
    # แกนหมุนข้อนิ้ว (พิกัดเกม: x, z, -y) ของมือซ้าย; มือขวาเกมกลับด้านเอง
    g = lambda v: [round(float(v[0]), 5), round(float(v[2]), 5), round(float(-v[1]), 5)]
    o['rig'] = json.dumps({'axes': {f'{f}{k + 1}': g(H.finger_axis(f, k)) for f in FN for k in range(3)}, 'up': {f: g(H.finger_up(f)) for f in FN}, 'corr': {k: [c[0], round(c[2], 3)] for k, c in H.CORR.items()},
                           'tip': {f: g(H.finger_joints(f)[3] * MM) for f in FN}, 'sp0': H.SP0, 'height': 1.62})
    return o


def attr(o, name, A):
    a = o.data.attributes.new(name, 'FLOAT_COLOR', 'POINT')
    A = np.asarray(A, np.float32)
    a.data.foreach_set('color', A.ravel())


def skin(o, rig, W):
    n = len(o.data.vertices)
    tot = np.maximum(sum(W.values()), 1e-9)
    for b, w in W.items():
        w = w / tot
        g = o.vertex_groups.new(name=b)
        for i in np.nonzero(w > .003)[0]:
            g.add([int(i)], float(w[i]), 'REPLACE')
    o.parent = rig
    m = o.modifiers.new('Armature', 'ARMATURE')
    m.object = rig


def set_normals(o, N):
    o.data.normals_split_custom_set_from_vertices([tuple(map(float, n)) for n in N])


def decimated(v, t, ratio):
    o = mesh_obj('tmp', v, t)
    mod(o, 'DECIMATE', ratio=ratio)
    me = o.data
    me.calc_loop_triangles()
    P = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', P)
    F = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('vertices', F)
    bpy.data.objects.remove(o, do_unlink=True)
    return P.reshape(-1, 3), F.reshape(-1, 3)


REG = {'thumb': (.10, .10), 'index': (.95, .10), 'middle': (.10, .95), 'ring': (.95, .95), 'pinky': (.10, .45)}
MID = np.array([.52, .52])


def arm_data():
    """เมชแขน+มือซ้าย (มม., จุดศูนย์ที่ข้อมือ) ครบทั้งน้ำหนัก สีระเรื่อ รอยเส้น เล็บ และตัวแก้ทรง"""
    f = lambda P: H.arm_sdf(P)
    v, t = sdf_mesh(f, (-505, -80, -60), (196, 60, 60), 1.35)
    P, F = decimated(v, t, .20)
    P = project(f, P, it=4, maxd=2)
    keep = (P[F, 0].min(1) > -(H.FORE + H.UPPER) + 84)
    F = F[keep]
    used = np.unique(F)
    re = np.full(len(P), -1)
    re[used] = np.arange(len(used))
    P, F = P[used], re[F]
    N = grad(f, P, 2.2)                              # ใช้ช่วงกว้าง เงาจะเป็นรูปทรงสะอาดแบบวาด
    W = H.smooth_weights(H.weights(P), F, len(P), 12)
    C = {k: H.corrective(P, W, k) for k in H.CORR}
    ao_ = np.clip(cavity(f, P, grad(f, P, .5), (3, 6, 11)) * 1.25, 0, 1)
    # ลายเซ็นต์นิ้ว: ต่างนิ้วต่างค่า จางหายที่โคน -> มีเส้นระหว่างนิ้วแต่ไม่มีเส้นพาดโคนนิ้ว
    reg = np.tile(MID, (len(P), 1))
    blush = np.zeros(len(P))
    dist = {}
    for q in FN:
        J = H.finger_joints(q)
        d = np.min([np.linalg.norm(P - a - np.clip((P - a) @ nrm(b - a), 0, np.linalg.norm(b - a))[:, None] * nrm(b - a), axis=1) for a, b in zip(J[:-1], J[1:])], 0)
        dist[q] = d
    who = np.argmin(np.stack([dist[q] for q in FN]), 0)
    for i, q in enumerate(FN):
        J = H.finger_joints(q)
        s = (P - J[0]) @ nrm(J[1] - J[0])
        k = H.sstep(*((12, 22) if q != 'thumb' else (30, 46)), s) * (who == i)          # เริ่มมีเส้นตรงขอบพังผืดพอดี ปลายเส้นจึงไม่แตกเป็นฝอย
        reg = reg * (1 - k[:, None]) + np.array(REG[q]) * k[:, None]
        r = H.FING[q][3] if q != 'thumb' else H.TH_R
        up = H.finger_up(q)
        for c, a, w in ((J[3], 12, .55), (J[2] + up * r[2] * .8, 7, .24), (J[1] + up * r[1] * .8, 9, .32), (J[0] + up * r[0], 11, .20 if q != 'thumb' else .12)):
            blush = np.maximum(blush, w * np.exp(-(np.linalg.norm(P - c, axis=1) / a) ** 2) * ((who == i) | (a == 11)))
    blush = np.maximum(blush, .45 * np.exp(-(np.linalg.norm((P - V(-H.FORE, 26, 4)) / V(1.5, 1, 1), axis=1) / 17) ** 2))
    R = np.c_[reg, np.zeros(len(P)), np.ones(len(P))]
    A = np.c_[blush, ao_, np.zeros(len(P)), np.ones(len(P))]
    # รอยเส้น
    from scipy.spatial import cKDTree
    tree = cKDTree(P)
    PP, NN, FF, WW, RR, AA = [P], [N], [F], [{k: w for k, w in W.items()}], [R], [A]
    CC = {k: [c] for k, c in C.items()}
    base = len(P)
    keys = list(W)
    X = np.stack([W[k] for k in keys], 1)
    XX = [X]
    for path, frm, wd in H.strokes():
        q, n, ff = H.ribbon(path, V(*frm), wd)
        d, i = tree.query(q, 3)
        w = 1 / np.maximum(d, .05) ** 2
        w /= w.sum(1, keepdims=True)
        XX.append((X[i] * w[..., None]).sum(1))
        for k in CC:
            CC[k].append((C[k][i] * w[..., None]).sum(1))
        PP.append(q), NN.append(n), FF.append(ff + base)
        RR.append(R[i[:, 0]]), AA.append(np.tile([0, 1, 1, 1.], (len(q), 1)))
        base += len(q)
    X = np.concatenate(XX)
    out = dict(P=np.concatenate(PP), N=np.concatenate(NN), F=np.concatenate(FF), W={k: X[:, i] for i, k in enumerate(keys)}, R=np.concatenate(RR), A=np.concatenate(AA), C={k: np.concatenate(c) for k, c in CC.items()})
    nails = []
    for q in FN:
        p, n, ff, uv, b = H.nail(q)
        nails.append((p, n, ff, uv, b, np.array(REG[q])))
    out['nails'] = nails
    return out


def make_arm(D, side, rig, skin_m, nail_m, cutx=None):
    """cutx = ตัดต้นแขนส่วนที่อยู่ใต้เสื้อทิ้ง (มม. จากข้อมือ)"""
    s = 1 if side == 'L' else -1
    m = np.array([s, 1, 1.])
    P, F = D['P'], D['F']
    if s < 0:
        F = F[:, ::-1]
    o = mesh_obj('limb_' + side, (P * MM + WR) * m, F, [skin_m])
    attr(o, '_REGION', D['R'])
    attr(o, '_PAINT', D['A'])
    names = {k: k + '_' + side for k in D['W']}
    skin(o, rig, {names[k]: w for k, w in D['W'].items()})
    o.shape_key_add(name='Basis')
    for k, c in D['C'].items():
        kb = o.shape_key_add(name=k)
        kb.data.foreach_set('co', (((P + c) * MM + WR) * m).astype(np.float32).ravel())
    set_normals(o, D['N'] * m)
    PP, NN, FF, UU, RR, W, base = [], [], [], [], [], {}, 0
    n_all = sum(len(x[0]) for x in D['nails'])
    for p, n, ff, uv, b, r in D['nails']:
        PP.append((p * MM + WR) * m), NN.append(n * m), FF.append((ff if s > 0 else ff[:, ::-1]) + base), UU.append(uv)
        rr = np.clip(r + np.where(r > .5, -.28, .28), 0, 1)
        RR.append(np.c_[np.tile(rr, (len(p), 1)), np.zeros(len(p)), np.full(len(p), .62)])
        w = np.zeros(n_all)
        w[base:base + len(p)] = 1
        W[b + '_' + side] = w
        base += len(p)
    UV, FA = np.concatenate(UU), np.concatenate(FF)
    q = mesh_obj('nails_' + side, np.concatenate(PP), FA, [nail_m], uvs=(UV[FA.ravel()] * [.5, 1] + [.5, 0]))
    attr(q, '_REGION', np.concatenate(RR))
    skin(q, rig, W)
    set_normals(q, np.concatenate(NN))
    return o, q


def memo(name, files, fn, *args):
    """เก็บผลปั้นไว้ใช้ซ้ำ ถ้าโค้ดปั้นไม่เปลี่ยน (แก้ผมไม่ต้องปั้นแขนใหม่)"""
    import hashlib, inspect, pickle
    d = os.path.dirname(os.path.abspath(__file__))
    h = hashlib.md5(b''.join(open(os.path.join(d, f), 'rb').read() for f in files) + inspect.getsource(fn).encode()).hexdigest()[:12]
    c = os.path.join(d, '..', '.cache', 'ink')
    os.makedirs(c, exist_ok=True)
    p = os.path.join(c, f'part_{name}_{h}.pkl')
    if os.path.exists(p):
        return pickle.load(open(p, 'rb'))
    r = fn(*args)
    for o in os.listdir(c):
        if o.startswith(f'part_{name}_'):
            os.remove(os.path.join(c, o))
    pickle.dump(r, open(p, 'wb'))
    return r


def merge(parts):
    """รวมชิ้นส่วน dict หลายชิ้นเป็นเมชเดียว"""
    keys = sorted({k for q in parts for k in q['W']})
    b, F = 0, []
    for q in parts:
        F.append(q['F'] + b)
        b += len(q['P'])
    c = lambda k: np.concatenate([q[k] for q in parts])
    return dict(P=c('P'), N=c('N'), F=np.concatenate(F), uv=c('uv'), R=c('R'), A=c('A'), W={k: np.concatenate([np.broadcast_to(q['W'].get(k, 0.), len(q['P'])) for q in parts]) for k in keys})


def make(name, q, rig, m, off=(0, 0, 0)):
    o = mesh_obj(name, (q['P'] + V(*off)) * MM, q['F'], [m], uvs=q['uv'][q['F'].ravel()])
    attr(o, '_REGION', q['R'])
    attr(o, '_PAINT', q['A'])
    if 'H' in q:                     # ผมยาว: เส้นนำที่จุดนี้เกาะ
        attr(o, '_HAIR', q['H'])
    skin(o, rig, q['W'])
    set_normals(o, q['N'])
    return o


def face_part(kind, cloth=None):
    """หัว+คอ+หู พร้อมพิกัดแปะหน้าวาด   kind = โครงหน้าใน ink_head.KINDS"""
    HD.use(kind)
    f, s = (lambda P: HD.skin_sdf(P)), (lambda P: HD.skin_sdf(P, 0.))
    v, t = sdf_mesh(f, (-150, -100, -196), (150, 115, 125), 1.7)
    v, t = decimated(v, t, .16)
    v = project(f, v, it=3, maxd=2)
    # ผิวใต้เสื้อ: ตัดทิ้ง และดันเข้าในไม่ให้ทะลุผ้า
    HO = HD.HEAD
    v, t = CL.levelcut(v, t, lambda P: -(26 - 19 * H.sstep(46, 74, np.abs(P[:, 0]))) - CL.collar(P + HO))
    k = np.clip((14 - CL.collar(v + HO)) / 14, 0, 1)
    for _ in range(9):
        d = CL.tee_base(v + HO) + 7 + 4 * H.sstep(40, 70, np.abs(v[:, 0]))
        v = v - grad(CL.tee_base, v + HO, 3.) * (np.clip(d, 0, 9) * k)[:, None]
    N = grad(s, v, 7.)
    a = np.arctan2(v[:, 0], -(v[:, 1] - 8)) * 75
    uv = np.c_[(a + 105) / 210, (v[:, 2] + 80) / 126]
    hd = HD.head_sdf(v)
    off = np.maximum.reduce([H.sstep(70, 102, np.abs(a)), H.sstep(38, 50, v[:, 2]), H.sstep(-70, -84, v[:, 2]), H.sstep(.5, 2.5, hd), (v[:, 1] > 26) * 1.])      # 0 = ผืนหน้าที่แปะรอยวาด (< .5) ไล่ไปหา 1 เงาจึงกลืนกัน ไม่มีรอยหยัก
    n = len(v)
    ao_ = np.clip(cavity(s, v, grad(s, v, 2.), (8, 16, 30)) * 1.3, 0, 1)
    ao_ = np.where(hd < 1.5, 1, ao_)
    ao_ = ao_ + (1 - ao_) * H.sstep(24, 9, CL.collar(v + HO))              # ผิวตรงขอบคอเสื้อถูกดันเข้าใน: ไม่ลงเงาซอก ไม่งั้นเป็นจุดแดงเล็ก ๆ บนไหปลาร้า
    nk = loft(v, HD.neck_table(), 2)
    wh = np.maximum(H.sstep(-3, 9, nk - hd), H.sstep(-74, -30, v[:, 2]))
    wn = (1 - wh) * H.sstep(-166, -124, v[:, 2]) * (1 - H.sstep(40, 62, np.abs(v[:, 0])))              # โคนคอที่ผายไปหาบ่าไปกับอก หันคอแล้วผิวไม่ทะลุเสื้อ
    W = H.smooth_weights({'head': wh, 'neck': wn, 'chest': np.clip(1 - wh - wn, 0, 1)}, t, n, 14)
    if cloth is not None:                      # ผิวใต้เสื้อขยับไปกับเสื้อตรงนั้นเป๊ะ จึงไม่โผล่ทะลุตอนไหล่แกว่ง
        from scipy.spatial import cKDTree
        i, b = cKDTree(cloth['P']).query(v + HO)[1], H.sstep(-1, -8, CL.collar(v + HO))
        W = {k: W.get(k, np.zeros(n)) * (1 - b) + cloth['W'].get(k, np.zeros(len(cloth['P'])))[i] * b for k in {*W, *cloth['W']}}
    R = np.tile([.5, .5, 0, 1.], (n, 1))
    R[:, 0] -= .36 * (1 - W['head'])                     # คอคนละรหัสกับหน้า ไล่ทีละนิดใต้คาง: เส้นกรามจึงเต็มเส้นเสมอ
    parts = [dict(P=v, N=N, F=t, uv=uv, R=R, A=np.c_[np.zeros(n), ao_, np.zeros(n), off], W=W)]
    from scipy.spatial import cKDTree
    e, et = sdf_mesh(HD.ear_sdf, (50, -25, -50), (112, 50, 50), 1.1)
    e, et = decimated(e, et, .22)
    en = grad(HD.ear_sdf, e, 2.)
    eb = .55 * np.exp(-(((e - V(84, 22, 14)) / 12) ** 2).sum(1)) + .5 * np.exp(-(((e - V(80, 10, -24)) / 9) ** 2).sum(1))
    for sd in (1, -1):
        m = V(sd, 1, 1)
        k = len(e)
        parts.append(dict(P=e * m, N=en * m, F=et if sd > 0 else et[:, ::-1], uv=np.zeros((k, 2)), R=np.tile([.92, .92, 0, 1.], (k, 1)), A=np.c_[eb, np.ones(k), np.zeros(k), np.ones(k)], W={'head': np.ones(k)}))
    tree = cKDTree(v)
    for path, wd, kind in HD.head_strokes():
        ear = kind == 'ear'
        g = (lambda Q: HD.ear_sdf(np.abs(Q) * V(1, 0, 0) + Q * V(0, 1, 1))) if ear else f
        tap = wd * 1.15 * np.sin(np.pi * np.clip(np.linspace(0, 1, len(path)) * .84 + .10, 0, 1)) ** .8
        q, _, ff, luv = CL.pen(path, tap, .15, g, 1.5)
        nn = grad(g, q, 2.) if ear else grad(s, q, 7.)              # แสงเงาบนแถบ = ผิวรอบ ๆ
        if not ear:                            # เส้นที่อยู่ใต้เสื้อไม่ต้องวาด
            ff = ff[(CL.collar(q + HO) > 1)[ff].all(1)]
        k = len(q)
        i = tree.query(q)[1]
        parts.append(dict(P=q, N=nn, F=ff, uv=luv, R=np.tile([.92, .92, 0, 1.] if ear else [.14, .5, 0, 1.], (k, 1)), A=np.c_[np.zeros(k), np.ones(k) if ear else ao_[i], np.ones(k), np.ones(k)], W={'head': np.ones(k)} if ear else {b: w[i] for b, w in W.items()}))
    return merge(parts)


def girl():
    t0 = time.time()
    reset()
    HO = HD.HEAD
    HD.use('girl')
    rig = build_rig([])
    D = memo('arm84', ['ink_hand.py', 'sdf.py'], arm_data)
    print('แขน', round(time.time() - t0, 1), 's')
    sk, nl = mat('skin', '#f8cbaa'), mat('nail', '#f2b0a8')
    for s in 'LR':
        make_arm(D, s, rig, sk, nl)
    tee = memo('tee', ['ink_cloth.py', 'sdf.py'], lambda: CL.tee(decimated))
    make('face', memo('face_girl', ['ink_head.py', 'ink_cloth.py', 'sdf.py'], face_part, 'girl', tee), rig, sk, HO)
    import ink_mane as MN
    M = MN.mane()
    make('hair', MN.merge_mane(M), rig, mat('hair', '#33201f'), HO)
    print('หัว', round(time.time() - t0, 1), 's')
    make('tee', tee, rig, mat('tee', '#ffffff'))
    make('skirt', memo('skirt', ['ink_cloth.py', 'sdf.py'], lambda: CL.skirt(decimated)), rig, mat('skirt', '#d9b9a8'))
    make('legs', CL.legs(decimated), rig, sk)
    make('sandal', CL.sandal(decimated), rig, mat('sandal', '#7a4a30'))
    r = json.loads(rig['rig'])
    g = lambda v: [round(float(v[0]), 4), round(float(v[2]), 4), round(float(-v[1]), 4)]
    r['mane'] = M.export(lambda P: [x for p in P for x in g((p + HO) * MM)], lambda U: [x for u in U for x in g(u)])      # เส้นนำของผม (เกมคำนวณการแกว่ง)
    base = np.array(SPINE['head'][0])
    r['mouth'] = g((V(0, -80, HD.K['mouth']) + HO) * MM - base)
    r['eye'] = g((V(0, -60, 0) + HO) * MM - base)
    rig['rig'] = json.dumps(r)
    print({o.name: len(o.data.polygons) for o in rig.children})
    export(os.path.join(MODELS, 'ink_girl.glb'), [rig])
    print(round(time.time() - t0, 1), 's')


if __name__ == '__main__':
    for a in sys.argv[1:] or ['girl']:
        globals()[a]()
