"""A Meshy-rigged cast member, rebuilt to the cast look (pilot: tall_girl_c, 2026-12-08).

    blender -b --python tools/cast/build_meshy_char.py -- <rigged_walking.glb> <face_decal.png> <out.glb> [debug_dir]

1. Palette: Meshy (meshy-n1) bakes every colour darker and redder than the concept. Each texel goes to its nearest
   Meshy cluster and takes that cluster's DESIGNED colour (sampled from the turnaround), so the body is flat
   palette colour again, the way the ink cast is painted. Light and outline come from the toon pipeline, not paint.
2. Face: Meshy paints the eyes into the texture (no expressions, and it drops small parts like the mouth). The face
   patches and the separate eye parts are filled with skin, and a thin face mesh 2 mm over the face carries a drawn
   expression sheet (tools/cast/face_sheet.py): 2x2 cells, the game shifts the UV to pick one.
3. Hair: Meshy's auto-weights hang the long hair on the arms and legs (it swings with every step). Hair parts are
   re-weighted to the head, fading to the chest below the neck.
4. Clips: Meshy's Walk, plus Idle / Carry / Sit / Work / Talk / Cheer posed in code (as tools/build_refill_boy.py).
The numbers for one character live in CFG.
"""
import bpy, bmesh, math, os, sys, tempfile
import numpy as np
from collections import Counter
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, face_png, out = args[:3]
dbg = args[3] if len(args) > 3 else None

CFG = {
    # (Meshy cluster colour, designed colour), sRGB 0-255. Clusters from k-means of the Meshy texture, designed
    # colours from k-means of the turnaround (design/characters/meshy_girl_c).
    'palette': [
        ((89, 45, 38), (116, 74, 64)),      # hair
        ((71, 35, 27), (94, 60, 52)),       # hair, inner
        ((232, 222, 205), (250, 240, 221)), # cream knit
        ((220, 209, 196), (238, 227, 212)), # cream, the shaded knit
        ((227, 221, 211), (248, 243, 233)), # off-white top
        ((246, 244, 243), (252, 250, 246)), # white
        ((226, 177, 152), (250, 212, 186)), # skin
        ((233, 185, 160), (250, 212, 186)), # skin
        ((27, 41, 68), (62, 77, 110)),      # navy skirt
        ((43, 57, 89), (84, 100, 136)),     # navy jacket tied round the waist
        ((114, 148, 189), (137, 178, 219)), # sky blue
        ((183, 178, 178), (214, 208, 203)), # silver
        ((174, 162, 157), (196, 188, 184)), # silver, shade
        ((157, 121, 87), (186, 140, 92)),   # amber
        ((200, 150, 55), (234, 184, 74)),   # gold ear cup
        ((32, 26, 28), (48, 40, 42)),       # ink: choker, lash
    ],
    'skin': (250, 212, 186),
    'hair': {(116, 74, 64), (94, 60, 52)},
    # the face, in metres (rest pose, Blender world: x her left, -y her front, z up), measured on a front render
    'face_box': (-0.155, 0.155, 0.83, 1.07),   # x0 x1 z0 z1 of the face mesh
    'eye_z': 0.9425, 'eye_x': 0.0,             # where the drawn eyes' centre lands
    'cell_m': 0.326,                           # one sheet cell is this wide on the face
    'cell_eye': (0.4976, 0.4864),              # the eyes' centre in a cell (fraction, from the top-left)
    'face_lift': 0.002,                        # face mesh offset along the normal (m)
}


def srgb2lin(c): c = np.asarray(c, np.float32) / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin2srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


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
print('CHAIN', ' > '.join(b.name + '(' + (b.parent.name if b.parent else '-') + ')' for b in arm.data.bones if b.name.startswith(('Spine', 'neck', 'Head', 'Hips'))))

mat = body.data.materials[0]; mat.name = 'Body'
tex_node = next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
img = tex_node.image
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)   # linear? glTF base colour images are sRGB data
srgb = px[..., :3].copy()   # Blender keeps sRGB bytes as floats 0-1 in .pixels for sRGB images

# ---- 1. palette
src_c = np.array([p[0] for p in CFG['palette']], np.float32) / 255
dst_c = np.array([p[1] for p in CFG['palette']], np.float32) / 255
flat = srgb.reshape(-1, 3)
lab = np.empty(len(flat), np.int32)
for i in range(0, len(flat), 1 << 18):
    d = ((flat[i:i + (1 << 18), None, :] - src_c[None]) ** 2).sum(-1)
    lab[i:i + (1 << 18)] = d.argmin(1)
pad = flat.max(1) < 0.05   # the black gutter between UV islands stays
newc = dst_c[lab]; newc[pad] = flat[pad]
srgb = newc.reshape(H, W, 3)
print('PALETTE', Counter(lab[~pad].tolist()).most_common(6))

