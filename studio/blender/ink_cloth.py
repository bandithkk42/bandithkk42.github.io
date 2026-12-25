"""เสื้อยืดกับกระโปรง (มม. จากพื้น): ปั้นในท่าแขนห้อยทำงาน แล้วกลับไปท่าตั้งต้น จะได้รอยพับสวยในท่าที่ใช้จริง"""
import numpy as np
import bmesh
from lib import mesh_obj, bpy
import ink_hand as H
from sdf import V, nrm, smin, smax, rcone, ellip, loft, grad, project, mesh as sdf_mesh, cavity
from ink_head import on_surface, ribbon_on
from ink_hand import _bez, sstep

SHm = V(152, 6, 1300)
D = nrm(V(.34, -.24, -.91))            # ทิศต้นแขนในท่าที่ปั้น
HEM = 142.                             # ความยาวแขนเสื้อ
TEE = np.array([(840, 0, 4, 168, 117), (900, 0, 4, 160, 111), (960, 0, 4, 149, 103), (1020, 0, 4, 139, 97), (1080, 0, 3, 137, 95), (1140, 0, 0, 142, 99), (1190, 0, -2, 146, 101), (1235, 0, 2, 143, 97), (1275, 0, 8, 128, 84), (1305, 0, 12, 104, 70), (1335, 0, 16, 82, 61), (1370, 0, 20, 62, 52)], float)

# รอยพับ: (จุดเริ่ม, จุดจบ, สูง, กว้าง, ด้านที่เป็นร่อง)
FOLD = [((132, -44, 1246), (74, -108, 1204), 5, 12, 1), ((138, -30, 1214), (88, -100, 1118), 6, 13, 1), ((126, -50, 1096), (58, -98, 1030), 6, 14, 1), ((136, -26, 1040), (66, -104, 972), 7, 14, 1), ((58, -108, 1166), (50, -98, 1010), 4, 14, 1), ((104, -84, 978), (112, -96, 872), 7, 14, -1), ((44, -104, 962), (52, -112, 862), 5, 15, 1),
        ((134, 40, 1240), (86, 92, 1180), 5, 13, -1), ((130, 52, 1080), (60, 98, 1020), 6, 15, -1), ((118, 78, 980), (110, 96, 870), 7, 15, 1)]
FOLD = [(V(*a), V(*b), h, r, s) for a, b, h, r, s in FOLD]
FOLDS = FOLD + [(a * V(-1, 1, 1) + V(3, 0, 9), b * V(-1, 1, 1) + V(-7, 0, -8), h * .92, r, -s) for a, b, h, r, s in FOLD]


BUST = True                            # ผู้ชาย: ปิด


def tee_base(P):
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    d = loft(P, TEE, 2)
    d = smin(d, ellip(Q, (56, -58, 1194), (54, 42, 48)), 46) if BUST else smin(d, ellip(Q, (60, -30, 1206), (74, 62, 74)), 40) - 3
    d = smin(d, rcone(Q, V(54, 13, 1323), V(136, 8, 1294), 33, 34), 26)
    sl = rcone(Q, SHm + D * 10, SHm + D * 175, 41, 59, V(.5, .8, 0), .94)
    d = smin(d, sl, 20)
    return d


def tee_sdf(P):
    d = tee_base(P)
    for A, B, h, r, s in FOLDS:
        ab = B - A
        L2 = ab @ ab
        t = np.clip((P - A) @ ab / L2, 0, 1)
        q = P - A - t[:, None] * ab
        k = h * np.sin(np.pi * np.clip(t * .88 + .06, 0, 1)) ** .8
        o = nrm(np.cross(ab, V(0, 1 if (A + B)[1] > 0 else -1, 0))) * s
        d = d - k * np.exp(-(q * q).sum(1) / r ** 2)
        g = q - o * r * 1.25
        d = d + .9 * k * np.exp(-(g * g).sum(1) / (r * .62) ** 2)
    # รอยย่นแขนเสื้อ
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    s = (Q - SHm) @ D
    x = nrm(np.cross(D, V(0, 1, 0)))
    y = np.cross(D, x)
    ph = np.arctan2((Q - SHm) @ y, (Q - SHm) @ x)
    on = sstep(30, 90, s) * sstep(118, 160, Q[:, 0])
    d = d - on * (3.0 * np.exp(-((ph - 1.0 + .003 * s) / .20) ** 2) + 2.6 * np.exp(-((ph + 1.4 - .004 * s) / .22) ** 2) - 2.2 * np.exp(-((ph - .62 + .003 * s) / .13) ** 2))
    # ผ้ากระจายเป็นลอนที่ชาย
    a = np.arctan2(P[:, 0], -P[:, 1])
    return d - 3.0 * (1 - sstep(850, 960, P[:, 2])) * np.sin(a * 7 + .6)


