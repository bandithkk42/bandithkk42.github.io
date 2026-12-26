"""จัดไฟ + อบแสงลงฉาก (อ่านจาก scenes/<ชุด>.blend)
python bake.py kitchen day --view DIR           ดูภาพตัวอย่างหลายมุม
python bake.py kitchen day --lm lmA 2048 64     อบ lightmap ก้อนนั้น
python bake.py kitchen day --probe              ถ่ายแสงรอบฉาก"""
from setkit import *


def kitchen(mood):
    D = bpy.data.objects
    night = mood == 'night'
    D['sky_day'].hide_render = night
    D['sky_night'].hide_render = not night
    for n in ('sky_day', 'sky_night', 'ground_out'):
        o = D[n]
        o.visible_diffuse = o.visible_shadow = False
    D['oven_glow'].hide_render = True
    for c in D['oven_glow'].children:
        c.hide_render = True
    for o in D:
        if o.name.startswith('glass'):
            o.visible_shadow = o.visible_diffuse = False
    b = bpy.data.materials['bulb'].node_tree.nodes['Principled BSDF']
    b.inputs['Emission Strength'].default_value = 14. if night else 1.2
    TOP = .74
    if not night:
        world('#cfe6ff', 1.7)
        light('SUN', 'sun', (4, 4, 1), 5.2, '#ffe9c4', target=(4 - 3.3, 4 - 2.9, 1 - .55), angle=.06)     # ลอดหน้าต่างขวา ตกพื้น/หน้าไอส์แลนด์
        light('AREA', 'ceil', (0, 2.36, .6), 46, '#fff3e0', 3.6, 3.2, (0, 0, .6))
        light('AREA', 'ceil2', (0, 2.36, 3.2), 18, '#fff3e0', 3.2, 2.0, (0, 0, 3.2))
        light('AREA', 'front', (0, 1.9, 4.3), 14, '#fff1dd', 2.6, 1.2, (0, .8, 0))
        light('AREA', 'under', (.645, 1.20, -1.35), 1.2, '#ffd9a0', .66, .05, (.645, 0, -1.30))
        light('AREA', 'win1', (-.55, 1.46, -1.63), 16, '#e4f2ff', 1.2, .85, (-.55, 1.0, 1))
        light('AREA', 'win2', (2.68, 1.46, .95), 16, '#e4f2ff', 1.3, 1.0, (0, 1.0, .95))
        light('AREA', 'win3', (0, 1.46, 4.68), 16, '#e4f2ff', 2.0, 1.1, (0, 1.0, 0))
    else:
        world('#33407e', .30)
        for x in (-.72, .72):
            light('POINT', 'pend', (x, 1.83, .62), 15, '#ffc37a', .05)
        light('POINT', 'pend3', (0, 1.75, 2.95), 17, '#ffbe70', .05)
        light('AREA', 'under', (.645, 1.20, -1.35), 3.2, '#ffc27a', .66, .05, (.645, 0, -1.30))
        light('AREA', 'under2', (-.55, 1.98, -1.40), 3.0, '#ffc27a', 1.2, .05, (-.55, 0, -1.30))
        light('POINT', 'corner', (2.2, 1.35, 4.15), 6, '#ffb566', .12)
        light('POINT', 'corner2', (-2.15, 1.2, 4.1), 4, '#ffb566', .12)
        light('AREA', 'ceil', (0, 2.36, .6), 9, '#ffd2a0', 3.6, 3.2, (0, 0, .6))
        light('AREA', 'win1', (-.55, 1.46, -1.63), 3.0, '#7d7bd8', 1.2, .85, (-.55, 1.0, 1))
        light('AREA', 'win3', (0, 1.46, 4.68), 4.0, '#8a7bd8', 2.0, 1.1, (0, 1.0, 0))


def market(mood):
    D = bpy.data.objects
    for n in ('sky_day', 'sky_top', 'ground_out'):
        D[n].visible_diffuse = D[n].visible_shadow = False
    world('#bfe0ff', 1.15)
    light('SUN', 'sun', (0, 9, 0), 4.2, '#ffedcf', target=(1.2, 9 - 4.4, -3.2), angle=.02)['key'] = 1     # แดดจริงทำสดในเกม อบเฉพาะแสงสะท้อน


VIEWS = {'market': {'front': ((0, 1.25, 5.2), (0, 1.15, 0), 46, (450, 800)), 'wide': ((-2.2, 3.6, 7.2), (.3, 1.0, -2), 52, (960, 540)), 'butcher': ((.4, 1.3, 1.1), (-2.4, 1.0, -.1), 50, (800, 600)), 'veg': ((-.6, 1.35, .7), (2.4, .8, 0), 50, (800, 600))},
    'kitchen': {
    'front': ((0, 1.18, 2.15), (0, 1.02, 0), 42, (450, 800)), 'wide': ((1.9, 1.7, 4.0), (-.3, .85, -.4), 48, (960, 540)), 'fpv': ((0, 1.28, .02), (0, .74, .62), 66, (450, 800)),
    'dine': ((0, 1.05, 1.95), (0, .85, 3.6), 44, (450, 800)), 'back': ((.35, 1.3, .1), (-.2, 1.2, -1.5), 60, (960, 540))}}
PROBE = {'kitchen': (0, 1.02, .28), 'market': (0, 1.1, 0)}
RIG = {'kitchen': kitchen, 'market': market}

if __name__ == '__main__':
    name, mood = sys.argv[1:3]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BLENDS, name + '.blend'))
    RIG[name](mood)
    A = sys.argv
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.visible_camera = False
    if '--view' in A:
        d = A[A.index('--view') + 1]
        only_ = A[A.index('--view') + 2].split(',') if len(A) > A.index('--view') + 2 else VIEWS[name]
        for k in only_:
            p, t, f, r = VIEWS[name][k]
            view(os.path.join(d, f'{name}_{mood}_{k}.jpg'), p, t, f, r, 10)
            print('view', k, flush=True)
    if '--lm' in A:
        o, res, spp = A[A.index('--lm') + 1:A.index('--lm') + 4]
        ob = next(x for x in bpy.data.objects if x.name.endswith(o))
        key = [x for x in bpy.data.objects if x.type == 'LIGHT' and x.get('key')]
        for x in key:
            x.hide_render = True
        im = bake_lightmap(ob, int(res), int(spp))
        if key:
            for x in bpy.data.objects:
                if x.type == 'LIGHT':
                    x.hide_render = x not in key
            bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0
            im += bake_lightmap(ob, int(res), int(spp), False)
        save_lm(os.path.join(TEX, f'lm_{name}_{mood}_{o}.webp'), denoise(im))
    if '--probe' in A:
        probe(os.path.join(TEX, f'env_{name}_{mood}.hdr'), PROBE[name], 256, 128)
