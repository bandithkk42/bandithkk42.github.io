"""ผมยาวสลวย (นางเอก): ผมหลายชั้นงอกจากขวัญ เป็นปอยเรียวปลายแหลมซ้อนกัน หน้าม้าตัดตรง ปอยข้างแก้ม เส้นผมบางริมขอบ
หน่วย มม. แกนหัวเดียวกับ ink_head

เนื้อผมทุกชิ้นเกาะ "เส้นนำ" (guide)  เส้นนำแต่ละเส้น = จุดเรียงจากโคนไปปลาย  เกมคำนวณให้เส้นนำแกว่งตามน้ำหนัก การเดิน และลม
แล้วเนื้อผมตามไปเอง (js/ink/hair.js)   mane() คืน (ชิ้นส่วนเมช, เส้นนำ)
ต่อจุดเมช  H = (เส้นนำ a, เส้นนำ b, ส่วนผสมของ b, ตำแหน่งตามยาว 0 โคน .. 1 ปลาย)  a = -1 คือติดหัวแน่น"""
import bpy  # ต้องมาก่อน bmesh
from ink_hair import *
from sdf import loft
import ink_head as HD
import ink_cloth as CL

# ------------------------------------------------ สัดส่วนที่เห็นในเกม (ต้องตรงกับ fit ของ girl ใน js/ink/cast.js)
J0, HS, NK = V(0, 16, 1415), 1.13, -20.
to_body = lambda P: J0 + V(0, 0, NK) + (P + HD.HEAD - J0) * HS


def body(P):
    """ระยะจากเสื้อ คอ หัว (ลบ = จม) ในหน่วยของหัว"""
    A = np.abs(P) * V(1, 0, 0) + P * V(0, 1, 1)
    return np.minimum.reduce([CL.tee_base(to_body(P)) / HS, loft(P, HD.neck_table(), 2), HD.head_sdf(P, 0.), HD.ear_sdf(A)])


# ------------------------------------------------ โดมผม: วัดจากขวัญ (th มุมรอบขวัญ 0 หน้า + ซ้าย, ph มุมจากขวัญลงมา)
AX = nrm(V(0, .30, 1))
FR = nrm(V(0, -1, .30))
LF = V(1, 0, 0)
ramp = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def ray(th, ph):
    a, b = np.radians(np.asarray(th, float)), np.radians(np.asarray(ph, float))
    return np.cos(b)[..., None] * AX + np.sin(b)[..., None] * (np.cos(a)[..., None] * FR + np.sin(a)[..., None] * LF)


DC, DR = V(0, 20, 34), V(95, 108, 110)        # โดมผมทรงไข่: ศูนย์กลาง รัศมี (ข้าง, หน้า, บน) ด้านหลังยาว DB
DB = 114.


def _q(D):
    return D / np.stack([np.full(D.shape[:-1], DR[0]), np.where(D[..., 1] < 0, DR[1], DB), np.full(D.shape[:-1], DR[2])], -1)


def dome(th, ph, add=0.):
    """จุดบนโดมผม (+ ยกออก add มม.)"""
    th, ph, add = np.broadcast_arrays(np.asarray(th, float), np.asarray(ph, float), np.asarray(add, float))
    D = ray(th, ph)
    return DC + D * (1 / np.linalg.norm(_q(D), axis=-1) + add)[..., None]


def dnorm(P):
    return nrm(_q(_q(P - DC)))


def level(th, z):
    """ph ที่โดมด้าน th อยู่สูง z"""
    g = np.linspace(40, 130, 181)
    return float(np.interp(-z, -dome(np.full(181, th), g)[:, 2], g))


def curve(Q, v):
    """Catmull-Rom ผ่านทุกจุด v = 0..1 ตามลำดับจุด (สูตรเดียวกับ js/ink/hair.js) -> (จุด, ทิศ)"""
    Q = np.asarray(Q, float)
    n = len(Q)
    x = np.clip(np.asarray(v, float), 0, 1) * (n - 1)
    i = np.minimum(x.astype(int), n - 2)
    t = (x - i)[:, None]
    g = lambda k: np.where((k < 0)[:, None], 2 * Q[0] - Q[1], np.where((k >= n)[:, None], 2 * Q[-1] - Q[-2], Q[np.clip(k, 0, n - 1)]))
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    P = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    T = .5 * (c - a + 2 * t * (2 * a - 5 * b + 4 * c - d) + 3 * t * t * (3 * (b - c) + d - a))
    return P, nrm(T)


def resample(Q, n):
    """จุดห่างเท่ากันตามความยาว"""
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, s[-1], n), s, Q[:, i]) for i in range(3)], 1)


