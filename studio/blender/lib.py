"""ไลบรารีปั้นโมเดลด้วย Blender (bpy) ที่ทุกไฟล์ใน studio/blender ใช้ร่วมกัน

หน่วยเป็นเมตร, Z ชี้ขึ้น, ตัวละครหันหน้าไปทาง -Y  (พอ export เป็น glTF จะกลายเป็น Y ขึ้น หน้าหัน +Z)
"""
import math, os, random, shutil, subprocess
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, 'assets', 'models')
TEX = os.path.join(ROOT, 'assets', 'textures')
BLENDS = os.path.join(HERE, 'scenes')
for d in (MODELS, TEX, BLENDS):
    os.makedirs(d, exist_ok=True)


# ---------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def link(obj, parent=None):
    if obj.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def empty(name, loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = .03
    link(e, parent)
    e.location = loc
    e.rotation_euler = rot
    return e


# ---------------------------------------------------------------- materials
_MATS = {}


def srgb(c):
    """'#rrggbb' หรือ (r,g,b) 0-1 แบบ sRGB -> linear"""
    if isinstance(c, str):
        c = c.lstrip('#')
        c = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = np.asarray(c[:3], float)
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))


def mat(name, color='#ffffff', rough=.6, metal=0., emit=None, emit_strength=1., alpha=1.,
        tex=None, normal=None, normal_strength=1., rough_tex=None, coat=0., sheen=0.):
    if name in _MATS:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*srgb(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = .15
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    if tex is not None:
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = tex if not isinstance(tex, str) else bpy.data.images.load(tex, check_existing=True)
        nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
    if rough_tex is not None:
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = rough_tex
        n.image.colorspace_settings.name = 'Non-Color'
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(n.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
    if normal is not None:
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = normal
        n.image.colorspace_settings.name = 'Non-Color'
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = normal_strength
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    m.diffuse_color = (*srgb(color), 1)
    _MATS[name] = m
    return m


def np_image(name, arr, srgb_data=True, fmt='JPEG'):
    """arr (H,W,3|4) 0-1 แถวแรก = ด้านบนของภาพ  -> bpy image (pack ไว้ในไฟล์)"""
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=arr.shape[2] == 4)
    if not srgb_data:
        img.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :arr.shape[2]] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(px[::-1].ravel())
    img.file_format = fmt
    img.pack()
    return img


# ---------------------------------------------------------------- noise (numpy, tileable option)
def _hash(ix, iy, iz, seed):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    n = (n ^ (n >> 16)) & 0xffffffff
    return n / 4294967295.


