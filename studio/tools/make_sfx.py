"""สังเคราะห์เสียงเอฟเฟกต์ทั้งหมดของเกม (คณิตศาสตร์ล้วน ไม่ใช้ไฟล์เสียงคนอื่น จึงไม่ติดลิขสิทธิ์)
   python tools/make_sfx.py [ชื่อเสียง ...]     ไม่ใส่ชื่อ = ทำทั้งหมด
   ได้ assets/audio/sfx/<ชื่อ>.mp3 (ในเกม) + .cache/sfx/<ชื่อ>.wav (ผสมคลิป) + assets/audio/sfx.json"""
import json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 48000
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
R = np.random.default_rng(7)
TAU = 2 * np.pi


def N(s): return int(round(s * SR))
def T(s): return np.arange(N(s)) / SR
def noise(s): return R.standard_normal(N(s))
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [max(20, lo), min(hi, SR * .49)], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def dec(s, d, a=.002): t = T(s); return np.minimum(1, t / max(a, 1e-5)) * np.exp(-t / d)
def bell_env(s, p=.5, k=2.): t = T(s) / s; e = np.where(t < p, t / p, (1 - t) / (1 - p)); return np.sin(np.clip(e, 0, 1) * np.pi / 2) ** k
def sweep(f): return np.sin(TAU * np.cumsum(f) / SR)
def glide(s, a, b, k=1.): return a * (b / a) ** (np.linspace(0, 1, N(s)) ** k)


def put(buf, x, at, g=1.):
    i = N(at)
    n = min(len(x), len(buf) - i)
    if n > 0:
        buf[i:i + n] += x[:n] * g
    return buf


def modal(s, fs, ds, amps, click=0.):
    t = T(s)
    y = sum(a * np.sin(TAU * f * t + p) * np.exp(-t / d) for f, d, a, p in zip(fs, ds, amps, R.uniform(0, .6, len(fs))))
    if click:
        y[:N(.004)] += click * R.standard_normal(N(.004)) * np.linspace(1, 0, N(.004)) ** 2
    return y * np.minimum(1, t / .0004)


