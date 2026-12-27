"""ฉากงานวัดกลางคืน   python fair.py <โฟลเดอร์ผลลัพธ์> back|front|wheel|cabins [ความละเอียด 0-1] [จำนวน sample]
back = วัด เจดีย์ เขา ขาตั้งชิงช้าสวรรค์   front = ซุ้ม เสาไฟ ธง ต้นไม้   ชิงช้าสวรรค์แยกไว้ให้เกมหมุนเอง"""
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

OUT, WHAT = sys.argv[1:3]; K = float(sys.argv[3]) if len(sys.argv) > 3 else 1.; SPP = int(sys.argv[4]) if len(sys.argv) > 4 else 96
W, H = 1080, 1150                       # 100 พิกเซล = 1 เมตร ที่ระนาบหน้าสุด (y = 0)
WHEEL = (2.75, 8., 7.0); R = 3.1        # ชิงช้าสวรรค์
BULB = ['#ffd76a', '#ff7a6b', '#7fe3ff', '#ffa3d1', '#b6ff8a']

def stage(w, h):
    reset(int(w * K), int(h * K), SPP); world('#4a3a9a', .55)

def view():
    c = camera((0, -30, 3.2), (0, 0, 3.2), 100); c.data.sensor_fit = 'HORIZONTAL'; c.data.shift_y = (H / 200 - .4 - 3.2) / 10.8
    return c

# ------------------------------------------------------------ วัด
def gable(w, h, p=1.45, n=14, drop=0.):
    """หน้าจั่วไทย: เส้นโค้งแอ่น ชันที่ยอด บานที่ชายคา"""
    side = [(w * u, h * (1 - u) ** p - drop * u) for u in [i / n for i in range(n + 1)]]
    return [(-x, z) for x, z in reversed(side)] + side[1:]

def chofa(x, y, z, s, m, flip=1):
    tube('chofa', [(x, y, z - .05 * s), (x, y - .1 * s, z + .22 * s), (x, y - .02 * s, z + .5 * s), (x, y - .2 * s, z + .78 * s), (x, y - .16 * s, z + 1.12 * s)], .085 * s, m, 12, taper=lambda t: 1.15 - t * 1.05, smooth_pts=8)

def roof(y, w, h, z, depth, tile, gold, red, green):
    """หลังคาหนึ่งชั้น: กระเบื้อง + ปั้นลมทอง + หน้าบันแดงทอง"""
    outer = gable(w, h, drop=.12)
    band = outer + [(x * .93, zz - .2) for x, zz in reversed(outer)]
    slab('tile', band, depth, tile, .0, loc=(0, y + depth / 2, z)); slab('edge', [(x * 1.02, zz + .03) for x, zz in outer] + [(x * .955, zz - .13) for x, zz in reversed(outer)], .2, gold, .03, loc=(0, y - .06, z))
    slab('green', [(x * .97, zz - .1) for x, zz in outer] + [(x * .915, zz - .24) for x, zz in reversed(outer)], .16, green, .02, loc=(0, y + .02, z))
    inner = [(x * .9, max(-.14, zz - .24)) for x, zz in outer]; slab('pediment', inner, .1, red, .0, loc=(0, y + .12, z))
    # ลายทองบนหน้าบัน
    ball('disc', .16 * h, gold, loc=(0, y + .06, z + h * .24), scale=(1, .35, 1)); ring('halo', .24 * h, .028 * h, gold, loc=(0, y + .06, z + h * .24), rot=(math.pi / 2, 0, 0), seg=48)
    for s in (-1, 1):
        for i in range(3):
            q = .3 + i * .17; ball('petal', .075 * h * (1 - i * .16), gold, loc=(s * w * q * .9, y + .06, z + h * (.13 - i * .035)), scale=(1.5, .35, 1), rot=(0, s * .4, 0))
        tube('naga', [(s * w * .97, y - .06, z - .12), (s * w * 1.08, y - .08, z - .1), (s * w * 1.17, y - .1, z + .1), (s * w * 1.15, y - .1, z + .34)], .07, gold, 10, taper=lambda t: 1.2 - t, smooth_pts=6)
    chofa(0, y - .06, z + h, .95, gold)

