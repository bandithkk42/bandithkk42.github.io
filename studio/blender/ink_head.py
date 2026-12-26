"""หัว คอ หู ของตัวละครลายเส้นอนิเมะ (หน่วยมิลลิเมตร, แกนหัว: X ซ้ายตัวละคร, -Y หน้า, Z ขึ้น, z=0 ระดับตา)
หน้าเรียบ ๆ มีจมูก ปาก คาง ให้โครงด้านข้างสวย ส่วนตา คิ้ว ปาก วาดสดในเกม (js/ink/face.js)
โครงหน้ามีหลายแบบใน KINDS เลือกด้วย use('girl' | 'woman' | 'man') ตำแหน่งจมูก/ปากต้องตรงกับ face.ny / face.my ใน js/ink/cast.js"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from sdf import V, nrm, smin, smax, rcone, ellip, axes, loft, grad, project, mesh as sdf_mesh

HEAD = V(0, 4, 1497)          # ตำแหน่งจุดศูนย์หัว (ระดับตา) ในตัว (มม.)
# โครงหน้าแต่ละแบบ   face: z, ครึ่งกว้าง, y หน้า, y กลาง, ความเหลี่ยมของหน้าตัด (มาก = หน้าแบน ตาไม่หลบข้างตอนหันเฉียง)
_UP = [(18, 74, -79.5, 10, 2.45), (38, 74, -79.5, 12, 2.25), (58, 70.5, -73, 14, 2.1), (76, 62, -58, 16, 2.0), (92, 46, -34, 18, 2.0)]
KINDS = {
    # นางเอก: แก้มกลม คางเล็กแหลม หน้าสั้น จมูกปลายเล็ก
    'girl': dict(face=[(-79, 5, -60, -50, 2.0), (-75, 12, -70, -47, 2.0), (-70, 20.5, -75, -42, 2.0), (-63, 31.5, -77.5, -34, 2.05), (-54, 43.5, -78.5, -24, 2.1), (-44, 54, -79, -14, 2.2), (-31, 63.2, -79.5, -5, 2.32), (-17, 69.6, -79.5, 2, 2.45), (0, 73, -78.5, 7, 2.5)] + _UP,
                 chin=-75, soft=15, nose=(-22, 1.0), mouth=-45, lips=1., neck=.93),
    # ป้า: หน้ากลม แก้มอิ่ม คางมน
    'woman': dict(face=[(-81, 9, -60, -48, 2.0), (-77, 18, -70, -45, 2.0), (-71, 28.5, -75.5, -39, 2.0), (-62, 40.5, -78, -29, 2.05), (-51, 52, -79, -18, 2.1), (-38, 62.5, -79.5, -8, 2.2), (-22, 70, -79.5, 0, 2.35), (-3, 74, -78.5, 7, 2.45)] + _UP,
                  chin=-77, soft=18, nose=(-23, 1.15), mouth=-47, lips=1., neck=1.0),
    # ลุง: หน้ายาวกว่า กรามกว้าง สันจมูกชัด คอหนา
    'man': dict(face=[(-90, 16, -61, -46, 2.2), (-86, 26, -72, -43, 2.2), (-79, 36, -77, -36, 2.2), (-70, 45.5, -79, -27, 2.2), (-59, 54.5, -79.5, -18, 2.2), (-45, 62, -80, -9, 2.24), (-28, 68.5, -80, -2, 2.32), (-6, 73.5, -79, 6, 2.42)] + _UP,
                chin=-86, soft=16, nose=(-27, 1.45), mouth=-54, lips=.7, neck=1.20),
}
K, _F, _Z = None, None, None


def use(kind):
    """เลือกโครงหน้าที่จะปั้น (มีผลกับ head_sdf / skin_sdf / ทรงผมที่เกาะหัว)"""
    global K, _F, _Z
    K = KINDS[kind]
    T = np.array(K['face'], float)
    _Z, _F = (T[0, 0], T[-1, 0]), PchipInterpolator(T[:, 0], T[:, 1:])
    return K


use('girl')


def _face(P):
    z = np.clip(P[:, 2], *_Z)
    w, yf, yc, e = _F(z).T
    x, y = np.abs(P[:, 0]) / w, P[:, 1] - yc
    d = np.where(y < 0, yc - yf, 80.)
    y = np.abs(y) / d
    k = (x ** e + y ** e + 1e-9) ** (1 / e)
    r = np.hypot(P[:, 0], P[:, 1] - yc)
    s = np.where(k > 1e-3, r * (1 - 1 / np.maximum(k, 1e-3)), -30.)
    ez = np.abs(P[:, 2] - z)
    return np.where(ez > 0, np.hypot(np.maximum(s, 0), ez) + np.minimum(s, 0) * .3, s * .93)


def g3(P, c, r):
    return np.exp(-(((P - V(*c)) / r) ** 2).sum(1))


def head_sdf(P, detail=1.):
    d = _face(P)
    d = smax(d, (P - V(0, -58, K['chin'])) @ nrm(V(0, .50, -.86)), K['soft'])          # ใต้คาง
    sk = ellip(P, (0, 20, 38), (74.5, 88, 82))
    d = smin(d, sk, 26)
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    d = d - 1.8 * g3(Q, (42, -56, -26), (20, 30, 16)) + 2.6 * g3(Q, (33, -76, 1), (18, 26, 14))
    if detail:
        # จมูกแบบอนิเมะ: สันบาง ๆ จบที่ปลายเล็กเชิดนิดเดียว ไม่มีปีกจมูก
        zn, kn = K['nose']
        n = rcone(P, V(0, -75, zn + 19 * kn), V(0, -84.2 - 1.6 * kn, zn + 1.4), 2.6 * kn, 2.5 * kn)
        n = smin(n, ellip(P, (0, -83.9 - 1.8 * kn, zn + .4), (3.0 * kn, 4.4 * kn, 2.8 * kn)), 3)
        d = smin(d, n, 8)
        m, l = K['mouth'], K['lips']
        d = smin(d, ellip(P, (0, -77.0 - .5 * l, m + 2.8), (8.5, 3.4, 2.5)), 6)
        d = smin(d, ellip(P, (0, -76.2 - .5 * l, m - 3.6), (7.0, 3.8, 3.0)), 6)
    return d


def ear_sdf(P):
    """หูซ้าย"""
    M = axes(V(.30, .955, .0), V(-.955, .30, .0))          # แกนใบหู: กางออกหลัง
    c = V(71.5, 13, -3)
    q = (P - c)
    f, u, o = q @ nrm(V(.42, .90, -.08)), q @ nrm(V(.06, .16, .985)), q @ nrm(V(.90, -.42, .02))
    X = np.c_[f, u, o]
    e = ellip(X, (5, 5, 0), (17.5, 25, 6.0))
    e = smin(e, ellip(X, (1.5, -20, -.5), (10, 11.5, 5)), 9)
    e = smax(e, -ellip(X, (2.5, 1.5, 7.0), (10.5, 17.5, 7.2)), 3.0)
    e = smin(e, rcone(X, V(-9, -8, 1), V(-9, 3, 1.5), 4.2, 3.4), 4)
    return e


_NECK = np.array([(-190, 0, 27, 140, 62), (-176, 0, 26, 118, 58), (-160, 0, 24, 68, 50), (-144, 0, 21, 44.5, 42), (-122, 0, 19, 36.5, 38), (-95, 0, 18.5, 35, 37.5), (-70, 0, 19, 36, 39), (-40, 0, 21, 38, 42), (-20, 0, 24, 38, 42)], float)


def neck_table():
    """คอเรียวแบบอนิเมะ: หนาตามแบบหน้า แต่ใต้คอเสื้อเท่ากันทุกคน"""
    T = _NECK.copy()
    k = 1 + (K['neck'] - 1) * np.clip((T[:, 0] + 162) / 24, 0, 1)
    T[:, 3] *= k
    T[:, 4] *= 1 + (k - 1) * .75
    return T


def skin_sdf(P, detail=1.):
    """หัว+คอ+ไหล่ผิว (แกนหัว)"""
    h = head_sdf(P, detail)
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    n = loft(P, neck_table(), 2)
    # ไหปลาร้า + อก (คอเรียบ ไม่มีเส้นกล้าม)
    n = smin(n, rcone(Q, V(27, 24, -60), V(9, -20, -160), 6.5, 5.0), 14)
    ch = ellip(P, (0, 18, -240), (150, 78, 92))
    n = smin(n, ch, 30)
    n = smin(n, rcone(Q, V(16, -34, -163), V(120, -4, -158), 6.0, 7.0), 12)
    n = n + 3.2 * g3(P, (0, -40, -160), (9, 16, 8))
    return smin(h, n, 7)


def head_strokes():
    """รอยวาดบนผิว: หู ไหปลาร้า ลำคอ -> (จุด, กว้าง มม.)"""
    from ink_hand import _bez
    S = []
    c = V(71.5, 13, -3)
    f, u, o = nrm(V(.42, .90, -.08)), nrm(V(.06, .16, .985)), nrm(V(.90, -.42, .02))
    e = lambda a, b: c + f * a + u * b + o * 14
    for s in (1, -1):
        m = V(s, 1, 1)
        for pts, w in (([e(-7, 12), e(-2, 27), e(15, 24), e(15.5, 6)], 1.0), ([e(15.5, 6), e(15, -6), e(8, -15), e(2, -16.5)], .9), ([e(-3, 9), e(5, 15), e(9, 4), e(4, -5)], .85), ([e(4, -5), e(0, -11), e(-5, -11), e(-6, -4)], .8)):
            S.append((_bez([p * m for p in pts], 16), w, 'ear'))
        S.append((_bez([V(20, -60, -163) * m, V(40, -60, -169) * m, V(62, -56, -163) * m, V(80, -50, -158) * m], 20), .85, 'chest'))      # ไหปลาร้า
    return S


def on_surface(f, path, it=30):
    """ดึงจุดเข้าผิวตามความชันของรูปทรง"""
    q = np.asarray(path, float).copy()
    for _ in range(it):
        q -= grad(f, q, .8) * np.clip(f(q), -3, 6)[:, None] * .8
    return q


def ribbon_on(f, path, width, lift=.18, flat=False):
    c = on_surface(f, path)
    N = grad(f, c, .8)
    T = nrm(np.gradient(c, axis=0))
    S = nrm(np.cross(N, T))
    s = np.linspace(0, 1, len(c))
    w = width * .5 * (np.ones(len(c)) if flat else np.sin(np.pi * np.clip(s * .94 + .03, 0, 1)) ** .75)
    Q = np.concatenate([c + S * w[:, None] + N * lift, c - S * w[:, None] + N * lift])
    m = len(c)
    F = np.array([x for i in range(m - 1) for x in ((i, i + 1, m + i + 1), (i, m + i + 1, m + i))])
    fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    if (fn * N[0]).sum() < 0:
        F = F[:, ::-1]
    return Q, np.concatenate([N, N]), F
