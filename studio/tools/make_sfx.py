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
    return y * np.minimum(1, t / .0004) * np.minimum(1, (s - t) / min(.012, s / 4))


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


# ================================================================ เสียงธรรมชาติ: n_ = เสียงจริงใกล้หู, amb_ = บรรยากาศ  (ตอนลายเส้นอนิเมะ ไม่มีเพลง)
from scipy.interpolate import PchipInterpolator  # noqa: E402


def slow(s, hz, lo=0., hi=1.):
    """ค่าสุ่มที่ขึ้นลงนุ่ม ๆ hz ครั้งต่อวินาที"""
    n = max(3, int(s * hz) + 3)
    k = R.uniform(0, 1, n)
    x = np.linspace(0, n - 1.001, N(s))
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return lo + (hi - lo) * (k[i] * (1 - f) + k[i + 1] * f)


def swell(s, *pts):
    """ซองเสียงตามจุด (เวลา 0-1, ค่า)"""
    return np.interp(T(s) / s, [p[0] for p in pts], [p[1] for p in pts])


def wput(buf, x, at, g=1.):
    """วางเสียงลงแถบวน หางที่เลยท้ายวนไปต้น"""
    buf[(N(at) + np.arange(len(x))) % len(buf)] += x * g
    return buf


def pan2(x, p):
    return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1) * 1.414


def air(x, d=.5, tail=.9):
    """เสียงกลางแจ้ง d = ใกล้ 0 ไกล 1: ไกลแล้วทึบลง มีเสียงสะท้อนจาง ๆ"""
    y = lp(x, 11000 * (1 - d) + 2300 * d)
    ir = lp(R.standard_normal(N(tail)) * np.exp(-T(tail) / (tail * .26)), 3200) * 2
    ir[:N(.012)] = 0
    for q in R.uniform(.02, .17, 5):
        ir[N(q)] += R.uniform(3, 8) * R.choice([-1, 1])
    ir /= np.sqrt((ir ** 2).sum())
    z = (.10 + .50 * d) * fftconvolve(y, ir)
    z[:len(y)] += y * (1 - .55 * d)
    return z


def tone(s, pts, at=.35, h2=.06, vib=0., vr=0.):
    """เสียงผิวปากของนก หนึ่งโน้ต  pts = ความถี่ตามเวลา"""
    f = PchipInterpolator(np.linspace(0, 1, len(pts)), pts)(np.linspace(0, 1, N(s))) * (1 + vib * np.sin(TAU * vr * T(s)))
    ph = TAU * np.cumsum(f) / SR
    return (np.sin(ph) + h2 * np.sin(2 * ph + .4)) * bell_env(s, at, 1.3)


def sparrow(n=6):
    y, q = np.zeros(N(n * .34 + .3)), .02
    for _ in range(n):
        k = R.uniform(.9, 1.12)
        put(y, tone(R.uniform(.045, .08), [3500 * k, 4900 * k, 4100 * k, 3100 * k], .3, .10), q, R.uniform(.5, 1))
        q += R.uniform(.13, .33)
    return y


def bulbul():
    y, q, k = np.zeros(N(1.6)), .02, R.uniform(.92, 1.08)
    for s, p in ((.10, [2100, 2480, 2300]), (.08, [2750, 2520]), (.15, [2200, 2950, 2560]), (.11, [2450, 2700]), (.24, [2650, 2400, 1950]))[:R.integers(3, 6)]:
        put(y, tone(s, [f * k for f in p], .35, .08), q, R.uniform(.65, 1))
        q += s + R.uniform(.035, .09)
    return y


def dove():
    """นกเขาชวา: คูรัว ๆ"""
    y, q = np.zeros(N(1.9)), .02
    for i in range(R.integers(8, 11)):
        s, g = (.05, .5) if i < 2 else (.072, .55 + .45 * np.sin(min(1, i / 7) * np.pi * .8))
        put(y, tone(s, [900 - 6 * i, 960 - 8 * i, 850 - 8 * i], .4, .12), q, g)
        q += .085 if i < 2 else .118 + .004 * i
    return y


def koel():
    """นกดุเหว่า: โก-เอ๋ว ไล่สูงขึ้น"""
    y = np.zeros(N(6.2))
    for i in range(5):
        k, g = 1 + .055 * i, .35 + .16 * i
        put(y, tone(.17, [930 * k, 1040 * k], .5, .10), .02 + i * 1.12, g * .7)
        put(y, tone(.34, [1130 * k, 1500 * k, 1560 * k, 1380 * k], .45, .14), .22 + i * 1.12, g)
    return y


