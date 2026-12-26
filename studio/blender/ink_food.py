"""ลายอาหารแบบภาพวาดอนิเมะ (วางทับโมเดลใน wellington.glb ใช้ uv เดิม) -> assets/textures/ink_f_*.webp
python ink_food.py [ชื่อ ...]"""
import sys, time, math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from ink_tex import noise, ramp, save, H_, sst


def strokes(h, w, n, length, width, seed, ang=0., jit=.15, bend=.25, lo=.35, wrap=True, region=None):
    """ฝีแปรงปลายเรียว n เส้น -> มาสก์ 0-1 (ต่อเนื่องแนวตั้งถ้า wrap)"""
    r = np.random.default_rng(seed)
    S = 2
    im = Image.new('L', (w * S, h * S), 0)
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.random() * w, r.random() * h
        if region is not None and r.random() > region[int(y) % h, int(x) % w]:
            continue
        L, W = length * r.uniform(.45, 1.35), width * r.uniform(.5, 1.4)
        a = ang + r.normal(0, jit)
        b = r.normal(0, bend)
        t = np.linspace(-.5, .5, 9)
        px = x + L * (t * math.cos(a) - b * (t * t - .08) * math.sin(a))
        py = y + L * (t * math.sin(a) + b * (t * t - .08) * math.cos(a))
        tw = W * np.sqrt(np.clip(1 - (2 * np.abs(t)) ** 1.6, 0, 1)) * .5 + .12
        nx, ny = -np.gradient(py), np.gradient(px)
        q = np.hypot(nx, ny) + 1e-9
        nx, ny = nx / q, ny / q
        P = np.concatenate([np.stack([px + nx * tw, py + ny * tw], 1), np.stack([px - nx * tw, py - ny * tw], 1)[::-1]])
        v = int(255 * r.uniform(lo, 1))
        for oy in ((0, h, -h) if wrap else (0,)):
            if P[:, 1].max() + oy > 0 and P[:, 1].min() + oy < h:
                d.polygon([tuple(p) for p in ((P + [0, oy]) * S)], fill=v)
    return np.asarray(im.resize((w, h), Image.LANCZOS), float) / 255


mix = lambda a, b, k: a * (1 - k[..., None]) + (H_(b) if isinstance(b, str) else b) * k[..., None]


def steps(x, edges, cols, soft=.02):
    """ไล่สีเป็นขั้นแบบเซลอนิเมะ ขอบนุ่มนิดเดียว"""
    c = np.broadcast_to(H_(cols[0]), x.shape + (3,)).copy()
    for e, k in zip(edges, cols[1:]):
        c = mix(c, k, sst(e - soft, e + soft, x))
    return c


def uvg(h, w):
    return np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)


def beef_raw(w=1536, h=1024):
    """เนื้อสันใน: ลายกล้ามเนื้อตามยาว มันแทรกเส้นบาง เยื่อเงินจาง ๆ"""
    big = noise(h, w, 5, 2, 1, 4)
    fib = noise(h, w, 46, 4, 2, 3)
    x = big * .72 + fib * .28
    c = steps(x, (.41, .50, .58), ('#96161f', '#b32329', '#c63a3a', '#d9574f'), .022)
    c = mix(c, '#7c0f1b', strokes(h, w, 420, 170, 3.4, 3, jit=.05) * .55)
    c = mix(c, '#e5776b', strokes(h, w, 340, 130, 3.0, 4, jit=.05) * .60)
    # มันแทรก
    v = np.abs(noise(h, w, 7, 5, 9, 4) - .5) + .02 * (fib - .5)
    f = sst(.0115, .0035, v) * sst(.46, .56, noise(h, w, 4, 3, 10, 2))
    f = np.maximum(f, strokes(h, w, 150, 52, 4.2, 5, jit=.35, bend=.6) * .9)
    c = mix(c, '#c9544d', gaussian_filter(f, 5) * .55)
    c = mix(c, '#f7dccb', f * .92)
    sk = sst(.655, .675, noise(h, w, 9, 3, 21, 4))
    c = mix(c, '#eeb7ab', sk * .42)
    c = mix(c, '#fbe9df', strokes(h, w, 260, 150, 2.6, 6, jit=.04, region=sk) * .75)
    return c.transpose(1, 0, 2)                      # โมเดลเนื้อ: v = ตามยาว u = รอบ


def beef_seared(w=1536, h=1024):
    """ผิวจี่เกรียมน้ำตาลทอง ร่องเส้นใยเข้ม"""
    big = noise(h, w, 6, 4, 31, 4)
    fib = noise(h, w, 40, 6, 32, 3)
    pt = noise(h, w, 22, 16, 33, 3)
    x = big * .50 + fib * .26 + pt * .24 - .075 * sst(.52, .74, noise(h, w, 9, 7, 37, 3))      # จุดเกรียมเข้มกว่า ไล่โทนเดียวกัน (ไม่ทาทับเป็นวงใส ๆ)
    c = steps(x, (.395, .455, .515, .575), ('#4a2010', '#6e3416', '#8f4a20', '#ad632c', '#c9823f'), .018)
    c = mix(c, '#2a1008', strokes(h, w, 520, 130, 5.0, 34, jit=.07) * .75)
    c = mix(c, '#d49048', strokes(h, w, 420, 84, 3.6, 35, jit=.08) * .75)
    c = mix(c, '#edb466', strokes(h, w, 200, 40, 3.0, 36, jit=.12) * .75)
    sp = sst(.865, .90, noise(h, w, 95, 142, 38, 1))       # เกล็ดพริกไทย/เกรียม
    return mix(c, '#1c0a05', sp * .8).transpose(1, 0, 2)