# ---- parts (connected components) with their colour, bounds and main bone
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
gname = {g.index: g.name for g in body.vertex_groups}
dl = body.data.vertices
def top_bone(i):
    g = max(dl[i].groups, key=lambda g: g.weight, default=None); return gname[g.group] if g else None
skin = tuple(np.array(CFG['skin']) / 255)
parts = []
for c in range(nc):
    vs = np.where(comp == c)[0]
    cols = Counter()
    for f in {f for i in vs for f in bm.verts[int(i)].link_faces}:
        uv = sum((l[uvl].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
        k = tuple((np.round(srgb[min(H - 1, int(uv.y * H)), min(W - 1, int(uv.x * W))] * 255)).astype(int).tolist())
        cols[k] += 1
    bones = Counter(top_bone(int(i)) for i in vs)
    lo, hi = WP[vs].min(0), WP[vs].max(0)
    parts.append(dict(id=c, vs=vs, col=cols.most_common(1)[0][0] if cols else None, bone=bones.most_common(1)[0][0], lo=lo, hi=hi))

x0, x1, z0, z1 = CFG['face_box']
def in_face(p): return p['bone'] in ('Head', 'headfront') and p['lo'][0] > x0 - 0.02 and p['hi'][0] < x1 + 0.02 \
    and p['lo'][2] > z0 - 0.06 and p['hi'][2] < z1 + 0.02 and p['lo'][1] < -0.09
INK = tuple(CFG['palette'][-1][1])
def is_brow(p): return p['col'] in CFG['hair'] and (p['hi'][2] - p['lo'][2]) < 0.035 and (p['hi'][0] - p['lo'][0]) < 0.08
# skin patches, the eyes (ink-coloured parts) and the brows (small hair-coloured parts); never strands or clips
face_parts = [p for p in parts if in_face(p) and (p['col'] in (CFG['skin'], INK) or is_brow(p))]
hair_parts = [p for p in parts if p['col'] in CFG['hair'] and p not in face_parts]
print('FACE PARTS', [(p['id'], p['col'], p['lo'].round(3).tolist(), p['hi'].round(3).tolist()) for p in face_parts])
print('HAIR PARTS', len(hair_parts), sum(len(p['vs']) for p in hair_parts), 'verts')

# ---- 2a. fill the face parts with skin, in texture space (each triangle rasterised, then grown 3 px over seams)
mask = np.zeros((H, W), bool)
face_set = {int(i) for p in face_parts for i in p['vs']}
for f in bm.faces:
    if f.verts[0].index not in face_set: continue
    uv = [l[uvl].uv for l in f.loops]
    for t in range(1, len(uv) - 1):
        a, b, c = (np.array([u.x * W, u.y * H]) for u in (uv[0], uv[t], uv[t + 1]))
        lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        xs, ys = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0] + 1, W)), np.arange(max(lo[1], 0), min(hi[1] + 1, H)))
        p = np.stack([xs + 0.5, ys + 0.5], -1)
        v0, v1, v2 = b - a, c - a, p - a
        den = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(den) < 1e-9: continue
        s = (v2[..., 0] * v1[1] - v1[0] * v2[..., 1]) / den; tt = (v0[0] * v2[..., 1] - v2[..., 0] * v0[1]) / den
        ins = (s >= -0.02) & (tt >= -0.02) & (s + tt <= 1.02)
        mask[ys[ins], xs[ins]] = True
for _ in range(3):
    mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
srgb[mask] = skin
print('FACE FILL', int(mask.sum()), 'texels')

# write the new base colour
px[..., :3] = srgb
path = os.path.join(tempfile.gettempdir(), 'cast_body_base.png')
new = bpy.data.images.new('BodyBase', W, H); new.pixels[:] = px.ravel()
new.filepath_raw = path; new.file_format = 'PNG'; new.save()
tex_node.image = bpy.data.images.load(path); tex_node.image.pack()
bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Roughness'].default_value = 0.6
if dbg:
    from shutil import copy; copy(path, os.path.join(dbg, 'body_flat.png'))

# ---- 2b. the face mesh: the face patches' front faces, lifted 2 mm, planar UV onto the sheet's top-left cell
cell, (ex, ey) = CFG['cell_m'], CFG['cell_eye']
face_faces = [f for f in bm.faces if f.verts[0].index in face_set
              and all(x0 <= WP[v.index][0] <= x1 and z0 <= WP[v.index][2] <= z1 for v in f.verts)
              and (mw.to_3x3() @ f.normal).normalized().y < -0.15]
fb = bmesh.new(); vmap = {}
inv = mw.inverted()
lift = CFG['face_lift'] / mw.to_scale()[0]
for f in face_faces:
    for v in f.verts:
        if v.index not in vmap: vmap[v.index] = fb.verts.new(v.co + v.normal * lift)
    fb.faces.new([vmap[v.index] for v in f.verts])
