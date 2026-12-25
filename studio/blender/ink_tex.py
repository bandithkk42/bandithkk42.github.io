"""พื้นผิวแบบภาพวาดฉากอนิเมะ (ลายพู่กัน ไม้ ผ้า สาน อิฐ สวน) เก็บเป็น WebP ใน assets/textures/ink_*.webp
python ink_tex.py [ชื่อ ...]"""
import os, sys, math, time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'textures')
H_ = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def noise(h, w, fy, fx, seed, octv=4, gain=.5):
    """นอยส์ต่อเนื่องไร้รอยต่อ (fy, fx = จำนวนลูกคลื่นต่อภาพ)"""
    r = np.random.default_rng(seed)
    o, a, t = np.zeros((h, w)), 1., 0
    for k in range(octv):
        ny, nx = max(1, int(fy * 2 ** k)), max(1, int(fx * 2 ** k))
        g = r.random((ny, nx))
        g = np.pad(g, ((0, 3), (0, 3)), mode='wrap')
        y, x = np.arange(h) / h * ny + 1, np.arange(w) / w * nx + 1
        z = map_coordinates(np.pad(g, ((1, 0), (1, 0)), mode='wrap')[:ny + 4, :nx + 4], np.meshgrid(y, x, indexing='ij'), order=1 if ny > h // 3 or nx > w // 3 else 3, mode='wrap')
        o += a * z
        t += a
        a *= gain
    return o / t


def ramp(x, stops):
    x = np.clip(x, 0, 1)
    p = [s[0] for s in stops]
    c = np.array([H_(s[1]) for s in stops])
    return np.stack([np.interp(x, p, c[:, i]) for i in range(3)], -1)


def save(name, a, q=90):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, f'ink_{name}.webp'), quality=q, method=5)


