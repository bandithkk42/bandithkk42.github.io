// ห้องทดลองท่าจับ/มุมกล้องของลายเส้นอนิเมะ (ใช้ตอนพัฒนาเท่านั้น)
import * as U from '../../js/engine/util.js';
import * as A from '../../js/acting.js';
import { IK } from '../../js/ink/sets.js';
const { seg, lerp, E } = U, TOP = IK.TOP, B = TOP + .024;
const girl = (S, o = {}) => { const h = S.char('girl').at(o.x ?? 0, 0, o.z ?? 0, o.ry ?? 0).body({ spine: [.06, 0, 0], chest: [.05, 0, 0] }); h.lookAt(o.look ?? [0, TOP, .45], .8).face(o.face ?? 'focus'); return h; };
const LAB = {
  slice(S, t) {
    const h = girl(S, { look: [0, TOP, .47], face: 'calm' }), [up] = A.chop(t, .5), x = .005; S.prop('board').at(0, TOP, .47);
    // เห็ดบนเขียง: ตัวที่กำลังหั่น + แผ่นที่หั่นแล้ว + ตัวที่รอ
    S.prop('mushroom').at(.030, B + .020, .47).rot(0, 0, -Math.PI / 2).size(1.25);
    for (let i = 0; i < 6; i++) S.prop('mushroom_slice', 'ms' + i).at(-.030 - i * .0135, B + .024, .47 + (i % 2) * .004).rot(0, Math.PI / 2, -.18 - .10 * i + (i > 2 ? -.35 : 0)).size(1.25);
    [[.13, .39, .4], [.155, .45, 1.6], [.115, .555, 2.9], [.165, .53, .2], [.145, .50, 1.1]].forEach(([a, z, r], i) => S.prop('mushroom', 'mw' + i).at(a, B, z).rot(.1 * (i % 3), r, .12 * (i % 2)).size(1.1 + .1 * (i % 3)));
    const kn = A.aimTool(S.prop('knife'), [x, B + .006 + .045 * up, .60], [-.22, .16 + .20 * up, -1], .215, .02); S.grab(h, 'R', kn, 'knife');
    h.hand('L', { p: [.062, B + .052, .452], f: h.dir(-.80, -.42, .42), d: h.dir(-.42, -.90, -.05), pose: 'claw', anchor: 'palm' });
    },
};
const cams = [[0, (S, t) => S.fpv(S.chars.girl, [0, TOP + .02, .50], 50)]];
export default { id: '_inklab', style: 'ink', title: 'ห้องทดลอง', bpm: 120, music: null, load: { sets: ['kitchen'], chars: { girl: 'girl' }, models: ['goods', 'props', 'wellington'] }, LAB, scenes: Object.keys(LAB).map(k => ({ id: k, name: k, dur: 4, set: 'kitchen', act: LAB[k], cams })) };