def vnoise(p, seed=0, period=None):
    """value noise 3D เรียบ 0-1; p (...,3); period=(px,py,pz) ให้ต่อกันไร้รอย"""
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                j = i + np.array([dx, dy, dz])
                if period is not None:
                    j = j % np.array(period, np.int64)
                w = (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
                out = out + w * _hash(j[..., 0], j[..., 1], j[..., 2], seed)
    return out


def fbm(p, octaves=4, seed=0, period=None, gain=.5):
    p = np.asarray(p, float)
    a, s, t = 1., 0., 0.
    for o in range(octaves):
        per = None if period is None else tuple(int(k * 2 ** o) for k in period)
        s = s + a * vnoise(p * 2 ** o, seed + o * 17, per)
        t += a
        a *= gain
    return s / t


def grid_uv(w, h):
    """uv กลางพิกเซล แถวแรก=บน (v=1)"""
    u = (np.arange(w) + .5) / w
    v = 1 - (np.arange(h) + .5) / h
    return np.meshgrid(u, v)


def tile_p(U, V, ku, kv, z=0.):
    return np.stack([U * ku, V * kv, np.full_like(U, z)], -1)


def mix(a, b, t):
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    t = np.asarray(t, float)[..., None]
    return a * (1 - t) + b * t


def hexc(c):
    c = c.lstrip('#')
    return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def normal_from_height(h, strength=2.):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * .5 + .5


# ---------------------------------------------------------------- mesh from arrays
def mesh_obj(name, verts, faces, mats=None, uvs=None, midx=None, smooth=True, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    if uvs is not None:   # uv ต่อ loop ตามลำดับหน้า
        lay = me.uv_layers.new(name='UVMap')
        lay.data.foreach_set('uv', np.asarray(uvs, np.float32).ravel())
    if mats is not None:
        for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
            me.materials.append(m)
    if midx is not None:
        me.polygons.foreach_set('material_index', np.asarray(midx, np.int32))
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    me.update()
    me.validate()
    o = bpy.data.objects.new(name, me)
    link(o, parent)
    return o


def grid_mesh(name, P, mats=None, wrap_u=False, wrap_v=False, cap0=False, cap1=False, midx_fn=None, uv_scale=(1, 1), smooth=True, parent=None, flip=False):
    """P (nv, nu, 3) -> ผิวกริด; แถว = v, คอลัมน์ = u"""
    P = np.asarray(P, float)
    nv, nu = P.shape[:2]
    verts = P.reshape(-1, 3).tolist()
    faces, uvs, mi = [], [], []
    ru = nu if wrap_u else nu - 1
    rv = nv if wrap_v else nv - 1
    for j in range(rv):
        for i in range(ru):
            a = j * nu + i
            b = j * nu + (i + 1) % nu
            c = ((j + 1) % nv) * nu + (i + 1) % nu
            d = ((j + 1) % nv) * nu + i
            u0, u1 = i / ru * uv_scale[0], (i + 1) / ru * uv_scale[0]
            v0, v1 = j / rv * uv_scale[1], (j + 1) / rv * uv_scale[1]
            f = [a, b, c, d]
            uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            if flip:
                f, uv = f[::-1], uv[::-1]
            faces.append(f)
            uvs += uv
            mi.append(midx_fn(i, j) if midx_fn else 0)
    for cap, row in ((cap0, 0), (cap1, nv - 1)):
        if not cap:
            continue
        c = len(verts)
        verts.append(P[row].mean(0).tolist())
        for i in range(ru):
            a, b = row * nu + i, row * nu + (i + 1) % nu
            f = [c, b, a] if row == 0 else [c, a, b]
            if flip:
                f = f[::-1]
            faces.append(f)
            uvs += [(.5, .5)] * 3
            mi.append(midx_fn(i, min(row, rv - 1)) if midx_fn else 0)
    return mesh_obj(name, verts, faces, mats, uvs, mi, smooth, parent)


def catmull(pts, n, closed=False):
    """สปไลน์ผ่านทุกจุด -> n จุด"""
    pts = np.asarray(pts, float)
    m = len(pts)
    segs = m if closed else m - 1
    t = np.linspace(0, segs, n, endpoint=not closed)
    out = []
    for x in t:
        i = min(int(x), segs - 1)
        f = x - i
        if closed:
            p0, p1, p2, p3 = (pts[(i + k) % m] for k in (-1, 0, 1, 2))
        else:
            p1, p2 = pts[i], pts[i + 1]
            p0 = pts[i - 1] if i > 0 else 2 * p1 - p2
            p3 = pts[i + 2] if i + 2 < m else 2 * p2 - p1
        out.append(.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f ** 3))
    return np.array(out)


def lathe(name, profile, seg=40, mats=None, smooth_n=0, midx_fn=None, loc=(0, 0, 0), parent=None, uv_scale=(1, 1), axis='Z'):
    """profile [(r,z)...] จากล่างขึ้นบน (ปกติชี้ออก)"""
    pr = np.asarray(profile, float)
    if smooth_n:
        pr = catmull(pr, smooth_n)
        pr[:, 0] = np.maximum(pr[:, 0], 0)
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    P = np.stack([pr[:, :1] * np.cos(a), pr[:, :1] * np.sin(a), np.repeat(pr[:, 1:2], seg, 1)], -1)
    if axis == 'X':
        P = P[..., [2, 0, 1]]
    elif axis == 'Y':
        P = P[..., [1, 2, 0]]
    o = grid_mesh(name, P, mats, wrap_u=True, midx_fn=midx_fn, uv_scale=uv_scale, parent=parent)
    weld(o, 1e-5)
    o.location = loc
    return o


def frames_along(path):
    path = np.asarray(path, float)
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    n = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0])
    N = [np.cross(np.cross(T[0], n), T[0])]
    N[0] /= np.linalg.norm(N[0])
    for i in range(1, len(path)):
        v = N[-1] - T[i] * np.dot(N[-1], T[i])
        N.append(v / (np.linalg.norm(v) + 1e-12))
    N = np.array(N)
    return T, N, np.cross(T, N)


