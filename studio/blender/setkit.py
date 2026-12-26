"""เครื่องมือสร้างฉาก: เขียนพิกัดแบบเกม (x ขวา, y สูง, z หน้า) + อบแสง (lightmap) + ถ่ายแสงรอบฉาก (env probe)"""
import sys, time
from lib import *
import textures as T


def g(x, y, z):
    return (x, -z, y)


def gp(pts):
    return [g(*p) for p in pts]


def white(o):
    return vcol(o, np.ones((len(o.data.vertices), 3)))


def wuv(o, scale=1., rot=False, ofs=(0, 0)):
    """uv จากพิกัดโลก (ลายต่อกันข้ามชิ้น) rot = หมุนลาย 90 องศา"""
    bpy.context.view_layer.update()
    me = o.data
    mw = np.array(o.matrix_world)
    co = coords(o) @ mw[:3, :3].T + mw[:3, 3]
    lay = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    uv = np.empty((len(me.loops), 2), np.float32)
    R = mw[:3, :3]
    for p in me.polygons:
        n = np.abs(R @ np.array(p.normal))
        k = int(np.argmax(n))
        ax = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[k]
        for li in p.loop_indices:
            c = co[me.loops[li].vertex_index]
            a, b = c[ax[0]] * scale + ofs[0], c[ax[1]] * scale + ofs[1]
            uv[li] = (b, a) if rot else (a, b)
    lay.data.foreach_set('uv', uv.ravel())
    return o


