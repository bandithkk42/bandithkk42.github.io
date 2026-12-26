"""ชุดแต่งเพลงประกอบ: เขียนโน้ตเป็นข้อความ -> MIDI -> เสียงเครื่องดนตรีจริงจาก FluidR3 (ลิขสิทธิ์ MIT) -> มิกซ์
   ใช้คู่กับ episodes/<ตอน>/score.py   ต้องมี: fluidsynth, fluid-soundfont-gm, ffmpeg, numpy, scipy"""
import os, re, struct, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
SF = os.environ.get('SOUNDFONT', '/usr/share/sounds/sf2/FluidR3_GM.sf2')
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), 'dim': (0, 3, 6, 9), 'm7b5': (0, 3, 6, 10), 'sus4': (0, 5, 7), '7sus4': (0, 5, 7, 10), 'add9': (0, 2, 4, 7), '9': (0, 4, 10, 14), 'aug': (0, 4, 8), '69': (0, 4, 9, 14)}
GM = dict(piano=0, celesta=8, glock=9, musicbox=10, vibes=11, marimba=12, xylo=13, accordion=21, nylon=24, steel=25, jazzgtr=26, bass=32, violin=40, cello=42, trem=44, pizz=45, harp=46, timpani=47, strings=48, slowstr=49, choir=52, trumpet=56, trombone=57, tuba=58, mutetpt=59, horn=60, brass=61, oboe=68, bassoon=70, clarinet=71, piccolo=72, flute=73, recorder=74, whistle=78)
DR = dict(kick=36, rim=37, snare=38, clap=39, brush=40, hat=42, pedal=44, open=46, crash=49, ride=51, splash=55, tamb=54, shaker=70, wbh=76, wbl=77, tri=81, trim=80, tomh=48, tomm=45, toml=41, cym=59)


def pitch(s):
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', s)
    return PC[m[1]] + m[2].count('#') - m[2].count('b') + 12 * (int(m[3]) + 1)


def chord(s):
    """'Am7/G' -> (โน้ตเบส, กลุ่มโน้ต)"""
    m = re.fullmatch(r'([A-G][#b]*)([^/]*)(?:/([A-G][#b]*))?', s)
    pc = lambda q: (PC[q[0]] + q.count('#') - q[1:].count('b')) % 12
    r = pc(m[1])
    return (pc(m[3]) if m[3] else r), [(r + i) % 12 for i in QUAL[m[2]]], r