def fall(p, t, goal, off, L, ds=9., turn=.20):
    """ปล่อยให้ผมห้อยจากหัว ไหลไปตามผิวเสื้อโดยไม่จม   p, t (m,3) จุดกับทิศเริ่ม  goal(p) ทิศที่อยากไป  off ห่างผิวเท่าไร  L ความยาว -> [เส้น]"""
    m, out = len(p), [p]
    for i in range(int(max(L) / ds)):
        t = nrm(t + turn * (nrm(goal(p)) - t))
        q = p + t * ds
        for _ in range(5):
            d = body(q)
            k = np.clip(off - d, 0, 12)
            if not (k > .05).any():
                break
            q = q + grad(body, q, 2.) * k[:, None]
            q = p + nrm(q - p) * ds
        t = nrm(q - p)
        p = q
        out.append(p)
    A = np.stack(out, 1)
    return [A[j, :max(3, int(L[j] / ds) + 1)] for j in range(m)]


class Mane:
    def __init__(self, seed=4):
        self.rng = np.random.default_rng(seed)
        self.G, self.parts, self.last = [], [], 0

    # ------------------------------ เส้นนำ
    def guide(self, kind, P, U, k, off, c=-1):
        """P (n,3), U ทิศออกนอก (n,3), k = จำนวนจุดโคนที่ติดหัวแน่น, off = ห่างผิวตัวเท่าไร (มม.), c = เลขช่อ (ปอยช่อเดียวกันไปด้วยกัน)"""
        self.G.append(dict(kind=kind, P=np.asarray(P, float), U=nrm(np.asarray(U, float)), k=k, off=float(off), c=int(c)))
        return len(self.G) - 1

    def export(self, pts, dirs):
        """เส้นนำสำหรับเกม: t ชนิด, c เลขช่อ, k จุดที่ติดหัว, o ห่างผิวตัว (ม.), p จุด, u ทิศออกนอก"""
        return [dict(t=g['kind'], c=g['c'], k=g['k'], o=round(g['off'] * .001 * HS, 4), p=pts(g['P']), u=dirs(g['U'])) for g in self.G]

    def longs(self, kind, spec, goal, ph0=(30, 45, 60, 76), step=36., locks=None):
        """ปอยยาวหลายเส้นพร้อมกัน  spec แถวละ (th, ph ที่ปล่อยจากหัว, ยกจากโดม, ห่างเสื้อ, z ปลาย, เลขช่อ)  locks = {เลขช่อ: ลอน} ดู wave()"""
        S = np.array(spec, float)
        th, pe, add, off, ze, cl = S.T
        e0, e1 = dome(th, pe - 1.5, add), dome(th, pe, add)
        L = np.maximum(60, (e1[:, 2] - ze) * 1.03)
        F = fall(e1, nrm(e1 - e0), lambda p: goal(p, th), off, L)
        num = {c: max(4, int(round(L[cl == c].mean() / step)) + 1) for c in set(cl)}
        F = [resample(f, num[c]) for f, c in zip(F, cl)]
        ids = []
        for j in range(len(F)):
            if locks:
                q = locks[int(cl[j])]
                s = np.linspace(0, 1, len(F[j]))
                mean = np.mean([f for f, c in zip(F, cl) if c == cl[j]], 0)
                f = F[j] + (mean - F[j]) * (q.get('join', .5) * ramp(.40, 1, s) ** 1.2)[:, None]          # ปลายของช่อเดียวกันลู่เข้าหากันเป็นปลายเรียวใหญ่
                f = self.wave(f, off[j], **q)
            else:
                f = F[j]
            root = dome(np.full(len(ph0), th[j]), np.array(ph0, float), add[j] - np.array([8.2, 6.0, 5.0, 3.6])[:len(ph0)] + self.rng.uniform(-1.8, 1.0))          # ผิวปอยค่อย ๆ โผล่จากโดม สูงต่ำไม่เท่ากัน ไม่เห็นเป็นแนว
            P = np.r_[root, f]
            U = np.r_[dnorm(root), self.out(f)]
            for _ in range(2):
                U[1:-1] = nrm(U[:-2] + 2 * U[1:-1] + U[2:])
            ids.append(self.guide(kind, P, U, len(ph0) + 1, off[j], cl[j]))
        return ids

    def wave(self, f, off, ph=0., lam=250., a=12., flick=0., lift=6., out=5., join=.5, jit=.35):
        """ลอนอ่อน ๆ ของช่อ: ph จังหวะลอน lam ความยาวลอน a แรงลอนด้านข้าง (มม.) flick ปลายปัดไปข้างไหน lift ปลายงอนออก out ลอนด้านออกนอก  แล้วดันไม่ให้จมตัว"""
        r, n = self.rng, len(f)
        s = np.linspace(0, 1, n)
        L = np.linalg.norm(np.diff(f, axis=0), axis=1).sum()
        U = self.out(f)
        S = nrm(np.cross(nrm(np.gradient(f, axis=0)), U))
        ph = ph + r.uniform(-jit, jit)
        x = 2 * np.pi * s * L / lam + ph
        d = ramp(.24, .80, s) * a * r.uniform(.85, 1.15) * (np.sin(x) - .3 * np.sin(ph)) + ramp(.55, 1, s) ** 1.5 * (flick + r.uniform(-7, 7))
        e = ramp(.32, .88, s) * out * (.4 + np.sin(x * 1.1 + 1.4)) + ramp(.60, 1, s) ** 1.5 * (lift + r.uniform(-4, 4))
        f = f + S * d[:, None] + U * e[:, None]
        for _ in range(4):
            g = np.clip(off - body(f), 0, 12)
            g[0] = 0
            f = f + grad(body, f, 2.) * g[:, None]
        return f

    @staticmethod
    def out(p):
        """ทิศที่ปอยหันออก: เหนือบ่า = ออกจากแกนคอ, แนบตัว = ตามผิวเสื้อ"""
        r = nrm(p * V(1, 1, 0) - V(0, 14, 0))
        n = nrm(grad(body, p, 6.) * V(1, 1, .3))
        k = (1 - ramp(16, 46, body(p)))[:, None]
        return nrm(r * (1 - k) + n * k)

    def code(self):
        self.last = (self.last + int(self.rng.integers(1, len(CODES) - 1))) % len(CODES)
        return CODES[self.last]

    # ------------------------------ เนื้อผม
    def strand(self, g, w, h, v0=0., v1=1., lat=0., up=0., n=34, k=10, prof=None, line=.9, ao=1., blend=(.16, .42), code=None, bow=1.):
        """ปอยหนึ่งช่อบนเส้นนำ g: w/h กว้าง-หนา (มม.)  lat เยื้องข้าง, up ยกออก (มม. หรือฟังก์ชันของระยะตามปอย 0-1)  prof ความกว้างตามยาว [(ระยะ, สัดส่วน)]"""
        G = self.G[g]
        s = np.linspace(0, 1, n)
        v = v0 + (v1 - v0) * s
        C, T = curve(G['P'], v)
        U = np.stack([np.interp(v * (len(G['P']) - 1), np.arange(len(G['P'])), G['U'][:, i]) for i in range(3)], 1)
        S = nrm(np.cross(T, U))
        U = nrm(np.cross(S, T))
        f = lambda q: np.broadcast_to(q(s) if callable(q) else q, (n,)).astype(float)
        C = C + S * f(lat)[:, None] + U * f(up)[:, None]
        pr = np.array(prof or [(0, .55), (.12, .86), (.28, 1), (.55, .98), (.74, .72), (.90, .36), (1, .02)], float)
        W = w * PchipInterpolator(pr[:, 0], pr[:, 1])(s)
        Hh = h * (.15 + .85 * ramp(0, .30, v)) * PchipInterpolator([0, .2, .6, .9, 1], [.8, 1, .9, .45, .06])(s)
        th = np.arange(k) / k * 2 * np.pi
        cs, sn = np.cos(th), np.sin(th)
        X = np.sign(cs) * np.abs(cs) ** .85
        Y = np.where(sn > 0, sn, sn * .45)
        R = np.interp(C[:, 2], [-400, -230, -120, 0, 60], [260, 210, 130, 98, 98]) / bow          # ผิวปอยโค้งรับหัวกับหลัง
        half = X[None] * W[:, None] / 2
        P = C[:, None] + S[:, None] * half[..., None] + U[:, None] * (Y[None] * Hh[:, None] - half ** 2 / (2 * R[:, None]))[..., None]
        tilt = .25 + .55 * ramp(*blend, v)[:, None]                         # โคนกลืนกับโดม ปลายเป็นช่อชัด
        N = nrm(S[:, None] * (X[None] * tilt + half / R[:, None])[..., None] + U[:, None] * (np.sign(Y) * np.maximum(np.abs(Y), .30))[None, :, None])
        F = []
        for i in range(n - 1):
            for j in range(k):
                a, b = i * k + j, i * k + (j + 1) % k
                F += [(a, b, b + k), (a, b + k, a + k)]
        F += [(0, j + 1, j) for j in range(1, k - 1)] + [((n - 1) * k, (n - 1) * k + j, (n - 1) * k + j + 1) for j in range(1, k - 1)]
        F = np.array(F)
        P, N = P.reshape(-1, 3), N.reshape(-1, 3)
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (fn * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        vv, ss, m = np.repeat(v, k), np.repeat(s, k), n * k
        cc = np.array(code if code is not None else self.code())
        b = ramp(*blend, vv)[:, None]
        R_ = np.c_[.5 * (1 - b) + cc * b, np.repeat(W, k) / 64, line * np.clip(b[:, 0] * 1.15, .06, 1) * (1 - .55 * ramp(.82, 1., ss))]
        A = np.c_[np.full(m, self.rng.random()), np.full(m, ao), np.zeros(m), np.full(m, min(.99, w / 64))]
        self.parts.append(dict(P=P, N=N, F=F, uv=np.c_[np.tile((X + 1) / 2, n), vv], R=R_, A=A, H=np.c_[np.full(m, g), np.full(m, g), np.zeros(m), vv]))

    def cap(self, na=108, nr=30):
        """โดมผมเรียบคลุมหัว เส้นผมแผ่จากขวัญ"""
        th = np.linspace(-180, 180, na + 1)
        a = np.abs(th)
        end = np.interp(a, [0, 38, 48, 75, 100, 130, 180], [66, 68, 92, 100, 104, 108, 110])
        r = np.linspace(0, 1, nr) ** .9
        ph = r[None] * end[:, None]
        Th = np.repeat(th[:, None], nr, 1)
        P = dome(Th, np.maximum(ph, .2), -3. * ramp(.70, 1, r)[None]).reshape(-1, 3)
        N = dnorm(P)
        F = np.array([x for i in range(na) for j in range(nr - 1) for p, q in ((i * nr + j, (i + 1) * nr + j),) for x in ((p, p + 1, q + 1), (p, q + 1, q))])
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (fn * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        m = len(P)
        swirl = Th.ravel() + 26 * (1 - ramp(0, 46, ph.ravel()))
        self.parts.append(dict(P=P, N=N, F=F, uv=np.c_[swirl / 360 + .5, ph.ravel() / 116], R=np.tile([.5, .5, 1, .85], (m, 1)), A=np.tile([0, 1, 0, 1.], (m, 1)), H=np.tile([-1, -1, 0, 0.], (m, 1))))


# ------------------------------------------------ หน้าม้า: ผืนเดียวจากขวัญ  ช่วงกลางตัดเกือบตรงเหนือตา มีร่องแคบสูงสองร่อง พ้นร่องไปเป็นช่อเรียวไล่ลงข้างแก้ม (x มม. ที่หน้าผาก, z ปลายผม)
CUT = [(-74, -34), (-69, -18), (-64, 0), (-58, 11), (-52, 17), (-45, 20), (-38, 22), (-34.4, 23), (-32.8, 27), (-27.8, 60), (-22.4, 25), (-20.6, 20.6), (-15.4, 20.6), (-14.4, 26), (-13.3, 21.6), (-6, 19.8), (0, 20.6), (4.4, 20.2), (5.5, 28), (6.7, 21.6),
       (13, 19.6), (18.6, 20.4), (20.4, 24), (25.0, 66), (30.2, 28), (32, 24), (38, 22), (45, 20), (52, 17), (58, 11), (64, 0), (69, -18), (74, -34)]
# ช่อหน้าม้า: (x กลางช่อ, z ปลาย, กว้าง, ปลายเยื้องไปทางไหน มม., ปลาย 0 แหลม - 1 ตัดตรง)
TUFT = [(-68.5, -40, 10, -2, 0), (-62.5, -19, 11, -3, 0), (-55.5, -2, 13, -4, 0), (-47.5, 6, 13, -4.5, 0), (-41.5, 11, 13, -4, 0), (-36.4, 14.5, 9, -3.2, 0), (-16.6, 19.2, 12, -.8, .8), (-8.2, 18.4, 11, .8, .8), (.4, 19.6, 12, -1, .9),
        (8.6, 18.8, 10, 1, .9), (14.6, 19.8, 12, .6, .7), (35.0, 15.5, 9, 3.2, 0), (40.6, 9.5, 14, 4.5, 0), (46.8, 8, 11, 4, 0), (54.5, -2.5, 14, 4, 0), (62.5, -17, 11, 3, 0), (68.5, -38, 10, 2, 0)]


class Fringe:
    TH = np.linspace(-50, 50, 11)              # เส้นนำของหน้าม้า
    PH = np.array([34, 50, 66, 80, 93, 105, 117.])

    def __init__(self, M):
        self.M = M
        self.ids = []
        for th in self.TH:
            P = dome(np.full(7, th), self.PH, self.add(self.PH))
            self.ids.append(M.guide('fringe', P, dnorm(P), 4, 5., 0))

    @staticmethod
    def add(ph):
        """ผืนหน้าม้ามุดอยู่ใต้โดมตรงโคน แล้วลอยขึ้นมาทับ ปลายงุ้มเข้าหาหน้าผาก"""
        return PchipInterpolator([0, 34, 50, 66, 82, 95, 118, 180], [-5, -3.2, -.7, 1.6, 2.9, 1.8, -.5, -.5])(ph)

    def at(self, th, ph):
        P = dome(th, ph, self.add(ph))
        P[..., 1] += 6. * ramp(40, 50, np.abs(th)) * ramp(86, 112, ph)              # ปลายผมข้างขมับแนบเข้าหาแก้ม
        return P

    def cut_ph(self, th):
        """ph ที่ผืนถูกตัด ตาม CUT (ไล่ลงมาจนถึงความสูงที่กำหนด)"""
        ph = np.linspace(40, 122, 165)
        A, B = np.broadcast_arrays(np.asarray(th, float)[:, None], ph[None])
        P = self.at(A, B)
        c = np.array(CUT, float)
        want = np.interp(P[..., 0], c[:, 0], c[:, 1])
        d = P[..., 2] - want                       # > 0 = ยังอยู่เหนือรอยตัด
        i = np.argmax(d < 0, 1)
        i = np.where((d < 0).any(1), np.maximum(i, 1), len(ph) - 1)
        r = np.arange(len(A))
        a, b = d[r, i - 1], d[r, i]
        return ph[i - 1] + (ph[i] - ph[i - 1]) * np.clip(a / np.where(np.abs(a - b) < 1e-6, 1, a - b), 0, 1)

    def H(self, th, ph):
        x = np.clip((np.asarray(th, float) - self.TH[0]) / (self.TH[1] - self.TH[0]), 0, len(self.TH) - 1.0001)
        i = x.astype(int)
        v = np.interp(ph, self.PH, np.arange(7) / 6)
        ids = np.array(self.ids)
        return np.c_[ids[i], ids[i + 1], x - i, v]

    def sheet(self, rows=26):
        c = np.array(CUT, float)
        # มุม th ของแต่ละจุดหักบนรอยตัด: ใส่คอลัมน์ถี่รอบ ๆ ให้ร่องคม
        g = np.linspace(-52, 52, 417)
        xg = self.at(g, np.full(len(g), 104.))[:, 0]
        tk = np.interp(c[:, 0], xg, g)
        th = np.unique(np.round(np.r_[np.linspace(-51, 51, 121), (tk[1:-1, None] + np.array([-.55, -.28, -.1, 0, .1, .28, .55])).ravel()], 3))
        th = th[(th >= -51) & (th <= 51)]
        th = th[np.r_[True, np.diff(th) > .05]]
        e = self.cut_ph(th)
        r = np.linspace(0, 1, rows) ** .95
        Ph = 34 + (e[:, None] - 34) * r[None]
        Th = np.repeat(th[:, None], rows, 1)
        P = self.at(Th, Ph).reshape(-1, 3)
        N = dnorm(P)
        na = len(th)
        F = np.array([x for i in range(na - 1) for j in range(rows - 1) for a, b in ((i * rows + j, (i + 1) * rows + j),) for x in ((a, a + 1, b + 1), (a, b + 1, b))])
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (fn * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        n = len(P)
        rr = np.tile(r, na)
        Q = P - N * (2.2 * (1 - rr ** 5))[:, None]
        uv = np.c_[Th.ravel() / 360 + .5, Ph.ravel() / 116]
        R = np.c_[np.full((n, 2), .5), np.ones(n), .9 * (1 - .35 * ramp(.88, 1, rr)) * (.05 + .95 * ramp(.20, .5, rr))]
        A = np.tile([0, 1, 0, 1.], (n, 1))
        Hh = self.H(Th.ravel(), Ph.ravel())
        B = A.copy()
        B[:, 1] = .55
        self.M.parts.append(dict(P=np.r_[P, Q], N=np.r_[N, -N], F=np.r_[F, F[:, ::-1] + n], uv=np.r_[uv, uv], R=np.r_[R, R], A=np.r_[A, B], H=np.r_[Hh, Hh]))

    def line(self, th, p0, p1, w0, bend=0., both=False, n=26):
        """เส้นผมหมึกบนหน้าม้า จากมุม p0 ไล่ขึ้นไป p1"""
        t = np.linspace(0, 1, n)
        A, B = th + bend * t ** 1.4, p0 + (p1 - p0) * t
        P = self.at(A, B)
        N = dnorm(P)
        P = P + N * .45
        X = nrm(np.cross(N, nrm(np.gradient(P, axis=0))))
        w = w0 * (1 - t) ** .8 * (np.clip(t / .22, .12, 1) if both else 1) + .10
        Q = np.r_[P - X * w[:, None] / 2, P + X * w[:, None] / 2]
        F = np.array([x for i in range(n - 1) for x in ((i, i + 1, i + 1 + n), (i, i + 1 + n, i + n))])
        fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
        if (fn * N[F[:, 0] % n]).sum() < 0:
            F = F[:, ::-1]
        m, h = 2 * n, self.H(A, B)
        self.M.parts.append(dict(P=Q, N=np.r_[N, N], F=F, uv=np.zeros((m, 2)), R=np.tile([.5, .5, 1, .85], (m, 1)), A=np.tile([0, 1, 1, 1.], (m, 1)), H=np.r_[h, h]))

    def clump(self, th, p0, p1, w, h, bend=0., blunt=0., n=20, k=8, line=.8):
        """ช่อปลายแหลมทับบนผืนหน้าม้า กว้าง w หนา h มม. จากมุม p0 ลงไป p1"""
        t = np.linspace(0, 1, n)
        ph = p0 + (p1 - p0) * t
        W = w * PchipInterpolator([0, .22, .56, .74, .88, 1], np.array([.04, .80, 1.08, .94, .52, .02]) * (1 - blunt) + np.array([.04, .80, 1.02, 1., .97, .80]) * blunt)(t)
        a = np.arange(k) / k * 2 * np.pi
        X, Y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .85, np.where(np.sin(a) > 0, np.sin(a), np.sin(a) * .45)
        mm = 1.78 * np.sin(np.radians(ph))                              # มม. ต่อองศา
        A = th + bend * t[:, None] ** 2.6 + X[None] * W[:, None] / 2 / mm[:, None]
        B = np.repeat(ph[:, None], k, 1)
        P = self.at(A, B)
        N0 = dnorm(P.reshape(-1, 3)).reshape(P.shape)
        S = nrm(np.cross(N0, V(0, 0, 1)))
        S = S * np.sign((S @ V(1, 0, 0)))[..., None]
        P = P + N0 * (np.interp(t, [0, .35, 1], [-1.0, 1.0, 1.2])[:, None] + Y[None] * (h * np.interp(t, [0, .3, .85, 1], [.1, 1, .7, .1]))[:, None])[..., None]
        N = nrm(N0 * (np.sign(Y) * np.maximum(np.abs(Y), .35))[None, :, None] + S * (X[None] * .5 * ramp(.1, .5, t)[:, None])[..., None])
        F = []
        for i in range(n - 1):
            for j in range(k):
                q, r = i * k + j, i * k + (j + 1) % k
                F += [(q, r, r + k), (q, r + k, q + k)]
        F += [((n - 1) * k, (n - 1) * k + j, (n - 1) * k + j + 1) for j in range(1, k - 1)]
        F = np.array(F)
        P, N = P.reshape(-1, 3), N.reshape(-1, 3)
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if (fn * N[F[:, 0]]).sum() < 0:
            F = F[:, ::-1]
        m, tt = n * k, np.repeat(t, k)
        b = ramp(.15, .55, tt)[:, None]
        self.M.parts.append(dict(P=P, N=N, F=F, uv=np.c_[np.tile((X + 1) / 2, n), B.ravel() / 116], R=np.c_[.5 * (1 - b) + np.array(self.M.code()) * b, np.repeat(W, k) / 64, line * np.clip(b[:, 0] * 1.1, .05, 1) * (1 - .45 * ramp(.85, 1, tt))],
                                 A=np.c_[np.full(m, .3 + .7 * self.M.rng.random()), np.ones(m), np.zeros(m), np.full(m, w / 64)], H=self.H(A.ravel(), B.ravel())))

    def th_of(self, x):
        g = np.linspace(-52, 52, 417)
        return float(np.interp(x, self.at(g, np.full(len(g), 104.))[:, 0], g))


TAPER = [(0, .30), (.12, .72), (.28, 1), (.50, 1.), (.68, .84), (.83, .52), (.94, .20), (1, .015)]      # ปอยเรียวยาวเหมือนรอยพู่กัน


def mane(seed=4):
    M = Mane(seed)
    r = M.rng
    j = lambda a: float(r.uniform(-a, a))
    M.cap()
    F = Fringe(M)
    F.sheet()
    for x, z, w, d, blunt in TUFT:
        t = F.th_of(x)
        g = np.linspace(60, 118, 117)
        e = float(np.interp(-z, -F.at(np.full(117, t), g)[:, 2], g))         # มุมที่ปลายช่ออยู่สูง z
        k = d / 1.72
        F.clump(t - k * .35, 50 + j(12), e, w * 1.12 + j(.6), 3.2 + j(.5), k, blunt)

    # ---------- ผมหลังกับข้าง  ทิศที่ปอยอยากไป: หน้าหูไปข้างหน้าบ่า หลังหูไปข้างหลัง
    def goal(p, th):
        s, a, z = np.sign(th), np.abs(th), p[:, 2]
        up = ramp(-190, -120, z)                                   # 1 = ยังไม่พ้นบ่า
        down = .10 + .90 * ramp(10, -110, z)
        gx = s * np.interp(a, [74, 100, 130, 180], [.08, .10, .05, 0]) * up * down          # ใต้โดมห้อยตรงก่อน แล้วค่อยผายพาดบ่า
        gy = np.interp(a, [74, 100, 130, 180], [.40, .22, .03, -.08]) * up * down
        return np.c_[gx, gy, np.full(len(p), -1.)]
    pe = lambda a: level(a, float(np.interp(a, [40, 60, 90, 130, 180], [34, 28, 22, 16, 12])))
    # ช่อใหญ่: (มุมของปอยในช่อ, z ปลาย, จังหวะลอน, ปลายปัด, ปลายงอน)  ปอยในช่อเดียวกันลู่เข้าหากันเป็นปลายเรียวปลายเดียว ลอนของช่อข้างกันไม่ตรงกัน ปลายจึงแยกเป็นช่อมีช่องไฟ
    A, B, I, K, mid_of = [], [], [], {}, []
    n = 0
    for s in (1, -1):
        for az, z, ph, fl, up in (((75, 86), -352, .3, 16, 16), ((97, 107, 117), -404, 2.3, 24, 14), ((128, 138), -436, 4.1, -16, 10), ((148, 158, 168), -414, .9, 18, 8)):
            K[n] = dict(ph=ph + (1.1 if s < 0 else 0) + j(.3), lam=250 + j(25), a=14 + j(2), flick=s * -fl * (1 if s > 0 else .7) + j(5), lift=up + j(4), out=5.5, join=.80, jit=.12)
            for q, a in enumerate(az):
                A.append((s * a + j(1.5), pe(a) + j(2), 4.6 + j(.9), 17 + j(2), z + j(14), n, s * (-1 if q == 0 else 1 if q == len(az) - 1 else 0)))
            mid_of.append((s * np.mean(az), n, z))
            n += 1
    K[n] = dict(ph=3.1, lam=255, a=13, flick=-17, lift=9, out=5., join=0)
    A.append((180, pe(180), 6, 17, -446, n, 1))
    mid_of.append((180, n, -446))
    for a in (72, 82, 93, 104, 115, 126, 137, 148, 159, 170, 180):
        for s in ((1, -1) if a < 180 else (1,)):
            _, c, z = min(mid_of, key=lambda q: abs((q[0] - s * a + 180) % 360 - 180))              # ชั้นล่างไปกับช่อบน ปลายสั้นกว่าจึงไม่โผล่เป็นหนาม
            B.append((s * a + j(2), pe(a) + 2, -1.0, 9 + j(1), z + 62 + j(12), c))
    for a in (88, 108, 128, 150, 172):
        for s in (1, -1):
            I.append((s * a, pe(a) + 5, -9., 4., -250 + j(30), 900))
    ids = M.longs('back', [q[:6] for q in A], goal, locks=K)
    mid = M.longs('mid', B, goal, locks=K)
    inn = M.longs('in', I, goal, ph0=(78, 92))
    for g in inn:
        M.strand(g, 54 + j(4), 5, n=24, k=8, ao=.45, line=.5, up=-1, blend=(.1, .3))

    def fork(g, w, h, up, v0, v1, q, turn, n=30, k=7, ao=1.):
        """ปอยรองบนปอยหลัก: เริ่มซ้อนอยู่ข้างบนที่ระยะเยื้อง q แล้วค่อย ๆ เบนไปอีก turn มม. ที่ปลาย (turn = -q กลับเข้าปลายปอยหลัก)"""
        M.strand(g, w, h, v0=v0, v1=v1, lat=lambda s: q * (.55 + .45 * s) + turn * s ** 2.2, up=up, n=n, k=k, ao=ao, prof=TAPER)

    def wisp(g, w, side, v0, up=2.):
        """เส้นผมเดี่ยวที่แยกจากปอยนิดเดียวแล้วกลับเข้าหาปลาย เห็นช่องแสงบาง ๆ ริมขอบแบบรูปวาด"""
        a, b = v0 + .10 * r.random(), 6 + 5 * r.random()
        M.strand(g, 2.8 + j(.5), 1.5, v0=a, v1=.995, lat=lambda s: side * (w * (.34 - .26 * s * s) + b * np.sin(np.pi * np.clip(s, 0, 1)) ** 1.3), up=up, n=30, k=4, line=.5, prof=[(0, .3), (.2, .95), (.6, 1), (.85, .65), (1, .10)], blend=(.0, .1))

    for g in mid:
        M.strand(g, 42 + j(4), 6, v1=.98, n=32, k=10, ao=.72, line=.8, prof=TAPER)
    for i, g in enumerate(ids):
        w, e = 47 + j(4), A[i][6]
        s = e or (1 if i % 2 else -1)
        M.strand(g, w, 7.5, v1=.985, n=40, k=12, prof=TAPER)
        fork(g, w * (.46 + j(.05)), 4.8, 2.6 + j(.5), .20 + j(.08), .965 + j(.02), -s * w * .20, s * w * .20)          # เส้นบนตัวปอย ปลายรวมกับปลายปอย
        if e:
            fork(g, w * (.40 + j(.05)), 4.4, 2.0 + j(.5), .34 + j(.08), .885 + j(.045), s * w * .24, s * (13 + j(5)), n=28, k=6)          # แฉกข้างช่อ
        else:
            fork(g, w * (.34 + j(.04)), 4.2, 2.3 + j(.5), .30 + j(.08), .93 + j(.03), s * w * .26, -s * w * .22, n=26, k=6)
        if i % 4 == 0:
            wisp(g, w, s, .34)

    # ---------- ปอยข้างแก้ม
    def goalf(p, th):
        s, a, z = np.sign(th), np.abs(th), p[:, 2]
        up = ramp(-200, -130, z)
        hug = ramp(-34, -8, z)                                     # จากขมับถึงแก้ม: เบนไปข้างหลังแนบแก้ม มองจากข้างจึงเห็นตากับแก้ม แล้วค่อยห้อยไปหน้าบ่า
        gy = hug * np.interp(a, [44, 58, 66], [.84, .70, .46]) - (1 - hug) * (.20 * up + .02)
        return np.c_[s * (np.interp(a, [50, 66], [.015, .05]) - .07 * (1 - up)), gy, np.full(len(p), -1.)]
    C, KC = [], {}
    for i, (az, z, o, ph, fl, up, join) in enumerate((((44.5,), -246, 7., 2.6, 9, 3, 0), ((50.5, 58.), -352, 9.5, .6, -15, 7, .78), ((66,), -262, 12., 3.6, 12, 8, 0))):
        for s in (1, -1):
            KC[i * 2 + (s < 0) + 40] = dict(ph=ph + (.8 if s < 0 else 0) + j(.3), lam=235 + j(20), a=(11 if i else 7) + j(1.5), flick=s * fl + j(4), lift=up, out=3.5, join=join, jit=.12)
            for a in az:
                C.append((s * a + j(1.), pe(a) + j(1), 4.5 + (a > 50) * .8, o, z + j(18), i * 2 + (s < 0) + 40))
    W = {44: 21, 50: 31, 58: 34, 66: 34}
    for i, g in enumerate(M.longs('side', C, goalf, locks=KC)):
        w = W[min(W, key=lambda q: abs(q - abs(C[i][0])))]
        s = (-1 if C[i][0] < 0 else 1) * (-1 if abs(C[i][0]) < 54 else 1)             # แฉกออกด้านนอกของช่อ
        M.strand(g, w, 6.4, v1=.985, n=38, k=12, prof=TAPER)
        fork(g, w * .46, 4.4, 2.3, .22 + j(.06), .965 + j(.02), -s * w * .20, s * w * .20)
        fork(g, w * .38, 4., 2.0, .36 + j(.06), .885 + j(.04), s * w * .24, s * (10 + j(4)), n=26, k=6)
        if i in (0, 1, 3, 4):
            wisp(g, w, s, .32)

    # ---------- เส้นผมบางริมขอบ: แยกจากก้อนผมแถวหู โค้งห่างออกไปนิดเดียว แล้วปลายม้วนกลับ
    def goalt(p, th):
        s, a, z = np.sign(th), np.abs(th), p[:, 2]
        k = ramp(-300, -60, z)
        gx = s * np.interp(a, [50, 80, 110, 180], [.04, .09, .08, .01]) * (1.7 * k - .7)
        gy = np.interp(a, [50, 70, 84, 110, 180], [-.10, -.08, .24, .16, -.02]) * (1.5 * k - .5)
        return np.c_[gx, gy, np.full(len(p), -1.)]
    T, KT = [], {}
    for i, (a, z) in enumerate(((62, -300), (94, -375), (118, -345))):
        for s in (1, -1):
            KT[60 + i * 2 + (s < 0)] = dict(ph=j(3), lam=270 + j(30), a=8 + j(2), flick=j(16), lift=-4 + j(6), out=3.5, join=0)
            T.append((s * a + j(4), pe(a) - 6 + j(5), 6.8 + j(.8), 18.5 + j(1.5), z + j(30), 60 + i * 2 + (s < 0)))
    for g in M.longs('thin', T, goalt, locks=KT):
        M.strand(g, 3.0 + j(.5), 1.6, v0=.22, n=36, k=4, line=.5, prof=[(0, .2), (.2, .9), (.6, 1), (.85, .65), (1, .08)], blend=(.0, .1))
    return M


def merge_mane(M):
    b, F = 0, []
    for q in M.parts:
        F.append(q['F'] + b)
        b += len(q['P'])
    c = lambda k: np.concatenate([q[k] for q in M.parts])
    return dict(P=c('P'), N=c('N'), F=np.concatenate(F), uv=c('uv'), R=c('R'), A=c('A'), H=c('H'), W={'head': np.ones(b)})


if __name__ == '__main__':
    import time
    t = time.time()
    M = mane()
    q = merge_mane(M)
    print(len(M.G), 'เส้นนำ', sum(len(g['P']) for g in M.G), 'จุด', len(q['P']), 'จุดเมช', len(q['F']), 'สามเหลี่ยม', round(time.time() - t, 1), 's')
    for g in M.G:
        d = body(g['P'][g['k']:])
        print(g['kind'], len(g['P']), g['k'], np.round(g['P'][-1]).astype(int), 'ใกล้ผิวสุด', round(float(d.min()), 1), 'off', round(g['off'], 1))
