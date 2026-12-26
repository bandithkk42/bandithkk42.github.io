// ท่าทางสำเร็จรูปของตัวละครลายเส้น (สัดส่วนคนจริง หน่วยเมตร) ใช้ในโหมดเดินเล่นแทนท่าของตัวการ์ตูนหัวโต และหยิบไปใช้ในตอนใหม่ได้
// ทำให้มือดูปกติ: ศอกอยู่ต่ำ แขนล่างนำ มือต่อแนวแขน ข้อมือไม่หัก   t = วินาทีตั้งแต่เริ่มท่า, T = นาฬิกา, k = น้ำหนักท่า 0-1, beat = จังหวะเพลง
import { seg, E, clamp } from '../engine/util.js';
const PI = Math.PI, sin = Math.sin, cos = Math.cos;
/** สั่งมือโดยผสมจากท่าก่อนหน้า */
const go = (h, side, k, o) => { const was = h.snap(side); h.hand(side, o).ease(side, was, k); };
const both = (h, k, f) => { for (const q of ['L', 'R']) go(h, q, k, f(q === 'L' ? 1 : -1)); };

/** โบกมือ: ศอกนิ่ง แขนล่างแกว่ง ปลายนิ้วตามมาช้ากว่านิดหนึ่ง */
export function waveHand(h, side, T, k = 1, rate = 9) {
  const s = side === 'L' ? 1 : -1, a = .20 + .30 * k * sin(T * rate), b = .16 + .42 * k * sin(T * rate - .5), L = .228;
  return { p: h.local(s * (.232 + L * sin(a)), 1.062 + L * cos(a) * .985, .075 + L * .12), anchor: 'wrist', f: h.dir(s * sin(b), cos(b), .10), d: h.dir(-s * .10, 0, 1), pose: 'open', pole: h.dir(s * .8, -1, .05), elbow: 0 };
}
/** ไหว้: พนมมือ ปลายนิ้วถึงคาง ศอกต่ำข้างตัว  bow = ก้ม 0-1 */
export const wai = (h, m, bow = 0) => ({ p: h.local(m * .004, 1.255 - .02 * bow, .175), f: h.dir(-m * .02, 1, .16), d: h.dir(-m, 0, 0), pose: 'flat', anchor: [.075, -.0135, 0], pole: h.dir(m * .8, -1, -.1), elbow: 0 });

export const EMOTES = {
  wave: (S, h, t, T, k) => { h.face('happy').body({ head: [0, 0, .05 * k] }); go(h, 'R', k, waveHand(h, 'R', T)); },
  wai: (S, h, t, T, k) => { const b = E.io(seg(t, .4, .8)) * (1 - E.io(seg(t, 1.4, 1.8))); h.body({ spine: [.08 * b, 0, 0], chest: [.08 * b, 0, 0], neck: [.20 * b, 0, 0], head: [.20 * b, 0, 0] }).face(b > .5 ? 'joy' : 'smile'); both(h, k, m => wai(h, m, b)); },
  joy: (S, h, t, T, k) => { const u = (t / .5) % 1, j = 4 * u * (1 - u); h.p.y += .07 * j * k; h.face('laugh'); both(h, k, m => ({ p: h.local(m * .265, 1.405 + .055 * j, .13), f: h.dir(m * .06, 1, .06), d: h.dir(-m, 0, .12), pose: 'fist', pole: h.dir(m * 1, -.7, .15), elbow: 0 })); },
  dance: (S, h, t, T, k, beat) => { const w = sin(beat * PI), c = Math.abs(cos(beat * PI)); h.p.hy += -.018 * c * k; h.body({ hips: [0, .16 * w * k, .07 * w * k], chest: [0, -.16 * w * k, -.08 * w * k], head: [0, 0, .09 * w * k] }).face('joy'); both(h, k, m => ({ p: h.local(m * .155, 1.10 + .075 * w * m, .27), f: h.dir(-m * .35, .60, .75), d: h.dir(-m, -.15, -.25), pose: 'fist', pole: h.dir(m * .8, -1, -.3) })); },
  clap: (S, h, t, T, k, beat) => { const c = Math.abs(sin(beat * PI)) ** .6; h.face('joy').body({ hy: .008 * c * k }); both(h, k, m => ({ p: h.local(m * (.003 + .085 * c), 1.135, .285), f: m > 0 ? h.dir(-.25 * c, .52, .85) : h.dir(.25 * c, .74, .66), d: h.dir(-m, 0, 0), pose: ['flat', 'open', .4], anchor: [.075, -.0135, 0], pole: h.dir(m * .9, -1, -.25), elbow: 0 })); },
  love: (S, h, t, T, k) => { h.face('savor').body({ head: [-.03 * k, 0, .09 * sin(T * 3) * k], chest: [0, 0, .03 * sin(T * 3) * k] }); both(h, k, m => ({ p: h.onHead(m * .060, .004, .046), f: h.dir(m * .34, 1, -.22), d: h.dir(-m, .30, -.30), pose: ['flat', 'relax', .6], anchor: [.045, -.016, 0], pole: h.dir(m * .55, -1, .35), elbow: 0 })); },
  think: (S, h, t, T, k) => { h.face({ gy: .55, gx: -.35, s: .15, w: .8, by: 1.5 }).body({ head: [-.05 * k, -.10 * k, -.07 * k] }); go(h, 'L', k, { p: h.local(-.075, 1.015, .175), f: h.dir(-1, .06, .10), d: h.dir(0, .55, -1), pose: 'relax', anchor: 'palm', pole: h.dir(.9, -.8, -.1) }); go(h, 'R', k, { p: h.onHead(-.012, -.018, .094), f: h.dir(.42, .86, -.18), d: h.dir(.55, -.05, -1), pose: 'dab', anchor: 'nip', pole: h.dir(-.35, -1, .5), elbow: 0 }); },
  ok: (S, h, t, T, k) => { h.face(t > .5 && t < 1.6 ? { ...HAPPY, wk: -1 } : 'happy').body({ head: [0, 0, -.07 * k] }); go(h, 'R', k, { p: h.local(-.205, 1.20, .31), f: h.dir(.62, .10, .70), d: h.dir(.75, 0, -.66), pose: 'thumbup', pole: h.dir(-.8, -1, -.1) }); },
  point: (S, h, t, T, k) => { h.face('happy').body({ chest: [0, .10 * k, 0] }); go(h, 'R', k, { p: h.local(-.125, 1.245, .355), f: h.dir(.03, .06, 1), d: h.dir(.72, -.70, 0), pose: 'point', anchor: 'wrist', pole: h.dir(-.7, -1, 0) }); },
  sleepy: (S, h, t, T, k) => { const w = sin(T * 1.7); h.face({ b: 1, s: .2, w: .8, bl: .7 }).body({ head: [(.20 + .05 * w) * k, 0, .10 * k], neck: [(.14 + .03 * w) * k, 0, .04 * k], chest: [.05 * k, 0, 0] }); },
};
const HAPPY = { o: .5, s: 1, w: 1.2, bl: .95, by: 2 };
