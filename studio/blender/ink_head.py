"""หัว คอ หู ของตัวละครลายเส้นอนิเมะ (หน่วยมิลลิเมตร, แกนหัว: X ซ้ายตัวละคร, -Y หน้า, Z ขึ้น, z=0 ระดับตา)
หน้าเรียบ ๆ มีจมูก ปาก คาง ให้โครงด้านข้างสวย ส่วนตา คิ้ว ปาก วาดสดในเกม (js/ink/face.js)"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from sdf import V, nrm, smin, smax, rcone, ellip, axes, loft, grad, project, mesh as sdf_mesh

HEAD = V(0, 4, 1497)          # ตำแหน่งจุดศูนย์หัว (ระดับตา) ในตัว (มม.)
# z, ครึ่งกว้าง, y หน้า, y กลาง, ความเหลี่ยมของหน้าตัด
FACE = np.array([(-92, 8, -56, -46, 2.0), (-86, 17, -68, -44, 2.0), (-80, 26, -74, -36, 2.0), (-72, 36.5, -77, -26, 2.02), (-62, 47, -78, -16, 2.05), (-50, 56, -78.5, -8, 2.08), (-36, 63.5, -79, -2, 2.12), (-18, 69, -79, 4, 2.18), (0, 71.5, -78, 8, 2.22), (18, 72.5, -79.5, 10, 2.2), (38, 73, -79.5, 12, 2.12), (58, 70, -73, 14, 2.05), (76, 62, -58, 16, 2.0), (92, 46, -34, 18, 2.0)], float)
_F = PchipInterpolator(FACE[:, 0], FACE[:, 1:])


def _face(P):
    z = np.clip(P[:, 2], FACE[0, 0], FACE[-1, 0])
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


def head_sdf(P, detail=1., jaw=0.):
    d = _face(P)
    d = smax(d, (P - V(0, -58, -88)) @ nrm(V(0, .50, -.86)), 20)          # ใต้คาง
    sk = ellip(P, (0, 20, 38), (74.5, 88, 82))
    d = smin(d, sk, 26)
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    d = d - 1.6 * g3(Q, (44, -52, -24), (20, 30, 18)) + 3.4 * g3(Q, (33, -76, 1), (17, 26, 11))
    if detail:
        n = rcone(P, V(0, -72.5, 2), V(0, -85.2, -24.5), 4.2, 5.0)
        n = smin(n, ellip(P, (0, -84.4, -26.5), (6.0, 6.6, 5.0)), 5)
        n = smin(n, ellip(Q, (6.6, -79.0, -27.6), (4.2, 5.6, 4.0)), 5)
        d = smin(d, n, 10)
        d = smin(d, ellip(P, (0, -77.2, -48.6), (15.0, 5.2, 3.8)), 7)
        d = smin(d, ellip(P, (0, -76.0, -57.0), (12.5, 5.8, 4.6)), 7)
        d = d + 1.3 * np.exp(-((P[:, 2] + 52.6) / 1.7) ** 2) * np.exp(-(P[:, 0] / 13.) ** 4) * (P[:, 1] < -40)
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


NECK = np.array([(-190, 0, 27, 140, 62), (-176, 0, 26, 118, 58), (-160, 0, 23, 72, 52), (-144, 0, 20, 50, 46), (-122, 0, 17, 42, 42.5), (-95, 0, 16, 40, 42), (-70, 0, 17, 40, 43), (-40, 0, 20, 41, 45), (-20, 0, 24, 40, 44)], float)


def skin_sdf(P, detail=1.):
    """หัว+คอ+ไหล่ผิว (แกนหัว)"""
    h = head_sdf(P, detail)
    Q = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    n = loft(P, NECK, 2)
    # กล้ามคอด้านข้าง + ไหปลาร้า + อก
    n = smin(n, rcone(Q, V(34, 22, -52), V(11, -24, -160), 8.5, 6.0), 12)
    ch = ellip(P, (0, 18, -240), (150, 78, 92))
    n = smin(n, ch, 30)
    n = smin(n, rcone(Q, V(16, -34, -163), V(120, -4, -158), 6.0, 7.0), 12)
    n = n + 3.2 * g3(P, (0, -40, -160), (9, 16, 8))
    return smin(h, n, 9)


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
        S.append((_bez([V(17, -60, -160) * m, V(42, -60, -168) * m, V(70, -56, -160) * m, V(96, -50, -156) * m], 20), .95, 'chest'))
        S.append((_bez([V(9, -60, -150) * m, V(13, -60, -158) * m, V(16, -60, -166) * m], 12), .75, 'chest'))
    S.append((_bez([V(24, -40, -128), V(19, -50, -140), V(13, -56, -151)], 14), .7, 'chest'))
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