class Part:
    """ช่วงเพลงที่มีความเร็วของตัวเอง: เวลา = t0 + จังหวะ*60/bpm"""
    def __init__(self, song, t0, bpm, swing=.5):
        self.s, self.t0, self.bpm, self.sw = song, t0, bpm, swing

    def time(self, b):
        i, f = divmod(b, 1)
        f = f / .5 * self.sw if f < .5 else self.sw + (f - .5) / .5 * (1 - self.sw)
        return self.t0 + (i + f) * 60 / self.bpm

    def n(self, tr, b, p, d, v=88, hum=1.):
        T = self.s.tracks[tr]
        p = pitch(p) if isinstance(p, str) else int(p)
        r = self.s.R
        a, z = self.time(b), self.time(b + d)
        a += r.normal(0, .0042) * hum
        T['notes'].append((max(0, a), max(a + .03, z - .004), p, int(np.clip(v + r.normal(0, 4) * hum, 8, 124))))

    def line(self, tr, b, text, v=90, leg=.92, up=0, accent=8, dbl=None):
        """'D5:1 B4:.5 r:.5 G4+B4:1*' โน้ต:ความยาว, r = พัก, + = พร้อมกัน, * = เน้น, ~ = ลากยาวเต็ม"""
        for q in text.replace('|', ' ').split():
            m = re.fullmatch(r'([^:]+):(\d*\.?\d+)([*~.]*)', q)
            d = float(m[2])
            if m[1] != 'r':
                L = d * (1.02 if '~' in m[3] else .45 if '.' in m[3] else leg)
                vv = v + (accent if abs(b % 2) < 1e-6 else 0) + (12 if '*' in m[3] else 0)
                for k in m[1].split('+'):
                    self.n(tr, b, pitch(k) + up, L, vv)
                    if dbl is not None:
                        self.n(tr, b, pitch(k) + up + dbl, L, vv - 14)
            b += d
        return b

    def voicings(self, chords, lo, hi, k=4):
        """เรียงเสียงคอร์ดให้มือขยับน้อยที่สุด"""
        out, prev = [], None
        for name, d in chords:
            _, pcs, r = chord(name)
            if len(pcs) > k:
                pcs = [q for q in pcs if q != (r + 7) % 12][:k]
            best = None
            for base in range(lo, hi):
                if base % 12 not in pcs:
                    continue
                v = [base]
                for q in range(base + 1, hi + 1):
                    if q % 12 in pcs and len(v) < k and q % 12 not in [z % 12 for z in v]:
                        v.append(q)
                if len(v) < min(k, len(pcs)):
                    continue
                c = abs(np.mean(v) - (lo + hi) / 2) * .3 if prev is None else sum(min(abs(z - y) for y in prev) for z in v) + abs(np.mean(v) - (lo + hi) / 2) * .12
                if best is None or c < best[0]:
                    best = (c, v)
            prev = best[1]
            out.append((prev, d))
        return out

    def comp(self, tr, b, chords, lo=57, hi=72, style='chop', v=70):
        """ตีคอร์ด: chop (ตุ้บ-แชะ), pump (สวิง), arp (เกลา), hold (ลากยาว), stab (กระแทก)"""
        for (vo, d), (name, _) in zip(self.voicings(chords, lo, hi), chords):
            if style == 'hold':
                for q in vo:
                    self.n(tr, b, q, d * .98, v, .4)
            elif style == 'stab':
                for q in vo:
                    self.n(tr, b, q, .35, v, .3)
            elif style == 'arp':
                seq = [vo[0], vo[2 % len(vo)], vo[1], vo[-1], vo[2 % len(vo)], vo[1]] if len(vo) > 2 else vo
                i, x = 0, 0.
                while x < d - 1e-6:
                    self.n(tr, b + x, seq[i % len(seq)], min(1.4, d - x), v - (0 if i % 4 == 0 else 9))
                    i, x = i + 1, x + .5
            else:
                x = 0.
                while x < d - 1e-6:
                    on = (b + x) % 2
                    if style == 'chop' and abs(on - 1) < 1e-6:
                        for j, q in enumerate(vo):
                            self.n(tr, b + x + j * .012, q, .22, v)
                    elif style == 'pump':
                        for j, q in enumerate(vo):
                            self.n(tr, b + x + j * .014, q, .52 if on < .5 else .18, v - (16 if on < .5 else 0))
                        if on >= 1 and self.s.R.random() < .45:
                            for j, q in enumerate(vo[1:]):
                                self.n(tr, b + x + .5 + (1 - j) * .012, q, .10, v - 26)
                    x += 1
            b += d
        return b

    def bass(self, tr, b, chords, style='two', v=92, lo=28):
        """เบส: two (1-5), walk (เดิน), hold"""
        seq = [(chord(c), d) for c, d in chords]
        near = lambda pc, ref: min((q for q in range(lo, lo + 24) if q % 12 == pc), key=lambda q: abs(q - ref))
        cur = lo + 9
        for i, ((bp_, pcs, r), d) in enumerate(seq):
            root = near(bp_, cur)
            nxt = near(seq[(i + 1) % len(seq)][0][0], root)
            fifth = near(pcs[2] if len(pcs) > 2 else (r + 7) % 12, root - 3)
            if style == 'hold':
                self.n(tr, b, root, d * .97, v, .3)
            elif style == 'two':
                x, k = 0., 0
                while x < d - 1e-6:
                    self.n(tr, b + x, root if k % 2 == 0 else fifth, .78, v - (0 if k % 2 == 0 else 8))
                    k, x = k + 1, x + 2
                if d >= 4 and abs(nxt - root) > 2:
                    a = nxt + (-1 if nxt > root else 1)
                    self.n(tr, b + d - 1, near(pcs[1], a), .42, v - 14)
                    self.n(tr, b + d - .5, a, .40, v - 8)
            else:
                tones = [root, near(pcs[1], root + 3), fifth if fifth > root else near(pcs[2 % len(pcs)], root + 6), nxt + (1 if self.s.R.random() < .5 else -1)]
                if d == 2:
                    tones = [root, nxt + (1 if nxt <= root else -1)]
                for k in range(int(round(d))):
                    self.n(tr, b + k, tones[k % 4] if k < d - 1 or d < 4 else tones[3], .88, v - (0 if k % 2 == 0 else 7))
                    if k == 2 and self.s.R.random() < .3:
                        self.n(tr, b + k + .5, tones[2], .3, v - 26)
            cur = root
            b += d
        return b

    def kit(self, b, beats, pat, v=1., tr='drums'):
        """pat = {ชื่อกลอง: 'x...o...' } ช่องละ 1/2 จังหวะ (x ดัง o เบา . เงียบ)"""
        for name, p in pat.items():
            p = p.replace(' ', '')
            i = 0
            while i * .5 < beats - 1e-6:
                c = p[i % len(p)]
                if c != '.':
                    self.n(tr, b + i * .5, DR[name], .2, (96 if c == 'X' else 80 if c == 'x' else 50) * v, .7)
                i += 1
        return b + beats

    def roll(self, name, b, d, v0=30, v1=100, step=.125, tr='drums'):
        k = int(round(d / step))
        for i in range(k):
            self.n(tr, b + i * step, DR[name] if isinstance(name, str) else name, .1, v0 + (v1 - v0) * i / k, .5)

    def swell(self, tr, b, d, a=40, z=110):
        """ค่อย ๆ ดัง/เบา (CC11)"""
        for i in range(17):
            self.s.tracks[tr]['cc'].append((self.time(b + d * i / 16), 11, int(a + (z - a) * i / 16)))

    def gliss(self, tr, b, d, a, z, scale=(0, 2, 4, 5, 7, 9, 11), key=0, v=62):
        ps = [p for p in range(min(a, z), max(a, z) + 1) if (p - key) % 12 in scale]
        ps = ps if a < z else ps[::-1]
        for i, p in enumerate(ps):
            self.n(tr, b + d * i / len(ps), p, .8, v + 22 * i / len(ps), .3)