def temple(x, y, s=1., z=0.):
    e = bpy.data.objects.new('temple', None); bpy.context.scene.collection.objects.link(e); before = set(bpy.data.objects)
    tile = mat('rooftile', '#d9552b', .5, bump=.3, scale=14); gold = mat('gold', '#ffc23d', .32, .55, emit='#ff9a1f', es=.22); red = mat('tred', '#a81f2d', .5); green = mat('tgreen', '#1f7a55', .5)
    wall = mat('twall', '#ffe9cf', .7); dark = mat('tdoor', '#5a1420', .5)
    for i, (w, h, z, yy) in enumerate(((3.05, 2.1, 3.1, 0), (2.45, 2.0, 4.0, 1.1), (1.8, 1.75, 4.95, 2.2))): roof(yy, w, h, z, 3.4, tile, gold, red, green)
    box('wall', (4.7, 4, 3.1), wall, (0, 2.4, 1.55), .03); box('base', (5.6, 5, .5), wall, (0, 2.1, .25), .06); box('base2', (6.1, 5.4, .22), gold, (0, 2.1, .11), .04)
    for cx in (-2.15, -1.05, 1.05, 2.15):
        lathe('col', [(0, 0), (.24, 0), (.24, .15), (.17, .25), (.155, 2.3), (.22, 2.45), (.27, 2.65), (0, 2.65)], red, 24, loc=(cx, .02, .5)); ring('cring', .165, .03, gold, loc=(cx, .02, 2.55), seg=24); ring('cring', .175, .03, gold, loc=(cx, .02, .85), seg=24)
    slab('doorframe', [(-.62, 0), (.62, 0), (.62, 1.7), (.3, 2.1), (0, 2.55), (-.3, 2.1), (-.62, 1.7)], .14, gold, .03, loc=(0, .36, .5)); slab('door', [(-.46, 0), (.46, 0), (.46, 1.62), (.2, 1.95), (0, 2.2), (-.2, 1.95), (-.46, 1.62)], .14, dark, .02, loc=(0, .3, .5))
    box('gap', (.03, .16, 1.9), gold, (0, .28, 1.4), 0)
    for sx in (-1.62, 1.62): slab('win', [(-.27, 0), (.27, 0), (.27, .95), (0, 1.35), (-.27, .95)], .1, gold, .02, loc=(sx, .38, 1.2)); slab('win', [(-.18, .07), (.18, .07), (.18, .9), (0, 1.16), (-.18, .9)], .1, mat('glowwin', '#ffcf7a', .5, emit='#ffb14a', es=1.5), .01, loc=(sx, .34, 1.2))
    for i in range(3): box('step', (2 - i * .25, .5, .17), wall, (0, -.75 + i * .22, .08 + i * .17), .02)
    for o in set(bpy.data.objects) - before:
        if not o.parent: o.parent = e
    e.location = (x, y, z); e.scale = (s, s, s)
    light('AREA', (x - 1.8, y - 3.4, z + .4), 330, '#ffbd6e', 1.6, (x, y, z + 5.4)); light('AREA', (x + 2.2, y - 3.4, z + .4), 300, '#ffa04a', 1.6, (x, y, z + 5.4))

def chedi(x, y, s=1., z0=0.):
    gold = mat('cgold', '#ffbd3a', .28, .6, emit='#ff9420', es=.26)
    p = [(0, 0), (2.1, 0), (2.1, .35), (1.85, .4), (1.85, .8), (1.65, .86), (1.65, 1.2), (1.72, 1.28), (1.6, 1.42), (1.66, 1.52), (1.5, 1.66), (1.42, 2.0), (1.28, 2.5), (1.02, 3.05), (.78, 3.35), (.56, 3.52), (.5, 3.6), (.62, 3.64), (.62, 3.92), (.5, 3.98), (.42, 4.05)]
    z, r = 4.1, .45
    for i in range(9): p += [(r, z), (r + .05, z + .1), (r, z + .2)]; z += .23; r *= .875
    p += [(.1, z + .1), (.075, z + .9), (.03, z + 1.7), (0, z + 1.8)]
    lathe('chedi', p, gold, 72, loc=(x, y, z0), scale=(s, s, s))
    light('AREA', (x - 1.8, y - 5, z0 + .3), 700, '#ffc070', 1.6, (x, y, z0 + 5)); light('AREA', (x + 2.4, y - 5, z0 + .3), 520, '#ff9a4a', 1.6, (x, y, z0 + 7))

