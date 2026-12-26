"""ดนตรีประกอบตอนบีฟเวลลิงตัน (แต่งใหม่ทั้งเพลง) 176 วินาที
   ทำนองหลัก "เดินตลาด" เปลี่ยนชุดไปตามเรื่อง: ตลาดเช้า -> เชฟย่องเข้าครัว -> สวิงทำอาหาร -> รอเตาอบ -> เย็นอบอุ่น -> มื้อเย็นแสนอร่อย
   python episodes/beef-wellington/score.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from musickit import Song, save, lufs  # noqa: E402

S = Song(176, seed=11)
tk = S.track
tk('acc', 'accordion', -4.5, .10, .16, hp=170)
tk('whi', 'whistle', -9, -.12, .25, hp=300)
tk('clar', 'clarinet', -5, -.28, .20, hp=140)
tk('flu', 'flute', -7, .22, .24, hp=250)
tk('vln', 'violin', -8, .16, .30, hp=200, vib=20)
tk('glo', 'glock', -10.5, .38, .30, hp=400)
tk('cel', 'celesta', -3, .22, .32, hp=200)
tk('box', 'musicbox', -7, -.10, .34, hp=250)
tk('mar', 'marimba', -5, -.34, .18, hp=120)
tk('xyl', 'xylo', -8, .34, .18, hp=250)
tk('piz', 'pizz', -2, -.08, .22, hp=90)
tk('uke', 'nylon', -5, -.38, .12, hp=190)
tk('gtr', 'steel', -9, .40, .12, hp=190, lp=9000)
tk('nyl', 'nylon', -5, -.22, .22, hp=110)
tk('bass', 'bass', -1.5, 0, .04, hp=38, lp=4200)
tk('str', 'strings', -8, 0, .36, hp=150)
tk('slo', 'slowstr', -9, .05, .38, hp=140)
tk('tre', 'trem', -10, 0, .34, hp=160)
tk('cho', 'choir', -15, 0, .4, hp=200)
tk('tpt', 'mutetpt', -8, .24, .20, hp=220)
tk('brs', 'brass', -10, .12, .26, hp=130)
tk('hrn', 'horn', -10, -.24, .30, hp=100)
tk('tub', 'tuba', -8, -.05, .14, hp=36, lp=2500)
tk('bsn', 'bassoon', -7, -.18, .18, hp=80)
tk('hrp', 'harp', -7, .30, .32, hp=110)
tk('tim', 'timpani', -9, 0, .28)
tk('drums', 40, -1.5, 0, .12, drum=True, hp=40)
tk('perc', 0, -4.5, .10, .14, drum=True, hp=120)

# ทำนองหลัก (คีย์ G) ห้องละบรรทัด
TH = ['B4:1* D5:.5 B4:.5 G4:1 D5:1', 'E5:1* D5:.5 B4:.5 G#4:1.5 B4:.5', 'C5:1* E5:.5 C5:.5 A4:1 E5:1', 'F#5:1* E5:.5 C5:.5 A4:1.5 D5:.5',
      'G5:1* F#5:.5 G5:.5 D5:1 B4:1', 'E5:1* C5:.5 E5:.5 Eb5:1 C5:1', 'D5:.5 B4:.5 G4:.5 B4:.5 G#4:.5 B4:.5 E5:1', 'C#5:.5 E5:.5 A5:1 F#5:.5 E5:.5 D5:.5 C5:.5']
TH2 = TH[:7] + ['C5:.5 E5:.5 G5:1 F#5:.5 A5:.5 F#5:.5 D5:.5']
CH = [('G', 4), ('E7', 4), ('Am', 4), ('D7', 4), ('G', 4), ('C', 2), ('Cm6', 2), ('G/D', 2), ('E7', 2), ('A7', 2), ('D7', 2)]
CH2 = CH[:-2] + [('Am7', 2), ('D7', 2)]
HARM = 'G4:1 B4:.5 G4:.5 D4:1 B4:1 | B4:1 B4:.5 G#4:.5 E4:1.5 G#4:.5 | A4:1 C5:.5 A4:.5 E4:1 C5:1 | C5:1 C5:.5 A4:.5 F#4:1.5 B4:.5 | B4:1 A4:.5 B4:.5 B4:1 G4:1 | C5:1 G4:.5 C5:.5 C5:1 G4:1 | B4:.5 G4:.5 D4:.5 G4:.5 E4:.5 G#4:.5 B4:1 | A4:.5 C5:.5 E5:1 C5:.5 F#5:.5 D5:.5 C5:.5'
NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']


def tr(chords, k):
    """ย้ายคีย์คอร์ด"""
    import re
    def one(c):
        def sh(m):
            i = ({'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[m[1]] + m[2].count('#') - m[2].count('b') + k) % 12
            return NAMES[i]
        a = re.sub(r'^([A-G])([#b]*)', sh, c)
        return re.sub(r'(?<=/)([A-G])([#b]*)', sh, a)
    return [(one(c), d) for c, d in chords]


A, F = S.part(0, 120, .60), S.part(0, 120, .5)

# ================================================================ 1) ตลาดเช้า 0-40 วิ
A.gliss('hrp', 0, 1.8, 55, 86, key=7, v=58)
A.line('glo', 0, 'G5:.25 B5:.25 D6:.25 G6:.25 B6:.5', 84)
A.bass('bass', 0, [('G', 2)], 'hold', 84)
for b, c in ((2, 'G'), (3, 'C/G')):                                    # ตัวหนังสือเด้ง 2 คำ
    A.comp('piz', b, [(c, 1)], 60, 76, 'stab', 96); A.comp('acc', b, [(c, 1)], 62, 76, 'stab', 88); A.bass('bass', b, [(c, 1)], 'hold', 92); A.n('glo', b, ['G6', 'C7'][b - 2], .8, 86)
A.kit(2, 2, {'cym': 'o...', 'tamb': 'x.x.'}, .8, 'perc')
A.comp('uke', 4, [('G', 2), ('D7', 2)], 62, 77, 'chop', 76); A.bass('bass', 4, [('G', 2), ('D7', 2)], 'two', 88)
A.line('acc', 4, 'D5:1 E5:.5 F#5:.5 G5:.5 F#5:.5 E5:.5 D5:.5', 86); A.kit(4, 4, {'shaker': 'xo'}, .8, 'perc')
# รอบแรก: แอคคอร์เดียนนำ
A.line('acc', 8, ' '.join(TH), 94)
A.comp('uke', 8, CH, 62, 77, 'chop', 78); A.bass('bass', 8, CH, 'two', 92)
A.kit(8, 32, {'kick': 'x...o...', 'brush': '..x...x.', 'pedal': '..o...o.'}, .82); A.kit(8, 32, {'shaker': 'xooo'}, .7, 'perc')
A.line('piz', 24, 'r:2 B4:.5. D5:.5. r:1 r:2 G4:.5. Eb4:.5. r:1', 78); A.line('mar', 12, 'r:2.5 G#4:.5 B4:.5 D5:.5', 72); A.line('mar', 20, 'r:2.5 C5:.5 F#4:.5 A4:.5', 72)
# รอบสอง: ผิวปาก+ขลุ่ย ประสานคลาริเน็ต เครื่องสายรอง
A.line('whi', 40, ' '.join(TH2), 92, up=12); A.line('acc', 40, ' '.join(TH2), 76); A.line('clar', 40, HARM, 74)
A.comp('uke', 40, CH2, 62, 77, 'pump', 78); A.bass('bass', 40, CH2, 'two', 94); A.comp('str', 40, CH2, 55, 72, 'hold', 54)
A.kit(40, 32, {'kick': 'x...x...', 'brush': '..x...x.', 'pedal': '..x...x.', 'ride': 'x..ox..o'}, .80); A.kit(40, 32, {'shaker': 'xoxo', 'tamb': '..o...o.'}, .8, 'perc')
for b, p in ((40, 'B6'), (44, 'E6'), (48, 'C6'), (52, 'F#6'), (56, 'G6'), (60, 'E6'), (64, 'D6')): A.n('glo', b, p, 1.2, 70)
# เดินกลับบ้าน -> เฮ!
T = [('G/B', 1), ('Bbdim', 1), ('Am7', 1), ('D7', 1)]
A.comp('uke', 72, T, 62, 77, 'chop', 84); A.comp('gtr', 72, T, 55, 70, 'stab', 74); A.bass('bass', 72, T, 'hold', 96); A.line('acc', 72, 'G5:.5 D5:.5 E5:.5 Db5:.5 C5:.5 E5:.5 F#5:.5 A5:.5', 96); A.line('whi', 72, 'G5:.5 D5:.5 E5:.5 Db5:.5 C5:.5 E5:.5 F#5:.5 A5:.5', 88, up=12)
A.kit(72, 4, {'kick': 'x...x...', 'brush': '..x...xx', 'shaker': 'xoxo'}, .9)
for b in (76, 77):
    for q in ('acc', 'piz', 'brs'): A.comp(q, b, [('G6', 1)], 60, 79, 'stab', 98 if q != 'brs' else 84)
    A.bass('bass', b, [('G', 1)], 'hold', 100); A.n('glo', b, 'G6', .8, 88); A.n('drums', b, 36, .2, 100); A.n('perc', b, 49 if b == 77 else 54, .5, 74)
A.gliss('hrp', 78, 1.8, 79, 43, key=0, scale=(7, 9, 11, 0, 2, 4, 5), v=50)

# ================================================================ 2) เข้าครัว 40-66 วิ (คีย์ C ย่องเบา ๆ)
A.line('piz', 80, 'C4:.5. r:.5 E4:.5. r:.5 G4:.5. r:.5 A4:.5. r:.5 | G4:.5 r:.5 B4:.5 r:.5 D5:.5 E5:.5 F5:.5 F#5:.5', 92, dbl=-12); A.line('bsn', 80, 'C3:.5. r:1.5 G3:.5. r:1.5 | G2:.5. r:1.5 B2:.5 r:.5 D3:.5 G3:.5', 84)
A.kit(80, 8, {'wbh': 'x...x...', 'shaker': 'o.o.'}, .8, 'perc'); A.comp('tre', 86, [('G7', 2)], 60, 77, 'hold', 74); A.swell('tre', 86, 2, 30, 120); A.roll('snare', 86.5, 1.5, 22, 70, .125)
for q, v in (('piz', 100), ('str', 84), ('brs', 82), ('acc', 80)): A.comp(q, 88, [('C6', 1.6)], 60, 79, 'stab' if q in ('piz', 'brs') else 'hold', v)
A.bass('bass', 88, [('C', 2)], 'hold', 100); A.n('perc', 88, 49, 1, 70); A.line('glo', 88, 'C6:.25 E6:.25 G6:.25 C7:.75', 88); A.line('xyl', 90, 'E5:.5 G5:.5 C6:.5. r:.5', 90); A.line('piz', 90, 'r:1 G3:.5. G3:.5.', 84)
B1 = 'G4:.5. r:.5 E4:.5. r:.5 F4:.5 F#4:.5 G4:1 | A4:.5. r:.5 F4:.5. r:.5 D4:.5 E4:.5 F4:1 | E4:.5 G4:.5 C5:1 B4:.5 A4:.5 F#4:1 | F4:.5 A4:.5 D5:1 B4:.5 G4:.5 F4:.5 D4:.5 | G4:.5. r:.5 E4:.5. r:.5 F4:.5 F#4:.5 G4:.5 Bb4:.5 | A4:1 C5:.5 A4:.5 D#5:1 C5:.5 A4:.5 | G4:.5 C5:.5 E5:1 C#5:.5 E5:.5 G5:1 | F#5:.5 D5:.5 C5:.5 A4:.5 B4:.5 D5:.5 F5:1'
BC = [('C', 4), ('Dm7', 2), ('G7', 2), ('C/E', 2), ('Ebdim', 2), ('Dm7', 2), ('G7', 2), ('C', 2), ('C7', 2), ('F', 2), ('F#dim', 2), ('C/G', 2), ('A7', 2), ('D7', 2), ('G7', 2)]
A.line('piz', 92, B1, 94); A.line('clar', 92, B1, 78, leg=.7); A.line('mar', 108, ' '.join(B1.split(' | ')[4:]), 80, up=12)
A.comp('uke', 92, BC, 60, 76, 'chop', 70); A.bass('bass', 92, BC, 'two', 90); A.line('bsn', 92, 'C3:.5. r:1.5 G2:.5. r:1.5 | D3:.5. r:1.5 G2:.5. r:1.5 | E3:.5. r:1.5 Eb3:.5. r:1.5 | D3:.5. r:1.5 G2:.5 A2:.5 B2:.5 r:.5', 74)
A.kit(92, 16, {'wbh': 'x.......', 'wbl': '....x...', 'shaker': 'xoxo'}, .8, 'perc'); A.kit(108, 16, {'kick': 'x...o...', 'brush': '..x...x.', 'pedal': '..x...x.'}, .85); A.kit(108, 16, {'shaker': 'xoxo', 'tri': '......o.'}, .8, 'perc')
A.comp('str', 108, BC[7:], 55, 72, 'hold', 52)
A.line('piz', 124, 'E5:1 D5:.5 C5:.5 G4:.5. r:1.5', 90); A.line('clar', 124, 'E5:1 D5:.5 C5:.5 G4:1 r:1', 82); A.comp('uke', 124, [('C', 4), ('G7', 4)], 60, 76, 'chop', 74); A.bass('bass', 124, [('C', 4), ('G7', 4)], 'two', 92)
A.kit(124, 4, {'kick': 'x...x...', 'brush': '..x...x.', 'pedal': '..x...x.'}, .85)
A.line('piz', 128, 'G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F5:.5 F#5:.5', 94, dbl=-12); A.line('acc', 128, 'r:2 D5:.5 E5:.5 F5:.5 F#5:.5', 90); A.comp('str', 128, [('G7', 4)], 58, 76, 'hold', 66); A.swell('str', 128, 4, 50, 120)
A.kit(128, 2, {'kick': 'x...', 'brush': '..x.'}, .9); A.roll('snare', 130, 2, 34, 84, .25); A.swell('str', 132, .1, 100, 100)

# ================================================================ 3) สวิงทำอาหาร 66-117 วิ
W = S.part(0, 120, .64)
SW = {'kick': 'x...o...', 'brush': '..x...x.', 'pedal': '..x...x.', 'ride': 'x.xox.xo'}
C1, L1 = tr(CH, 5), ' '.join(TH)
W.line('tpt', 132, L1, 96, up=5); W.line('acc', 132, L1, 82, up=5); W.line('clar', 148, ' '.join(HARM.split(' | ')[4:]), 74, up=5)
W.comp('gtr', 132, C1, 53, 69, 'pump', 86); W.comp('uke', 132, C1, 62, 76, 'chop', 68); W.bass('bass', 132, C1, 'walk', 96); W.kit(132, 32, SW, .9)
for b, c in ((138.5, 'A7'), (139.5, 'A7'), (146.5, 'G7'), (147.5, 'G7'), (154.5, 'Fm6'), (155.5, 'Fm6')): W.comp('brs', b, [(c, .5)], 58, 74, 'stab', 82)
W.line('xyl', 142, 'r:.5 F5:.5 A5:.5 D6:.5', 80); W.line('xyl', 150, 'r:.5 G5:.5 E5:.5 C5:.5', 80); W.n('perc', 132, 49, 1, 74)
# ท่อนแยก: ไมเนอร์ ตั้งใจม้วน
BR = 'E5:1* C5:.5 E5:.5 A5:1 E5:1 | D5:1* B4:.5 D5:.5 G#5:1 D5:1 | C5:1* A4:.5 C5:.5 E5:.5 D5:.5 C5:.5 B4:.5 | A4:.5 C#5:.5 E5:.5 G5:.5 A5:2 | F5:1* D5:.5 F5:.5 A5:1 F5:1 | E5:1* C5:.5 E5:.5 A5:1 E5:1 | Eb5:1* C5:.5 Eb5:.5 A5:1 F5:1'
BCH = [('Am', 4), ('E7', 4), ('Am', 4), ('A7', 4), ('Dm', 4), ('Am', 4), ('F7', 4)]
W.line('clar', 164, BR, 96); W.line('vln', 180, ' '.join(BR.split(' | ')[4:]), 74); W.comp('gtr', 164, BCH, 53, 69, 'pump', 80); W.bass('bass', 164, BCH, 'walk', 92); W.comp('str', 164, BCH, 57, 72, 'hold', 48)
W.kit(164, 28, {'kick': 'x...o...', 'rim': '..x...x.', 'pedal': '..x...x.', 'ride': 'o..oo..o'}, .85); W.line('piz', 166, 'r:.5 A4:.5. C5:.5. E5:.5. r:2 r:.5 B4:.5. D5:.5. E5:.5.', 78); W.n('glo', 186, 'A6', 1.2, 84); W.n('glo', 186.5, 'E6', 1., 70)
W.comp('piz', 192, [('E7', 1)], 56, 74, 'stab', 92); W.bass('bass', 192, [('E7', 1)], 'hold', 92); W.n('drums', 192, 36, .2, 80)      # หยุดกึก ฟังนาฬิกา
W.line('piz', 195, 'A4:.25 B4:.25 C#5:.25 E5:.25', 92); W.line('acc', 195, 'A4:.25 B4:.25 C#5:.25 E5:.25', 88); W.roll('snare', 195, 1, 40, 80, .125)
# กลับมาเต็มวง คีย์ D
C3 = tr(CH2, 7); L3 = ' '.join(TH2)
W.line('acc', 196, L3, 96, up=-5); W.line('vln', 196, L3, 80, up=-5); W.line('flu', 212, ' '.join(TH2[4:]), 92, up=7); W.line('tpt', 212, ' '.join(TH2[4:]), 76, up=-5); W.line('clar', 196, HARM, 70, up=-5)
W.comp('gtr', 196, C3, 54, 70, 'pump', 86); W.comp('uke', 196, C3, 62, 77, 'chop', 70); W.bass('bass', 196, C3, 'walk', 98); W.comp('str', 212, C3[4:], 57, 73, 'hold', 56); W.kit(196, 32, SW, .95); W.kit(196, 32, {'tamb': '..x...x.', 'shaker': 'xoxo'}, .8, 'perc')
W.n('perc', 196, 49, 1, 76)
for b, c in ((202.5, 'B7'), (203.5, 'B7'), (210.5, 'A7'), (211.5, 'A7'), (218.5, 'Gm6'), (219.5, 'Gm6')): W.comp('brs', b, [(c, .5)], 57, 73, 'stab', 82)
for b, p in ((212, 'D6'), (216, 'B5'), (220, 'A5'), (224, 'G5')): W.n('glo', b, p, 1.2, 72)
W.line('acc', 228, 'E5:.5 G5:.5 B5:.5 G5:.5', 90); W.comp('gtr', 228, [('Em7', 1), ('A7', 1)], 54, 70, 'stab', 82); W.bass('bass', 228, [('Em7', 1), ('A7', 1)], 'hold', 94)
W.gliss('hrp', 230, 1.6, 62, 93, key=2, v=60)                                                        # เกลือโปรยจากฟ้า
F.comp('str', 230, [('Dadd9', 4)], 62, 79, 'hold', 74); F.comp('cho', 230, [('D', 4)], 62, 76, 'hold', 70); F.bass('bass', 230, [('D', 4)], 'hold', 84); F.line('glo', 230, 'F#6:.5 A6:.5 D7:1', 72); F.swell('str', 230, 4, 118, 40); F.n('perc', 230, 81, 1, 80)

# ================================================================ 4) เตาอบ 117-133 วิ
F.swell('str', 234, .2, 100, 100)
A.line('piz', 234, 'D4:.5. r:.5 F#4:.5. r:.5 A4:.5. r:.5', 84, dbl=-12); A.line('bsn', 234, 'r:3 G3:.5 F#3:.5 E3:.5 D3:.5', 80)
F.line('cel', 240, 'B5:1 D6:.5 B5:.5 G5:2 | E6:1 D6:.5 C6:.5 G5:2 | C6:1 A5:1 F#5:1 r:1', 80, leg=1.2); F.line('hrp', 240, 'G3:1 D4:1 B4:1 D4:1 | C4:1 G4:1 E4:1 G4:1 | A3:1 E4:1 D4:1 r:1', 60, leg=1.3); F.comp('slo', 240, [('Gmaj7', 4), ('C6', 4), ('Am7', 2), ('D7', 2)], 55, 71, 'hold', 46)
F.gliss('xyl', 252, .75, 67, 91, key=3, v=74); F.comp('piz', 252, [('Eb', 1)], 58, 75, 'stab', 100)            # ติ๊ง! สุกแล้ว
F.comp('tre', 252, [('Eb', 3), ('F', 3)], 60, 79, 'hold', 84); F.swell('tre', 252, 6, 45, 125); F.bass('bass', 252, [('Eb', 3), ('F', 3)], 'hold', 94)
F.line('piz', 252, 'r:1 Bb4:.5 Eb5:.5 G5:.5 Bb5:.5 C5:.5 F5:.5 A5:.5 C6:.5 A5:.5 C6:.5', 92); F.line('clar', 252, 'r:1 Bb4:.5 Eb5:.5 G5:.5 Bb5:.5 C5:.5 F5:.5 A5:.5 C6:.5 A5:.5 C6:.5', 80); F.roll('snare', 254, 4, 18, 92, .125); F.roll(47, 256, 2, 30, 96, .125, 'tim')
R = [('G', 2), ('C/G', 1), ('G', 1), ('Am7', 1), ('D7', 1), ('G', 2)]                              # เปิดตัว!
ML = 'D5:.5 G5:.5 B5:2* A5:.5 G5:.5 | E5:.5 G5:.5 F#5:.5 A5:.5 G5:1.8~'
for q, v, u in (('brs', 98, 0), ('str', 96, 0), ('vln', 90, 0), ('acc', 78, 0), ('hrn', 92, -12), ('glo', 80, 12)): F.line(q, 258, ML, v, up=u, leg=.96)
F.comp('slo', 258, R, 55, 74, 'hold', 84); F.comp('hrn', 258, R, 52, 67, 'hold', 76); F.bass('bass', 258, R, 'hold', 104); F.bass('tub', 258, R, 'hold', 88); F.comp('nyl', 258, R, 55, 72, 'stab', 80)
F.n('perc', 258, 49, 2, 96); F.n('tim', 258, 43, 1, 100); F.n('tim', 262, 45, .6, 80); F.n('tim', 263, 50, .6, 84); F.n('tim', 264, 43, 1, 96); F.gliss('hrp', 257, 1, 55, 91, key=7, v=62); F.kit(258, 6, {'kick': 'x...x.x.', 'snare': '..x...x.', 'tamb': 'xoxoxoxo'}, .85); F.n('perc', 264, 49, 1.5, 70)

# ================================================================ 5) เย็นอบอุ่น หั่นและจัดจาน 133-153 วิ
EC = [('G', 4), ('B7/F#', 4), ('Em', 4), ('Am7', 2), ('D7', 2), ('G/B', 4), ('E7/G#', 4), ('Am7', 4), ('D7sus4', 2), ('D7', 2), ('G', 2), ('C/G', 2), ('D7', 4)]
EM = 'B4:1.5 D5:.5 G5:2 | F#5:1 D#5:.5 F#5:.5 B5:2 | G5:1.5 F#5:.5 E5:1 B4:1 | C5:1 E5:1 D5:1 F#5:1 | B4:1.5 D5:.5 G5:2 | G#5:1 E5:.5 G#5:.5 B5:2 | C6:1.5 B5:.5 A5:1 E5:1 | G5:1 F#5:.5 E5:.5 D5:2'
F.line('clar', 266, ' '.join(EM.split(' | ')[:4]), 88, leg=1.0); F.line('vln', 282, ' '.join(EM.split(' | ')[4:]), 90, leg=1.0); F.line('acc', 282, ' '.join(EM.split(' | ')[4:]), 58, leg=1.0)
F.comp('nyl', 266, EC, 52, 72, 'arp', 74); F.bass('bass', 266, EC, 'hold', 82); F.comp('slo', 266, EC, 55, 72, 'hold', 56); F.kit(266, 32, {'kick': 'x.......', 'brush': '....x...', 'pedal': 'o.o.o.o.'}, .62); F.kit(266, 32, {'shaker': 'oooo'}, .55, 'perc')
F.line('cel', 266, 'r:3 D6:.5 B5:.5 r:3 D#6:.5 B5:.5 r:3 B5:.5 G5:.5 r:4', 62); F.line('cel', 282, 'r:3 D6:.5 G6:.5 r:3 G#6:.5 E6:.5 r:3 A5:.5 C6:.5 r:4', 62); F.gliss('hrp', 295, 1, 62, 86, key=7, v=52)
F.line('vln', 298, 'B5:2~ A5:.5 G5:.5 E5:1 | D5:3', 88); F.line('flu', 298, 'D6:2~ C6:.5 B5:.5 G5:1 | F#5:3', 72); F.line('box', 298, 'r:.5 B5:.5 D6:.5 G6:1.5 r:1 | r:.5 A5:.5 C6:.5 F#6:1', 70); F.n('perc', 296, 81, 1, 70)

# ================================================================ 6) มื้อเย็น 153-176 วิ
F.line('box', 306, 'G5:1 E5:1 D5:1 B4:1 C5:1', 84, leg=1.3); F.comp('slo', 306, [('C', 2), ('G/B', 2), ('Am7', 1.6)], 55, 72, 'hold', 60); F.line('hrp', 306, 'C4:1 G4:1 B3:1 G4:1 A3:1', 62, leg=1.4)
for b, p in ((311, 'D'), (312, 'E'), (313, 'F#')):                                                     # เคาะโต๊ะ ตึง ตึง ตึง
    A.n('piz', b, p + '3', .4, 104); A.n('piz', b, p + '4', .4, 98); A.n('tub', b, p + '2', .4, 92); A.n('clar', b + .5, p + '5', .3, 74); A.n('perc', b + .5, 39, .2, 62)
UP = [('G', 2), ('G#dim', 2), ('Am7', 2), ('A#dim', 2), ('G/B', 2)]                                      # ลุ้น! ส้อมลอยขึ้น
A.bass('bass', 314, UP, 'hold', 86); A.comp('tre', 314, UP, 60, 78, 'hold', 66); A.swell('tre', 314, 10.4, 40, 124)
A.line('piz', 314, 'G4:.5. B4:.5. D5:.5. B4:.5. G#4:.5. B4:.5. D5:.5. F5:.5. A4:.5. C5:.5. E5:.5. C5:.5. A#4:.5. C#5:.5. E5:.5. G5:.5. B4:.5. D5:.5. G5:.5. B5:.5. C6:.4.', 88)
A.line('cel', 318, 'r:1 E6:.5 G6:.5 | r:1 C#6:.5 E6:.5 G6:.5 B6:.5', 72); A.kit(314, 8, {'wbh': 'x...x...', 'shaker': 'oooo'}, .8, 'perc'); A.roll('snare', 321.5, 2.9, 14, 70, .125)
Q = S.part(162.5, 120, .5)                                                                             # งับ! วงหยุด เหลือเสียงเคี้ยว
for b, p in ((0, 'G3'), (1, 'A3'), (2, 'Bb3')): Q.n('piz', b, p, .4, 92); Q.n('bsn', b, p, .25, 78)
Q.comp('tre', 2.6, [('D7', 1.85)], 62, 81, 'hold', 88); Q.swell('tre', 2.6, 1.8, 18, 127); Q.gliss('hrp', 2.9, 1.5, 62, 98, key=7, v=60); Q.roll('snare', 3.0, 1.45, 16, 96, .125); Q.roll(38, 3.0, 1.45, 30, 96, .125, 'tim'); Q.gliss('glo', 2.7, .9, 79, 103, scale=(0, 2, 4, 7, 9), key=7, v=52)
J = S.part(164.75, 16 * 60 / 7.25, .62)                                                                # อร่อยยยย! เต็มวง
JC = [('G', 4), ('E7', 4), ('Am', 2), ('D7', 2), ('A7', 2), ('D7', 2)]; JM = TH[0] + ' ' + TH[1] + ' C5:1* E5:.5 C5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 | C#5:.5 E5:.5 A5:1 F#5:.5 A5:.5 C6:.5 D6:.5'
for q, v, u in (('acc', 100, 0), ('vln', 92, 0), ('whi', 92, 12), ('tpt', 88, 0), ('flu', 84, 12)): J.line(q, 0, JM, v, up=u)
J.line('clar', 0, 'G4:1 B4:.5 G4:.5 D4:1 B4:1 | B4:1 B4:.5 G#4:.5 E4:1.5 G#4:.5 | A4:1 C5:.5 A4:.5 D5:.5 C5:.5 A4:.5 F#4:.5 | A4:.5 C#5:.5 E5:1 C5:.5 D5:.5 F#5:.5 A5:.5', 82)
J.comp('gtr', 0, JC, 54, 70, 'pump', 90); J.comp('uke', 0, JC, 62, 77, 'chop', 80); J.bass('bass', 0, JC, 'walk', 102); J.bass('tub', 0, JC, 'two', 80); J.comp('str', 0, JC, 59, 76, 'hold', 74); J.comp('brs', 0, [('G', 1)], 59, 76, 'stab', 96)
J.kit(0, 16, {'kick': 'x...x...', 'brush': '..x...x.', 'pedal': '..x...x.', 'ride': 'x.xox.xo'}, 1.); J.kit(0, 16, {'tamb': 'xoXoxoXo', 'clap': '..o...o.'}, .85, 'perc'); J.n('perc', 0, 49, 2, 100); J.n('tim', 0, 43, 1, 100)
for b, c in ((6.5, 'E7'), (7.5, 'E7'), (10, 'D7'), (11, 'D7'), (14, 'D7'), (15, 'D7')): J.comp('brs', b, [(c, .5)], 58, 74, 'stab', 90)
for b, p in ((0, 'G6'), (4, 'E6'), (8, 'C6'), (12, 'A6')): J.n('glo', b, p, 1.2, 86)
J.roll('snare', 14.5, 1.5, 40, 96, .125); J.roll(38, 15, 1, 50, 100, .125, 'tim')
Z = S.part(172, 100, .5)                                                                               # The End
for q, v in (('brs', 98), ('str', 92), ('acc', 88), ('piz', 104)): Z.comp(q, 0, [('G6', 1.5)], 59, 79, 'stab' if q in ('brs', 'piz') else 'hold', v)
Z.bass('bass', 0, [('G', 2)], 'hold', 104); Z.n('tub', 0, 'G2', .5, 90); Z.n('tim', 0, 43, 1.2, 104); Z.n('perc', 0, 49, 2, 98); Z.n('drums', 0, 36, .3, 108); Z.n('glo', 0, 'G6', 1.5, 92); Z.n('glo', 0, 'B6', 1.5, 86)
Z.line('box', 2, 'B5:.5 D6:.5 B5:.5 G5:.5 A5:.4 D5:.4', 86, leg=1.3); Z.line('hrp', 2, 'E3:1 G4:1 D3:.8', 62, leg=1.3); Z.comp('slo', 2, [('Em7', 1), ('C', 1), ('D7', .8), ('G', 1.6)], 55, 72, 'hold', 54)
for i, p in enumerate(('G3', 'D4', 'B4', 'G5')): Z.n('hrp', 4.8 + i * .05, p, 1.4, 74)
Z.n('box', 4.95, 'G6', 1.3, 88); Z.n('bass', 4.8, 'G2', 1.2, 74); Z.n('piz', 5.85, 'G4', .3, 96); Z.n('piz', 5.85, 'G3', .3, 92); Z.n('glo', 5.85, 'G6', .5, 84)

if __name__ == '__main__':
    x = S.render()
    n = 48000
    x[-int(.35 * n):] *= __import__('numpy').linspace(1, 0, int(.35 * n))[:, None]
    y = save(x, os.path.join(ROOT, '.cache', 'music', 'beef-wellington.wav'), os.path.join(HERE, 'music.mp3'), -16)
    print('LUFS %.1f  peak %.2f' % (lufs(y), abs(y).max()))
    if '--stems' in sys.argv:
        import numpy as np
        for k, v in S.stems.items():
            e = [20 * np.log10(np.sqrt((v[i * n * 4:(i + 1) * n * 4] ** 2).mean()) + 1e-6) for i in range(44)]
            print(f'{k:6s}', ' '.join('  .' if q < -62 else f'{q:3.0f}' for q in e))
