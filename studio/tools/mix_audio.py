"""ผสมเสียงคลิป: ดนตรี + เอฟเฟกต์ตามคิวของตอน -> WAV 48k ดังพอดีมาตรฐานโซเชียล (-14 LUFS หรือค่า loud ของตอน)
   python tools/mix_audio.py <ตอน> [--out mix.wav] [--music-only] [--sfx-only] [--info info.json]
   ตอนที่ไม่มีดนตรี (เสียงธรรมชาติล้วน) ใช้เสียงกลุ่ม n_* กับ amb_* และตั้ง loud: -18 ในไฟล์ตอน
   ใช้คิวเสียงจาก .render/<ตอน>-*/info.json (render_clip.mjs เขียนให้ตอนเริ่มถ่าย)"""
import glob, json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from musickit import SR, lufs  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MUSIC_DB, SFX_DB, DUCK_DB, TARGET = -3.0, 0.0, 4.0, -14.0


def load(p, mp3=None):
    if not os.path.exists(p) and mp3 and os.path.exists(mp3):      # ยังไม่มี WAV ในแคช ใช้ MP3 ที่อยู่ในเกมแทนได้
        os.makedirs(os.path.dirname(p), exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', p], check=True)
    x = wavfile.read(p)[1].astype(float) / 32768
    return np.stack([x, x], 1) if x.ndim == 1 else x


CEIL, CEIL_NATURE = .81, .6      # เพดานพีก: เสียงไฟแตกกับน้ำมันเดือดแหลมมาก พอแปลงเป็น AAC พีกเด้งขึ้นราว 2.5 dB จึงเผื่อไว้มากกว่า


def limiter(x, ceil=CEIL, look=.004, rel=.09):
    pk = np.abs(x).max(1)
    g = np.minimum(1, ceil / np.maximum(pk, 1e-9))
    g = minimum_filter1d(g, int(look * SR) * 2 + 1)
    k = int(SR * .001)
    m = g[:len(g) // k * k].reshape(-1, k).min(1)
    y, s, r = np.empty(len(m)), 1., 1 - np.exp(-.001 / rel)
    for i, v in enumerate(m):
        s = v if v < s else s + (1 - s) * r if s + (1 - s) * r < v else v
        y[i] = s
    g2 = np.interp(np.arange(len(x)), (np.arange(len(y)) + .5) * k, y)
    return x * uniform_filter1d(np.minimum(g2, g), int(look * SR) // 2 + 1)[:, None]


def main():
    a = sys.argv[1:]
    ep = a[0]
    out = a[a.index('--out') + 1] if '--out' in a else os.path.join(ROOT, '.render', ep + '-mix.wav')
    info = json.load(open(a[a.index('--info') + 1] if '--info' in a else sorted(glob.glob(os.path.join(ROOT, '.render', ep + '-*', 'info.json')), key=os.path.getmtime)[-1]))
    target = info.get('loud', TARGET)
    meta = json.load(open(os.path.join(ROOT, 'assets', 'audio', 'sfx.json')))
    n = int(round(info['duration'] * SR))
    fx, amb, cache = np.zeros((n, 2)), np.zeros((n, 2)), {}
    for c in info['cues']:
        k = c['name']
        if k not in meta:
            print('ไม่มีเสียง', k)
            continue
        m = meta[k]
        x = cache.setdefault(k, load(os.path.join(ROOT, '.cache', 'sfx', k + '.wav'), os.path.join(ROOT, 'assets', 'audio', 'sfx', k + '.mp3')))
        r = c.get('rate', 1)
        if m.get('loop') or 'dur' in c:
            L = int((c.get('dur', m['dur']) + .12) * SR)
            q = np.arange(L) * r
            x = np.stack([np.interp(q % (len(x) - 1), np.arange(len(x)), x[:, j]) for j in (0, 1)], 1)
            fi, fo = (.5, 1.2) if L > 10 * SR else (.03, min(.22, L / SR * .3))
            x *= np.minimum(1, np.minimum(np.arange(L) / (fi * SR), (L - np.arange(L)) / (fo * SR)))[:, None]
        elif abs(r - 1) > 1e-3:
            q = np.arange(int(len(x) / r) - 1) * r
            x = np.stack([np.interp(q, np.arange(len(x)), x[:, j]) for j in (0, 1)], 1)
        p = c.get('pan', 0)
        x = x * m['gain'] * c.get('gain', 1) * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * np.sqrt(2)
        i = int(c['t'] * SR)
        e = min(len(x), n - i)
        (amb if k.startswith('amb') else fx)[i:i + e] += x[:e]
    mu = np.zeros((n, 2))
    f, f2 = os.path.join(ROOT, '.cache', 'music', ep + '.wav'), os.path.join(ROOT, 'episodes', ep, 'music.mp3')
    if os.path.exists(f) or os.path.exists(f2):
        x = load(f, f2)[:n]
        mu[:len(x)] = x
    # ดนตรีหลบให้เอฟเฟกต์เล็กน้อย
    k = int(SR * .005)
    e = np.abs(fx).max(1)[:n // k * k].reshape(-1, k).max(1)
    y, s, rl = np.zeros(len(e)), 0., np.exp(-.005 / .22)
    for i, v in enumerate(e):
        s = max(v, s * rl)
        y[i] = s
    duck = 10 ** (-DUCK_DB * np.clip((y - .06) / .34, 0, 1) / 20)
    duck = np.interp(np.arange(n), (np.arange(len(duck)) + .5) * k, uniform_filter1d(duck, 5))
    g = lambda d: 10 ** (d / 20)
    mix = (0 if '--sfx-only' in a else 1) * mu * duck[:, None] * g(MUSIC_DB) + (0 if '--music-only' in a else 1) * (fx + amb) * g(SFX_DB)
    for _ in range(3):
        mix *= g(target - lufs(mix))
        mix = limiter(mix, CEIL if mu.any() else CEIL_NATURE)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    wavfile.write(out, SR, (np.clip(mix, -1, 1) * 32767).astype(np.int16))
    db = lambda x: f'{lufs(x):.1f}' if np.abs(x).max() > 1e-6 else '-'
    print(f'{out}  {n / SR:.1f}s  LUFS {lufs(mix):.1f}  peak {20 * np.log10(np.abs(mix).max()):.1f} dB  ดนตรี {db(mu * g(MUSIC_DB))}  เอฟเฟกต์ {db(fx)}  บรรยากาศ {db(amb)}')


main()