def tree(x, y, s, seed, z=0, col=('#173a4a', '#2f7a6b')):
    random.seed(seed); leaf = mat('leaf' + col[0], col[0], .8, color2=col[1], lo=-.9, hi=1.1, bump=.5, scale=7); bark = mat('bark', '#4a2c3a', .8)
    tube('trunk', [(x, y, z), (x + .05 * s, y, z + 1.6 * s)], .16 * s, bark, 10, taper=lambda t: 1.3 - .5 * t)
    for i in range(9):
        a = random.uniform(0, math.tau); r = random.uniform(.1, .95) * s; ball('leaf', random.uniform(.62, .95) * s, leaf, loc=(x + r * math.cos(a), y + r * math.sin(a) * .6, z + (2.1 + random.uniform(-.35, .9)) * s), seg=24)

def back():
    stage(W, H); view()
    hill = mat('hill', '#2a1c5e', .9, color2='#4a2f86', lo=0, hi=9)
    for hx, hy, hw, hh, sd in ((-9, 46, 12, 7.5, 1), (4, 52, 15, 9.5, 2), (13, 44, 10, 6.5, 3)):
        random.seed(sd); pts = [(hw * (2 * i / 40 - 1), hh * math.cos((2 * i / 40 - 1) * math.pi / 2) ** 1.3 * (1 + .06 * math.sin(i * 1.3 + sd))) for i in range(41)]
        slab('hill', pts + [(hw, -3), (-hw, -3)], 1, hill, 0, loc=(hx, hy, 0))
    light('SUN', (0, 0, 20), .55, '#8fa4ff', .2, rot=(math.radians(38), math.radians(-32), 0))
    temple(-3.05, 13, .98, 1.3); chedi(-6.9, 17, .98, 1.3)
    mound = mat('mound', '#3a2a6a', .9, color2='#3f4f86', lo=-1, hi=1.4, bump=.4, scale=5); ball('mound', 1, mound, loc=(-3.8, 14.6, 0), scale=(8.2, 5.4, 1.62), seg=96)
    for a in ((-8.7, 13.5, 1.15, 3), (.75, 15.5, 1.15, 5), (6.7, 16, 1.7, 6), (3.9, 18, 1.4, 7), (8.6, 14, 1.4, 8)): tree(*a)
    box('lawn', (60, 60, .1), mat('lawn', '#33305f', .95), (0, 34, -.05), 0)
    # ขาตั้งชิงช้าสวรรค์
    steel = mat('steel', '#f3e9ff', .35, .2, emit='#7a5cc0', es=.1); x, y, z = WHEEL
    for s in (-1, 1):
        for d in (.55,): tube('leg', [(x + s * 1.75, y + d, 0), (x + s * .1, y + d, z)], .1, steel, 12)
    for q in (.33, .62): tube('bar', [(x - 1.75 * (1 - q) - .1 * q, y + .55, z * q), (x + 1.75 * (1 - q) + .1 * q, y + .55, z * q)], .055, steel, 10)
    light('POINT', (x, y - 1.5, z), 160, '#ffc9e8', .6)

# ------------------------------------------------------------ ชิงช้าสวรรค์
def wheel():
    stage(700, 700); world('#6a58c0', .7); light('AREA', (3, -6, 5), 380, '#fff0da', 3, (0, 0, 0)); light('AREA', (-5, -5, -2), 160, '#ff9ad5', 3, (0, 0, 0))
    white = mat('white', '#fbf1ff', .35); pink = mat('pink', '#ff5d8f', .35); yel = mat('yel', '#ffc531', .35)
    for y in (-.22, .22): ring('rim', R, .075, pink, loc=(0, y, 0), rot=(math.pi / 2, 0, 0), seg=128); ring('rim2', R * .62, .05, yel, loc=(0, y, 0), rot=(math.pi / 2, 0, 0), seg=96)
    for i in range(16):
        a = math.tau * i / 16
        for y in (-.22, .22): tube('spoke', [(.3 * math.cos(a), y, .3 * math.sin(a)), (R * math.cos(a), y, R * math.sin(a))], .035 if i % 2 else .05, white, 10)
        tube('tie', [(R * math.cos(a), -.22, R * math.sin(a)), (R * math.cos(a), .22, R * math.sin(a))], .04, white, 8)
    lathe('hub', [(0, -.4), (.42, -.4), (.5, -.3), (.5, .3), (.42, .4), (0, .4)], pink, 48, rot=(math.pi / 2, 0, 0))
    slab('star', [((.4 if i % 2 == 0 else .18) * math.sin(math.pi * i / 5), (.4 if i % 2 == 0 else .18) * math.cos(math.pi * i / 5)) for i in range(10)], .1, mat('star', '#fff2b0', .4, emit='#ffe27a', es=.9), .02, loc=(0, -.45, 0))
    for i in range(40):
        a = math.tau * (i + .5) / 40; ball('bulb', .075, mat('b%d' % (i % 5), BULB[i % 5], .4, emit=BULB[i % 5], es=1.5), loc=(R * math.cos(a), -.32, R * math.sin(a)), seg=16)
    for i in range(16):
        a = math.tau * (i + .5) / 16; ball('bulb', .06, mat('b%d' % (i % 5), BULB[i % 5], .4, emit=BULB[i % 5], es=1.5), loc=(R * .62 * math.cos(a), -.3, R * .62 * math.sin(a)), seg=16)
    camera((0, -20, 0), (0, 0, 0), ortho=7.0); render(f'{OUT}/wheel.png')