def trill():
    y = np.zeros(N(1.0))
    for i in range(13):
        put(y, tone(.036, [5300 - 70 * i, 4700 - 70 * i], .4), .02 + i * .062, .4 + .6 * np.sin((i + 1) / 14 * np.pi))
    return y


def rooster():
    y = np.zeros(N(2.1))
    for at, s, p in ((.0, .17, [420, 560, 590]), (.22, .15, [590, 690, 700]), (.41, .25, [690, 860, 910, 850]), (.72, 1.12, [800, 970, 985, 930, 800, 560])):
        t = T(s)
        f = PchipInterpolator(np.linspace(0, 1, len(p)), p)(t / s) * (1 + .010 * np.sin(TAU * 27 * t))
        ph = TAU * np.cumsum(f) / SR
        x = sum(np.sin(ph * k + k * .4) / k ** .7 for k in range(1, 13)) * (1 + .22 * lp(noise(s), 90) * 6)
        x = .9 * bp(x, 520, 1150) + 1.0 * bp(x, 1500, 2700) + .35 * bp(x, 3000, 4300) + .05 * bp(noise(s), 1500, 4500)
        put(y, x * np.minimum(1, np.minimum(t / .02, (s - t) / .07)), at)
    return y / np.abs(y).max()


def outdoors(s, seed, birds):
    """ลมในใบไม้ แมลงกลางวัน นกหลายชนิด  birds = [(เวลา, เสียง, ซ้าย-ขวา, ระยะ, ดัง)]"""
    S_ = s + 1.
    out = []
    gust = slow(S_, .22) ** 1.6
    for c in (0, 1):
        leaf = bp(noise(S_), 1300, 7000) * (.10 + .90 * gust * slow(S_, .5, .5, 1)) * slow(S_, 9, .55, 1)
        body = lp(noise(S_), 520) * (.35 + .65 * gust)
        bug = bp(noise(S_), 5150, 5900, 3) * (1 + .6 * np.sin(TAU * 92 * T(S_) + c)) * slow(S_, .12, .25, 1)
        out.append(loopable(leaf * .55 + body * .55 + bug * .34, 1.))
    y = np.stack(out, 1)
    y /= y.std()
    y *= .0105
    for at, f, p, d, g in birds:
        x = air(f(), d)
        wput(y, pan2(x / np.abs(x).max(), p), at, g * .10)
    return y


@sfx(1.0, loop=True, rms=.030)
def amb_village():
    """ตลาดเช้าในหมู่บ้าน: ลม ใบไม้ นก ไก่ขันไกล ๆ เสียงของตลาดเบา ๆ (ไม่มีคนพูด)"""
    s = 40.
    y = outdoors(s, 1, [(0.6, lambda: sparrow(5), -.6, .25, .7), (2.7, bulbul, .55, .35, .8), (4.6, dove, -.2, .5, .75), (6.4, lambda: sparrow(7), .7, .3, .55), (8.0, rooster, -.75, .92, .95), (10.6, bulbul, .5, .35, .75),
                        (12.4, trill, -.5, .4, .45), (14.0, dove, .3, .55, .7), (15.8, lambda: sparrow(6), -.7, .25, .65), (17.6, bulbul, .6, .4, .7), (19.4, koel, -.35, .75, .8), (22.6, lambda: sparrow(4), .65, .3, .5),
                        (26.4, bulbul, .5, .35, .8), (28.0, dove, -.4, .5, .7), (30.6, rooster, .8, .95, .75), (33.0, lambda: sparrow(8), -.55, .3, .6), (35.6, trill, .4, .4, .4), (37.4, bulbul, .55, .4, .7)])
    for q in np.arange(.8, s - 1, 1.0):                         # เขียงไม้ ตะกร้า ของวางแผงอื่นไกล ๆ
        if R.random() < .55:
            k = R.uniform(.8, 1.3)
            x = air(modal(.16, [210 * k, 430 * k, 820 * k, 1500 * k], [.030, .022, .014, .008], [1, .8, .5, .3], .5), .75, .5)
            wput(y, pan2(x / np.abs(x).max(), R.uniform(-.8, .8)), q + R.uniform(-.3, .3), .012 * R.uniform(.4, 1))
    return y