fb.verts.ensure_lookup_table()
fuv = fb.loops.layers.uv.new('UVMap')
for f in fb.faces:
    for l in f.loops:
        w = mw @ l.vert.co
        u = ex + (w.x - CFG['eye_x']) / cell
        vt = ey + (CFG['eye_z'] - w.z) / cell
        l[fuv].uv = (u * 0.5, 0.5 + (1 - vt) * 0.5)   # the neutral cell, top-left of the 2x2 sheet
fme = bpy.data.meshes.new('Face'); fb.to_mesh(fme); fb.free()
face = bpy.data.objects.new('Face', fme); sc.collection.objects.link(face)
face.parent = arm; face.matrix_world = body.matrix_world.copy()
vg = face.vertex_groups.new(name='Head'); vg.add(list(range(len(fme.vertices))), 1.0, 'REPLACE')
mod = face.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
fmat = bpy.data.materials.new('Face'); fmat.use_nodes = True
fn = fmat.node_tree.nodes; fbsdf = fn['Principled BSDF']
ft = fn.new('ShaderNodeTexImage'); ft.image = bpy.data.images.load(os.path.abspath(face_png)); ft.image.pack()
ft.interpolation = 'Linear'
fmat.node_tree.links.new(ft.outputs['Color'], fbsdf.inputs['Base Color'])
fmat.node_tree.links.new(ft.outputs['Alpha'], fbsdf.inputs['Alpha'])
fmat.blend_method = 'CLIP' if hasattr(fmat, 'blend_method') else None
try: fmat.surface_render_method = 'DITHERED'
except Exception: pass
fme.materials.append(fmat)
print('FACE MESH', len(fme.polygons), 'faces')

# ---- 3. hair weights: head above the neck, fading to the chest 16 cm below it
zN = (arm.matrix_world @ arm.data.bones['neck'].head_local).z
chest = 'Spine' if 'Spine' in arm.data.bones else 'Spine01'
gH = body.vertex_groups['Head']; gC = body.vertex_groups[chest]
hv = [int(i) for p in hair_parts for i in p['vs']]
for i in hv:
    for g in list(dl[i].groups):
        body.vertex_groups[g.group].remove([i])
    z = WP[i][2]
    k = min(1.0, max(0.0, (z - (zN - 0.16)) / 0.16)); k = k * k * (3 - 2 * k)
    if k > 0: gH.add([i], k, 'REPLACE')
    if k < 1: gC.add([i], 1 - k, 'REPLACE')
print('HAIR WEIGHTS', len(hv), 'verts, neck z', round(zN, 3), 'chest', chest)
bm.free()

# ---- 4. clips (as tools/build_refill_boy.py): code-posed in armature space
walk.name = 'Walk'; walk.use_fake_user = True
w0, w1 = walk.frame_range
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
# A-pose rig: how far the upper arm already hangs below level, so 'down' means the same as on the T-posed boy
la = arm.data.bones['LeftForeArm'].head_local - arm.data.bones['LeftArm'].head_local
REST_DOWN = math.degrees(math.atan2(-la.z, abs(la.x)))
print('ARM REST below level', round(REST_DOWN, 1))
def arms(down=72, fwd=0.0, elbow=12, fwd_r=None, elbow_r=None):
    d = down - REST_DOWN
    rot('LeftArm', 'Y', d); rot('RightArm', 'Y', -d)
    rot('LeftArm', 'X', -fwd); rot('RightArm', 'X', -(fwd if fwd_r is None else fwd_r))
    rot('LeftForeArm', 'X', -elbow); rot('RightForeArm', 'X', -(elbow if elbow_r is None else elbow_r))
def bake(name, seconds, pose, base=None):
    n = max(2, round(seconds * FPS)) + 1; frames = []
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
def carry(t):
    for s in ('Left', 'Right'):
        for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand'): P[s + b].rotation_quaternion = (1, 0, 0, 0)
    arms(80, 45, 40)
def sit(t):
    rot('LeftUpLeg', 'X', -88); rot('RightUpLeg', 'X', -88)
    rot('LeftLeg', 'X', 88); rot('RightLeg', 'X', 88)
    move('Hips', (0, 0, -THIGH)); arms(70, 30, 30)
    rot('Head', 'X', 2 * S(t))
def work(t):
    move('Hips', (0, 0, -0.4 + 0.4 * S(t, 2)))
    arms(80, 40 + 12 * S(t, 2), 45, fwd_r=40 - 12 * S(t, 2)); rot('Head', 'X', -8)
def talk(t):
    idle(t); rot('RightArm', 'X', -(25 + 15 * S(t, 2))); rot('RightForeArm', 'X', -35); rot('Head', 'Z', 6 * S(t))
def cheer(t):
    move('Hips', (0, 0, 4 * max(0, S(t, 2))))
    up = 55 + 10 * S(t, 2) + REST_DOWN   # from the A-pose rest up to 55-65 degrees above level
    rot('LeftArm', 'Y', -up); rot('RightArm', 'Y', up); rot('Head', 'X', -6)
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