def B(x, y, z, m, bev=.006, seg=2, uvs=None, rot=False, name='b', ofs=(0, 0)):
    """กล่องจากช่วง (x0,x1),(y0,y1),(z0,z1)"""
    sx, sy, sz = abs(x[1] - x[0]), abs(y[1] - y[0]), abs(z[1] - z[0])
    o = rbox(name, (sx, sz, sy), bev, seg, g((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), mats=[m])
    if uvs:
        wuv(o, uvs, rot, ofs)
    return o


def quad(p0, p1, p2, p3, m, nu=2, nv=2, uv=(1, 1), name='q'):
    """แผ่นสี่เหลี่ยม p0->p1 = u, p0->p3 = v (มองจากด้านหน้าเรียงทวนเข็ม)"""
    p = [np.array(g(*q), float) for q in (p0, p1, p2, p3)]
    G = [[(p[0] * (1 - u) + p[1] * u) * (1 - v) + (p[3] * (1 - u) + p[2] * u) * v for u in np.linspace(0, 1, nu)] for v in np.linspace(0, 1, nv)]
    return grid_mesh(name, np.array(G), [m], uv_scale=uv)


def wall_panel(axis, at, a, b, m, holes=(), uvs=1., facing=1, thick=.10):
    """ผนังตั้งฉากแกน axis ที่ตำแหน่ง at, ช่วงแนวนอน a, ความสูง b, เจาะช่อง holes [(a0,a1,b0,b1)] (หนาออกด้านหลัง)"""
    A = sorted({a[0], a[1], *[h[0] for h in holes], *[h[1] for h in holes]})
    H = sorted({b[0], b[1], *[h[2] for h in holes], *[h[3] for h in holes]})
    V, F = [], []

    def P(u, v, d):
        return g(at + d, v, u) if axis == 'x' else g(u, v, at + d)

    def face(q):
        k = len(V)
        V.extend(q)
        F.append((k, k + 1, k + 2, k + 3))
    for i in range(len(A) - 1):
        for j in range(len(H) - 1):
            cu, cv = (A[i] + A[i + 1]) / 2, (H[j] + H[j + 1]) / 2
            if any(h[0] < cu < h[1] and h[2] < cv < h[3] for h in holes):
                continue
            # แบ่งย่อยให้สีจุด/แสงละเอียด
            face([P(A[i], H[j], 0), P(A[i + 1], H[j], 0), P(A[i + 1], H[j + 1], 0), P(A[i], H[j + 1], 0)])
    o = mesh_obj('wall', V, F, [m], smooth=False)
    weld(o, 1e-4)
    # หันหน้าเข้าห้อง
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.normal_update()
    want = Vector(g(facing, 0, 0)) if axis == 'x' else Vector(g(0, 0, facing))
    for f in bm.faces:
        if f.normal.dot(want) < 0:
            f.normal_flip()
    bm.to_mesh(o.data)
    bm.free()
    wuv(o, uvs)
    return o


def tubeg(pts, r, m, seg=12, n=0, **k):
    return tube('t', gp(pts), r, seg, [m], smooth_n=n, **k)


def cylg(x, y, z, r, h, m, seg=28, bev=.003, r2=None):
    return cyl('c', r, h, g(x, y, z), seg, bev, [m], r2=r2)


def lam(x, y, z, prof, m, seg=36, n=0):
    o = lathe('l', prof, seg, [m], smooth_n=n)
    if not n:
        auto_smooth(o, 42)
    o.location = g(x, y, z)
    return o


def frame_door(u, v, d, axis, face, m, mk=None, knob=None, rail=.045, t=.018):
    """บานตู้แบบกรอบ+แผ่นกลาง  u=ช่วงนอน v=ช่วงตั้ง d=ตำแหน่งผิวหน้าตู้ face=+1/-1 ทิศหันออก"""
    P = []

    def bx(u0, u1, v0, v1, d0, d1, mm, bev=.004):
        dd = sorted((d + face * d0, d + face * d1))
        return B((u0, u1), (v0, v1), dd, mm, bev) if axis == 'z' else B(dd, (v0, v1), (u0, u1), mm, bev)
    P.append(bx(u[0] + rail - .004, u[1] - rail + .004, v[0] + rail - .004, v[1] - rail + .004, 0, t * .45, m, .002))
    P.append(bx(u[0], u[1], v[0], v[0] + rail, 0, t, m))
    P.append(bx(u[0], u[1], v[1] - rail, v[1], 0, t, m))
    P.append(bx(u[0], u[0] + rail, v[0] + rail, v[1] - rail, 0, t, m))
    P.append(bx(u[1] - rail, u[1], v[0] + rail, v[1] - rail, 0, t, m))
    if knob is not None:
        c = (knob[0], knob[1], d + face * (t + .012)) if axis == 'z' else (d + face * (t + .012), knob[1], knob[0])
        P.append(ball('k', .013, g(*c), seg=16, mats=[mk]))
        s = (knob[0], knob[1], d + face * t) if axis == 'z' else (d + face * t, knob[1], knob[0])
        P.append(tube('k', gp([s, c]), .006, 10, [mk], caps=False))
    return P


def pull(p0, p1, out, m, r=.006):
    """มือจับแท่ง p0->p1 ยื่นออก out"""
    p0, p1, out = np.array(p0), np.array(p1), np.array(out)
    return [tubeg([p0 + out, p1 + out], r, m), tubeg([p0 + (p1 - p0) * .12, p0 + (p1 - p0) * .12 + out], r * .8, m, 10), tubeg([p0 + (p1 - p0) * .88, p0 + (p1 - p0) * .88 + out], r * .8, m, 10)]


def curtain(u0, u1, v0, v1, d, axis, m, folds=7, amp=.018, gather=1., tie=None, nu=64, nv=20, uvs=3.):
    """ผ้าม่านจีบ; tie=(ความสูงที่รวบ, ด้านที่รวบ -1/1, ความแคบ)"""
    U = np.linspace(0, 1, nu)
    G = []
    for v in np.linspace(v0, v1, nv):
        w = 1.
        s = 0.
        if tie:
            k = 1 - min(abs(v - tie[0]) / (.9 * max(v1 - tie[0], tie[0] - v0)), 1) ** 1.3
            w = 1 - (1 - tie[2]) * k ** 1.2
            s = tie[1]
        c = (u0 + u1) / 2 + s * (u1 - u0) / 2 * (1 - w)
        uu = c + (U - .5) * (u1 - u0) * w
        dd = d + amp * (np.sin(U * folds * math.tau + .6) + .35 * np.sin(U * folds * 2.3 * math.tau + v * 3)) * (.7 + .3 * w)
        G.append([g(a, v, b) if axis == 'z' else g(b, v, a) for a, b in zip(uu, dd)])
    o = grid_mesh('cur', np.array(G), [m], uv_scale=((u1 - u0) * uvs, (v1 - v0) * uvs))
    mod(o, 'SOLIDIFY', thickness=.004)
    return o


def picture(x, y, z, w, h, axis, face, art, mf, name, depth=.018, rim=.016):
    """กรอบรูป; art = ภาพ numpy"""
    m = mat('art_' + name, '#ffffff', .8, tex=np_image('art_' + name, art, True))
    P = []
    a, b = w / 2, h / 2
    if axis == 'z':
        q = [(x - a * face, y - b, z + face * .008), (x + a * face, y - b, z + face * .008), (x + a * face, y + b, z + face * .008), (x - a * face, y + b, z + face * .008)]
        P.append(quad(*q, m))
        for r in (((x - a - rim, x + a + rim), (y - b - rim, y - b)), ((x - a - rim, x + a + rim), (y + b, y + b + rim)), ((x - a - rim, x - a), (y - b, y + b)), ((x + a, x + a + rim), (y - b, y + b))):
            P.append(B(*r, sorted((z, z + face * depth)), mf, .003))
    else:
        q = [(x + face * .008, y - b, z + a * face), (x + face * .008, y - b, z - a * face), (x + face * .008, y + b, z - a * face), (x + face * .008, y + b, z + a * face)]
        P.append(quad(*q, m))
        for r in (((z - a - rim, z + a + rim), (y - b - rim, y - b)), ((z - a - rim, z + a + rim), (y + b, y + b + rim)), ((z - a - rim, z - a), (y - b, y + b)), ((z + a, z + a + rim), (y - b, y + b))):
            P.append(B(sorted((x, x + face * depth)), r[1], r[0], mf, .003))
    return P


# ---------------------------------------------------------------- อบแสง
def lm_uv(o, margin=.0012, angle=66):
    """uv ชุดที่ 2 สำหรับ lightmap"""
    me = o.data
    if 'Lightmap' in me.uv_layers:
        me.uv_layers.remove(me.uv_layers['Lightmap'])
    lay = me.uv_layers.new(name='Lightmap')
    me.uv_layers.active = lay
    only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, scale=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers['UVMap'].active_render = True
    return o


def outward(objs):
    """ให้ผิวหันออกทุกชิ้น (ไม่งั้นอบแสงแล้วดำ)"""
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if o.name.startswith('cloth'):       # ผ้าเปิดโล่ง: ด้านบนต้องหันขึ้น
            bm.normal_update()
            if sum(f.normal.z * f.calc_area() for f in bm.faces) < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()


def cull_hidden(objs, box, blockers=(), extra=(), n=170, seed=3, small=0, skip=0):
    """ลบหน้าที่มองไม่เห็นจากในห้องเลย (หลังตู้ ใต้กล่อง) ประหยัดพื้นที่ lightmap; box = ช่วง (x0,x1,y0,y1,z0,z1)"""
    t0 = time.time()
    bpy.context.view_layer.update()
    V, F, off = [], [], 0
    data = []
    for o in [*objs, *blockers]:
        mw = np.array(o.matrix_world)
        co = coords(o) @ mw[:3, :3].T + mw[:3, 3]
        V.append(co)
        polys = [tuple(p.vertices) for p in o.data.polygons]
        F += [tuple(i + off for i in p) for p in polys]
        off += len(co)
        data.append((co, polys))
    tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), F, all_triangles=False)
    rng = np.random.default_rng(seed)
    x0, x1, y0, y1, z0, z1 = box
    pts = [g(*e) for e in extra] + [g(rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(z0, z1)) for _ in range(n)]
    pts = np.array(pts)
    tot = rem = 0
    for o, (co, polys) in zip(objs, data):
        m = len(polys)
        C = np.array([co[list(p)].mean(0) for p in polys])
        N = np.array([np.cross(co[p[1]] - co[p[0]], co[p[2]] - co[p[1]]) for p in polys])
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        # หน้าเล็กสุ่มจุดเดียวพอ หน้าใหญ่ดูหลายจุด
        S = [[C[i]] + ([C[i] + (co[k] - C[i]) * .86 for k in p[:4]] if np.linalg.norm(co[p[0]] - co[p[2]]) > small else []) for i, p in enumerate(polys)]
        seen = np.array([np.linalg.norm(co[p[0]] - co[p[2]]) < skip for p in polys]) if skip else np.zeros(m, bool)      # หน้าเล็กปล่อยผ่าน
        for vp in pts:
            idx = np.where(~seen & (((vp - C) * N).sum(1) > 1e-4))[0]
            for i in idx:
                for q in S[i]:
                    a = q + N[i] * .0006
                    d = vp - a
                    L = math.sqrt(d @ d)
                    if tree.ray_cast(Vector(a), Vector(d / L), L)[0] is None:
                        seen[i] = True
                        break
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.where(~seen)[0]], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
        tot += m
        rem += int((~seen).sum())
    print(f'cull {rem}/{tot} faces  {time.time() - t0:.1f}s', flush=True)