@sfx(1.0, loop=True, rms=.020)
def amb_home():
    """ครัวไม้เปิดหน้าต่าง: ห้องเงียบอุ่น นกในสวนข้างนอก ลมเบา ๆ"""
    s = 44.
    y = outdoors(s, 2, [(1.6, bulbul, .45, .55, .7), (4.8, lambda: sparrow(5), .7, .5, .5), (8.2, dove, -.1, .6, .75), (12.8, bulbul, .5, .55, .65), (15.8, trill, .6, .55, .35), (18.4, lambda: sparrow(4), .3, .5, .5),
                        (22.0, dove, .1, .6, .7), (25.6, rooster, -.6, .97, .6), (29.8, bulbul, .5, .55, .7), (33.4, lambda: sparrow(6), .65, .5, .45), (37.0, koel, -.3, .85, .6)])
    y = np.stack([lp(y[:, c], 4600, 1) for c in (0, 1)], 1)
    rm = np.stack([loopable(lp(noise(s + 1), 170) * 1.0 + lp(noise(s + 1), 900) * .10, 1.) for _ in (0, 1)], 1)
    return y + rm / rm.std() * .0045


# ---------------------------------------------------------------- ไฟ น้ำมัน ซอส
@sfx(.50, loop=True, rms=.05)
def n_fire():
    """ถ่านในเตาดิน: ลมไฟเบา ๆ แตกเปรี๊ยะเป็นระยะ"""
    s = 9.
    out = []
    for c in (0, 1):
        x = lp(noise(s), 330) * slow(s, 5, .5, 1) * 1.1 + bp(noise(s), 500, 2200) * slow(s, 9, .1, .5) * .28
        for q in R.uniform(0, s - .1, 95):
            d, f = R.uniform(.0006, .0035), np.exp(R.uniform(np.log(900), np.log(6500)))
            m = N(d * 7)
            put(x, bp(R.standard_normal(m + 60), f * .6, min(20000, f * 1.6))[:m] * np.exp(-np.arange(m) / SR / d), q, 9 * R.random() ** 3.2)
        for q in R.uniform(0, s - .2, 5):
            put(x, modal(.05, [640, 1180, 2100], [.010, .007, .004], [1, .7, .5], 2.), q, R.uniform(.5, 1.4))
        out.append(loopable(room(x, .08, .05, .12, 4000)[:N(s)], .6))
    return np.stack(out, 1)


def fry(s, dens=1.):
    """เนื้อเสียงฉ่า: ฟองน้ำมันแตกถี่ ๆ ทับลมฟู่"""
    x = hp(noise(s), 2600) * slow(s, 26, .45, 1) * slow(s, 1.3, .7, 1) * .34 + bp(noise(s), 900, 2600) * slow(s, 40, .2, .8) * .10
    x += grains(s, 520 * dens, 2200, 12000, .00025, .0012, (.15, 1)) * .85
    for q in R.uniform(0, s - .05, int(9 * dens * s)):
        f = np.exp(R.uniform(np.log(900), np.log(3800)))
        put(x, modal(.03, [f, f * 1.9], [.004, .002], [1, .6], 1.4), q, R.uniform(.3, 1.) ** 2 * 1.5)
    return x


@sfx(1.0, loop=True, rms=.07)
def n_sizzle():
    s = 8.
    return np.stack([loopable(fry(s), .5) for _ in (0, 1)], 1)


@sfx(1.0)
def n_sizzle_hit():
    """เนื้อแตะกระทะร้อน"""
    s = 1.9
    e = np.interp(T(s), [0, .012, .10, .5, 1.2, s], [0, 1, .85, .45, .18, 0])
    y = np.stack([fry(s, 1.5) * e for _ in (0, 1)], 1)
    th = lp(noise(.12), 420) * dec(.12, .022) * 3 + modal(.3, [310, 760, 1420, 2350], [.06, .045, .03, .02], [.5, .3, .18, .1])[:N(.12)]
    y[:N(.12)] += th[:, None] * .8
    return y


def bubbles(s, rate, f0, f1, d0=.010, d1=.030, rise=.35):
    """ฟองแตกในของเหลว: โทนสั้น ๆ ปลายเสียงสูงขึ้น"""
    y = np.zeros(N(s))
    for q in R.uniform(0, max(.01, s - .12), R.poisson(rate * s)):
        d, f = R.uniform(d0, d1), np.exp(R.uniform(np.log(f0), np.log(f1)))
        t = np.arange(N(d * 4)) / SR
        put(y, np.sin(TAU * f * (t + rise * t * t / (d * 4))) * np.exp(-t / d) * np.minimum(1, t / .0015), q, R.uniform(.2, 1) ** 1.6)
    return y


@sfx(.75, loop=True, rms=.06)
def n_simmer():
    s = 7.
    return np.stack([loopable(room(bubbles(s, 24, 170, 620, .012, .038) + .55 * bubbles(s, 40, 500, 1500, .005, .014) + lp(noise(s), 420) * slow(s, 6, .2, .8) * .16 + hp(noise(s), 3500) * .012, .10, .05, .12)[:N(s)], .5) for _ in (0, 1)], 1)


