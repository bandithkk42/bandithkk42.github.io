"""ย่อภาพที่เรนเดอร์แล้วเป็น webp ใส่ในเกม   python pack.py <โฟลเดอร์ภาพเรนเดอร์> <โฟลเดอร์ภาพ Fluent (.webp)>"""
import sys, os, json, math
from PIL import Image, ImageFilter
SRC, FLUENT = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app/src/main/'); ART = ROOT + 'assets/game/art/'; os.makedirs(ART, exist_ok=True)
load = lambda n: Image.open(f'{SRC}/{n}.png').convert('RGBA')

def save(im, name, size=None, q=84):
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(f'{ART}{name}.webp', quality=q, alpha_quality=90, method=6)

save(load('back'), 'back', q=80); save(load('front'), 'front', q=82); save(load('wheel'), 'wheel', (620, 620)); save(load('board'), 'board', q=88); save(load('logo'), 'logo', q=88)
for c in ('red', 'blue', 'yellow', 'green'): save(load('cabin-' + c), 'cabin-' + c, (120, 144))
for t in ('shut', 'open'): save(load('tile-' + t), 'tile-' + t, (160, 179), 88)
l = load('lantern'); l = l.crop(l.getbbox()); save(l, 'lantern', (round(300 * l.width / l.height), 300), 88)
# หลอดไฟติด + แสงฟุ้ง
b, S = load('bulb').resize((40, 40), Image.LANCZOS), 112; g = Image.new('RGBA', (S, S)); px = g.load()
for y in range(S):
    for x in range(S): r = math.hypot(x - S / 2 + .5, y - S / 2 + .5) / (S / 2); a = max(0, 1 - r) ** 2.1; px[x, y] = (255, 190, 80, round(215 * a))
g.alpha_composite(b, ((S - 40) // 2, (S - 40) // 2)); save(g, 'bulb', q=90)
# ภาพประกอบหน้าจอ จากชุด Fluent
for name, code in dict(moon='1f315', gift='1f381', trophy='1f3c6', first='1f947', second='1f948', third='1f949', clue='1f4a1', chat='1f4ac', crown='1f451', party='1f389', lock='1f512', clock='23f0', fire='1f525', tv='1f4fa', eyes='1f440', check='2705', sad='1f622', heart='2764-fe0f').items():
    p = f'{FLUENT}/{code}.webp'
    if not os.path.exists(p): print('ไม่มี', name, code); continue
    save(Image.open(p).convert('RGBA'), 'i-' + name, (144, 144) if name != 'moon' else None, 86)
json.dump(dict(json.load(open(f'{SRC}/board.json')), lights=json.load(open(f'{SRC}/bulbs.json'))), open(ART + 'places.json', 'w'), separators=(',', ':'))
# ไอคอนแอป: ส่วนหน้า (พื้นใส) + ภาพรวมสำหรับเครื่องเก่า
ic = load('icon'); d = ROOT + 'res/'
for folder, k in dict(mdpi=108, hdpi=162, xhdpi=216, xxhdpi=324, xxxhdpi=432).items():
    os.makedirs(f'{d}mipmap-{folder}', exist_ok=True); ic.resize((k, k), Image.LANCZOS).save(f'{d}mipmap-{folder}/icon_front.png', optimize=True)
print(sum(os.path.getsize(ART + f) for f in os.listdir(ART)) // 1024, 'KB', len(os.listdir(ART)), 'ไฟล์')