def boards(h, w, n, cols, seed, seam=.010, horizontal=False, grainy=1., knots=2, var=.5, light=None, joints=0):
    """ไม้กระดาน n แผ่นแนวตั้ง (ลายไปตามแกน y) สีไล่จาก cols [(ค่า, สี)...]"""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w, 3))
    e = np.linspace(0, w, n + 1) + np.r_[0, r.normal(0, w / n * .06, n - 1), 0]
    e = e.astype(int)
    for i in range(n):
        a, b = e[i], e[i + 1]
        bw = b - a
        s = seed * 100 + i
        tone = r.uniform(-1, 1) * var * .22
        warp = (noise(h, bw, 2, 1, s, 2) - .5) * .5
        yy, xx = np.meshgrid(np.arange(h) / h, np.arange(bw) / bw, indexing='ij')
        # วงตาไม้
        d = np.zeros((h, bw))
        for k in range(r.integers(0, knots + 1)):
            cy, cx = r.random(), r.uniform(.25, .75)
            dy = np.minimum(np.abs(yy - cy), 1 - np.abs(yy - cy)) * h / bw
            q = np.exp(-((dy / .55) ** 2 + ((xx - cx) / .22) ** 2))
            d += q * (.9 if r.random() < .5 else -.9)
        g = (xx + warp + d * .28) * (5.5 + r.uniform(-1, 2))
        ring = np.abs(((g + noise(h, bw, 5, 3, s + 7, 3) * .55) % 1) - .5) * 2
        fine = noise(h, bw, 5, max(8, bw // 9), s + 3, 3)
        broad = noise(h, bw, 4, 2, s + 5, 3)
        v = .52 + tone + (broad - .5) * .62 + (fine - .5) * .34 * grainy
        c = ramp(v, cols)
        dark = ramp(v * .55, cols) * .72
        # เส้นลายไม้: ขีดเข้มปลายเรียว
        ln = sst(.80, .97, ring) * sst(.36, .60, noise(h, bw, 7, 4, s + 9, 2)) * .75 * grainy
        c = c * (1 - ln[..., None]) + dark * ln[..., None]
        st = sst(.66, .74, noise(h, bw, 6, max(10, bw // 6), s + 11, 2)) * .45 * grainy
        c = c * (1 - st[..., None]) + dark * st[..., None]
        hi = sst(.70, .80, noise(h, bw, 5, max(6, bw // 12), s + 13, 2)) * .30
        c = c + (ramp(np.minimum(v + .30, 1), cols) - c) * hi[..., None]
        # ขอบแผ่น: สว่างริมหนึ่ง มืดอีกริม แล้วร่องดำ
        px = xx * bw
        w0 = seam * w * (.7 + .6 * noise(h, 1, 9, 1, s + 15, 2))
        c += (ramp(np.minimum(v + .28, 1), cols) - c) * (np.exp(-((px - w0 * 1.9) / (w0 * .9)) ** 2) * .55)[..., None]
        c *= 1 - (np.exp(-((bw - px) / (w0 * 2.6)) ** 2) * .38)[..., None]
        k = np.maximum(1 - sst(w0 * .35, w0 * .75, px), 1 - sst(w0 * .25, w0 * .6, bw - px))[..., None]
        c = c * (1 - k) + H_(cols[0][1]) * .38 * k
        for _ in range(joints):
            j = r.random() * h
            k = np.exp(-(((np.arange(h) - j)) / (seam * w * .32)) ** 4)[:, None, None]
            c = c * (1 - k) + H_(cols[0][1]) * .4 * k
        out[:, a:b] = c
    return out.transpose(1, 0, 2) if horizontal else out


DARKW = [(0, '#1c0d08'), (.25, '#351b11'), (.5, '#55301f'), (.75, '#7a4a31'), (1, '#a87350')]
TABLEW = [(0, '#2a140b'), (.25, '#4d2a1a'), (.5, '#74452c'), (.75, '#9c6642'), (1, '#cb9266')]
FLOORW = [(0, '#22120a'), (.25, '#432719'), (.5, '#66402a'), (.75, '#8d5e3f'), (1, '#b98a62')]
BOARDW = [(0, '#5a2a12'), (.25, '#8a4a22'), (.5, '#b06a35'), (.75, '#c98748'), (1, '#e3ab6b')]


def wall():
    save('wall', boards(1024, 1024, 7, DARKW, 3, .008, joints=0))


def plank():
    save('plank', boards(1024, 512, 1, DARKW, 11, .0001, knots=1, var=0))


def floor():
    save('floor', boards(1024, 1024, 7, FLOORW, 21, .007, joints=1))


def table():
    """หน้าโต๊ะไม้เก่า 1.90 x .92 ม. (ลายยาวตามแนวนอน)"""
    h, w = 1536, 3072
    a = boards(w, h, 5, TABLEW, 5, .0045, horizontal=True, knots=2, var=.45)
    wear = sst(.50, .66, noise(h, w, 3, 5, 90, 4)) * .40
    a = a + (np.minimum(a * 1.30 + .03, 1) - a) * wear[..., None]
    # รอยมีด รอยขีด
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im, 'RGBA')
    r = np.random.default_rng(4)
    for _ in range(170):
        x, y, an, L = r.random() * w, r.random() * h, r.normal(.1, .5), r.uniform(30, 190)
        c = (30, 14, 8, int(r.uniform(40, 120))) if r.random() < .6 else (235, 190, 140, int(r.uniform(30, 80)))
        d.line([(x, y), (x + math.cos(an) * L, y + math.sin(an) * L)], fill=c, width=int(r.integers(1, 4)))
    a = np.asarray(im, float) / 255
    st = sst(.60, .64, noise(h, w, 2, 4, 33, 5)) * .22
    save('table', a * (1 - st[..., None] * np.array([.9, 1.05, 1.15])), 88)


def board():
    """เขียงไม้ 46 x 31 ซม."""
    h, w = 1248, 1856
    a = boards(w, h, 3, BOARDW, 8, .0022, horizontal=True, knots=1, var=.25, grainy=.8)
    # คราบชื้นเข้มกลางเขียง ขอบคม
    n = noise(h, w, 3, 4, 71, 5)
    yy, xx = np.meshgrid(np.linspace(-1, 1, h), np.linspace(-1, 1, w), indexing='ij')
    m = sst(.52, .56, n + .22 - .42 * np.hypot(xx * .9, yy) ** 1.5) * .46
    a = a * (1 - m[..., None] * np.array([.50, .66, .78]))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    d = ImageDraw.Draw(im, 'RGBA')
    r = np.random.default_rng(6)
    for _ in range(260):
        x, y = r.normal(.5, .20) * w, r.normal(.5, .22) * h
        an, L = r.normal(1.35, .25), r.uniform(40, 230)
        c = (74, 32, 12, int(r.uniform(50, 130))) if r.random() < .6 else (244, 200, 140, int(r.uniform(40, 100)))
        d.line([(x, y), (x + math.cos(an) * L, y + math.sin(an) * L)], fill=c, width=int(r.integers(1, 4)))
    save('board', np.asarray(im, float) / 255, 90)


def weave():
    """ไม้ไผ่สานลายสอง"""
    N, n = 768, 12
    r = np.random.default_rng(2)
    yy, xx = np.meshgrid(np.arange(N) / N * n, np.arange(N) / N * n, indexing='ij')
    i, j = np.floor(yy).astype(int), np.floor(xx).astype(int)
    over = ((i + j) % 4) < 2
    fu, fv = xx % 1, yy % 1
    # แถบนอน/ตั้ง: ลายไผ่ตามยาว
    t = np.where(over, r.random(n)[i % n], r.random(n)[j % n])
    ac = np.where(over, fv, fu)
    al = np.where(over, xx + 7.3 * i, yy + 5.1 * j)
    gr = np.where(over, noise(N, N, n * 9, 5, 5, 2), noise(N, N, 5, n * 9, 6, 2))
    pos = ((al + np.where(over, i, j)) % 2) / 2
    v = .40 + .30 * t + .34 * (gr - .5) + .20 * np.sin(np.pi * pos)
    a = ramp(v, [(0, '#4a2f14'), (.3, '#8a6330'), (.6, '#c39a55'), (1, '#ecce8c')])
    e = np.maximum(1 - sst(.03, .10, ac), 1 - sst(.02, .07, 1 - ac))
    a = a * (1 - .80 * e[..., None])
    s = np.exp(-(np.minimum(pos, 1 - pos) / .10) ** 2) * .5
    save('weave', a * (1 - s[..., None]))


def cloth():
    """ผ้าลายตารางแดงขาว"""
    N, n = 768, 6
    y, x = np.meshgrid(np.arange(N) / N * n, np.arange(N) / N * n, indexing='ij')
    f = lambda t: (sst(.02, .05, t % 1) - sst(.52, .55, t % 1))
    k = (f(x) + f(y)) / 2
    th = .5 + .5 * np.sin((x + y) * N / n * .42)
    k = np.clip(k * (1 - .10 * th), 0, 1)
    wv = noise(N, N, 5, 5, 3, 3)
    a = H_('#f4e9dd') * (1 - k[..., None]) + H_('#a82a30') * k[..., None]
    a = a * (.86 + .24 * wv[..., None])
    save('gingham', a)


def cloth2():
    """ผ้าพื้นเมืองลายทาง + ลายดอก"""
    N = 768
    y = np.arange(N) / N
    base = np.zeros((N, N, 3))
    r = np.random.default_rng(3)
    cols = ['#1f3f6a', '#a82f3a', '#e2a23a', '#23705f', '#7a2c55', '#efe2c6']
    p = 0
    while p < N:
        h = int(r.integers(14, 70))
        base[p:p + h] = H_(cols[r.integers(0, len(cols))])
        p += h
    im = Image.fromarray((base * 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for k in range(4):
        yy = int((k + .5) * N / 4)
        for i in range(12):
            x = int((i + .5) * N / 12)
            s = 20
            d.polygon([(x, yy - s), (x + s, yy), (x, yy + s), (x - s, yy)], fill=(244, 232, 205))
            d.polygon([(x, yy - s // 2), (x + s // 2, yy), (x, yy + s // 2), (x - s // 2, yy)], fill=(176, 44, 52))
    a = np.asarray(im, float) / 255
    save('thaicloth', a * (.84 + .28 * noise(N, N, 6, 6, 9, 3)[..., None]))


def brick():
    N, rows, cols = 1024, 11, 5
    r = np.random.default_rng(7)
    yy, xx = np.meshgrid(np.arange(N) / N * rows, np.arange(N) / N * cols, indexing='ij')
    i = np.floor(yy).astype(int)
    x2 = xx + (i % 2) * .5
    j = np.floor(x2).astype(int) % cols
    wob = (noise(N, N, 16, 16, 3, 3) - .5) * .14
    fu, fv = (x2 % 1) + wob * .4, (yy % 1) + wob
    m = np.minimum(np.minimum(fu, 1 - fu) * 2.3, np.minimum(fv, 1 - fv))
    k = sst(.05, .12, m)
    t = r.random((rows, cols))[i % rows, j]
    n = noise(N, N, 14, 14, 5, 4)
    v = .18 + .42 * t + .62 * (n - .3)
    a = ramp(v, [(0, '#4c241a'), (.35, '#83412c'), (.65, '#b0613f'), (1, '#d99268')])
    mo = ramp(noise(N, N, 24, 24, 8, 3), [(0, '#5a4636'), (1, '#a08a72')])
    a = a + (a * 1.25 - a) * (sst(.30, .16, fv) * k)[..., None]
    soot = sst(.55, .75, noise(N, N, 3, 3, 12, 4)) * .45
    a = (a * k[..., None] + mo * (1 - k[..., None])) * (1 - soot[..., None])
    save('brick', a)


def clay():
    N = 512
    n = noise(N, N, 7, 7, 3, 5)
    a = ramp(.15 + n * .8, [(0, '#6b3c28'), (.5, '#a4694a'), (1, '#d39a72')])
    c = sst(.012, .0, np.abs(noise(N, N, 6, 6, 9, 3) - .5)) * .5
    save('clay', a * (1 - c[..., None]))


def dabs(im, n, pts, cols, size, seed, ang=(0, 6.28), asp=.45, alpha=255):
    """ปาดพู่กันใบไม้"""
    r = np.random.default_rng(seed)
    d = ImageDraw.Draw(im, 'RGBA')
    for k in range(n):
        x, y = pts(r)
        s = r.uniform(*size)
        a = r.uniform(*ang)
        c = cols(r, x, y)
        u, v = np.array([math.cos(a), math.sin(a)]) * s, np.array([-math.sin(a), math.cos(a)]) * s * asp
        p = np.array([x, y])
        P = [p - u, p - u * .3 + v, p + u * .35 + v * .8, p + u, p + u * .35 - v * .8, p - u * .3 - v]
        d.polygon([tuple(q) for q in P], fill=(*[int(255 * z) for z in c], alpha))


def garden():
    """สวนหลังบ้าน (มองผ่านหน้าต่าง/ระเบียง) วนรอบซ้ายขวา"""
    W, Hh = 3072, 1024
    y = np.linspace(0, 1, Hh)[:, None]
    sky = ramp(np.repeat(y, W, 1) * 1.6, [(0, '#8fc7ee'), (.5, '#c9e6f3'), (1, '#f4f3e0')])
    im = Image.fromarray((sky * 255).astype(np.uint8))
    d = ImageDraw.Draw(im, 'RGBA')
    r = np.random.default_rng(1)
    # เมฆ
    for _ in range(9):
        cx, cy = r.random() * W, r.uniform(.05, .26) * Hh
        for _ in range(26):
            s = r.uniform(20, 74)
            x, yy = cx + r.normal(0, 110), cy + r.normal(0, 16)
            d.ellipse([x - s, yy - s * .55, x + s, yy + s * .55], fill=(255, 255, 252, 215))
    # เขาไกล
    xs = np.arange(0, W + 8, 8)
    for lv, c, amp, k in ((.40, (150, 187, 199), .10, 3), (.45, (118, 163, 150), .07, 5), (.50, (92, 143, 98), .04, 9)):
        ph = r.random(3) * 6
        yv = lv * Hh - amp * Hh * (.6 * np.sin(xs / W * 2 * np.pi * k + ph[0]) + .4 * np.sin(xs / W * 2 * np.pi * (k * 2 + 1) + ph[1]))
        d.polygon([(0, Hh), *zip(xs.tolist(), yv.tolist()), (W, Hh)], fill=c)
    # ทุ่งนา
    for i in range(16):
        y0 = (.52 + .48 * (i / 16) ** 1.6) * Hh
        c = [(150, 190, 84), (122, 170, 66), (172, 201, 96), (106, 154, 62)][i % 4]
        d.rectangle([0, y0, W, Hh], fill=c)
        dabs(im, 260, lambda q: (q.random() * W, y0 + q.random() * 18), lambda q, x, yy: np.array(c) / 255 * q.uniform(.78, 1.18), (6 + i * .8, 16 + i * 2.2), 50 + i, (-1.9, -1.2), .22)
    # ต้นไม้เป็นพุ่ม
    G = [H_(h) for h in ('#1e4a22', '#2f6a2c', '#4a8a36', '#6fae45', '#a3cf62', '#d6e88a')]
    for t in range(26):
        cx, cy, s = r.random() * W, r.uniform(.40, .56) * Hh, r.uniform(60, 170)
        d.polygon([(cx - s * .06, cy), (cx + s * .06, cy), (cx + s * .09, cy + s * 1.5), (cx - s * .09, cy + s * 1.5)], fill=(84, 58, 40))
        for lay in range(5):
            f = lay / 4
            dabs(im, 120, lambda q: (cx + q.normal(0, .46) * s * (1.05 - .25 * f), cy + q.normal(-.10 - .22 * f, .34) * s), lambda q, x, yy: G[min(5, lay + int(q.random() < .3))] * q.uniform(.88, 1.1), (s * .05, s * .15), 1000 + t * 9 + lay, asp=.5)
    # พุ่มหน้า + ดอกไม้
    for lay in range(5):
        dabs(im, 2600, lambda q: (q.random() * W, Hh * (.80 + .22 * q.random() ** .6 + .02 * lay) + 30 * math.sin(q.random() * 6)), lambda q, x, yy: G[min(5, lay)] * q.uniform(.85, 1.12), (18, 50), 300 + lay, asp=.42)
    F = [H_(h) for h in ('#e84b56', '#f58fb0', '#f7c948', '#fff4e4', '#ef7f3a')]
    dabs(im, 900, lambda q: (q.random() * W, Hh * q.uniform(.80, .99)), lambda q, x, yy: F[int(x / 170) % 5] * q.uniform(.88, 1.05), (6, 16), 77, asp=.8)
    save('garden', np.asarray(im, float) / 255, 88)


def foliage():
    """พุ่มใบไม้ทึบ ใช้กับกำแพงต้นไม้ใกล้บ้าน"""
    N = 1024
    im = Image.new('RGB', (N, N), (18, 44, 24))
    G = [H_(h) for h in ('#1c4522', '#2a5f2a', '#3f7f33', '#62a340', '#93c556', '#cfe384')]
    for lay in range(6):
        dabs(im, [2600, 2600, 2200, 1500, 800, 260][lay], lambda q: (q.random() * N, q.random() * N), lambda q, x, y: G[lay] * q.uniform(.86, 1.12), (14 + lay * 2, 40), 5 + lay, asp=.42)
    save('foliage', np.asarray(im, float) / 255)


ALL = dict(wall=wall, plank=plank, floor=floor, table=table, board=board, weave=weave, cloth=cloth, cloth2=cloth2, brick=brick, clay=clay, garden=garden, foliage=foliage)
if __name__ == '__main__':
    from multiprocessing import Pool
    A = sys.argv[1:] or list(ALL)
    t = time.time()
    with Pool(4) as p:
        for k in [p.apply_async(ALL[a]) for a in A]:
            k.get()
    print('วาดพื้นผิว', len(A), 'ภาพ', round(time.time() - t, 1), 's')
