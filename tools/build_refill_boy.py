"""Test build: the Meshy-rigged textured-fringe boy (design/art-direction/meshy_boy_v1) as a game character.

Takes Meshy's rigged walking GLB (humanoid rig: Hips, Spine.., Head, Left/Right Arm/ForeArm/Hand, Up/Leg/Foot) and
adds the clips the game asks for (manifest `animations`), posed in code in armature space:
Idle, Walk (Meshy's own cycle), Carry, Sit, Work, Talk, Cheer.

    blender -b --python tools/build_refill_boy.py -- <boy_walking.glb> <out.glb>
"""
import bpy, math, os, sys, tempfile
import numpy as np
from mathutils import Matrix, Vector

src, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)   # Meshy's stray icosphere
arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]
P = arm.pose.bones
for pb in P: pb.rotation_mode = 'QUATERNION'

# The material, to the house look (tools/build_character.py): Meshy bakes the browns about half as bright as the concept
# (sRGB luma ~55 against ~77, skin about the same), so lift the darks with a gamma on luma (hue kept, a touch more
# colour), then a soft vinyl roughness and the same self-glow as the rest of the cast so the shaded side doesn't sink.
LIFT, SAT, ROUGHNESS, GLOW = 0.8, 1.08, 0.55, 0.18
for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    link = bsdf and next((l for l in mat.node_tree.links if l.to_socket == bsdf.inputs['Base Color']), None)
    if not link or link.from_node.type != 'TEX_IMAGE': continue
    img = link.from_node.image
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    rgb = px[:, :3]
    l = np.maximum(rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32), 1e-4)[:, None]
    rgb = (l + (rgb - l) * SAT) * (np.power(l, LIFT) / l)
    px[:, :3] = np.clip(rgb, 0, 1)
    # the imported image is packed (a reload would bring the old pixels back), so write a new one and use that
    path = os.path.join(tempfile.gettempdir(), 'refill_boy_base.png')
    new = bpy.data.images.new('RefillBoyBase', img.size[0], img.size[1])
    new.pixels[:] = px.ravel()
    new.filepath_raw = path; new.file_format = 'PNG'; new.save()
    link.from_node.image = bpy.data.images.load(path)
    bsdf.inputs['Roughness'].default_value = ROUGHNESS
    mat.node_tree.links.new(link.from_socket, bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = GLOW
    print('MATERIAL', mat.name, img.size[:], 'lifted')

walk = arm.animation_data.action
walk.name = 'Walk'; walk.use_fake_user = True
w0, w1 = walk.frame_range
FPS = sc.render.fps


def upd(): bpy.context.view_layer.update()


def rest():
    for pb in P:
        pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)


def rot(name, axis, deg):
    """Turn a bone about an armature-space axis (Z up, character faces -Y, its left is +X) round its own head."""
    if not deg: return
    upd(); pb = P[name]; h = pb.matrix.translation.copy()
    pb.matrix = Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ pb.matrix
    upd()


def move(name, v):
    upd(); pb = P[name]; m = pb.matrix.copy(); m.translation += Vector(v); pb.matrix = m; upd()


def arms(down=72, fwd=0.0, elbow=12, fwd_r=None, elbow_r=None):
    rot('LeftArm', 'Y', down); rot('RightArm', 'Y', -down)
    rot('LeftArm', 'X', -fwd); rot('RightArm', 'X', -(fwd if fwd_r is None else fwd_r))
    rot('LeftForeArm', 'X', -elbow); rot('RightForeArm', 'X', -(elbow if elbow_r is None else elbow_r))


def bake(name, seconds, pose, base=None):
    n = max(2, round(seconds * FPS)) + 1
    frames = []
    for i in range(n):
        t = i / (n - 1)
        if base:
            arm.animation_data.action = base
            f = w0 + t * (w1 - w0); sc.frame_set(int(f), subframe=f - int(f))
        else:
            arm.animation_data.action = None; rest()
        upd(); pose(t)
        frames.append({pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in P})
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data.action = act
    for i, fr in enumerate(frames):
        for pb in P:
            pb.location, pb.rotation_quaternion = fr[pb.name]
            pb.keyframe_insert('location', frame=1 + i); pb.keyframe_insert('rotation_quaternion', frame=1 + i)
    return act


S = lambda t, k=1: math.sin(t * 2 * math.pi * k)
THIGH = P['LeftUpLeg'].bone.head_local.z - P['LeftLeg'].bone.head_local.z


def idle(t):
    move('Hips', (0, 0, -0.6 + 0.6 * S(t)))
    rot('Spine01', 'X', 1.5 * S(t)); arms(72 - 2 * S(t))
    rot('Head', 'X', 2 * S(t + 0.15)); rot('Head', 'Z', 3 * S(t, 1))


def carry(t):   # on top of Meshy's walk: its swinging arms go back to rest first, then hold the tray out front
    for s in ('Left', 'Right'):
        for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand'):
            P[s + b].rotation_quaternion = (1, 0, 0, 0)
    arms(80, 45, 40)


def sit(t):
    rot('LeftUpLeg', 'X', -88); rot('RightUpLeg', 'X', -88)
    rot('LeftLeg', 'X', 88); rot('RightLeg', 'X', 88)
    move('Hips', (0, 0, -THIGH)); arms(70, 30, 30)
    rot('Head', 'X', 2 * S(t))


def work(t):
    move('Hips', (0, 0, -0.4 + 0.4 * S(t, 2)))
    arms(80, 40 + 12 * S(t, 2), 45, fwd_r=40 - 12 * S(t, 2))
    rot('Head', 'X', -8)


def talk(t):
    idle(t)
    rot('RightArm', 'X', -(25 + 15 * S(t, 2))); rot('RightForeArm', 'X', -35)
    rot('Head', 'Z', 6 * S(t))


def cheer(t):
    move('Hips', (0, 0, 4 * max(0, S(t, 2))))
    rot('LeftArm', 'Y', -55 - 10 * S(t, 2)); rot('RightArm', 'Y', 55 + 10 * S(t, 2))
    rot('Head', 'X', -6)


bake('Idle', 2.0, idle)
bake('Carry', (w1 - w0) / FPS, carry, base=walk)
bake('Sit', 2.0, sit)
bake('Work', 1.0, work)
bake('Talk', 2.0, talk)
bake('Cheer', 1.0, cheer)
arm.animation_data.action = bpy.data.actions['Idle']
for a in list(bpy.data.actions):
    if a.name not in ('Idle', 'Walk', 'Carry', 'Sit', 'Work', 'Talk', 'Cheer'): bpy.data.actions.remove(a)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animation_mode='ACTIONS', export_yup=True)
print('BUILT', out, [a.name for a in bpy.data.actions])
