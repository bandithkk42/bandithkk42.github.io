"""พื้นผิวทั้งหมดวาดด้วย numpy (ไม่ใช้รูปจากภายนอก) ต่อขอบไร้รอย"""
from lib import *
import functools, hashlib


def _cached(fn):
    """จำผลลายที่คำนวณแล้วไว้ใน .cache (ปั้นรอบต่อไปเร็วขึ้นมาก)"""
    import inspect
    src = inspect.getsource(fn)

    @functools.wraps(fn)
    def w(*a, **k):
        d = os.path.join(HERE, '.cache')
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, fn.__name__ + '_' + hashlib.md5((src + repr(a) + repr(sorted(k.items()))).encode()).hexdigest()[:12] + '.npz')
        if os.path.exists(p):
            z = np.load(p)
            r = [z[n] for n in z.files]
        else:
            r = fn(*a, **k)
            r = list(r) if isinstance(r, tuple) else [r]
            np.savez(p, *[x.astype(np.float32) for x in r])
        return tuple(r) if len(r) > 1 else r[0]
    return w


@_cached
def planks(name, N=1024, rows=8, cols=2, base=('#c98f56', '#a86c3a'), gap='#5f3a20', var=.16, grain=1., seed=0, fmt='WEBP'):
    """ไม้แผ่น เรียงแนวนอน (u = ตามยาวแผ่น)"""
    U, V = grid_uv(N, N)
    r = np.floor(V * rows).astype(int) % rows
    off = np.array([_h(i, seed) for i in range(rows)])[r]
    uu = (U * cols + off)
    c = np.floor(uu).astype(int) % cols
    fu, fv = uu % 1, (V * rows) % 1
    pid = r * 31 + c * 7 + seed
    rnd = _harr(pid, 3)
    g = fbm(np.stack([fu * 6 / cols, V * 90, pid * 3.7], -1), 4, seed + 1, None)
    g = g * .65 + .35 * fbm(np.stack([fu * 14 / cols, V * 260, pid * 1.3], -1), 2, seed + 2, None)
    ring = .5 + .5 * np.sin((fbm(np.stack([fu * 3 / cols, V * rows * 1.6, pid * 9.1], -1), 3, seed + 5) * 9 + fv * 2.2) * 6)
    t = np.clip(.45 + (rnd - .5) * var * 5 + (g - .5) * 1.0 * grain + (ring - .5) * .28 * grain, 0, 1)
    col = mix(hexc(base[0]), hexc(base[1]), t)
    e = np.minimum(np.minimum(fv, 1 - fv) / rows, np.minimum(fu, 1 - fu) / cols)
    k = sstep(.0008, .0030, e)
    col = mix(hexc(gap), col, .35 + .65 * k)
    h = k * .6 + g * .10 * grain
    return col, h


def _h(n, s=0):
    x = math.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453
    return x - math.floor(x)


def _harr(n, s=0):
    x = np.sin(n * 127.1 + s * 311.7 + 74.7) * 43758.5453
    return x - np.floor(x)


@_cached
def butcher(N=1024, seed=3):
    """ท็อปไม้ต่อชิ้น"""
    U, V = grid_uv(N, N)
    rows = 14
    r = np.floor(V * rows).astype(int)
    off = _harr(r, 9)
    uu = U * 3 + off
    c = np.floor(uu).astype(int) % 3
    fu, fv = uu % 1, (V * rows) % 1
    pid = r * 17 + c * 5 + seed
    rnd = _harr(pid, 1)
    g = fbm(np.stack([fu * 1.7, V * 80, pid * 2.3], -1), 4, seed)
    t = np.clip(.40 + (rnd - .5) * .62 + (g - .5) * .85, 0, 1)
    col = mix(hexc('#e8bd84'), hexc('#c08a4e'), t)
    e = np.minimum(np.minimum(fv, 1 - fv) / rows, np.minimum(fu, 1 - fu) / 3)
    k = sstep(.0002, .0014, e)
    col = mix(col * .72, col, k)
    return col, k * .3 + g * .1