@sfx(.28)
def n_stir():
    """ทัพพีไม้คนซอสข้นในกระทะเหล็ก"""
    s = .85
    e = swell(s, (0, 0), (.25, 1), (.6, .7), (1, 0))
    return room((bp(noise(s), 260, 1100) * .8 + bp(noise(s), 1400, 3600) * .16 * slow(s, 38, .2, 1)) * e + bubbles(s, 16, 240, 700) * e * .55 + modal(s, [330, 720, 1380], [.10, .07, .04], [.05, .04, .02]) * .5, .10, .06, .15)


@sfx(.66, loop=True, rms=.06)
def n_pour():
    """น้ำมัน/ซอสไหลเป็นสาย"""
    s = 3.2
    return loopable(bubbles(s, 95, 420, 1700, .004, .013, .5) + bp(noise(s), 500, 2600) * slow(s, 22, .3, 1) * .16 + bubbles(s, 14, 230, 480, .012, .028) * .7, .4)


# ---------------------------------------------------------------- มีด เขียง ครัว
def board(s=.24, k=1., click=.5):
    """เขียงไม้หนา"""
    return modal(s, [138 * k, 286 * k, 512 * k, 905 * k, 1490 * k, 2380 * k], [.046, .032, .022, .014, .009, .006], [.80, .80, .72, .62, .48, .32], click)


def chop(k, crisp):
    y = np.zeros(N(.36))
    put(y, bp(noise(.05), 1600, 7500) * bell_env(.05, .7, 1.5) * (.18 + .5 * crisp) + grains(.05, 900 * crisp, 1800, 8000, .0004, .002) * crisp, 0, 1.)
    put(y, board(.26, k, .9), .043, 1.)
    put(y, bp(noise(.02), 1600, 8000) * dec(.02, .0034, .0004), .043, .65)
    return room(y, .13, .055, .16, 4500)


@sfx(.55)
def n_chop1(): return chop(1.0, .25)
@sfx(.55)
def n_chop2(): return chop(1.06, .35)
@sfx(.55)
def n_chop3(): return chop(.95, .20)
@sfx(.52)
def n_onion1(): return chop(1.03, 1.0)
@sfx(.52)
def n_onion2(): return chop(.98, .8)


@sfx(.54, loop=True, rms=.07)
def n_saw():
    """มีดเลื่อยแป้งพายกรอบ ไปกลับทุก .251 วิ (ตรงกับมือในฉากหั่น)"""
    s = .2513 * 8
    e = np.abs(np.cos(TAU * T(s) / .2513)) ** .7 * (1 - .18 * np.sin(TAU * T(s) / .2513))
    x = (grains(s, 900, 1500, 9000, .0003, .0022, (.1, 1)) * 1.1 + bp(noise(s), 1100, 5000) * .15 * slow(s, 60, .3, 1) + lp(noise(s), 520) * .10) * e
    return x


@sfx(.30)
def n_scratch():
    """ปลายมีดกรีดแป้งดิบเย็น ๆ"""
    s = .26
    return room((bp(noise(s), 1500, 5600) * slow(s, 70, .3, 1) + .5 * grains(s, 420, 1500, 6000, .0005, .002)) * swell(s, (0, 0), (.15, .8), (.75, 1), (1, 0)), .08, .04, .1)


@sfx(.40)
def n_fall():
    """ชิ้นหนาล้มลงเขียง"""
    y = np.zeros(N(.42))
    put(y, lp(noise(.12), 520) * dec(.12, .024, .002) * 2.6 + board(.12, .85, .1) * .35, .01)
    put(y, grains(.16, 260, 1800, 7500, .0004, .002) * dec(.16, .05), .015, .55)
    return room(y, .12, .06, .16, 4000)


@sfx(.36)
def n_place():
    """วางของนุ่มบนจานกระเบื้อง"""
    y = np.zeros(N(.45))
    put(y, lp(noise(.10), 650) * dec(.10, .018, .002) * 2.2, .005)
    put(y, modal(.35, [1240, 2510, 3890, 5600], [.060, .045, .028, .015], [.22, .16, .10, .05]), .012, 1.)
    return room(y, .10, .06, .16)


@sfx(.42)
def n_splat():
    """มันบดตักลงจาน"""
    y = np.zeros(N(.40))
    put(y, lp(noise(.14), 900) * dec(.14, .030, .003) * 1.8 + bubbles(.14, 60, 260, 800, .006, .016) * .9, .005)
    put(y, modal(.3, [1240, 2510, 3890], [.05, .035, .02], [.10, .07, .04]), .012)
    return room(y, .10, .06, .16)


