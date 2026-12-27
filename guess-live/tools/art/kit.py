"""ชุดเครื่องมือปั้นภาพของเกมด้วย Blender (bpy)  หน่วยเมตร Z ชี้ขึ้น กล้องมองจาก -Y"""
import math, os, random
import bpy, bmesh
from mathutils import Vector

def srgb(c):
    c = c.lstrip('#'); c = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def reset(w, h, samples=96, transparent=True, exposure=0.):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; r = s.render
    r.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 3
    s.cycles.transmission_bounces = 6; s.cycles.transparent_max_bounces = 8
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.film_transparent = transparent; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = exposure
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    return s

def world(color, strength):
    b = bpy.context.scene.world.node_tree.nodes['Background']
    b.inputs[0].default_value = (*srgb(color), 1); b.inputs[1].default_value = strength

_m = {}
def mat(name, color='#ffffff', rough=.45, metal=0., emit=None, es=1., sss=0., glass=0., alpha=1., color2=None, axis='Z', lo=0., hi=1., bump=0., scale=30., coat=0.):
    """สีพื้น  color2 = ไล่สีตามแกน (พิกัดของวัตถุ lo..hi)"""
    key = name
    if key in bpy.data.materials: return bpy.data.materials[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(color), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.3, .12, .08); b.inputs['Subsurface Scale'].default_value = .15
    if glass: b.inputs['Transmission Weight'].default_value = glass; b.inputs['IOR'].default_value = 1.2
    if coat: b.inputs['Coat Weight'].default_value = coat
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = (*srgb(emit), 1); b.inputs['Emission Strength'].default_value = es
    if color2:
        tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        mr.interpolation_type = 'SMOOTHSTEP'
        nt.links.new(tc.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs[axis], mr.inputs[0]); mr.inputs[1].default_value = lo; mr.inputs[2].default_value = hi
        nt.links.new(mr.outputs[0], mx.inputs[0]); mx.inputs[6].default_value = (*srgb(color), 1); mx.inputs[7].default_value = (*srgb(color2), 1)
        nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        if emit: nt.links.new(mx.outputs[2], b.inputs['Emission Color'])
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
        nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m

def add(name, verts, faces, material, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for m in (material if isinstance(material, (list, tuple)) else [material]): me.materials.append(m)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if parent: o.parent = parent
    return o

def bevel(o, w=.02, seg=3, angle=.6):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = angle
    return o

def subd(o, n=2):
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = n; return o

def lathe(name, profile, material, seg=64, **k):
    """หมุนเส้นรูป [(รัศมี, สูง)] รอบแกน Z"""
    v, f = [], []; n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % seg) * n + j
            f.append((a, b, b + 1, a + 1))
    o = add(name, v, f, material, **k)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return o

def curve_pts(pts, n=12):
    """เส้นโค้งผ่านจุด (Catmull-Rom)"""
    p = [Vector(x) for x in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []
    for i in range(1, len(p) - 2):
        for k in range(n):
            t = k / n; a, b, c, d = p[i - 1:i + 3]
            out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]

def tube(name, pts, radius, material, seg=12, taper=None, smooth_pts=0, **k):
    """ท่อตามเส้น  taper(t) = ตัวคูณรัศมี"""
    p = curve_pts(pts, smooth_pts) if smooth_pts else [Vector(x) for x in pts]
    v, f = [], []; n = len(p)
    d0 = (p[1] - p[0]).normalized(); s = d0.cross(Vector((0, 1, 0)) if abs(d0.y) < .9 else Vector((1, 0, 0))).normalized()
    for i, q in enumerate(p):
        d = (p[min(i + 1, n - 1)] - p[max(i - 1, 0)]).normalized(); s = (s - d * s.dot(d)).normalized(); u = s.cross(d).normalized()
        r = radius * (taper(i / (n - 1)) if taper else 1)
        v += [q + (s * math.cos(a) + u * math.sin(a)) * r for a in (2 * math.pi * j / seg for j in range(seg))]
    for i in range(n - 1):
        for j in range(seg): f.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    f += [tuple(reversed(range(seg))), tuple((n - 1) * seg + j for j in range(seg))]
    return add(name, v, f, material, **k)

def ring(name, R, r, material, seg=96, **k):
    """ห่วงกลมแบน (โดนัท) รัศมีวง R หนา r"""
    return lathe(name, [(R + r * math.cos(a), r * math.sin(a)) for a in [math.tau * i / 16 for i in range(17)]], material, seg, **k)

def ball(name, r, material, loc=(0, 0, 0), scale=(1, 1, 1), seg=32, **k):
    v, f = [], []; m = seg // 2
    prof = [(r * math.sin(math.pi * i / m), -r * math.cos(math.pi * i / m)) for i in range(m + 1)]
    return lathe(name, prof, material, seg, loc=loc, scale=scale, **k)

def box(name, size, material, loc=(0, 0, 0), bev=.02, seg=3, **k):
    x, y, z = (s / 2 for s in size)
    v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = add(name, v, f, material, smooth=False, loc=loc, **k)
    return bevel(o, bev, seg) if bev else o

def slab(name, outline, depth, material, bev=.02, seg=3, axis='Y', **k):
    """แผ่นหนาจากเส้นรอบรูป 2 มิติ (x, z)  หนาไปตามแกน Y"""
    n = len(outline); v = [(x, -depth / 2, z) for x, z in outline] + [(x, depth / 2, z) for x, z in outline]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    o = add(name, v, f, material, smooth=False, **k)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return bevel(o, bev, seg) if bev else o

def light(kind, loc, energy, color='#ffffff', size=1., target=None, rot=None):
    l = bpy.data.lights.new('l', kind); l.energy = energy; l.color = srgb(color)
    if kind == 'AREA': l.size = size
    elif kind == 'SUN': l.angle = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = loc
    if target is not None: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if rot: o.rotation_euler = rot
    return o

def camera(loc, target, lens=70, ortho=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.lens = lens
    c.clip_end = 400; bpy.context.scene.camera = o
    return o

def render(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

def project(p):
    """ตำแหน่ง 3 มิติ → พิกัดภาพ 0..1 (ซ้าย→ขวา, บน→ล่าง)"""
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    q = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, Vector(p)); return q.x, 1 - q.y