@_cached
def tiles(N=1024, n=8, cols=('#9fcabd', '#b9dccf', '#86b8aa'), grout='#f1ead9', seed=2, gap=.045, wob=.012):
    """กระเบื้องทำมือ ขอบบิดนิด ๆ"""
    U, V = grid_uv(N, N)
    w = (fbm(tile_p(U, V, 6, 6), 2, seed, (6, 6, 1)) - .5) * wob * 2
    x, y = U * n + w * n * .5, V * n - w * n * .5
    i, j = np.floor(x).astype(int) % n, np.floor(y).astype(int) % n
    fx, fy = x % 1 - .5, y % 1 - .5
    q = np.maximum(np.abs(fx), np.abs(fy))
    r = .06
    d = np.hypot(np.maximum(np.abs(fx) - (.5 - gap - r), 0), np.maximum(np.abs(fy) - (.5 - gap - r), 0)) - r
    m = sstep(.012, -.012, d)
    pid = i * 13 + j * 29 + seed
    t = _harr(pid, 1)
    tone = fbm(np.stack([x * 1.1, y * 1.1, pid * 1.7], -1), 3, seed)
    c = mix(hexc(cols[0]), hexc(cols[1]), t)
    c = mix(c, hexc(cols[2]), np.clip(_harr(pid, 2) * .7 + (tone - .5) * 1.1, 0, 1))
    col = mix(hexc(grout), c, m)
    h = np.clip(-d * 5, 0, 1) ** .5 * .5 + m * .2 + (tone - .5) * .25 * m + (fx * (_harr(pid, 5) - .5) + fy * (_harr(pid, 6) - .5)) * .35 * m
    return col, h, m


@_cached
def cobble(N=1024, n=9, seed=5):
    """หินปูถนน (voronoi ต่อขอบ)"""
    U, V = grid_uv(N, N)
    P = np.stack([U * n, V * n], -1)
    I = np.floor(P).astype(int)
    d1 = np.full(U.shape, 9.)
    d2 = np.full(U.shape, 9.)
    idd = np.zeros(U.shape)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            J = I + [dx, dy]
            k = (J[..., 0] % n) * 57 + (J[..., 1] % n) * 131 + seed
            c = J + .5 + np.stack([_harr(k, 1) - .5, _harr(k, 2) - .5], -1) * .62 + np.stack([0 * k, (J[..., 0] % 2) * .0], -1)
            v = np.abs(P - c)
            d = (v[..., 0] ** 2.6 + v[..., 1] ** 2.6) ** (1 / 2.6)
            nw = d < d1
            d2 = np.where(nw, d1, np.minimum(d2, d))
            idd = np.where(nw, k, idd)
            d1 = np.minimum(d1, d)
    e = d2 - d1
    m = sstep(.05, .16, e)
    t = _harr(idd, 4)
    nn = fbm(tile_p(U, V, 40, 40), 3, seed, (40, 40, 1))
    c = mix(hexc('#d9c7ae'), hexc('#b9a58d'), t)
    c = mix(c, hexc('#c9a78e'), (_harr(idd, 5) > .72) * .7)
    c = mix(c, hexc('#a9a79f'), (_harr(idd, 6) > .78) * .6)
    c = c * (.93 + .14 * nn)[..., None]
    col = mix(hexc('#8d8069'), c, m)
    h = np.clip(e * 2.4, 0, 1) ** .55 * .9 + nn * .07
    return col, h


@_cached
def plaster(N=512, c=('#f6ead7', '#efe0c8'), seed=1):
    U, V = grid_uv(N, N)
    n = fbm(tile_p(U, V, 5, 5), 5, seed, (5, 5, 1))
    m = fbm(tile_p(U, V, 40, 40), 2, seed + 3, (40, 40, 1))
    return mix(hexc(c[0]), hexc(c[1]), np.clip((n - .5) * 1.6 + .5, 0, 1)) * (.985 + .03 * m)[..., None], n * .3 + m * .12