@sfx(.30)
def n_plate():
    """จานกระเบื้องวางบนโต๊ะไม้"""
    y = np.zeros(N(.6))
    put(y, board(.22, .80, .3) * .8, .0)
    put(y, modal(.5, [1130, 2290, 3640, 5230, 7100], [.090, .070, .045, .028, .015], [.55, .42, .28, .16, .08], .3), .002)
    put(y, modal(.3, [1130, 2290, 3640], [.05, .04, .02], [.3, .2, .1]), .085, .35)
    return room(y, .14, .07, .2)


@sfx(.26)
def n_tick():
    """ก้านผักแตะจาน"""
    return room(modal(.22, [2080, 4260, 6700], [.030, .020, .010], [1, .55, .3], .3) + lp(noise(.22), 1500) * dec(.22, .010) * .5, .10, .05, .14)


@sfx(.40)
def n_pan():
    """กระทะเหล็กวางบนเตาดิน"""
    y = np.zeros(N(.9))
    put(y, modal(.8, [212, 468, 905, 1480, 2230, 3350], [.11, .16, .13, .09, .06, .035], [1, .75, .55, .42, .26, .15], .9) + lp(noise(.8), 300) * dec(.8, .030) * 1.4, 0)
    put(y, modal(.4, [468, 905, 1480, 2230], [.08, .07, .05, .03], [.6, .5, .4, .2], .5), .095, .38)
    return room(y, .12, .07, .2)


@sfx(.55)
def n_thud():
    """ตะกร้า/ก้อนหนักวางบนโต๊ะไม้"""
    y = np.zeros(N(.5))
    put(y, modal(.4, [82, 141, 236, 402, 690, 1180, 1960], [.070, .056, .040, .026, .016, .010, .006], [.9, .85, .7, .6, .5, .36, .2], .6) + lp(noise(.4), 420) * dec(.4, .026) * 1.5, .004)
    return room(y, .14, .07, .2, 3500)


@sfx(.40)
def n_creak():
    """หวายสานเสียดกัน"""
    s = .62
    y, q = np.zeros(N(s)), .02
    while q < s - .06:
        put(y, modal(.03, [620, 1340, 2480, 3900], [.006, .005, .003, .002], [1, .9, .6, .3], .8), q, R.uniform(.25, 1) * np.sin(q / s * np.pi) ** .7)
        q += 1 / np.interp(q / s, [0, .4, .7, 1], [38, 62, 90, 55]) * R.uniform(.75, 1.3)
    return room(y, .12, .06, .16, 6000)


def rollpin(k):
    s = .64
    e = np.sin(np.clip(T(s) / s, 0, 1) * np.pi) ** 1.2
    wob = .72 + .28 * np.sin(TAU * 7.4 * T(s) + k)
    x = lp(noise(s), 210) * 1.7 * wob + bp(noise(s), 260, 900) * .75 * wob + bp(noise(s), 1800, 5200) * .045 * slow(s, 50, .2, 1)
    for q in (.22, .52, .80):
        put(x, board(.10, 1.2, .1), q * s, .14)
    return room(x * e, .12, .06, .16, 3500)


@sfx(.34)
def n_roll1():
    """ไม้นวดแป้งกลิ้งบนโต๊ะไม้ เที่ยวไป"""
    return rollpin(.5)


@sfx(.34)
def n_roll2(): return rollpin(2.6)


@sfx(.36)
def n_press():
    """ฝ่ามือกดม้วนนุ่ม ๆ บนโต๊ะ"""
    s = .8
    return room((lp(noise(s), 260) * 1.3 * slow(s, 7, .4, 1) + bp(noise(s), 500, 1900) * .36 * slow(s, 24, .2, 1)) * swell(s, (0, 0), (.3, 1), (.7, .8), (1, 0)), .10, .05, .12, 3000)


@sfx(.44)
def n_pat():
    """ฝ่ามือตบเนื้อ/แป้งเบา ๆ"""
    s = .20
    return room(lp(noise(s), 760) * dec(s, .017, .0012) * 1.5 + modal(s, [118, 205], [.030, .018], [1.0, .6]) + bp(noise(s), 700, 3800) * dec(s, .008, .0006) * .95, .12, .055, .15, 4000)


@sfx(.40)
def n_slap():
    """แฮมแผ่นบางวางแปะ"""
    s = .20
    return room(bp(noise(s), 420, 3400) * dec(s, .013, .0008) + lp(noise(s), 420) * dec(s, .022) * 1.1 + bp(noise(s), 2500, 8000) * swell(s, (0, 0), (.1, .5), (.5, .12), (1, 0)) * .12, .10, .05, .13, 5000)


@sfx(.24)
def n_smear():
    """พายปาดเห็ดชื้น ๆ"""
    s = .52
    return room((bp(noise(s), 380, 2100) * slow(s, 55, .3, 1) + .35 * grains(s, 420, 700, 3600, .0008, .003)) * swell(s, (0, 0), (.2, 1), (.7, .8), (1, 0)), .08, .04, .1, 4500)


