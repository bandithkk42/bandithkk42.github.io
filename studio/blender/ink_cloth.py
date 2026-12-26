"""เสื้อยืดกับกระโปรง (มม. จากพื้น): ปั้นในท่าแขนกาง ๆ แล้วกลับไปท่าตั้งต้น จะได้รอยพับสวยในท่าที่ใช้จริง"""
import numpy as np
import bmesh
from lib import mesh_obj, bpy
import ink_hand as H
from sdf import V, nrm, smin, smax, rcone, ellip, loft, grad, project, mesh as sdf_mesh, cavity
from ink_head import on_surface, ribbon_on
from ink_hand import _bez, sstep

SHm = V(152, 6, 1300)
D = nrm(V(.50, -.30, -.81))            # ทิศต้นแขนในท่าที่ปั้น (ท่ากลาง ๆ ระหว่างแขนห้อยกับแขนทำงาน)
HEM = 156.                             # ความยาวแขนเสื้อ
# ลำตัวเสื้อ (ความสูง, กลาง x, กลาง y, ครึ่งกว้าง, ครึ่งหนา): หลังบนโค้ง เอวคอด สะโพกผาย มองข้างเป็นเส้นตัวเอส
TEE = np.array([(836, 0, 7, 166, 121), (890, 0, 5, 154, 111), (945, 0, 1, 139, 97), (1000, 0, -3, 128, 87), (1055, 0, -3, 127, 87), (1110, 0, 0, 133, 94), (1165, 0, 3, 140, 101), (1215, 0, 6, 141, 101), (1255, 0, 10, 131, 91), (1290, 0, 14, 110, 76), (1322, 0, 17, 86, 63), (1350, 0, 19, 70, 56), (1378, 0, 21, 60, 51)], float)
# ผู้ชาย: อกหนา เอวตรง พุงนิด ๆ (เหนือไหล่เท่ากัน คอเสื้อจึงใช้ร่วมกันได้)
TEE_M = np.array([(836, 0, 4, 164, 124), (890, 0, 1, 157, 121), (945, 0, -4, 151, 116), (1000, 0, -5, 147, 110), (1055, 0, -3, 146, 107), (1110, 0, 0, 149, 107), (1165, 0, 3, 153, 109), (1215, 0, 6, 150, 106), (1255, 0, 10, 136, 94), (1290, 0, 14, 112, 77), (1322, 0, 17, 86, 63), (1350, 0, 19, 70, 56), (1378, 0, 21, 60, 51)], float)
BUST = True                            # ผู้ชาย: ปิด
RIB = 13.                              # ความกว้างกุ๊นคอ


def body_sdf(P):
    """ลำตัว + ไหล่ลาด (ไม่รวมแขนเสื้อ)"""
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    d = loft(P, TEE if BUST else TEE_M, 2)
    if BUST:
        d = smin(d, ellip(Q, (55, -56, 1184), (52, 45, 50)), 44)
        d = smin(d, rcone(Q, V(48, -58, 1158), V(40, -42, 985), 37, 41), 70)          # ผ้าทิ้งตัวจากอกลงมา มีร่องตื้น ๆ กลางตัว
    else:
        d = smin(d, ellip(Q, (60, -30, 1206), (74, 66, 72)), 40) - 1
    d = smin(d, ellip(Q, (66, 58, 1206), (56, 50, 76)), 34)                             # สะบัก
    d = d + 4.5 * np.exp(-(P[:, 0] / 30) ** 2) * sstep(20, 60, P[:, 1]) * sstep(955, 1040, P[:, 2]) * (1 - sstep(1230, 1300, P[:, 2]))      # ร่องสันหลัง
    return smin(d, rcone(Q, V(50, 16, 1327), V(140, 7, 1272), 33, 35), 32)


def sleeve_sdf(P):
    """แขนเสื้อหลวม บานที่ปลาย ผ้าถ่วงลงไปทางหลัง"""
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    return rcone(Q, SHm + D * 42 + V(-3, 0, 1), SHm + D * 184 + V(3, 5, 0), 37.5, 63, V(.5, .8, 0), .92)