def cabins():
    for name, a, b in (('red', '#ff4d5e', '#fff1dc'), ('blue', '#2fa8f0', '#fff1dc'), ('yellow', '#ffc02e', '#ff5d8f'), ('green', '#2cc08a', '#fff1dc')):
        stage(200, 240); world('#8a7ad8', .8); light('AREA', (2.5, -4, 4), 230, '#fff0da', 2, (0, 0, 0)); light('AREA', (-3, -3, -1), 70, '#ff9ad5', 2, (0, 0, 0))
        A, B = mat('A', a, .35), mat('B', b, .4); warm = mat('warm', '#ffe2a0', .5, emit='#ffc45a', es=.9)
        lathe('cup', [(0, -1.05), (.35, -1.02), (.66, -.85), (.82, -.55), (.86, -.2), (.9, -.14), (.84, -.1), (.78, -.16), (.7, -.5), (0, -.7)], A, 48); ring('trim', .87, .05, B, loc=(0, 0, -.14)); ring('belt', .79, .035, B, loc=(0, 0, -.62))
        for i in range(8): t = math.tau * i / 8 + .2; tube('post', [(.78 * math.cos(t), .78 * math.sin(t), -.15), (.78 * math.cos(t), .78 * math.sin(t), .55)], .035, B, 10)
        lathe('seat', [(0, -.2), (.7, -.2), (.7, -.12), (0, -.1)], warm, 32)
        n = 10
        for i in range(n):          # หลังคาลายสลับสี
            a0, a1 = math.tau * i / n, math.tau * (i + 1) / n; pr = [(.02, 1.12), (.3, 1.0), (.7, .78), (.98, .52)]; v, f = [], []
            for k in range(9):
                t = a0 + (a1 - a0) * k / 8; v += [(r * math.cos(t), r * math.sin(t), z) for r, z in pr] + [(.98 * math.cos(t), .98 * math.sin(t), .4 - .07 * math.sin(math.pi * k / 8))]
            for k in range(8):
                for j in range(4): q = k * 5 + j; f.append((q, q + 5, q + 6, q + 1))
            o = add('roof', v, f, A if i % 2 else B); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .04
        ball('knob', .1, B, loc=(0, 0, 1.17), seg=20); ring('hook', .12, .035, mat('white', '#fbf1ff', .35), loc=(0, 0, 1.34), rot=(math.pi / 2, 0, 0), seg=32)
        camera((0, -12, 1.6), (0, 0, .16), ortho=2.75); render(f'{OUT}/cabin-{name}.png')

# ------------------------------------------------------------ ซุ้มหน้างาน
def awning(x, y, w, d, z0, z1, c1, c2, n=9):
    """ผ้าใบลายทาง ลาดมาข้างหน้า ชายหยักครึ่งวงกลม"""
    m1, m2 = mat('aw' + c1, c1, .6), mat('aw' + c2, c2, .6); s = w / n
    for i in range(n):
        x0 = x - w / 2 + i * s; v, f = [], []; k = 8
        for j in range(k + 1):
            t = j / k; xx = x0 + s * t; hang = .1 + .17 * math.sin(math.pi * t); v += [(xx, y + d, z1), (xx, y + d * .45, z1 - (z1 - z0) * .42 - .05), (xx, y, z0), (xx, y - .03, z0 - hang)]
        for j in range(k):
            for q in range(3): f.append((j * 4 + q, j * 4 + q + 4, j * 4 + q + 5, j * 4 + q + 1))
        o = add('awn', v, f, m1 if i % 2 else m2); q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = .035
    tube('rod', [(x - w / 2 - .05, y, z0), (x + w / 2 + .05, y, z0)], .035, mat('rod', '#ffe9cf', .5), 10)

