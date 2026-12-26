"""วางของกองกันแบบมีน้ำหนักจริง (ฟิสิกส์ของ Blender) เรียกผ่าน tools/pile.mjs
รับไฟล์ JSON: {fixed:[ชิ้น], stages:[[ชิ้น,...],...], frames, friction}  ชิ้น = {key, tri (จุดสามเหลี่ยมหน่วยเมตร พิกัดเกม), p, q, s, hull, heavy}
คืน {key: [ชื่อพร็อพ, [x,y,z], [qx,qy,qz,qw], ขนาด]} พิกัดเกมเหมือนเดิม"""
import base64, json, sys, time
import numpy as np
from scipy.spatial import ConvexHull
import bpy, bmesh
from mathutils import Matrix, Quaternion, Vector

K = 14.                                              # ฟิสิกส์แม่นเมื่อของใหญ่ระดับเมตร จึงขยายก่อนแล้วย่อกลับ
B = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
qB = lambda q: Quaternion((q[3], q[0], -q[2], q[1]))
qG = lambda q: [q.x, q.z, -q.y, q.w]


def mesh(o, limit, fixed=False):
    """คืน (วัตถุ, จุดศูนย์กลางมวล, ใช้ซองนูนไหม)"""
    T = B(np.frombuffer(base64.b64decode(o['tri']), np.float32).reshape(-1, 3).astype(float) * np.array(o.get('s', [1, 1, 1]), float))
    a, b, c = T[0::3], T[1::3], T[2::3]
    n = np.cross(b - a, c - a)
    vol, ar = np.einsum('ij,ij->i', a, n), np.linalg.norm(n, axis=1)
    H = ConvexHull(T)
    hull = o.get('hull', None if not fixed else False)
    if hull is None:
        hull = abs(vol.sum()) / 6 > .70 * H.volume
    if hull:
        P = T[H.vertices]; at = {v: i for i, v in enumerate(H.vertices)}; F = [[at[i] for i in f] for f in H.simplices]
        for i, f in enumerate(F):
            if np.dot(np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]]), H.equations[i, :3]) < 0:
                f.reverse()
        x = P[np.array(F)]; m = np.einsum('ij,ij->i', x[:, 0], np.cross(x[:, 1], x[:, 2])); ctr = (m[:, None] * x.sum(1) / 4).sum(0) / m.sum()
    else:
        P, F, ctr = T, np.arange(len(T)).reshape(-1, 3).tolist(), (ar[:, None] * (a + b + c) / 3).sum(0) / ar.sum()
    if fixed:
        ctr = ctr * 0
    elif o.get('com'):                                # จุดศูนย์ถ่วงที่กำหนดเอง (พิกัดของโมเดล) เช่นของยาวที่โคนถูกของอื่นทับไว้
        ctr = B(np.array(o['com'], float)) * B(np.array(o.get('s', [1, 1, 1]), float)) * np.array([1, -1, 1])
    me = bpy.data.meshes.new(o['key']); me.from_pydata(((P - ctr) * K).tolist(), [], F)
    if not hull:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5 * K); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(o['key'], me); bpy.context.collection.objects.link(ob)
    if len(me.polygons) > limit:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = limit / len(me.polygons)
        dg = bpy.context.evaluated_depsgraph_get(); ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear()
    return ob, ctr, bool(hull)


def main(src, dst):
    J = json.load(open(src)); out = {}
    for name, D in J.items():
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
        bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.substeps_per_frame = D.get('sub', 24); w.solver_iterations = 40; t0 = time.time()
        sc.gravity = (0, 0, -9.81); sc.render.fps = 30; f0 = 1; res = {}
        add = lambda ob: (setattr(bpy.context.view_layer.objects, 'active', ob), ob.select_set(True), bpy.ops.rigidbody.object_add(), ob.select_set(False))
        ends = []; f = 1
        for S in D['stages']:
            f += D.get('frames', 90); ends.append(f)
        w.point_cache.frame_start = 1; w.point_cache.frame_end = f + 5; sc.frame_end = f + 5
        for o in D['fixed']:
            ob, *_ = mesh(o, 2500, True); add(ob); r = ob.rigid_body; r.type = 'PASSIVE'; r.collision_shape = 'MESH'; r.mesh_source = 'BASE'; r.friction = D.get('friction', .9); r.use_margin = True; r.collision_margin = .002 * K / 14
            ob.matrix_world = Matrix.LocRotScale(Vector(B(np.array(o['p'], float)) * K), qB(o['q']), None)
        L = []; start = 1
        for S, end in zip(D['stages'], ends):
            for o in S:
                ob, ctr, hull = mesh(o, 300); add(ob); r = ob.rigid_body; r.type = 'ACTIVE'
                r.collision_shape = 'CONVEX_HULL' if hull else 'MESH'; r.mesh_source = 'BASE'; r.mass = 1. * o.get('heavy', 1); r.friction = D.get('friction', .9); r.restitution = 0; r.linear_damping = .25; r.angular_damping = o.get('spin', .85); r.use_margin = True; r.collision_margin = .002 * K / 14
                q = qB(o['q']); p = Vector(B(np.array(o['p'], float)) * K) + q @ Vector(ctr * K); ob.matrix_world = Matrix.LocRotScale(p, q, None)
                # ก่อนถึงคิวตัวเอง: แขวนนิ่งไว้ที่เดิม แล้วค่อยปล่อย
                if start > 1:
                    r.kinematic = True; r.keyframe_insert('kinematic', frame=1); r.keyframe_insert('kinematic', frame=start - 1); r.kinematic = False; r.keyframe_insert('kinematic', frame=start)
                L.append((o, ob, ctr, end, hull))
            start = end + 1
        # ของที่วางเสร็จแล้วของรอบก่อน: ตรึงไว้ ของรอบใหม่จะไม่ดันให้ขยับ
        for i, end in enumerate(ends):
            while f0 <= end:
                sc.frame_set(f0); f0 += 1
            dg = bpy.context.evaluated_depsgraph_get()
            for o, ob, ctr, e, hull in L:
                if e != end: continue
                m = ob.evaluated_get(dg).matrix_world; q = m.to_quaternion(); p = m.to_translation() / K - q @ Vector(ctr)
                res[o['key']] = [o['name'], [round(x, 4) for x in (p.x, p.z, -p.y)], [round(x, 4) for x in qG(q)], o['size']]
                if D.get('hold', True) and i + 1 < len(ends):
                    ob.matrix_world = m; ob.rigid_body.kinematic = True; ob.rigid_body.keyframe_insert('kinematic', frame=end + 1)
        out[name] = res; print(name, f'{time.time() - t0:.1f} s', 'hull:', ' '.join(o['key'] for o, *_, h in L if h), '| mesh:', ' '.join(o['key'] for o, *_, h in L if not h), flush=True)
    json.dump(out, open(dst, 'w'))


main(sys.argv[1], sys.argv[2])