def tee_base(P):
    return smin(body_sdf(P), sleeve_sdf(P), 26)


# รอยพับ (ครึ่งซ้ายของตัวละคร): จุดตามแนวพับ, สูง, กว้างต้น, กว้างปลาย, ร่องอยู่ด้านไหน, ความหนาเส้นหมึก (0 = ไม่วาด)
FOLD = [
    ([(126, -62, 1238), (102, -90, 1228), (62, -106, 1216)], 5.5, 7, 15, 1, 0),
    ([(134, -46, 1192), (112, -84, 1168), (78, -108, 1130)], 7.0, 8, 18, 1, 1.5),
    ([(136, -24, 1160), (120, -66, 1106), (92, -92, 1040), (60, -98, 984)], 8.0, 9, 24, 1, 1.4),
    ([(66, -112, 1150), (64, -102, 1070), (72, -98, 985), (80, -106, 880)], 6.5, 14, 27, -1, 0),
    ([(120, -34, 1052), (106, -66, 1034), (76, -86, 1028)], 5.0, 9, 17, 1, 0),
    ([(122, -34, 996), (106, -72, 980), (72, -92, 960)], 6.5, 10, 20, 1, 1.4),
    ([(134, -36, 965), (126, -66, 912), (122, -76, 858)], 5.5, 15, 26, -1, 0),
    # หลัง
    ([(130, 64, 1222), (104, 94, 1204), (60, 110, 1180)], 6.0, 8, 17, -1, 0),
    ([(132, 46, 1158), (110, 86, 1106), (68, 96, 1052)], 7.5, 9, 22, -1, 1.4),
    ([(84, 104, 1160), (80, 90, 1070), (88, 86, 990), (96, 106, 870)], 7.5, 16, 28, 1, 0),
    ([(120, 38, 1026), (98, 70, 1006), (52, 84, 998)], 5.5, 10, 19, -1, 1.3),
    ([(40, 104, 1080), (34, 86, 1000), (42, 112, 870)], 5.5, 15, 26, -1, 0),
]
_FC = {}


def folds():
    """แนวพับบนผิวจริงสองข้าง (ข้างขวาเลื่อนและเบากว่านิดหน่อย ไม่ให้เหมือนกระจก) -> [(จุด, ทิศขวาง, ปกติ, สูง, กว้าง, ด้าน, หมึก)]"""
    if BUST in _FC:
        return _FC[BUST]
    out = []
    for sd in (1, -1):
        for i, (pts, h, w0, w1, side, ink) in enumerate(FOLD):
            if not BUST and i == 3:
                continue
            q = [V(*p) for p in pts]
            if sd < 0:
                q = [p + V(4 * np.sin(i * 2.1), 0, 11 * np.cos(i * 1.7)) for p in q]
                h = h * (.82 + .2 * np.sin(i * 3.3) ** 2)
            c = _bez([p * V(sd, 1, 1) for p in q], 18)
            for _ in range(30):
                c = c - grad(tee_base, c, 1.) * np.clip(tee_base(c), -5, 5)[:, None] * .7
            N = grad(tee_base, c, 2.)
            T = nrm(np.gradient(c, axis=0))
            S = nrm(np.cross(T, N)) * (side * sd)
            out.append((c, S, N, h, np.linspace(w0, w1, len(c)), side, ink))
    _FC[BUST] = out
    return out


