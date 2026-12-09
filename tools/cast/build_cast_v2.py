"""A Meshy-rigged cast member in the c01 art-toy style (2026-12-09: Xiaoxing v2, the Y2K track-jacket girl).

    blender -b --python tools/cast/build_cast_v2.py -- <rigged_walking.glb> <out.glb>

Unlike tools/cast/build_meshy_char.py (the flat-painted pilot) the Meshy texture is kept as it is: the c01 look IS
the soft rendered vinyl, and the face stays baked (no expression sheet yet).
1. Hair: Meshy's auto-weights hang long hair on the arms and the back (it bulges with every arm swing). Every part
   whose texture is mostly hair colour is re-weighted to the head, fading to the chest below the neck.
2. Clips: Meshy's Walk, plus Idle / Sit / Talk posed in code, the same poses as build_meshy_char.py.
3. Export with a JPEG base colour (the PNG is ~3 MB).
"""
import bpy, bmesh, math, sys
import numpy as np
from collections import Counter
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, out = args[:2]


def is_hair(rgb):   # chestnut brown, sRGB 0-1: warm, dark, green well under red (the cherry jacket's g/r is ~0.3)
    r, g, b = rgb
    return 0.18 < r < 0.62 and 0.42 < g / max(r, 1e-3) < 0.75 and b <= g * 1.05 and r - b > 0.06


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)   # Meshy's stray icosphere
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]
body = [o for o in sc.objects if o.type == 'MESH'][0]
body.name = 'Body'
P = arm.pose.bones
for pb in P: pb.rotation_mode = 'QUATERNION'
walk = arm.animation_data.action
arm.animation_data.action = None
for pb in P: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)
bpy.context.view_layer.update()

mat = body.data.materials[0]
tex = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE').image
W, H = tex.size
px = np.array(tex.pixels[:], dtype=np.float32).reshape(H, W, 4)[..., :3]

# ---- parts and their main colour
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active
mw = body.matrix_world
WP = np.array([tuple(mw @ v.co) for v in bm.verts], np.float32)
comp = -np.ones(len(bm.verts), np.int32); nc = 0
for v in bm.verts:
    if comp[v.index] >= 0: continue
    stack = [v]; comp[v.index] = nc
    while stack:
        a = stack.pop()
        for e in a.link_edges:
            b = e.other_vert(a)
            if comp[b.index] < 0: comp[b.index] = nc; stack.append(b)
    nc += 1
hairy = Counter(); faces_in = Counter()
for f in bm.faces:
    uv = sum((l[uvl].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
    c = comp[f.verts[0].index]
    faces_in[c] += 1
    if is_hair(px[min(H - 1, int(uv.y * H)), min(W - 1, int(uv.x * W))]): hairy[c] += 1
zN = (arm.matrix_world @ arm.data.bones['neck'].head_local).z
hair_parts = [c for c in range(nc) if faces_in[c] and hairy[c] / faces_in[c] > 0.6]
for c in hair_parts:
    z = WP[comp == c][:, 2]; print('  hair part', c, faces_in[c], 'faces, z', z.min().round(3), '..', z.max().round(3))
# hair never reaches below the hips: anything brown down there is a shoe sole or a shadow in the denim
hair_parts = [c for c in hair_parts if WP[comp == c][:, 2].max() > zN - 0.3]
# brows and lashes are hair-coloured too; they sit on the head anyway, so taking them is harmless
hv = np.where(np.isin(comp, hair_parts))[0]
print('PARTS', nc, 'HAIR PARTS', len(hair_parts), len(hv), 'verts', 'z', WP[hv][:, 2].min().round(3) if len(hv) else None, '..', round(zN, 3))

# ---- 1. hair weights: head above the neck, fading to the chest 16 cm below it
chest = 'Spine' if 'Spine' in arm.data.bones else 'Spine01'
gH = body.vertex_groups['Head']; gC = body.vertex_groups[chest]
dl = body.data.vertices
for i in hv:
    i = int(i)
    for g in list(dl[i].groups): body.vertex_groups[g.group].remove([i])
    k = min(1.0, max(0.0, (WP[i][2] - (zN - 0.16)) / 0.16)); k = k * k * (3 - 2 * k)
    if k > 0: gH.add([i], k, 'REPLACE')
    if k < 1: gC.add([i], 1 - k, 'REPLACE')
bm.free()

# ---- 2. clips
walk.name = 'Walk'; walk.use_fake_user = True
FPS = sc.render.fps
def upd(): bpy.context.view_layer.update()
def rest():
    for pb in P: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
def rot(name, axis, deg):
    if not deg: return
    upd(); pb = P[name]; h = pb.matrix.translation.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ pb.matrix
    upd()
def move(name, v):
    upd(); pb = P[name]; m = pb.matrix.copy(); m.translation += Vector(v); pb.matrix = m; upd()
la = arm.data.bones['LeftForeArm'].head_local - arm.data.bones['LeftArm'].head_local
REST_DOWN = math.degrees(math.atan2(-la.z, abs(la.x)))
def arms(down=72, fwd=0.0, elbow=12, fwd_r=None, elbow_r=None):
    d = down - REST_DOWN
    rot('LeftArm', 'Y', d); rot('RightArm', 'Y', -d)
    rot('LeftArm', 'X', -fwd); rot('RightArm', 'X', -(fwd if fwd_r is None else fwd_r))
    rot('LeftForeArm', 'X', -elbow); rot('RightForeArm', 'X', -(elbow if elbow_r is None else elbow_r))
def bake(name, seconds, pose):
    n = max(2, round(seconds * FPS)) + 1; frames = []
    for i in range(n):
        arm.animation_data.action = None; rest(); upd(); pose(i / (n - 1))
        frames.append({pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in P})
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data.action = act
    for i, fr in enumerate(frames):
        for pb in P:
            pb.location, pb.rotation_quaternion = fr[pb.name]
            pb.keyframe_insert('location', frame=1 + i); pb.keyframe_insert('rotation_quaternion', frame=1 + i)
S = lambda t, k=1: math.sin(t * 2 * math.pi * k)
THIGH = P['LeftUpLeg'].bone.head_local.z - P['LeftLeg'].bone.head_local.z
def idle(t):
    move('Hips', (0, 0, -0.6 + 0.6 * S(t)))
    rot('Spine01', 'X', 1.5 * S(t)); arms(72 - 2 * S(t))
    rot('Head', 'X', 2 * S(t + 0.15)); rot('Head', 'Z', 3 * S(t, 1))
def sit(t):
    rot('LeftUpLeg', 'X', -88); rot('RightUpLeg', 'X', -88)
    rot('LeftLeg', 'X', 88); rot('RightLeg', 'X', 88)
    move('Hips', (0, 0, -THIGH)); arms(70, 30, 30)
    rot('Head', 'X', 2 * S(t))
def talk(t):
    idle(t); rot('RightArm', 'X', -(25 + 15 * S(t, 2))); rot('RightForeArm', 'X', -35); rot('Head', 'Z', 6 * S(t))
bake('Idle', 2.0, idle)
bake('Sit', 2.0, sit)
bake('Talk', 2.0, talk)
arm.animation_data.action = bpy.data.actions['Idle']
for a in list(bpy.data.actions):
    if a.name not in ('Idle', 'Walk', 'Sit', 'Talk'): bpy.data.actions.remove(a)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animation_mode='ACTIONS', export_yup=True,
                          export_image_format='JPEG', export_jpeg_quality=88)
print('BUILT', out, [a.name for a in bpy.data.actions])
