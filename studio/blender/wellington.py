"""บีฟเวลลิงตันทุกขั้นตอน -> assets/models/wellington.glb   แกนยาวของเนื้อ = X, วางบนพื้น y=0"""
from setkit import *
import textures as T
_c = T._cached
L, H, W2 = .264, .100, .061        # ยาว สูง ครึ่งกว้าง ของเวลลิงตัน
BL, BR = .222, .046                # เนื้อ ยาว รัศมี


def spline_col(stops, t):
    t = np.clip(t, 0, 1)
    xs = [s[0] for s in stops]
    cs = np.array([hexc(s[1]) for s in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)


# ---------------------------------------------------------------- ลาย
@_c
def tx_beef(seared, W=1024, H_=512):
    U, V = grid_uv(W, H_)
    a = V * math.tau
    P = np.stack([U * 4.4, np.cos(a) * 1.0, np.sin(a) * 1.0], -1)     # ต่อรอบไร้รอย
    big = fbm(P * [1, 1.6, 1.6], 4, 3)
    fib = fbm(P * [2.2, 26, 26], 3, 5)
    if not seared:
        c = spline_col([(0, '#8e1c26'), (.45, '#b52a30'), (.75, '#cb4242'), (1, '#dc6a60')], .5 + (big - .5) * 1.1 + (fib - .5) * .75)
        w = fbm(P * [2.0, 3.2, 3.2] + 7, 4, 11)
        v = np.abs(w - .5) + .03 * (fib - .5)
        fat = sstep(.020, .006, v) * sstep(.40, .62, fbm(P * 1.7 + 3, 2, 21))
        c = mix(c, hexc('#f3cdb9'), fat * .85)
        sk = sstep(.62, .72, fbm(P * [.8, 1.3, 1.3] + 11, 3, 31))
        c = mix(c, hexc('#e9b8a8'), sk * .38)
        h = fib * .45 + fat * .35 + big * .3
        return c, h
    cr = fbm(P * [3.2, 5.5, 5.5], 5, 41)
    pt = fbm(P * [7, 12, 12], 4, 43)
    t = .46 + (cr - .5) * 1.7 + (pt - .5) * .8
    c = spline_col([(0, '#2a140b'), (.30, '#4a2413'), (.55, '#74401f'), (.78, '#a4642f'), (1, '#cf9250')], t)
    c = mix(c, hexc('#a04a36'), sstep(.60, .74, big) * .35)
    return c, cr * .8 + pt * .5 + fib * .2


@_c
def tx_ham(W=768, H_=384):
    """แฮมแผ่นบาง (u ยาว v กว้าง) มีมันขอบบน"""
    U, V = grid_uv(W, H_)
    P = np.stack([U * 3, V * 3, 0 * U], -1)
    n = fbm(P * [1.2, 2.4, 1], 4, 2)
    s = fbm(P * [2, 14, 1], 3, 8)
    c = spline_col([(0, '#b8414e'), (.5, '#d8636a'), (1, '#ee9a92')], .5 + (n - .5) * 1.3 + (s - .5) * .7)
    wv = .84 + .05 * np.sin(U * 7) + (n - .5) * .16
    c = mix(c, hexc('#fdeade'), sstep(-.02, .03, V - wv))
    for q, wd in ((.52, .020), (.27, .013)):
        d = np.abs(V - q - .06 * np.sin(U * 5 + q * 20) - (n - .5) * .30)
        c = mix(c, hexc('#fbdccb'), sstep(wd, wd * .3, d) * sstep(.42, .55, fbm(P * 1.3 + q * 9, 2, 4)) * .9)
    return c, n * .6 + s * .3


@_c
def tx_hamlog(W=1024, H_=512):
    """แฮมพันรอบก้อน: แผ่นซ้อนเหลื่อมกัน"""
    U, V = grid_uv(W, H_)
    ham = tx_ham()[0]
    n = 5
    x = U * n + .10 * np.sin(V * math.tau * 1 + 1) + (fbm(tile_p(U, V, 5, 4), 3, 4, (5, 4, 1)) - .5) * .25
    i = np.floor(x)
    f = x - i
    hh, ww = ham.shape[:2]
    yy = ((1 - (f * .98 + .01)) * hh).astype(int) % hh
    xx = (((V * .9 + i * .37) % 1) * ww).astype(int) % ww
    c = ham[yy, xx]
    c = c * (.72 + .28 * sstep(0, .10, f))[..., None]
    return c, f * .6


@_c
def tx_dux(N=512):
    U, V = grid_uv(N, N)
    n = 34
    P = np.stack([U * n, V * n], -1)
    I = np.floor(P).astype(int)
    d1 = np.full(U.shape, 9.)
    idd = np.zeros(U.shape)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            J = I + [dx, dy]
            k = (J[..., 0] % n) * 57 + (J[..., 1] % n) * 131 + 3
            c = J + .5 + np.stack([T._harr(k, 1) - .5, T._harr(k, 2) - .5], -1) * .8
            v = P - c
            r = .7 + .6 * T._harr(k, 3)
            d = np.hypot(v[..., 0] * (1 + T._harr(k, 5) * .7), v[..., 1]) / r
            nw = d < d1
            idd = np.where(nw, k, idd)
            d1 = np.minimum(d1, d)
    t = T._harr(idd, 7)
    c = spline_col([(0, '#3a261b'), (.45, '#5d412d'), (.8, '#846246'), (1, '#b08a62')], t * .9)
    c = mix(c, hexc('#5f7d35'), (T._harr(idd, 9) > .955) * .9)
    c = c * (1.08 - .62 * sstep(.25, .72, d1))[..., None]
    return c, 1 - d1


def score_field(x, s, S):
    """ลายกรีดรูปใบไม้: x ตามยาว, s ระยะจากสัน (+-), S = ครึ่งเส้นรอบรูปที่กรีดถึง -> (ระยะถึงเส้นใกล้สุด (ม.), ลำดับ 0-1, ระยะกลางช่อง)"""
    a = np.abs(s)
    sp = .0225
    xs = x + .034 * (a / S) ** .85 * 1.0
    q = xs / sp
    i = np.floor(q + .5)
    d = np.abs(q - i) * sp * .80
    out = (a > S) | (np.abs(xs) > L / 2 - .020)
    d = np.where(out, 9, d)
    spine = np.where(np.abs(x) < L / 2 - .024, a, 9)
    order = np.clip((i * sp + L / 2) / L, 0, 1)
    dd = np.minimum(d, spine)
    return dd, np.where(spine < d, .02, .06 + .94 * order)


def profile(nv=100):
    """หน้าตัดเวลลิงตัน (z, y) เริ่มที่ก้นกลาง วนรอบ; คืน s = ระยะจากสันบน"""
    th = np.linspace(0, math.tau, nv, endpoint=False)
    z = W2 * np.sign(-np.sin(th)) * np.abs(np.sin(th)) ** .90
    y = H * .47 - H * .53 * np.cos(th)
    y = .5 * (y + np.sqrt(y * y + .0050 ** 2)) - .0008
    p = np.stack([z, y], 1)
    d = np.linalg.norm(np.diff(np.concatenate([p, p[:1]]), axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(d)[:-1]])
    tot = d.sum()
    return p, s - tot / 2, tot


@_c
def tx_pastry(kind, W=1024, H_=512):
    """kind raw/baked/mask — uv: u ยาว, v รอบ (0=ก้น .5=สัน)"""
    U, V = grid_uv(W, H_)
    p, s0, tot = profile(256)
    s = (V - .5) * tot
    x = (U - .5) * L
    a = V * math.tau
    P = np.stack([U * 5, np.cos(a) * 1.2, np.sin(a) * 1.2], -1)
    n = fbm(P, 4, 2)
    f = fbm(P * [1.5, 9, 9], 4, 6)
    if kind == 'raw':
        c = spline_col([(0, '#ecd29c'), (.5, '#f5e2b8'), (1, '#fdf1d6')], .5 + (n - .5) * 1.1 + (f - .5) * .5)
        return c, n * .3 + f * .2
    S = tot * .345
    dd, order = score_field(x, s, S)
    if kind == 'mask':
        ln = sstep(.0016, .0006, dd)
        return np.stack([ln, order, n], -1), n
    # อบแล้ว: สันของแต่ละกลีบเข้ม ร่องกรีดสีอ่อนเป็นชั้น ๆ ก้นซีด
    mid = np.clip(dd / .0095, 0, 1)
    up = sstep(.30, .0, np.abs(V - .5))
    t = .28 + .40 * up + .26 * np.where(dd < 1, mid ** .8, .75) + (n - .5) * .75 + (f - .5) * .42
    c = spline_col([(0, '#f3d291'), (.22, '#eab65f'), (.48, '#d98f35'), (.72, '#b9661f'), (.90, '#934613'), (1, '#6f300c')], t)
    gr = sstep(.0030, .0008, dd + (f - .5) * .0016)
    c = mix(c, spline_col([(0, '#f7dfa6'), (1, '#e2ab58')], f), gr * .92)
    bot = sstep(.10, .0, np.minimum(V, 1 - V))
    c = mix(c, hexc('#c98a45'), bot * .55)
    return c, n * .4 + f * .35


@_c
def tx_cross(N=1024):
    """หน้าตัด: ภาพครอบคลุม z +-.07, y -.02..+.12"""
    U, V = grid_uv(N, N)
    z, y = (U - .5) * .14, V * .14 - .02
    p, s0, tot = profile(256)
    n0 = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    n0 = np.stack([n0[:, 1], -n0[:, 0]], 1)
    n0 /= np.linalg.norm(n0, axis=1, keepdims=True) + 1e-9
    n0 *= np.sign((n0 * (p - [0, H * .48])).sum(1))[:, None]
    p = p + n0 * (.0066 * sstep(-tot * .47, -tot * .38, s0) * sstep(tot * .47, tot * .38, s0))[:, None]     # แป้งพองออกตอนอบ
    # ระยะถึงขอบนอก (บวก = ข้างใน)
    q = np.concatenate([p, p[:1]])
    P = np.stack([z, y], -1).reshape(-1, 2)
    best = np.full(len(P), 9.)
    for i in range(0, 256):
        A, B_ = q[i], q[i + 1]
        ab = B_ - A
        t = np.clip(((P - A) @ ab) / (ab @ ab), 0, 1)
        d = np.hypot(P[:, 0] - A[0] - t * ab[0], P[:, 1] - A[1] - t * ab[1])
        best = np.minimum(best, d)
    cz, cy = z.reshape(-1), y.reshape(-1)
    ins = np.zeros(len(P), bool)
    for i in range(256):          # จุดอยู่ในเส้นปิดหรือไม่ (นับจำนวนครั้งที่ตัดขอบ)
        (x0, y0), (x1, y1) = q[i], q[i + 1]
        if y0 != y1:
            ins ^= ((y0 > P[:, 1]) != (y1 > P[:, 1])) & (P[:, 0] < (x1 - x0) * (P[:, 1] - y0) / (y1 - y0) + x0)
    D = np.where(ins, best, -best).reshape(N, N)
    ang = np.arctan2(z, y - H * .48)
    w = fbm(np.stack([np.cos(ang) * 3, np.sin(ang) * 3, 0 * z], -1), 3, 3)
    w2 = fbm(np.stack([z * 420, y * 420, 0 * z], -1), 3, 5)
    w3 = fbm(np.stack([z * 90, y * 90, 0 * z], -1), 4, 7)
    bt = sstep(.030, .004, y)                               # ก้นแป้งบางกว่า
    e1 = .0142 - .0050 * bt + (w - .5) * .0050 + (w3 - .5) * .003      # แป้ง
    e2 = e1 + .0070 + (w3 - .5) * .0036                    # ดุกแซล
    e3 = e2 + .0021                                        # แฮม
    # แป้ง: ผิวกรอบบาง + ชั้นฟูไม่สม่ำเสมอ
    w4 = fbm(np.stack([np.cos(ang) * 9, np.sin(ang) * 9, D * 160], -1), 3, 23)
    lay = .5 + .5 * np.sin((D + (w4 - .5) * .0050 + (w3 - .5) * .004) * 3000 + w * 12)
    gap = sstep(.62, .80, w4) * sstep(.55, .95, lay)
    pt = np.clip(D / e1, 0, 1)
    c = spline_col([(0, '#a9581a'), (.07, '#cf832c'), (.16, '#ebb765'), (.30, '#f6dca6'), (.75, '#fbe9c2'), (1, '#edcf96')], pt)
    c = c * (.95 + .07 * lay)[..., None]
    c = mix(c, hexc('#c99a55'), gap * .75 * sstep(.05, .2, pt) * sstep(1., .85, pt))
    dux = tx_dux()[0]
    k = dux.shape[0]
    dc = dux[(np.abs(y) * 7000).astype(int) % k, (np.abs(z + .1) * 7000).astype(int) % k]
    c = mix(c, np.clip(dc * 1.28 + .03, 0, 1), sstep(-.0004, .0004, D - e1))
    hc = mix(hexc('#cf5860'), hexc('#f4bdb0'), sstep(.58, .70, w2) * .8)
    c = mix(c, hc, sstep(-.0003, .0003, D - e2))
    # เนื้อ: ขอบน้ำตาลบาง -> ชมพู -> แดงกุหลาบ
    b = np.clip((D - e3) / .034, 0, 1)
    gr = fbm(np.stack([z * 260, y * 260, 0 * z], -1), 3, 13)
    bc = spline_col([(0, '#80472f'), (.05, '#b87663'), (.13, '#dc8c82'), (.30, '#e2706c'), (.60, '#dc545a'), (1, '#d3454f')], b + (w3 - .5) * .14)
    fb = fbm(np.stack([z * 700 + y * 260, y * 420 - z * 200, 0 * z], -1), 3, 19)
    bc = bc * (.93 + .10 * gr + .06 * fb)[..., None]
    bc = mix(bc, hexc('#f0a39a'), sstep(.60, .78, fb) * .28)
    c = mix(c, bc, sstep(-.0003, .0003, D - e3))
    hgt = np.where(D < e1, .62 + .18 * lay - .45 * gap, np.where(D < e2, .4 + .6 * w2, .75 + .12 * gr + .06 * fb))
    return c, hgt


# ---------------------------------------------------------------- รูปทรง
def beef(n, seared=False):
    nu, nv = 72, 56
    u = np.linspace(0, 1, nu)
    a = np.linspace(0, math.tau, nv, endpoint=False)
    G = np.zeros((nu, nv, 3))
    for i, t in enumerate(u):
        x = (t - .5) * BL
        e = min(t, 1 - t) / .11
        r = BR * (math.sqrt(1 - (1 - min(e, 1)) ** 2) * .995 + .005)
        r *= 1.0 + .06 * math.sin(t * 5.2 + .4) - .10 * t ** 3 * .6
        G[i] = np.stack([np.full(nv, x), r * 1.03 * np.sin(a), BR * .93 - r * .93 * np.cos(a)], 1)
    P = G.reshape(-1, 3)
    c = np.array([0, 0, BR * .93])
    d = (P - c) * [0, 1, 1]
    nn = fbm(P * 24 + 5, 3, 4)[:, None]
    P = P + d * (nn - .5) * .16 + d * (fbm(P * [30, 90, 90] + 2, 2, 9)[:, None] - .5) * .05
    G = P.reshape(nu, nv, 3)
    col, h = tx_beef(seared)
    m = T.pbr('beef_seared' if seared else 'beef_raw', col, h, .42 if seared else .30, 5 if seared else 2.6, .35)
    o = grid_mesh(n, G, [m], wrap_u=True, cap0=True, cap1=True)
    bm_fix(o)
    return white(o)


def bm_fix(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def well_grid(baked, nu=176, nv=104):
    p, s, tot = profile(nv)
    u = np.linspace(0, 1, nu)
    x = (u - .5) * L
    G = np.zeros((nu, nv, 3))
    X, S_ = np.meshgrid(x, s, indexing='ij')
    e = np.clip((L / 2 - np.abs(X)) / .030, 0, 1)
    k = np.sqrt(np.clip(1 - (1 - e) ** 2.4, 0, 1)) * .94 + .06 * e ** .5
    z = p[None, :, 0] * k
    yc = H * .40
    y = np.where(p[None, :, 1] > yc, yc + (p[None, :, 1] - yc) * k, yc + (p[None, :, 1] - yc) * (.55 + .45 * k))
    P = np.stack([X, z, y], -1)
    # จีบพับปลาย
    ang = np.arctan2(z, y - yc)
    P[..., 0] += np.sign(X) * (1 - e) ** 2 * .003 * np.sin(ang * 7)
    if not baked:
        P += ((fbm(P * 45, 3, 6) - .5) * .0030)[..., None] * np.stack([0 * z, z, y - yc], -1) / .05
        return P, S_, tot
    # พองเป็นกลีบ + ร่อง + ผิวกรอบ
    N = np.stack([0 * z, z, (y - yc) * 1.1], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    N[..., 0] = np.sign(X) * (1 - e) ** 2
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    dd, _ = score_field(X, S_, tot * .345)
    up = sstep(-tot * .47, -tot * .40, S_) * sstep(tot * .47, tot * .40, S_)
    bulge = np.where(dd < 1, .0068 * np.sqrt(np.clip(1 - (1 - np.clip(dd / .0090, 0, 1)) ** 2, 0, 1)), .0055)
    nse = (fbm(P * 60 + 3, 4, 8) - .5) * .0062 + (fbm(P * 190 + 3, 2, 18) - .5) * .0022
    return P + N * ((bulge + .0015 + nse) * up)[..., None], S_, tot


def pastry_mats():
    r, rh = tx_pastry('raw')
    b, bh = tx_pastry('baked')
    return T.pbr('pastry_raw', r, rh, .62, 1.2), T.pbr('pastry_baked', b, bh, .40, 3.0, .30)


def well(n='well'):
    """ก้อนห่อแป้ง: ฐาน = ดิบ, shape key 'puff' = อบแล้ว; ใส่ลายดิบ ลายสุก และมาสก์รอยกรีดในเกม"""
    A, S_, tot = well_grid(False)
    Bk, _, _ = well_grid(True)
    mr, mb = pastry_mats()
    o = grid_mesh(n, A, [mr], wrap_u=True, cap0=True, cap1=True)
    white(o)
    nv = A.shape[1]
    V = np.concatenate([Bk.reshape(-1, 3), Bk[0].mean(0)[None], Bk[-1].mean(0)[None]])
    flat = np.concatenate([A.reshape(-1, 3), A[0].mean(0)[None], A[-1].mean(0)[None]])
    assert len(o.data.vertices) == len(flat)
    uvfix(o, A.shape)
    o.shape_key_add(name='Basis')
    k = o.shape_key_add(name='puff')
    k.data.foreach_set('co', V.astype(np.float32).ravel())
    return o


def uvfix(o, sh):
    """uv: u ตามยาว v รอบ (ไม่มีรอยต่อที่สัน)"""
    nu, nv = sh[:2]
    lay = o.data.uv_layers['UVMap']
    n = nu * nv
    for p in o.data.polygons:
        js = [o.data.loops[l].vertex_index for l in p.loop_indices]
        vv = [(j % nv) / nv if j < n else None for j in js]
        hi = max(v for v in vv if v is not None)
        for l, j, v in zip(p.loop_indices, js, vv):
            if v is None:
                lay.data[l].uv = (0. if j == n else 1., hi)
                continue
            if v == 0 and hi > .6:
                v = 1.
            lay.data[l].uv = ((j // nv) / (nu - 1), v)


def cross_mat():
    c, h = tx_cross()
    return T.pbr('cross', c, h, .34, 2.4, .35)


def baked_obj(n):
    Bk, _, _ = well_grid(True)
    o = grid_mesh(n, Bk, [pastry_mats()[1]], wrap_u=True, cap0=True, cap1=True)
    uvfix(o, Bk.shape)
    bm_fix(o)
    return white(o)


def slab(src, n, x0, x1):
    """ตัดก้อนสุกช่วง x0..x1 แล้วแปะหน้าตัด"""
    o = src.copy()
    o.data = src.data.copy()
    link(o)
    o.name = o.data.name = n
    o.data.materials.append(cross_mat())
    bm = bmesh.new()
    bm.from_mesh(o.data)
    lay = bm.loops.layers.uv.active
    for x, s in ((x0, -1), (x1, 1)):
        if x is None:
            continue
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6, plane_co=(x, 0, 0), plane_no=(s, 0, 0), clear_outer=True)
        ed = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        f = bmesh.ops.contextual_create(bm, geom=ed)['faces']
        for q in f:
            q.normal_update()
            if q.normal.x * s < 0:
                q.normal_flip()
            q.material_index = 1
            q.smooth = False
            # แบ่งเป็นรูปพัดเพื่อให้เงาเนียน
        r = bmesh.ops.poke(bm, faces=f)
        for q in r['faces']:
            q.material_index = 1
            q.smooth = False
            for l in q.loops:
                l[lay].uv = ((l.vert.co.y if s < 0 else l.vert.co.y) / .14 + .5, (l.vert.co.z + .02) / .14)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.link_faces[0].material_index != e.link_faces[1].material_index:
                e.smooth = False
    bm.to_mesh(o.data)
    bm.free()
    c = ((x0 if x0 is not None else -L / 2) + (x1 if x1 is not None else L / 2)) / 2
    warp(o, lambda P: P - [c, 0, 0])
    print(n, 'center x', round(c, 4), 'tris', tris([o]))
    return white(o)


def bite(src, n, keep_bite):
    """คำที่ตัดด้วยส้อม: ชิ้นบนขวาของสไลซ์"""
    o = src.copy()
    o.data = src.data.copy()
    link(o)
    o.name = o.data.name = n
    c = rbox('c', (.2, .062, .062), .010, 4, (0, .052, .083), rot=(.35, 0, 0))
    c.data.materials.append(o.data.materials[1])
    cut(o, c, 'INTERSECT' if keep_bite else 'DIFFERENCE')
    me = o.data
    # ผิวที่ตัดใหม่ -> ลายเนื้อ
    lay = me.uv_layers['UVMap']
    for p in me.polygons:
        if p.material_index >= 1:
            p.material_index = 1
            if abs(p.normal.x) < .5:
                for l in p.loop_indices:
                    v = me.vertices[me.loops[l].vertex_index].co
                    lay.data[l].uv = (v.y / .14 + .5 + v.x * 1.5, (v.z + .02) / .14 + v.x * 1.5)
    while len(me.materials) > 2:
        me.materials.pop(index=len(me.materials) - 1)
    if keep_bite:
        P = coords(o)
        m = (P.max(0) + P.min(0)) / 2
        print('bite center', m, 'size', P.max(0) - P.min(0))
        warp(o, lambda P: P - m)
    white(o)
    auto_smooth(o, 38)
    return o


def ham_slice(n='ham_slice'):
    nu, nv = 40, 20
    G = np.zeros((nv, nu, 3))
    for j, v in enumerate(np.linspace(-1, 1, nv)):
        for i, u in enumerate(np.linspace(-1, 1, nu)):
            q = 1 - .16 * abs(u) ** 3
            x, y = u * .066 * (1 - .10 * abs(v) ** 3), v * .038 * q + .004 * math.sin(u * 3)
            G[j, i] = (x + .0015 * math.sin(v * 7), y, .0022 + .0016 * math.sin(u * 8 + v * 3) * (.3 + abs(v)) + .0010 * math.sin(v * 11 + u * 4))
    c, h = tx_ham()
    o = grid_mesh(n, G, [T.pbr('ham', c, h, .34, 1.5, .25)])
    mod(o, 'SOLIDIFY', thickness=.0012)
    return white(o)


def hamlog(n='hamlog', film=False):
    """ก้อนพันแฮม; film = ห่อฟิล์มบิดปลายแบบลูกอม"""
    R = BR + .0085
    nu, nv = 84, 56
    a = np.linspace(0, math.tau, nv, endpoint=False)
    c, h = tx_hamlog()
    m = T.pbr('hamlog', c, h, .36, 2.0, .3)
    x = np.linspace(-1, 1, nu) * (BL / 2 + .008)
    G = []
    for xi in x:
        e = min((BL / 2 + .008 - abs(xi)) / .026, 1)
        r = R * math.sqrt(max(1 - (1 - e) ** 2.2, 0)) + .0004
        G.append(np.stack([np.full(nv, xi), r * np.sin(a), R * .97 - r * .97 * np.cos(a)], 1))
    G = np.array(G)
    o = grid_mesh(n if not film else 'core', G, [m], wrap_u=True, cap0=True, cap1=True)
    P = coords(o)
    d = (P - [0, 0, R * .97]) * [0, 1, 1]
    set_coords(o, P + d * (fbm(P * 34, 3, 2)[:, None] - .5) * (.03 if film else .07))
    bm_fix(o)
    white(o)
    if not film:
        return o
    fm = mat('film', '#ffffff', .07, alpha=.20, coat=1.)
    fx = np.concatenate([np.linspace(-.176, -.104, 26), np.linspace(-.098, .098, 24), np.linspace(.104, .176, 26)])
    G = []
    aa = np.linspace(0, math.tau, 72, endpoint=False)
    for xi in fx:
        t = abs(xi)
        r0 = np.interp(t, [0, .108, .121, .128, .134, .142, .160, .176], [R + .0034, R + .0030, .038, .0150, .0085, .0110, .0215, .0270])
        k = np.interp(t, [0, .108, .121, .130, .150, .176], [.006, .010, .10, .30, .42, .50])
        tw = np.interp(t, [.10, .176], [0, 2.4]) * math.copysign(1, xi)
        rr = r0 * (1 + k * np.sin(aa * 9 + tw * 2 + t * 40))
        G.append(np.stack([np.full(72, xi), rr * np.sin(aa + tw), R * .97 - rr * .97 * np.cos(aa + tw)], 1))
    f = grid_mesh('f', np.array(G), [fm], wrap_u=True)
    bm_fix(f)
    white(f)
    f.name = 'glass_film'
    e = empty(n)
    o.parent = f.parent = e
    return e


def dough(n='dough'):
    """ก้อนแป้ง (ขยายเป็นแผ่นในเกม) ขนาด 1x1 หนา 1"""
    o = rbox(n, (1, 1, 1), .10, 5, (0, 0, .5), mats=[pastry_mats()[0]])
    mod(o, 'SUBSURF', levels=1, render_levels=1)
    apply_tf(o)
    box_uv(o, 1.)
    P = coords(o)
    set_coords(o, P * [1, 1, 1] + np.stack([(fbm(P * 3, 3, 1) - .5) * .06, (fbm(P * 3 + 9, 3, 2) - .5) * .06, 0 * P[:, 0]], 1))
    return white(o)


def shell(n, top):
    G = []
    a = np.linspace(0, math.tau, 40, endpoint=False)
    for t in np.linspace(0, 1, 14):
        th = t * math.pi / 2
        jag = .0028 * np.sign(np.sin(a * 9)) * np.abs(np.sin(a * 9)) ** .6 * (t > .97)
        r = .0215 * math.sin(th)
        G.append(np.stack([r * np.cos(a), r * np.sin(a), np.full(40, -(.027 if top else .022) * math.cos(th)) + jag], 1))
    o = grid_mesh(n, np.array(G), [mat('eggshell', '#f0c9a0', .6)], wrap_u=True)
    weld(o, 1e-5)
    mod(o, 'SOLIDIFY', thickness=.0010)
    bm_fix(o)
    return white(o)


def yolk(n='yolk'):
    y = ball('y', .0165, (0, 0, .0085), (1, 1, .62), 28, [mat('yolkm', '#f7a21b', .16, coat=.8)])
    w = lathe('w', [(0, .0052), (.020, .0050), (.034, .0032), (.041, .0005), (.0415, 0)], 40, [mat('eggwhite', '#fdf3d6', .08, alpha=.55, coat=1.)], smooth_n=16)
    warp(w, lambda P: P * np.stack([1 + .10 * np.sin(3 * np.arctan2(P[:, 1], P[:, 0]) + 1)] * 2 + [np.ones(len(P))], 1))
    white(y)
    white(w)
    w.name = 'glass_white'
    e = empty(n)
    y.parent = w.parent = e
    return e


def liquid(n, r, col, h=.004):
    o = lathe(n, [(0, h), (r * .80, h), (r * .94, h * .9), (r, h * .4), (r * .985, 0)], 48, [mat(n + 'm', col, .10, coat=.8)], smooth_n=20)
    return white(o)


def mash(n='mash'):
    """มันบดปาดเป็นวน"""
    a = np.linspace(0, math.tau, 72, endpoint=False)
    G = []
    for t in np.linspace(0, 1, 34):
        r = .040 * (1 - t) ** .75 + .0004
        sw = np.sin(a * 1 + t * 15)
        z = .031 * t ** .80 + .0030 * sw * math.sin(t * math.pi)
        rr = r * (1 + .10 * sw * math.sin(t * math.pi) + .05 * np.sin(a * 3 + 2))
        G.append(np.stack([rr * np.cos(a), rr * np.sin(a), z * np.ones(72)], 1))
    o = grid_mesh(n, np.array(G), [mat('mashm', '#ffffff', .62)], wrap_u=True, cap1=True)
    bm_fix(o)
    bumpy(o, .0011, 150, 5, 3)
    P = coords(o)
    vcol(o, mix(hexc('#f3dc9b'), hexc('#fff3c9'), np.clip(P[:, 2] / .03, 0, 1) ** .7) * (.93 + .10 * fbm(P * 160, 2, 3))[:, None])
    return o


def steak_fat(n='beef_whole'):
    """เนื้อก้อนใหญ่โชว์ในตู้ร้านเนื้อ (มีเชือกมัด)"""
    o = beef(n)
    s = mat('twine', '#f0dcb4', .9)
    B_ = [o]
    for x in np.linspace(-.075, .075, 5):
        i = (x / BL + .5)
        r = BR * (1.0 + .06 * math.sin(i * 5.2 + .4) - .06 * i ** 3)
        B_.append(white(tube('s', [(x + .002 * math.sin(t * 2), (r * 1.03 + .002) * math.sin(t), BR * .93 - (r * .93 + .002) * math.cos(t)) for t in np.linspace(0, math.tau, 40)], .0020, 6, [s], caps=False)))
    return join(B_, n)


if __name__ == '__main__':
    t0 = time.time()
    reset()
    src = baked_obj('_src')
    X = [('cut_main', None, .030), ('slice_b', .030, .058), ('slice_a', .058, .086), ('cut_end', .086, None)]
    objs = [beef('beef_raw'), beef('beef_seared', True), steak_fat(), ham_slice(), hamlog(), hamlog('filmlog', True), dough(), well()]
    objs += [slab(src, n, a, b) for n, a, b in X]
    sl = next(o for o in objs if o.name == 'slice_a')
    objs += [bite(sl, 'bite', True), bite(sl, 'slice_bitten', False)]
    objs += [shell('shell_a', True), shell('shell_b', False), yolk(), liquid('eggwash', .068, '#f6b733'), liquid('sauce_pool', .040, '#4d2314', .0034), mash()]
    bpy.data.objects.remove(src)
    # แผ่นตัวอย่างลาย: ดุกแซล + ฟิล์ม + ลายสุก + มาสก์ (เกมหยิบเท็กซ์เจอร์ไปใช้กับแผ่นม้วน)
    c, h = tx_dux()
    sw = quad((-.05, 0, .05), (.05, 0, .05), (.05, 0, -.05), (-.05, 0, -.05), T.pbr('duxelles', c, h, .62, 3.), 2, 2, name='tex_dux')
    sb = quad((-.05, 0, .05), (.05, 0, .05), (.05, 0, -.05), (-.05, 0, -.05), pastry_mats()[1], 2, 2, name='tex_baked')
    k, _ = tx_pastry('mask')
    im = np_image('pastry_mask', k, False, 'PNG')
    sm = quad((-.05, 0, .05), (.05, 0, .05), (.05, 0, -.05), (-.05, 0, -.05), mat('pastry_mask', '#ffffff', 1., tex=im), 2, 2, name='tex_mask')
    objs += [sw, sb, sm]
    print('t', round(time.time() - t0, 1), flush=True)
    ms = [o for r in objs for o in descend(r) if o.type == 'MESH' and not o.name.startswith(('tex_', 'glass_'))]
    for i, o in enumerate(objs):
        o.location = ((i % 6) * .40, -(i // 6) * .28, 0)
    bpy.context.view_layer.update()
    ao(ms, rays=14, dist=.03, strength=.5)
    print('ao', round(time.time() - t0, 1), flush=True)
    if '--preview' in sys.argv:
        d = sys.argv[sys.argv.index('--preview') + 1]
        w = next(o for o in objs if o.name == 'well')
        w.data.shape_keys.key_blocks['puff'].value = 0
        pc = {o.name: o for o in objs}
        keep = {k: pc[k].location.copy() for k in ('cut_main', 'slice_a', 'slice_b')}
        pc['cut_main'].location = (5, 0, 0)
        pc['slice_b'].location, pc['slice_b'].rotation_euler = (5.155, -.005, .030), (0, math.pi / 2 - .25, 0)
        pc['slice_a'].location, pc['slice_a'].rotation_euler = (5.245, -.01, .014), (0, math.pi / 2 - .02, 0)
        preview(os.path.join(d, 'well_cut.png'), target=(5.06, 0, .035), dist=.62, yaw=48, pitch=26, fov=32, res=(800, 600), samples=10, sun=2.4, bg='#d9cdbb')
        for k in keep:
            pc[k].location, pc[k].rotation_euler = keep[k], (0, 0, 0)
    for o in objs:
        o.location = (0, 0, 0)
    export(os.path.join(MODELS, 'wellington.glb'), objs)
    save_blend('wellington')
    print('done', round(time.time() - t0, 1), flush=True)
