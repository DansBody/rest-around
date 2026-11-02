"""The cart's standing table and the standing spot that goes with it (the one-person cart: guests drink standing).

    blender -b --factory-startup -t 2 --python tools/blender/stand_table.py -- <abs out dir>

stand_table: a bistro bar table, round wooden top on a dark pedestal with a foot ring, tall enough to lean on.
stand_spot: a denim mat on the floor with two cream footprints, toes toward the table (the spot's front, glTF +Z).
Flat colours, no textures. Copy the .gltf/.bin pairs into assets/models/cafe/.
"""
import math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import Kit  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1]
TOP = 1.45   # the table top's height (the café table is 1.0)

k = Kit({'wood': '#b98a5e', 'edge': '#8a5f3c', 'metal': '#2f3237'})
# top: a thick round slab with a darker rim
k.lathe([(0, TOP), (0.6, TOP), (0.62, TOP - 0.02), (0.62, TOP - 0.05), (0.6, TOP - 0.07), (0, TOP - 0.07)], 'wood', seg=40)
k.lathe([(0.615, TOP - 0.018), (0.632, TOP - 0.035), (0.615, TOP - 0.055)], 'edge', seg=40)
# pedestal: a collar under the top, the pole, a foot ring and a heavy round foot
k.lathe([(0, TOP - 0.07), (0.14, TOP - 0.07), (0.14, TOP - 0.11), (0.06, TOP - 0.16), (0, TOP - 0.16)], 'metal', seg=24)
k.lathe([(0.045, 0.1), (0.045, TOP - 0.15)], 'metal', seg=16)
k.lathe([(0.3, 0.37), (0.32, 0.4), (0.3, 0.43), (0.27, 0.4), (0.3, 0.37)], 'metal', seg=32)   # the foot ring
for a in range(4):   # its four spokes
    c, s = math.cos(math.pi / 2 * a + math.pi / 4), math.sin(math.pi / 2 * a + math.pi / 4)
    k.tube([(c * 0.04, s * 0.04, 0.4), (c * 0.29, s * 0.29, 0.4)], 0.016, 'metal', sides=8)
k.lathe([(0, 0.0), (0.36, 0.0), (0.37, 0.02), (0.33, 0.06), (0.12, 0.1), (0, 0.1)], 'metal', seg=32)
k.finish('stand_table', out, max_tris=6000, max_bytes=300_000,
         previews=[('a.png', (0, 0, 0.8), -30, 15, 4.0), ('b.png', (0, 0, 0.8), 40, 35, 4.0)])

k = Kit({'mat': '#3f5fa6', 'print': '#f3ead8'})
k.lathe([(0, 0.0), (0.4, 0.0), (0.42, 0.012), (0.4, 0.025), (0, 0.025)], 'mat', seg=40)
for sx in (-1, 1):   # two footprints, toes toward -Y (glTF +Z: the spot's front, the table)
    x = sx * 0.11
    k.ball((x, -0.07, 0.027), 0.085, 'print', sx=0.82, sy=1.45, sz=0.06, seg=16, rings=6)   # the sole
    k.ball((x, 0.14, 0.027), 0.065, 'print', sx=0.9, sy=1.05, sz=0.06, seg=14, rings=6)    # the heel
k.finish('stand_spot', out, max_tris=2500, max_bytes=120_000,
         previews=[('a.png', (0, 0, 0), -20, 55, 1.8)])
print('[stand_table] done')