def collar(P):
    """> 0 = เหนือคอเสื้อ (ตัดทิ้ง)"""
    return (P[:, 2] - 1328) - (P[:, 1] + 50) * .30 - 10 * np.clip(np.abs(P[:, 0]) / 80, 0, 1.2) ** 2


def bisect(v, f, co, no, sel):
    """ตัดเรียบตามระนาบ เฉพาะหน้าที่เข้าเงื่อนไข"""
    o = mesh_obj('tmpcut', v, f)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.faces.ensure_lookup_table()
    c = np.array([x.calc_center_median() for x in bm.faces])
    m = sel(c)
    fs = [x for x, k in zip(bm.faces, m) if k]
    g = list({e for x in fs for e in x.edges}) + list({w for x in fs for w in x.verts}) + fs
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=co, plane_no=no, clear_outer=True, dist=1e-4)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    V_ = np.array([w.co for w in bm.verts])
    F_ = np.array([[w.index for w in x.verts] for x in bm.faces])
    bm.free()
    bpy.data.objects.remove(o, do_unlink=True)
    return V_, F_


def levelcut(v, f, g, it=2):
    """ตัดตามผิวโค้ง g=0 (ทิ้งส่วน g>0) โดยเลื่อนจุดบนขอบให้ตรงเส้นพอดี"""
    G = g(v)
    out, pos, new, memo = [], list(v), [], {}

    def mid(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in memo:
            lo, hi = (v[a], v[b]) if G[a] < 0 else (v[b], v[a])
            for _ in range(24):
                m = (lo + hi) / 2
                if g(m[None])[0] < 0:
                    lo = m
                else:
                    hi = m
            memo[k] = len(pos)
            pos.append(lo)
        return memo[k]
    neg = G < 0
    for t in f:
        s = neg[t]
        c = s.sum()
        if c == 3:
            out.append(t)
        elif c == 2:
            i = int(np.argmin(s))
            a, b, d = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
            p, q = mid(a, b), mid(d, a)
            out += [(p, b, d), (p, d, q)]
        elif c == 1:
            i = int(np.argmax(s))
            a, b, d = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
            out.append((a, mid(a, b), mid(d, a)))
    pos, out = np.array(pos), np.array(out)
    used = np.unique(out)
    re = np.full(len(pos), -1)
    re[used] = np.arange(len(used))
    return pos[used], re[out]


def swing(a, b):
    """เมทริกซ์หมุนสั้นที่สุดจาก a ไป b"""
    a, b = nrm(a), nrm(b)
    v = np.cross(a, b)
    c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def tee_weights(P):
    W = {}
    z = P[:, 2]
    s, h = sstep(1040, 1150, z), sstep(900, 1030, z)
    body = {'chest': s, 'spine': h * (1 - s), 'hips': 1 - h}
    arm = 0
    for sd, S in ((1, '_L'), (-1, '_R')):
        m = V(sd, 1, 1)
        q = P * m - SHm
        t = q @ D
        r = np.linalg.norm(q - t[:, None] * D, axis=1)
        w = sstep(-34, 46, t + .35 * (q[:, 0])) * (1 - sstep(58, 96, r)) * sstep(92, 142, P[:, 0] * sd + np.maximum(0, t - 30) * .9)
        cl = sstep(50, 130, P[:, 0] * sd) * sstep(1235, 1310, z) * .55 * (1 - w)
        W['slv' + S], W['clav' + S] = w, cl
        arm = arm + w + cl
    for k, w in body.items():
        W[k] = w * np.clip(1 - arm, 0, 1)
    return W


def unpose(P, N, W):
    """ท่าที่ปั้น -> ท่าตั้งต้น (แขนกาง)"""
    A = np.zeros((len(P), 3, 3))
    b = np.zeros((len(P), 3))
    for k, w in W.items():
        if k.startswith('slv'):
            sd = 1 if k.endswith('L') else -1
            m = V(sd, 1, 1)
            R = swing(V(sd, 0, 0), D * m)
            c = SHm * m
        else:
            R, c = np.eye(3), V(0, 0, 0)
        A += w[:, None, None] * R
        b += w[:, None] * (c - R @ c)
    Q = np.linalg.solve(A, (P - b)[..., None])[..., 0]
    U_, _, Vt = np.linalg.svd(A)
    return Q, nrm(np.einsum('nji,nj->ni', U_ @ Vt, N))


def tee(dec, step=3.0):
    """dec = ตัวลดจำนวนสามเหลี่ยม -> dict"""
    v, t = sdf_mesh(tee_sdf, (-275, -165, 800), (275, 165, 1400), step)
    v, t = dec(v, t, .22)
    v = project(tee_sdf, v, it=3, maxd=3)
    v, t = levelcut(v, t, collar)
    v, t = levelcut(v, t, lambda P: 862 - P[:, 2])

    def cuff(P):
        q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1) - SHm
        k = q @ D
        return np.where((np.abs(P[:, 0]) > 140) & (P[:, 2] > 1040) & (np.linalg.norm(q - k[:, None] * D, axis=1) < 70), k - HEM, -1.)      # เฉพาะปลายแขนเสื้อ
    v, t = levelcut(v, t, cuff)
    N = nrm(grad(tee_sdf, v, 5.) * .45 + grad(tee_sdf, v, 14.) * .55)      # เงาเป็นแผ่นใหญ่สะอาด
    ao = np.clip(cavity(tee_base, v, grad(tee_base, v, 2.), (8, 18, 34)) * 1.35 + .12, 0, 1)
    W = H.smooth_weights(tee_weights(v), t, len(v), 26)
    from scipy.spatial import cKDTree
    tree = cKDTree(v)
    keys = list(W)
    X0 = np.stack([W[k] for k in keys], 1)
    PP, NN, FF, XX = [v], [N], [t], [X0]
    AA = [np.c_[np.zeros(len(v)), ao, np.zeros(len(v)), np.ones(len(v))]]
    base = len(v)
    S = []
    # ตะเข็บคอ แขน ชาย
    a = np.linspace(0, 2 * np.pi, 90)
    ring = np.c_[np.sin(a) * 78, 12 - np.cos(a) * 66, np.full(90, 1330.)]
    for off in (13.5,):
        r = ring.copy()
        for _ in range(60):
            r[:, 2] -= np.clip(collar(r) + off, -4, 4) * .5
            r -= grad(tee_sdf, r, 2.) * np.clip(tee_sdf(r), -4, 4)[:, None] * .7
        S.append((r, .95, True))
    x = nrm(np.cross(D, V(0, 1, 0)))
    y = np.cross(D, x)
    for sd in (1, -1):
        m = V(sd, 1, 1)
        c = SHm + D * (HEM - 14)
        S.append(((c + np.cos(a)[:, None] * x * 58 + np.sin(a)[:, None] * y * 58) * m, .85, True))
        # เส้นยับสำคัญ
        for p, w in (([V(140, -36, 1238), V(118, -72, 1222), V(92, -98, 1196)], 1.25), ([V(142, -20, 1196), V(120, -70, 1160), V(96, -92, 1118)], 1.1), ([V(118, -58, 1088), V(98, -84, 1062), V(66, -94, 1040)], 1.0), ([V(130, -26, 1022), V(108, -76, 996), V(80, -98, 976)], 1.1), ([V(46, -110, 1140), V(40, -100, 1090), V(42, -96, 1034)], .8)):
            j = V(0, 0, 0) if sd > 0 else V(-5, 0, 9)
            S.append((_bez([(q + j) * m for q in p], 18), w, False))
        S.append((_bez([(SHm + D * 30 + V(-4, -40, 0)) * m, (SHm + D * 70 + V(0, -52, 0)) * m, (SHm + D * 112 + V(4, -50, 0)) * m], 14), 1.0, False))
        S.append((_bez([V(128, -20, 1326) * m, V(146, -30, 1300) * m, V(150, -44, 1262) * m], 16), .8, False))
    S.append((np.c_[np.sin(a) * 164, 4 - np.cos(a) * 113, np.full(90, 876.)], .85, True))
    for path, w, flat in S:
        q, n, f = ribbon_on(tee_sdf, path, w, .35, flat)
        d, i = tree.query(q, 3)
        k = 1 / np.maximum(d, .2) ** 2
        k /= k.sum(1, keepdims=True)
        PP.append(q), NN.append(n), FF.append(f + base), XX.append((X0[i] * k[..., None]).sum(1)), AA.append(np.tile([0, 1, 1, 1.], (len(q), 1)))
        base += len(q)
    P, N, F, X, A = (np.concatenate(z) for z in (PP, NN, FF, XX, AA))
    W = {k: X[:, i] for i, k in enumerate(keys)}
    # รักแร้: ผ้าสองชั้นเกือบชนกัน ลดน้ำหนักเส้นไม่ให้เป็นรอยขีดรุ่ย
    q = (np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1) - V(140, -22, 1172)) * V(1, .8, .62)
    lw = np.where(A[:, 2] > .5, .12, 1.) * (.02 + .98 * sstep(34, 74, np.linalg.norm(q, axis=1)))
    P, N = unpose(P, N, W)
    return dict(P=P, N=N, F=F, uv=np.zeros((len(P), 2)), R=np.c_[np.full((len(P), 2), .5), np.zeros(len(P)), lw], A=A, W=W)


