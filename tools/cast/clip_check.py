"""Clipping check of a rigged character GLB: per clip and frame, the triangles that cut through each other.

    blender -b --python tools/cast/clip_check.py -- <in.glb> [out.json] [step]
    blender -b --python tools/cast/clip_check.py -- <in.glb> shot <Action> <frame> <out_prefix>   (front/tq/side/back
        Workbench frames with the new crossing triangles drawn red on top, written as <out_prefix>_<view>.png)

Each frame's deformed mesh goes into a BVH that is overlapped with itself; pairs sharing a vertex are dropped, then
the pairs already crossing in the rest pose (Meshy's own layered folds) are dropped too. What is left is the motion's
doing, grouped by the body parts of the two triangles (each triangle's part is the bone most of its vertices follow):
arm x torso is a hand through the jacket, leg x torso a knee through the coat, and so on. Prints the worst frame per
clip and part pair, with the spot (world, Blender Z-up) to look at.
"""
import bpy, json, os, re, sys
from collections import Counter, defaultdict
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
src = args[0]
SHOT = args[1:5] if len(args) > 1 and args[1] == 'shot' else None
out = None if SHOT else args[1] if len(args) > 1 and args[1] != '-' else None
step = 2 if SHOT else int(args[2]) if len(args) > 2 else 2
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH' and o.parent is None and any(p.type == 'ARMATURE' for p in sc.objects): bpy.data.objects.remove(o)
arm = next(o for o in sc.objects if o.type == 'ARMATURE')
meshes = [o for o in sc.objects if o.type == 'MESH' and not o.name.startswith('Face')]

def part(bone):
    b = bone.lower()
    side = 'L' if 'left' in b else 'R' if 'right' in b else ''
    if re.search(r'hand|forearm|arm|shoulder', b): return 'arm' + side
    if re.search(r'upleg|leg|foot|toe', b): return 'leg' + side
    if re.search(r'head|neck', b): return 'head'
    return 'torso'

# each mesh's triangles: vertex indices and the part they follow
tris = []   # (mesh index, (a, b, c), part)
for mi, o in enumerate(meshes):
    names = {g.index: g.name for g in o.vertex_groups}
    vb = []
    for v in o.data.vertices:
        g = max(v.groups, key=lambda g: g.weight, default=None)
        vb.append(part(names[g.group]) if g and g.group in names else 'torso')
    o.data.calc_loop_triangles()
    for t in o.data.loop_triangles:
        vs = tuple(t.vertices)
        tris.append((mi, vs, Counter(vb[i] for i in vs).most_common(1)[0][0]))

def frame_pairs():
    """Crossing triangle pairs of the current pose, as a set of (tri index, tri index)."""
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys, base = [], [], 0
    offs = []
    for o in meshes:
        me = o.evaluated_get(dg).to_mesh()
        mw = o.matrix_world
        offs.append(base)
        verts += [mw @ v.co for v in me.vertices]
        base += len(me.vertices)
        o.evaluated_get(dg).to_mesh_clear()
    polys = [tuple(offs[mi] + i for i in vs) for mi, vs, _ in tris]
    bvh = BVHTree.FromPolygons(verts, polys, all_triangles=True)
    pairs = set()
    for a, b in bvh.overlap(bvh):
        if a >= b or set(polys[a]) & set(polys[b]): continue
        pairs.add((a, b))
    return pairs, verts, polys

arm.animation_data_create()
arm.animation_data.action = None
for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
bpy.context.view_layer.update()
rest, _, _ = frame_pairs()
print('REST crossings', len(rest))

def shot(action, frame, prefix):
    import math
    arm.animation_data.action = bpy.data.actions[action]
    sc.frame_set(frame)
    pairs, verts, polys = frame_pairs()
    bad = {i for ab in pairs - rest for i in ab}
    print('SHOT', action, frame, 'new crossing pairs', len(pairs - rest), 'tris', len(bad))
    # drawn just off the surface along each triangle's normal, not in front: only crossings that show are red
    # (Meshy's meshes are full of buried shells that cross each other unseen)
    pv, pf = [], []
    for i in bad:
        a_, b_, c_ = (verts[j] for j in polys[i]); n = (b_ - a_).cross(c_ - a_)
        n = n.normalized() * 0.002 if n.length > 1e-12 else Vector()
        pf.append((len(pv), len(pv) + 1, len(pv) + 2)); pv += [a_ + n, b_ + n, c_ + n]
    me = bpy.data.meshes.new('X'); me.from_pydata(pv, [], pf)
    ov = bpy.data.objects.new('X', me)
    if not os.environ.get('CLEAN'): sc.collection.objects.link(ov)   # CLEAN=1: the frames alone, to judge by eye
    mat = bpy.data.materials.new('red'); mat.diffuse_color = (1, 0.05, 0.05, 1); me.materials.append(mat)
    lo = Vector([min(v[i] for v in verts) for i in range(3)]); hi = Vector([max(v[i] for v in verts) for i in range(3)])
    H = hi.z - lo.z; mid = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + H / 2))
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_object_outline = False
    sh.background_type = 'VIEWPORT'; sh.background_color = (0.92, 0.92, 0.91)
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 500, 750
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * 1.1
    for o in sc.objects:
        if o.name.startswith('Face'): o.hide_render = True
    for n, yaw in (('front', 0), ('tq', 35), ('side', 90), ('back', 180)):
        a = math.radians(yaw); d = Vector((math.sin(a), -math.cos(a), 0.0))
        cam.location = mid + d * 20; cam.rotation_euler = (math.radians(90), 0, a)
        sc.render.filepath = f'{prefix}_{n}.png'; bpy.ops.render.render(write_still=True)
    raise SystemExit

if SHOT: shot(SHOT[1], int(SHOT[2]), SHOT[3])

report = {}
for act in bpy.data.actions:
    arm.animation_data.action = act
    f0, f1 = map(int, act.frame_range)
    worst = defaultdict(lambda: (0, None, None))   # part pair -> (count, frame, spot)
    per_frame = []
    for f in range(f0, f1 + 1, step):
        sc.frame_set(f)
        pairs, verts, polys = frame_pairs()
        new = pairs - rest
        by = defaultdict(list)
        for a, b in new:
            k = '×'.join(sorted((tris[a][2], tris[b][2])))
            by[k].append(sum((verts[i] for i in polys[a]), Vector()) / 3)
        per_frame.append((f, len(new)))
        for k, pts in by.items():
            if len(pts) > worst[k][0]:
                c = sum(pts, Vector()) / len(pts)
                worst[k] = (len(pts), f, [round(x, 3) for x in c])
    report[act.name] = {'frames': per_frame, 'worst': dict(worst)}
    print(f'\n== {act.name}  frames {f0}-{f1}  new crossings per frame: max {max(n for _, n in per_frame)}')
    for k, (n, f, c) in sorted(worst.items(), key=lambda kv: -kv[1][0]):
        if n >= 3: print(f'   {k:14s} {n:4d} tri pairs  worst frame {f}  at {c}')
if out:
    json.dump(report, open(out, 'w'), indent=1, ensure_ascii=False)
