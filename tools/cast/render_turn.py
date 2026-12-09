"""Turnaround check of a character GLB: front, three-quarter, side, back and a face close-up in one strip.

    blender -b --python tools/cast/render_turn.py -- <in.glb> <out.png> [flat|studio] [pose_action] [frame]

Workbench, texture colour; 'flat' shows the texture exactly as painted, 'studio' shows the shape.
Character faces -Y in Blender after the glTF import (glTF +Z forward).
"""
import bpy, math, os, sys, tempfile
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, out = args[:2]
light = args[2] if len(args) > 2 else 'studio'
action = args[3] if len(args) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH' and o.parent is None and any(p.type == 'ARMATURE' for p in sc.objects): bpy.data.objects.remove(o)
arm = next((o for o in sc.objects if o.type == 'ARMATURE'), None)
if arm and arm.animation_data:
    if action and action in bpy.data.actions: arm.animation_data.action = bpy.data.actions[action]
    elif not action: arm.animation_data.action = None
    sc.frame_set(1)
frame = int(args[4]) if len(args) > 4 else 1
if arm and arm.animation_data and arm.animation_data.action: sc.frame_set(frame)
for o in sc.objects:   # Workbench draws no alpha: the face decal sheet would show as a black plate
    if o.name.startswith('Face'): o.hide_render = True
bpy.context.view_layer.update()

# bounds of the evaluated meshes
dg = bpy.context.evaluated_depsgraph_get()
lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
for o in sc.objects:
    if o.type != 'MESH': continue
    me = o.evaluated_get(dg).to_mesh()
    for v in me.vertices:
        p = o.matrix_world @ v.co
        lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
    o.evaluated_get(dg).to_mesh_clear()
c, size = (lo + hi) / 2, hi - lo
H = size.z
print('BOUNDS', tuple(round(x, 3) for x in lo), tuple(round(x, 3) for x in hi))

sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading
sh.light = 'FLAT' if light == 'flat' else 'STUDIO'
sh.color_type = 'TEXTURE'
sh.show_object_outline = False
sh.background_type = 'WORLD' if False else 'VIEWPORT'
sh.background_color = (0.92, 0.92, 0.91)
sc.view_settings.view_transform = 'Standard'
sc.render.film_transparent = False
sc.render.resolution_x, sc.render.resolution_y = 600, 900

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'

shots = []
tmp = tempfile.mkdtemp()
def shoot(name, yaw_deg, target, scale, res=(600, 900)):
    sc.render.resolution_x, sc.render.resolution_y = res
    cam.data.ortho_scale = scale
    a = math.radians(yaw_deg)
    d = Vector((math.sin(a), -math.cos(a), 0.0))   # yaw 0 = in front (-Y), 90 = her left side (+X)
    cam.location = target + d * 20
    cam.rotation_euler = (math.radians(90), 0, a)
    sc.render.filepath = os.path.join(tmp, name + '.png')
    bpy.ops.render.render(write_still=True)
    shots.append(sc.render.filepath)

full = H * 1.08
mid = Vector((c.x, c.y, lo.z + H / 2))
for n, y in (('front', 0), ('tq', 35), ('side', 90), ('back', 180)):
    shoot(n, y, mid, full)
shoot('face', 0, Vector((c.x, c.y, lo.z + H * 0.78)), H * 0.42, (600, 900))

try:
    from PIL import Image
    ims = [Image.open(p) for p in shots]
    strip = Image.new('RGB', (sum(i.width for i in ims), max(i.height for i in ims)), (235, 235, 234))
    x = 0
    for i in ims: strip.paste(i, (x, 0)); x += i.width
    strip.save(out)
except ImportError:   # Blender's Python has no PIL: leave the frames next to the output
    import shutil
    for p in shots: shutil.copy(p, os.path.splitext(out)[0] + '_' + os.path.basename(p))
print('RENDERED', out, H)