class Song:
    def __init__(self, dur, seed=3):
        self.dur, self.tracks, self.R = dur, {}, np.random.default_rng(seed)

    def track(self, name, prog, gain=0., pan=0., rev=.15, stem=None, hp=30, lp=18000, drum=False, vib=0):
        self.tracks[name] = dict(prog=GM.get(prog, prog) if isinstance(prog, str) else prog, gain=gain, pan=pan, rev=rev, hp=hp, lp=lp, drum=drum, vib=vib, notes=[], cc=[])

    def part(self, t0, bpm, swing=.5):
        return Part(self, t0, bpm, swing)

    def _midi(self, T, path):
        ch = 9 if T['drum'] else 0
        ev = [(0, bytes([0xC0 | ch, T['prog']])), (0, bytes([0xB0 | ch, 7, 110])), (0, bytes([0xB0 | ch, 91, 0])), (0, bytes([0xB0 | ch, 93, 0])), (0, bytes([0xB0 | ch, 1, T['vib']]))]
        last = {}
        for a, z, p, v in sorted(T['notes']):
            if p in last and last[p][0] > a - .004:      # โน้ตเดิมยังค้าง ให้ปล่อยก่อน
                ev[last[p][1]] = (max(0, a - .006), ev[last[p][1]][1])
            ev.append((a, bytes([0x90 | ch, p, v])))
            ev.append((z, bytes([0x80 | ch, p, 0])))
            last[p] = (z, len(ev) - 1)
        ev += [(t, bytes([0xB0 | ch, c, max(0, min(127, x))])) for t, c, x in T['cc']]
        ev.sort(key=lambda e: (e[0], 0 if e[1][0] & 0xF0 == 0x80 else 1 if e[1][0] & 0xF0 == 0xB0 else 2))
        out, prev = b'', 0
        for t, d in ev:
            k = int(round(t * 1000))
            x, q = k - prev, []
            prev = k
            q.append(x & 127)
            while x := x >> 7:
                q.append((x & 127) | 128)
            out += bytes(q[::-1]) + d
        out += b'\x00\xff\x2f\x00'
        # 500 ticks/จังหวะ ที่ 120bpm = 1 tick ต่อมิลลิวินาที
        open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 500) + b'MTrk' + struct.pack('>I', len(out)) + out)

    def render(self, solo=None):
        n = int((self.dur + 1.) * SR)
        dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
        self.stems = {}
        with tempfile.TemporaryDirectory() as td:
            P = []
            for k, T in self.tracks.items():
                if not T['notes'] or (solo and k not in solo):
                    continue
                m, w = os.path.join(td, k + '.mid'), os.path.join(td, k + '.wav')
                self._midi(T, m)
                P.append((k, T, w, subprocess.Popen(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '.5', '-r', str(SR), '-O', 's16', '-F', w, SF, m], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)))
            for k, T, w, p in P:
                p.wait()
                x = wavfile.read(w)[1].astype(float)[:n] / 32768
                x = np.pad(x, ((0, n - len(x)), (0, 0)))
                sos = butter(2, T['hp'], 'high', fs=SR, output='sos')
                x = sosfilt(sos, x, axis=0)
                if T['lp'] < 17000:
                    x = sosfilt(butter(2, T['lp'], 'low', fs=SR, output='sos'), x, axis=0)
                a = (T['pan'] + 1) * np.pi / 4
                x = x * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2) * 10 ** (T['gain'] / 20)
                self.stems[k] = x
                dry += x
                wet += x * T['rev']
        r = np.random.default_rng(5)
        L = int(2.0 * SR)
        t = np.arange(L) / SR
        ir = r.standard_normal((L, 2)) * (np.exp(-t / .38) * np.minimum(1, t / .012))[:, None]
        ir = sosfilt(butter(1, 5200, 'low', fs=SR, output='sos'), sosfilt(butter(2, 220, 'high', fs=SR, output='sos'), ir, axis=0), axis=0)
        ir /= np.sqrt((ir ** 2).sum(0))
        W = np.stack([fftconvolve(wet[:, c], ir[:, c])[:n] for c in (0, 1)], 1)
        return (dry + W)[:int(self.dur * SR)]