@sfx(.34)
def n_scrape():
    """ตะหลิวผัดในกระทะเหล็ก"""
    s = .55
    e = swell(s, (0, 0), (.2, 1), (.65, .75), (1, 0))
    return room((bp(noise(s), 900, 4800) * slow(s, 48, .2, 1) * .8 + grains(s, 520, 900, 5200, .0006, .003) * .7) * e + modal(s, [468, 905, 1480, 2230], [.10, .08, .05, .03], [.10, .09, .07, .04]), .10, .05, .14, 6000)


@sfx(.36)
def n_slide():
    """ถาดเหล็กเลื่อนบนอิฐเตาอบ"""
    s = 1.05
    e = swell(s, (0, 0), (.12, .9), (.6, .7), (1, 0))
    x = bp(noise(s), 420, 5200) * slow(s, 65, .15, 1) * e
    for f, a in ((610, .5), (1240, .45), (2070, .3), (3180, .2)):
        x += bp(x, f * .985, f * 1.015) * a * 7
    return room(x, .16, .10, .3, 4500)


@sfx(.50, loop=True, rms=.05)
def n_salt():
    """เกลือโปรยลงเนื้อ"""
    s = 2.6
    return loopable(grains(s, 330, 3800, 12500, .00015, .0006, (.05, 1)) + bp(noise(s), 2600, 7000) * .018 * slow(s, 9, .2, 1), .3)


@sfx(.30)
def n_brush():
    """แปรงทาเปียก ๆ"""
    s = .50
    return room((bp(noise(s), 700, 4600) * slow(s, 75, .25, 1) + bubbles(s, 30, 700, 1900, .003, .008) * .3) * swell(s, (0, 0), (.25, .9), (.6, 1), (1, 0)), .07, .04, .1, 5000)


@sfx(.58, loop=True, rms=.06)
def n_whisk():
    """ตะกร้อตีไข่ในชามสเตนเลส"""
    s = 2.4
    x = bp(noise(s), 380, 2300) * (.35 + .65 * np.sin(TAU * 2.1 * T(s)) ** 2) * .32 + bubbles(s, 26, 350, 1100, .005, .014) * .35
    q = .03
    while q < s - .1:
        k = R.uniform(.985, 1.015)
        put(x, modal(.16, [1510 * k, 2470 * k, 4080 * k, 6350 * k], [.028, .022, .012, .007], [.8, .6, .35, .2], .5), q, R.uniform(.12, .5))
        q += R.uniform(.085, .15)
    return loopable(room(x, .10, .06, .15)[:N(s)], .35)


@sfx(.40)
def n_eggtap():
    """ไข่เคาะขอบชาม"""
    s = .34
    return room(modal(s, [1890, 3310, 5240, 7450], [.055, .040, .022, .012], [.5, .4, .28, .15]) + bp(noise(s), 1800, 8000) * dec(s, .0022, .0003) * 1.4 + lp(noise(s), 900) * dec(s, .008) * .7, .10, .06, .15)


@sfx(.40)
def n_crack():
    """เปลือกไข่แตก"""
    y = np.zeros(N(.5))
    for q in np.sort(R.uniform(0, .13, 15)):
        put(y, bp(noise(.02), 1300, 8500) * dec(.02, R.uniform(.0012, .004), .0003), q, R.uniform(.3, 1))
    put(y, bubbles(.22, 40, 320, 900, .006, .014) * dec(.22, .08) + bp(noise(.22), 500, 2200) * dec(.22, .05, .01) * .25, .12, .8)
    return room(y, .10, .05, .14, 7000)


@sfx(.44)
def n_plop():
    """ไข่แดงหล่นลงชาม"""
    y = np.zeros(N(.45))
    t = T(.10)
    put(y, np.sin(TAU * (360 * t + 1500 * t * t)) * np.exp(-t / .020) * np.minimum(1, t / .002), .006)
    put(y, lp(noise(.12), 1400) * dec(.12, .014, .001) * .8 + bubbles(.12, 60, 500, 1500, .003, .009) * .5, .0)
    put(y, modal(.4, [1510, 2470, 4080], [.09, .06, .03], [.05, .04, .02]), .004)
    return room(y, .10, .06, .15)


@sfx(.40)
def n_dump():
    """เทของสับลงกระทะ"""
    s = .9
    e = swell(s, (0, 0), (.12, 1), (.6, .7), (1, 0))
    y = np.zeros(N(s))
    for q in np.sort(R.beta(1.6, 2.2, 95)) * (s - .08):
        put(y, lp(noise(.05), R.uniform(500, 1500)) * dec(.05, R.uniform(.005, .012), .0008), q, R.uniform(.25, 1))
    return room(y * 1.4 + bp(noise(s), 700, 3200) * e * .10, .10, .05, .14, 5000)


