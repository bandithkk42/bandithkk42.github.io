"""ของในหน้าจอเกม: ป้ายหลอดไฟ แผ่นตัวอักษร โลโก้ ไอคอน   python ui.py <โฟลเดอร์ผลลัพธ์> <ฟอนต์.ttf> board|bulb|tiles|logo|icon [ความละเอียด] [sample]"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

OUT, FONT, WHAT = sys.argv[1:4]; K = float(sys.argv[4]) if len(sys.argv) > 4 else 1.; SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 96

def stage(w, h, amb='#ffeede', s=.62):
    reset(int(w * K), int(h * K), SPP); world(amb, s)

def round_rect(w, h, r, n=14):
    """เส้นรอบสี่เหลี่ยมมุมมน (ทวนเข็ม เริ่มขวาล่าง)"""
    p = []
    for cx, cz, a0 in ((w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)):
        p += [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cz + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    return p

def frame(outer, inner, depth, material, bev=.05, **k):
    """กรอบ: พื้นที่ระหว่างเส้นนอกกับเส้นใน"""
    n = len(outer); v = [(x, y, z) for y in (-depth / 2, depth / 2) for ring_ in (outer, inner) for x, z in ring_]; f = []
    for i in range(n):
        j = (i + 1) % n; a, b, c, d = 0, n, 2 * n, 3 * n
        f += [(a + i, a + j, b + j, b + i), (c + j, c + i, d + i, d + j), (a + j, a + i, c + i, c + j), (b + i, b + j, d + j, d + i)]
    o = add('frame', v, f, material, smooth=False, **k); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return bevel(o, bev, 4)

def even(path, count, offset=0.):
    """จุดห่างเท่ากันบนเส้นปิด"""
    seg = [(path[i], path[(i + 1) % len(path)]) for i in range(len(path))]; L = [math.dist(a, b) for a, b in seg]; total = sum(L); out = []
    for k in range(count):
        d = total * ((k + offset) / count % 1)
        for (a, b), l in zip(seg, L):
            if d <= l and l: out.append((a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l)); break
            d -= l
    return out

BW, BH, N = 10.2, 5.9, 40                # ขนาดป้าย และจำนวนหลอดไฟ
def board():
    stage(1080, 690); light('AREA', (4, -8, 7), 900, '#fff1dc', 5, (0, 0, 0)); light('AREA', (-6, -7, -1), 90, '#ff9ad5', 5, (0, 0, 0))
    red = mat('red', '#e2392c', .32, coat=.5); gold = mat('gold', '#ffc23d', .28, .5, emit='#ff9a1f', es=.08); cream = mat('cream', '#ffe6bd', .8, emit='#ffe0b0', es=.2); dark = mat('dark', '#7a1420', .5)
    frame(round_rect(BW, BH, .95), round_rect(BW - 1.16, BH - 1.16, .5), .5, red, .13)
    frame(round_rect(BW - 1.12, BH - 1.12, .52), round_rect(BW - 1.36, BH - 1.36, .42), .42, gold, .045, loc=(0, -.09, 0))
    frame(round_rect(BW + .16, BH + .16, 1.02), round_rect(BW - .06, BH - .06, .93), .3, gold, .05, loc=(0, .06, 0))
    slab('panel', round_rect(BW - 1.2, BH - 1.2, .5), .2, cream, .0, loc=(0, .16, 0))
    # ห่วงแขวน
    for s in (-1, 1): ring('hook', .19, .055, gold, loc=(s * 3.3, .02, BH / 2 + .22), rot=(math.pi / 2, 0, 0), seg=48); lathe('peg', [(0, -.14), (.17, -.14), (.2, -.06), (.16, .04), (0, .04)], gold, 32, loc=(s * 3.3, .0, BH / 2 + .06))
    # หลอดไฟที่ยังดับ (ตอนติดไฟ เกมวางภาพหลอดสว่างทับ)
    off = mat('off', '#9c6a4a', .15, coat=1.); spots = even(round_rect(BW - .58, BH - .58, .72), N, .5)
    for x, z in spots: lathe('socket', [(0, 0), (.2, 0), (.21, .05), (.17, .09), (0, .09)], dark, 32, loc=(x, -.24, z), rot=(math.pi / 2, 0, 0)); ball('bulb', .135, off, loc=(x, -.38, z), scale=(1, .8, 1), seg=24)
    camera((0, -30, .9), (0, 0, .09), ortho=10.8); render(f'{OUT}/board.png')
    # เรียงตามเข็มนาฬิกาจากกลางบน
    q = [project((x, -.38, z)) for x, z in spots]; q.sort(key=lambda p: math.atan2(p[0] - .5, -(p[1] - .52)) % math.tau); inner = [project((-BW / 2 + .68, 0, BH / 2 - .68)), project((BW / 2 - .68, 0, -BH / 2 + .68))]
    json.dump(dict(bulbs=[[round(a, 4), round(b, 4)] for a, b in q], inner=[[round(a, 4), round(b, 4)] for a, b in inner]), open(f'{OUT}/board.json', 'w'))

def bulb():
    """หลอดไฟตอนติด พร้อมแสงฟุ้งรอบ ๆ (แสงฟุ้งเติมทีหลังด้วย PIL)"""
    stage(96, 96, '#fff0c0', 1.); ball('b', .5, mat('lit', '#fff3c4', .3, emit='#ffe08a', es=1.1), seg=48); light('AREA', (1.5, -3, 2), 60, '#ffffff', 1, (0, 0, 0)); camera((0, -6, 0), (0, 0, 0), ortho=1.06); render(f'{OUT}/bulb.png')

def tiles():
    for name, a, b, e in (('shut', '#ff7a4d', '#e0342f', '#ffc23d'), ('open', '#fffaf0', '#ffe9bd', '#ffb52e')):
        stage(200, 224); light('AREA', (3, -5, 5), 330, '#fff1dc', 3, (0, 0, 0)); light('AREA', (-4, -4, -1), 22, '#ff9ad5', 3, (0, 0, 0))
        body = mat('body', b, .35, color2=a, lo=-.9, hi=.9, coat=.4); side = mat('side', '#a81f2d' if name == 'shut' else '#e39a3a', .45)
        slab('back', round_rect(1.9, 1.9, .4), .5, side, .1, 5, loc=(0, .25, -.17)); slab('face', round_rect(1.9, 1.9, .4), .34, body, .13, 6)
        if name == 'shut': slab('star', [((.42 if i % 2 == 0 else .2) * math.sin(math.pi * i / 5), (.42 if i % 2 == 0 else .2) * math.cos(math.pi * i / 5)) for i in range(10)], .12, mat('star', '#ffd873', .35, emit='#ffb52e', es=.12), .05, 4, loc=(0, -.17, -.02))
        camera((0, -20, 0), (0, 0, 0), ortho=2.26); bpy.context.scene.camera.data.shift_y = -.035; render(f'{OUT}/tile-{name}.png')

def outlines(body, size, x, z):
    """เส้นรอบตัวอักษร (shapely) วางกึ่งกลางที่ x เส้นฐานที่ z"""
    from fontTools.ttLib import TTFont; from fontTools.pens.recordingPen import DecomposingRecordingPen; from shapely.geometry import Polygon; from shapely.ops import unary_union; from shapely import affinity
    f = TTFont(FONT); gs, cmap, k = f.getGlyphSet(), f.getBestCmap(), size / f['head'].unitsPerEm; parts, pen_x = [], 0
    for ch in body:
        g = cmap[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[g].draw(pen); loops, cur = [], []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'qCurveTo':
                p0 = cur[-1]; pts = list(a); ctrl = pts[:-1]; end = pts[-1]
                for i, c in enumerate(ctrl):
                    e = end if i == len(ctrl) - 1 else ((c[0] + ctrl[i + 1][0]) / 2, (c[1] + ctrl[i + 1][1]) / 2)
                    cur += [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * e[1]) for t in (j / 8 for j in range(1, 9))]; p0 = e
            elif op == 'curveTo':
                p0 = cur[-1]; c1, c2, e = a; cur += [tuple((1 - t) ** 3 * p0[q] + 3 * t * (1 - t) ** 2 * c1[q] + 3 * t * t * (1 - t) * c2[q] + t ** 3 * e[q] for q in (0, 1)) for t in (j / 12 for j in range(1, 13))]
            elif op == 'closePath': loops.append(cur)
        polys = [Polygon(l).buffer(0) for l in loops if len(l) > 2]; shape = polys[0] if polys else Polygon()
        for q in polys[1:]: shape = shape.symmetric_difference(q)
        parts.append(affinity.translate(shape, pen_x, 0)); pen_x += gs[g].width
    return affinity.translate(affinity.scale(unary_union(parts), k, k, origin=(0, 0)), x - pen_x * k / 2, z)

def solid(shape, y, depth, material, bev):
    """แผ่นหนาจากรูปทรง shapely (มีรูได้)"""
    from shapely.geometry import MultiPolygon
    for poly in (shape.geoms if isinstance(shape, MultiPolygon) else [shape]):
        c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2 - bev; c.bevel_depth = bev; c.bevel_resolution = 5; c.offset = -bev
        for loop in [poly.exterior, *poly.interiors]:
            pts = list(loop.simplify(.004).coords)[:-1]; sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
            for q, (px, pz) in zip(sp.points, pts): q.co = (px, pz, 0, 1)
        o = bpy.data.objects.new('s', c); bpy.context.scene.collection.objects.link(o); o.rotation_euler = (math.pi / 2, 0, 0); o.location = (0, y, 0); c.materials.append(material)

def logo():
    from shapely.geometry import Polygon; from shapely.ops import unary_union
    both = unary_union([outlines('ทายคำ', 4.5, 0, .05), outlines('จากภาพ', 3.05, 0, -2.5)]); x0, z0, x1, z1 = both.buffer(.42).bounds; w, h = x1 - x0, z1 - z0
    stage(900, round(900 * h / w)); light('AREA', (4, -9, 8), 1000, '#fff1dc', 5, (0, 0, 0)); light('AREA', (-6, -8, -2), 160, '#ff9ad5', 5, (0, 0, 0)).visible_glossy = False
    fill = lambda g: unary_union([Polygon(p.exterior) for p in (g.geoms if hasattr(g, 'geoms') else [g])])
    face = mat('face', '#ff9f1c', .32, color2='#fff0a8', axis='Y', lo=-2.6, hi=3.0, coat=.5); rim = mat('rim', '#d92b2b', .35, coat=.4); edge = mat('edge', '#fff0cc', .5, emit='#ffefca', es=.15)
    solid(both, -.32, .3, face, .05); solid(fill(both.buffer(.2)), 0, .5, rim, .09); solid(fill(both.buffer(.36)), .3, .3, edge, .06)
    camera(((x0 + x1) / 2, -30, (z0 + z1) / 2 + .9), ((x0 + x1) / 2, 0, (z0 + z1) / 2), ortho=w * 1.01); render(f'{OUT}/logo.png')

def icon():
    """ไอคอน: ป้ายหลอดไฟกับเครื่องหมายคำถาม (ส่วนหน้าของ adaptive icon ต้องอยู่ในวงกลมกลาง 66%)"""
    stage(432, 432); light('AREA', (3, -6, 6), 520, '#fff1dc', 3, (0, 0, 0)); light('AREA', (-4, -5, -1), 45, '#ff9ad5', 3, (0, 0, 0))
    red = mat('red', '#e2392c', .32, coat=.5); gold = mat('gold', '#ffc23d', .28, .5, emit='#ff9a1f', es=.08); cream = mat('cream', '#ffe6bd', .8, emit='#ffe0b0', es=.2); lit = mat('lit', '#fff3c4', .3, emit='#ffe08a', es=1.1)
    frame(round_rect(4.1, 4.1, 1.05), round_rect(3.0, 3.0, .6), .55, red, .14); frame(round_rect(3.04, 3.04, .62), round_rect(2.82, 2.82, .52), .46, gold, .04, loc=(0, -.1, 0)); frame(round_rect(4.26, 4.26, 1.12), round_rect(4.04, 4.04, 1.03), .3, gold, .05, loc=(0, .06, 0)); slab('panel', round_rect(3., 3., .6), .2, cream, 0, loc=(0, .16, 0))
    for x, z in even(round_rect(3.55, 3.55, .82), 16, .5): ball('bulb', .165, lit, loc=(x, -.34, z), seg=24)
    q = mat('q', '#e2392c', .28, coat=.6); tube('q', [(-.62, -.12, .3), (-.57, -.12, .78), (-.12, -.12, 1.06), (.38, -.12, .95), (.62, -.12, .56), (.48, -.12, .18), (.1, -.12, -.1), (0, -.12, -.55)], .235, q, 32, smooth_pts=26, taper=lambda t: min(1, math.sqrt(max(.0004, 1 - max(0, 1 - min(t, 1 - t) * 13.5) ** 2))))
    ball('dot', .27, q, loc=(0, -.12, -.98), seg=32)
    camera((0, -20, .5), (0, 0, 0), ortho=6.9); render(f'{OUT}/icon.png')

globals()[WHAT](); print('เสร็จ', WHAT)