def tube(name, path, radii, seg=16, mats=None, caps=True, cap_n=5, midx_fn=None, flat=1., parent=None, uv_scale=(1, 1), smooth_n=0, normal0=None):
    """ท่อตามเส้นทาง รัศมีเปลี่ยนได้ ปลายมน; flat<1 = แบน"""
    path = np.asarray(path, float)
    radii = np.full(len(path), radii, float) if np.isscalar(radii) else np.asarray(radii, float)
    if smooth_n:
        q = catmull(np.concatenate([path, radii[:, None]], 1), smooth_n)
        path, radii = q[:, :3], np.maximum(q[:, 3], 1e-4)
    T, N, B = frames_along(path)
    if normal0 is not None:
        n0 = np.asarray(normal0, float)
        N = n0 - T * ((T * n0).sum(1) if n0.ndim == 2 else T @ n0)[:, None]
        N /= np.linalg.norm(N, axis=1, keepdims=True)
        B = np.cross(T, N)
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    rings = []

    def ring(c, r, n, b):
        return c + r * (np.cos(a)[:, None] * b + np.sin(a)[:, None] * n * flat)
    if caps:
        for k in range(cap_n):
            th = math.pi / 2 * (1 - k / cap_n)
            rings.append(ring(path[0] - T[0] * radii[0] * math.sin(th), radii[0] * math.cos(th) + 1e-5, N[0], B[0]))
    for i in range(len(path)):
        rings.append(ring(path[i], radii[i], N[i], B[i]))
    if caps:
        for k in range(1, cap_n + 1):
            th = math.pi / 2 * k / cap_n
            rings.append(ring(path[-1] + T[-1] * radii[-1] * math.sin(th), radii[-1] * math.cos(th) + 1e-5, N[-1], B[-1]))
    o = grid_mesh(name, np.array(rings), mats, wrap_u=True, midx_fn=midx_fn, parent=parent, uv_scale=uv_scale)
    weld(o, 5e-5)
    return o


def capsule(name, p0, p1, r0, r1=None, seg=16, mats=None, n=6, parent=None, flat=1.):
    r1 = r0 if r1 is None else r1
    t = np.linspace(0, 1, n)[:, None]
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    return tube(name, p0 * (1 - t) + p1 * t, r0 + (r1 - r0) * t[:, 0], seg, mats, parent=parent, flat=flat)