def room(x, wet=.12, d=.12, tail=.35, bright=5000):
    """ห้องเล็ก ๆ ให้เสียงไม่แห้ง"""
    ir = lp(R.standard_normal(N(tail)) * np.exp(-T(tail) / d), bright)
    ir[:N(.004)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    y = wet * fftconvolve(x, ir)
    y[:len(x)] += x
    return y


def grains(s, rate, f0, f1, d0=.0008, d1=.004, amp=(.2, 1), env=None):
    """เม็ดเสียงเล็ก ๆ สุ่มเวลา (เกลือ น้ำมันเดือด พลาสติก)"""
    y = np.zeros(N(s))
    for q in R.uniform(0, s - .01, R.poisson(rate * s)):
        d = R.uniform(d0, d1)
        f = np.exp(R.uniform(np.log(f0), np.log(f1)))
        t = np.arange(N(d * 6)) / SR
        g = R.uniform(*amp) ** 2 * (1 if env is None else np.interp(q / s, np.linspace(0, 1, len(env)), env))
        put(y, np.sin(TAU * f * t + R.uniform(0, 6)) * np.exp(-t / d), q, g)
    return y


def bell(f, s=1., b=1., d=.5):
    return modal(s, [f, f * 2.756, f * 5.404, f * 8.93], [d, d * .45, d * .22, d * .1], [1, .32 * b, .14 * b, .05 * b])


def loopable(x, x0=.5):
    """ต่อหัวท้ายให้วนได้เนียน"""
    n = N(x0)
    k = np.sqrt(np.linspace(0, 1, n))
    y = x[:-n].copy()
    y[:n] = x[:n] * k + x[-n:] * k[::-1]
    return y


PENTA = [1567.98, 1760., 1975.53, 2349.32, 2637.02, 3135.96, 3520., 3951.07]
S = {}


def sfx(gain=1., loop=False, rms=None):
    def w(f):
        S[f.__name__.strip('_')] = (f, gain, loop, rms)
        return f
    return w


# ---------------------------------------------------------------- เสียงการ์ตูน
@sfx(.55)
def pop():
    s = .16
    return room(sweep(glide(s, 330, 1250, .55)) * dec(s, .035, .003) + .25 * bp(noise(s), 700, 2500) * dec(s, .006), .10, .05, .12)


@sfx(.30)
def sparkle():
    y = np.zeros(N(1.5))
    for i, q in enumerate(np.sort(R.uniform(0, .62, 11) ** 1.0)):
        put(y, bell(PENTA[R.integers(1, 8)] * (2 if i % 3 == 2 else 1) * .999, .7, .8, .16 + .12 * R.random()), q, .35 + .5 * R.random())
    return room(y, .30, .28, .7, 9000)


@sfx(.34)
def chime():
    y = np.zeros(N(1.9))
    for i, f in enumerate([783.99, 987.77, 1174.66, 1567.98]):
        put(y, bell(f, 1.5, .7, .42) + .35 * np.sin(TAU * f * 2 * T(1.5)) * dec(1.5, .18), i * .075, .55 + .12 * i)
    return room(y, .28, .3, .8, 9000)


@sfx(.42)
def ding():
    t = T(2.2)
    y = modal(2.2, [2093, 2093 * 1.003, 4186 * 1.02, 6279 * 1.09, 9800], [.62, .55, .28, .12, .05], [1, .6, .42, .2, .1], .25)
    return room(y * (1 + .10 * np.sin(TAU * 5.5 * t)), .22, .25, .6, 9000)


@sfx(.30)
def ting():
    return room(modal(1.6, [2637, 5290, 7950, 11200], [.55, .30, .14, .06], [1, .45, .25, .1], .15), .25, .25, .6, 10000)


@sfx(.42)
def boing():
    s = .62
    t = T(s)
    f = (165 + 150 * (t / s) ** .7) * (1 + .20 * np.exp(-t * 3.2) * np.sin(TAU * (17 - 9 * t) * t))
    ph = TAU * np.cumsum(f) / SR
    y = sum(np.sin(ph * k) / k ** 1.05 * (1 + .8 * np.sin(TAU * 3 * t + k)) for k in range(1, 9))
    return room(bp(y, 160, 3200) * dec(s, .19, .004), .12, .08, .2)


@sfx(.40)
def hop():
    s = .20
    return room(sweep(glide(s, 280, 760, .8)) * bell_env(s, .35, 1.2) + .2 * sweep(glide(s, 560, 1520, .8)) * bell_env(s, .3, 2), .12, .06, .15)


@sfx(.36)
def whoosh():
    s = .48
    y = np.zeros(N(s))
    x = noise(s)
    t = np.linspace(0, 1, N(s))
    for f, c in ((420, .18), (900, .34), (1900, .50), (3300, .62)):
        y += bp(x, f * .72, f * 1.38) * np.exp(-((t - c) / .17) ** 2) * (1 if f < 1500 else .6)
    return room(y * bell_env(s, .5, 1.), .10, .08, .2)


@sfx(.50)
def puff():
    s = .55
    return room(lp(noise(s), 1500) * dec(s, .09, .010) + .8 * sweep(glide(s, 150, 60)) * dec(s, .05, .004) + .3 * bp(noise(s), 1500, 5200) * dec(s, .13, .02), .14, .10, .25)


@sfx(.52)
def plop():
    s = .22
    return room(sweep(glide(s, 620, 210, .35)) * dec(s, .040, .002) + .5 * lp(noise(s), 900) * dec(s, .016, .001) + .35 * modal(s, [142, 233], [.05, .03], [1, .6]), .10, .06, .14)


@sfx(.62)
def thud():
    s = .34
    return room(1.1 * sweep(glide(s, 135, 62, .5)) * dec(s, .075, .002) + .45 * modal(s, [212, 338, 521, 806], [.05, .035, .022, .012], [1, .7, .45, .3], .4) + .3 * lp(noise(s), 600) * dec(s, .02), .12, .08, .2)


# ---------------------------------------------------------------- เดินทาง/ตลาด
@sfx(.42)
def step():
    s = .16
    return room(.9 * bp(noise(s), 180, 950) * dec(s, .020, .002) + .5 * sweep(glide(s, 150, 80)) * dec(s, .028) + .20 * bp(noise(s), 2200, 5200) * dec(s, .010, .003), .16, .07, .2)


@sfx(.40)
def paper():
    s = .55
    e = np.interp(np.linspace(0, 1, N(s)), [0, .12, .3, .45, .7, 1], [0, 1, .25, .8, .2, 0])
    m = lp(np.abs(noise(s)), 70)
    return room((bp(noise(s), 1800, 8500) * m / m.max() * 1.3 + .8 * grains(s, 260, 2200, 7500)) * e, .10, .06, .15)


@sfx(.34)
def crinkle():
    s = .52
    e = [0, 1, .5, .9, .4, .7, .2, 0]
    return room(grains(s, 620, 2600, 11000, .0003, .0016, (.1, 1), e) + .18 * hp(noise(s), 4000) * np.interp(np.linspace(0, 1, N(s)), np.linspace(0, 1, 8), e), .10, .05, .12, 9000)


@sfx(.34)
def tick():
    return room(modal(.09, [1850, 2760, 4310], [.012, .008, .004], [1, .6, .35], .5), .10, .05, .12)


@sfx(.30)
def coin():
    y = np.zeros(N(1.0))
    for q, g, f in ((0, 1, 1), (.085, .42, 1.012), (.145, .22, .99), (.185, .12, 1.005)):
        put(y, modal(.8, np.array([2310, 3685, 5290, 7420, 9980]) * f, [.20, .26, .16, .09, .05], [.8, 1, .7, .5, .25], .4), q, g)
    return room(y, .18, .15, .4, 10000)


@sfx(.46)
def door():
    y = np.zeros(N(1.5))
    put(y, modal(.2, [420, 910, 1650, 2700], [.03, .02, .012, .008], [1, .8, .6, .4], .8), 0)
    put(y, modal(.2, [310, 640, 1220], [.05, .03, .02], [1, .7, .4], .5), .075, .8)
    s = .42
    f = 210 + 120 * np.sin(np.linspace(0, 2.6, N(s))) + 14 * lp(noise(s), 30) / .03
    ph = np.cumsum(np.clip(f, 90, 600)) / SR % 1
    put(y, bp(np.where(ph < .12, 1., -.12), 500, 2600) * bell_env(s, .4, 1) * .22, .12)
    for i, q in enumerate((.30, .42, .53, .66)):
        put(y, bell([2349.3, 2793.8, 2349.3, 3135.96][i], .8, .8, .24), q, .30 - .04 * i)
    return room(y, .20, .2, .5, 8000)


@sfx(.30)
def birds():
    y = np.zeros(N(3.6))
    for at, f0, n in ((.0, 3600, 3), (.62, 4300, 5), (1.55, 3300, 2), (2.05, 4700, 6), (2.95, 3800, 3)):
        for k in range(n):
            s = R.uniform(.045, .085)
            f = f0 * (1 + .22 * np.sin(np.linspace(0, np.pi * R.uniform(.8, 1.6), N(s)))) * R.uniform(.94, 1.06)
            put(y, sweep(f) * bell_env(s, .4, 1.4), at + k * .095, R.uniform(.45, 1))
    return room(y, .20, .22, .6, 7000)


def voice(s, f0, seed):
    """เสียงคุยไกล ๆ ฟังไม่เป็นคำ"""
    r = np.random.default_rng(seed)
    n = N(s)
    t = np.arange(n) / SR
    k = np.arange(0, s + .3, .1)
    amp = np.zeros_like(k)
    i = 0
    while i < len(k):
        for _ in range(r.integers(5, 16)):
            if i + 1 < len(k):
                amp[i] = r.uniform(.5, 1)
                amp[i + 1] = r.uniform(.05, .35)
            i += 2
        i += r.integers(5, 22)
    a = np.interp(t, k, amp)
    f = f0 * (1 + .14 * np.interp(t, k, lp(r.standard_normal(len(k) * 8), 9000)[::8][:len(k)]))
    ph = np.cumsum(f) / SR % 1
    src = np.where(ph < .35, np.sin(np.pi * ph / .35), 0) - .2
    y = np.zeros(n)
    for lo, hi, g in ((300, 850, 1), (900, 1500, .55), (2100, 2900, .18)):
        w = np.interp(t, k, r.uniform(.2, 1, len(k)))
        y += bp(src, lo, hi) * w * g
    return y * a


@sfx(.42, loop=True, rms=.05)
def amb_market():
    s = 17.
    L, Q = np.zeros(N(s)), np.zeros(N(s))
    for i in range(26):
        v = voice(s, R.uniform(95, 150) if i % 2 else R.uniform(170, 260), 100 + i)
        p = R.uniform(.15, .85)
        g = R.uniform(.4, 1)
        L += v * np.cos(p * np.pi / 2) * g
        Q += v * np.sin(p * np.pi / 2) * g
    ir = R.standard_normal((2, N(1.1))) * np.exp(-T(1.1) / .28)
    ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    out = []
    for c, x in enumerate((L, Q)):
        w = lp(.35 * x + .95 * fftconvolve(x, ir[c])[:len(x)], 2400)
        out.append(w / w.std() * .05 + lp(noise(s), 240) * .010 + bp(noise(s), 300, 1600) * .0035)
    y = np.stack([loopable(c, 1.) for c in out], 1)
    for at, pan in ((2.4, .2), (7.1, .8), (11.8, .4)):
        b = birds()[:N(3.4)] * .045
        i = N(at)
        n = min(len(b), len(y) - i)
        y[i:i + n, 0] += b[:n] * (1 - pan)
        y[i:i + n, 1] += b[:n] * pan
    return y


# ---------------------------------------------------------------- ครัว
@sfx(.30, loop=True, rms=.10)
def salt():
    s = 2.4
    return loopable(grains(s, 900, 4200, 13000, .0002, .0008, (.1, 1)) + .05 * hp(noise(s), 6000), .3)


@sfx(.42)
def grind():
    s = .42
    y = np.zeros(N(s))
    for i, q in enumerate(np.arange(.01, .36, .026)):
        put(y, modal(.05, [780, 1340, 2350, 3900], [.008, .006, .004, .003], [1, .8, .6, .5], 1.), q + R.uniform(-.003, .003), R.uniform(.5, 1))
    return room(y + .35 * bp(noise(s), 900, 4200) * np.interp(T(s), [0, .03, .30, .42], [0, 1, .8, 0]) * (.6 + .4 * np.sin(TAU * 38 * T(s))), .10, .06, .15)


@sfx(.55)
def pat():
    s = .15
    return room(lp(noise(s), 1100) * dec(s, .016, .001) + 1.0 * sweep(glide(s, 230, 110)) * dec(s, .030) + .25 * bp(noise(s), 1200, 3600) * dec(s, .007, .001), .10, .06, .14)


@sfx(.46)
def slap():
    s = .18
    return room(bp(noise(s), 420, 3400) * dec(s, .013, .0008) + .7 * sweep(glide(s, 260, 120)) * dec(s, .026) + .22 * bp(noise(s), 2500, 7000) * dec(s, .028, .002), .12, .06, .15)


@sfx(.42)
def stove():
    y = np.zeros(N(1.5))
    for q in (0, .10, .20):
        put(y, modal(.05, [2900, 4700, 6900], [.005, .004, .003], [1, .8, .6], 1.4), q, .6)
    s = 1.2
    e = np.interp(T(s), [0, .05, .16, .45, 1.2], [0, 1, .5, .22, 0])
    put(y, (lp(noise(s), 420) * 2.6 + .5 * bp(noise(s), 500, 2200)) * e + .7 * sweep(glide(s, 95, 55)) * dec(s, .09, .02), .26, .75)
    return room(y, .12, .1, .25)


@sfx(.36, loop=True, rms=.10)
def pour():
    s = 2.6
    y = .30 * lp(noise(s), 1500)
    for q in R.uniform(0, s - .08, 300):
        f = np.exp(R.uniform(np.log(380), np.log(1900)))
        d = R.uniform(.008, .030)
        n = N(d * 5)
        put(y, np.sin(TAU * np.cumsum(f * (1 + .22 * np.linspace(0, 1, n))) / SR) * np.exp(-np.arange(n) / SR / d), q, R.uniform(.15, .9) * (600 / f) ** .3)
    return loopable(y, .3)


@sfx(.34)
def sizzle_hit():
    s = 1.0
    return bp(noise(s), 2300, 11000) * dec(s, .20, .006) + .8 * grains(s, 420, 1500, 8500, .0004, .003, (.2, 1), [1, .7, .4, .2, .1]) + .4 * lp(noise(s), 500) * dec(s, .03)


@sfx(.26, loop=True, rms=.085)
def sizzle():
    s = 5.
    m = lp(R.standard_normal(N(s)), 5)
    m = 1 + .30 * m / m.std()
    return loopable(.30 * bp(noise(s), 3200, 10500) * np.clip(m, .3, 2) + .75 * grains(s, 170, 900, 7000, .0004, .0035, (.1, 1)), .5)


@sfx(.36)
def clack():
    y = np.zeros(N(.22))
    put(y, modal(.12, [1240, 2380, 3910, 5600], [.016, .012, .008, .005], [1, .8, .5, .3], .7), 0)
    put(y, modal(.12, [1310, 2510, 4080], [.012, .009, .006], [1, .7, .4], .5), .052, .55)
    return room(y, .12, .07, .18)


@sfx(.34)
def brush():
    s = .36
    x = noise(s)
    e = bell_env(s, .32, 1.3)
    return room((bp(x, 1400, 4300) * e + .45 * bp(x, 4300, 9000) * e ** 2) * (.75 + .25 * np.sin(TAU * 46 * T(s))) + .15 * lp(x, 500) * e, .08, .05, .12)


@sfx(.58)
def chop():
    s = .17
    return room(modal(s, [285, 545, 905, 1480, 2230], [.034, .026, .018, .011, .007], [1, .85, .6, .4, .25], 1.0) + .55 * bp(noise(s), 1900, 6800) * dec(s, .010, .0006) + .3 * grains(s, 240, 1800, 6000, .0004, .002, (.3, 1), [1, .3, 0, 0]), .13, .07, .18)


@sfx(.32)
def scrape():
    s = .46
    x = noise(s)
    e = bell_env(s, .42, 1.1)
    return room((bp(x, 900, 2600) + .5 * bp(x, 3000, 6500) + .15 * np.sin(TAU * 1720 * T(s)) * (1 + x * .2)) * e * (.7 + .3 * np.sign(np.sin(TAU * 62 * T(s)))), .12, .08, .2)


@sfx(.34)
def zip_():
    s = .42
    f = glide(s, 70, 210)
    g = (np.cumsum(f) / SR % 1) < .45
    return room(bp(noise(s), 1600, 8200) * lp(g.astype(float), 1800) * np.interp(T(s), [0, .03, .34, .40, .42], [0, .7, 1, .9, 0]), .12, .07, .18, 8000)


@sfx(.52, loop=True, rms=.11)
def roll():
    s = 2.6
    t = T(s)
    return loopable((lp(noise(s), 260) * 2.4 + .20 * bp(noise(s), 500, 1500)) * (.72 + .28 * np.sin(TAU * 6.5 * t)) + .05 * grains(s, 26, 300, 900, .004, .014, (.3, 1)), .3)


@sfx(.46)
def fridge():
    y = np.zeros(N(1.5))
    put(y, lp(noise(.25), 700) * dec(.25, .030, .003) * 1.6 + sweep(glide(.25, 170, 75)) * dec(.25, .05), 0)
    put(y, bp(noise(.4), 700, 3000) * bell_env(.4, .3, 1.4) * .22, .03)
    for q, f in ((.10, 3150), (.17, 3620), (.26, 2890), (.37, 3390)):
        put(y, modal(.4, [f, f * 1.72, f * 2.61], [.07, .05, .03], [1, .6, .3], .3), q, .18)
    t = T(1.35)
    put(y, (.5 * np.sin(TAU * 100 * t) + .3 * np.sin(TAU * 200 * t) + .3 * lp(noise(1.35), 300)) * np.interp(t, [0, .1, .9, 1.35], [0, .22, .16, 0]), .1)
    return room(y, .14, .1, .25)


@sfx(.55)
def clap():
    s = .30
    y = np.zeros(N(s))
    for q, g in ((0, .7), (.009, .85), (.019, 1)):
        put(y, bp(noise(.2), 850, 2900) * dec(.2, .010 if g < 1 else .030, .0005), q, g)
    return room(y, .22, .10, .3)


@sfx(.40)
def eggtap():
    y = np.zeros(N(.35))
    for q, g in ((0, .7), (.13, 1)):
        put(y, modal(.14, [1480, 2290, 3380, 5150], [.014, .012, .008, .005], [.8, 1, .6, .35], .7), q, g)
    return room(y, .12, .06, .15)


@sfx(.46)
def crack():
    y = np.zeros(N(.34))
    for q in (0, .012, .030, .041, .068, .095):
        put(y, bp(noise(.05), 1600, 7500) * dec(.05, R.uniform(.002, .006), .0003), q, R.uniform(.5, 1.2))
    return room(y + .4 * grains(.34, 320, 2000, 8000, .0004, .002, (.3, 1), [1, .8, .3, .1, 0]), .12, .06, .15)


@sfx(.34, loop=True, rms=.10)
def whisk():
    s = 1.9
    t = T(s)
    e = .30 + .70 * np.abs(np.sin(TAU * 2.7 * t)) ** 1.5
    y = (bp(noise(s), 2200, 7200) * .5 + .28 * lp(noise(s), 900)) * e
    for q in np.arange(.05, s - .1, 1 / 5.4):
        f = R.uniform(2500, 3300)
        put(y, modal(.12, [f, f * 1.63, f * 2.4], [.03, .02, .012], [1, .6, .4], .4), q + R.uniform(-.015, .015), R.uniform(.15, .4))
    return loopable(y, .25)


@sfx(.30)
def scratch():
    s = .19
    x = noise(s)
    e = bell_env(s, .3, 1.2)
    return room((bp(x, 2600, 8200) + .35 * bp(x, 900, 2200)) * e * (.7 + .3 * np.sin(TAU * 95 * T(s))), .08, .05, .1)


@sfx(.30, loop=True, rms=.10)
def oven():
    s = 5.
    t = T(s)
    h = sum(g * np.sin(TAU * f * t) for f, g in ((100, .55), (200, .34), (300, .14), (400, .06)))
    return loopable(.55 * h + 1.3 * lp(noise(s), 380) + .05 * bp(noise(s), 800, 2400), .5)


@sfx(.46)
def snore():
    y = np.zeros(N(2.3))
    s = 1.0
    t = T(s)
    fl = .5 + .5 * np.sign(np.sin(TAU * (27 + 7 * t) * t))
    put(y, (bp(noise(s), 260, 1100) * 1.0 + .35 * sweep(118 + 26 * t / s)) * lp(fl, 260) * bell_env(s, .6, 1.1), 0)
    s = .95
    t = T(s)
    put(y, (sweep(glide(s, 1050, 620, .7) * (1 + .010 * np.sin(TAU * 6 * t))) * .34 + bp(noise(s), 700, 2400) * .16) * bell_env(s, .35, 1.3), 1.12)
    return room(y, .10, .08, .2)


@sfx(.36)
def steam():
    s = 1.7
    return room(bp(noise(s), 1700, 8800) * np.interp(T(s), [0, .05, .35, 1.7], [0, 1, .55, 0]) ** 1.4 + .4 * lp(noise(s), 500) * dec(s, .14, .02), .10, .08, .2)


@sfx(.40, loop=True, rms=.10)
def saw():
    """มีดหั่นแป้งกรอบ"""
    s = 1.5
    t = T(s)
    e = np.abs(np.sin(TAU * 1.9 * t)) ** 1.2
    y = (bp(noise(s), 1500, 5200) * .42 + .22 * lp(noise(s), 700)) * e * (.7 + .3 * np.sin(TAU * 74 * t))
    for q in R.uniform(0, s - .03, 260):
        g = np.interp(q, t, e)
        put(y, bp(noise(.02), 1800, 8500) * dec(.02, R.uniform(.0008, .003), .0002), q, 1.5 * g * R.uniform(.2, 1) ** 2)
    return loopable(y, .25)


# ---------------------------------------------------------------- โต๊ะอาหาร
@sfx(.30)
def clink():
    return room(modal(.9, [2870, 4310, 6120, 8240], [.16, .20, .10, .05], [1, .8, .5, .25], .5), .16, .12, .3, 9000)


@sfx(.42)
def stab():
    y = np.zeros(N(.6))
    put(y, bp(noise(.12), 900, 4800) * dec(.12, .014, .001) + .5 * grains(.12, 420, 1800, 7000, .0004, .002, (.3, 1), [1, .5, 0]), 0)
    put(y, modal(.45, [3150, 4720, 6900], [.07, .09, .04], [1, .7, .4], .3), .035, .22)
    return room(y, .12, .08, .2)


@sfx(.30, loop=True, rms=.075)
def cutlery():
    s = 1.8
    t = T(s)
    e = np.abs(np.sin(TAU * 1.5 * t)) ** 1.3
    y = (bp(noise(s), 2300, 6800) * .38 + .06 * np.sin(TAU * 3240 * t)) * e
    for q in (.08, .42, .75, 1.08, 1.42):
        f = R.uniform(2800, 3500)
        put(y, modal(.3, [f, f * 1.5, f * 2.2], [.05, .07, .03], [1, .7, .4], .3), q, .30)
    return loopable(y, .25)


@sfx(.58)
def chomp():
    y = np.zeros(N(.42))
    for q, g in ((0, 1), (.085, .65)):
        put(y, bp(noise(.14), 480, 3300) * dec(.14, .022, .002) + .8 * grains(.14, 520, 1200, 6500, .0005, .003, (.3, 1), [1, .7, .2, 0]) + .6 * sweep(glide(.14, 210, 95)) * dec(.14, .028), q, g)
    return room(y, .08, .05, .12)


@sfx(.42)
def chew():
    y = np.zeros(N(.40))
    for q, g in ((0, 1), (.17, .7)):
        put(y, lp(bp(noise(.16), 350, 2100) * bell_env(.16, .3, 1.4) * .8 + .7 * grains(.16, 330, 700, 3200, .0008, .004, (.3, 1), [.4, 1, .6, .1]), 3200), q, g)
    return room(y, .06, .04, .1)


@sfx(.55)
def gulp():
    s = .34
    t = np.linspace(0, 1, N(s))
    f = np.interp(t, [0, .22, .5, .72, 1], [260, 150, 125, 330, 240])
    y = (sweep(f) + .4 * sweep(f * 2.02)) * np.interp(t, [0, .06, .30, .42, .62, 1], [0, 1, .55, .30, 1, 0]) + .12 * lp(noise(s), 900) * bell_env(s, .3, 2)
    return room(y, .08, .05, .12)


@sfx(.40)
def sigh():
    s = 1.35
    x = noise(s)
    t = T(s)
    v = np.cumsum(np.interp(t, [0, .3, s], [262, 300, 205])) / SR % 1
    v = np.where(v < .5, np.sin(TAU * v), 0) - .3
    y = sum(bp(.55 * x + 1.1 * v, f * .88, f * 1.13) * g for f, g in ((760, 1), (1180, .7), (2650, .25), (3500, .12)))
    return room(y * np.interp(t, [0, .16, .42, s], [0, 1, .75, 0]) ** 1.2, .16, .12, .3)


@sfx(.40)
def sniff():
    y = np.zeros(N(.72))
    for q, s, g in ((0, .20, .8), (.27, .30, 1)):
        x = noise(s)
        u = np.linspace(0, 1, N(s))
        put(y, (bp(x, 900, 2200) * (1 - u) + bp(x, 1900, 4600) * u) * bell_env(s, .72, 1.2), q, g)
    return room(y, .06, .04, .1)


def finish(x, rms):
    if x.ndim == 1:
        x = hp(x, 45)
    x = x / np.abs(x).max() * .89
    if rms:
        x = x / x.std() * rms
        x = np.tanh(x * 1.0 / .9) * .9
    else:   # หางเสียงเฟดให้จบสนิท
        n = min(len(x) // 5, N(.05))
        x[-n:] *= np.linspace(1, 0, n) if x.ndim == 1 else np.linspace(1, 0, n)[:, None]
    return x


if __name__ == '__main__':
    only = sys.argv[1:]
    wd, md = os.path.join(ROOT, '.cache', 'sfx'), os.path.join(ROOT, 'assets', 'audio', 'sfx')
    os.makedirs(wd, exist_ok=True)
    os.makedirs(md, exist_ok=True)
    meta, jobs = {}, []
    for i, (k, (f, g, loop, rms)) in enumerate(S.items()):
        R = np.random.default_rng(1000 + i)
        if only and k not in only and os.path.exists(os.path.join(wd, k + '.wav')):
            n = wavfile.read(os.path.join(wd, k + '.wav'))[1].shape[0]
        else:
            x = finish(np.asarray(f(), float), rms)
            n = len(x)
            wavfile.write(os.path.join(wd, k + '.wav'), SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
            jobs.append(subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(wd, k + '.wav'), '-c:a', 'libmp3lame', '-b:a', '128k' if x.ndim == 2 else '96k', os.path.join(md, k + '.mp3')]))
            if len(jobs) % 4 == 0:
                [j.wait() for j in jobs]
        meta[k] = dict(gain=g, dur=round(n / SR, 3), **({'loop': True} if loop else {}))
    [j.wait() for j in jobs]
    json.dump(meta, open(os.path.join(ROOT, 'assets', 'audio', 'sfx.json'), 'w'), separators=(',', ':'))
    print(len(meta), 'เสียง', sum(os.path.getsize(os.path.join(md, f)) for f in os.listdir(md)) // 1024, 'KB')