def stall(x, w, c1, c2, body, goods, y=1.2, h=2.35):
    wood, cream, inner = mat('wood' + body, body, .55), mat('cream', '#ffeccd', .6), mat('inner', '#6a2f5e', .7)
    box('back', (w - .1, .08, h + .3), inner, (x, y + 1.5, h / 2 + .15), 0)
    for s in (-1, 1): box('side', (.07, 1.5, h + .2), inner, (x + s * (w / 2 - .06), y + .75, h / 2 + .1), 0); tube('post', [(x + s * (w / 2 - .06), y, 0), (x + s * (w / 2 - .06), y, h + .05)], .06, cream, 12)
    box('counter', (w - .08, .5, .98), wood, (x, y + .22, .49), .04); box('top', (w + .1, .66, .09), cream, (x, y + .2, 1.02), .03)
    for i in range(5): slab('dia', [(-.15, 0), (0, .2), (.15, 0), (0, -.2)], .04, cream, .01, loc=(x + (i - 2) * w / 5.4, y - .045, .5))
    awning(x, y - .5, w + .35, 1.6, h + .02, h + .95, c1, c2)
    light('AREA', (x, y + .5, h + .1), 95, '#ffc26e', w * .6, (x, y + .9, .8)); light('POINT', (x, y - .75, 1.75), 22, '#ffb866', .25); light('AREA', (x + .3, y - 3.2, h + 2.3), 210, '#ffd9a0', w * .8, (x, y - .1, h + .45))
    goods(x, y, w)

def balloons(x, y, w):
    random.seed(8); cols = ['#ff4d5e', '#ffc02e', '#2fa8f0', '#2cc08a', '#ff7fb8', '#ff8a3d']
    for r in range(4):
        for c in range(7): ball('bal', .165, mat('bal%d' % ((r * 3 + c * 2) % 6), cols[(r * 3 + c * 2) % 6], .22, coat=.5), loc=(x + (c - 3) * (w - .5) / 7, y + 1.32, 1.3 + r * .33), scale=(1, .9, 1.15), seg=24)

def candy(x, y, w):
    """สายไหมและลูกอมไม้ใหญ่"""
    puff = [mat('puffp', '#ff9fd0', .9, emit='#ff7fc0', es=.12), mat('puffb', '#9fd8ff', .9, emit='#7fc4ff', es=.12), mat('puffy', '#ffe08a', .9, emit='#ffcf5a', es=.12)]; stick = mat('cream', '#ffeccd', .6); random.seed(3)
    for i in range(6):
        cx = x + (i - 2.5) * (w - .4) / 6; tube('st', [(cx, y + .3, 1.05), (cx, y + .3, 1.5)], .025, stick, 8)
        for k in range(7): a = random.uniform(0, math.tau); ball('pf', random.uniform(.13, .19), puff[i % 3], loc=(cx + .1 * math.cos(a), y + .3 + .06 * math.sin(a), 1.62 + random.uniform(-.1, .2)), seg=20)

def lamps(x, y, w):
    """โคมกระดาษแขวนขาย"""
    for r, z in ((0, 1.95), (1, 1.5)):
        for i in range(5 - r):
            c = ['#ff5d4d', '#ffb52e', '#ff7fb8', '#58c7ff', '#7be08a'][(i + r * 2) % 5]; cx = x + (i - (4 - r) / 2) * (w - .5) / 4.6
            lathe('lamp', [(0, -.2), (.1, -.2), (.18, -.1), (.2, 0), (.18, .1), (.1, .2), (0, .2)], mat('lp' + c, c, .6, emit=c, es=.85), 24, loc=(cx, y + .75, z)); tube('ls', [(cx, y + .75, z + .2), (cx, y + .75, 2.5)], .01, mat('rod', '#ffe9cf', .5), 6)
    for i in range(4): ball('jar', .16, mat('jar%d' % i, ['#ff8a3d', '#2cc08a', '#2fa8f0', '#ff4d5e'][i], .25, coat=.5), loc=(x + (i - 1.5) * .55, y + .25, 1.2), scale=(1, 1, .85), seg=24)