def pastry_raw(w=1536, h=1024):
    n = noise(h, w, 6, 4, 41, 4)
    f = noise(h, w, 30, 10, 42, 3)
    c = steps(n * .7 + f * .3, (.44, .53, .61), ('#ecd09a', '#f4dfb0', '#f9e9c4', '#fdf3da'), .03)
    c = mix(c, '#d9b679', strokes(h, w, 150, 120, 2.6, 43, jit=.5) * .45)
    return mix(c, '#fff8e6', strokes(h, w, 160, 90, 6.0, 44, jit=.5) * .55)


def _score(h, w):
    import wellington as W
    U, V = uvg(h, w)
    p, s0, tot = W.profile(256)
    s, x = (V - .5) * tot, (U - .5) * W.L
    dd, order = W.score_field(x, s, tot * .345)
    return U, V, dd, order


def pastry_baked(w=2048, h=1024):
    """แป้งพายอบเหลืองทอง: สันกลีบเข้มเงา ร่องกรีดเห็นชั้นแป้ง เส้นแตกเป็นเกล็ด"""
    U, V, dd, order = _score(h, w)
    n = noise(h, w, 9, 8, 51, 4)
    f = noise(h, w, 60, 26, 52, 3)
    mid = np.clip(dd / .0095, 0, 1)
    up = sst(.34, .04, np.abs(V - .5))
    t = .20 + .34 * up + .26 * np.where(dd < 1, mid ** .8, .70) + (n - .5) * .62 + (f - .5) * .20
    c = steps(t, (.30, .44, .58, .72, .86), ('#f3cd82', '#eab050', '#dc9132', '#c97421', '#ad5716', '#8a3d0e'), .030)
    c = mix(c, '#8f430f', strokes(h, w, 420, 70, 2.8, 53, ang=0, jit=.35, bend=.25) * .45)
    c = mix(c, '#f8d589', strokes(h, w, 420, 60, 3.2, 54, ang=0, jit=.35, bend=.25) * .55)
    gr = sst(.0030, .0016, dd + (f - .5) * .0010)
    lay = noise(h, w, 210, 60, 55, 2)
    c = mix(c, steps(lay, (.5,), ('#e8b866', '#fbe6b2'), .06), gr)
    ed = sst(.0009, .0002, np.abs(dd - .0031)) * (dd < 1)
    c = mix(c, '#7c360b', ed * .85)
    bot = sst(.12, .02, np.minimum(V, 1 - V))
    return mix(c, '#b8732f', bot * .6)


SCORE = [3, 2, 1, 0, -1]                               # เส้นที่เห็นมีดกรีดจริงในช็อต (ตรงกับ scoreAt ใน js/ink/food.js)


def mask(w=1536, h=1024):
    """R = เส้นกรีด  G = ลำดับที่เส้นโผล่ (สัน + เส้นนอกช็อต = มีอยู่แล้ว, ฝั่งกล้อง .06-.48, ฝั่งคนทำ .54-.96)"""
    import wellington as W
    U, V, dd, _ = _score(h, w)
    tot = W.profile(256)[2]
    S = tot * .345
    s, x = (V - .5) * tot, (U - .5) * W.L
    a = np.abs(s)
    q = (x + .034 * (a / S) ** .85) / .0225
    i = np.floor(q + .5)
    order = np.where(s < 0, .985, .50)
    for n, k in enumerate(SCORE):
        o = .06 + .42 * (n + .85 * np.clip(a / S, 0, 1)) / len(SCORE)
        order = np.where(i == k, np.where(s < 0, o + .48, o), order)
    order = np.where((i > SCORE[0]) | (a < np.abs(q - i) * .0225 * .80), .01, order)
    return np.stack([sst(.0021, .0009, dd), order, noise(h, w, 9, 8, 51, 4)], -1)


def hamlog(w=1536, h=768):
    """แฮมพันรอบก้อน: เหมือนลายใน wellington.tx_hamlog แต่กลับด้านตรงปลายแผ่น จึงไม่มีรอยต่อตรง ๆ + เส้นเนื้อแบบภาพวาด"""
    import wellington as W
    from lib import grid_uv, fbm, tile_p, sstep
    U, V = grid_uv(w, h)
    ham = W.tx_ham(1152, 576)[0]
    x = U * 5 + .10 * np.sin(V * math.tau + 1) + (fbm(tile_p(U, V, 5, 4), 3, 4, (5, 4, 1)) - .5) * .25
    i = np.floor(x)
    f = x - i
    hh, ww = ham.shape[:2]
    q = (V * .9 + i * .37) % 2
    q = np.where(q > 1, 2 - q, q)
    c = ham[np.clip((1 - (f * .98 + .01)) * hh, 0, hh - 1).astype(int), np.clip(q * ww, 0, ww - 1).astype(int)]
    return c * (.72 + .28 * sstep(0, .10, f))[..., None]


ALL = dict(hamlog=hamlog, beef_raw=beef_raw, beef_seared=beef_seared, pastry_raw=pastry_raw, pastry_baked=pastry_baked, mask=mask)

if __name__ == '__main__':
    for k in (sys.argv[1:] or ALL):
        t = time.time()
        save('f_' + k, ALL[k](), 94)
        print(k, round(time.time() - t, 1), flush=True)
