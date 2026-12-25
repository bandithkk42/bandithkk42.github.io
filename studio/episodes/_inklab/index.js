// ห้องทดลองท่าจับ/มุมกล้องของลายเส้นอนิเมะ (ใช้ตอนพัฒนาเท่านั้น)
import * as U from '../../js/engine/util.js';
import * as A from '../../js/acting.js';
import { IK } from '../../js/ink/sets.js';
const { seg, lerp, E } = U, TOP = IK.TOP, B = TOP + .024;
const girl = (S, o = {}) => { const h = S.char('girl').at(o.x ?? 0, 0, o.z ?? 0, o.ry ?? 0).body({ spine: [.06, 0, 0], chest: [.05, 0, 0] }); h.lookAt(o.look ?? [0, TOP, .45], .8).face(o.face ?? 'focus'); return h; };
const LAB = {
  slice(S, t) {
    const h = girl(S), [up] = A.chop(t, .5), x = .0; S.prop('board').at(0, TOP, .46);
    S.prop('mushroom').at(.03, B, .46); for (let i = 0; i < 5; i++) S.prop('mushroom_slice', 'ms' + i).at(-.045 - i * .018, B + .003, .46 + (i % 2) * .006).rot(-Math.PI / 2 + .25, .2 * i, 0);
    const kn = A.aimTool(S.prop('knife'), [x, B + .012 + .04 * up, .53], [-.10, .10 + .20 * up, -1], .205); S.grab(h, 'R', kn, 'knife');
    h.hand('L', { p: [.075, B + .040, .435], f: h.dir(-.75, -.45, .55), d: h.dir(-.35, -.85, -.10), pose: 'claw', anchor: 'palm' });
  },
};
const cams = [[0, (S, t) => S.fpv(S.chars.girl, [0, TOP + .02, .50], 50)]];
export default { id: '_inklab', style: 'ink', title: 'ห้องทดลอง', bpm: 120, music: null, load: { sets: ['kitchen'], chars: { girl: 'girl' }, models: ['goods', 'props', 'wellington'] }, LAB, scenes: Object.keys(LAB).map(k => ({ id: k, name: k, dur: 4, set: 'kitchen', act: LAB[k], cams })) };