# ---------------------------------------------------------------- มือ ผ้า ใบไม้ เดิน
def leaves(s, bursts, lo, hi, dens):
    y = np.zeros(N(s))
    for at, L, g in bursts:
        put(y, (bp(noise(L), lo, hi) * slow(L, 45, .1, 1) * .55 + grains(L, dens, lo, hi, .0004, .002)) * bell_env(L, .4, 1.2), at, g)
    return y


@sfx(.32)
def n_rustle(): return room(leaves(.95, ((.0, .32, 1.), (.24, .38, .7), (.55, .36, .45)), 1300, 8500, 420), .08, .05, .12, 7000)
@sfx(.30)
def n_leaf(): return room(leaves(1.0, ((.0, .30, .8), (.30, .45, 1.), (.68, .30, .4)), 700, 4800, 300) + lp(noise(1.0), 350) * swell(1.0, (0, 0), (.4, .5), (1, 0)) * .4, .08, .05, .12, 5000)


@sfx(.42)
def n_wind():
    """ลมพัดผ่านหนึ่งระลอก: มาเบา ๆ แรงขึ้น แล้วจางหาย มีเสียงผมกับเสื้อสะบัดปน"""
    s = 3.8
    u = swell(s, (0, 0), (.18, .30), (.42, 1), (.62, .80), (1, 0)) * slow(s, 1.6, .62, 1)
    x = lp(noise(s), 380) * 1.5 + bp(noise(s), 320, 1100) * .8 * slow(s, 2.4, .25, 1) + bp(noise(s), 900, 2600) * .16 * slow(s, 5, .1, 1) + bp(noise(s), 1800, 5200) * .05 * slow(s, 13, 0, 1) ** 2
    return room(x * u, .10, .06, .15, 3000)


@sfx(.30)
def n_film():
    """ฟิล์มใส: กรอบแกรบเป็นช่วง ๆ"""
    s = 1.05
    e = np.clip(slow(s, 13) * 2.2 - .75, 0, 1) * swell(s, (0, .3), (.2, 1), (.7, .8), (1, 0))
    return room((grains(s, 1700, 1700, 11500, .00025, .0016, (.05, 1)) + bp(noise(s), 2500, 9000) * .10) * e, .07, .04, .1, 9000)


@sfx(.30)
def n_twist():
    """บิดปลายฟิล์มแน่น ๆ หนึ่งที"""
    s = .56
    e = np.clip(slow(s, 22) * 1.7 - .35, 0, 1) * swell(s, (0, .1), (.35, 1), (.75, .9), (1, 0))
    return room((grains(s, 2100, 2000, 12000, .0002, .0013, (.05, 1)) + bp(noise(s), 2800, 9000) * .12) * e, .07, .04, .1, 9000)


@sfx(.20)
def n_cloth():
    s = .7
    return room(bp(noise(s), 260, 2300) * slow(s, 17, .1, 1) * swell(s, (0, 0), (.3, 1), (.65, .5), (1, 0)), .07, .04, .1, 3500)


@sfx(.28)
def n_pick():
    """หยิบเห็ด: ปลายนิ้วเสียดผิวนุ่ม"""
    y = np.zeros(N(.4))
    put(y, bp(noise(.10), 900, 4200) * bell_env(.10, .4, 1.2) * slow(.10, 80, .3, 1), .0, .7)
    put(y, lp(noise(.07), 700) * dec(.07, .012) * 1.6, .10)
    put(y, bp(noise(.09), 1500, 6000) * bell_env(.09, .3, 1.4), .15, .35)
    return room(y, .07, .04, .1)


@sfx(.42)
def n_drop():
    """ของหล่นลงตะกร้า ทับผัก"""
    y = np.zeros(N(.5))
    put(y, lp(noise(.10), 620) * dec(.10, .018, .0015) * 2.4, .0)
    put(y, leaves(.34, ((.0, .20, 1.), (.12, .20, .5)), 1500, 8000, 380), .008, .55)
    put(y, modal(.05, [720, 1460, 2600], [.008, .006, .004], [.5, .4, .2], .5), .03, .5)
    return room(y, .08, .05, .12)


def step(k):
    y = np.zeros(N(.34))
    put(y, lp(noise(.09), 480) * dec(.09, .013, .001) * 2.2 + modal(.09, [94 * k, 170 * k], [.022, .014], [.9, .5]), .0)
    put(y, bp(noise(.12), 900, 5200) * bell_env(.12, .25, 1.4) * slow(.12, 60, .3, 1), .028, .62)
    put(y, grains(.10, 150, 1800, 7000, .0005, .0018), .06, .35)
    return air(y, .12, .35)