BULBS = []
def wire(p0, p1, sag, n, first=0, z=0):
    pts = [(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t - sag * 4 * t * (1 - t)) for t in [i / 40 for i in range(41)]]
    tube('wire', pts, .016, mat('wire', '#2a1840', .7), 6)
    for i in range(n):
        t = (i + .5) / n; q = pts[round(t * 40)]; c = BULB[(i + first) % 5]
        ball('sb', .085, mat('sb' + c, c, .4, emit=c, es=1.7), loc=(q[0], q[1] - .02, q[2] - .12), scale=(1, 1, 1.25), seg=18); lathe('cap', [(0, -.03), (.045, -.03), (.045, .03), (0, .03)], mat('wire', '#2a1840', .7), 12, loc=(q[0], q[1] - .02, q[2] - .01)); BULBS.append(((q[0], q[1], q[2] - .13), c))

def flags(p0, p1, sag, n):
    cols = ['#ff4d5e', '#ffc02e', '#2fa8f0', '#2cc08a', '#ff7fb8', '#ffeccd']; P = lambda t: (p0[0] + (p1[0] - p0[0]) * t, p0[1], p0[2] + (p1[2] - p0[2]) * t - sag * 4 * t * (1 - t))
    tube('fwire', [P(i / 30) for i in range(31)], .012, mat('rod', '#ffe9cf', .5), 6)
    for i in range(n):
        a, b = P((i + .12) / n), P((i + .88) / n); m = ((a[0] + b[0]) / 2, a[1] - .05 * math.sin(i * 2.1), (a[2] + b[2]) / 2 - .42); o = add('flag', [a, b, m], [(0, 1, 2)], mat('fl%d' % (i % 6), cols[i % 6], .7, emit=cols[i % 6], es=.08), smooth=False); q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = .012

def front():
    stage(W, H); view()
    box('ground', (40, 9, .3), mat('ground', '#4c2f63', .95, bump=.4, scale=3), (0, 3.6, -.15), 0); box('path', (40, 1.6, .06), mat('path', '#7a4a6e', .9, bump=.3, scale=5), (0, -.6, 0), 0)
    stall(-3.55, 3.05, '#ff4d5e', '#ffeccd', '#c2334a', balloons); stall(.15, 2.75, '#ffb52e', '#ffeccd', '#e07a2a', lamps, 1.5); stall(3.75, 3.0, '#22a5a0', '#ffeccd', '#1c7f86', candy)
    pole = mat('pole', '#ffe3c0', .5)
    for px, pz in ((-5.15, 5.2), (-1.7, 5.0), (1.9, 5.0), (5.2, 5.3)): tube('pole', [(px, .7, 0), (px, .7, pz)], .06, pole, 12); ball('pk', .11, mat('knob', '#ffc23d', .3, .4), loc=(px, .7, pz + .05), seg=20)
    wire((-5.15, .65, 5.15), (-1.7, .65, 4.95), .55, 8); wire((-1.7, .65, 4.95), (1.9, .65, 4.95), .6, 8, 3); wire((1.9, .65, 4.95), (5.2, .65, 5.25), .55, 8, 1); wire((-6.4, .65, 5.6), (-5.15, .65, 5.15), .1, 3, 2); wire((5.2, .65, 5.25), (6.4, .65, 5.7), .1, 3, 4)
    flags((-5.15, .75, 4.35), (-1.7, .75, 4.25), .38, 10); flags((-1.7, .75, 4.25), (1.9, .75, 4.25), .4, 10); flags((1.9, .75, 4.25), (5.2, .75, 4.4), .38, 10)
    tree(-5.75, 3.6, 1.25, 11, col=('#1b2f58', '#2c6f78')); tree(5.95, 3.8, 1.3, 12, col=('#1b2f58', '#2c6f78'))
    light('SUN', (0, 0, 20), 1.15, '#c3b6ff', .3, rot=(math.radians(48), math.radians(-24), 0))

if WHAT in ('back', 'front'):
    globals()[WHAT](); render(f'{OUT}/{WHAT}.png')
    if WHAT == 'front': json.dump([[round(v, 4) for v in project(p)] + [c] for p, c in BULBS], open(f'{OUT}/bulbs.json', 'w'))
    if WHAT == 'back': print('ชิงช้า', project(WHEEL), project((WHEEL[0] + R, WHEEL[1], WHEEL[2])))
else: globals()[WHAT]()
print('เสร็จ', WHAT)