SK = np.array([(250, 0, 8, 236, 214), (420, 0, 8, 224, 196), (640, 0, 6, 200, 160), (780, 0, 5, 176, 130), (860, 0, 5, 154, 110), (910, 0, 5, 140, 98), (960, 0, 5, 134, 94)], float)


def skirt_sdf(P):
    d = loft(P, SK, 2)
    a = np.arctan2(P[:, 0], -P[:, 1])
    k = 1 - sstep(520, 900, P[:, 2])
    return d - (13 * k + 1.2) * (np.abs(np.sin(a * 6.5 + .3 * np.sin(P[:, 2] / 120))) ** .7 - .5)


def skirt(dec):
    v, t = sdf_mesh(skirt_sdf, (-270, -245, 240), (270, 250, 965), 5.5)
    v, t = dec(v, t, .25)
    v, t = levelcut(v, t, lambda P: 290 - P[:, 2])
    v, t = levelcut(v, t, lambda P: P[:, 2] - 945)
    N = grad(skirt_sdf, v, 5.)
    z = P = None
    h = sstep(560, 860, v[:, 2])
    s = sstep(-90, 90, v[:, 0])
    W = {'hips': .25 + .75 * h, 'leg_L': (.75 - .75 * h) * s, 'leg_R': (.75 - .75 * h) * (1 - s)}
    n = len(v)
    return dict(P=v, N=N, F=t, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)), W=W)