def _fold(P, c, S, N, h, w):
    """ความนูนของรอยพับหนึ่งเส้นที่จุด P: สันมนลาดด้านหนึ่ง ชันลงร่องอีกด้าน จางที่ปลายทั้งสอง"""
    o = np.zeros(len(P))
    r = w.max() * 3
    lo, hi = c.min(0) - r, c.max(0) + r
    m = np.nonzero(((P > lo) & (P < hi)).all(1))[0]
    if not len(m):
        return o
    X = P[m]
    A, B = c[:-1], c[1:]
    ab = B - A
    L2 = (ab * ab).sum(1)
    best, k, tt = np.full(len(X), 1e9), np.zeros(len(X), int), np.zeros(len(X))
    for i in range(len(A)):
        t = np.clip((X - A[i]) @ ab[i] / L2[i], 0, 1)
        d = ((X - A[i] - t[:, None] * ab[i]) ** 2).sum(1)
        b = d < best
        best[b], k[b], tt[b] = d[b], i, t[b]
    u = (k + tt) / len(A)
    g = lambda Z: Z[k] * (1 - tt)[:, None] + Z[k + 1] * tt[:, None]
    q, s, n = X - g(c), g(S), g(N)
    ww = w[k] * (1 - tt) + w[k + 1] * tt
    x, z = (q * s).sum(1) / ww, (q * n).sum(1)
    al = np.sqrt(np.maximum(best - (q * s).sum(1) ** 2 - z ** 2, 0)) / ww                 # เลยปลายเส้นออกไป
    e = np.sin(np.pi * np.clip(u * .86 + .10, 0, 1)) ** .75 * np.exp(-al ** 2) * np.exp(-(z / 26) ** 2)
    o[m] = h * e * (np.exp(-(np.where(x > 0, x * 1.5, x * .82)) ** 2) - .62 * np.exp(-((x - 1.18) / .50) ** 2))
    return o


def tee_sdf(P):
    d = tee_base(P)
    near = np.nonzero(np.abs(d) < 40)[0]
    X, o = P[near], np.zeros(len(near))
    for c, S, N, h, w, side, ink in folds():
        o = o + _fold(X, c, S, N, h, w)
    # แขนเสื้อ: จีบเฉียงจากรักแร้ลงไปที่ชาย
    Q = np.abs(X) * V(1, 0, 0) + X * V(0, 1, 1)
    q = Q - SHm
    s = q @ D
    x = nrm(np.cross(D, V(0, 1, 0)))
    y = np.cross(D, x)
    ph = np.arctan2(q @ y, q @ x)
    on = sstep(18, 80, s) * sstep(-10, 14, body_sdf(X) - sleeve_sdf(X))
    rid = lambda c, w, side: np.exp(-(np.where((ph - c) * side > 0, (ph - c) / w * 1.5, (ph - c) / w * .85)) ** 2) - .6 * np.exp(-(((ph - c) * side / w - 1.2) / .5) ** 2)
    o = o + on * (6.0 * rid(1.25 - .0042 * s, .27, 1) + 5.0 * rid(-1.10 + .0036 * s, .27, -1) + 4.5 * rid(2.45 - .002 * s, .25, 1) + 4.0 * rid(-2.35 + .001 * s, .24, -1))
    # ชายเสื้อเป็นลอนกว้าง ๆ
    a = np.arctan2(X[:, 0], -X[:, 1])
    o = o + (1 - sstep(852, 985, X[:, 2])) * (5.0 * np.sin(a * 5 + .9) + 3.0 * np.sin(a * 8 + 2.2))
    o = o + 1.5 * sstep(-RIB - 1.6, -RIB + .8, collar(X))                              # กุ๊นคอหนากว่าผ้านิดหน่อย
    d[near] -= o
    return d


def collar(P):
    """> 0 = เหนือคอเสื้อ (ตัดทิ้ง)  คอกลมกว้าง เห็นไหปลาร้า"""
    return (P[:, 2] - 1317) - (P[:, 1] + 50) * .34 - 9 * np.clip(np.abs(P[:, 0]) / 82, 0, 1.2) ** 2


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
    on = sstep(-13, 13, body_sdf(P) - sleeve_sdf(P))          # ผิวเป็นของแขนเสื้อหรือของลำตัว (ดูว่าใกล้ทรงไหนกว่า)
    for sd, S in ((1, '_L'), (-1, '_R')):
        q = P * V(sd, 1, 1) - SHm
        me = P[:, 0] * sd > 0
        w = sstep(-26, 58, q @ D) * on * me
        cl = sstep(50, 130, P[:, 0] * sd) * sstep(1225, 1305, z) * .55 * (1 - w)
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


