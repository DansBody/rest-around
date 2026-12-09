import bpy, sys
args = sys.argv[sys.argv.index('--') + 1:]
src, tex, out = args
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
img = bpy.data.images.load(tex); img.name = 'citizen_base'
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE': n.image = img
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
print('BONES', [b.name for b in arm.data.bones])
act = bpy.data.actions[0]; act.name = 'Walk'
# root motion check: the hips' location curve
import itertools
for fc in act.fcurves if hasattr(act, 'fcurves') else []:
    if 'Hips' in fc.data_path and 'location' in fc.data_path:
        ks = [k.co[1] for k in fc.keyframe_points]; print('HIPS', fc.array_index, round(min(ks), 3), round(max(ks), 3))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_image_format='JPEG', export_jpeg_quality=88)
print('OUT', out)
