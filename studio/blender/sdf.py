"""ปั้นรูปทรงด้วยคณิตศาสตร์ (signed distance) แล้วแปลงเป็นเมช: ใช้กับแขน มือ หัว ที่ต้องเนียนต่อเนื่อง
P = จุด (N,3) เมตร; ทุกฟังก์ชันคืนระยะถึงผิว (ลบ = ข้างใน)"""
import numpy as np
from skimage.measure import marching_cubes

V = lambda *a: np.array(a, float)


def nrm(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k):
    return -smin(-a, -b, k)


def rcone(P, A, B, ra, rb, up=None, flat=1.):
    """กรวยปลายมนจาก A ไป B; up+flat = แบนลงตามแกน up"""
    A, B = np.asarray(A, float), np.asarray(B, float)
    t = B - A
    L = np.linalg.norm(t)
    t = t / L
    d = P - A
    x = d @ t
    if up is None:
        r = np.sqrt(np.maximum((d * d).sum(1) - x * x, 0))
        f = 1.
    else:
        l = nrm(np.cross(up, t))
        u = np.cross(t, l)
        r = np.hypot(d @ l, (d @ u) / flat)
        f = min(1., (1 + flat) / 2)
    b = (ra - rb) / L
    a = np.sqrt(max(1 - b * b, 1e-6))
    k = -b * r + a * x
    return f * np.where(k < 0, np.hypot(r, x) - ra, np.where(k > a * L, np.hypot(r, x - L) - rb, a * r + b * x - ra))


def ellip(P, C, R, M=None):
    """ทรงไข่ ศูนย์กลาง C รัศมี R; M = แกน (3,3) แถวละแกน"""
    q = P - np.asarray(C, float)
    if M is not None:
        q = q @ np.asarray(M, float).T
    R = np.asarray(R, float)
    k0 = np.linalg.norm(q / R, axis=1)
    k1 = np.linalg.norm(q / R ** 2, axis=1) + 1e-9
    return np.where(k0 < 1e-3, -R.min(), k0 * (k0 - 1) / k1)


def axes(x, up):
    x = nrm(x)
    y = nrm(np.cross(up, x))
    return np.array([x, y, np.cross(x, y)])


def loft(P, T, ax=0):
    """ท่อหน้าตัดรี ตามแกน ax; T แถวละ (ตำแหน่ง, ศูนย์กลางอีกสองแกน, รัศมีสองแกน) เรียงจากน้อยไปมาก (สปไลน์เรียบ)"""
    from scipy.interpolate import PchipInterpolator
    T = np.asarray(T, float)
    o = [i for i in range(3) if i != ax]
    x = np.clip(P[:, ax], T[0, 0], T[-1, 0])
    c1, c2, r1, r2 = PchipInterpolator(T[:, 0], T[:, 1:])(x).T
    a, b = P[:, o[0]] - c1, P[:, o[1]] - c2
    k0 = np.sqrt((a / r1) ** 2 + (b / r2) ** 2)
    k1 = np.sqrt((a / r1 ** 2) ** 2 + (b / r2 ** 2) ** 2) + 1e-9
    d = np.where(k0 < 1e-3, -np.minimum(r1, r2), k0 * (k0 - 1) / k1)
    e = np.abs(P[:, ax] - x)
    return np.where(e > 0, np.sqrt(np.maximum(d, 0) ** 2 + e * e) + np.minimum(d, 0) * .3, d)


def grad(f, P, h=2e-4):
    g = np.zeros_like(P)
    for i in range(3):
        e = np.zeros(3)
        e[i] = h
        g[:, i] = f(P + e) - f(P - e)
    return nrm(g)


def project(f, P, it=6, k=.9, maxd=.02):
    """ดึงจุดเข้าหาผิว"""
    P = P.copy()
    for _ in range(it):
        d = np.clip(f(P), -maxd, maxd)
        P -= grad(f, P) * (d * k)[:, None]
    return P


def mesh(f, lo, hi, step, chunk=400000, smooth=0):
    """marching cubes -> (จุด, สามเหลี่ยม)"""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    # หยาบก่อน: คำนวณละเอียดเฉพาะใกล้ผิว
    c = 4
    nc = (n + c - 1) // c + 1
    ac = [lo[i] + np.arange(nc[i]) * step * c for i in range(3)]
    G = np.stack(np.meshgrid(*ac, indexing='ij'), -1).reshape(-1, 3)
    dc = np.concatenate([f(G[i:i + chunk]) for i in range(0, len(G), chunk)]).reshape(nc)
    from scipy.ndimage import zoom, map_coordinates
    I = np.stack(np.meshgrid(*[np.arange(n[i]) / c for i in range(3)], indexing='ij'), 0)
    F = map_coordinates(dc, I, order=1, mode='nearest').astype(np.float32)
    near = np.abs(F) < step * c * 1.9
    idx = np.argwhere(near)
    Q = lo + idx * step
    F[near] = np.concatenate([f(Q[i:i + chunk]) for i in range(0, len(Q), chunk)])
    v, t, _, _ = marching_cubes(F, 0., spacing=(step,) * 3)
    return v + lo, t


def cavity(f, P, N, dist=(.004, .009, .018)):
    """ความเปิดโล่ง 0-1 (ซอก = น้อย) จากระยะผิวรอบ ๆ"""
    o = 0
    for d in dist:
        o = o + np.clip(f(P + N * d) / d, 0, 1)
    return o / len(dist)
