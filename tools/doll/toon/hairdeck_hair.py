# -*- coding: utf-8 -*-
"""Put HairDeck hair cards on the paper doll (test: design/paper_doll/hairdeck, from turnaround_v1's front view).

usage: blender -b -P hairdeck_hair.py -- [--src hair_seed1.glb] [--out hair.blend] [--tip 2.78] [--fit 1.0]

HairDeck (github.com/hyz317/HairDeck) gives `hair_cards` (one flat-coloured mesh of thin cards) and a
`head_proxy` ball in the same space. The ball is the ruler: its width and chin are matched to the doll's face
(doll_model.py, before its head grow: face 0.96 wide, chin at z 2.50, front at y -0.44), the hair follows;
--fit < 1 makes the ball (and so the hair) that much smaller than the face.
Each card is one island; cards that start above the skull become the ahoge so they spring on its pivot.
Ombré by height like meshy_hair.py (hair / hair_tip materials). Writes "hair_meshy" (+ "hair_meshy_ahoge")
into --out, the same format meshy_hair.py writes, for doll_model.py --hair hairdeck --hair-src <out>.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
arg = lambda k, d: ARGV[ARGV.index(k) + 1] if k in ARGV else d
SRC = arg("--src", os.path.join(REPO, "design", "paper_doll", "hairdeck", "hair_seed1.glb"))
OUT = arg("--out", os.path.join(REPO, "design", "paper_doll", "hairdeck", "doll", "hair.blend"))
TIP_Z = float(arg("--tip", "2.78"))          # doll-space height where the caramel tips begin
FIT = float(arg("--fit", "1.0"))
FACE_W, CHIN_Z, FRONT_Y = 0.96, 2.50, -0.44

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
obs = {o.name: o for o in bpy.context.scene.objects if o.type == "MESH"}
hair, head = obs["hair_cards"], obs["head_proxy"]
for o in (hair, head):
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
hc = np.array([v.co for v in head.data.vertices])
lo, hi = hc.min(0), hc.max(0)
s = FACE_W * FIT / (hi[0] - lo[0])
fit = (Matrix.Translation((0, FRONT_Y, CHIN_Z)) @ Matrix.Scale(s, 4)
       @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -lo[1], -lo[2])))
me = hair.data
me.transform(fit)
skull_top = CHIN_Z + (hi[2] - lo[2]) * s
print(f"scale {s:.2f}; head proxy {hi - lo}; skull top z {skull_top:.2f}")

# ombré: a soft wave round the head, as in meshy_hair.py
me.materials.clear()
for name in ("hair", "hair_tip"):
    me.materials.append(bpy.data.materials.new(name))
for p in me.polygons:
    c = p.center
    p.material_index = int(c.z < TIP_Z + 0.035 * math.sin(math.atan2(c.y, c.x) * 5))
    p.use_smooth = True

# split the cards (islands) that rise above the skull off as the ahoge
bm = bmesh.new()
bm.from_mesh(me)
seen, ahoge = set(), []
for f in bm.faces:
    if f.index in seen:
        continue
    stack, isl = [f], []
    seen.add(f.index)
    while stack:
        g = stack.pop()
        isl.append(g)
        for e in g.edges:
            for h in e.link_faces:
                if h.index not in seen:
                    seen.add(h.index)
                    stack.append(h)
    zs = [v.co.z for g in isl for v in g.verts]
    if min(zs) > skull_top - 0.12 and max(zs) > skull_top + 0.15:
        ahoge.append(isl)
print("ahoge cards", len(ahoge))
if ahoge:
    abm = bm.copy()
    keep = {f.index for isl in ahoge for f in isl}
    bmesh.ops.delete(abm, geom=[f for f in abm.faces if f.index not in keep], context="FACES")
    bmesh.ops.delete(abm, geom=[v for v in abm.verts if not v.link_faces], context="VERTS")
    ame = bpy.data.meshes.new("hair_meshy_ahoge")
    abm.to_mesh(ame)
    abm.free()
    ame.materials.append(me.materials[0])
    ame.materials.append(me.materials[1])
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("hair_meshy_ahoge", ame))
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for isl in ahoge for f in isl], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
bm.to_mesh(me)
bm.free()

for uv in list(me.uv_layers):
    me.uv_layers.remove(uv)
hair.name = me.name = "hair_meshy"
bpy.data.objects.remove(head)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
co = np.array([v.co for v in me.vertices])
print("HAIR DONE", OUT, len(me.polygons), "faces; bbox", co.min(0).round(2), co.max(0).round(2))