def legs(dec):
    f = lambda P: smin(smin(rcone(np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1), V(86, -4, 480), V(88, 6, 300), 46, 47), rcone(np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1), V(88, 6, 300), V(88, 14, 90), 46, 27), 20), smin(ellip(np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1), (90, -38, 34), (38, 92, 24)), rcone(np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1), V(88, 14, 90), V(89, -20, 44), 28, 24), 24), 14)
    v, t = sdf_mesh(f, (-150, -150, -5), (150, 90, 470), 4.)
    v, t = dec(v, t, .3)
    N = grad(f, v, 4.)
    n = len(v)
    s = v[:, 0] > 0
    ft = 1 - sstep(70, 105, v[:, 2])
    W = {}
    for sd, S in ((s, '_L'), (~s, '_R')):
        W['foot' + S], W['shin' + S] = ft * sd, (1 - ft) * sd
    return dict(P=v, N=N, F=t, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)), W=W)


def sandal(dec):
    P, N, F, W, b = [], [], [], {}, 0
    for sd, S in ((1, '_L'), (-1, '_R')):
        m = V(sd, 1, 1)
        f = lambda Q: smin(smax(ellip(Q * m, (91, -40, 6), (46, 100, 60)), np.abs(Q[:, 2] - 5) - 9, 4), smax(np.abs(ellip(Q * m, (90, -62, 26), (42, 40, 32))) - 3, np.abs((Q[:, 1] + 66) + (Q[:, 2] - 30) * .3) - 13, 3), 2)
        v, t = sdf_mesh(f, V(91 * sd - 70, -160, -8), V(91 * sd + 70, 80, 70), 2.6)
        v, t = dec(v, t, .3)
        P.append(v), N.append(grad(f, v, 2.)), F.append(t + b)
        w = np.zeros(0)
        W['foot' + S] = (b, len(v))
        b += len(v)
    P, N, F = map(np.concatenate, (P, N, F))
    WW = {}
    for k, (a, n) in W.items():
        w = np.zeros(len(P))
        w[a:a + n] = 1
        WW[k] = w
    n = len(P)
    return dict(P=P, N=N, F=F, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.tile([0, 1, 0, 1.], (n, 1)), W=WW)
