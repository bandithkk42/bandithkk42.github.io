"""โมเดลเบา (LOD) ของวัตถุดิบ ใช้ตอนอยู่ไกลกล้อง ให้เกมลื่นบนมือถือและถ่ายคลิปเร็วขึ้น
   รันหลัง goods.py ทุกครั้ง:  python blender/lod.py"""
import bpy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import MODELS, descend, tris, vc_nodes

SRC = 'goods'
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scenes', SRC + '.blend'))
roots = [o for o in bpy.context.scene.objects if o.parent is None and o.type in ('MESH', 'EMPTY')]
keep = []
for r in roots:
    ms = [o for o in descend(r) if o.type == 'MESH']
    n = sum(tris([o]) for o in ms)
    if n < 420:
        continue
    k = max(.09, min(.6, (190 + n * .055) / n))
    for o in ms:
        bpy.context.view_layer.objects.active = o
        o.modifiers.clear()
        m = o.modifiers.new('lod', 'DECIMATE')
        m.ratio = k
        m.use_collapse_triangulate = True
        if o.data.users > 1:
            o.data = o.data.copy()
        bpy.ops.object.modifier_apply(modifier='lod')
    keep.append((r, n, sum(tris([o]) for o in ms)))
vc_nodes(False)
bpy.ops.object.select_all(action='DESELECT')
for r, _, _ in keep:
    for o in descend(r):
        o.hide_set(False)
        o.select_set(True)
p = os.path.join(MODELS, SRC + '_lo.glb')
kw = dict(filepath=p, export_format='GLB', use_selection=True, export_apply=False, export_yup=True, export_animations=False, export_skins=False, export_morph=False, export_image_format='NONE', export_cameras=False, export_lights=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props})
print(f'LOD {os.path.getsize(p) / 1024:.0f} KB  ' + ' '.join(f'{r.name}:{a}>{b}' for r, a, b in keep))
