"""ภาพที่ชุดอีโมจิไม่มี: ครก แก้ว ทราย และโคมลอย   python pictures.py <โฟลเดอร์ผลลัพธ์> [ชื่อ ...]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

OUT = sys.argv[1]; ONLY = sys.argv[2:]

def studio(samples=128, size=512):
    """แสงแบบเดียวกับชุดภาพ Fluent: สว่างจากขวาบน เงาออกม่วงนิด ๆ"""
    reset(size, size, samples)
    world('#cfd6ff', .75)
    light('AREA', (3.2, -3.4, 4.6), 330, '#fff4e2', 2.4, (0, 0, .8))
    light('AREA', (-4, -3, 1.2), 90, '#b9a6ff', 3, (0, 0, .8))
    light('AREA', (0, 3.5, 3), 120, '#ffffff', 3, (0, 0, .8))

def krok():
    studio()
    clay = mat('clay', '#8f3f26', .55, color2='#d98552', lo=.1, hi=1.5, bump=.25, scale=9)
    prof = [(0, 0), (.5, 0), (.56, .03), (.57, .09), (.45, .2), (.44, .27), (.58, .5), (.72, .85), (.8, 1.2), (.83, 1.42), (.87, 1.47), (.87, 1.53), (.82, 1.57), (.75, 1.55), (.72, 1.44), (.66, 1.05), (.5, .62), (.25, .45), (0, .42)]
    pts = curve_pts([(r, 0, z) for r, z in prof], 6)
    lathe('mortar', [(max(0, p.x), p.z) for p in pts], clay, 96)
    dark = mat('dark', '#7a3320', .6)
    ring('band', .735, .022, dark, loc=(0, 0, .9))
    wood = mat('wood', '#c98a45', .5, color2='#f0c07c', lo=-.6, hi=1.5, bump=.12, scale=7)
    pest = [(0, -.62), (.17, -.6), (.24, -.5), (.25, -.3), (.2, -.05), (.135, .25), (.115, .8), (.12, 1.15), (.16, 1.32), (.165, 1.45), (.1, 1.55), (0, 1.57)]
    pp = curve_pts([(r, 0, z) for r, z in pest], 6)
    lathe('pestle', [(max(0, p.x), p.z) for p in pp], wood, 48, loc=(.1, -.05, 1.12), rot=(math.radians(8), math.radians(28), 0))
    camera((0, -8, 3.3), (.13, 0, 1.2), 105)

def glass():
    studio(192)
    bpy.context.scene.cycles.film_transparent_glass = True
    g = mat('glass', '#d3efff', .03, glass=.0, alpha=.34, coat=1.); rim = mat('rim', '#8fd0f5', .08, alpha=.9, coat=1.); water = mat('water', '#7cc8f7', .08, alpha=.42, color2='#c4e9ff', lo=.2, hi=1.2, coat=1.)
    lathe('cup', [(0, .1), (.5, .1), (.56, .16), (.78, 1.92)], g, 96)
    lathe('base', [(0, 0), (.5, 0), (.56, .05), (.57, .16), (.5, .2), (0, .2)], rim, 96)
    lathe('water', [(0, .2), (.54, .2), (.685, 1.24), (.68, 1.27), (0, 1.27)], water, 96)
    ring('lip', .785, .035, rim, loc=(0, 0, 1.93))
    camera((0, -8, 2.7), (0, 0, .98), 125)

def sand():
    studio()
    s = mat('sand', '#e0a24a', .85, color2='#ffdf9a', lo=0, hi=1.15, bump=.35, scale=26)
    random.seed(4); seg, rings = 140, 60; v, f = [], []
    for i in range(rings + 1):
        r = 1.28 * i / rings
        for j in range(seg):
            a = math.tau * j / seg; h = 1.2 * math.exp(-(r / .62) ** 1.7) + .05 * math.sin(a * 3 + r * 4) * (r / 1.3) * math.exp(-(r / .9) ** 2) + .02 * math.sin(r * 34 + 2 * math.sin(a * 2)) * min(1, r * 2) * math.exp(-(r / 1.) ** 4)
            edge = 1 + .05 * math.sin(a * 5) + .03 * math.sin(a * 9 + 1); v.append((r * edge * math.cos(a), r * edge * math.sin(a) * .8, max(0, h - .02 * (i == rings))))
    for i in range(rings):
        for j in range(seg): f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    add('sand', v, f, s)
    red = mat('red', '#e8403a', .3, coat=.6); blue = mat('blue', '#2f8fe8', .3, coat=.6)
    # พลั่วเด็กเล่นปักอยู่บนกอง
    k = dict(loc=(.52, -.3, .62), rot=(math.radians(-10), math.radians(24), 0))
    tube('handle', [(0, 0, .1), (0, 0, .95)], .05, red, 20, **k); tube('grip', [(-.17, 0, .97), (.17, 0, .97)], .06, red, 20, **k)
    slab('blade', [(-.21, .2), (.21, .2), (.23, -.12), (.14, -.34), (0, -.42), (-.14, -.34), (-.23, -.12)], .07, blue, .03, 4, **k)
    camera((0, -8, 3.2), (.03, 0, .62), 110)

def glow_paper():
    """กระดาษโคม: สว่างเหลืองนวลตรงกลางล่าง เข้มขึ้นที่ขอบและด้านบน"""
    m = bpy.data.materials.new('paper'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    tc, sep, lw = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35
    zr, add, ramp, em, out = N('ShaderNodeMapRange'), N('ShaderNodeMath'), N('ShaderNodeValToRGB'), N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial')
    L(tc.outputs['Object'], sep.inputs[0]); L(sep.outputs['Z'], zr.inputs[0]); zr.inputs[1].default_value, zr.inputs[2].default_value, zr.inputs[4].default_value = .0, 2.05, .62
    mul = N('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = .75; L(lw.outputs['Facing'], mul.inputs[0]); L(zr.outputs[0], add.inputs[0]); L(mul.outputs[0], add.inputs[1])
    L(add.outputs[0], ramp.inputs[0]); cr = ramp.color_ramp; cr.elements[0].color = (*srgb('#fff2b8'), 1); cr.elements[1].color = (*srgb('#c4460f'), 1)
    for pos, c in ((.28, '#ffd873'), (.55, '#ffae42'), (.8, '#f07a22')): cr.elements.new(pos).color = (*srgb(c), 1)
    L(ramp.outputs[0], em.inputs[0]); L(em.outputs[0], out.inputs[0]); return m

def lantern():
    """โคมลอย: กระดาษสว่างจากไฟด้านล่าง"""
    reset(480, 600, 160); world('#2a1b52', .5)
    prof = [(.60, 0), (.66, .25), (.73, .7), (.77, 1.15), (.76, 1.5), (.66, 1.78), (.46, 1.95), (.2, 2.02), (0, 2.03)]
    pts = curve_pts([(r, 0, z) for r, z in prof], 8); pr = [(max(0, p.x), p.z) for p in pts]
    paper = glow_paper(); seg = 120
    v, f = [], []; n = len(pr)
    for i in range(seg):
        a = math.tau * i / seg; w = 1 + .012 * math.cos(a * 12)
        v += [(r * w * math.cos(a), r * w * math.sin(a), z) for r, z in pr]
    for i in range(seg):
        for j in range(n - 1): a, b = i * n + j, ((i + 1) % seg) * n + j; f.append((a, b, b + 1, a + 1))
    add('paper', v, f, paper)
    rib = mat('rib', '#d9691e', .8, emit='#d9691e', es=.55)
    for i in range(0, 12):
        a = math.tau * (i + .5) / 12; tube('rib', [(r * 1.004 * math.cos(a), r * 1.004 * math.sin(a), z) for r, z in pr[:-6]], .008, rib, 6)
    ring('hoop', .605, .024, mat('hoop', '#a5480f', .6, emit='#c9702a', es=.5))
    lathe('fire', [(0, -.16), (.1, -.13), (.15, -.04), (.13, .08), (.06, .2), (0, .3)], mat('fire', '#fff3b0', .5, emit='#ffe58a', es=1.6), 32)
    camera((0, -9, .55), (0, 0, 1.0), 96)

for name, fn in dict(krok=krok, glass=glass, sand=sand, lantern=lantern).items():
    if ONLY and name not in ONLY: continue
    fn(); render(f'{OUT}/{name}.png'); print('เสร็จ', name, flush=True)