def lufs(x):
    """ความดังแบบ BS.1770 (คร่าว ๆ พอใช้ปรับระดับ)"""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    b2, a2 = [1., -2., 1.], [1, -1.99004745483398, .99007225036621]
    y = sosfilt(np.array([b1 + a1, b2 + a2]), x, axis=0)
    w, h = int(.4 * SR), int(.1 * SR)
    p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, len(y) - w, h)])
    l = -.691 + 10 * np.log10(p + 1e-12)
    g = p[l > -70]
    if not len(g):
        return -99.
    q = -.691 + 10 * np.log10(g.mean()) - 10
    return -.691 + 10 * np.log10(p[(l > -70) & (l > q)].mean())


def glue(x, thr=-16., ratio=2., att=.012, rel=.16):
    """บีบอัดเบา ๆ ให้ทั้งวงเกาะกัน"""
    e = np.abs(x).max(1)
    k = int(SR * .002)
    m = e[:len(e) // k * k].reshape(-1, k).max(1)
    a, r = np.exp(-.002 / att), np.exp(-.002 / rel)
    y, s = np.zeros(len(m)), 0.
    for i, v in enumerate(m):
        s = max(v, s * r) if v > s * a else s * r
        y[i] = s
    db = 20 * np.log10(y + 1e-6)
    g = 10 ** (-np.maximum(0, db - thr) * (1 - 1 / ratio) / 20)
    return x * np.interp(np.arange(len(x)), (np.arange(len(g)) + .5) * k, g)[:, None]


def save(x, wav, mp3=None, target=-16.):
    x = glue(x)
    x = x + .33 * sosfilt(butter(1, 5500, 'high', fs=SR, output='sos'), x, axis=0)      # เปิดเสียงแหลมให้โปร่ง
    x *= 10 ** ((target - lufs(x)) / 20)
    pk = np.abs(x).max()
    if pk > .85:
        x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .32 * np.tanh((np.abs(x) - .6) / .32)), x)
    os.makedirs(os.path.dirname(wav), exist_ok=True)
    wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    if mp3:
        os.makedirs(os.path.dirname(mp3), exist_ok=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', mp3], check=True)
    return x