@_cached
def brick(N=1024, rows=12, cols=5, c=('#c9775a', '#a95a42'), mortar='#e6d6c0', seed=4):
    U, V = grid_uv(N, N)
    w = (fbm(tile_p(U, V, 12, 12), 2, seed, (12, 12, 1)) - .5) * .010
    y = (V + w) * rows
    r = np.floor(y).astype(int) % rows
    x = (U + w) * cols + (r % 2) * .5
    i = np.floor(x).astype(int) % cols
    fx, fy = x % 1 - .5, y % 1 - .5
    d = np.maximum((np.abs(fx) - .475) * (rows / cols) * .6, (np.abs(fy) - .43))
    m = sstep(.03, -.03, d)
    pid = r * 17 + i * 5
    n = fbm(tile_p(U, V, 50, 50), 3, seed, (50, 50, 1))
    b = mix(hexc(c[0]), hexc(c[1]), np.clip(_harr(pid, 2) * .9 + (n - .5) * .8, 0, 1))
    return mix(hexc(mortar), b, m), m * .6 + n * .2


@_cached
def rooftile(N=512, rows=8, cols=8, c=('#d2694a', '#a9462f'), seed=2):
    U, V = grid_uv(N, N)
    r = np.floor(V * rows).astype(int)
    x = U * cols + (r % 2) * .5
    i = np.floor(x).astype(int) % cols
    fx, fy = x % 1 - .5, V * rows % 1
    edge = np.sqrt(np.clip(.25 - fx ** 2, 0, 1)) * .9
    m = sstep(.02, .10, fy - (.45 - edge) * .55)
    t = _harr(r * 7 + i * 13, 2)
    col = mix(hexc(c[0]), hexc(c[1]), t * .8 + .1)
    sh = .62 + .38 * sstep(0, .35, fy) * m
    return col * sh[..., None], fy * .6 * m


@_cached
def check(N=512, n=8, a='#d8453e', b='#fff8ec', seed=1):
    """ผ้าตารางหมากรุก"""
    U, V = grid_uv(N, N)
    x, y = (np.floor(U * n).astype(int) % 2), (np.floor(V * n).astype(int) % 2)
    k = (x + y) / 2.
    w = .5 + .5 * np.sin(U * N * 1.2) * np.sin(V * N * 1.2)
    return mix(hexc(b), hexc(a), k * .92) * (.96 + .05 * w)[..., None]


@_cached
def stripes(N=512, n=6, a='#d8453e', b='#fff6e6'):
    U, V = grid_uv(N, N)
    s = (np.floor(U * n * 2).astype(int) % 2).astype(float)
    return mix(hexc(b), hexc(a), s)


@_cached
def marble(N=1024, seed=6):
    U, V = grid_uv(N, N)
    w = fbm(tile_p(U, V, 3, 3), 5, seed, (3, 3, 1))
    w2 = fbm(tile_p(U, V, 4, 4), 4, seed + 9, (4, 4, 1))
    v = 1 - np.abs(np.sin((w * 3 + w2 * 1.2) * 6.28318))
    v = np.clip(v, 0, 1) ** 9
    return mix(hexc('#f7f3ea'), hexc('#c9c2b4'), v * .75) * (.98 + .03 * w2)[..., None]