@sfx(.34)
def n_step1(): return step(1.0)
@sfx(.34)
def n_step2(): return step(1.13)


# ---------------------------------------------------------------- กิน
@sfx(.30)
def n_stab():
    """ส้อมจิ้มเนื้อนุ่ม"""
    y = np.zeros(N(.4))
    put(y, bp(noise(.09), 320, 1900) * bell_env(.09, .5, 1.1) + bubbles(.09, 60, 400, 1100, .003, .008) * .5, .0)
    put(y, modal(.3, [2410, 4630, 6900], [.05, .035, .02], [.28, .2, .1], .1), .085)
    return room(y, .10, .05, .15)


@sfx(.26)
def n_cut():
    """มีดเลื่อยเนื้อบนจาน ไป-กลับ"""
    s = .667
    y = (bp(noise(s), 700, 3600) * slow(s, 60, .25, 1) * .5 + grains(s, 380, 1800, 7000, .0004, .002) * .55) * (np.sin(np.pi * 2 * T(s) / s) ** 2) ** .7
    return room(y + modal(s, [2050, 3980], [.05, .03], [.05, .03]), .09, .05, .14)


@sfx(.40)
def n_bite():
    """กัดแป้งพายกรอบ"""
    y = np.zeros(N(.42))
    put(y, grains(.13, 1500, 900, 7000, .0006, .003, (.1, 1)) * bell_env(.13, .3, 1.), .0, 1.)
    put(y, lp(noise(.08), 520) * dec(.08, .018, .002), .01, 1.3)
    put(y, grains(.16, 500, 900, 4500, .0006, .0025) * bell_env(.16, .3, 1.2), .17, .4)
    return room(y, .06, .04, .1, 5000)


def chew(k, g):
    s = .46
    return room(lp(bp(noise(s), 240, 1500) * (bell_env(s, .22, 2.) + .55 * np.roll(bell_env(s, .22, 2.), N(.20))) * slow(s, 70, .35, 1) + g * lp(grains(s, 300, 700, 3500, .0008, .003), 2600) * bell_env(s, .25, 2.), 2600 * k) * np.minimum(1, (s - T(s)) / .12), .05, .03, .08, 3000)


@sfx(.26)
def n_chew1(): return chew(1., .9)
@sfx(.26)
def n_chew2(): return chew(.85, .5)


def breath(s, forms, e, hiss=.25):
    x = noise(s)
    return (sum(bp(x, f * .82, f * 1.2) * a for f, a in forms) + bp(x, 2500, 6500) * hiss * .3) * e


@sfx(.17)
def n_sigh():
    """ถอนหายใจอิ่ม ๆ เบา ๆ"""
    s = 1.25
    return room(breath(s, ((640, 1.), (1150, .7), (2500, .25)), swell(s, (0, 0), (.18, 1), (.5, .55), (1, 0))), .08, .05, .12, 4000)


@sfx(.20)
def n_sniff():
    """สูดกลิ่นหอม"""
    s = 1.15
    u = T(s) / s
    x = noise(s)
    return room((bp(x, 900, 2300) * (1 - u) + bp(x, 1700, 3900) * u) * swell(s, (0, 0), (.15, .35), (.62, 1), (.80, .7), (.92, 0), (1, 0)), .06, .04, .1, 5000)


@sfx(.55, loop=True, rms=.04)
def n_crackle():
    """แป้งพายร้อน ๆ เพิ่งออกจากเตา ลั่นเปาะแปะเบา ๆ"""
    s = 3.2
    return np.stack([loopable(room(grains(s, 42, 1800, 8500, .0004, .0022, (.05, 1)), .10, .05, .12, 7000)[:N(s)], .3) for _ in (0, 1)], 1)


@sfx(.24)
def n_ice():
    """น้ำแข็งกระทบแก้ว"""
    y = np.zeros(N(.7))
    for q, k, g in ((.0, 1., 1.), (.085, 1.13, .6), (.21, .94, .75), (.30, 1.2, .3)):
        put(y, modal(.35, [2620 * k, 4870 * k, 7350 * k, 9900 * k], [.055, .040, .024, .012], [1, .6, .35, .2], .2), q, g)
    return room(y, .10, .06, .16)


def finish(x, rms):
    if x.ndim == 1:
        x = hp(x, 45)
    x = x / np.abs(x).max() * .89
    if rms:
        x = x / x.std() * rms
        x = np.tanh(x / .9) * .9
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