def ball(name, r, loc=(0, 0, 0), scale=(1, 1, 1), seg=32, mats=None, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(seg // 2, 6), radius=r, calc_uvs=True)
    return bm_obj(name, bm, mats, loc, scale, rot, parent)


def ico(name, r, loc=(0, 0, 0), scale=(1, 1, 1), sub=3, mats=None, parent=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, calc_uvs=True)
    return bm_obj(name, bm, mats, loc, scale, rot, parent)


def rbox(name, size, bevel=.01, seg=3, loc=(0, 0, 0), rot=(0, 0, 0), mats=None, parent=None, smooth=True, uv='box', uvs=1.):
    """กล่องมุมมน + uv แบบฉายหกด้าน (1 หน่วย uv = 1/uvs เมตร)"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    b = min(bevel, min(size) * .499)
    if b > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=b, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    o = bm_obj(name, bm, mats, loc, (1, 1, 1), rot, parent, smooth=smooth)
    if uv == 'box':
        box_uv(o, uvs)
    if smooth:
        auto_smooth(o, 40)
    return o


def cyl(name, r, h, loc=(0, 0, 0), seg=32, bevel=.004, mats=None, parent=None, rot=(0, 0, 0), r2=None, bseg=2):
    r2 = r if r2 is None else r2
    b = min(bevel, h * .45, r * .45, max(r2, .001) * .45) if bevel else 0
    pr = [(0, 0)]
    if b:
        pr += [(r - b + b * math.sin(k / bseg * math.pi / 2), b - b * math.cos(k / bseg * math.pi / 2)) for k in range(bseg + 1)]
        pr += [(r2 - b + b * math.cos(k / bseg * math.pi / 2), h - b + b * math.sin(k / bseg * math.pi / 2)) for k in range(bseg + 1)]
    else:
        pr += [(r, 0), (r2, h)]
    pr += [(0, h)]
    o = lathe(name, pr, seg, mats, parent=parent)
    o.location, o.rotation_euler = loc, rot
    auto_smooth(o, 40)
    return o


def bm_obj(name, bm, mats=None, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None, smooth=True):
    if tuple(scale) != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if mats is not None:
        for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
            me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    link(o, parent)
    o.location = loc
    o.rotation_euler = rot
    return o


def shape(name, pts, depth=.01, bevel=.002, mats=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, holes=(), res=2, uvs=1.):
    """รูป 2D (x,y) นูนออกแกน z ขอบมน"""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = max(depth / 2 - bevel, 0)
    cu.bevel_depth = bevel
    cu.bevel_resolution = res
    for P in [pts, *holes]:
        s = cu.splines.new('POLY')
        s.points.add(len(P) - 1)
        for i, p in enumerate(P):
            s.points[i].co = (p[0], p[1], 0, 1)
        s.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + '_c', cu)
    link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    me.name = name
    o = bpy.data.objects.new(name, me)
    link(o, parent)
    me.materials.clear()
    if mats is not None:
        for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
            me.materials.append(m)
    o.location, o.rotation_euler = loc, rot
    weld(o, 1e-5)
    box_uv(o, uvs)
    auto_smooth(o, 40)
    return o


# ---------------------------------------------------------------- mesh ops
def weld(o, d=1e-5):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=d * .5)
    bm.to_mesh(o.data)
    bm.free()


def auto_smooth(o, deg=40):
    """ทำขอบคมตามมุม (เก็บเป็น sharp edge เพื่อให้ export normal ถูก)"""
    me = o.data
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    bm = bmesh.new()
    bm.from_mesh(me)
    lim = math.radians(deg)
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
    bm.to_mesh(me)
    bm.free()


def box_uv(o, scale=1., layer='UVMap'):
    me = o.data
    lay = me.uv_layers.get(layer) or me.uv_layers.new(name=layer)
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    uv = np.empty((len(me.loops), 2), np.float32)
    for p in me.polygons:
        a = np.abs(p.normal)
        k = int(np.argmax(a))
        ax = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[k]
        for li in p.loop_indices:
            c = co[me.loops[li].vertex_index]
            uv[li] = (c[ax[0]] * scale, c[ax[1]] * scale)
    lay.data.foreach_set('uv', uv.ravel())


def apply_tf(o):
    bpy.context.view_layer.update()
    only(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def join(objs, name=None, parent=None):
    objs = [o for o in objs if o is not None]
    keep = parent if parent is not None else objs[0].parent
    bpy.context.view_layer.update()
    for o in objs:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    bpy.context.view_layer.update()
    only(*objs)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name:
        o.name = name
        o.data.name = name
    if keep is not None:
        o.parent = keep
        o.matrix_parent_inverse = keep.matrix_world.inverted()
    return o


def mod(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items():
        setattr(m, k, v)
    only(o)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def remesh(objs, voxel, name=None, smooth=6, factor=.5, dec=None, mats=None):
    """รวมก้อนเป็นผิวเดียวแบบปั้นดินเหนียว"""
    o = join(objs, name) if isinstance(objs, (list, tuple)) else objs
    mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel, adaptivity=0)
    if smooth:
        mod(o, 'SMOOTH', factor=factor, iterations=smooth)
    if dec and dec < 1:
        mod(o, 'DECIMATE', ratio=dec)
    if mats is not None:
        o.data.materials.clear()
        for m in (mats if isinstance(mats, (list, tuple)) else [mats]):
            o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


def cut(o, cutter, op='DIFFERENCE', keep=False):
    if not len(cutter.data.materials) and len(o.data.materials):   # ผิวที่ถูกเจาะใช้วัสดุเดียวกับชิ้นหลัก
        cutter.data.materials.append(o.data.materials[0])
    m = o.modifiers.new('b', 'BOOLEAN')
    m.operation = op
    m.object = cutter
    m.solver = 'EXACT'
    only(o)
    bpy.ops.object.modifier_apply(modifier=m.name)
    if not keep:
        bpy.data.objects.remove(cutter)
    return o


def coords(o):
    co = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', co)
    return co.reshape(-1, 3).astype(float)


def normals(o):
    n = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('normal', n)
    return n.reshape(-1, 3).astype(float)


def set_coords(o, co):
    o.data.vertices.foreach_set('co', np.asarray(co, np.float32).ravel())
    o.data.update()
    return o


def warp(o, fn):
    """ดัดรูปทุกจุดด้วยฟังก์ชัน numpy fn(P)->P"""
    return set_coords(o, fn(coords(o)))


def bumpy(o, amp, freq, seed=0, octaves=3):
    P, N = coords(o), normals(o)
    return set_coords(o, P + N * ((fbm(P * freq + 31.7, octaves, seed) - .5) * 2 * amp)[:, None])


def vcol(o, colors, name='Color'):
    """สีต่อจุด (N,3) sRGB 0-1 -> color attribute (จะถูกคูณกับ base color ในเกม)"""
    me = o.data
    at = me.color_attributes.get(name) or me.color_attributes.new(name=name, type='FLOAT_COLOR', domain='POINT')
    c = np.ones((len(me.vertices), 4), np.float32)
    s = np.clip(np.asarray(colors, float), 0, 1)
    c[:, :3] = np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
    at.data.foreach_set('color', c.ravel())
    me.color_attributes.active_color = at
    try:
        me.color_attributes.render_color_index = list(me.color_attributes).index(at)
    except Exception:
        pass
    return o


_rng = np.random.default_rng(7)


def _hemi(n):
    k = np.arange(n) + .5
    ph = k * math.pi * (1 + 5 ** .5)
    z = 1 - k / n
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(ph), r * np.sin(ph), z], 1)


def ao(objs, rays=40, dist=.35, strength=.75, floor=None, blockers=(), minv=.25, name='Color'):
    """อบเงาซอกหลืบ (AO) ลงสีจุด ให้โมเดลดูมีมิติแม้ใช้ไฟน้อย"""
    objs = list(objs)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    V, F, off = [], [], 0
    for o in [*objs, *blockers]:
        me = o.data
        mw = np.array(o.matrix_world)
        co = coords(o) @ mw[:3, :3].T + mw[:3, 3]
        V.append(co)
        F += [tuple(i + off for i in p.vertices) for p in me.polygons]
        off += len(co)
    V = np.concatenate(V)
    if floor is not None:
        a, b = V.min(0) - 2, V.max(0) + 2
        F.append((off, off + 1, off + 2, off + 3))
        V = np.concatenate([V, [[a[0], a[1], floor], [b[0], a[1], floor], [b[0], b[1], floor], [a[0], b[1], floor]]])
    tree = BVHTree.FromPolygons(V.tolist(), F, all_triangles=False)
    H = _hemi(rays)
    for o in objs:
        mw = np.array(o.matrix_world)
        R = np.linalg.inv(mw[:3, :3]).T
        P = coords(o) @ mw[:3, :3].T + mw[:3, 3]
        N = normals(o) @ R.T
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        up = np.where(np.abs(N[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]])
        T = np.cross(up, N)
        T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
        B = np.cross(N, T)
        occ = np.zeros(len(P))
        for i in range(len(P)):
            D = H[:, :1] * T[i] + H[:, 1:2] * B[i] + H[:, 2:] * N[i]
            s = Vector(P[i] + N[i] * .0015)
            h = 0.
            for d in D:
                hit = tree.ray_cast(s, Vector(d), dist)
                if hit[0] is not None:
                    h += 1 - hit[3] / dist * .5
            occ[i] = h / rays
        a = np.clip(1 - occ * strength * 1.25, minv, 1)
        me = o.data
        at = me.color_attributes.get(name)
        if at is None:
            vcol(o, np.ones((len(P), 3)), name)
            at = me.color_attributes.get(name)
        c = np.empty(len(P) * 4, np.float32)
        at.data.foreach_get('color', c)
        c = c.reshape(-1, 4)
        # เงาอมอุ่นนิด ๆ ดูเป็นการ์ตูนมากกว่าเงาเทา
        c[:, 0] *= a ** .85
        c[:, 1] *= a
        c[:, 2] *= a ** 1.02
        at.data.foreach_set('color', c.ravel())
    return objs


def scatter_on(o, n, seed=0, up_only=False):
    """สุ่มจุดบนผิว -> (pos, normal)"""
    rng = random.Random(seed)
    me = o.data
    polys = [p for p in me.polygons if (not up_only or p.normal.z > .5)]
    w = [p.area for p in polys]
    out = []
    for p in rng.choices(polys, w, k=n):
        vs = [me.vertices[i].co for i in p.vertices]
        k = rng.randrange(1, len(vs) - 1)
        a, b = rng.random(), rng.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        out.append((vs[0] + (vs[k] - vs[0]) * a + (vs[k + 1] - vs[0]) * b, p.normal.copy()))
    return out


def inst(src, name, loc, rot=(0, 0, 0), scale=1., parent=None):
    """สำเนาที่ใช้ mesh เดียวกัน (ไฟล์เล็ก)"""
    o = bpy.data.objects.new(name, src.data)
    link(o, parent)
    o.location = loc
    o.rotation_euler = rot
    o.scale = (scale,) * 3 if np.isscalar(scale) else scale
    return o


# ---------------------------------------------------------------- export / preview
def vc_nodes(on=True):
    """ต่อ/ถอดสีจุด (Color) เข้ากับ Base Color: เปิดไว้ตอนพรีวิว อบแสง และเซฟ .blend, ถอดตอน export (glTF คูณให้เองอยู่แล้ว)"""
    if on:
        for o in bpy.data.objects:
            if o.type == 'MESH' and 'Color' not in o.data.color_attributes and len(o.data.vertices):
                vcol(o, np.ones((len(o.data.vertices), 3)))
    for m in bpy.data.materials:
        nt = m.node_tree
        if nt is None:
            continue
        b = nt.nodes.get('Principled BSDF')
        if b is None:
            continue
        mx = nt.nodes.get('vcmix')
        if on and mx is None:
            i = b.inputs['Base Color']
            mx = nt.nodes.new('ShaderNodeMix')
            mx.name = 'vcmix'
            mx.data_type = 'RGBA'
            mx.blend_type = 'MULTIPLY'
            mx.inputs['Factor'].default_value = 1
            A = [q for q in mx.inputs if q.name == 'A' and q.type == 'RGBA'][0]
            B = [q for q in mx.inputs if q.name == 'B' and q.type == 'RGBA'][0]
            out = [q for q in mx.outputs if q.type == 'RGBA'][0]
            vc = nt.nodes.new('ShaderNodeVertexColor')
            vc.name = 'vcattr'
            vc.layer_name = 'Color'
            if i.is_linked:
                nt.links.new(i.links[0].from_socket, A)
            else:
                A.default_value = i.default_value
            nt.links.new(vc.outputs['Color'], B)
            nt.links.new(out, i)
        elif not on and mx is not None:
            A = [q for q in mx.inputs if q.name == 'A' and q.type == 'RGBA'][0]
            i = b.inputs['Base Color']
            src = A.links[0].from_socket if A.is_linked else None
            nt.nodes.remove(nt.nodes['vcattr'])
            nt.nodes.remove(mx)
            if src:
                nt.links.new(src, i)


def tris(objs):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == 'MESH')


def descend(o):
    out = [o]
    for c in o.children:
        out += descend(c)
    return out


def export(path, roots, anim=False, skins=True, morph=True, img='WEBP', quality=88):
    vc_nodes(False)
    objs = []
    for r in roots:
        objs += descend(r)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = roots[0]
    kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
              export_animations=anim, export_skins=skins, export_morph=morph, export_extras=True,
              export_image_format=img, export_image_quality=quality, export_cameras=False, export_lights=False, export_attributes=True)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    if 'export_vertex_color' in props:
        kw['export_vertex_color'] = 'ACTIVE'
    if 'export_all_vertex_colors' in props:
        kw['export_all_vertex_colors'] = False
    kw = {k: v for k, v in kw.items() if k in props}
    import logging
    logging.disable(logging.CRITICAL)
    bpy.ops.export_scene.gltf(**kw)
    logging.disable(logging.NOTSET)
    if shutil.which('node'):      # บีบไฟล์ให้เกมโหลดเร็ว (รูปทรงเท่าเดิม)
        subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools', 'pack_models.mjs'), path])
    print(f'EXPORT {os.path.basename(path)}  {os.path.getsize(path) / 1024:.0f} KB  tris={tris(objs)}  nodes={len(objs)}')


def save_blend(name):
    vc_nodes(True)
    p = os.path.join(BLENDS, name + '.blend')
    bpy.ops.wm.save_as_mainfile(filepath=p, compress=True, copy=True)
    print(f'BLEND {name}.blend {os.path.getsize(p) / 1024:.0f} KB')


def preview(path, target=(0, 0, .5), dist=3., yaw=20, pitch=12, fov=35, res=(720, 720), samples=24, sun=3., bg='#dfe9f2', floor=True, light_yaw=-40):
    """เรนเดอร์ตัวอย่างด้วย Cycles ไว้ตรวจงานปั้น (ไม่ถูก export)"""
    vc_nodes(True)
    sc = bpy.context.scene
    tmp = []
    cam = bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    link(cam)
    tmp.append(cam)
    y, p = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    cam.location = Vector(target) + d * dist
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(fov)
    cam.data.clip_start = .005
    sc.camera = cam
    L = bpy.data.objects.new('_sun', bpy.data.lights.new('_sun', 'SUN'))
    link(L)
    tmp.append(L)
    L.data.energy = sun
    L.data.angle = .25
    L.data.color = (1, .95, .87)
    L.rotation_euler = (math.radians(48), 0, math.radians(light_yaw))
    if floor:
        me = bpy.data.meshes.new('_f')
        me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
        f = bpy.data.objects.new('_f', me)
        link(f)
        tmp.append(f)
    w = bpy.data.worlds.get('_w') or bpy.data.worlds.new('_w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*srgb(bg), 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .8
    sc.world = w
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o in tmp:
        bpy.data.objects.remove(o)