def pen(path, w, lift=.35, f=None, pad=3.0):
    """เส้นวาดบนผ้า: แถบกว้างคงที่ uv.x = ระยะจากกลางเส้น (มม.), uv.y = ครึ่งความหนาหมึก  เชดเดอร์วาดเส้นเองให้คมเต็มเส้นทุกระยะกล้อง"""
    q, n, ff = ribbon_on(f or tee_sdf, path, pad * 2, lift, True)
    m = len(path)
    w = np.broadcast_to(w, m) * .5
    return q, n, ff, np.c_[np.r_[np.full(m, pad), np.full(m, -pad)], np.r_[w, w]]


def tee(dec, step=3.0):
    """dec = ตัวลดจำนวนสามเหลี่ยม -> dict"""
    v, t = sdf_mesh(tee_sdf, (-300, -170, 800), (300, 170, 1400), step)
    v, t = dec(v, t, .24)
    v = project(tee_sdf, v, it=3, maxd=3)
    v, t = levelcut(v, t, collar)
    v, t = levelcut(v, t, lambda P: 862 - P[:, 2])

    def cuff(P):
        q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1) - SHm
        return np.where(sleeve_sdf(P) < body_sdf(P) - 3, q @ D - HEM, -1.)      # เฉพาะปลายแขนเสื้อ
    v, t = levelcut(v, t, cuff)
    W = H.smooth_weights(tee_weights(v), t, len(v), 26)
    from scipy.spatial import cKDTree
    tree = cKDTree(v)
    keys = list(W)
    X0 = np.stack([W[k] for k in keys], 1)

    def near(q):
        d, i = tree.query(q, 3)
        k = 1 / np.maximum(d, .2) ** 2
        k /= k.sum(1, keepdims=True)
        return (X0[i] * k[..., None]).sum(1)
    parts = []
    shade = lambda q: nrm(grad(tee_sdf, q, 5.) * .5 + grad(tee_sdf, q, 13.) * .5)      # เงาเป็นแผ่นใหญ่สะอาด
    occ = lambda q: np.clip(cavity(tee_sdf, q, shade(q), (9, 20, 38)) * 1.25 + .10, 0, 1)
    for g, code in ((lambda P: collar(P) + RIB, .5), (lambda P: -collar(P) - RIB, .72)):      # ตัวเสื้อ, กุ๊นคอ (คนละรหัส = มีเส้นคั่นเอง)
        q, f = levelcut(v, t, g)
        n = len(q)
        parts.append((q, shade(q), f, np.zeros((n, 2)), np.tile([code, .5, 0, 1.], (n, 1)), np.c_[np.zeros(n), occ(q), np.zeros(n), np.ones(n)]))
    L = []                                                      # (จุด, หนา มม., เข้ม: 1 = รอยยับ .5 = ตะเข็บ)
    tap = lambda n, w: w * np.sin(np.pi * np.clip(np.linspace(0, 1, n) * .80 + .16, 0, 1)) ** .9
    for c, S, N, h, w, side, ink in folds():
        if ink:
            i = slice(0, 13)
            L.append((c[i] + S[i] * 1.15 * w[i, None], tap(13, ink), 1.))
    a = np.linspace(0, 2 * np.pi, 90)
    x = nrm(np.cross(D, V(0, 1, 0)))
    y = np.cross(D, x)
    for sd in (1, -1):
        m = V(sd, 1, 1)
        c = SHm + D * (HEM - 13)
        L.append(((c + np.cos(a)[:, None] * x * 62 + np.sin(a)[:, None] * y * 62) * m, .9, .5))
        L.append((_bez([V(156, -52, 1218) * m, V(172, -62, 1226) * m, V(192, -62, 1236) * m], 14), tap(14, 1.5), 1.))      # รอยยับจากรักแร้ขึ้นไปบนแขนเสื้อ
        L.append((_bez([V(164, -46, 1196) * m, V(184, -62, 1196) * m, V(208, -70, 1200) * m], 14), tap(14, 1.3), 1.))
        L.append((_bez([V(141, -52, 1236) * m, V(150, -44, 1290) * m, V(148, 0, 1322) * m, V(146, 40, 1290) * m, V(140, 52, 1244) * m], 26), tap(26, .9), .5))
    L.append((np.c_[np.sin(a) * 160, 4 - np.cos(a) * 113, np.full(90, 876.)], .9, .5))
    for path, w, dark in L:
        q, _, f, uv = pen(path, w)
        n = len(q)
        parts.append((q, shade(q), f, uv, np.tile([.5, .5, 0, 1.], (n, 1)), np.c_[np.zeros(n), occ(q), np.ones(n), np.full(n, dark)]))      # แสงเงาบนแถบ = เนื้อผ้ารอบ ๆ มองไม่เห็นขอบแถบ
    b, F = 0, []
    for q in parts:
        F.append(q[2] + b)
        b += len(q[0])
    P, N, uv, R, A = (np.concatenate([q[i] for q in parts]) for i in (0, 1, 3, 4, 5))
    X = near(P)
    W = {k: X[:, i] for i, k in enumerate(keys)}
    R[:, 3] = .5                          # < .93 = มีแต่เส้นขอบกับเส้นที่วาดไว้ ไม่มีขีดหมึกจากรอยพับ (toon.js: PIT)
    P, N = unpose(P, N, W)
    return dict(P=P, N=N, F=np.concatenate(F), uv=uv, R=R, A=A, W=W)