def cycles(samples, bounces=5):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.max_bounces = bounces
    sc.cycles.diffuse_bounces = bounces
    sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 4
    sc.cycles.transparent_max_bounces = 8
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 6
    sc.view_settings.view_transform = 'Raw'
    sc.render.threads_mode = 'AUTO'
    return sc


def bake_lightmap(o, res, samples, direct=True):
    """คืน (H,W,3) float: ความสว่างของผิวขาว (radiance/albedo)"""
    sc = cycles(samples)
    img = bpy.data.images.new('lm', res, res, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    nodes = []
    for m in o.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = img
        m.node_tree.nodes.active = n
        nodes.append((m, n))
    o.data.uv_layers.active = o.data.uv_layers['Lightmap']
    only(o)
    b = sc.render.bake
    b.use_pass_direct, b.use_pass_indirect = direct, True
    b.use_pass_color = False
    b.margin = 6
    b.margin_type = 'EXTEND'
    b.use_clear = True
    b.target = 'IMAGE_TEXTURES'
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE')
    px = np.empty(res * res * 4, np.float32)
    img.pixels.foreach_get(px)
    for m, n in nodes:
        m.node_tree.nodes.remove(n)
    bpy.data.images.remove(img)
    o.data.uv_layers.active = o.data.uv_layers['UVMap']
    print(f'bake {o.name} {res} {samples}spp {time.time() - t:.0f}s', flush=True)
    return px.reshape(res, res, 4)[::-1, :, :3].copy()


def probe(path, loc, res=256, samples=192):
    """ถ่ายภาพ 360 องศา HDR ไว้ใช้เป็นแสงสะท้อน/แสงรอบทิศของตัวละคร"""
    sc = cycles(samples)
    c = bpy.data.cameras.new('p')
    c.type = 'PANO'
    try:
        c.panorama_type = 'EQUIRECTANGULAR'
    except Exception:
        c.cycles.panorama_type = 'EQUIRECTANGULAR'
    cam = bpy.data.objects.new('p', c)
    link(cam)
    cam.location = g(*loc)
    cam.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    c.clip_start = .02
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = res * 2, res, 100
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = 'HDR'
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    print('probe', os.path.basename(path), os.path.getsize(path) // 1024, 'KB', flush=True)


def denoise(img):
    """ลบจุดรบกวนด้วย Open Image Denoise ตัวที่มากับ Blender"""
    import ctypes as C, glob
    lib = C.CDLL([p for q in sys.path for p in glob.glob(os.path.join(q, 'bpy', 'lib', 'libOpenImageDenoise.so.2'))][0])
    P, S = C.c_void_p, C.c_size_t
    lib.oidnNewDevice.restype = lib.oidnNewFilter.restype = P
    lib.oidnNewDevice.argtypes = [C.c_int]
    lib.oidnCommitDevice.argtypes = lib.oidnCommitFilter.argtypes = lib.oidnExecuteFilter.argtypes = lib.oidnReleaseFilter.argtypes = lib.oidnReleaseDevice.argtypes = [P]
    lib.oidnNewFilter.argtypes = [P, C.c_char_p]
    lib.oidnSetSharedFilterImage.argtypes = [P, C.c_char_p, P, C.c_int, S, S, S, S, S]
    lib.oidnSetFilterBool.argtypes = [P, C.c_char_p, C.c_bool]
    lib.oidnGetDeviceError.argtypes = [P, C.POINTER(C.c_char_p)]
    lib.oidnGetDeviceError.restype = C.c_int
    a = np.ascontiguousarray(np.clip(img, 0, 60).astype(np.float32))
    out = np.zeros_like(a)
    h, w = a.shape[:2]
    dev = lib.oidnNewDevice(1)   # CPU
    lib.oidnCommitDevice(dev)
    msg = C.c_char_p()
    for kind in (b'RTLightmap', b'RT'):
        f = lib.oidnNewFilter(dev, kind)
        if not f or lib.oidnGetDeviceError(dev, C.byref(msg)):
            continue
        lib.oidnSetSharedFilterImage(f, b'color', a.ctypes.data, 3, w, h, 0, 0, 0)
        lib.oidnSetSharedFilterImage(f, b'output', out.ctypes.data, 3, w, h, 0, 0, 0)
        if kind == b'RT':
            lib.oidnSetFilterBool(f, b'hdr', True)
        lib.oidnCommitFilter(f)
        lib.oidnExecuteFilter(f)
        e = lib.oidnGetDeviceError(dev, C.byref(msg))
        lib.oidnReleaseFilter(f)
        if e == 0:
            print('denoise ok', kind.decode(), flush=True)
            lib.oidnReleaseDevice(dev)
            return out
        print('denoise', kind, e, msg.value)
    lib.oidnReleaseDevice(dev)
    return a


def save_lm(path, img, scale=4., q=90):
    """เก็บ lightmap เป็น WebP: ค่า/scale เข้ารหัส sRGB (เกมคูณกลับ)"""
    from PIL import Image
    v = np.clip(img / scale, 0, 1)
    s = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
    rng = np.random.default_rng(0)
    s = s * 255 + rng.random(s.shape) - .5
    Image.fromarray(np.clip(np.round(s), 0, 255).astype(np.uint8)).save(path, quality=q, method=6)
    print('lm', os.path.basename(path), os.path.getsize(path) // 1024, 'KB  max', round(float(img.max()), 2), 'mean', round(float(img.mean()), 3), flush=True)


def light(kind, name, loc, energy, color='#ffffff', size=.1, size_y=None, target=None, angle=None):
    L = bpy.data.objects.new(name, bpy.data.lights.new(name, kind))
    link(L)
    L.location = g(*loc)
    L.data.energy = energy
    L.data.color = srgb(color)
    if kind == 'AREA':
        L.data.shape = 'RECTANGLE'
        L.data.size, L.data.size_y = size, size_y or size
    elif kind == 'SUN':
        L.data.angle = angle or .03
    else:
        L.data.shadow_soft_size = size
    if target is not None:
        d = Vector(g(*target)) - L.location
        L.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return L


def world(color, strength):
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    n = w.node_tree.nodes['Background']
    n.inputs[0].default_value = (*srgb(color), 1)
    n.inputs[1].default_value = strength
    bpy.context.scene.world = w
    return w


def view(path, pos, target, fov=40, res=(540, 960), samples=48, exposure=0.):
    """ภาพตัวอย่างด้วยแสงจริงของฉาก"""
    sc = cycles(samples)
    c = bpy.data.objects.new('v', bpy.data.cameras.new('v'))
    link(c)
    c.location = g(*pos)
    d = Vector(g(*target)) - c.location
    c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    c.data.sensor_fit = 'VERTICAL'
    c.data.angle = math.radians(fov)
    c.data.clip_start = .02
    sc.camera = c
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = exposure
    sc.cycles.use_denoising = True
    sc.render.image_settings.file_format = 'JPEG'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = *res, 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(c)
