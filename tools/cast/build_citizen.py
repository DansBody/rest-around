"""An Order citizen from Meshy's rigged walking GLB: optional texture swap (a painted-over base colour), JPEG, 'Walk'.

    blender -b --python tools/cast/build_citizen.py -- <walking.glb> <base_color.png | -> <out.glb> [coat=lo-hi] [tuck=k] [stride=k]

coat=lo-hi: a long coat. Meshy's auto-weights hang a coat's skirt on the thighs and shins, so every stride tears it into
shards. Below the hips, leg-weighted vertices of the mesh's loose shells whose median texture luminance (sRGB 0-1) lies
in lo-hi (the coat, not the trousers or shoes) are moved mostly onto the Hips: the skirt swings a little with the legs and stays whole.
tuck=k (with coat): the trousers under the coat (darker than the coat, below the hips, above the ankles) are pulled in
toward their leg bone, to k of their width, so a leg swinging back stays inside the coat instead of poking through it
(2026-12-09 clip check, tools/cast/clip_check.py: the office worker's trousers showed through the coat's back).
stride=k: the thighs' and shins' walk rotations scaled to k (smaller steps; a long coat walks short).
swing=k: how much of the legs' motion the coat's hem keeps (default 0.35; lower tears less between the legs).
"""
import bpy, sys
args = sys.argv[sys.argv.index('--') + 1:]
src, tex, out = args[:3]
coat = next((tuple(map(float, a[5:].split('-'))) for a in args[3:] if a.startswith('coat=')), None)
tuck = next((float(a[5:]) for a in args[3:] if a.startswith('tuck=')), None)
stride = next((float(a[7:]) for a in args[3:] if a.startswith('stride=')), None)
swing = next((float(a[6:]) for a in args[3:] if a.startswith('swing=')), 0.35)   # most of the legs' motion the hem keeps
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and o.parent is None: bpy.data.objects.remove(o)   # Meshy's stray icosphere
if tex != '-':
    img = bpy.data.images.load(tex); img.name = 'citizen_base'
    for m in bpy.data.materials:
        if not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE': n.image = img
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
if coat:
    import numpy as np
    body = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    me = body.data; img = next(n.image for n in body.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    W, H = img.size; px = np.array(img.pixels[:], np.float32).reshape(H, W, 4)
    uv = me.uv_layers.active.data
    lum = np.zeros(len(me.vertices)); cnt = np.zeros(len(me.vertices))
    for poly in me.polygons:
        for li in poly.loop_indices:
            u, v = uv[li].uv; c = px[min(H - 1, int(v * H)), min(W - 1, int(u * W))]
            vi = me.loops[li].vertex_index; lum[vi] += 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; cnt[vi] += 1
    lum /= np.maximum(cnt, 1)
    # Meshy's smart topology splits the body into ~100 loose shells; a coat shell has dark shaded folds but a coat-grey
    # median, so the coat and the trousers are told apart per shell (its median luminance), not per vertex (2026-12-09:
    # per vertex left the coat's shaded folds on the legs, which tore the hem)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    comp = -np.ones(len(bm.verts), int); nc = 0
    for v0 in bm.verts:
        if comp[v0.index] >= 0: continue
        st = [v0]; comp[v0.index] = nc
        while st:
            x = st.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if comp[y.index] < 0: comp[y.index] = nc; st.append(y)
        nc += 1
    bm.free()
    gname0 = {g.index: g.name for g in body.vertex_groups}
    def dom(i):
        g = max(me.vertices[i].groups, key=lambda g: g.weight, default=None)
        return gname0[g.group] if g else ''
    shell_lum = np.array([np.median(lum[comp == c]) for c in range(nc)])
    shell_foot = np.array([np.mean([('Foot' in dom(i) or 'Toe' in dom(i)) for i in np.where(comp == c)[0]]) for c in range(nc)])
    is_coat = (coat[0] <= shell_lum[comp]) & (shell_lum[comp] <= coat[1]) & (shell_foot[comp] < 0.5)
    is_trouser = (shell_lum[comp] < coat[0]) & (shell_foot[comp] < 0.5)
    mw = body.matrix_world
    zH = (arm.matrix_world @ arm.data.bones['Hips'].head_local).z
    gname = {g.index: g.name for g in body.vertex_groups}; gHips = body.vertex_groups['Hips']
    LEGS = ('LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg')
    n = 0
    for v in me.vertices:
        if not is_coat[v.index] or (mw @ v.co).z > zH: continue
        ws = {gname[g.group]: g.weight for g in v.groups}
        if not ws or max(ws, key=ws.get) not in LEGS: continue
        leg = sum(w for b, w in ws.items() if b in LEGS)
        # the further down the skirt, the more it trails the legs (a coat's hem swings), but never more than 35 %
        keep = swing * min(1.0, max(0.0, (zH - (mw @ v.co).z) / zH))
        for g in v.groups:
            if gname[g.group] in LEGS: g.weight *= keep
        gHips.add([v.index], leg * (1 - keep) + ws.get('Hips', 0), 'REPLACE'); n += 1
    print('COAT', n, 'verts onto the hips, hips z', round(zH, 3))
    if tuck:
        from mathutils import Vector
        inv = mw.inverted(); aw = arm.matrix_world
        zA = max((aw @ arm.data.bones[b].head_local).z for b in ('LeftFoot', 'RightFoot')) - 0.02   # the cuffs too: they show at the hem
        n = 0
        for v in me.vertices:
            p = mw @ v.co
            if not is_trouser[v.index] or p.z > zH - 0.02 or p.z < zA: continue
            ws = {gname[g.group]: g.weight for g in v.groups}
            if not ws: continue
            b = max(ws, key=ws.get)
            if b not in LEGS: continue
            bn = arm.data.bones[b]; h, t = aw @ bn.head_local, aw @ bn.tail_local
            d = t - h; k = max(0.0, min(1.0, (p - h).dot(d) / d.length_squared)); c = h + d * k
            v.co = inv @ (c + (p - c) * tuck); n += 1
        print('TUCK', n, 'trouser verts pulled in to', tuck)
print('BONES', [b.name for b in arm.data.bones])
act = bpy.data.actions[0]; act.name = 'Walk'
def fcurves(a):   # Blender 5 keeps an action's curves in its layers' channel bags
    if hasattr(a, 'fcurves'): return list(a.fcurves)
    return [fc for l in a.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
if stride:
    from mathutils import Quaternion
    for b in ('LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'):
        fq = sorted((fc for fc in fcurves(act) if fc.data_path == f'pose.bones["{b}"].rotation_quaternion'), key=lambda f: f.array_index)
        if len(fq) != 4: print('STRIDE skip', b); continue
        for i in range(len(fq[0].keyframe_points)):
            q = Quaternion([fc.keyframe_points[i].co[1] for fc in fq]); q = Quaternion().slerp(q, stride)
            for j, fc in enumerate(fq):
                kp = fc.keyframe_points[i]; kp.co[1] = q[j]; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
        for fc in fq: fc.update()
    print('STRIDE', stride)
# root motion check: the hips' location curve
import itertools
for fc in act.fcurves if hasattr(act, 'fcurves') else []:
    if 'Hips' in fc.data_path and 'location' in fc.data_path:
        ks = [k.co[1] for k in fc.keyframe_points]; print('HIPS', fc.array_index, round(min(ks), 3), round(max(ks), 3))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_image_format='JPEG', export_jpeg_quality=88)
print('OUT', out)