SK = np.array([(250, 0, 10, 238, 216), (420, 0, 10, 226, 200), (600, 0, 9, 206, 172), (740, 0, 8, 182, 138), (820, 0, 7, 164, 116), (870, 0, 5, 148, 103), (915, 0, 2, 132, 91), (960, 0, -1, 121, 82)], float)


def skirt_sdf(P):
    """กระโปรงย้วย: จีบกว้างแคบไม่เท่ากัน ลึกขึ้นเรื่อย ๆ จากเอวลงชาย"""
    d = loft(P, SK, 2)
    a, z = np.arctan2(P[:, 0], -P[:, 1]), P[:, 2]
    k = 1 - sstep(480, 890, z)
    u = a + .16 * np.sin(2 * a + 1.1) + .05 * np.sin(z / 130 + a * 3)
    w = np.abs(np.sin(u * 5.5 + .25)) ** .75 - .52
    return d - (17 * k + 2.0) * w - 5 * k * np.sin(u * 3 + 2.0) - 1.6 * (1 - k) * np.sin(u * 23)


def skirt(dec):
    v, t = sdf_mesh(skirt_sdf, (-270, -245, 240), (270, 250, 965), 5.5)
    v, t = dec(v, t, .25)
    v, t = levelcut(v, t, lambda P: 290 - P[:, 2])
    v, t = levelcut(v, t, lambda P: P[:, 2] - 945)
    N = nrm(grad(skirt_sdf, v, 6.) * .5 + grad(skirt_sdf, v, 15.) * .5)
    ao = np.clip(cavity(skirt_sdf, v, N, (9, 20, 38)) * 1.2 + .1, 0, 1)
    h = sstep(560, 860, v[:, 2])
    s = sstep(-90, 90, v[:, 0])
    W = {'hips': .25 + .75 * h, 'leg_L': (.75 - .75 * h) * s, 'leg_R': (.75 - .75 * h) * (1 - s)}
    n = len(v)
    return dict(P=v, N=N, F=t, uv=np.zeros((n, 2)), R=np.tile([.5, .5, 0, 1.], (n, 1)), A=np.c_[np.zeros(n), ao, np.zeros(n), np.ones(n)], W=W)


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