@_cached
def panorama(night=False, W=2048, H=640, seed=3):
    """วิวรอบบ้าน: ฟ้า เมฆ เนินเขา ต้นไม้ บ้านหลังเล็ก"""
    x = (np.arange(W) + .5) / W
    y = 1 - (np.arange(H) + .5) / H      # 0 ล่าง 1 บน
    X, Y = np.meshgrid(x, y)
    if night:
        img = mix(mix(hexc('#f2a45f'), hexc('#8a5a8f'), sstep(.34, .52, Y)), hexc('#1d2a5c'), sstep(.46, .92, Y))
    else:
        img = mix(hexc('#e4f4ff'), hexc('#7cc4f5'), sstep(.36, 1.0, Y))
    rng = random.Random(seed)
    asp = W / H * .38

    def blob(cx, cy, r, col, soft=.004, a=1.):
        nonlocal img
        dx = np.abs(X - cx)
        dx = np.minimum(dx, 1 - dx) * W / H
        d = np.hypot(dx, Y - cy) - r
        img = mix(img, col, sstep(soft, -soft, d) * a)
    if night:
        for _ in range(260):
            blob(rng.random(), rng.uniform(.62, 1), rng.uniform(.0010, .0026), np.array([1, .97, .85]), .0015, rng.uniform(.4, 1))
        blob(.25, .84, .052, hexc('#fff3cf'), .003)
        blob(.262, .853, .046, mix(mix(hexc('#f2a45f'), hexc('#8a5a8f'), 1.), hexc('#1d2a5c'), .86), .003)
    for _ in range(9):
        cx, cy, s = rng.random(), rng.uniform(.62, .92), rng.uniform(.6, 1.25)
        for lay, (dy, col) in enumerate([(-.012, '#5a4a80' if night else '#cfe6f6'), (0, '#8a6a9c' if night else '#ffffff')]):
            r2 = random.Random(int(cx * 1e5))
            for k in range(8):
                blob((cx + (k - 3.5) * .013 * s) % 1, cy + dy * s + .010 * s * math.sin(k * 2.2), s * (.030 - abs(k - 3.5) * .0052) + .004, hexc(col), .004, .95 if not night else .5)
    greens = ['#a9d6a0', '#8cc885', '#74b56c', '#5fa05a'] if not night else ['#5a4f7c', '#463f6a', '#353459', '#282a4a']
    for li, (h0, amp, f) in enumerate([(.40, .050, 2), (.345, .045, 3), (.275, .035, 4), (.19, .025, 5)]):
        hh = h0 + amp * (np.sin(x * math.tau * f + li * 1.7) * .6 + np.sin(x * math.tau * (f * 2 + 1) + li) * .3)
        c = hexc(greens[li])
        m = sstep(.002, -.002, Y - hh[None, :])
        img = mix(img, c * (.94 + .12 * sstep(0, 1, Y / np.maximum(hh[None, :], .01)))[..., None], m)
        if li in (1, 2):
            for _ in range(26):
                cx = rng.random()
                b = hh[int(cx * W) % W]
                r = rng.uniform(.014, .026) * (1 + li * .25)
                blob(cx, b + r * .7, r, c * rng.uniform(.80, .95), .003)
                blob((cx + .004) % 1, b + r * 1.5, r * .72, c * rng.uniform(.86, 1.02), .003)
        if li in (1, 2):
            for _ in range(7):
                cx = rng.random()
                b = hh[int(cx * W) % W] - .012
                s = rng.uniform(.030, .046) * (.7 + li * .25)
                wc = hexc(rng.choice(['#fff4e2', '#ffe2c4', '#f8d6d0'])) * (.42 if night else 1)
                rc = hexc(rng.choice(['#d2694a', '#b85a4a', '#7a8fb5'])) * (.45 if night else 1)
                dx = X - cx
                dx = (dx - np.round(dx)) * W / H
                body = (np.abs(dx) < s) & (Y > b) & (Y < b + s * 1.25)
                roof = (Y >= b + s * 1.25) & (np.abs(dx) < (s * 1.25 - (Y - b - s * 1.25) * 1.15))
                img[body], img[roof & (Y < b + s * 2.4)] = wc, rc
                for wx in (-.45, .45):
                    win = (np.abs(dx - wx * s) < s * .20) & (np.abs(Y - b - s * .72) < s * .24)
                    img[win] = hexc('#ffd77a') if night else hexc('#8fc3df')
    return np.clip(img, 0, 1)


def pbr(name, col, h=None, rough=.6, k=2.5, coat=0., metal=0., fmt='WEBP', nk=1.):
    ci = np_image(name + '_c', col, True, fmt)
    ni = None
    if h is not None:
        ni = np_image(name + '_n', normal_from_height(h, k), False, fmt)
    return mat(name, '#ffffff', rough, metal, tex=ci, normal=ni, normal_strength=nk, coat=coat)
